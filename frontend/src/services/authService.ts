import { apiClient } from '../lib/apiClient';
import type {
  AuthenticatedUser,
  LoginCredentials,
  LoginResponse,
  RegisterCustomerInput,
  RegisterResponse,
} from '../types/auth';

export async function registerCustomer(
  input: RegisterCustomerInput,
): Promise<RegisterResponse> {
  const response = await apiClient.post<RegisterResponse>(
    '/auth/register',
    input,
  );
  return response.data;
}

export async function loginUser(
  input: LoginCredentials,
): Promise<LoginResponse> {
  const response = await apiClient.post<LoginResponse>('/auth/login', input);
  return response.data;
}

export async function getCurrentUser(): Promise<AuthenticatedUser> {
  const response = await apiClient.get<AuthenticatedUser>('/auth/me');
  return response.data;
}
