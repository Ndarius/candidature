import { Router } from 'express';
import { authenticate, authorize } from '../../middlewares/auth.js';
import { validate } from '../../middlewares/validate.js';
import * as controller from './campaigns.controller.js';
import { createCampaignSchema, updateCampaignSchema, campaignIdParams } from './campaigns.schemas.js';

const router = Router();
router.use(authenticate, authorize('ADMIN', 'RH'));

router.get('/', controller.list);
router.post('/', validate({ body: createCampaignSchema }), controller.create);
router.get('/:id', validate({ params: campaignIdParams }), controller.get);
router.patch('/:id', validate({ params: campaignIdParams, body: updateCampaignSchema }), controller.update);
router.post('/:id/publish', validate({ params: campaignIdParams }), controller.publish);
router.post('/:id/archive', validate({ params: campaignIdParams }), controller.archive);
router.post('/:id/close', validate({ params: campaignIdParams }), controller.close);
router.post('/:id/apply-defaults', validate({ params: campaignIdParams }), controller.applyDefaults);
router.delete('/:id', validate({ params: campaignIdParams }), controller.remove);

export default router;
