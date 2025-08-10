export interface ActivationCode {
  id: string;
  code: string;
  customerId: string;
  productId: string;
  status: 'active' | 'used' | 'revoked';
  createdAt: Date;
  usedAt?: Date;
  expiresAt?: Date;
}

export interface CreateActivationCodeRequest {
  customerId: string;
  productId: string;
  expiresAt?: Date;
}

export interface ActivationCodeResponse {
  id: string;
  code: string;
  status: string;
  createdAt: string;
  expiresAt?: string;
}