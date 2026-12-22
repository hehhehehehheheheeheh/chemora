import { ApiError, apiRequest } from './httpClient';

export type StaffRole = 'owner' | 'admin';

export interface AdminTeacher {
  id: string;
  username: string | null;
  email: string;
  full_name: string;
  role: StaffRole;
  must_change_password: boolean;
}

export interface MeResponse {
  teacher: AdminTeacher;
}

export function logoutAdmin(): Promise<{ logged_out: boolean }> {
  return apiRequest<{ logged_out: boolean }>('/admin/auth/logout', {
    method: 'POST',
    skipUnauthorizedHandler: true,
    authScope: 'admin',
  });
}

// Returns null cleanly on 401 so TanStack Query observers settle without stalling;
// network / 5xx errors still reject so UI can display an honest retry state.
export async function fetchAdminMe(): Promise<AdminTeacher | null> {
  try {
    const res = await apiRequest<MeResponse>('/admin/auth/me', {
      method: 'GET',
      skipUnauthorizedHandler: true,
      authScope: 'admin',
    });
    return res.teacher;
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) {
      return null;
    }
    throw err;
  }
}

export function changeStaffPassword(current_password: string, new_password: string) {
  return apiRequest<{ logged_out: boolean }>('/admin/auth/change-password', {
    method: 'POST',
    body: { current_password, new_password },
    authScope: 'admin',
  });
}
