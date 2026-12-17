import { Queue } from 'bullmq';
import IORedis from 'ioredis';
import { env } from '../config/env.js';

export const connection = new IORedis(env.redisUrl, {
  maxRetriesPerRequest: null,
  enableReadyCheck: false,
});

export const analysisQueue = new Queue('analysis', { connection });

export async function enqueueCampaignAnalysis({ campaignId, companyId, force = false }) {
  return analysisQueue.add(
    'analyze-campaign',
    { campaignId, companyId, force },
    {
      jobId: `analyze-${campaignId}-${Date.now()}`,
      attempts: 2,
      backoff: { type: 'exponential', delay: 5000 },
      removeOnComplete: 100,
      removeOnFail: 100,
    }
  );
}
