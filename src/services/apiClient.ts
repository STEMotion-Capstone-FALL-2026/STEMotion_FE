import { NETWORK_ERROR_MESSAGE, friendlyErrorMessage } from './errorMessages';

/**
 * STEMotion Front-End - Base API Client
 * Talks to the Spring Boot API. Failures surface as ApiError so the UI can
 * tell the user what went wrong instead of showing invented data.
 */

export interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
    details?: any;
  };
  meta?: {
    timestamp: string;
    requestId?: string;
  };
}

export class ApiError extends Error {
  code: string;
  status: number;
  details?: any;
  retryAfterSeconds?: number;
  /** The API's own error text, for debugging only; `message` is what the user reads. */
  serverMessage?: string;

  constructor(message: string, code: string = 'UNKNOWN_ERROR', status: number = 500, details?: any, retryAfterSeconds?: number) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
    this.status = status;
    this.details = details;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

/** Retry-After supports delta seconds and HTTP dates. Invalid/missing headers stay unknown. */
export function parseRetryAfter(value: string | null, now = Date.now()): number | undefined {
  if (value === null || !value.trim()) return undefined;
  if (/^-?\d+(\.\d+)?$/.test(value.trim()) && !/^\d+$/.test(value.trim())) return undefined;
  const seconds = /^\d+$/.test(value.trim()) ? Number(value) : (Date.parse(value) - now) / 1000;
  return Number.isFinite(seconds) ? Math.max(0, Math.ceil(seconds)) : undefined;
}

const TOKEN_KEY = 'stemotion_access_token';

export const apiClient = {
  getBaseUrl(): string {
    return (import.meta as any).env?.VITE_API_BASE_URL || 'http://localhost:8080/api/v1';
  },

  getAuthToken(): string | null {
    try {
      return localStorage.getItem(TOKEN_KEY);
    } catch {
      return null;
    }
  },

  setAuthToken(token: string): void {
    try {
      localStorage.setItem(TOKEN_KEY, token);
    } catch (e) {
      console.error('Failed to store auth token', e);
    }
  },

  removeAuthToken(): void {
    try {
      localStorage.removeItem(TOKEN_KEY);
    } catch (e) {
      console.error('Failed to remove auth token', e);
    }
  },

  async request<T>(endpoint: string, options: RequestInit & { anonymous?: boolean; onResponseHeaders?: (headers: Headers) => void } = {}): Promise<T> {
    const { anonymous = false, onResponseHeaders, ...fetchOptions } = options;
    const url = `${this.getBaseUrl()}${endpoint.startsWith('/') ? endpoint : '/' + endpoint}`;
    const token = anonymous ? null : this.getAuthToken();

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'Accept': 'application/json',
      ...(token ? { 'Authorization': `Bearer ${token}` } : {}),
      ...((options.headers as Record<string, string>) || {}),
    };

    try {
      const response = await fetch(url, {
        ...fetchOptions,
        headers,
      });

      const raw = await response.text();
      let json: any = {};
      if (raw) {
        try {
          json = JSON.parse(raw);
        } catch {
          throw new ApiError(
            'Máy chủ trả về dữ liệu không hợp lệ. Vui lòng thử lại hoặc kiểm tra backend.',
            'INVALID_RESPONSE',
            response.status
          );
        }
      }

      // An expired or revoked token invalidates the whole session, so drop it
      // and let the app fall back to the login screen instead of leaving the
      // studio half-loaded and every later request failing the same way.
      if (response.status === 401 && !anonymous && token === this.getAuthToken()) {
        this.removeAuthToken();
        window.dispatchEvent(new CustomEvent('stemotion:unauthorized'));
      }

      if (response.status === 403 && (json.error?.code === 'PASSWORD_CHANGE_REQUIRED' || json.code === 'PASSWORD_CHANGE_REQUIRED')) {
        window.dispatchEvent(new CustomEvent('stemotion:password-change-required'));
      }

      if (!response.ok || json.success === false) {
        const code = json.error?.code || json.code || `HTTP_${response.status}`;
        const serverMessage = json.error?.message || json.message || response.statusText || '';
        // The server's text is for developers; the user gets a Vietnamese sentence.
        console.warn(`[API] ${response.status} ${code} ${endpoint}: ${serverMessage}`);
        const error = new ApiError(
          friendlyErrorMessage(response.status, code, serverMessage),
          code,
          response.status,
          json.error?.details ?? json.details,
          parseRetryAfter(response.headers?.get?.('Retry-After') ?? null)
        );
        error.serverMessage = serverMessage;
        throw error;
      }

      onResponseHeaders?.(response.headers);
      return json.data !== undefined ? json.data : json;
    } catch (error: any) {
      if (error instanceof ApiError) {
        throw error;
      }
      console.warn(`[API] network error ${endpoint}: ${error?.message ?? error}`);
      const network = new ApiError(NETWORK_ERROR_MESSAGE, 'NETWORK_ERROR', 0);
      network.serverMessage = error?.message;
      throw network;
    }
  },

  async get<T>(endpoint: string, headers?: Record<string, string>): Promise<T> {
    return this.request<T>(endpoint, { method: 'GET', headers });
  },

  async getPage<T>(endpoint: string): Promise<{ data: T; total: number | null; page: number; size: number; pages: number | null }> {
    const meta = { total: null as number | null, page: 0, size: 20, pages: null as number | null };
    const data = await this.request<T>(endpoint, { method: 'GET', onResponseHeaders: headers => {
      const count = (name: string) => { const value = headers?.get?.(name); return value != null && /^\d+$/.test(value) && Number.isSafeInteger(Number(value)) ? Number(value) : null; };
      meta.total = count('X-Total-Count'); meta.pages = count('X-Total-Pages');
      meta.page = count('X-Page') ?? 0; meta.size = count('X-Size') ?? 20;
    }});
    return { data, ...meta };
  },

  async postPublic<T>(endpoint: string, body?: unknown): Promise<T> {
    return this.request<T>(endpoint, { method: 'POST', anonymous: true, body: JSON.stringify(body ?? {}) });
  },

  async post<T>(endpoint: string, body?: any, headers?: Record<string, string>): Promise<T> {
    return this.request<T>(endpoint, {
      method: 'POST',
      body: body ? JSON.stringify(body) : undefined,
      headers,
    });
  },

  async put<T>(endpoint: string, body?: any, headers?: Record<string, string>): Promise<T> {
    return this.request<T>(endpoint, {
      method: 'PUT',
      body: body ? JSON.stringify(body) : undefined,
      headers,
    });
  },

  async patch<T>(endpoint: string, body?: any, headers?: Record<string, string>): Promise<T> {
    return this.request<T>(endpoint, {
      method: 'PATCH',
      body: body ? JSON.stringify(body) : undefined,
      headers,
    });
  },

  async delete<T>(endpoint: string, headers?: Record<string, string>): Promise<T> {
    return this.request<T>(endpoint, { method: 'DELETE', headers });
  },
};
