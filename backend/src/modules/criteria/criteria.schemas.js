import { z } from 'zod';

export const jobRequirementsSchema = z.object({
  requiredSkills: z.array(z.string()).optional().default([]),
  desiredSkills: z.array(z.string()).optional().default([]),
  requiredEducation: z.array(z.string()).optional().default([]),
  minExperienceYears: z.number().int().min(0).optional().nullable(),
  languages: z.array(z.string()).optional().default([]),
  notes: z.string().optional().nullable(),
});

export const criterionSchema = z.object({
  name: z.string().min(1),
  description: z.string().optional().nullable(),
  weight: z.number().min(0).max(100),
  isMandatory: z.boolean().optional().default(false),
  minScore: z.number().min(0).max(100).optional().nullable(),
  order: z.number().int().optional().default(0),
  config: z.record(z.any()).optional().nullable(),
});

export const criteriaListSchema = z.object({
  criteria: z.array(criterionSchema).min(1),
});

export const campaignIdParams = z.object({ id: z.string().min(1) });
