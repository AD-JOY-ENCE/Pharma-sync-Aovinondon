import React, { createContext, useContext, useState } from 'react';
import { apiClient, setAuthToken } from '../services/apiClient';
import type { UserAccount } from '../types/pharma';

interface AuthContextValue {
  user: UserAccount | null;
  loginWithCredentials: (username: string, password: string) => Promise<UserAccount>;
  loginWithPreviewAccount: (userId: string) => Promise<UserAccount>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserAccount | null>(null);

  const loginWithCredentials = async (username: string, password: string) => {
    const res = await apiClient.login(username, password);
    setAuthToken(res.token);
    setUser(res.user);
    return res.user;
  };

  const loginWithPreviewAccount = async (userId: string) => {
    const res = await apiClient.previewRoleLogin(userId);
    setAuthToken(res.token);
    setUser(res.user);
    return res.user;
  };

  const logout = async () => {
    try {
      await apiClient.logout();
    } finally {
      setAuthToken(null);
      setUser(null);
    }
  };

  return (
    <AuthContext.Provider
      value={{ user, loginWithCredentials, loginWithPreviewAccount, logout }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
