import type { AdminTeacher } from './adminAuth.api';
import { apiRequest } from './httpClient';
import type { StudentUser } from './studentAuth.api';

export interface LoginPayload {
  identifier: string;
  password: string;
}

export type UnifiedLoginResponse =
  | {
      account_type: 'admin';
      teacher: AdminTeacher;
      expires_at: string;
    }
  | {
      account_type: 'student';
      student: StudentUser;
      expires_at: string;
    };

export function loginApi(payload: LoginPayload): Promise<UnifiedLoginResponse> {
  return apiRequest<UnifiedLoginResponse>('/auth/login', {
    method: 'POST',
    body: payload,
    skipUnauthorizedHandler: true,
  });
}
