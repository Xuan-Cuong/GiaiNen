import { ActivationCode } from './activation-code';

export interface Customer {
  id: string;
  email: string;
  name: string;
  createdAt: Date;
  activationCodes: ActivationCode[];
}

export interface CreateCustomerRequest {
  email: string;
  name: string;
}

export interface CustomerResponse {
  id: string;
  email: string;
  name: string;
  createdAt: string;
}