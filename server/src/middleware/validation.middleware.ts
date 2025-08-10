import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';

export const validateRequest = (schema: z.ZodSchema) => {
  return (req: Request, res: Response, next: NextFunction) => {
    try {
      schema.parse({
        body: req.body,
        query: req.query,
        params: req.params
      });
      next();
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({
          error: 'Validation Error',
          message: 'Invalid request data',
          details: error.issues.map((err: any) => ({
            field: err.path.join('.'),
            message: err.message,
            code: err.code
          }))
        });
      }
      next(error);
    }
  };
};

// Validation schemas for activation code endpoints
export const createActivationCodeSchema = z.object({
  body: z.object({
    customerId: z.string().uuid('Customer ID must be a valid UUID'),
    productId: z.string().uuid('Product ID must be a valid UUID'),
    expiresAt: z.string().datetime().optional().transform(val => val ? new Date(val) : undefined)
  })
});

export const getActivationCodesSchema = z.object({
  query: z.object({
    page: z.string().optional().transform(val => val ? parseInt(val) : 1),
    limit: z.string().optional().transform(val => {
      const parsed = val ? parseInt(val) : 20;
      return Math.min(Math.max(parsed, 1), 100); // Limit between 1 and 100
    }),
    customerId: z.string().uuid().optional(),
    productId: z.string().uuid().optional(),
    status: z.enum(['active', 'used', 'revoked']).optional(),
    search: z.string().optional()
  })
});

export const activationCodeParamsSchema = z.object({
  params: z.object({
    id: z.string().uuid('Activation code ID must be a valid UUID')
  })
});

// Validation schemas for license endpoints
export const licenseActivationSchema = z.object({
  body: z.object({
    activationCode: z.string().min(1, 'Activation code is required'),
    deviceFingerprint: z.string().min(1, 'Device fingerprint is required')
  })
});

export const licenseValidationSchema = z.object({
  query: z.object({
    licenseId: z.string().uuid('License ID must be a valid UUID'),
    deviceFingerprint: z.string().min(1, 'Device fingerprint is required')
  })
});

export const licenseParamsSchema = z.object({
  params: z.object({
    id: z.string().uuid('License ID must be a valid UUID')
  })
});

export const getLicensesSchema = z.object({
  query: z.object({
    page: z.string().optional().transform(val => val ? parseInt(val) : 1),
    limit: z.string().optional().transform(val => {
      const parsed = val ? parseInt(val) : 20;
      return Math.min(Math.max(parsed, 1), 100); // Limit between 1 and 100
    }),
    activationCodeId: z.string().uuid().optional(),
    deviceFingerprint: z.string().optional(),
    status: z.enum(['active', 'expired', 'revoked']).optional()
  })
});