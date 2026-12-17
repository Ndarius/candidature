import { Worker } from 'bullmq';
import IORedis from 'ioredis';
import { env } from './config/env.js';
import { prisma } from './config/prisma.js';
import { runCampaignAnalysis } from './modules/analysis/analysis.service.js';
import { findDueCampaigns } from './modules/automation/automation.service.js';
import { enqueueCampaignAnalysis } from './jobs/queue.js';

const connection = new IORedis(env.redisUrl, {
  maxRetriesPerRequest: null,
  enableReadyCheck: false,
});

const worker = new Worker(
  'analysis',
  async (job) => {
    if (job.name === 'analyze-campaign') {
      const { campaignId, companyId, force } = job.data;
      console.log(`[worker] analyzing campaign ${campaignId}`);
      const result = await runCampaignAnalysis({ campaignId, companyId, force });
      console.log(`[worker] done campaign ${campaignId}`, { shortlisted: result.shortlisted, total: result.totalApplications });
      return result;
    }
    throw new Error(`Unknown job: ${job.name}`);
  },
  { connection, concurrency: 2 }
);

worker.on('completed', (job) => console.log(`[worker] job completed: ${job.id}`));
worker.on('failed', (job, err) => console.error(`[worker] job failed: ${job?.id}`, err.message));

/**
 * Scheduler simple: vérifie périodiquement les campagnes dues (mode DATE / DELAY_DAYS).
 * En production, on peut aussi utiliser cron système ou un scheduler dédié.
 */
async function schedulerTick() {
  try {
    const due = await findDueCampaigns(new Date());
    for (const setting of due) {
      // Marquer SCHEDULED -> RUNNING léger via lock pour éviter double enqueue
      const locked = await prisma.automationSetting.updateMany({
        where: { id: setting.id, status: 'SCHEDULED' },
        data: { status: 'RUNNING' },
      });
      if (locked.count === 0) continue;

      // Clôturer la campagne si nécessaire puis lancer l'analyse
      await prisma.recruitmentCampaign.update({
        where: { id: setting.campaignId },
        data: { status: 'ANALYSIS_PENDING', closeAt: setting.campaign.closeAt ?? new Date() },
      }).catch(() => {});

      console.log(`[scheduler] enqueue analysis for campaign ${setting.campaignId}`);
      await enqueueCampaignAnalysis({ campaignId: setting.campaignId, companyId: setting.campaign.companyId, force: false });
    }
  } catch (err) {
    console.error('[scheduler] tick error', err.message);
  }
}

const interval = setInterval(schedulerTick, 30_000); // toutes les 30s
schedulerTick().catch(() => {});

async function shutdown() {
  console.log('[worker] shutting down...');
  clearInterval(interval);
  await worker.close();
  await connection.quit();
  await prisma.$disconnect();
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

console.log('[worker] started (analysis queue + scheduler)');
