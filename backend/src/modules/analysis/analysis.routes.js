import { Router } from 'express';
import { authenticate, authorize } from '../../middlewares/auth.js';
import { validate } from '../../middlewares/validate.js';
import { campaignIdParams } from '../campaigns/campaigns.schemas.js';
import * as controller from './analysis.controller.js';

const router = Router();
router.use(authenticate, authorize('ADMIN', 'RH'));

router.post('/campaigns/:id/analyze', validate({ params: campaignIdParams }), controller.run);
router.get('/campaigns/:id/results', validate({ params: campaignIdParams }), controller.results);

export default router;
