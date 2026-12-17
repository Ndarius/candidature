import { asyncHandler } from '../../utils/asyncHandler.js';
import * as service from './campaigns.service.js';

export const list = asyncHandler(async (req, res) => {
  const data = await service.listCampaigns({ companyId: req.user.companyId });
  res.json({ data });
});

export const get = asyncHandler(async (req, res) => {
  const data = await service.getCampaign({ id: req.params.id, companyId: req.user.companyId });
  res.json({ data });
});

export const create = asyncHandler(async (req, res) => {
  const data = await service.createCampaign({ companyId: req.user.companyId, userId: req.user.id, data: req.body });
  res.status(201).json({ data });
});

export const update = asyncHandler(async (req, res) => {
  const data = await service.updateCampaign({ id: req.params.id, companyId: req.user.companyId, userId: req.user.id, data: req.body });
  res.json({ data });
});

export const publish = asyncHandler(async (req, res) => {
  const data = await service.publishCampaign({ id: req.params.id, companyId: req.user.companyId, userId: req.user.id });
  res.json({ data });
});

export const archive = asyncHandler(async (req, res) => {
  const data = await service.archiveCampaign({ id: req.params.id, companyId: req.user.companyId, userId: req.user.id });
  res.json({ data });
});

export const remove = asyncHandler(async (req, res) => {
  const data = await service.deleteCampaign({ id: req.params.id, companyId: req.user.companyId, userId: req.user.id });
  res.json({ data });
});

export const close = asyncHandler(async (req, res) => {
  const data = await service.closeCampaign({
    id: req.params.id,
    companyId: req.user.companyId,
    userId: req.user.id,
    analyzeNow: req.body?.analyzeNow !== false,
  });
  res.json({ data });
});

export const applyDefaults = asyncHandler(async (req, res) => {
  const data = await service.applyDefaults({ id: req.params.id, companyId: req.user.companyId, userId: req.user.id });
  res.json({ data });
});
