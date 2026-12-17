import { z } from 'zod';

export const applySchema = z.object({
  firstName: z.string().min(1),
  lastName: z.string().min(1),
  email: z.string().email(),
  phone: z.string().optional().nullable(),
  address: z.string().optional().nullable(),
});

export const campaignIdParams = z.object({ id: z.string().min(1) });
export const applicationIdParams = z.object({ id: z.string().min(1) });

export const updateStatusSchema = z.object({
  status: z.enum([
    'RECEIVED', 'INCOMPLETE', 'ANALYZING', 'ANALYZED',
    'REJECTED', 'PRESELECTED', 'CONVOCATION_PENDING', 'CONVOCATION_SENT', 'CONFIRMED'
  ]),
  notes: z.string().optional().nullable(),
});
