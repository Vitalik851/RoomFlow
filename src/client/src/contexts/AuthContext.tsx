import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import {
  apiRequest,
  clearStoredToken,
  getStoredToken,
  setStoredToken,
  setUnauthorizedHandler,
} from '../lib/api';
import type {
  AuthenticationResult,
  LoginPayload,
  RegisterPayload,
  UserProfile,
} from '../types';

interface AuthContextValue {
  user: UserProfile | null;
  token: string | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  isAdmin: boolean;
  login: (payload: LoginPayload) => Promise<UserProfile>;
  register: (payload: RegisterPayload) => Promise<UserProfile>;
  logout: () => void;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function computeIsAdmin(user: UserProfile | null): boolean {
  if (!user) return false;
  return Boolean(user.isAdmin || user.roles?.includes('Admin'));
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [token, setToken] = useState<string | null>(() => getStoredToken());
  const [isLoading, setIsLoading] = useState<boolean>(() => Boolean(getStoredToken()));

  const logout = useCallback(() => {
    clearStoredToken();
    setToken(null);
    setUser(null);
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(logout);
    return () => setUnauthorizedHandler(null);
  }, [logout]);

  const refreshProfile = useCallback(async () => {
    const existing = getStoredToken();
    if (!existing) {
      setUser(null);
      setToken(null);
      setIsLoading(false);
      return;
    }

    try {
      const profile = await apiRequest<UserProfile>('/api/auth/me');
      setUser(profile);
      setToken(existing);
    } catch {
      logout();
    } finally {
      setIsLoading(false);
    }
  }, [logout]);

  useEffect(() => {
    if (getStoredToken()) {
      void refreshProfile();
    } else {
      setIsLoading(false);
    }
  }, [refreshProfile]);

  const applySession = useCallback((result: AuthenticationResult): UserProfile => {
    setStoredToken(result.accessToken, result.expiresAtUtc);
    setToken(result.accessToken);
    setUser(result.user);
    return result.user;
  }, []);

  const login = useCallback(
    async (payload: LoginPayload) => {
      const result = await apiRequest<AuthenticationResult>(
        '/api/auth/login',
        { method: 'POST', body: JSON.stringify(payload) },
        { skipAuthRedirect: true },
      );
      return applySession(result);
    },
    [applySession],
  );

  const register = useCallback(
    async (payload: RegisterPayload) => {
      const result = await apiRequest<AuthenticationResult>(
        '/api/auth/register',
        { method: 'POST', body: JSON.stringify(payload) },
        { skipAuthRedirect: true },
      );
      return applySession(result);
    },
    [applySession],
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isLoading,
        isAuthenticated: Boolean(user && token),
        isAdmin: computeIsAdmin(user),
        login,
        register,
        logout,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
