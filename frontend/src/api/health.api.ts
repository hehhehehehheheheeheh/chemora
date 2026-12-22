import { API_BASE_URL, ApiError } from './httpClient';

export interface HealthResponse {
  status: 'ok' | 'degraded';
  services: {
    api: 'up';
    database: 'up' | 'down';
  };
  schema_ready?: boolean;
  database_engine?: 'sqlite';
  journal_mode?: string | null;
  timestamp: string;
  uptime_seconds: number;
}

// Health endpoint intentionally returns 503 with structured { data } when DB/schema is degraded
export async function fetchHealth(): Promise<HealthResponse> {
  const url = `${API_BASE_URL}/public/health`;
  let response: Response;
  try {
    response = await fetch(url, {
      method: 'GET',
      credentials: 'include',
    });
  } catch {
    throw new ApiError(
      0,
      'NETWORK_ERROR',
      'Không thể kết nối tới API server. Vui lòng kiểm tra backend đã khởi chạy chưa.',
    );
  }

  const contentType = response.headers.get('content-type') ?? '';
  if (!contentType.toLowerCase().includes('application/json')) {
    throw new ApiError(
      response.status,
      'INVALID_RESPONSE',
      'Endpoint health không trả về JSON hợp lệ.',
    );
  }

  let parsed: { data?: HealthResponse; error?: { code?: string; message?: string } };
  try {
    parsed = (await response.json()) as {
      data?: HealthResponse;
      error?: { code?: string; message?: string };
    };
  } catch {
    throw new ApiError(response.status, 'INVALID_RESPONSE', 'Dữ liệu JSON health không đọc được.');
  }

  if (parsed?.data && parsed.data.services) {
    return parsed.data;
  }

  throw new ApiError(
    response.status,
    parsed?.error?.code ?? `HTTP_${response.status}`,
    parsed?.error?.message ?? 'Không thể kiểm tra trạng thái hệ thống.',
  );
}
