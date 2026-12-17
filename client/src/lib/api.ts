import { shrinkPhoto } from './image';
import type {
  AutoBackupStatus,
  Goal,
  GoalInput,
  ImportResult,
  Jersey,
  Memory,
  MemoryInput,
  PopularJersey,
  PublicCollection,
  PublicMember,
  JerseyInput,
  RestoreResult,
  User,
  Wish,
  WishInput,
} from './types';

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}

async function request<T>(url: string, init: RequestInit = {}): Promise<T> {
  const isForm = init.body instanceof FormData;
  let res: Response;
  try {
    res = await fetch(url, {
      credentials: 'same-origin',
      ...init,
      headers: isForm ? init.headers : { 'Content-Type': 'application/json', ...init.headers },
    });
  } catch {
    throw new ApiError('Can’t reach the server. Is the app running?', 0);
  }
  if (res.status === 204) return undefined as T;
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(body.error ?? `Request failed (${res.status})`, res.status);
  return body as T;
}

const json = (data: unknown) => JSON.stringify(data);

export type JerseyScope = 'mine' | 'showcase';

export const api = {
  me: () => request<{ user: User | null }>('/api/auth/me'),
  login: (email: string, password: string) =>
    request<{ user: User }>('/api/auth/login', { method: 'POST', body: json({ email, password }) }),
  register: (name: string, email: string, password: string) =>
    request<{ user: User }>('/api/auth/register', {
      method: 'POST',
      body: json({ name, email, password }),
    }),
  updateProfile: (name: string) =>
    request<{ user: User }>('/api/auth/me', { method: 'PATCH', body: json({ name }) }),
  uploadAvatar: (image: Blob) => {
    const form = new FormData();
    form.append('avatar', image, 'avatar.jpg');
    return request<{ user: User }>('/api/auth/me/avatar', { method: 'POST', body: form });
  },
  removeAvatar: () => request<{ user: User }>('/api/auth/me/avatar', { method: 'DELETE' }),
  uploadCover: (image: Blob) => {
    const form = new FormData();
    form.append('cover', image, 'cover.jpg');
    return request<{ user: User }>('/api/auth/me/cover', { method: 'POST', body: form });
  },
  removeCover: () => request<{ user: User }>('/api/auth/me/cover', { method: 'DELETE' }),
  changePassword: (currentPassword: string, newPassword: string) =>
    request<{ user: User }>('/api/auth/me/password', {
      method: 'POST',
      body: json({ currentPassword, newPassword }),
    }),
  deleteAccount: (password: string) =>
    request<{ user: null }>('/api/auth/me', { method: 'DELETE', body: json({ password }) }),
  changeEmail: (newEmail: string, password: string) =>
    request<{ user: User; emailEnabled: boolean }>('/api/auth/me/email', {
      method: 'POST',
      body: json({ newEmail, password }),
    }),
  cancelEmailChange: () => request<{ user: User }>('/api/auth/me/email', { method: 'DELETE' }),
  confirmEmail: (token: string) =>
    request<{ email: string }>('/api/auth/email/confirm', { method: 'POST', body: json({ token }) }),
  logout: () => request<{ user: null }>('/api/auth/logout', { method: 'POST' }),
  forgotPassword: (email: string) =>
    request<{ ok: true; emailEnabled: boolean }>('/api/auth/forgot', {
      method: 'POST',
      body: json({ email }),
    }),
  checkResetToken: (token: string) =>
    request<{ valid: boolean }>(`/api/auth/reset/${encodeURIComponent(token)}`),
  resetPassword: (token: string, password: string) =>
    request<{ user: User }>('/api/auth/reset', { method: 'POST', body: json({ token, password }) }),

  /** "mine" is the logged-in user's collection; "showcase" is the site owner's public one. */
  listJerseys: (scope: JerseyScope) =>
    request<Jersey[]>(scope === 'mine' ? '/api/jerseys?scope=mine' : '/api/jerseys'),
  getJersey: (id: number) => request<Jersey>(`/api/jerseys/${id}`),
  createJersey: (data: JerseyInput) =>
    request<Jersey>('/api/jerseys', { method: 'POST', body: json(data) }),
  updateJersey: (id: number, data: Partial<JerseyInput>) =>
    request<Jersey>(`/api/jerseys/${id}`, { method: 'PUT', body: json(data) }),
  deleteJersey: (id: number) => request<void>(`/api/jerseys/${id}`, { method: 'DELETE' }),
  deleteSamples: () => request<{ deleted: number }>('/api/samples', { method: 'DELETE' }),

  /** Phone photos are shrunk first, so pages load fast and backups stay small. */
  uploadPhotos: async (id: number, files: File[]) => {
    const form = new FormData();
    for (const f of files) form.append('photos', await shrinkPhoto(f));
    return request<Jersey>(`/api/jerseys/${id}/photos`, { method: 'POST', body: form });
  },
  setLike: (id: number, liked: boolean) =>
    request<{ likes: number; likedByMe: boolean }>(`/api/jerseys/${id}/like`, {
      method: liked ? 'POST' : 'DELETE',
    }),
  popular: () => request<PopularJersey[]>('/api/popular'),
  listMemories: (jerseyId: number) => request<Memory[]>(`/api/jerseys/${jerseyId}/memories`),
  createMemory: (jerseyId: number, data: MemoryInput) =>
    request<Memory>(`/api/jerseys/${jerseyId}/memories`, { method: 'POST', body: json(data) }),
  updateMemory: (jerseyId: number, id: number, data: MemoryInput) =>
    request<Memory>(`/api/jerseys/${jerseyId}/memories/${id}`, { method: 'PUT', body: json(data) }),
  deleteMemory: (jerseyId: number, id: number) =>
    request<void>(`/api/jerseys/${jerseyId}/memories/${id}`, { method: 'DELETE' }),

  listGoals: () => request<Goal[]>('/api/goals'),
  createGoal: (data: GoalInput) => request<Goal>('/api/goals', { method: 'POST', body: json(data) }),
  updateGoal: (id: number, data: GoalInput) =>
    request<Goal>(`/api/goals/${id}`, { method: 'PUT', body: json(data) }),
  deleteGoal: (id: number) => request<void>(`/api/goals/${id}`, { method: 'DELETE' }),
  deletePhoto: (id: number, photoId: number) =>
    request<Jersey>(`/api/jerseys/${id}/photos/${photoId}`, { method: 'DELETE' }),
  makeCover: (id: number, photoId: number) =>
    request<Jersey>(`/api/jerseys/${id}/photos/${photoId}/cover`, { method: 'POST' }),

  listWishes: () => request<Wish[]>('/api/wishlist'),
  getWish: (id: number) => request<Wish>(`/api/wishlist/${id}`),
  createWish: (data: WishInput) =>
    request<Wish>('/api/wishlist', { method: 'POST', body: json(data) }),
  updateWish: (id: number, data: Partial<WishInput>) =>
    request<Wish>(`/api/wishlist/${id}`, { method: 'PUT', body: json(data) }),
  deleteWish: (id: number) => request<void>(`/api/wishlist/${id}`, { method: 'DELETE' }),

  /** Opening this address downloads the logged-in user's backup .zip. */
  backupUrl: '/api/backup',
  restoreBackup: (file: File) => {
    const form = new FormData();
    form.append('backup', file);
    return request<RestoreResult>('/api/restore', { method: 'POST', body: form });
  },
  importJerseys: (jerseys: JerseyInput[]) =>
    request<ImportResult>('/api/jerseys/import', { method: 'POST', body: json({ jerseys }) }),

  updatePublicProfile: (data: { isPublic: boolean; handle: string; bio: string }) =>
    request<{ user: User }>('/api/auth/me/public', { method: 'PUT', body: json(data) }),
  listMembers: () => request<PublicMember[]>('/api/members'),
  homeShirts: () => request<{ ids: number[] }>('/api/home-shirts'),
  setHomeShirts: (ids: number[]) =>
    request<{ ids: number[] }>('/api/home-shirts', { method: 'PUT', body: json({ ids }) }),
  autoBackups: () => request<AutoBackupStatus>('/api/auto-backups'),
  runAutoBackup: () => request<AutoBackupStatus>('/api/auto-backups', { method: 'POST' }),
  getPublicCollection: (handle: string) =>
    request<PublicCollection>(`/api/u/${encodeURIComponent(handle)}`),
};
