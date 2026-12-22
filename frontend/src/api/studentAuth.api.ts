import { ApiError, apiRequest } from './httpClient';

export interface StudentUser {
  id: string;
  username: string | null;
  email: string;
  full_name: string;
  grade_id: number | null;
  learning_goal: string | null;
}

export interface StudentRegisterPayload {
  username: string;
  email: string;
  password: string;
  full_name: string;
  grade_id?: number;
  learning_goal?: string;
}

export interface StudentAuthResponse {
  student: StudentUser;
  expires_at: string;
}

export function registerStudentApi(payload: StudentRegisterPayload): Promise<StudentAuthResponse> {
  return apiRequest<StudentAuthResponse>('/auth/register', {
    method: 'POST',
    body: payload,
    skipUnauthorizedHandler: true,
    authScope: 'student',
  });
}

export function logoutStudentApi(): Promise<{ logged_out: boolean }> {
  return apiRequest<{ logged_out: boolean }>('/auth/logout', {
    method: 'POST',
    skipUnauthorizedHandler: true,
    authScope: 'student',
  });
}

export async function fetchStudentMe(): Promise<StudentUser | null> {
  try {
    const res = await apiRequest<{ student: StudentUser }>('/auth/me', {
      method: 'GET',
      skipUnauthorizedHandler: true,
      authScope: 'student',
    });
    return res.student;
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) {
      return null;
    }
    throw err;
  }
}

export async function updateStudentProfileApi(payload: {
  full_name?: string;
  grade_id?: number;
  learning_goal?: string | null;
}): Promise<StudentUser> {
  const res = await apiRequest<{ student: StudentUser }>('/auth/profile', {
    method: 'PATCH',
    body: payload,
    authScope: 'student',
  });
  return res.student;
}

export function fetchPublicRegistrationStatus(): Promise<{ allow_student_registration: boolean }> {
  return apiRequest<{ allow_student_registration: boolean }>('/public/registration-status', {
    method: 'GET',
    skipUnauthorizedHandler: true,
  });
}
