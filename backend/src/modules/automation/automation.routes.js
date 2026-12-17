import { Router } from 'express';
import { authenticate, authorize } from '../../middlewares/auth.js';
import { validate } from '../../middlewares/validate.js';
import * as controller from './automation.controller.js';
import { automationSettingsSchema, campaignIdParams } from './automation.schemas.js';

const router = Router();
router.use(authenticate, authorize('ADMIN', 'RH'));

router.get('/campaigns/:id/automation', validate({ params: campaignIdParams }), controller.get);
router.put('/campaigns/:id/automation', validate({ params: campaignIdParams, body: automationSettingsSchema }), controller.upsert);

export default router;
