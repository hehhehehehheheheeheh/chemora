import { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Award,
  BarChart3,
  Bookmark,
  BookOpen,
  ClipboardCheck,
  FileText,
  FlaskConical,
  Gamepad2,
  LayoutDashboard,
  Loader2,
  LogOut,
  Menu,
  RefreshCw,
  SearchCheck,
  Users,
  X,
} from 'lucide-react';
import { Link, NavLink, Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { ApiError } from '@/api/httpClient';
import { fetchStudentMe, logoutStudentApi, type StudentUser } from '@/api/studentAuth.api';
import { ChemoraMark } from '@/components/chemistry/ChemoraMark';
import { LabCallout } from '@/components/chemistry/LabCallout';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { SystemStatusTag } from '@/components/ui/system-status-tag';
import { cn } from '@/lib/utils';
import { clearPrivateFeatureQueries } from '@/pages/auth/authSession';

export function useStudentAuthGuard() {
  return useQuery({
    queryKey: ['student', 'me'],
    queryFn: fetchStudentMe,
    retry: false,
    staleTime: 60_000,
  });
}

export function StudentAuthGuard({
  children,
}: {
  children: (student: StudentUser) => React.ReactNode;
}) {
  const location = useLocation();
  const meQuery = useStudentAuthGuard();

  if (meQuery.isPending) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-bg text-ink-muted">
        <Loader2 className="mr-2 h-5 w-5 animate-spin text-primary" strokeWidth={1.6} />
        <span className="text-sm">Đang xác minh tài khoản học sinh...</span>
      </div>
    );
  }

  if (meQuery.isError) {
    const message =
      meQuery.error instanceof ApiError
        ? meQuery.error.message
        : 'Không thể kết nối máy chủ để xác minh phiên đăng nhập.';
    return (
      <div className="flex min-h-dvh items-center justify-center bg-bg-viewport bg-rose-grid-60 px-4">
        <div className="chemora-glass-strong w-full max-w-md space-y-4 rounded-[2rem] p-6">
          <LabCallout variant="warning" title="Không thể xác minh phiên làm việc" role="alert">
            {message}
          </LabCallout>
          <div className="flex items-center gap-3">
            <Button onClick={() => void meQuery.refetch()}>
              <RefreshCw className="h-4 w-4" strokeWidth={1.6} />
              <span>Thử lại</span>
            </Button>
            <Button asChild variant="outline">
              <Link to="/login">Về trang đăng nhập</Link>
            </Button>
          </div>
        </div>
      </div>
    );
  }

  if (!meQuery.data) {
    const nextPath = `${location.pathname}${location.search}`;
    const loginTarget =
      nextPath && nextPath !== '/app' ? `/login?next=${encodeURIComponent(nextPath)}` : '/login';
    return <Navigate to={loginTarget} replace />;
  }

  return <>{children(meQuery.data)}</>;
}

const STUDENT_NAV = [
  { to: '/app', label: 'Tổng quan', icon: LayoutDashboard, end: true },
  { to: '/app/insights', label: 'Phân tích năng lực', icon: BarChart3, end: false },
  { to: '/app/learn', label: 'Bài học', icon: BookOpen, end: false },
  { to: '/app/materials', label: 'Lộ trình & tài liệu', icon: FileText, end: false },
  { to: '/app/lab', label: 'Phòng thí nghiệm', icon: FlaskConical, end: false },
  { to: '/app/exams', label: 'Đề thi', icon: ClipboardCheck, end: false },
  { to: '/app/library', label: 'Thư viện của tôi', icon: Bookmark, end: false },
  { to: '/app/classes', label: 'Lớp học của tôi', icon: Users, end: false },
  { to: '/app/rooms', label: 'Phòng trò chơi', icon: Gamepad2, end: false },
  { to: '/app/tutor', label: 'Trợ lý tra cứu', icon: SearchCheck, end: false },
  { to: '/app/achievements', label: 'Thành tích cá nhân', icon: Award, end: false },
] as const;

