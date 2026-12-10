import axios from 'axios';
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from 'react';
import type { PropsWithChildren } from 'react';
import { queryClient } from '../lib/queryClient';
import { getApiErrorMessage } from '../lib/apiError';
import {
  getCurrentUser,
  loginUser,
  registerCustomer,
} from '../services/authService';
import type {
  AuthenticatedUser,
  LoginCredentials,
  RegisterCustomerInput,
} from '../types/auth';
import { AuthContext } from './authContext';
import {
  AUTH_UNAUTHORIZED_EVENT,
  clearAccessToken,
  getAccessToken,
  setAccessToken,
} from './tokenStorage';

export function AuthProvider({ children }: PropsWithChildren) {
  const [user, setUser] = useState<AuthenticatedUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [sessionError, setSessionError] = useState<string | null>(null);

  const verifySession = useCallback(async () => {
    const token = getAccessToken();
    if (!token) {
      setUser(null);
      setSessionError(null);
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setSessionError(null);
    try {
      setUser(await getCurrentUser());
    } catch (error) {
      setUser(null);
      if (axios.isAxiosError(error) && error.response?.status === 401) {
        clearAccessToken();
      } else {
        setSessionError(
          getApiErrorMessage(
            error,
            'We could not verify your session. Please try again.',
          ),
        );
      }
    } finally {
      setIsLoading(false);
    }
  }, []);

  const logout = useCallback(() => {
    clearAccessToken();
    queryClient.clear();
    setUser(null);
    setSessionError(null);
    setIsLoading(false);
  }, []);

  useEffect(() => {
    const handleUnauthorized = () => logout();
    window.addEventListener(AUTH_UNAUTHORIZED_EVENT, handleUnauthorized);
    void Promise.resolve().then(verifySession);

    return () => {
      window.removeEventListener(AUTH_UNAUTHORIZED_EVENT, handleUnauthorized);
    };
  }, [logout, verifySession]);

  const login = useCallback(async (credentials: LoginCredentials) => {
    const result = await loginUser(credentials);
    setAccessToken(result.accessToken);
    setIsLoading(true);
    setSessionError(null);

    try {
      const user = await getCurrentUser();
      setUser(user);
      return user;
    } catch (error) {
      clearAccessToken();
      setUser(null);
      throw error;
    } finally {
      setIsLoading(false);
    }
  }, []);

  const register = useCallback(async (input: RegisterCustomerInput) => {
    const result = await registerCustomer(input);
    return result.user;
  }, []);

  const value = useMemo(
    () => ({
      user,
      isLoading,
      sessionError,
      login,
      register,
      logout,
      retrySession: verifySession,
    }),
    [user, isLoading, sessionError, login, register, logout, verifySession],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
