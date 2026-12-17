import { prisma } from '../../config/prisma.js';
import { HttpError } from '../../utils/httpError.js';
import { auditLog } from '../../utils/audit.js';

async function assertCampaign(companyId, campaignId) {
  const campaign = await prisma.recruitmentCampaign.findFirst({ where: { id: campaignId, companyId } });
  if (!campaign) throw new HttpError(404, 'Campagne introuvable');
  return campaign;
}

export async function upsertJobRequirements({ companyId, campaignId, userId, data }) {
  await assertCampaign(companyId, campaignId);
  const result = await prisma.jobRequirement.upsert({
    where: { campaignId },
    update: data,
    create: { campaignId, ...data },
  });
  await auditLog({ userId, campaignId, action: 'JOB_REQUIREMENTS_UPSERTED', entityType: 'JobRequirement', entityId: result.id, details: data });
  return result;
}

export async function listCriteria({ companyId, campaignId }) {
  await assertCampaign(companyId, campaignId);
  return prisma.evaluationCriterion.findMany({ where: { campaignId }, orderBy: { order: 'asc' } });
}

export async function replaceCriteria({ companyId, campaignId, userId, criteria }) {
  await assertCampaign(companyId, campaignId);
  const sum = criteria.reduce((s, c) => s + c.weight, 0);
  if (Math.abs(sum - 100) > 0.001) {
    throw new HttpError(400, `La somme des pondérations doit être égale à 100% (actuel: ${sum}) (RG03).`);
  }

  const result = await prisma.$transaction(async (tx) => {
    await tx.evaluationCriterion.deleteMany({ where: { campaignId } });
    await tx.evaluationCriterion.createMany({
      data: criteria.map((c, idx) => ({ ...c, campaignId, order: c.order ?? idx })),
    });
    return tx.evaluationCriterion.findMany({ where: { campaignId }, orderBy: { order: 'asc' } });
  });

  await auditLog({ userId, campaignId, action: 'CRITERIA_UPDATED', entityType: 'EvaluationCriterion', entityId: campaignId, details: { count: criteria.length, sum } });
  return result;
}
