import { asyncHandler } from '../../utils/asyncHandler.js';
import * as service from './applications.service.js';

export const listPublicCampaigns = asyncHandler(async (_req, res) => {
  res.json({ data: await service.listPublicCampaigns() });
});

export const getPublicCampaign = asyncHandler(async (req, res) => {
  res.json({ data: await service.getPublicCampaign(req.params.id) });
});

export const apply = asyncHandler(async (req, res) => {
  const files = [
    ...(req.files?.cv || []),
    ...(req.files?.coverLetter || []),
    ...(req.files?.diplomas || []),
    ...(req.files?.certificates || []),
    ...(req.files?.others || []),
  ];
  const data = await service.submitApplication({ campaignId: req.params.id, data: req.body, files });
  res.status(201).json({ data, message: 'Candidature reçue avec succès' });
});

export const list = asyncHandler(async (req, res) => {
  res.json({ data: await service.listApplications({ companyId: req.user.companyId, campaignId: req.params.id }) });
});

export const get = asyncHandler(async (req, res) => {
  res.json({ data: await service.getApplication({ companyId: req.user.companyId, applicationId: req.params.id }) });
});

export const updateStatus = asyncHandler(async (req, res) => {
  const data = await service.updateApplicationStatus({
    companyId: req.user.companyId,
    applicationId: req.params.id,
    userId: req.user.id,
    status: req.body.status,
    notes: req.body.notes,
  });
  res.json({ data });
});
