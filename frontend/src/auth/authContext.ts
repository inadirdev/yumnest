import { createContext } from 'react';
import type {
  AuthenticatedUser,
  LoginCredentials,
  RegisterCustomerInput,
} from '../types/auth';

export interface AuthContextValue {
  user: AuthenticatedUser | null;
  isLoading: boolean;
  sessionError: string | null;
  login: (credentials: LoginCredentials) => Promise<AuthenticatedUser>;
  register: (input: RegisterCustomerInput) => Promise<AuthenticatedUser>;
  logout: () => void;
  retrySession: () => Promise<void>;
}

export const AuthContext = createContext<AuthContextValue | null>(null);
