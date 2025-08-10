import { Request, Response } from 'express';
import { activationCodeRepository } from '../repositories/activation-code.repository';
import { CreateActivationCodeRequest } from '../../../shared/src/types/activation-code';

export class ActivationCodeController {
  /**
   * Create a new activation code
   * POST /api/activation-codes
   */
  async create(req: Request, res: Response): Promise<void> {
    try {
      const createRequest: CreateActivationCodeRequest = req.body;
      
      const activationCode = await activationCodeRepository.create(createRequest);
      
      res.status(201).json({
        success: true,
        data: {
          id: activationCode.id,
          code: activationCode.code,
          customerId: activationCode.customerId,
          productId: activationCode.productId,
          status: activationCode.status,
          createdAt: activationCode.createdAt.toISOString(),
          expiresAt: activationCode.expiresAt?.toISOString()
        }
      });
    } catch (error) {
      console.error('Error creating activation code:', error);
      res.status(500).json({
        success: false,
        error: 'Internal Server Error',
        message: 'Failed to create activation code'
      });
    }
  }

  /**
   * Get activation codes with pagination and filtering
   * GET /api/activation-codes
   */
  async getMany(req: Request, res: Response): Promise<void> {
    try {
      const {
        page = 1,
        limit = 20,
        customerId,
        productId,
        status,
        search
      } = req.query;

      const filters = {
        ...(customerId && { customerId: customerId as string }),
        ...(productId && { productId: productId as string }),
        ...(status && { status: status as 'active' | 'used' | 'revoked' }),
        ...(search && { search: search as string })
      };

      const pagination = {
        page: Number(page),
        limit: Number(limit)
      };

      const result = await activationCodeRepository.findMany(filters, pagination);
      
      res.json({
        success: true,
        data: result.data.map(code => ({
          id: code.id,
          code: code.code,
          customerId: code.customerId,
          productId: code.productId,
          status: code.status,
          createdAt: code.createdAt.toISOString(),
          usedAt: code.usedAt?.toISOString(),
          expiresAt: code.expiresAt?.toISOString()
        })),
        pagination: {
          page: result.page,
          limit: result.limit,
          total: result.total,
          totalPages: result.totalPages
        }
      });
    } catch (error) {
      console.error('Error fetching activation codes:', error);
      res.status(500).json({
        success: false,
        error: 'Internal Server Error',
        message: 'Failed to fetch activation codes'
      });
    }
  }

  /**
   * Get activation code by ID
   * GET /api/activation-codes/:id
   */
  async getById(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      
      const activationCode = await activationCodeRepository.findById(id);
      
      if (!activationCode) {
        res.status(404).json({
          success: false,
          error: 'Not Found',
          message: 'Activation code not found'
        });
        return;
      }

      res.json({
        success: true,
        data: {
          id: activationCode.id,
          code: activationCode.code,
          customerId: activationCode.customerId,
          productId: activationCode.productId,
          status: activationCode.status,
          createdAt: activationCode.createdAt.toISOString(),
          usedAt: activationCode.usedAt?.toISOString(),
          expiresAt: activationCode.expiresAt?.toISOString()
        }
      });
    } catch (error) {
      console.error('Error fetching activation code:', error);
      res.status(500).json({
        success: false,
        error: 'Internal Server Error',
        message: 'Failed to fetch activation code'
      });
    }
  }
}

export const activationCodeController = new ActivationCodeController();