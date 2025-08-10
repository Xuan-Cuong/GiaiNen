import { Request, Response } from 'express';
import { ActivationCodeController } from '../../controllers/activation-code.controller';

// Mock the repository
jest.mock('../../repositories/activation-code.repository', () => ({
  activationCodeRepository: {
    create: jest.fn(),
    findMany: jest.fn(),
    findById: jest.fn()
  }
}));

describe('ActivationCodeController', () => {
  let controller: ActivationCodeController;
  let mockRequest: Partial<Request>;
  let mockResponse: Partial<Response>;
  let mockJson: jest.Mock;
  let mockStatus: jest.Mock;

  beforeEach(() => {
    controller = new ActivationCodeController();
    mockJson = jest.fn();
    mockStatus = jest.fn().mockReturnValue({ json: mockJson });
    
    mockRequest = {};
    mockResponse = {
      json: mockJson,
      status: mockStatus
    };

    jest.clearAllMocks();
  });

  describe('create', () => {
    it('should handle creation error', async () => {
      mockRequest.body = {
        customerId: '123e4567-e89b-12d3-a456-426614174000',
        productId: '123e4567-e89b-12d3-a456-426614174001'
      };

      const { activationCodeRepository } = require('../../repositories/activation-code.repository');
      activationCodeRepository.create.mockRejectedValue(new Error('Database error'));

      await controller.create(mockRequest as Request, mockResponse as Response);

      expect(mockStatus).toHaveBeenCalledWith(500);
      expect(mockJson).toHaveBeenCalledWith({
        success: false,
        error: 'Internal Server Error',
        message: 'Failed to create activation code'
      });
    });
  });
});