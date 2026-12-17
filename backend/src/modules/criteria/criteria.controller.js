import { asyncHandler } from '../../utils/asyncHandler.js';
import * as service from './criteria.service.js';

export const upsertJobRequirements = asyncHandler(async (req, res) => {
  const data = await service.upsertJobRequirements({
    companyId: req.user.companyId,
    campaignId: req.params.id,
    userId: req.user.id,
    data: req.body,
  });
  res.json({ data });
});

export const listCriteria = asyncHandler(async (req, res) => {
  const data = await service.listCriteria({ companyId: req.user.companyId, campaignId: req.params.id });
  res.json({ data });
});

export const replaceCriteria = asyncHandler(async (req, res) => {
  const data = await service.replaceCriteria({
    companyId: req.user.companyId,
    campaignId: req.params.id,
    userId: req.user.id,
    criteria: req.body.criteria,
  });
  res.json({ data });
});
