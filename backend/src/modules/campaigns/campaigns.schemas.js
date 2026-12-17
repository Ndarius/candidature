import { z } from 'zod';

const statusEnum = z.enum([
  'DRAFT', 'PUBLISHED', 'OPEN', 'CLOSED',
  'ANALYSIS_PENDING', 'ANALYSIS_RUNNING', 'PRESELECTION_DONE', 'ARCHIVED'
]);

export const createCampaignSchema = z.object({
  title: z.string().min(2),
  description: z.string().optional(),
  companyPresentation: z.string().optional(),
  missions: z.string().optional(),
  location: z.string().optional(),
  contractType: z.string().optional(),
  experienceLevel: z.string().optional(),
  qualifications: z.string().optional(),
  conditions: z.string().optional(),
  openAt: z.string().datetime().optional().nullable(),
  closeAt: z.string().datetime().optional().nullable(),
  requiredSkills: z.array(z.string()).optional().default([]),
  desiredSkills: z.array(z.string()).optional().default([]),
});

export const updateCampaignSchema = createCampaignSchema.partial().extend({
  status: statusEnum.optional(),
});

export const campaignIdParams = z.object({ id: z.string().min(1) });
