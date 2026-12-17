import { prisma } from '../config/prisma.js';
import { findDueCampaigns } from '../modules/automation/automation.service.js';
import { runCampaignAnalysis } from '../modules/analysis/analysis.service.js';

/**
 * Scheduler in-process (sans Redis/BullMQ) pour déploiement unique.
 * Activez avec RUN_SCHEDULER_IN_PROCESS=true
 */
export function startInProcessScheduler(intervalMs = 30_000) {
  async function tick() {
    try {
      const due = await findDueCampaigns(new Date());
      for (const setting of due) {
        const locked = await prisma.automationSetting.updateMany({
          where: { id: setting.id, status: 'SCHEDULED' },
          data: { status: 'RUNNING' },
        });
        if (locked.count === 0) continue;

        await prisma.recruitmentCampaign.update({
          where: { id: setting.campaignId },
          data: { status: 'ANALYSIS_PENDING', closeAt: setting.campaign.closeAt ?? new Date() },
        }).catch(() => {});

        console.log(`[scheduler] running analysis for campaign ${setting.campaignId}`);
        runCampaignAnalysis({ campaignId: setting.campaignId, companyId: setting.campaign.companyId, force: false })
          .then((r) => console.log(`[scheduler] done campaign ${setting.campaignId}`, { shortlisted: r.shortlisted }))
          .catch((err) => console.error(`[scheduler] failed campaign ${setting.campaignId}`, err.message));
      }
    } catch (err) {
      console.error('[scheduler] tick error', err.message);
    }
  }

  const timer = setInterval(tick, intervalMs);
  tick().catch(() => {});
  console.log(`[scheduler] in-process scheduler started (every ${intervalMs / 1000}s)`);
  return () => clearInterval(timer);
}
