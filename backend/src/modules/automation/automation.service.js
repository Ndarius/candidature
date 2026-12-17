import { prisma } from '../../config/prisma.js';
import { HttpError } from '../../utils/httpError.js';
import { auditLog } from '../../utils/audit.js';

export async function upsertSettings({ companyId, campaignId, userId, data }) {
  const campaign = await prisma.recruitmentCampaign.findFirst({ where: { id: campaignId, companyId } });
  if (!campaign) throw new HttpError(404, 'Campagne introuvable');

  if (data.mode === 'DATE' && !data.scheduledAt) {
    throw new HttpError(400, 'scheduledAt est requis pour le mode DATE');
  }
  if (data.mode === 'DELAY_DAYS' && !data.delayDays) {
    throw new HttpError(400, 'delayDays est requis pour le mode DELAY_DAYS');
  }

  let scheduledAt = data.scheduledAt ? new Date(data.scheduledAt) : null;
  if (data.mode === 'DELAY_DAYS') {
    const base = campaign.openAt || campaign.publishedAt || new Date();
    scheduledAt = new Date(base.getTime() + data.delayDays * 24 * 60 * 60 * 1000);
  }

  const settings = await prisma.automationSetting.upsert({
    where: { campaignId },
    update: { ...data, scheduledAt, status: data.mode === 'MANUAL' ? 'PENDING' : 'SCHEDULED' },
    create: { campaignId, ...data, scheduledAt, status: data.mode === 'MANUAL' ? 'PENDING' : 'SCHEDULED' },
  });

  await auditLog({ userId, campaignId, action: 'AUTOMATION_SETTINGS_UPDATED', entityType: 'AutomationSetting', entityId: settings.id, details: data });
  return settings;
}

export async function getSettings({ companyId, campaignId }) {
  const campaign = await prisma.recruitmentCampaign.findFirst({ where: { id: campaignId, companyId } });
  if (!campaign) throw new HttpError(404, 'Campagne introuvable');
  return prisma.automationSetting.findUnique({ where: { campaignId } });
}

/**
 * Trouve les campagnes dont l'échéance est atteinte et qui doivent être analysées.
 * Appelé par le worker/scheduler.
 */
export async function findDueCampaigns(now = new Date()) {
  return prisma.automationSetting.findMany({
    where: {
      status: 'SCHEDULED',
      mode: { in: ['DATE', 'DELAY_DAYS'] },
      scheduledAt: { lte: now },
      campaign: { status: { in: ['PUBLISHED', 'OPEN', 'CLOSED', 'ANALYSIS_PENDING'] } },
    },
    include: { campaign: true },
  });
}
