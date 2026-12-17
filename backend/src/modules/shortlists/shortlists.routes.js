import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../config/prisma.js';
import { authenticate, authorize } from '../../middlewares/auth.js';
import { validate } from '../../middlewares/validate.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { HttpError } from '../../utils/httpError.js';
import { auditLog } from '../../utils/audit.js';

const router = Router();
router.use(authenticate, authorize('ADMIN', 'RH'));

const idParams = z.object({ id: z.string().min(1) });
const validateBody = z.object({ notes: z.string().optional().nullable() });
const patchItemBody = z.object({
  status: z.enum(['SELECTED', 'REMOVED', 'WAITLIST']).optional(),
  rank: z.number().int().min(1).optional(),
  manualReason: z.string().optional().nullable(),
});

router.post('/shortlists/:id/validate', validate({ params: idParams, body: validateBody }), asyncHandler(async (req, res) => {
  const shortlist = await prisma.shortlist.findUnique({ where: { id: req.params.id }, include: { campaign: true } });
  if (!shortlist || shortlist.campaign.companyId !== req.user.companyId) throw new HttpError(404, 'Shortlist introuvable');
  const updated = await prisma.shortlist.update({
    where: { id: shortlist.id },
    data: { isValidated: true, validatedAt: new Date(), validatedById: req.user.id, notes: req.body.notes ?? shortlist.notes },
  });
  await auditLog({ userId: req.user.id, campaignId: shortlist.campaignId, action: 'SHORTLIST_VALIDATED', entityType: 'Shortlist', entityId: shortlist.id });
  res.json({ data: updated });
}));

router.patch('/shortlist-items/:id', validate({ params: idParams, body: patchItemBody }), asyncHandler(async (req, res) => {
  const item = await prisma.shortlistCandidate.findUnique({ where: { id: req.params.id }, include: { shortlist: { include: { campaign: true } } } });
  if (!item || item.shortlist.campaign.companyId !== req.user.companyId) throw new HttpError(404, 'Élément introuvable');

  const before = { status: item.status, rank: item.rank, manualReason: item.manualReason };
  const updated = await prisma.shortlistCandidate.update({
    where: { id: item.id },
    data: { ...req.body, isManual: true },
  });

  await auditLog({
    userId: req.user.id,
    campaignId: item.shortlist.campaignId,
    action: 'SHORTLIST_ITEM_MANUALLY_UPDATED',
    entityType: 'ShortlistCandidate',
    entityId: item.id,
    details: { before, after: req.body, reason: req.body.manualReason || null }, // RG10
  });

  res.json({ data: updated });
}));

export default router;
