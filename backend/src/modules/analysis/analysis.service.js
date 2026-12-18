import { prisma } from '../../config/prisma.js';
import { HttpError } from '../../utils/httpError.js';
import { auditLog } from '../../utils/audit.js';
import { analyzeCandidateWithAI } from './ai.provider.js';

export async function runCampaignAnalysis({ companyId, campaignId, userId = null, force = false }) {
  const campaign = await prisma.recruitmentCampaign.findFirst({
    where: { id: campaignId, companyId },
    include: {
      jobRequirements: true,
      criteria: { orderBy: { order: 'asc' } },
      automationSetting: true,
    },
  });
  if (!campaign) throw new HttpError(404, 'Campagne introuvable');

  // RG02/RG03
  if (!campaign.criteria.length) throw new HttpError(400, 'Aucun critère configuré (RG02).');
  const sum = campaign.criteria.reduce((s, c) => s + c.weight, 0);
  if (Math.abs(sum - 100) > 0.001) throw new HttpError(400, `Somme des pondérations != 100 (${sum}) (RG03).`);

  // Anti double exécution
  const settings = campaign.automationSetting;
  if (!force && settings?.runLockedAt && campaign.status === 'PRESELECTION_DONE') {
    throw new HttpError(409, 'Cette campagne a déjà été analysée. Relance explicite requise (force=true).');
  }

  // Verrou
  await prisma.$transaction([
    prisma.recruitmentCampaign.update({
      where: { id: campaignId },
      data: { status: 'ANALYSIS_RUNNING', analysisStartedAt: new Date() },
    }),
    ...(settings ? [prisma.automationSetting.update({
      where: { id: settings.id },
      data: { status: 'RUNNING', runLockedAt: new Date(), lastError: null },
    })] : []),
  ]);

  await auditLog({ userId, campaignId, action: 'ANALYSIS_STARTED', entityType: 'RecruitmentCampaign', entityId: campaignId });

  try {
    const applications = await prisma.application.findMany({
      where: { campaignId, status: { notIn: ['CONVOCATION_SENT', 'CONFIRMED'] } },
      include: { candidate: true, documents: true, evaluation: true },
    });

    if (applications.length === 0) {
      await prisma.recruitmentCampaign.update({ where: { id: campaignId }, data: { status: 'CLOSED' } });
      throw new HttpError(400, 'Aucune candidature à analyser pour cette campagne.');
    }

    const results = [];
    for (const app of applications) {
      try {
        const documentsText = app.documents
          .map((d) => `--- ${d.type} (${d.originalName}) ---\n${d.extractedText || '[Texte non extrait]'}`)
          .join('\n\n');

        const aiResult = await analyzeCandidateWithAI({
          campaign,
          criteria: campaign.criteria,
          jobRequirements: campaign.jobRequirements,
          application: app,
          documentsText,
        });

        const evaluation = await prisma.$transaction(async (tx) => {
          // Supprimer ancienne évaluation si relance
          if (app.evaluation) {
            await tx.candidateScore.deleteMany({ where: { evaluationId: app.evaluation.id } });
            await tx.candidateEvaluation.delete({ where: { id: app.evaluation.id } });
          }

          const ev = await tx.candidateEvaluation.create({
            data: {
              applicationId: app.id,
              totalScore: aiResult.totalScore,
              isEligible: aiResult.isEligible,
              summary: aiResult.summary,
              strengths: aiResult.strengths,
              weaknesses: aiResult.weaknesses,
              missingItems: aiResult.missingItems,
              extractedData: aiResult.extractedData,
              aiRawResponse: aiResult.raw ?? null,
            },
          });

          for (const s of aiResult.criteriaScores) {
            const criterion = campaign.criteria.find((c) => c.id === s.criterionId);
            if (!criterion) continue;
            await tx.candidateScore.create({
              data: {
                evaluationId: ev.id,
                criterionId: criterion.id,
                score: s.score,
                weightedScore: Math.round((s.score * (criterion.weight / 100)) * 100) / 100,
                justification: s.justification,
                matched: s.matched,
                missing: s.missing,
              },
            });
          }

          await tx.application.update({ where: { id: app.id }, data: { status: 'ANALYZED' } });
          return ev;
        });

        results.push({ applicationId: app.id, evaluationId: evaluation.id, totalScore: evaluation.totalScore, isEligible: evaluation.isEligible });
      } catch (err) {
        console.error(`[analysis] failed for application ${app.id}`, err.message);
        await prisma.application.update({ where: { id: app.id }, data: { status: 'INCOMPLETE', notes: `Erreur analyse: ${err.message}` } });
        results.push({ applicationId: app.id, error: err.message });
      }
    }

    // Classement (RG06): éligibles d'abord, puis score desc
    const evaluated = await prisma.candidateEvaluation.findMany({
      where: { application: { campaignId } },
      include: { application: { include: { candidate: true } } },
    });

    const ranked = evaluated
      .sort((a, b) => {
        if (a.isEligible !== b.isEligible) return a.isEligible ? -1 : 1;
        if (b.totalScore !== a.totalScore) return b.totalScore - a.totalScore;
        // Départage: date de soumission plus ancienne (ou demander vérification humaine via note)
        return new Date(a.application.submittedAt) - new Date(b.application.submittedAt);
      });

    for (let i = 0; i < ranked.length; i++) {
      await prisma.candidateEvaluation.update({ where: { id: ranked[i].id }, data: { rank: i + 1 } });
    }

    // Création shortlist (RG07, RG08)
    const maxCandidates = settings?.maxCandidates ?? 5;
    const minScore = settings?.minScore ?? null;

    const eligibleRanked = ranked.filter((r) => r.isEligible && (minScore == null || r.totalScore >= minScore));
    const selected = eligibleRanked.slice(0, maxCandidates);

    const shortlist = await prisma.shortlist.create({
      data: {
        campaignId,
        name: `Présélection automatique - ${new Date().toLocaleDateString('fr-FR')}`,
        maxCandidates,
        minScore,
        isValidated: false,
        items: {
          create: selected.map((r, idx) => ({
            applicationId: r.applicationId,
            rank: idx + 1,
            finalScore: r.totalScore,
            isManual: false,
            status: 'SELECTED',
          })),
        },
      },
      include: { items: true },
    });

    // Marquer les applications présélectionnées
    if (selected.length > 0) {
      await prisma.application.updateMany({
        where: { id: { in: selected.map((s) => s.applicationId) } },
        data: { status: 'PRESELECTED' },
      });
    }

    let autoValidated = false;
    let autoEmailed = false;
    let autoEmailError = null;

    // Mode automatique: validation + envoi sans intervention RH
    if (settings && settings.requireValidation === false) {
      await prisma.shortlist.update({
        where: { id: shortlist.id },
        data: { isValidated: true, validatedAt: new Date(), validatedById: userId, notes: 'Validation automatique (IA).' },
      });
      autoValidated = true;

      if (settings.autoSendConvocations) {
        try {
          let template = await prisma.emailTemplate.findFirst({
            where: { campaignId, type: 'CONVOCATION' },
            orderBy: { createdAt: 'desc' },
          });
          if (!template) {
            template = await prisma.emailTemplate.create({
              data: {
                campaignId,
                name: 'Convocation automatique',
                subject: 'Convocation à un entretien - {{poste}}',
                body: "Bonjour {{prenom}} {{nom}},\n\nSuite à l'étude de votre candidature au poste de {{poste}} chez {{nom_entreprise}}, nous avons le plaisir de vous informer que votre profil a été présélectionné.\n\nNotre équipe RH reviendra vers vous prochainement pour les modalités de l'entretien.\n\nCordialement,\n{{nom_entreprise}}",
                type: 'CONVOCATION',
                isDefault: true,
              },
            });
          }
          const interview = {
            date: settings?.interviewDate || '',
            time: settings?.interviewTime || '',
            location: settings?.interviewLocation || campaign.location || '',
          };
          const { sendConvocations } = await import('../emails/emails.service.js');
          const sendResult = await sendConvocations({ companyId, campaignId, userId, templateId: template.id, interview });
          autoEmailed = true;
          autoEmailError = sendResult?.results?.some(r => r.status === 'FAILED') ? 'Certaines convocations ont échoué.' : null;
        } catch (e) {
          autoEmailError = e.message;
        }
      }
    }

    await prisma.recruitmentCampaign.update({
      where: { id: campaignId },
      data: { status: 'PRESELECTION_DONE', analysisCompletedAt: new Date() },
    });
    if (settings) {
      await prisma.automationSetting.update({
        where: { id: settings.id },
        data: { status: 'COMPLETED', lastRunAt: new Date(), lastError: autoEmailError },
      });
    }

    await auditLog({
      userId, campaignId, action: 'ANALYSIS_COMPLETED', entityType: 'RecruitmentCampaign', entityId: campaignId,
      details: { total: applications.length, evaluated: ranked.length, shortlisted: selected.length, shortlistId: shortlist.id, autoValidated, autoEmailed, autoEmailError },
    });

    return {
      campaignId,
      totalApplications: applications.length,
      evaluated: ranked.length,
      shortlisted: selected.length,
      shortlistId: shortlist.id,
      insufficient: eligibleRanked.length < maxCandidates, // RG08
      autoValidated,
      autoEmailed,
      autoEmailError,
      results,
    };
  } catch (err) {
    await prisma.recruitmentCampaign.update({ where: { id: campaignId }, data: { status: 'ANALYSIS_PENDING' } }).catch(() => {});
    if (settings) {
      await prisma.automationSetting.update({ where: { id: settings.id }, data: { status: 'FAILED', lastError: err.message } }).catch(() => {});
    }
    await auditLog({ userId, campaignId, action: 'ANALYSIS_FAILED', entityType: 'RecruitmentCampaign', entityId: campaignId, details: { error: err.message } });
    throw err;
  }
}

export async function getCampaignResults({ companyId, campaignId }) {
  const campaign = await prisma.recruitmentCampaign.findFirst({ where: { id: campaignId, companyId } });
  if (!campaign) throw new HttpError(404, 'Campagne introuvable');

  const evaluations = await prisma.candidateEvaluation.findMany({
    where: { application: { campaignId } },
    orderBy: [{ rank: 'asc' }],
    include: {
      application: { include: { candidate: true } },
      scores: { include: { criterion: true } },
    },
  });

  const shortlist = await prisma.shortlist.findFirst({
    where: { campaignId },
    orderBy: { createdAt: 'desc' },
    include: { items: { include: { application: { include: { candidate: true } } }, orderBy: { rank: 'asc' } } },
  });

  return { evaluations, shortlist };
}
