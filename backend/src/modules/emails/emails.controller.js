import { asyncHandler } from '../../utils/asyncHandler.js';
import * as service from './emails.service.js';
import { z } from 'zod';
import { validate } from '../../middlewares/validate.js';

export const createTemplateSchema = z.object({
  name: z.string().min(1),
  subject: z.string().min(1),
  body: z.string().min(1),
  type: z.string().optional().default('CONVOCATION'),
  isDefault: z.boolean().optional().default(false),
});

export const sendSchema = z.object({
  templateId: z.string().min(1),
  interview: z.object({
    date: z.string().optional(),
    time: z.string().optional(),
    location: z.string().optional(),
  }).optional(),
});

export const listTemplates = asyncHandler(async (req, res) => {
  const data = await service.listTemplates({ companyId: req.user.companyId, campaignId: req.params.id });
  res.json({ data });
});

export const createTemplate = asyncHandler(async (req, res) => {
  const data = await service.createTemplate({
    companyId: req.user.companyId,
    campaignId: req.params.id,
    userId: req.user.id,
    data: req.body,
  });
  res.status(201).json({ data });
});

export const sendConvocations = asyncHandler(async (req, res) => {
  const data = await service.sendConvocations({
    companyId: req.user.companyId,
    campaignId: req.params.id,
    userId: req.user.id,
    templateId: req.body.templateId,
    interview: req.body.interview,
  });
  res.json({ data });
});
