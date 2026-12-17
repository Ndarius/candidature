import { Router } from 'express';
import { authenticate, authorize } from '../../middlewares/auth.js';
import { validate } from '../../middlewares/validate.js';
import * as controller from './emails.controller.js';
import { campaignIdParams } from '../campaigns/campaigns.schemas.js';
import { createTemplateSchema, sendSchema } from './emails.controller.js';

const router = Router();
router.use(authenticate, authorize('ADMIN', 'RH'));

router.get('/campaigns/:id/email-templates', validate({ params: campaignIdParams }), controller.listTemplates);
router.post('/campaigns/:id/email-templates', validate({ params: campaignIdParams, body: createTemplateSchema }), controller.createTemplate);
router.post('/campaigns/:id/convocations/send', validate({ params: campaignIdParams, body: sendSchema }), controller.sendConvocations);

export default router;
