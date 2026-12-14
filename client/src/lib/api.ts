import type { Jersey, JerseyInput } from './types';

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

export const api = {
  me: () => request<{ owner: boolean; defaultPassword: boolean }>('/api/auth/me'),
  login: (password: string) =>
    request<{ owner: boolean }>('/api/auth/login', { method: 'POST', body: json({ password }) }),
  logout: () => request<{ owner: boolean }>('/api/auth/logout', { method: 'POST' }),

  listJerseys: () => request<Jersey[]>('/api/jerseys'),
  getJersey: (id: number) => request<Jersey>(`/api/jerseys/${id}`),
  createJersey: (data: JerseyInput) =>
    request<Jersey>('/api/jerseys', { method: 'POST', body: json(data) }),
  updateJersey: (id: number, data: Partial<JerseyInput>) =>
    request<Jersey>(`/api/jerseys/${id}`, { method: 'PUT', body: json(data) }),
  deleteJersey: (id: number) => request<void>(`/api/jerseys/${id}`, { method: 'DELETE' }),
  deleteSamples: () => request<{ deleted: number }>('/api/samples', { method: 'DELETE' }),

  uploadPhotos: (id: number, files: File[]) => {
    const form = new FormData();
    files.forEach((f) => form.append('photos', f));
    return request<Jersey>(`/api/jerseys/${id}/photos`, { method: 'POST', body: form });
  },
  deletePhoto: (id: number, photoId: number) =>
    request<Jersey>(`/api/jerseys/${id}/photos/${photoId}`, { method: 'DELETE' }),
  makeCover: (id: number, photoId: number) =>
    request<Jersey>(`/api/jerseys/${id}/photos/${photoId}/cover`, { method: 'POST' }),
};
