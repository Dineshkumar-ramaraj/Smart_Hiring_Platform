import { createContext, useCallback, useEffect, useMemo, useState } from 'react';
import { authApi } from '../api/authApi.js';
import { setUnauthorizedHandler } from '../api/http.js';

export const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [initializing, setInitializing] = useState(true);

  const refreshUser = useCallback(async () => {
    try {
      const res = await authApi.getMe();
      setUser(res.data?.user || null);
    } catch {
      setUser(null);
    } finally {
      setInitializing(false);
    }
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      setUser(null);
    });
    refreshUser();
    return () => setUnauthorizedHandler(null);
  }, [refreshUser]);

  const register = useCallback(async (payload) => {
    const res = await authApi.register(payload);
    setUser(res.data?.user || null);
    return res.data?.user;
  }, []);

  const login = useCallback(async (payload) => {
    const res = await authApi.login(payload);
    setUser(res.data?.user || null);
    return res.data?.user;
  }, []);

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } finally {
      setUser(null);
    }
  }, []);

  const value = useMemo(
    () => ({
      user,
      isAuthenticated: Boolean(user),
      initializing,
      setUser,
      refreshUser,
      register,
      login,
      logout,
    }),
    [user, initializing, refreshUser, register, login, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
