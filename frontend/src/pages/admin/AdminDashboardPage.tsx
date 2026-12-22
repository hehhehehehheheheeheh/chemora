import { useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  BookOpen,
  ClipboardCheck,
  FilePlus2,
  FileText,
  Gamepad2,
  RefreshCw,
} from 'lucide-react';
import { Link, useOutletContext } from 'react-router-dom';
import type { AdminTeacher } from '@/api/adminAuth.api';
import { fetchAdminOverview } from '@/api/adminCms.api';
import { ApiError } from '@/api/httpClient';
import { LabCallout } from '@/components/chemistry/LabCallout';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { SystemStatusTag } from '@/components/ui/system-status-tag';

const EXAM_CATEGORY_LABELS: Record<string, string> = {
  practice: 'Luyện tập',
  chapter_test: 'Kiểm tra chương',
  semester: 'Ôn thi học kỳ',
  thpt_mock: 'Thi thử THPT',
};

export default function AdminDashboardPage() {
  const { teacher } = useOutletContext<{ teacher: AdminTeacher }>();

  const overviewQuery = useQuery({
    queryKey: ['admin', 'overview'],
    queryFn: fetchAdminOverview,
  });

  if (overviewQuery.isPending) {
    return (
      <div className="mx-auto max-w-6xl space-y-6" role="status" aria-busy="true">
        <div className="h-24 animate-pulse rounded-[var(--radius-bento)] bg-surface-pastel/60" />
        <div className="grid gap-4 md:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-40 animate-pulse rounded-[var(--radius-bento)] bg-surface-pastel/45" />
          ))}
        </div>
      </div>
    );
  }

  if (overviewQuery.isError) {
    const msg =
      overviewQuery.error instanceof ApiError
        ? overviewQuery.error.message
        : 'Không thể tải dữ liệu bảng giảng dạy.';
    return (
      <div className="mx-auto max-w-6xl space-y-4">
        <LabCallout variant="warning" title="Không thể tải bảng giảng dạy" role="alert">
          {msg}
        </LabCallout>
        <Button variant="outline" onClick={() => void overviewQuery.refetch()}>
          <RefreshCw className="h-4 w-4" strokeWidth={1.6} />
          <span>Thử lại</span>
        </Button>
      </div>
    );
  }

  const { stats, recent_lessons: recentLessons, recent_exams: recentExams } = overviewQuery.data;

  return (
    <div className="mx-auto max-w-6xl space-y-7">
      {/* Greeting Bento Header */}
      <section className="chemora-glass-strong chemora-noise rounded-[2rem] p-6 sm:p-7">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-2">
            <SystemStatusTag label="BẢNG GIẢNG DẠY · QUYỀN SỬA RIÊNG" />
            <h1 className="font-display text-2xl font-bold tracking-[-0.03em] text-ink sm:text-[2rem]">
              Xin chào, {teacher.full_name}
            </h1>
            <p className="max-w-2xl text-sm text-ink-muted">
              Không gian giảng dạy của riêng bạn: đăng lộ trình, giáo trình, bài học, đề thi và tổ
              chức phòng trò chơi Hóa học cho học sinh.
            </p>
          </div>
          <Button asChild variant="pulse" size="sm">
            <Link to="/admin/lessons/new">
              <FilePlus2 className="h-4 w-4" strokeWidth={1.7} />
              <span>Soạn bài học mới</span>
            </Link>
          </Button>
        </div>
      </section>

      {/* 3 Primary Teaching Bento Shortcuts */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card glass bento className="chemora-card-lift flex flex-col justify-between p-6">
          <div className="space-y-3">
            <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl border border-powder-pink/65 bg-surface-pastel text-primary">
              <FileText className="h-5 w-5" strokeWidth={1.6} />
            </span>
            <h2 className="font-display text-lg font-bold tracking-[-0.02em] text-ink">
              Đăng học liệu
            </h2>
            <p className="text-sm leading-relaxed text-ink-muted">
              Tải lên lộ trình học, giáo trình, đề cương (Markdown hoặc PDF) để học sinh vào học.
            </p>
          </div>
          <div className="pt-5">
            <Button asChild size="sm" variant="secondary" className="w-full justify-between">
              <Link to="/admin/materials">
                <span>Mở lộ trình &amp; tài liệu</span>
                <ArrowRight className="h-4 w-4" strokeWidth={1.6} />
              </Link>
            </Button>
          </div>
        </Card>

        <Card glass bento className="chemora-card-lift flex flex-col justify-between p-6">
          <div className="space-y-3">
            <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl border border-grade-10-fg/15 bg-grade-10-bg text-grade-10-fg">
              <ClipboardCheck className="h-5 w-5" strokeWidth={1.6} />
            </span>
            <h2 className="font-display text-lg font-bold tracking-[-0.02em] text-ink">Tạo đề</h2>
            <p className="text-sm leading-relaxed text-ink-muted">
              Biên soạn hoặc nhập đề JSON (trắc nghiệm, đúng/sai 4 ý, tính toán) và theo dõi điểm
              của học sinh.
            </p>
          </div>
          <div className="pt-5">
            <Button asChild size="sm" variant="secondary" className="w-full justify-between">
              <Link to="/admin/exams/new">
                <span>Tạo đề thi mới</span>
                <ArrowRight className="h-4 w-4" strokeWidth={1.6} />
              </Link>
            </Button>
          </div>
        </Card>

        <Card glass bento className="chemora-card-lift flex flex-col justify-between p-6">
          <div className="space-y-3">
            <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl border border-powder-pink/65 bg-surface-pink text-primary">
              <Gamepad2 className="h-5 w-5" strokeWidth={1.6} />
            </span>
            <h2 className="font-display text-lg font-bold tracking-[-0.02em] text-ink">
              Mở phòng chơi
            </h2>
            <p className="text-sm leading-relaxed text-ink-muted">
              Tạo phòng trò chơi theo mã (Nhanh tay hoặc Đấu kiến thức) từ bộ câu luyện tập đã xuất
              bản.
            </p>
          </div>
          <div className="pt-5">
            <Button asChild size="sm" variant="secondary" className="w-full justify-between">
              <Link to="/admin/rooms">
                <span>Quản lý phòng trò chơi</span>
                <ArrowRight className="h-4 w-4" strokeWidth={1.6} />
              </Link>
            </Button>
          </div>
        </Card>
      </div>

      {/* Instructor-Scoped Metrics */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card glass className="chemora-card-lift">
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-[0.1em]">
              <BookOpen className="h-4 w-4 text-primary" strokeWidth={1.6} />
              <span>Bài học xuất bản</span>
            </CardDescription>
            <CardTitle className="font-display text-3xl font-bold text-ink tabular-nums">
              {stats.published_lessons}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-ink-muted">
            {stats.draft_lessons} bản nháp · {stats.total_chapters} chương
          </CardContent>
        </Card>

        <Card glass className="chemora-card-lift">
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-[0.1em]">
              <FileText className="h-4 w-4 text-primary" strokeWidth={1.6} />
              <span>Lộ trình &amp; tài liệu</span>
            </CardDescription>
            <CardTitle className="font-display text-3xl font-bold text-ink tabular-nums">
              {stats.published_materials}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-ink-muted">
            Đang xuất bản / {stats.total_materials} học liệu của tôi
          </CardContent>
        </Card>

        <Card glass className="chemora-card-lift">
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-[0.1em]">
              <ClipboardCheck className="h-4 w-4 text-primary" strokeWidth={1.6} />
              <span>Đề thi của tôi</span>
            </CardDescription>
            <CardTitle className="font-display text-3xl font-bold text-ink tabular-nums">
              {stats.published_exams}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-ink-muted">
            Đang xuất bản / {stats.total_exams} đề đã tạo
          </CardContent>
        </Card>

        <Card glass className="chemora-card-lift">
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-[0.1em]">
              <Gamepad2 className="h-4 w-4 text-primary" strokeWidth={1.6} />
              <span>Phòng hoạt động</span>
            </CardDescription>
            <CardTitle className="font-display text-3xl font-bold text-primary tabular-nums">
              {stats.active_game_rooms}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-ink-muted">
            Phòng chờ hoặc đang diễn ra do bạn điều khiển
          </CardContent>
        </Card>
      </div>

      {/* Recent Instructor Content */}
      <div className="grid gap-5 lg:grid-cols-2">
        <Card glass bento>
          <CardHeader className="flex flex-row items-center justify-between gap-2 pb-3">
            <div>
              <CardTitle className="text-base">Bài học cập nhật gần đây</CardTitle>
              <CardDescription className="text-xs">
                Chỉ hiển thị các bài học thuộc quyền phụ trách của bạn.
              </CardDescription>
            </div>
            <Link to="/admin/lessons" className="font-mono text-xs font-semibold text-primary hover:underline">
              Xem tất cả →
            </Link>
          </CardHeader>
          <CardContent>
            {recentLessons.length === 0 ? (
              <div className="space-y-3 rounded-[1.25rem] border border-dashed border-border-strong/70 bg-white/60 p-5 text-center">
                <p className="text-sm text-ink-muted">Bạn chưa có bài học nào.</p>
                <Button asChild size="sm" variant="outline">
                  <Link to="/admin/lessons">Tạo chương &amp; bài học đầu tiên</Link>
                </Button>
              </div>
            ) : (
              <ul className="divide-y divide-border/80">
                {recentLessons.map((lesson) => (
                  <li
                    key={lesson.id}
                    className="-mx-2 flex items-center justify-between gap-3 rounded-2xl px-3 py-3 transition-colors hover:bg-surface-pastel/40"
                  >
                    <div className="min-w-0">
                      <Link
                        to={`/admin/lessons/${lesson.id}/edit`}
                        className="block truncate font-display text-sm font-semibold text-ink hover:text-primary"
                      >
                        {lesson.title}
                      </Link>
                      <p className="mt-0.5 truncate text-xs text-ink-muted">
                        {lesson.grade_id ? `Hóa ${lesson.grade_id}` : 'Chưa gắn khối'}
                        {lesson.chapter_title ? ` · ${lesson.chapter_title}` : ''}
                      </p>
                    </div>
                    <Badge variant={lesson.is_published ? 'success' : 'warning'}>
                      {lesson.is_published ? 'Xuất bản' : 'Nháp'}
                    </Badge>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card glass bento>
          <CardHeader className="flex flex-row items-center justify-between gap-2 pb-3">
            <div>
              <CardTitle className="text-base">Đề thi của bạn</CardTitle>
              <CardDescription className="text-xs">
                Nhấn vào đề để chỉnh sửa bản nháp hoặc xem kết quả học sinh.
              </CardDescription>
            </div>
            <Link to="/admin/exams" className="font-mono text-xs font-semibold text-primary hover:underline">
              Quản lý đề →
            </Link>
          </CardHeader>
          <CardContent>
            {recentExams.length === 0 ? (
              <div className="space-y-3 rounded-[1.25rem] border border-dashed border-border-strong/70 bg-white/60 p-5 text-center">
                <p className="text-sm text-ink-muted">Bạn chưa đăng đề thi nào.</p>
                <Button asChild size="sm" variant="outline">
                  <Link to="/admin/exams/new">Tạo hoặc nhập đề đầu tiên</Link>
                </Button>
              </div>
            ) : (
              <ul className="divide-y divide-border/80">
                {recentExams.map((exam) => (
                  <li
                    key={exam.id}
                    className="-mx-2 flex items-center justify-between gap-3 rounded-2xl px-3 py-3 transition-colors hover:bg-surface-pastel/40"
                  >
                    <div className="min-w-0">
                      <Link
                        to={`/admin/exams/${exam.id}/results`}
                        className="block truncate font-display text-sm font-semibold text-ink hover:text-primary"
                      >
                        {exam.title}
                      </Link>
                      <p className="mt-0.5 text-xs text-ink-muted">
                        Hóa {exam.grade_id} · {EXAM_CATEGORY_LABELS[exam.category] ?? exam.category} ·{' '}
                        {exam.duration_minutes} phút
                      </p>
                    </div>
                    <Badge variant={exam.is_published ? 'success' : 'warning'}>
                      {exam.is_published ? 'Xuất bản' : 'Nháp'}
                    </Badge>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
