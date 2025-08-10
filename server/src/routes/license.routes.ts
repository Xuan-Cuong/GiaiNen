import { Router } from 'express';
import { licenseController } from '../controllers/license.controller';
import { 
  validateRequest,
  licenseActivationSchema,
  licenseValidationSchema,
  licenseParamsSchema,
  getLicensesSchema
} from '../middleware/validation.middleware';

const router = Router();

// POST /api/licenses/activate - Activate a license
router.post(
  '/activate',
  validateRequest(licenseActivationSchema),
  licenseController.activate.bind(licenseController)
);

// GET /api/licenses/validate - Validate a license
router.get(
  '/validate',
  validateRequest(licenseValidationSchema),
  licenseController.validate.bind(licenseController)
);

// DELETE /api/licenses/revoke/:id - Revoke a license
router.delete(
  '/revoke/:id',
  validateRequest(licenseParamsSchema),
  licenseController.revoke.bind(licenseController)
);

// POST /api/licenses/bulk-revoke - Bulk revoke licenses
router.post(
  '/bulk-revoke',
  licenseController.bulkRevoke.bind(licenseController)
);

// GET /api/licenses/:id - Get license by ID
router.get(
  '/:id',
  validateRequest(licenseParamsSchema),
  licenseController.getById.bind(licenseController)
);

// GET /api/licenses - Get licenses with pagination and filtering
router.get(
  '/',
  validateRequest(getLicensesSchema),
  licenseController.getMany.bind(licenseController)
);

export { router as licenseRoutes };