import { type QueryClient, useQuery } from '@tanstack/react-query';
import { type AdminTeacher, fetchAdminMe } from '@/api/adminAuth.api';
import { type StudentUser, fetchStudentMe } from '@/api/studentAuth.api';

export type SessionRole = 'owner' | 'admin' | 'student';

const DUMMY_ORIGIN = 'https://chemora.local';

export function roleHomePath(role: SessionRole): string {
  if (role === 'owner') return '/owner';
  if (role === 'admin') return '/admin';
  return '/app';
}

export function resolveSafeNextPath(rawNext: string | null, role: SessionRole): string {
  const fallback = roleHomePath(role);
  if (!rawNext || !rawNext.startsWith('/') || rawNext.startsWith('//') || rawNext.includes('\\')) {
    return fallback;
  }

  let parsed: URL;
  try {
    parsed = new URL(rawNext, DUMMY_ORIGIN);
  } catch {
    return fallback;
  }

  if (parsed.origin !== DUMMY_ORIGIN) {
    return fallback;
  }

  const normalizedPath = parsed.pathname;

  if (role === 'owner') {
    const isOwnerScope = normalizedPath === '/owner' || normalizedPath.startsWith('/owner/');
    if (isOwnerScope) {
      return `${normalizedPath}${parsed.search}${parsed.hash}`;
    }
    if (normalizedPath === '/admin/users' || normalizedPath.startsWith('/admin/users/')) {
      const remapped = normalizedPath.replace(/^\/admin\/users/, '/owner/users');
      return `${remapped}${parsed.search}${parsed.hash}`;
    }
    return fallback;
  }

  if (role === 'admin') {
    const isAdminScope = normalizedPath === '/admin' || normalizedPath.startsWith('/admin/');
    const isDisallowed =
      normalizedPath === '/admin/login' ||
      normalizedPath.startsWith('/admin/login/') ||
      normalizedPath === '/admin/users' ||
      normalizedPath.startsWith('/admin/users/');
    if (!isAdminScope || isDisallowed) {
      return fallback;
    }
    return `${normalizedPath}${parsed.search}${parsed.hash}`;
  }

  const isStudentScope = normalizedPath === '/app' || normalizedPath.startsWith('/app/');
  if (!isStudentScope) {
    return fallback;
  }

  return `${normalizedPath}${parsed.search}${parsed.hash}`;
}

export function clearPrivateFeatureQueries(queryClient: QueryClient): void {
  queryClient.removeQueries({
    predicate: (query) =>
      (query.queryKey[0] === 'admin' ||
        query.queryKey[0] === 'owner' ||
        query.queryKey[0] === 'student') &&
      query.queryKey[1] !== 'me',
  });
}

export async function applyAuthenticatedSession(
  queryClient: QueryClient,
  session:
    | { accountType: 'admin'; teacher: AdminTeacher }
    | { accountType: 'student'; student: StudentUser },
): Promise<void> {
  await Promise.all([
    queryClient.cancelQueries({ queryKey: ['admin', 'me'] }),
    queryClient.cancelQueries({ queryKey: ['student', 'me'] }),
  ]);

  clearPrivateFeatureQueries(queryClient);

  if (session.accountType === 'admin') {
    queryClient.setQueryData(['student', 'me'], null);
    queryClient.setQueryData(['admin', 'me'], session.teacher);
    return;
  }

  queryClient.setQueryData(['admin', 'me'], null);
  queryClient.setQueryData(['student', 'me'], session.student);
}

export function useActiveSessionRole(): SessionRole | null {
  const adminQuery = useQuery({
    queryKey: ['admin', 'me'],
    queryFn: fetchAdminMe,
    retry: false,
    staleTime: 60_000,
  });

  const studentQuery = useQuery({
    queryKey: ['student', 'me'],
    queryFn: fetchStudentMe,
    retry: false,
    staleTime: 60_000,
  });

  if (adminQuery.isPending || studentQuery.isPending) {
    return null;
  }

  if (adminQuery.data) {
    return adminQuery.data.role;
  }
  if (studentQuery.data) {
    return 'student';
  }
  return null;
}
