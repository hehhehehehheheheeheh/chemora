import { useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  Award,
  BarChart3,
  BookMarked,
  BookOpen,
  CalendarCheck,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  FileText,
  Gamepad2,
  Info,
  Leaf,
  RefreshCw,
  SearchCheck,
  ShieldCheck,
} from 'lucide-react';
import { Link, useOutletContext } from 'react-router-dom';
import {
  fetchStudentAchievements,
  studentAchievementsQueryKeys,
} from '@/api/achievements.api';
import { ApiError } from '@/api/httpClient';
import { fetchStudentInsights, studentInsightsQueryKeys } from '@/api/insights.api';
import type { StudentUser } from '@/api/studentAuth.api';
import { fetchStudentDashboard } from '@/api/studentLearning.api';
import { ElementIndexIcon } from '@/components/chemistry/ElementIndexIcon';
import { LabCallout } from '@/components/chemistry/LabCallout';
import { LabProgress } from '@/components/chemistry/LabProgress';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { SystemStatusTag } from '@/components/ui/system-status-tag';
import { cn } from '@/lib/utils';

export function StudentDashboardPage() {
  const { student } = useOutletContext<{ student: StudentUser }>();

  const dashboardQuery = useQuery({
    queryKey: ['student', 'dashboard'],
    queryFn: fetchStudentDashboard,
  });

  const insightsQuery = useQuery({
    queryKey: studentInsightsQueryKeys.byGrade(undefined),
    queryFn: () => fetchStudentInsights(),
  });

  const achievementsQuery = useQuery({
    queryKey: studentAchievementsQueryKeys.summary(),
    queryFn: fetchStudentAchievements,
  });

  if (dashboardQuery.isPending) {
    return (
      <div className="space-y-6" role="status" aria-busy="true" aria-label="Đang tải tổng quan">
        <div className="h-24 animate-pulse rounded-[var(--radius-bento)] bg-surface-pastel/60" />
        <div className="grid gap-5 lg:grid-cols-12">
          <div className="h-48 animate-pulse rounded-[var(--radius-bento)] bg-surface-pastel/50 lg:col-span-7" />
          <div className="h-48 animate-pulse rounded-[var(--radius-bento)] bg-surface-pastel/50 lg:col-span-5" />
        </div>
      </div>
    );
  }

  if (dashboardQuery.isError) {
    const msg =
      dashboardQuery.error instanceof ApiError
        ? dashboardQuery.error.message
        : 'Không thể tải dữ liệu tổng quan học tập.';
    return (
      <div className="space-y-4">
        <LabCallout variant="warning" title="Không thể tải trang tổng quan" role="alert">
          {msg}
        </LabCallout>
        <Button variant="outline" onClick={() => void dashboardQuery.refetch()}>
          <RefreshCw className="h-4 w-4" strokeWidth={1.6} />
          <span>Thử lại</span>
        </Button>
      </div>
    );
  }

  const data = dashboardQuery.data;
  const { grade_summary: summary, continue_lesson: continueLesson, recent_attempts: recentAttempts } =
    data;

  return (
    <div className="space-y-7">
      {/* Bento Hero Greeting Panel */}
      <section className="chemora-glass-strong chemora-noise rounded-[2rem] p-6 sm:p-7">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-2">
            <SystemStatusTag label={`KHÔNG GIAN HỌC TẬP · HÓA ${summary.grade_id}`} />
            <h1 className="font-display text-2xl font-bold tracking-[-0.03em] text-ink sm:text-[2rem]">
              Xin chào, {student.full_name}
            </h1>
            <p className="max-w-2xl text-sm text-ink-muted">
              {student.learning_goal
                ? `Mục tiêu hiện tại: ${student.learning_goal}.`
                : `Hôm nay bạn muốn bắt đầu từ bài học nào trong chương trình Hóa học ${summary.grade_id}?`}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button asChild variant="outline" size="sm">
              <Link to="/app/materials">
                <FileText className="h-4 w-4" strokeWidth={1.6} />
                <span>Lộ trình &amp; tài liệu</span>
              </Link>
            </Button>
            <Button asChild variant="secondary" size="sm">
              <Link to="/app/rooms">
                <Gamepad2 className="h-4 w-4" strokeWidth={1.6} />
                <span>Vào phòng chơi</span>
              </Link>
            </Button>
            <Button asChild variant="pulse" size="sm">
              <Link to="/app/exams">
                <ClipboardCheck className="h-4 w-4" strokeWidth={1.7} />
                <span>Vào phòng thi</span>
              </Link>
            </Button>
          </div>
        </div>
      </section>

      {/* Quick Student Learning Bento Shortcuts */}
      <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
        <Link
          to="/app/learn?kind=everyday"
          className="chemora-glass chemora-card-lift flex items-center gap-3.5 rounded-[1.5rem] p-4"
        >
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-grade-10-fg/15 bg-grade-10-bg text-grade-10-fg">
            <Leaf className="h-5 w-5" strokeWidth={1.6} />
          </span>
          <div className="min-w-0">
            <p className="font-display text-sm font-bold text-ink">Hóa học đời sống</p>
            <p className="truncate text-xs text-ink-muted">Hiện tượng quen thuộc &amp; ứng dụng</p>
          </div>
        </Link>

        <Link
          to="/app/tutor"
          className="chemora-glass chemora-card-lift flex items-center gap-3.5 rounded-[1.5rem] p-4"
        >
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-powder-pink/60 bg-surface-pastel text-primary">
            <SearchCheck className="h-5 w-5" strokeWidth={1.6} />
          </span>
          <div className="min-w-0">
            <p className="font-display text-sm font-bold text-ink">Trợ lý tra cứu</p>
            <p className="truncate text-xs text-ink-muted">Tìm bài học, công thức &amp; gợi ý ôn</p>
          </div>
        </Link>

        <Link
          to="/app/exams"
          className="chemora-glass chemora-card-lift flex items-center gap-3.5 rounded-[1.5rem] p-4"
        >
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-powder-pink/60 bg-grade-11-bg text-grade-11-fg">
            <ClipboardCheck className="h-5 w-5" strokeWidth={1.6} />
          </span>
          <div className="min-w-0">
            <p className="font-display text-sm font-bold text-ink">Luyện tập &amp; thi</p>
            <p className="truncate text-xs text-ink-muted">Chấm điểm máy chủ &amp; lời giải</p>
          </div>
        </Link>

        <Link
          to="/app/achievements"
          className="chemora-glass chemora-card-lift flex items-center gap-3.5 rounded-[1.5rem] p-4"
        >
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-powder-pink/60 bg-surface-pink text-primary">
            <Award className="h-5 w-5" strokeWidth={1.6} />
          </span>
          <div className="min-w-0">
            <p className="font-display text-sm font-bold text-ink">
              {achievementsQuery.data
                ? `Cấp ${achievementsQuery.data.level} · ${achievementsQuery.data.total_xp} XP`
                : 'Thành tích cá nhân'}
            </p>
            <p className="truncate text-xs text-ink-muted">
              {achievementsQuery.data
                ? `${achievementsQuery.data.badges.filter((b) => b.earned).length}/${achievementsQuery.data.badges.length} huy hiệu riêng tư`
                : 'Tiến độ & huy hiệu riêng tư'}
            </p>
          </div>
        </Link>
      </div>

      {/* Primary Asymmetric Bento Grid: Continue Learning (7) + Grade Progress (5) */}
      <div className="grid gap-5 lg:grid-cols-12">
        <div className="lg:col-span-7">
          {continueLesson ? (
            <Card glass bento className="chemora-card-lift h-full">
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3.5">
                    <ElementIndexIcon
                      index={continueLesson.chapter_order_index}
                      symbol={continueLesson.chapter_symbol || 'Ch'}
                      tone={
                        continueLesson.grade_id === 12
                          ? 'pink'
                          : continueLesson.grade_id === 11
                            ? 'lavender'
                            : 'grade10'
                      }
                    />
                    <div>
                      <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
                        Tiếp tục gần nhất · Hóa {continueLesson.grade_id}
                      </p>
                      <CardTitle className="mt-1 text-xl">{continueLesson.title}</CardTitle>
                    </div>
                  </div>
                  <Badge variant={continueLesson.status === 'completed' ? 'success' : 'lavender'}>
                    {continueLesson.status === 'completed' ? 'Đã hoàn thành' : 'Đang học'}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-5">
                <p className="text-sm text-ink-muted">{continueLesson.chapter_title}</p>
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border/80 pt-4">
                  <span className="inline-flex items-center gap-1.5 font-mono text-xs text-ink-muted tabular-nums">
                    <Clock className="h-3.5 w-3.5 text-primary" strokeWidth={1.6} />
                    <span>Khoảng {continueLesson.estimated_minutes} phút đọc</span>
                  </span>
                  <Button asChild variant="pulse">
                    <Link to={`/app/lessons/${continueLesson.slug}`}>
                      <span>Tiếp tục đọc bài</span>
                      <ArrowRight className="h-4 w-4" strokeWidth={1.8} />
                    </Link>
                  </Button>
                </div>
              </CardContent>
            </Card>
          ) : (
            <Card bento className="chemora-noise flex h-full flex-col justify-between border-powder-pink/70 bg-surface-pastel/60">
              <CardHeader>
                <Badge variant="default" className="w-fit">
                  Bắt đầu hành trình
                </Badge>
                <CardTitle className="pt-2 text-2xl tracking-[-0.03em]">
                  Sẵn sàng khám phá chương trình Hóa học {summary.grade_id}?
                </CardTitle>
                <CardDescription>
                  {summary.total_lessons > 0
                    ? `Hiện có ${summary.total_lessons} bài học đã xuất bản trong ${summary.total_chapters} chương dành cho khối ${summary.grade_id}.`
                    : `Khối Hóa học ${summary.grade_id} hiện chưa có bài học nào được giáo viên xuất bản. Bạn có thể xem các khối lớp khác hoặc quay lại sau.`}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Button asChild variant="pulse">
                  <Link to="/app/learn">
                    <span>Khám phá thư viện học liệu</span>
                    <ArrowRight className="h-4 w-4" strokeWidth={1.8} />
                  </Link>
                </Button>
              </CardContent>
            </Card>
          )}
        </div>

        <Card glass bento className="lg:col-span-5">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Tiến độ Hóa học {summary.grade_id}</CardTitle>
            <CardDescription className="text-xs">
              Dữ liệu được tính trực tiếp từ các bài học bạn đã hoàn thành.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <LabProgress
              completed={summary.completed_lessons}
              total={summary.total_lessons}
              label="Bài học đã hoàn thành"
            />

            <div className="grid grid-cols-2 gap-3 pt-1">
              <div className="rounded-[1.25rem] border border-border bg-white/85 p-3.5">
                <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-ink-muted">
                  Chương đã mở
                </p>
                <p className="mt-1 font-display text-2xl font-bold text-ink tabular-nums">
                  {summary.total_chapters}
                </p>
              </div>
              <div className="rounded-[1.25rem] border border-border bg-white/85 p-3.5">
                <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-ink-muted">
                  Đề thi khối {summary.grade_id}
                </p>
                <p className="mt-1 font-display text-2xl font-bold text-primary tabular-nums">
                  {summary.available_exams}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Competency Insights & Weekly Suggestion */}
      <section className="space-y-3.5" aria-label="Phân tích năng lực và gợi ý tuần này">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <BarChart3 className="h-5 w-5 text-primary" strokeWidth={1.7} />
            <h2 className="font-display text-lg font-bold tracking-[-0.02em] text-ink">
              Phân tích năng lực &amp; Gợi ý tuần này
            </h2>
          </div>
          <Link
            to="/app/insights"
            className="inline-flex items-center gap-1 font-mono text-xs font-semibold text-primary hover:underline"
          >
            <span>Xem phân tích chi tiết</span>
            <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.8} />
          </Link>
        </div>

        {insightsQuery.isPending ? (
          <div className="grid gap-5 lg:grid-cols-12" role="status" aria-busy="true">
            <div className="h-44 animate-pulse rounded-[var(--radius-bento)] bg-surface-pastel/50 lg:col-span-7" />
            <div className="h-44 animate-pulse rounded-[var(--radius-bento)] bg-surface-pastel/50 lg:col-span-5" />
          </div>
        ) : insightsQuery.isError ? (
          <Card bento className="border-warning-border bg-warning-bg/70">
            <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
              <p className="text-xs text-ink-body">
                Không thể tải dữ liệu phân tích năng lực lúc này.
              </p>
              <Button variant="outline" size="sm" onClick={() => void insightsQuery.refetch()}>
                <RefreshCw className="h-3.5 w-3.5" strokeWidth={1.6} />
                <span>Thử lại</span>
              </Button>
            </CardContent>
          </Card>
        ) : (() => {
          const insights = insightsQuery.data;
          const topTopics = insights.topics.slice(0, 4);
          const topSuggestion = insights.weekly_suggestions[0] ?? null;

          if (insights.summary.total_answered_questions === 0) {
            return (
              <Card glass bento>
                <CardContent className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-start gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-powder-pink/70 bg-surface-pastel text-primary">
                      <Info className="h-5 w-5" strokeWidth={1.6} />
                    </span>
                    <div className="space-y-1">
                      <p className="font-display text-sm font-bold text-ink">
                        Chưa đủ dữ liệu phân tích năng lực
                      </p>
                      <p className="max-w-xl text-xs leading-relaxed text-ink-muted">
                        Hoàn thành và nộp bài luyện tập trong Phòng thi để hệ thống thống kê tỉ lệ
                        đúng theo chuyên đề và gợi ý kế hoạch ôn tập phù hợp cho tuần này.
                      </p>
                    </div>
                  </div>
                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    <Button asChild variant="secondary" size="sm">
                      <Link to="/app/exams">Làm bài luyện tập</Link>
                    </Button>
                    <Button asChild variant="outline" size="sm">
                      <Link to="/app/insights">Xem phân tích chi tiết</Link>
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          }

          return (
            <div className="grid gap-5 lg:grid-cols-12">
              <Card glass bento className="lg:col-span-7">
                <CardHeader className="pb-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <CardTitle className="text-base">Năng lực theo chuyên đề</CardTitle>
                    {insights.summary.overall_accuracy_rate !== null ? (
                      <Badge variant="pink" className="font-mono tabular-nums">
                        Đúng chung {insights.summary.overall_accuracy_rate}%
                      </Badge>
                    ) : null}
                  </div>
                  <CardDescription className="text-xs">
                    Tổng hợp từ {insights.summary.total_submitted_attempts} lượt nộp (
                    {insights.summary.total_answered_questions} câu đã chấm).
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <ul role="list" className="space-y-3">
                    {topTopics.map((topicItem) => {
                      const barTone = !topicItem.is_sufficient
                        ? 'bg-powder-pink'
                        : topicItem.accuracy_rate >= 75
                          ? 'bg-success'
                          : topicItem.accuracy_rate >= 65
                            ? 'bg-primary'
                            : 'bg-danger';
                      return (
                        <li key={`${topicItem.grade_id}::${topicItem.topic}`} className="space-y-1.5">
                          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                            <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                              <span className="truncate font-display font-semibold text-ink">
                                {topicItem.topic}
                              </span>
                              <Badge
                                variant={
                                  topicItem.grade_id === 12
                                    ? 'grade12'
                                    : topicItem.grade_id === 11
                                      ? 'grade11'
                                      : 'grade10'
                                }
                              >
                                Hóa {topicItem.grade_id}
                              </Badge>
                              {!topicItem.is_sufficient ? (
                                <Badge variant="warning">
                                  Chưa đủ {insights.summary.min_answers_for_diagnosis} câu
                                </Badge>
                              ) : null}
                            </div>
                            <span className="shrink-0 font-mono font-semibold text-ink tabular-nums">
                              {topicItem.accuracy_rate}% ({topicItem.correct_count}/
                              {topicItem.total_answered})
                            </span>
                          </div>
                          <div
                            className="h-2 w-full overflow-hidden rounded-full bg-surface-pastel/85"
                            role="progressbar"
                            aria-valuenow={topicItem.accuracy_rate}
                            aria-valuemin={0}
                            aria-valuemax={100}
                            aria-label={`${topicItem.topic}: ${topicItem.accuracy_rate}%`}
                          >
                            <div
                              className={cn(
                                'h-full rounded-full transition-[width] duration-300 ease-out',
                                barTone,
                              )}
                              style={{
                                width: `${Math.max(topicItem.accuracy_rate > 0 ? 4 : 0, topicItem.accuracy_rate)}%`,
                              }}
                            />
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </CardContent>
              </Card>

              <Card glass bento className="flex flex-col justify-between lg:col-span-5">
                {topSuggestion ? (
                  <>
                    <CardHeader className="pb-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-primary">
                          <CalendarCheck className="h-3.5 w-3.5" strokeWidth={1.8} />
                          <span>Gợi ý ưu tiên tuần này</span>
                        </span>
                        <Badge variant="danger" className="font-mono tabular-nums">
                          {topSuggestion.accuracy_rate}%
                        </Badge>
                      </div>
                      <CardTitle className="pt-1 text-base">{topSuggestion.topic}</CardTitle>
                      <CardDescription className="text-xs leading-relaxed text-ink-body">
                        {topSuggestion.reason}
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-2 pt-0">
                      <Button asChild variant="outline" size="sm" className="w-full justify-between">
                        <Link
                          to={`/app/library/mistakes?grade=${encodeURIComponent(String(topSuggestion.mistakes_link.grade_id))}&topic=${encodeURIComponent(topSuggestion.mistakes_link.topic)}`}
                        >
                          <span className="inline-flex items-center gap-2 truncate">
                            <BookMarked className="h-4 w-4 shrink-0 text-primary" strokeWidth={1.6} />
                            <span className="truncate">Ôn câu sai chuyên đề</span>
                          </span>
                          <ArrowRight className="h-3.5 w-3.5 shrink-0" strokeWidth={1.7} />
                        </Link>
                      </Button>
                      {topSuggestion.related_lesson ? (
                        <Button asChild variant="secondary" size="sm" className="w-full justify-between">
                          <Link
                            to={`/app/lessons/${encodeURIComponent(topSuggestion.related_lesson.slug)}`}
                          >
                            <span className="inline-flex items-center gap-2 truncate">
                              <BookOpen className="h-4 w-4 shrink-0 text-primary" strokeWidth={1.6} />
                              <span className="truncate">
                                Đọc bài: {topSuggestion.related_lesson.title}
                              </span>
                            </span>
                            <ArrowRight className="h-3.5 w-3.5 shrink-0" strokeWidth={1.7} />
                          </Link>
                        </Button>
                      ) : null}
                      <Button asChild variant="ghost" size="sm" className="w-full justify-between">
                        <Link to="/app/insights">
                          <span>Xem phân tích chi tiết</span>
                          <ArrowRight className="h-3.5 w-3.5 shrink-0" strokeWidth={1.7} />
                        </Link>
                      </Button>
                    </CardContent>
                  </>
                ) : !insights.summary.has_enough_data_for_weakness ? (
                  <>
                    <CardHeader className="pb-3">
                      <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
                        <Info className="h-3.5 w-3.5 text-primary" strokeWidth={1.7} />
                        <span>Gợi ý ôn tập tuần này</span>
                      </span>
                      <CardTitle className="pt-1 text-base">
                        Cần thêm dữ liệu để chẩn đoán
                      </CardTitle>
                      <CardDescription className="text-xs leading-relaxed">
                        Bạn cần tối thiểu {insights.summary.min_answers_for_diagnosis} câu đã chấm ở
                        cùng một chuyên đề để hệ thống gợi ý trọng tâm ôn tập chính xác.
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="pt-0">
                      <Button asChild variant="secondary" size="sm" className="w-full justify-between">
                        <Link to="/app/insights">
                          <span>Xem phân tích chi tiết</span>
                          <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.7} />
                        </Link>
                      </Button>
                    </CardContent>
                  </>
                ) : (
                  <>
                    <CardHeader className="pb-3">
                      <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-success">
                        <ShieldCheck className="h-3.5 w-3.5" strokeWidth={1.8} />
                        <span>Phong độ ổn định</span>
                      </span>
                      <CardTitle className="pt-1 text-base">
                        Chưa có chuyên đề yếu cần báo động
                      </CardTitle>
                      <CardDescription className="text-xs leading-relaxed">
                        Các chuyên đề đủ {insights.summary.min_answers_for_diagnosis} câu của bạn đều
                        đạt từ 65% trở lên. Xem biểu đồ xu hướng để duy trì đà tiến bộ.
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="pt-0">
                      <Button asChild variant="outline" size="sm" className="w-full justify-between">
                        <Link to="/app/insights">
                          <span>Xem phân tích chi tiết</span>
                          <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.7} />
                        </Link>
                      </Button>
                    </CardContent>
                  </>
                )}
              </Card>
            </div>
          );
        })()}
      </section>

      {/* Recent Exam Attempts */}
      <section className="space-y-3.5">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-bold tracking-[-0.02em] text-ink">
            Lịch sử làm bài gần đây
          </h2>
          <Link to="/app/exams" className="font-mono text-xs font-semibold text-primary hover:underline">
            Xem phòng thi →
          </Link>
        </div>

        {recentAttempts.length === 0 ? (
          <EmptyState
            icon={ClipboardCheck}
            title="Bạn chưa có lượt làm bài thi nào"
            description="Khi bạn hoàn thành bài kiểm tra trong Phòng thi, điểm số và đường dẫn xem lại lời giải sẽ xuất hiện tại đây."
            action={
              <Button asChild variant="secondary" size="sm">
                <Link to="/app/exams">Mở danh sách đề thi</Link>
              </Button>
            }
          />
        ) : (
          <div className="chemora-glass-strong divide-y divide-border overflow-hidden rounded-[1.75rem]">
            {recentAttempts.map((attempt) => (
              <div
                key={attempt.id}
                className="flex flex-col gap-3 p-4 transition-colors hover:bg-surface-pastel/35 sm:flex-row sm:items-center sm:justify-between sm:px-5"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-display text-sm font-semibold text-ink">
                      {attempt.exam_title}
                    </span>
                    <Badge
                      variant={
                        attempt.grade_id === 12
                          ? 'grade12'
                          : attempt.grade_id === 11
                            ? 'grade11'
                            : 'grade10'
                      }
                    >
                      Hóa {attempt.grade_id}
                    </Badge>
                  </div>
                  <p className="font-mono text-xs text-ink-muted tabular-nums">
                    Bắt đầu: {new Date(attempt.started_at).toLocaleString('vi-VN')}
                  </p>
                </div>

                <div className="flex items-center gap-3">
                  {attempt.status === 'submitted' ? (
                    <>
                      <Badge variant="success" className="font-mono tabular-nums">
                        <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={1.6} />
                        <span>
                          {attempt.score ?? 0} / {attempt.max_score}
                        </span>
                      </Badge>
                      <Button asChild variant="outline" size="sm">
                        <Link to={`/app/results/${attempt.id}`}>Xem kết quả</Link>
                      </Button>
                    </>
                  ) : (
                    <Button asChild size="sm">
                      <Link to={`/app/exams/${attempt.exam_id}/attempt/${attempt.id}`}>
                        Tiếp tục làm bài
                      </Link>
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
