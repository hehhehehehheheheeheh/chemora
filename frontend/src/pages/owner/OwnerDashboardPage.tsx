import { useQuery } from '@tanstack/react-query';
import {
  Activity,
  FolderKanban,
  GraduationCap,
  RefreshCw,
  Settings,
  UserPlus,
  UsersRound,
} from 'lucide-react';
import { Link, useOutletContext } from 'react-router-dom';
import type { AdminTeacher } from '@/api/adminAuth.api';
import { ApiError } from '@/api/httpClient';
import { fetchOwnerOverview } from '@/api/owner.api';
import { LabCallout } from '@/components/chemistry/LabCallout';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { SystemStatusTag } from '@/components/ui/system-status-tag';

export default function OwnerDashboardPage() {
  const { teacher } = useOutletContext<{ teacher: AdminTeacher }>();
  const overviewQuery = useQuery({
    queryKey: ['owner', 'overview'],
    queryFn: fetchOwnerOverview,
  });

  if (overviewQuery.isPending) {
    return (
      <div className="mx-auto max-w-5xl space-y-5" role="status" aria-busy="true">
        <div className="h-24 animate-pulse rounded-[var(--radius-bento)] bg-surface-pastel/60" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-32 animate-pulse rounded-[var(--radius-card)] bg-surface-pastel/45" />
          ))}
        </div>
      </div>
    );
  }

  if (overviewQuery.isError) {
    const msg =
      overviewQuery.error instanceof ApiError
        ? overviewQuery.error.message
        : 'Không thể tải tổng quan hệ thống.';
    return (
      <div className="mx-auto max-w-5xl space-y-4">
        <LabCallout variant="warning" title="Không thể tải dữ liệu hệ thống" role="alert">
          {msg}
        </LabCallout>
        <Button variant="outline" onClick={() => void overviewQuery.refetch()}>
          <RefreshCw className="h-4 w-4" strokeWidth={1.6} />
          <span>Thử lại</span>
        </Button>
      </div>
    );
  }

  const { stats, settings, health } = overviewQuery.data;
  const totalUnassigned = stats.unassigned_chapters + stats.unassigned_exams;

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <section className="chemora-glass-strong chemora-noise rounded-[2rem] p-6 sm:p-7">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-2">
            <SystemStatusTag
              label={health.status === 'ok' ? 'HỆ THỐNG ỔN ĐỊNH · OWNER' : 'CẦN KIỂM TRA · OWNER'}
              tone={health.status === 'ok' ? 'success' : 'light'}
            />
            <h1 className="font-display text-2xl font-bold tracking-[-0.03em] text-ink sm:text-[2rem]">
              Xin chào, {teacher.full_name}
            </h1>
            <p className="max-w-2xl text-sm text-ink-muted">
              Quản trị hệ thống CHEMORA: cấp tài khoản Admin (giáo viên), quản lý học sinh, phân
              công nội dung cũ và cấu hình vận hành.
            </p>
          </div>
          <Button asChild variant="pulse" size="sm">
            <Link to="/owner/users/new">
              <UserPlus className="h-4 w-4" strokeWidth={1.7} />
              <span>Cấp tài khoản Admin</span>
            </Link>
          </Button>
        </div>
      </section>

      {stats.pending_review_admins > 0 ? (
        <LabCallout variant="warning" title="Tài khoản cựu biên tập viên đang chờ duyệt">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span>
              Có <strong>{stats.pending_review_admins}</strong> tài khoản chuyển từ vai trò biên tập
              viên cũ đang tạm khóa để tránh tự nâng quyền. Hãy xem và duyệt nếu cần cấp quyền Admin
              (giáo viên).
            </span>
            <Button asChild size="sm" variant="outline">
              <Link to="/owner/users">Xem danh sách Admin</Link>
            </Button>
          </div>
        </LabCallout>
      ) : null}

      {totalUnassigned > 0 ? (
        <LabCallout variant="lavender" title="Nội dung cũ chưa có giáo viên phụ trách">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span>
              Hiện còn <strong>{stats.unassigned_chapters}</strong> chương và{' '}
              <strong>{stats.unassigned_exams}</strong> đề thi cũ chưa phân công. Học sinh vẫn đọc
              được các nội dung đã xuất bản; giáo viên cần được phân công để chỉnh sửa.
            </span>
            <Button asChild size="sm" variant="secondary">
              <Link to="/owner/assignments">Phân công ngay</Link>
            </Button>
          </div>
        </LabCallout>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card glass className="chemora-card-lift">
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-[0.1em]">
              <UsersRound className="h-4 w-4 text-primary" strokeWidth={1.6} />
              <span>Admin (Giáo viên)</span>
            </CardDescription>
            <CardTitle className="font-display text-3xl font-bold text-ink tabular-nums">
              {stats.active_admins}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-ink-muted">
            Đang hoạt động · {stats.locked_admins} đã khóa
          </CardContent>
        </Card>

        <Card glass className="chemora-card-lift">
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-[0.1em]">
              <GraduationCap className="h-4 w-4 text-primary" strokeWidth={1.6} />
              <span>Học sinh</span>
            </CardDescription>
            <CardTitle className="font-display text-3xl font-bold text-ink tabular-nums">
              {stats.active_students}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-ink-muted">
            Đang hoạt động · {stats.locked_students} đã khóa
          </CardContent>
        </Card>

        <Card glass className="chemora-card-lift">
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-[0.1em]">
              <FolderKanban className="h-4 w-4 text-primary" strokeWidth={1.6} />
              <span>Chưa phân công</span>
            </CardDescription>
            <CardTitle className="font-display text-3xl font-bold text-primary tabular-nums">
              {totalUnassigned}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-ink-muted">
            {stats.unassigned_chapters} chương · {stats.unassigned_exams} đề thi
          </CardContent>
        </Card>

        <Card glass className="chemora-card-lift">
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-[0.1em]">
              <Activity className="h-4 w-4 text-primary" strokeWidth={1.6} />
              <span>Trạng thái</span>
            </CardDescription>
            <div className="pt-1.5">
              <SystemStatusTag
                label={health.status === 'ok' ? 'ỔN ĐỊNH' : 'CẦN KIỂM TRA'}
                tone={health.status === 'ok' ? 'success' : 'light'}
              />
            </div>
          </CardHeader>
          <CardContent className="text-xs text-ink-muted">
            SQLite ({health.journal_mode ?? 'wal'}) · Đăng ký HS:{' '}
            {settings.allow_student_registration ? 'Đang mở' : 'Đang đóng'}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Card glass bento className="chemora-card-lift flex flex-col justify-between p-6">
          <div className="space-y-2.5">
            <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl border border-powder-pink/65 bg-surface-pastel text-primary">
              <UsersRound className="h-5 w-5" strokeWidth={1.6} />
            </span>
            <h2 className="font-display text-lg font-bold tracking-[-0.02em] text-ink">
              Tài khoản Admin
            </h2>
            <p className="text-sm text-ink-muted">
              Cấp mới, duyệt cựu biên tập viên, khóa hoặc mở khóa giáo viên.
            </p>
          </div>
          <div className="pt-5">
            <Button asChild size="sm" variant="outline">
              <Link to="/owner/users">Mở danh sách Admin</Link>
            </Button>
          </div>
        </Card>

        <Card glass bento className="chemora-card-lift flex flex-col justify-between p-6">
          <div className="space-y-2.5">
            <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl border border-powder-pink/65 bg-surface-pastel text-primary">
              <FolderKanban className="h-5 w-5" strokeWidth={1.6} />
            </span>
            <h2 className="font-display text-lg font-bold tracking-[-0.02em] text-ink">
              Phân công nội dung cũ
            </h2>
            <p className="text-sm text-ink-muted">
              Giao các chương và đề thi cũ chưa có chủ cho đúng giáo viên phụ trách.
            </p>
          </div>
          <div className="pt-5">
            <Button asChild size="sm" variant="outline">
              <Link to="/owner/assignments">Mở phân công</Link>
            </Button>
          </div>
        </Card>

        <Card glass bento className="chemora-card-lift flex flex-col justify-between p-6">
          <div className="space-y-2.5">
            <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl border border-powder-pink/65 bg-surface-pastel text-primary">
              <Settings className="h-5 w-5" strokeWidth={1.6} />
            </span>
            <h2 className="font-display text-lg font-bold tracking-[-0.02em] text-ink">
              Cấu hình &amp; Nhật ký
            </h2>
            <p className="text-sm text-ink-muted">
              Bật/tắt tự đăng ký học sinh và theo dõi nhật ký quản trị hệ thống.
            </p>
          </div>
          <div className="flex flex-wrap gap-2 pt-5">
            <Button asChild size="sm" variant="outline">
              <Link to="/owner/settings">Cấu hình</Link>
            </Button>
            <Button asChild size="sm" variant="ghost">
              <Link to="/owner/audit-logs">Xem nhật ký</Link>
            </Button>
          </div>
        </Card>
      </div>
    </div>
  );
}
