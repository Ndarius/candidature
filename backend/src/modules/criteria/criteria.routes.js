import { Router } from 'express';
import { authenticate, authorize } from '../../middlewares/auth.js';
import { validate } from '../../middlewares/validate.js';
import * as controller from './criteria.controller.js';
import { jobRequirementsSchema, criteriaListSchema, campaignIdParams } from './criteria.schemas.js';

const router = Router();
router.use(authenticate, authorize('ADMIN', 'RH'));

router.put('/:id/job-requirements', validate({ params: campaignIdParams, body: jobRequirementsSchema }), controller.upsertJobRequirements);
router.get('/:id/criteria', validate({ params: campaignIdParams }), controller.listCriteria);
router.put('/:id/criteria', validate({ params: campaignIdParams, body: criteriaListSchema }), controller.replaceCriteria);

export default router;
