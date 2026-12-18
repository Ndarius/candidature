import { z } from 'zod';

export const automationSettingsSchema = z.object({
  mode: z.enum(['DATE', 'DELAY_DAYS', 'MANUAL']),
  scheduledAt: z.string().datetime().optional().nullable(),
  delayDays: z.number().int().min(1).max(365).optional().nullable(),
  timezone: z.string().optional().default('Africa/Porto-Novo'),
  maxCandidates: z.number().int().min(1).max(100).default(5),
  minScore: z.number().min(0).max(100).optional().nullable(),
  requireValidation: z.boolean().optional().default(true),
  autoSendConvocations: z.boolean().optional().default(false),
  interviewDate: z.string().optional().nullable(),
  interviewTime: z.string().optional().nullable(),
  interviewLocation: z.string().optional().nullable(),
});

export const campaignIdParams = z.object({ id: z.string().min(1) });
