import { prisma } from '../../config/prisma.js';
import { HttpError } from '../../utils/httpError.js';
import { auditLog } from '../../utils/audit.js';
import { extractTextFromFile } from '../../utils/documentText.js';

function docTypeFromField(fieldname, mimetype) {
  const f = (fieldname || '').toLowerCase();
  if (f.includes('cv')) return 'CV';
  if (f.includes('cover') || f.includes('motivation')) return 'COVER_LETTER';
  if (f.includes('diplom')) return 'DIPLOMA';
  if (f.includes('cert')) return 'CERTIFICATE';
  return 'OTHER';
}

export async function listPublicCampaigns() {
  return prisma.recruitmentCampaign.findMany({
    where: { status: { in: ['PUBLISHED', 'OPEN'] } },
    orderBy: { createdAt: 'desc' },
    select: {
      id: true, title: true, description: true, location: true, contractType: true,
      experienceLevel: true, qualifications: true, missions: true, conditions: true,
      openAt: true, closeAt: true, company: { select: { name: true } },
    },
  });
}

export async function getPublicCampaign(id) {
  const c = await prisma.recruitmentCampaign.findFirst({
    where: { id, status: { in: ['PUBLISHED', 'OPEN'] } },
    select: {
      id: true, title: true, description: true, companyPresentation: true, missions: true,
      location: true, contractType: true, experienceLevel: true, qualifications: true,
      conditions: true, openAt: true, closeAt: true, company: { select: { name: true } },
      jobRequirements: true,
    },
  });
  if (!c) throw new HttpError(404, 'Offre introuvable ou non disponible');
  return c;
}

export async function submitApplication({ campaignId, data, files }) {
  const campaign = await prisma.recruitmentCampaign.findUnique({ where: { id: campaignId } });
  if (!campaign) throw new HttpError(404, 'Campagne introuvable');
  if (!['PUBLISHED', 'OPEN'].includes(campaign.status)) {
    throw new HttpError(400, "Cette campagne n'accepte pas de candidatures pour le moment");
  }
  if (campaign.closeAt && new Date() > campaign.closeAt) {
    throw new HttpError(400, 'La période de candidature est clôturée');
  }
  if (!files || files.length === 0) {
    throw new HttpError(400, 'Au moins un document (CV) est requis');
  }

  // Détection doublon simple (même email sur même campagne) - RG/section 4.4
  const existingCandidate = await prisma.candidate.findFirst({
    where: { email: data.email },
  });

  // Extraire le texte hors transaction (évite timeout Prisma)
  const preparedDocs = [];
  for (const file of files) {
    const type = docTypeFromField(file.fieldname, file.mimetype);
    const extractedText = await extractTextFromFile(file.path, file.mimetype);
    preparedDocs.push({
      type,
      originalName: file.originalname,
      fileName: file.filename,
      filePath: file.path,
      mimeType: file.mimetype,
      sizeBytes: file.size,
      extractedText: extractedText || null,
    });
  }

  const result = await prisma.$transaction(async (tx) => {
    const candidate = existingCandidate
      ? await tx.candidate.update({
          where: { id: existingCandidate.id },
          data: { firstName: data.firstName, lastName: data.lastName, phone: data.phone, address: data.address },
        })
      : await tx.candidate.create({ data });

    const duplicate = await tx.application.findUnique({
      where: { campaignId_candidateId: { campaignId, candidateId: candidate.id } },
    });
    if (duplicate) {
      throw new HttpError(409, 'Une candidature existe déjà pour cet email sur cette campagne');
    }

    const application = await tx.application.create({
      data: {
        campaignId,
        candidateId: candidate.id,
        status: 'RECEIVED',
      },
    });

    for (const doc of preparedDocs) {
      await tx.candidateDocument.create({
        data: {
          applicationId: application.id,
          ...doc,
        },
      });
    }

    // Marquer incomplète si pas de CV
    const hasCv = preparedDocs.some((d) => d.type === 'CV');
    if (!hasCv) {
      await tx.application.update({
        where: { id: application.id },
        data: { status: 'INCOMPLETE', completeness: { missing: ['CV'] } },
      });
    }

    return tx.application.findUnique({
      where: { id: application.id },
      include: { candidate: true, documents: { select: { id: true, type: true, originalName: true } } },
    });
  }, { timeout: 15000 });

  await auditLog({
    campaignId,
    action: 'APPLICATION_RECEIVED',
    entityType: 'Application',
    entityId: result.id,
    details: { email: data.email, documents: files.length },
  });

  return result;
}

export async function listApplications({ companyId, campaignId }) {
  const campaign = await prisma.recruitmentCampaign.findFirst({ where: { id: campaignId, companyId } });
  if (!campaign) throw new HttpError(404, 'Campagne introuvable');
  return prisma.application.findMany({
    where: { campaignId },
    orderBy: { submittedAt: 'desc' },
    include: {
      candidate: true,
      documents: { select: { id: true, type: true, originalName: true, sizeBytes: true } },
      evaluation: { select: { totalScore: true, rank: true, isEligible: true, summary: true } },
    },
  });
}

export async function getApplication({ companyId, applicationId }) {
  const app = await prisma.application.findFirst({
    where: { id: applicationId, campaign: { companyId } },
    include: {
      candidate: true,
      campaign: { select: { id: true, title: true } },
      documents: true,
      evaluation: { include: { scores: { include: { criterion: true } } } },
      emailLogs: { orderBy: { createdAt: 'desc' } },
    },
  });
  if (!app) throw new HttpError(404, 'Candidature introuvable');
  return app;
}

export async function updateApplicationStatus({ companyId, applicationId, userId, status, notes }) {
  const app = await getApplication({ companyId, applicationId });
  const updated = await prisma.application.update({
    where: { id: app.id },
    data: { status, notes: notes ?? app.notes },
  });
  await auditLog({
    userId, campaignId: app.campaignId, action: 'APPLICATION_STATUS_UPDATED',
    entityType: 'Application', entityId: app.id, details: { from: app.status, to: status, notes },
  });
  return updated;
}
