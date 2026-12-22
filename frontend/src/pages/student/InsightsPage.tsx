import { useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  BookMarked,
  BookOpen,
  CalendarCheck,
  CheckCircle2,
  ClipboardCheck,
  Compass,
  Info,
  Layers,
  Loader2,
  Minus,
  Play,
  RefreshCw,
  ShieldCheck,
  Target,
  TrendingUp,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { ApiError } from '@/api/httpClient';
import {
  fetchStudentInsights,
  studentInsightsQueryKeys,
  type InsightGradeFilter,
  type ScoreTrendPoint,
  type TopicInsightItem,
  type WeeklyReviewSuggestion,
} from '@/api/insights.api';
import { startStudentExamAttempt, type ExamCategory } from '@/api/studentExams.api';
import { LabCallout } from '@/components/chemistry/LabCallout';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { SystemStatusTag } from '@/components/ui/system-status-tag';
import { cn } from '@/lib/utils';

const GRADE_OPTIONS: ReadonlyArray<{ value: InsightGradeFilter | undefined; label: string }> = [
  { value: undefined, label: 'Tất cả' },
  { value: 10, label: 'Hóa 10' },
  { value: 11, label: 'Hóa 11' },
  { value: 12, label: 'Hóa 12' },
];

const CATEGORY_LABELS: Record<ExamCategory, string> = {
  practice: 'Luyện tập',
  chapter_test: 'Kiểm tra chương',
  semester: 'Học kỳ',
  thpt_mock: 'Thi thử THPT',
};

function gradeBadgeVariant(gradeId: number): 'grade10' | 'grade11' | 'grade12' {
  if (gradeId === 12) return 'grade12';
  if (gradeId === 11) return 'grade11';
  return 'grade10';
}

function getAccuracyBarTone(accuracyRate: number, isSufficient: boolean): string {
  if (!isSufficient) return 'bg-powder-pink';
  if (accuracyRate >= 75) return 'bg-success';
  if (accuracyRate >= 65) return 'bg-primary';
  return 'bg-danger';
}

function getDifficultyBarTone(accuracyRate: number | null): string {
  if (accuracyRate === null) return 'bg-border-strong/50';
  if (accuracyRate >= 75) return 'bg-success';
  if (accuracyRate >= 65) return 'bg-primary';
  return 'bg-danger';
}

function buildMistakesUrl(gradeId: number, topic: string): string {
  const params = new URLSearchParams({
    grade: String(gradeId),
    topic,
  });
  return `/app/library/mistakes?${params.toString()}`;
}

function formatShortDate(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit' });
}

function formatFullDateTime(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function ScoreTrendChart({ points }: { points: ScoreTrendPoint[] }) {
  const [activeIndex, setActiveIndex] = useState<number>(Math.max(0, points.length - 1));
  const safeIndex = Math.min(activeIndex, Math.max(0, points.length - 1));
  const activePoint = points[safeIndex] ?? null;

  if (points.length === 0) {
    return (
      <p className="rounded-[1.25rem] border border-border bg-surface-pastel/40 px-4 py-6 text-center text-sm text-ink-muted">
        Chưa có lượt nộp bài nào trong phạm vi lọc hiện tại.
      </p>
    );
  }

  const width = 640;
  const height = 220;
  const padLeft = 44;
  const padRight = 24;
  const padTop = 20;
  const padBottom = 34;
  const innerWidth = width - padLeft - padRight;
  const innerHeight = height - padTop - padBottom;

  const coords = points.map((point, index) => {
    const x =
      points.length === 1
        ? padLeft + innerWidth / 2
        : padLeft + (index / (points.length - 1)) * innerWidth;
    const clampedPct = Math.max(0, Math.min(100, point.percent_score));
    const y = padTop + innerHeight - (clampedPct / 100) * innerHeight;
    return { x, y, point, index };
  });

  const linePath = coords
    .map((c, idx) => `${idx === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
    .join(' ');

  const areaPath =
    coords.length > 1
      ? `${linePath} L ${coords[coords.length - 1]!.x.toFixed(1)} ${(padTop + innerHeight).toFixed(1)} L ${coords[0]!.x.toFixed(1)} ${(padTop + innerHeight).toFixed(1)} Z`
      : '';

  const yTicks = [0, 25, 50, 75, 100];
  const firstPoint = points[0]!;
  const lastPoint = points[points.length - 1]!;

  return (
    <figure className="space-y-4">
      <div className="overflow-x-auto rounded-[1.5rem] border border-border bg-white/80 p-3 sm:p-4">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="h-52 w-full min-w-[320px]"
          role="img"
          aria-label={`Biểu đồ xu hướng điểm của ${points.length} lượt nộp gần nhất`}
        >
          <defs>
            <linearGradient id="chemoraScoreArea" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--primary)" stopOpacity="0.24" />
              <stop offset="100%" stopColor="var(--primary)" stopOpacity="0.02" />
            </linearGradient>
          </defs>

          {/* Horizontal gridlines */}
          {yTicks.map((tick) => {
            const y = padTop + innerHeight - (tick / 100) * innerHeight;
            return (
              <g key={tick}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={width - padRight}
                  y2={y}
                  stroke="var(--border)"
                  strokeDasharray={tick === 0 ? undefined : '4 4'}
                  strokeWidth={1}
                />
                <text
                  x={padLeft - 8}
                  y={y + 4}
                  textAnchor="end"
                  fill="var(--ink-muted)"
                  fontSize="11"
                  fontFamily="var(--font-mono)"
                >
                  {tick}%
                </text>
              </g>
            );
          })}

          {/* Area & Line */}
          {areaPath ? <path d={areaPath} fill="url(#chemoraScoreArea)" /> : null}
          {coords.length > 1 ? (
            <path
              d={linePath}
              fill="none"
              stroke="var(--primary)"
              strokeWidth={2.75}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          ) : (
            <rect
              x={coords[0]!.x - 20}
              y={coords[0]!.y}
              width={40}
              height={Math.max(4, padTop + innerHeight - coords[0]!.y)}
              rx={8}
              fill="var(--primary)"
              fillOpacity={0.22}
              stroke="var(--primary)"
              strokeWidth={2}
            />
          )}

          {/* Interactive focusable points */}
          {coords.map(({ x, y, point, index }) => {
            const isSelected = index === safeIndex;
            const showDateLabel =
              points.length <= 7 ||
              index === 0 ||
              index === points.length - 1 ||
              index === safeIndex ||
              index % Math.ceil(points.length / 6) === 0;
            return (
              <g key={point.attempt_id}>
                {showDateLabel ? (
                  <text
                    x={x}
                    y={height - 10}
                    textAnchor="middle"
                    fill={isSelected ? 'var(--ink)' : 'var(--ink-muted)'}
                    fontSize="10.5"
                    fontWeight={isSelected ? '600' : '400'}
                    fontFamily="var(--font-mono)"
                  >
                    {formatShortDate(point.submitted_at)}
                  </text>
                ) : null}
                <circle
                  cx={x}
                  cy={y}
                  r={isSelected ? 7 : 5}
                  fill={isSelected ? 'var(--primary)' : 'var(--surface)'}
                  stroke="var(--primary)"
                  strokeWidth={isSelected ? 3 : 2.25}
                  className="cursor-pointer transition-all outline-none focus:stroke-[var(--plum-ink)]"
                  tabIndex={0}
                  role="button"
                  aria-label={`Lượt ${index + 1}: ${point.exam_title}, đạt ${point.percent_score}% (${point.score}/${point.max_score} điểm) ngày ${formatShortDate(point.submitted_at)}`}
                  onMouseEnter={() => setActiveIndex(index)}
                  onFocus={() => setActiveIndex(index)}
                  onClick={() => setActiveIndex(index)}
                />
              </g>
            );
          })}
        </svg>
      </div>

      {/* Selected point inspector */}
      {activePoint ? (
        <div
          className="flex flex-col gap-3 rounded-[1.25rem] border border-border-strong/60 bg-surface-pastel/45 p-3.5 sm:flex-row sm:items-center sm:justify-between"
          aria-live="polite"
        >
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant={gradeBadgeVariant(activePoint.grade_id)}>
                Hóa {activePoint.grade_id}
              </Badge>
              <Badge variant="outline">{CATEGORY_LABELS[activePoint.category]}</Badge>
              <span className="font-mono text-xs text-ink-muted tabular-nums">
                {formatFullDateTime(activePoint.submitted_at)}
              </span>
            </div>
            <p className="truncate font-display text-sm font-semibold text-ink">
              {activePoint.exam_title}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-3">
            <div className="text-right">
              <p className="font-display text-lg font-bold text-primary tabular-nums">
                {activePoint.percent_score}%
              </p>
              <p className="font-mono text-[11px] text-ink-muted tabular-nums">
                {activePoint.score} / {activePoint.max_score} điểm
              </p>
            </div>
            <Button asChild variant="outline" size="sm">
              <Link to={`/app/results/${activePoint.attempt_id}`}>Xem bài</Link>
            </Button>
          </div>
        </div>
      ) : null}

      <figcaption className="text-xs text-ink-muted">
        Xu hướng điểm theo thời gian của {points.length} lượt nộp gần nhất (từ{' '}
        <span className="font-mono tabular-nums">{formatShortDate(firstPoint.submitted_at)}</span>{' '}
        đến{' '}
        <span className="font-mono tabular-nums">{formatShortDate(lastPoint.submitted_at)}</span>).
        Di chuột hoặc nhấn phím Tab qua từng điểm để xem chi tiết.
      </figcaption>

      {/* Accessible data table fallback */}
      <details className="rounded-[1.25rem] border border-border bg-white/70 px-4 py-2.5">
        <summary className="cursor-pointer font-mono text-xs font-semibold text-ink-muted hover:text-ink">
          Xem bảng số liệu chi tiết ({points.length} lượt nộp)
        </summary>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-border text-ink-muted">
                <th className="py-2 pr-3 font-medium">Ngày nộp</th>
                <th className="py-2 pr-3 font-medium">Đề thi</th>
                <th className="py-2 pr-3 font-medium">Khối</th>
                <th className="py-2 pr-3 text-right font-medium">Điểm</th>
                <th className="py-2 text-right font-medium">Tỉ lệ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/70">
              {points.map((p) => (
                <tr key={p.attempt_id} className="text-ink-body">
                  <td className="py-2 pr-3 font-mono whitespace-nowrap tabular-nums">
                    {formatShortDate(p.submitted_at)}
                  </td>
                  <td className="py-2 pr-3 font-medium text-ink">
                    <Link to={`/app/results/${p.attempt_id}`} className="hover:text-primary hover:underline">
                      {p.exam_title}
                    </Link>
                  </td>
                  <td className="py-2 pr-3 whitespace-nowrap">Hóa {p.grade_id}</td>
                  <td className="py-2 pr-3 text-right font-mono whitespace-nowrap tabular-nums">
                    {p.score}/{p.max_score}
                  </td>
                  <td className="py-2 text-right font-mono font-semibold text-ink whitespace-nowrap tabular-nums">
                    {p.percent_score}%
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </figure>
  );
}

function TopicRow({ item, minDiagnosis }: { item: TopicInsightItem; minDiagnosis: number }) {
  const showChapterSubtitle =
    item.chapter_title && item.chapter_title.trim() !== item.topic.trim();
  const barTone = getAccuracyBarTone(item.accuracy_rate, item.is_sufficient);

  return (
    <li className="space-y-2 rounded-[1.25rem] border border-border/80 bg-white/80 p-3.5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-display text-sm font-semibold text-ink">{item.topic}</span>
            <Badge variant={gradeBadgeVariant(item.grade_id)}>Hóa {item.grade_id}</Badge>
            {!item.is_sufficient ? (
              <Badge variant="warning">Chưa đủ {minDiagnosis} câu</Badge>
            ) : item.accuracy_rate >= 75 ? (
              <Badge variant="success">Vững kiến thức</Badge>
            ) : item.accuracy_rate < 65 ? (
              <Badge variant="danger">Cần củng cố</Badge>
            ) : (
              <Badge variant="lavender">Đạt khá</Badge>
            )}
          </div>
          {showChapterSubtitle ? (
            <p className="text-xs text-ink-muted">Chương: {item.chapter_title}</p>
          ) : null}
        </div>

        <div className="shrink-0 text-right font-mono tabular-nums">
          <p className="text-sm font-bold text-ink">{item.accuracy_rate}%</p>
          <p className="text-[11px] text-ink-muted">
            {item.correct_count}/{item.total_answered} câu đúng
          </p>
        </div>
      </div>

      <div
        className="h-2.5 w-full overflow-hidden rounded-full bg-surface-pastel/80"
        role="progressbar"
        aria-valuenow={item.accuracy_rate}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={`${item.topic} (Hóa ${item.grade_id}): ${item.accuracy_rate}%, ${item.correct_count} trên ${item.total_answered} câu đúng`}
      >
        <div
          className={cn('h-full rounded-full transition-[width] duration-300 ease-out', barTone)}
          style={{ width: `${Math.max(item.accuracy_rate > 0 ? 4 : 0, item.accuracy_rate)}%` }}
        />
      </div>
    </li>
  );
}

function SuggestionCard({
  suggestion,
  rank,
  startingExamId,
  onStartExam,
}: {
  suggestion: WeeklyReviewSuggestion;
  rank: number;
  startingExamId: string | null;
  onStartExam: (examId: string) => void;
}) {
  const isStarting = startingExamId !== null && startingExamId === suggestion.related_exam?.id;

  return (
    <Card glass bento className="chemora-card-lift flex flex-col justify-between">
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge variant="pink">Ưu tiên #{rank}</Badge>
            <Badge variant={gradeBadgeVariant(suggestion.grade_id)}>
              Hóa {suggestion.grade_id}
            </Badge>
          </div>
          <Badge variant="danger" className="font-mono tabular-nums">
            {suggestion.accuracy_rate}% ({suggestion.correct_count}/{suggestion.total_answered})
          </Badge>
        </div>
        <CardTitle className="pt-2 text-lg">{suggestion.topic}</CardTitle>
        <CardDescription className="text-xs leading-relaxed text-ink-body">
          {suggestion.reason}
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-2.5 pt-0">
        <div className="space-y-2 border-t border-border/80 pt-3">
          <Button asChild variant="outline" size="sm" className="w-full justify-between">
            <Link to={buildMistakesUrl(suggestion.mistakes_link.grade_id, suggestion.mistakes_link.topic)}>
              <span className="inline-flex items-center gap-2 truncate">
                <BookMarked className="h-4 w-4 shrink-0 text-primary" strokeWidth={1.6} />
                <span className="truncate">Ôn câu sai chuyên đề</span>
              </span>
              <ArrowRight className="h-3.5 w-3.5 shrink-0" strokeWidth={1.7} />
            </Link>
          </Button>

          {suggestion.related_lesson ? (
            <Button asChild variant="secondary" size="sm" className="w-full justify-between">
              <Link to={`/app/lessons/${encodeURIComponent(suggestion.related_lesson.slug)}`}>
                <span className="inline-flex items-center gap-2 truncate">
                  <BookOpen className="h-4 w-4 shrink-0 text-primary" strokeWidth={1.6} />
                  <span className="truncate">Đọc lại: {suggestion.related_lesson.title}</span>
                </span>
                <ArrowRight className="h-3.5 w-3.5 shrink-0" strokeWidth={1.7} />
              </Link>
            </Button>
          ) : null}

          {suggestion.related_exam ? (
            <Button
              type="button"
              variant="pulse"
              size="sm"
              className="w-full justify-between"
              disabled={startingExamId !== null}
              onClick={() => onStartExam(suggestion.related_exam!.id)}
            >
              <span className="inline-flex items-center gap-2 truncate">
                {isStarting ? (
                  <Loader2 className="h-4 w-4 shrink-0 animate-spin" strokeWidth={1.7} />
                ) : (
                  <Play className="h-4 w-4 shrink-0" strokeWidth={1.7} />
                )}
                <span className="truncate">Luyện đề: {suggestion.related_exam.title}</span>
              </span>
              <ArrowRight className="h-3.5 w-3.5 shrink-0" strokeWidth={1.7} />
            </Button>
          ) : (
            <Button asChild variant="ghost" size="sm" className="w-full justify-between">
              <Link to="/app/exams">
                <span className="inline-flex items-center gap-2 truncate">
                  <ClipboardCheck className="h-4 w-4 shrink-0 text-primary" strokeWidth={1.6} />
                  <span className="truncate">Mở phòng luyện đề</span>
                </span>
                <ArrowRight className="h-3.5 w-3.5 shrink-0" strokeWidth={1.7} />
              </Link>
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

export function InsightsPage() {
  const [gradeFilter, setGradeFilter] = useState<InsightGradeFilter | undefined>(undefined);
  const [startError, setStartError] = useState<string | null>(null);
  const [startingExamId, setStartingExamId] = useState<string | null>(null);
  const navigate = useNavigate();

  const insightsQuery = useQuery({
    queryKey: studentInsightsQueryKeys.byGrade(gradeFilter),
    queryFn: () => fetchStudentInsights(gradeFilter),
  });

  const startExamMutation = useMutation({
    mutationFn: startStudentExamAttempt,
    onMutate: (examId) => {
      setStartError(null);
      setStartingExamId(examId);
    },
    onSuccess: (attempt) => {
      setStartingExamId(null);
      navigate(`/app/exams/${attempt.exam.id}/attempt/${attempt.attempt_id}`);
    },
    onError: (err) => {
      setStartingExamId(null);
      setStartError(
        err instanceof ApiError
          ? err.message
          : 'Không thể khởi tạo phiên luyện tập. Vui lòng thử lại trong Phòng thi.',
      );
    },
  });

  const handleStartSuggestedExam = (examId: string) => {
    startExamMutation.mutate(examId);
  };

  return (
    <div className="space-y-7">
      {/* Header & Grade Filter Pills */}
      <section className="chemora-glass-strong chemora-noise rounded-[2rem] p-6 sm:p-7">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div className="space-y-2">
            <SystemStatusTag label="PHÂN TÍCH NĂNG LỰC · DỮ LIỆU THỰC" />
            <h1 className="font-display text-2xl font-bold tracking-[-0.03em] text-ink sm:text-[2rem]">
              Phân tích năng lực &amp; Kế hoạch ôn tập
            </h1>
            <p className="max-w-2xl text-sm text-ink-muted">
              Tổng hợp hoàn toàn từ các bài kiểm tra và bài luyện tập bạn đã nộp. Hệ thống chỉ chẩn
              đoán điểm mạnh hoặc chuyên đề yếu khi có đủ tối thiểu 5 câu đã chấm.
            </p>
          </div>

          <div
            className="chemora-glass inline-flex flex-wrap rounded-full p-1"
            role="tablist"
            aria-label="Lọc phân tích theo khối lớp"
          >
            {GRADE_OPTIONS.map((option) => (
              <button
                key={option.label}
                type="button"
                role="tab"
                aria-selected={gradeFilter === option.value}
                onClick={() => setGradeFilter(option.value)}
                className={cn(
                  'min-h-[40px] rounded-full px-3.5 text-sm font-semibold transition-colors',
                  gradeFilter === option.value
                    ? 'bg-primary text-primary-foreground shadow-xs'
                    : 'text-ink-muted hover:text-ink',
                )}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>
      </section>

      {startError ? (
        <LabCallout variant="warning" title="Không thể mở đề luyện tập" role="alert">
          {startError}
        </LabCallout>
      ) : null}

      {insightsQuery.isPending ? (
        <div className="space-y-5" role="status" aria-busy="true" aria-label="Đang tải phân tích năng lực">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[0, 1, 2, 3].map((idx) => (
              <div
                key={idx}
                className="h-28 animate-pulse rounded-[var(--radius-bento)] bg-surface-pastel/60"
              />
            ))}
          </div>
          <div className="grid gap-5 lg:grid-cols-12">
            <div className="h-72 animate-pulse rounded-[var(--radius-bento)] bg-surface-pastel/50 lg:col-span-7" />
            <div className="h-72 animate-pulse rounded-[var(--radius-bento)] bg-surface-pastel/50 lg:col-span-5" />
          </div>
        </div>
      ) : insightsQuery.isError ? (
        <div className="space-y-4">
          <LabCallout variant="warning" title="Không thể tải dữ liệu phân tích" role="alert">
            {insightsQuery.error instanceof ApiError
              ? insightsQuery.error.message
              : 'Đã xảy ra lỗi khi tải bảng phân tích năng lực.'}
          </LabCallout>
          <Button variant="outline" onClick={() => void insightsQuery.refetch()}>
            <RefreshCw className="h-4 w-4" strokeWidth={1.6} />
            <span>Thử lại</span>
          </Button>
        </div>
      ) : (() => {
        const data = insightsQuery.data;
        const { summary, topics, by_difficulty, score_trend, strengths, weak_topics, weekly_suggestions } =
          data;

        if (summary.total_submitted_attempts === 0 && summary.total_answered_questions === 0) {
          return (
            <EmptyState
              icon={BarChart3}
              title={
                gradeFilter
                  ? `Chưa có lượt nộp bài nào ở Hóa ${gradeFilter}`
                  : 'Chưa có dữ liệu để phân tích năng lực'
              }
              description={
                gradeFilter
                  ? `Bạn chưa hoàn thành bài luyện tập hoặc bài kiểm tra nào thuộc khối Hóa ${gradeFilter}. Hãy chuyển sang "Tất cả" hoặc làm thử một đề trong Phòng thi.`
                  : 'Hãy hoàn thành và nộp ít nhất một bài luyện tập hoặc bài kiểm tra trong Phòng thi. Biểu đồ năng lực theo chuyên đề, mức độ câu hỏi và kế hoạch ôn tập sẽ tự động cập nhật từ kết quả thực tế của bạn.'
              }
              action={
                <div className="flex flex-wrap items-center justify-center gap-2.5">
                  <Button asChild variant="pulse" size="sm">
                    <Link to="/app/exams">
                      <ClipboardCheck className="h-4 w-4" strokeWidth={1.7} />
                      <span>Vào phòng thi &amp; luyện đề</span>
                    </Link>
                  </Button>
                  {gradeFilter ? (
                    <Button variant="outline" size="sm" onClick={() => setGradeFilter(undefined)}>
                      Xem tất cả các khối
                    </Button>
                  ) : (
                    <Button asChild variant="outline" size="sm">
                      <Link to="/app/learn">Xem bài học lý thuyết</Link>
                    </Button>
                  )}
                </div>
              }
            />
          );
        }

        const delta = summary.score_delta_percent;

        return (
          <div className="space-y-7">
            {/* 4 KPI Cards */}
            <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4" aria-label="Chỉ số tổng quan">
              <Card glass bento>
                <CardContent className="p-5">
                  <div className="flex items-center justify-between">
                    <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
                      Tổng lượt nộp
                    </p>
                    <ClipboardCheck className="h-4 w-4 text-primary" strokeWidth={1.7} />
                  </div>
                  <p className="mt-2 font-display text-3xl font-bold text-ink tabular-nums">
                    {summary.total_submitted_attempts}
                  </p>
                  <p className="mt-1 font-mono text-xs text-ink-muted tabular-nums">
                    {summary.total_answered_questions} câu hỏi đã chấm
                  </p>
                </CardContent>
              </Card>

              <Card glass bento>
                <CardContent className="p-5">
                  <div className="flex items-center justify-between">
                    <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
                      Tỉ lệ đúng chung
                    </p>
                    <Target className="h-4 w-4 text-primary" strokeWidth={1.7} />
                  </div>
                  <p className="mt-2 font-display text-3xl font-bold text-primary tabular-nums">
                    {summary.overall_accuracy_rate !== null
                      ? `${summary.overall_accuracy_rate}%`
                      : 'Chưa có'}
                  </p>
                  <p className="mt-1 text-xs text-ink-muted">
                    Tính trên toàn bộ câu đã chấm tự động
                  </p>
                </CardContent>
              </Card>

              <Card glass bento>
                <CardContent className="p-5">
                  <div className="flex items-center justify-between">
                    <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
                      Điểm trung bình (%)
                    </p>
                    <BarChart3 className="h-4 w-4 text-primary" strokeWidth={1.7} />
                  </div>
                  <p className="mt-2 font-display text-3xl font-bold text-ink tabular-nums">
                    {summary.average_percent_score !== null
                      ? `${summary.average_percent_score}%`
                      : 'Chưa có'}
                  </p>
                  <p className="mt-1 font-mono text-xs text-ink-muted tabular-nums">
                    {summary.latest_percent_score !== null
                      ? `Lần gần nhất: ${summary.latest_percent_score}%`
                      : 'Chưa có điểm gần nhất'}
                  </p>
                </CardContent>
              </Card>

              <Card glass bento>
                <CardContent className="p-5">
                  <div className="flex items-center justify-between">
                    <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
                      So với lần trước
                    </p>
                    {delta !== null && delta > 0 ? (
                      <ArrowUpRight className="h-4 w-4 text-success" strokeWidth={2} />
                    ) : delta !== null && delta < 0 ? (
                      <ArrowDownRight className="h-4 w-4 text-danger" strokeWidth={2} />
                    ) : (
                      <Minus className="h-4 w-4 text-ink-muted" strokeWidth={1.8} />
                    )}
                  </div>
                  <p
                    className={cn(
                      'mt-2 font-display text-3xl font-bold tabular-nums',
                      delta === null
                        ? 'text-ink-muted text-xl pt-1.5'
                        : delta > 0
                          ? 'text-success'
                          : delta < 0
                            ? 'text-danger'
                            : 'text-ink',
                    )}
                  >
                    {delta !== null ? `${delta > 0 ? '+' : ''}${delta}%` : 'Cần ≥ 2 lượt'}
                  </p>
                  <p className="mt-1 font-mono text-xs text-ink-muted tabular-nums">
                    {summary.previous_percent_score !== null &&
                    summary.latest_percent_score !== null
                      ? `${summary.previous_percent_score}% → ${summary.latest_percent_score}%`
                      : 'Nộp thêm bài để đo tiến bộ'}
                  </p>
                </CardContent>
              </Card>
            </section>

            {/* Weekly Review Plan Section */}
            <section className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-9 w-9 items-center justify-center rounded-2xl border border-powder-pink/70 bg-surface-pastel text-primary">
                    <CalendarCheck className="h-4 w-4" strokeWidth={1.7} />
                  </span>
                  <div>
                    <h2 className="font-display text-lg font-bold tracking-[-0.02em] text-ink">
                      Kế hoạch ôn tập tuần này
                    </h2>
                    <p className="text-xs text-ink-muted">
                      Gợi ý trực tiếp cho các chuyên đề dưới 65% (đủ tối thiểu{' '}
                      {summary.min_answers_for_diagnosis} câu đã chấm).
                    </p>
                  </div>
                </div>
                <Link
                  to="/app/library/mistakes"
                  className="font-mono text-xs font-semibold text-primary hover:underline"
                >
                  Mở sổ tay câu sai →
                </Link>
              </div>

              {weekly_suggestions.length > 0 ? (
                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                  {weekly_suggestions.map((suggestion, index) => (
                    <SuggestionCard
                      key={`${suggestion.grade_id}::${suggestion.topic}`}
                      suggestion={suggestion}
                      rank={index + 1}
                      startingExamId={startingExamId}
                      onStartExam={handleStartSuggestedExam}
                    />
                  ))}
                </div>
              ) : !summary.has_enough_data_for_weakness ? (
                <Card bento className="border-powder-pink/70 bg-surface-pastel/45">
                  <CardContent className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-start gap-3">
                      <Info className="mt-0.5 h-5 w-5 shrink-0 text-primary" strokeWidth={1.7} />
                      <div className="space-y-1">
                        <p className="font-display text-sm font-semibold text-ink">
                          Chưa đủ dữ liệu để lập kế hoạch ôn tập theo chuyên đề
                        </p>
                        <p className="text-xs text-ink-muted">
                          Mỗi chuyên đề cần tối thiểu{' '}
                          <span className="font-mono font-semibold text-ink tabular-nums">
                            {summary.min_answers_for_diagnosis}
                          </span>{' '}
                          câu hỏi đã chấm để tránh đánh giá sai lệch. Hãy làm thêm một vài bài luyện
                          tập.
                        </p>
                      </div>
                    </div>
                    <Button asChild variant="secondary" size="sm" className="shrink-0">
                      <Link to="/app/exams">Luyện thêm đề</Link>
                    </Button>
                  </CardContent>
                </Card>
              ) : (
                <Card bento className="border-success/25 bg-success-bg/70">
                  <CardContent className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-start gap-3">
                      <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-success" strokeWidth={1.8} />
                      <div className="space-y-1">
                        <p className="font-display text-sm font-semibold text-ink">
                          Không phát hiện chuyên đề yếu nào trong tuần này
                        </p>
                        <p className="text-xs text-ink-body">
                          Tất cả các chuyên đề đã đủ {summary.min_answers_for_diagnosis} câu của bạn
                          đều đạt từ 65% trở lên. Bạn có thể nâng độ khó hoặc ôn lại các câu sai lẻ
                          trong Sổ tay.
                        </p>
                      </div>
                    </div>
                    <Button asChild variant="outline" size="sm" className="shrink-0">
                      <Link to="/app/exams">Thử đề nâng cao</Link>
                    </Button>
                  </CardContent>
                </Card>
              )}
            </section>

            {/* Strengths vs Weaknesses Side-by-Side */}
            <section className="grid gap-5 md:grid-cols-2" aria-label="Điểm mạnh và điểm cần cải thiện">
              <Card glass bento>
                <CardHeader className="pb-3">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="h-5 w-5 text-success" strokeWidth={1.8} />
                    <CardTitle className="text-base">Điểm mạnh nổi bật</CardTitle>
                  </div>
                  <CardDescription className="text-xs">
                    Chuyên đề đạt từ 75% trở lên với tối thiểu {summary.min_answers_for_diagnosis}{' '}
                    câu đã chấm.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-2.5">
                  {strengths.length === 0 ? (
                    <p className="rounded-2xl border border-border bg-white/70 p-4 text-xs leading-relaxed text-ink-muted">
                      {!summary.has_enough_data_for_weakness
                        ? `Cần tối thiểu ${summary.min_answers_for_diagnosis} câu đã chấm ở cùng một chuyên đề để xác định điểm mạnh đáng tin cậy.`
                        : `Chưa có chuyên đề nào đạt từ 75% trở lên với ít nhất ${summary.min_answers_for_diagnosis} câu đã chấm.`}
                    </p>
                  ) : (
                    <ul role="list" className="space-y-2.5">
                      {strengths.map((item) => (
                        <li
                          key={`${item.grade_id}::${item.topic}`}
                          className="flex items-center justify-between gap-3 rounded-2xl border border-success/20 bg-success-bg/60 px-3.5 py-2.5"
                        >
                          <div className="min-w-0">
                            <p className="truncate font-display text-sm font-semibold text-ink">
                              {item.topic}
                            </p>
                            <p className="font-mono text-[11px] text-ink-muted tabular-nums">
                              Hóa {item.grade_id} · {item.correct_count}/{item.total_answered} câu
                              đúng
                            </p>
                          </div>
                          <Badge variant="success" className="font-mono tabular-nums">
                            {item.accuracy_rate}%
                          </Badge>
                        </li>
                      ))}
                    </ul>
                  )}
                </CardContent>
              </Card>

              <Card glass bento>
                <CardHeader className="pb-3">
                  <div className="flex items-center gap-2">
                    <AlertTriangle className="h-5 w-5 text-danger" strokeWidth={1.8} />
                    <CardTitle className="text-base">Chuyên đề cần củng cố</CardTitle>
                  </div>
                  <CardDescription className="text-xs">
                    Chuyên đề dưới 65% với tối thiểu {summary.min_answers_for_diagnosis} câu đã
                    chấm.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-2.5">
                  {weak_topics.length === 0 ? (
                    <p className="rounded-2xl border border-border bg-white/70 p-4 text-xs leading-relaxed text-ink-muted">
                      {!summary.has_enough_data_for_weakness
                        ? `Chưa có chuyên đề nào đủ ${summary.min_answers_for_diagnosis} câu đã chấm để chẩn đoán điểm yếu. Kết quả ít hơn ${summary.min_answers_for_diagnosis} câu chỉ mang tính tham khảo.`
                        : 'Chưa ghi nhận chuyên đề yếu nào (dưới 65%) trong các chuyên đề đã đủ dữ liệu.'}
                    </p>
                  ) : (
                    <ul role="list" className="space-y-2.5">
                      {weak_topics.map((item) => (
                        <li
                          key={`${item.grade_id}::${item.topic}`}
                          className="flex items-center justify-between gap-3 rounded-2xl border border-danger/20 bg-danger-bg/60 px-3.5 py-2.5"
                        >
                          <div className="min-w-0">
                            <p className="truncate font-display text-sm font-semibold text-ink">
                              {item.topic}
                            </p>
                            <p className="font-mono text-[11px] text-ink-muted tabular-nums">
                              Hóa {item.grade_id} · {item.correct_count}/{item.total_answered} câu
                              đúng
                            </p>
                          </div>
                          <div className="flex shrink-0 items-center gap-2">
                            <Badge variant="danger" className="font-mono tabular-nums">
                              {item.accuracy_rate}%
                            </Badge>
                            <Link
                              to={buildMistakesUrl(item.grade_id, item.topic)}
                              className="font-mono text-[11px] font-semibold text-primary hover:underline"
                            >
                              Ôn ngay
                            </Link>
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </CardContent>
              </Card>
            </section>

            {/* Competency by Topic + Difficulty Breakdown */}
            <section className="grid gap-5 lg:grid-cols-12">
              <Card glass bento className="lg:col-span-7">
                <CardHeader className="pb-3">
                  <div className="flex items-center gap-2">
                    <Compass className="h-5 w-5 text-primary" strokeWidth={1.7} />
                    <CardTitle className="text-base">Năng lực theo chuyên đề</CardTitle>
                  </div>
                  <CardDescription className="text-xs">
                    Tỉ lệ trả lời đúng theo từng chuyên đề. Các chuyên đề có nhãn "Chưa đủ{' '}
                    {summary.min_answers_for_diagnosis} câu" cần làm thêm để đánh giá chính xác.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  {topics.length === 0 ? (
                    <p className="rounded-2xl border border-border bg-white/70 p-4 text-xs text-ink-muted">
                      Chưa có câu hỏi được chấm tự động nào trong phạm vi lọc này.
                    </p>
                  ) : (
                    <ul role="list" className="space-y-3">
                      {topics.map((item) => (
                        <TopicRow
                          key={`${item.grade_id}::${item.topic}`}
                          item={item}
                          minDiagnosis={summary.min_answers_for_diagnosis}
                        />
                      ))}
                    </ul>
                  )}
                </CardContent>
              </Card>

              <Card glass bento className="lg:col-span-5">
                <CardHeader className="pb-3">
                  <div className="flex items-center gap-2">
                    <Layers className="h-5 w-5 text-primary" strokeWidth={1.7} />
                    <CardTitle className="text-base">Tỉ lệ đúng theo mức độ</CardTitle>
                  </div>
                  <CardDescription className="text-xs">
                    Phân bổ kết quả theo 4 mức nhận thức trong chương trình Hóa học phổ thông.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <ul role="list" className="space-y-4">
                    {by_difficulty.map((diff) => {
                      const pct = diff.accuracy_rate ?? 0;
                      return (
                        <li
                          key={diff.difficulty}
                          className="space-y-2 rounded-[1.25rem] border border-border/80 bg-white/80 p-3.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-display text-sm font-semibold text-ink">
                              {diff.label}
                            </span>
                            <span className="font-mono text-xs font-semibold text-ink tabular-nums">
                              {diff.accuracy_rate !== null
                                ? `${diff.accuracy_rate}% (${diff.correct_count}/${diff.total_answered})`
                                : 'Chưa có câu hỏi'}
                            </span>
                          </div>
                          <div
                            className="h-2.5 w-full overflow-hidden rounded-full bg-surface-pastel/80"
                            role="progressbar"
                            aria-valuenow={pct}
                            aria-valuemin={0}
                            aria-valuemax={100}
                            aria-label={`Mức độ ${diff.label}: ${
                              diff.accuracy_rate !== null
                                ? `${diff.accuracy_rate}%, ${diff.correct_count} trên ${diff.total_answered} câu đúng`
                                : 'chưa có dữ liệu'
                            }`}
                          >
                            <div
                              className={cn(
                                'h-full rounded-full transition-[width] duration-300 ease-out',
                                getDifficultyBarTone(diff.accuracy_rate),
                              )}
                              style={{
                                width:
                                  diff.accuracy_rate !== null
                                    ? `${Math.max(pct > 0 ? 4 : 0, pct)}%`
                                    : '0%',
                              }}
                            />
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </CardContent>
              </Card>
            </section>

            {/* Score Trend Over Time */}
            <Card glass bento>
              <CardHeader className="pb-3">
                <div className="flex items-center gap-2">
                  <TrendingUp className="h-5 w-5 text-primary" strokeWidth={1.7} />
                  <CardTitle className="text-base">Xu hướng điểm số theo thời gian</CardTitle>
                </div>
                <CardDescription className="text-xs">
                  Theo dõi phần trăm điểm đạt được qua tối đa 20 lượt nộp bài gần nhất.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <ScoreTrendChart points={score_trend} />
              </CardContent>
            </Card>
          </div>
        );
      })()}
    </div>
  );
}

export default InsightsPage;
