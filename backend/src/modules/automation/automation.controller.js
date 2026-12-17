import { asyncHandler } from '../../utils/asyncHandler.js';
import * as service from './automation.service.js';

export const upsert = asyncHandler(async (req, res) => {
  const data = await service.upsertSettings({
    companyId: req.user.companyId,
    campaignId: req.params.id,
    userId: req.user.id,
    data: req.body,
  });
  res.json({ data });
});

export const get = asyncHandler(async (req, res) => {
  const data = await service.getSettings({ companyId: req.user.companyId, campaignId: req.params.id });
  res.json({ data });
});
