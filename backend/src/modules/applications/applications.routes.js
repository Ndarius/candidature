import { Router } from 'express';
import { authenticate, authorize } from '../../middlewares/auth.js';
import { validate } from '../../middlewares/validate.js';
import { uploadApplicationDocs } from '../../middlewares/upload.js';
import * as controller from './applications.controller.js';
import { applySchema, campaignIdParams, applicationIdParams, updateStatusSchema } from './applications.schemas.js';

export const publicApplicationsRouter = Router();
export const adminApplicationsRouter = Router();

// Public
publicApplicationsRouter.get('/campaigns', controller.listPublicCampaigns);
publicApplicationsRouter.get('/campaigns/:id', validate({ params: campaignIdParams }), controller.getPublicCampaign);
publicApplicationsRouter.post(
  '/campaigns/:id/apply',
  validate({ params: campaignIdParams }),
  uploadApplicationDocs.fields([
    { name: 'cv', maxCount: 1 },
    { name: 'coverLetter', maxCount: 1 },
    { name: 'diplomas', maxCount: 5 },
    { name: 'certificates', maxCount: 5 },
    { name: 'others', maxCount: 5 },
  ]),
  // Validate body after multer has parsed multipart fields
  (req, _res, next) => {
    try { req.body = applySchema.parse(req.body); next(); } catch (e) { next(e); }
  },
  controller.apply
);

// Admin
adminApplicationsRouter.use(authenticate, authorize('ADMIN', 'RH'));
adminApplicationsRouter.get('/campaigns/:id/applications', validate({ params: campaignIdParams }), controller.list);
adminApplicationsRouter.get('/applications/:id', validate({ params: applicationIdParams }), controller.get);
adminApplicationsRouter.patch('/applications/:id/status', validate({ params: applicationIdParams, body: updateStatusSchema }), controller.updateStatus);

export default { publicApplicationsRouter, adminApplicationsRouter };
