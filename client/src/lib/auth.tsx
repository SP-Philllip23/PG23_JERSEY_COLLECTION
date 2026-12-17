import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { api } from './api';
import type { User } from './types';

type AuthState = {
  user: User | null;
  ready: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  resetPassword: (token: string, password: string) => Promise<void>;
  updateName: (name: string) => Promise<void>;
  /** Uploads a new profile picture, or removes it when given null. */
  updateAvatar: (image: Blob | null) => Promise<void>;
  /** Uploads a new cover picture, or removes it when given null. */
  updateCover: (image: Blob | null) => Promise<void>;
  /** Permanently deletes the account after checking the password. */
  deleteAccount: (password: string) => Promise<void>;
  /** Puts a user object the server just sent back into the app's state. */
  applyUser: (user: User | null) => void;
  /** Asks the server for the logged-in user again. */
  refresh: () => Promise<void>;
};

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    api
      .me()
      .then((r) => setUser(r.user))
      .catch(() => setUser(null))
      .finally(() => setReady(true));
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    setUser((await api.login(email, password)).user);
  }, []);

  const register = useCallback(async (name: string, email: string, password: string) => {
    setUser((await api.register(name, email, password)).user);
  }, []);

  const resetPassword = useCallback(async (token: string, password: string) => {
    setUser((await api.resetPassword(token, password)).user);
  }, []);

  const updateName = useCallback(async (name: string) => {
    setUser((await api.updateProfile(name)).user);
  }, []);

  const updateAvatar = useCallback(async (image: Blob | null) => {
    setUser((await (image ? api.uploadAvatar(image) : api.removeAvatar())).user);
  }, []);

  const updateCover = useCallback(async (image: Blob | null) => {
    setUser((await (image ? api.uploadCover(image) : api.removeCover())).user);
  }, []);

  const deleteAccount = useCallback(async (password: string) => {
    await api.deleteAccount(password);
    setUser(null);
  }, []);

  const refresh = useCallback(async () => {
    setUser((await api.me()).user);
  }, []);

  const logout = useCallback(async () => {
    await api.logout();
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider value={{ user, ready, login, register, logout, resetPassword, updateName, updateAvatar, updateCover, deleteAccount, applyUser: setUser, refresh }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
