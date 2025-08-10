import { Router } from 'express';
import { activationCodeController } from '../controllers/activation-code.controller';
import { 
  validateRequest,
  createActivationCodeSchema,
  getActivationCodesSchema,
  activationCodeParamsSchema
} from '../middleware/validation.middleware';

const router = Router();

// POST /api/activation-codes - Create new activation code
router.post(
  '/',
  validateRequest(createActivationCodeSchema),
  activationCodeController.create.bind(activationCodeController)
);

// GET /api/activation-codes - Get activation codes with pagination and filtering
router.get(
  '/',
  validateRequest(getActivationCodesSchema),
  activationCodeController.getMany.bind(activationCodeController)
);

// GET /api/activation-codes/:id - Get activation code by ID
router.get(
  '/:id',
  validateRequest(activationCodeParamsSchema),
  activationCodeController.getById.bind(activationCodeController)
);

export { router as activationCodeRoutes };