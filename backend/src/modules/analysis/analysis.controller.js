import { asyncHandler } from '../../utils/asyncHandler.js';
import * as service from './analysis.service.js';

export const run = asyncHandler(async (req, res) => {
  const result = await service.runCampaignAnalysis({
    companyId: req.user.companyId,
    campaignId: req.params.id,
    userId: req.user.id,
    force: req.body?.force === true,
  });
  res.json({ data: result });
});

export const results = asyncHandler(async (req, res) => {
  const data = await service.getCampaignResults({
    companyId: req.user.companyId,
    campaignId: req.params.id,
  });
  res.json({ data });
});
