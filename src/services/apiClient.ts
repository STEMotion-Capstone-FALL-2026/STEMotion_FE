/**
 * STEMotion Front-End - Base API Client
 * Talks to the Spring Boot API. Failures surface as ApiError with localized
 * Vietnamese user-facing messages so raw backend English never leaks to the UI.
 */

import { formatApiErrorMessage } from '../lib/errorMessages';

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

/**
 * Messages shown for the business-rule refusals (role lock, self-review, concurrent decisions).
 * The backend message is English and technical; these say what the user can do next.
 */
export const BUSINESS_RULE_MESSAGES: Record<string, string> = {
  ROLE_LOCKED:
    'Vai trò được cố định từ lúc vào không gian làm việc và không thể thay đổi; vai trò trong dự án luôn trùng vai trò này.',
  ROLE_HISTORY_CONFLICT:
    'Người này đã có hoạt động trong không gian làm việc với một vai trò khác, nên chỉ có thể được thêm lại với đúng vai trò đó.',
  SELF_REVIEW_FORBIDDEN:
    'Bạn đã tham gia soạn hoặc dựng nội dung này nên không thể tự duyệt. Một người duyệt khác cần ra quyết định.',
  PROJECT_BUSY: 'Dự án đang được xử lý bởi một thao tác khác. Vui lòng tải lại và thử lại.',
  WORKSPACE_READ_ONLY:
    'Không gian làm việc này đang tạm ngưng hoặc đã lưu trữ: chỉ xem được, không thay đổi được. Liên hệ Admin để kích hoạt lại.',
  WORKSPACE_RENDER_RUNNING:
    'Không gian làm việc đang có video được kết xuất. Hãy chờ kết xuất xong hoặc huỷ kết xuất trước khi tạm ngưng hay lưu trữ.',
  WORKSPACE_STATUS_REASON_REQUIRED: 'Cần nhập lý do cho thay đổi trạng thái này.',
  WORKSPACE_TRANSITION_NOT_ALLOWED:
    'Không thể chuyển sang trạng thái này. Được phép: Hoạt động ⇄ Tạm ngưng, Hoạt động/Tạm ngưng → Lưu trữ, Lưu trữ → Hoạt động.',
  PROJECT_WITHDRAWN:
    'Clip đã bị gỡ xuất bản: không kết xuất, duyệt hay xuất bản lại được. Muốn sửa, hãy lưu trữ dự án này và tạo dự án mới.',
  PROJECT_NOT_PUBLISHED: 'Chỉ gỡ được clip đang ở trạng thái đã xuất bản.',
  WITHDRAW_REASON_REQUIRED: 'Cần nhập lý do gỡ xuất bản (tối đa 2000 ký tự).',
};

export class ApiError extends Error {
  code: string;
  status: number;
  details?: any;
  retryAfterSeconds?: number;
  /** Original raw message from Backend (kept for technical diagnostics only). */
  rawMessage?: string;

  constructor(
    message: string,
    code: string = 'UNKNOWN_ERROR',
    status: number = 500,
    details?: any,
    retryAfterSeconds?: number,
    rawMessage?: string
  ) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
    this.status = status;
    this.details = details;
    this.retryAfterSeconds = retryAfterSeconds;
    this.rawMessage = rawMessage;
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

  async request<T>(endpoint: string, options: RequestInit & { anonymous?: boolean; asFile?: boolean; onResponseHeaders?: (headers: Headers) => void } = {}): Promise<T> {
    const { anonymous = false, asFile = false, onResponseHeaders, ...fetchOptions } = options;
    const url = `${this.getBaseUrl()}${endpoint.startsWith('/') ? endpoint : '/' + endpoint}`;
    const token = anonymous ? null : this.getAuthToken();

    const headers: Record<string, string> = {
      // The browser writes the multipart boundary itself.
      ...(fetchOptions.body instanceof FormData ? {} : { 'Content-Type': 'application/json' }),
      'Accept': asFile ? '*/*' : 'application/json',
      ...(token ? { 'Authorization': `Bearer ${token}` } : {}),
      ...((options.headers as Record<string, string>) || {}),
    };

    try {
      const response = await fetch(url, {
        ...fetchOptions,
        headers,
      });

      if (asFile && response.ok) return (await response.blob()) as T;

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
        const details = json.error?.details ?? json.details;
        const rawMessage = json.error?.message || json.message || response.statusText || 'API Request Failed';
        const friendlyMessage =
          BUSINESS_RULE_MESSAGES[code] ||
          formatApiErrorMessage(rawMessage, code, response.status, details);
        throw new ApiError(
          friendlyMessage,
          code,
          response.status,
          details,
          parseRetryAfter(response.headers?.get?.('Retry-After') ?? null),
          rawMessage
        );
      }

      onResponseHeaders?.(response.headers);
      return json.data !== undefined ? json.data : json;
    } catch (error: any) {
      if (error instanceof ApiError) {
        throw error;
      }
      const rawMessage = error?.message || '';
      throw new ApiError(
        formatApiErrorMessage(rawMessage, 'NETWORK_ERROR', 0),
        'NETWORK_ERROR',
        0,
        undefined,
        undefined,
        rawMessage || undefined
      );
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

  /** Multipart upload; the caller builds the parts. */
  async postForm<T>(endpoint: string, form: FormData): Promise<T> {
    return this.request<T>(endpoint, { method: 'POST', body: form });
  },

  /** A file the API serves only to signed-in people, so a plain link cannot open it. */
  async getFile(endpoint: string): Promise<Blob> {
    return this.request<Blob>(endpoint, { method: 'GET', asFile: true });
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