export function StudentLayout() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [logoutError, setLogoutError] = useState<string | null>(null);
  const openMenuRef = useRef<HTMLButtonElement>(null);
  const closeMenuRef = useRef<HTMLButtonElement>(null);
  const location = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const isReadingMode = location.pathname.startsWith('/app/lessons/');

  const currentSectionTitle =
    STUDENT_NAV.find((item) =>
      item.end ? location.pathname === item.to : location.pathname.startsWith(item.to),
    )?.label ?? 'Không gian học tập';

  useEffect(() => {
    if (!mobileMenuOpen) return;
    closeMenuRef.current?.focus();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMobileMenuOpen(false);
        openMenuRef.current?.focus();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [mobileMenuOpen]);

  const closeMenu = () => {
    setMobileMenuOpen(false);
    openMenuRef.current?.focus();
  };

  const logoutMutation = useMutation({
    mutationFn: logoutStudentApi,
    onSuccess: () => {
      setLogoutError(null);
      queryClient.setQueryData(['student', 'me'], null);
      clearPrivateFeatureQueries(queryClient);
      navigate('/login', { replace: true });
    },
    onError: (err) => {
      if (err instanceof ApiError && err.status === 401) {
        queryClient.setQueryData(['student', 'me'], null);
        clearPrivateFeatureQueries(queryClient);
        navigate('/login', { replace: true });
        return;
      }
      setLogoutError(
        err instanceof ApiError
          ? `Chưa thể xác nhận đăng xuất: ${err.message}`
          : 'Không thể kết nối máy chủ để đăng xuất. Vui lòng thử lại.',
      );
    },
  });

  return (
    <StudentAuthGuard>
      {(student) => {
        const gradeBadgeVariant =
          student.grade_id === 12 ? 'grade12' : student.grade_id === 11 ? 'grade11' : 'grade10';

        const navTree = (
          <div className="flex h-full flex-col">
            <div className="flex h-16 items-center justify-between gap-2.5 border-b border-border/80 px-4">
              <Link
                to="/app"
                onClick={() => setMobileMenuOpen(false)}
                className="flex min-w-0 items-center gap-2.5"
              >
                <ChemoraMark size="sm" variant="solid" />
                <div className="min-w-0 leading-none">
                  <p className="font-display text-sm font-bold tracking-[-0.03em] text-ink">
                    CHEMORA
                  </p>
                  <span className="mt-1 inline-flex items-center rounded-full bg-surface-pastel px-2 py-0.5 font-mono text-[9px] font-semibold uppercase tracking-[0.12em] text-ink">
                    HỌC SINH · HÓA {student.grade_id ?? 10}
                  </span>
                </div>
              </Link>
            </div>

            <nav className="flex-1 space-y-1.5 overflow-y-auto p-3" aria-label="Điều hướng học tập">
              <p className="px-3 pb-1 pt-2 font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-ink-muted/85">
                Học tập &amp; Thực hành
              </p>
              {STUDENT_NAV.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    onClick={() => setMobileMenuOpen(false)}
                    className={({ isActive }) =>
                      cn(
                        'flex min-h-[44px] items-center gap-2.5 rounded-full border px-3.5 py-2 text-sm transition-all duration-150',
                        isActive
                          ? 'border-primary bg-primary font-semibold text-primary-foreground shadow-[0_6px_16px_-6px_rgba(185,54,112,0.5)]'
                          : 'border-transparent font-medium text-ink-muted hover:border-border-strong/50 hover:bg-surface-pastel/75 hover:text-ink',
                      )
                    }
                  >
                    <Icon className="h-4 w-4 shrink-0" strokeWidth={1.7} />
                    <span>{item.label}</span>
                  </NavLink>
                );
              })}
            </nav>

            <div className="border-t border-border/80 bg-white-rose/70 p-4">
              <div className="mb-3 space-y-1">
                <p className="truncate font-display text-sm font-semibold text-ink">
                  {student.full_name}
                </p>
                <p className="truncate font-mono text-[11px] text-ink-muted">
                  {student.username ? `@${student.username}` : student.email}
                </p>
                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  <Badge variant={gradeBadgeVariant}>Hóa học {student.grade_id ?? 10}</Badge>
                  <Badge variant="lavender">Học sinh</Badge>
                </div>
              </div>
              <Button
                variant="outline"
                size="sm"
                className="w-full justify-start"
                onClick={() => logoutMutation.mutate()}
                disabled={logoutMutation.isPending}
              >
                {logoutMutation.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.6} />
                ) : (
                  <LogOut className="h-4 w-4" strokeWidth={1.6} />
                )}
                <span>Đăng xuất</span>
              </Button>
            </div>
          </div>
        );

        return (
          <div
            className={cn(
              'flex min-h-dvh text-ink',
              isReadingMode ? 'bg-bg' : 'bg-bg-viewport bg-rose-grid-60',
            )}
          >
            <a href="#main-content" className="skip-link">
              Bỏ qua điều hướng đến nội dung chính
            </a>

            {/* Floating Desktop Sidebar (264px) */}
            <aside className="hidden w-[268px] shrink-0 p-3 pr-0 lg:block">
              <div
                className={cn(
                  'sticky top-3 h-[calc(100dvh-1.5rem)] overflow-hidden rounded-[1.75rem]',
                  isReadingMode
                    ? 'border border-border bg-surface shadow-[var(--shadow-soft)]'
                    : 'chemora-glass-strong',
                )}
              >
                {navTree}
              </div>
            </aside>

            {/* Mobile Glass Drawer */}
            {mobileMenuOpen ? (
              <div
                className="fixed inset-0 z-50 lg:hidden"
                role="dialog"
                aria-modal="true"
                aria-label="Điều hướng học sinh"
              >
                <div
                  className="fixed inset-0 bg-plum-ink/30 backdrop-blur-xs"
                  onClick={closeMenu}
                  aria-hidden="true"
                />
                <aside className="chemora-glass-strong fixed inset-y-3 left-3 flex w-[280px] max-w-[84dvw] flex-col overflow-hidden rounded-[1.75rem]">
                  <button
                    ref={closeMenuRef}
                    type="button"
                    onClick={closeMenu}
                    className="absolute right-3 top-3 z-10 flex h-10 w-10 items-center justify-center rounded-full border border-border-strong/70 bg-white/85 text-ink-muted hover:bg-surface-pastel hover:text-ink"
                    aria-label="Đóng menu"
                  >
                    <X className="h-5 w-5" strokeWidth={1.6} />
                  </button>
                  {navTree}
                </aside>
              </div>
            ) : null}

            <div className="flex min-w-0 flex-1 flex-col">
              {/* Floating Sticky Workspace Top Header */}
              <div className="sticky top-0 z-20 px-3 pt-3 sm:px-5 lg:px-6">
                <header
                  className={cn(
                    'flex h-15 items-center justify-between rounded-full px-3 sm:px-5',
                    isReadingMode
                      ? 'border border-border bg-surface/95 shadow-[var(--shadow-soft)]'
                      : 'chemora-glass-strong',
                  )}
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <button
                      ref={openMenuRef}
                      type="button"
                      onClick={() => setMobileMenuOpen(true)}
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-border-strong/70 bg-white/85 text-ink hover:bg-surface-pastel/70 lg:hidden"
                      aria-label="Mở menu học tập"
                      aria-expanded={mobileMenuOpen}
                    >
                      <Menu className="h-5 w-5" strokeWidth={1.6} />
                    </button>
                    <div className="flex items-center gap-2 lg:hidden">
                      <ChemoraMark size="sm" variant="solid" />
                      <span className="font-display text-sm font-bold tracking-tight text-ink">
                        CHEMORA
                      </span>
                    </div>
                    <span className="hidden truncate font-display text-base font-bold tracking-[-0.02em] text-ink lg:inline">
                      {currentSectionTitle}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <SystemStatusTag
                      label={`HÓA HỌC ${student.grade_id ?? 10}`}
                      pulse={!isReadingMode}
                    />
                  </div>
                </header>
              </div>

              <main
                id="main-content"
                className="mx-auto w-full max-w-[1220px] flex-1 px-4 py-6 sm:px-6 sm:py-7 lg:px-8"
              >
                {logoutError ? (
                  <LabCallout
                    variant="warning"
                    title="Chưa thể xác nhận đăng xuất"
                    role="alert"
                    className="mb-6"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <span>{logoutError}</span>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => logoutMutation.mutate()}
                        disabled={logoutMutation.isPending}
                      >
                        Thử lại
                      </Button>
                    </div>
                  </LabCallout>
                ) : null}
                <Outlet context={{ student }} />
              </main>
            </div>
          </div>
        );
      }}
    </StudentAuthGuard>
  );
}
