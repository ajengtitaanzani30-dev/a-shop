export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || 'https://a-shop-production.up.railway.app/api';

const TOKEN_KEY = 'ashop_token';

export class ApiError extends Error {
  status: number;
  errors?: Record<string, string[]>;

  constructor(message: string, status: number, errors?: Record<string, string[]>) {
    super(message);
    this.status = status;
    this.errors = errors;
  }
}

export function getStoredToken(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token: string | null): void {
  if (typeof window === 'undefined') return;
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

export async function apiFetch<T = unknown>(
  endpoint: string,
  options: RequestInit & { token?: string | null } = {}
): Promise<T> {
  const { token: explicitToken, headers: customHeaders, body, ...rest } = options;
  const token = explicitToken !== undefined ? explicitToken : getStoredToken();

  const headers = new Headers(customHeaders);
  headers.set('Accept', 'application/json');

  const isFormData = typeof FormData !== 'undefined' && body instanceof FormData;
  if (!isFormData && body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const url = endpoint.startsWith('http')
    ? endpoint
    : `${API_BASE_URL}${endpoint.startsWith('/') ? '' : '/'}${endpoint}`;

  const response = await fetch(url, {
    ...rest,
    body,
    headers,
  });

  const text = await response.text();
  let data: Record<string, unknown> = {};
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = { message: text || 'Terjadi kesalahan pada server.' };
  }

  if (!response.ok) {
    const errors = (data.errors as Record<string, string[]>) || undefined;
    const firstFieldError = errors ? Object.values(errors)[0]?.[0] : undefined;
    const message =
      (typeof data.message === 'string' && data.message) ||
      firstFieldError ||
      `Permintaan gagal (${response.status})`;
    throw new ApiError(message, response.status, errors);
  }

  return data as T;
}

export async function uploadImageFile(
  file: File,
  folder: 'products' | 'reviews' | 'avatars' | 'stores' = 'products'
): Promise<{ url: string; path: string }> {
  const formData = new FormData();
  formData.append('file', file);
  formData.append('folder', folder);

  return apiFetch<{ url: string; path: string }>('/uploads', {
    method: 'POST',
    body: formData,
  });
}
