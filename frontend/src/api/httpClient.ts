const RAW_BASE_URL = import.meta.env.VITE_API_BASE_URL as string | undefined;
export const API_BASE_URL = (RAW_BASE_URL?.trim() || '/api/v1').replace(/\/+$/, '');

export interface ApiErrorPayload {
  code?: string;
  message?: string;
  details?: unknown[];
}

export class ApiError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly details: unknown[];

  constructor(status: number, code: string, message: string, details: unknown[] = []) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export type AuthScope = 'admin' | 'student';
type UnauthorizedHandler = (scope: AuthScope) => void;
let unauthorizedHandler: UnauthorizedHandler | null = null;

export function setUnauthorizedHandler(handler: UnauthorizedHandler | null): void {
  unauthorizedHandler = handler;
}

export interface RequestOptions extends Omit<RequestInit, 'body'> {
  body?: unknown;
  skipUnauthorizedHandler?: boolean;
  authScope?: AuthScope;
}

function detectAuthScope(path: string, explicit?: AuthScope): AuthScope | undefined {
  if (explicit) return explicit;
  if (path.startsWith('/admin') || path.startsWith('/owner')) return 'admin';
  if (path.startsWith('/student') || path.startsWith('/auth')) return 'student';
  return undefined;
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { body, headers, skipUnauthorizedHandler = false, authScope, ...rest } = options;
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const url = `${API_BASE_URL}${normalizedPath}`;

  const requestHeaders = new Headers(headers);
  if (body !== undefined && !requestHeaders.has('Content-Type')) {
    requestHeaders.set('Content-Type', 'application/json');
  }

  let response: Response;
  try {
    response = await fetch(url, {
      ...rest,
      headers: requestHeaders,
      credentials: 'include',
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError(
      0,
      'NETWORK_ERROR',
      'Không thể kết nối tới máy chủ Backend. Vui lòng kiểm tra kết nối mạng hoặc trạng thái server.',
    );
  }

  const contentType = response.headers.get('content-type') ?? '';
  const isJson = contentType.toLowerCase().includes('application/json');

  let payload: { data?: T; error?: ApiErrorPayload } | null = null;
  if (isJson) {
    try {
      payload = (await response.json()) as { data?: T; error?: ApiErrorPayload };
    } catch {
      throw new ApiError(
        response.status,
        'INVALID_RESPONSE',
        'Phản hồi JSON từ máy chủ không hợp lệ.',
      );
    }
  }

  if (!response.ok) {
    const errorCode = payload?.error?.code ?? `HTTP_${response.status}`;
    const errorMessage =
      payload?.error?.message ?? `Yêu cầu thất bại với mã trạng thái ${response.status}.`;
    const errorDetails = Array.isArray(payload?.error?.details) ? payload.error.details : [];

    if (response.status === 401 && !skipUnauthorizedHandler && unauthorizedHandler) {
      const scope = detectAuthScope(normalizedPath, authScope);
      if (scope) {
        unauthorizedHandler(scope);
      }
    }

    throw new ApiError(response.status, errorCode, errorMessage, errorDetails);
  }

  if (!isJson || !payload || typeof payload !== 'object' || !('data' in payload)) {
    throw new ApiError(
      response.status,
      'INVALID_RESPONSE',
      'Máy chủ không trả về dữ liệu JSON API hợp lệ (kiểm tra cấu hình proxy hoặc VITE_API_BASE_URL).',
    );
  }

  return payload.data as T;
}
