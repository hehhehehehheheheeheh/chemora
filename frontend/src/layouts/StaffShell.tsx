import { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  Loader2,
  LogOut,
  Menu,
  RefreshCw,
  X,
  type LucideIcon,
} from 'lucide-react';
import { Link, NavLink, Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { type StaffRole, fetchAdminMe, logoutAdmin } from '@/api/adminAuth.api';
import { ApiError } from '@/api/httpClient';
import { ChemoraMark } from '@/components/chemistry/ChemoraMark';
import { LabCallout } from '@/components/chemistry/LabCallout';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { SystemStatusTag } from '@/components/ui/system-status-tag';
import { cn } from '@/lib/utils';
import StaffPasswordPage from '@/pages/admin/StaffPasswordPage';
import { clearPrivateFeatureQueries, roleHomePath } from '@/pages/auth/authSession';

export interface StaffNavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  end?: boolean;
}

interface StaffShellProps {
  expectedRole: StaffRole;
  brandTitle: string;
  brandSubtitle: string;
  navHeading: string;
  headerTitle: string;
  roleBadgeLabel: string;
  navItems: readonly StaffNavItem[];
}

export function StaffShell({
  expectedRole,
  brandTitle,
  brandSubtitle,
  navHeading,
  headerTitle,
  roleBadgeLabel,
  navItems,
}: StaffShellProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [logoutError, setLogoutError] = useState<string | null>(null);
  const openMenuButtonRef = useRef<HTMLButtonElement>(null);
  const closeMenuButtonRef = useRef<HTMLButtonElement>(null);
  const location = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const meQuery = useQuery({
    queryKey: ['admin', 'me'],
    queryFn: fetchAdminMe,
    retry: false,
    staleTime: 60_000,
  });

  useEffect(() => {
    if (!mobileMenuOpen) return;
    closeMenuButtonRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMobileMenuOpen(false);
        openMenuButtonRef.current?.focus();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [mobileMenuOpen]);

  const closeMobileMenu = () => {
    setMobileMenuOpen(false);
    openMenuButtonRef.current?.focus();
  };

  const logoutMutation = useMutation({
    mutationFn: logoutAdmin,
    onSuccess: () => {
      setLogoutError(null);
      queryClient.setQueryData(['admin', 'me'], null);
      clearPrivateFeatureQueries(queryClient);
      navigate('/login', { replace: true });
    },
    onError: (err) => {
      if (err instanceof ApiError && err.status === 401) {
        queryClient.setQueryData(['admin', 'me'], null);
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

  if (meQuery.isPending) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-bg text-ink-muted">
        <Loader2 className="mr-2 h-5 w-5 animate-spin text-primary" strokeWidth={1.6} />
        <span className="text-sm">Đang xác minh phiên làm việc...</span>
      </div>
    );
  }

  if (meQuery.isError) {
    const message =
      meQuery.error instanceof ApiError
        ? meQuery.error.message
        : 'Không thể kết nối tới máy chủ.';
    return (
      <div className="flex min-h-dvh items-center justify-center bg-bg-viewport bg-rose-grid-60 px-4">
        <div className="chemora-glass-strong w-full max-w-md space-y-4 rounded-[2rem] p-6">
          <LabCallout variant="warning" title="Lỗi kết nối máy chủ" role="alert">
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
    const defaultRoot = roleHomePath(expectedRole);
    const loginTarget =
      nextPath && nextPath !== defaultRoot
        ? `/login?next=${encodeURIComponent(nextPath)}`
        : '/login';
    return <Navigate to={loginTarget} replace />;
  }

  const teacher = meQuery.data;

  if (teacher.must_change_password) {
    return <StaffPasswordPage username={teacher.username ?? teacher.email} />;
  }

  if (teacher.role !== expectedRole) {
    // Preserve /admin/users -> /owner/users redirect for Owner
    if (
      teacher.role === 'owner' &&
      (location.pathname === '/admin/users' || location.pathname.startsWith('/admin/users/'))
    ) {
      const remapped = location.pathname.replace(/^\/admin\/users/, '/owner/users');
      return <Navigate to={`${remapped}${location.search}`} replace />;
    }
    return <Navigate to={roleHomePath(teacher.role)} replace />;
  }

  const sidebarContent = (
    <div className="flex h-full flex-col">
      <div className="flex h-16 items-center gap-2.5 border-b border-border/80 px-4">
        <ChemoraMark size="sm" variant="solid" />
        <div className="min-w-0 leading-none">
          <p className="truncate font-display text-sm font-bold tracking-[-0.03em] text-ink">
            {brandTitle}
          </p>
          <span className="mt-1 inline-flex max-w-full items-center truncate rounded-full bg-surface-pastel px-2 py-0.5 font-mono text-[9px] font-semibold uppercase tracking-[0.12em] text-ink">
            {brandSubtitle}
          </span>
        </div>
      </div>

      <nav className="flex-1 space-y-1.5 overflow-y-auto p-3" aria-label={navHeading}>
        <p className="px-3 pb-1 pt-2 font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-ink-muted/85">
          {navHeading}
        </p>
        {navItems.map((item) => {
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

        <div className="my-2.5 border-t border-border/80" />
        <Link
          to="/"
          onClick={() => setMobileMenuOpen(false)}
          className="flex min-h-[44px] items-center gap-2.5 rounded-full border border-transparent px-3.5 py-2 text-sm font-medium text-ink-muted transition-colors hover:bg-surface-pastel/70 hover:text-ink"
        >
          <ArrowLeft className="h-4 w-4 shrink-0" strokeWidth={1.6} />
          <span>Về trang giới thiệu</span>
        </Link>
      </nav>

      <div className="border-t border-border/80 bg-white-rose/70 p-4">
        <div className="mb-3 space-y-1">
          <p className="truncate font-display text-sm font-semibold text-ink">{teacher.full_name}</p>
          <p className="truncate font-mono text-[11px] text-ink-muted">
            {teacher.username ? `@${teacher.username}` : teacher.email}
          </p>
          <div className="pt-1">
            <Badge variant="lavender">{roleBadgeLabel}</Badge>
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
    <div className="flex min-h-dvh bg-bg-viewport bg-rose-grid-60 text-ink">
      <a href="#main-content" className="skip-link">
        Bỏ qua điều hướng đến nội dung chính
      </a>

      {/* Floating Desktop Sidebar */}
      <aside className="hidden w-[268px] shrink-0 p-3 pr-0 lg:block">
        <div className="chemora-glass-strong sticky top-3 h-[calc(100dvh-1.5rem)] overflow-hidden rounded-[1.75rem]">
          {sidebarContent}
        </div>
      </aside>

      {/* Mobile Glass Drawer */}
      {mobileMenuOpen ? (
        <div
          className="fixed inset-0 z-50 lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label={navHeading}
        >
          <div
            className="fixed inset-0 bg-plum-ink/30 backdrop-blur-xs"
            onClick={closeMobileMenu}
            aria-hidden="true"
          />
          <aside className="chemora-glass-strong fixed inset-y-3 left-3 flex w-[280px] max-w-[84dvw] flex-col overflow-hidden rounded-[1.75rem]">
            <button
              ref={closeMenuButtonRef}
              type="button"
              onClick={closeMobileMenu}
              className="absolute right-3 top-3 z-10 flex h-10 w-10 items-center justify-center rounded-full border border-border-strong/70 bg-white/85 text-ink-muted hover:bg-surface-pastel hover:text-ink"
              aria-label="Đóng menu"
            >
              <X className="h-5 w-5" strokeWidth={1.6} />
            </button>
            {sidebarContent}
          </aside>
        </div>
      ) : null}

      <div className="flex min-w-0 flex-1 flex-col">
        <div className="sticky top-0 z-20 px-3 pt-3 sm:px-5 lg:px-6">
          <header className="chemora-glass-strong flex h-15 items-center justify-between rounded-full px-3 sm:px-5">
            <div className="flex min-w-0 items-center gap-3">
              <button
                ref={openMenuButtonRef}
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-border-strong/70 bg-white/85 text-ink hover:bg-surface-pastel/70 lg:hidden"
                aria-label="Mở menu điều hướng"
                aria-expanded={mobileMenuOpen}
              >
                <Menu className="h-5 w-5" strokeWidth={1.6} />
              </button>
              <span className="truncate font-display text-base font-bold tracking-[-0.02em] text-ink">
                {headerTitle}
              </span>
            </div>
            <SystemStatusTag label={roleBadgeLabel} className="hidden sm:inline-flex" />
          </header>
        </div>

        <main id="main-content" className="flex-1 p-4 sm:p-6 lg:p-8">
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

          <Outlet context={{ teacher }} />
        </main>
      </div>
    </div>
  );
}
