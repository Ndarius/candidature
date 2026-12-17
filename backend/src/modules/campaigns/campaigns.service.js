import { prisma } from '../../config/prisma.js';
import { HttpError } from '../../utils/httpError.js';
import { auditLog } from '../../utils/audit.js';
import { runCampaignAnalysis } from '../analysis/analysis.service.js';

export async function listCampaigns({ companyId }) {
  return prisma.recruitmentCampaign.findMany({
    where: { companyId },
    orderBy: { createdAt: 'desc' },
    include: {
      _count: { select: { applications: true, criteria: true } },
      automationSetting: true,
    },
  });
}

export async function getCampaign({ id, companyId }) {
  const campaign = await prisma.recruitmentCampaign.findFirst({
    where: { id, companyId },
    include: {
      jobRequirements: true,
      criteria: { orderBy: { order: 'asc' } },
      automationSetting: true,
      _count: { select: { applications: true } },
    },
  });
  if (!campaign) throw new HttpError(404, 'Campagne introuvable');
  return campaign;
}

export async function createCampaign({ companyId, userId, data }) {
  if (!companyId) throw new HttpError(400, "L'utilisateur n'est rattaché à aucune entreprise");
  const campaign = await prisma.recruitmentCampaign.create({
    data: {
      ...data,
      openAt: data.openAt ? new Date(data.openAt) : null,
      closeAt: data.closeAt ? new Date(data.closeAt) : null,
      companyId,
      createdById: userId,
      status: 'DRAFT',
    },
  });
  await auditLog({ userId, campaignId: campaign.id, action: 'CAMPAIGN_CREATED', entityType: 'RecruitmentCampaign', entityId: campaign.id, details: { title: campaign.title } });
  return campaign;
}

export async function updateCampaign({ id, companyId, userId, data }) {
  await getCampaign({ id, companyId });
  const payload = { ...data };
  if (data.openAt !== undefined) payload.openAt = data.openAt ? new Date(data.openAt) : null;
  if (data.closeAt !== undefined) payload.closeAt = data.closeAt ? new Date(data.closeAt) : null;

  // RG01: profil de poste requis avant publication
  if (data.status === 'PUBLISHED' || data.status === 'OPEN') {
    const req = await prisma.jobRequirement.findUnique({ where: { campaignId: id } });
    if (!req) throw new HttpError(400, 'Un profil de poste (job requirements) est requis avant publication (RG01)');
  }

  const updated = await prisma.recruitmentCampaign.update({ where: { id }, data: payload });
  await auditLog({ userId, campaignId: id, action: 'CAMPAIGN_UPDATED', entityType: 'RecruitmentCampaign', entityId: id, details: data });
  return updated;
}

export async function publishCampaign({ id, companyId, userId }) {
  const campaign = await getCampaign({ id, companyId });
  // RG01
  if (!campaign.jobRequirements) {
    throw new HttpError(400, 'Profil de poste manquant. Complétez les exigences avant publication (RG01).');
  }
  // RG02/RG03: critères configurés et somme = 100
  const criteria = await prisma.evaluationCriterion.findMany({ where: { campaignId: id } });
  if (criteria.length === 0) throw new HttpError(400, 'Configurez les critères d\'évaluation avant publication (RG02).');
  const sum = criteria.reduce((s, c) => s + c.weight, 0);
  if (Math.abs(sum - 100) > 0.001) throw new HttpError(400, `La somme des pondérations doit être égale à 100% (actuel: ${sum}) (RG03).`);

  const updated = await prisma.recruitmentCampaign.update({
    where: { id },
    data: { status: 'PUBLISHED', publishedAt: new Date() },
  });
  await auditLog({ userId, campaignId: id, action: 'CAMPAIGN_PUBLISHED', entityType: 'RecruitmentCampaign', entityId: id });
  return updated;
}

export async function archiveCampaign({ id, companyId, userId }) {
  await getCampaign({ id, companyId });
  const updated = await prisma.recruitmentCampaign.update({ where: { id }, data: { status: 'ARCHIVED' } });
  await auditLog({ userId, campaignId: id, action: 'CAMPAIGN_ARCHIVED', entityType: 'RecruitmentCampaign', entityId: id });
  return updated;
}

export async function deleteCampaign({ id, companyId, userId }) {
  const campaign = await getCampaign({ id, companyId });
  await prisma.recruitmentCampaign.delete({ where: { id: campaign.id } });
  await auditLog({ userId, campaignId: id, action: 'CAMPAIGN_DELETED', entityType: 'RecruitmentCampaign', entityId: id, details: { title: campaign.title } });
  return { id };
}

export async function closeCampaign({ id, companyId, userId, analyzeNow = true }) {
  const campaign = await getCampaign({ id, companyId });
  if (['ANALYSIS_RUNNING', 'PRESELECTION_DONE', 'ARCHIVED'].includes(campaign.status)) {
    throw new HttpError(400, `La campagne ne peut pas être fermée depuis le statut ${campaign.status}.`);
  }
  const updated = await prisma.recruitmentCampaign.update({
    where: { id },
    data: { status: 'CLOSED', closeAt: new Date() },
  });
  await auditLog({ userId, campaignId: id, action: 'CAMPAIGN_CLOSED', entityType: 'RecruitmentCampaign', entityId: id, details: { closedAt: new Date().toISOString() } });

  if (analyzeNow) {
    try {
      const analysis = await runCampaignAnalysis({ companyId, campaignId: id, userId, force: false });
      return { campaign: { ...updated, status: 'PRESELECTION_DONE' }, analysis };
    } catch (err) {
      // La campagne est fermée même si l'analyse échoue (ex: pas de candidatures / critères manquants)
      await prisma.recruitmentCampaign.update({ where: { id }, data: { status: 'ANALYSIS_PENDING' } }).catch(() => {});
      return { campaign: { ...updated, status: 'ANALYSIS_PENDING' }, analysisError: err.message };
    }
  }
  return { campaign: updated };
}
