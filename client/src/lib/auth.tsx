import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { api } from './api';

type AuthState = {
  owner: boolean;
  defaultPassword: boolean;
  ready: boolean;
  login: (password: string) => Promise<void>;
  logout: () => Promise<void>;
};

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [owner, setOwner] = useState(false);
  const [defaultPassword, setDefaultPassword] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    api
      .me()
      .then((r) => {
        setOwner(r.owner);
        setDefaultPassword(r.defaultPassword);
      })
      .catch(() => setOwner(false))
      .finally(() => setReady(true));
  }, []);

  const login = useCallback(async (password: string) => {
    await api.login(password);
    setOwner(true);
  }, []);

  const logout = useCallback(async () => {
    await api.logout();
    setOwner(false);
  }, []);

  return (
    <AuthContext.Provider value={{ owner, defaultPassword, ready, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
