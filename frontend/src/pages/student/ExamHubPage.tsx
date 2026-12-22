import { useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  History,
  Loader2,
  Play,
  RefreshCw,
} from 'lucide-react';
import { Link, useNavigate, useOutletContext, useSearchParams } from 'react-router-dom';
import { ApiError } from '@/api/httpClient';
import type { StudentUser } from '@/api/studentAuth.api';
import {
  type ExamCategory,
  fetchStudentAttemptHistory,
  fetchStudentExams,
  startStudentExamAttempt,
} from '@/api/studentExams.api';
import { LabCallout } from '@/components/chemistry/LabCallout';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { cn } from '@/lib/utils';

const CATEGORY_LABELS: Record<ExamCategory, string> = {
  practice: 'Luyện tập',
  chapter_test: 'Kiểm tra chương',
  semester: 'Học kỳ',
  thpt_mock: 'Thi thử THPT',
};

const CATEGORY_TABS: Array<{ value: ExamCategory | undefined; label: string }> = [
  { value: undefined, label: 'Tất cả' },
  { value: 'practice', label: 'Luyện tập' },
  { value: 'chapter_test', label: 'Kiểm tra chương' },
  { value: 'semester', label: 'Học kỳ' },
  { value: 'thpt_mock', label: 'Thi thử THPT' },
];

export function ExamHubPage() {
  const { student } = useOutletContext<{ student: StudentUser }>();
  const [searchParams] = useSearchParams();
  const gradeParam = Number(searchParams.get('grade'));
  const initialGrade =
    gradeParam === 10 || gradeParam === 11 || gradeParam === 12
      ? gradeParam
      : (student.grade_id ?? undefined);
  const [gradeFilter, setGradeFilter] = useState<number | undefined>(initialGrade);
  const [categoryFilter, setCategoryFilter] = useState<ExamCategory | undefined>(undefined);
  const [startError, setStartError] = useState<string | null>(null);
  const navigate = useNavigate();

  const examsQuery = useQuery({
    queryKey: ['student', 'exams', gradeFilter ?? 'all', categoryFilter ?? 'all'],
    queryFn: () =>
      fetchStudentExams({
        ...(gradeFilter ? { grade: gradeFilter } : {}),
        ...(categoryFilter ? { category: categoryFilter } : {}),
      }),
  });

  const historyQuery = useQuery({
    queryKey: ['student', 'attempts', 'history'],
    queryFn: fetchStudentAttemptHistory,
  });

  const startMutation = useMutation({
    mutationFn: startStudentExamAttempt,
    onSuccess: (attempt) => {
      setStartError(null);
      navigate(`/app/exams/${attempt.exam.id}/attempt/${attempt.attempt_id}`);
    },
    onError: (err) => {
      setStartError(
        err instanceof ApiError ? err.message : 'Không thể khởi tạo phiên thi. Vui lòng thử lại.',
      );
    },
  });

  return (
    <div className="space-y-8">
      <div className="space-y-4">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="font-display text-2xl font-bold tracking-tight text-ink sm:text-[1.75rem]">
              Phòng thi & Luyện đề
            </h1>
            <p className="mt-1 text-sm text-ink-muted">
              Làm bài trong chế độ tập trung (Focus Mode). Đáp án được lưu nháp tự động và chấm điểm
              hoàn toàn phía máy chủ.
            </p>
          </div>

          <div
            className="chemora-glass-strong inline-flex flex-wrap rounded-full p-1"
            role="tablist"
            aria-label="Lọc đề thi theo khối lớp"
          >
            {[
              { value: undefined, label: 'Tất cả' },
              { value: 10, label: 'Hóa 10' },
              { value: 11, label: 'Hóa 11' },
              { value: 12, label: 'Hóa 12' },
            ].map((tab) => (
              <button
                key={tab.label}
                type="button"
                role="tab"
                aria-selected={gradeFilter === tab.value}
                onClick={() => setGradeFilter(tab.value)}
                className={cn(
                  'min-h-[40px] rounded-full px-3.5 text-sm font-semibold transition-colors',
                  gradeFilter === tab.value
                    ? 'bg-primary text-primary-foreground shadow-xs'
                    : 'text-ink-muted hover:text-ink',
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Category Filter Tabs */}
        <div
          className="flex flex-wrap items-center gap-2"
          role="tablist"
          aria-label="Lọc đề thi theo phân loại"
        >
          {CATEGORY_TABS.map((tab) => (
            <button
              key={tab.label}
              type="button"
              role="tab"
              aria-selected={categoryFilter === tab.value}
              onClick={() => setCategoryFilter(tab.value)}
              className={cn(
                'min-h-[36px] rounded-[var(--radius-badge)] border px-3.5 text-xs font-medium transition-colors',
                categoryFilter === tab.value
                  ? 'border-primary bg-surface-lavender text-primary'
                  : 'border-border bg-surface text-ink-muted hover:border-border-strong hover:text-ink',
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {startError ? (
        <LabCallout variant="warning" title="Không thể bắt đầu làm bài" role="alert">
          {startError}
        </LabCallout>
      ) : null}

      {examsQuery.isPending ? (
        <div className="grid gap-4 md:grid-cols-2" role="status" aria-busy="true">
          <div className="h-44 animate-pulse rounded-[var(--radius-card)] bg-surface-lavender/50" />
          <div className="h-44 animate-pulse rounded-[var(--radius-card)] bg-surface-lavender/50" />
        </div>
      ) : examsQuery.isError ? (
        <div className="space-y-4">
          <LabCallout variant="warning" title="Không thể tải danh sách đề thi" role="alert">
            {examsQuery.error instanceof ApiError
              ? examsQuery.error.message
              : 'Đã xảy ra lỗi khi tải danh sách đề.'}
          </LabCallout>
          <Button variant="outline" onClick={() => void examsQuery.refetch()}>
            <RefreshCw className="h-4 w-4" strokeWidth={1.6} />
            <span>Thử lại</span>
          </Button>
        </div>
      ) : examsQuery.data.length === 0 ? (
        <EmptyState
          icon={ClipboardCheck}
          title="Chưa có đề thi nào phù hợp bộ lọc"
          description="Khi giáo viên xuất bản đề luyện tập hoặc đề kiểm tra cho khối lớp và phân loại này, danh sách đề sẽ xuất hiện tại đây."
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {examsQuery.data.map((exam) => {
            const gradeBadge =
              exam.grade_id === 12 ? 'grade12' : exam.grade_id === 11 ? 'grade11' : 'grade10';

            return (
              <Card key={exam.id} flat className="chemora-card-lift rounded-[16px]">
                <CardHeader className="pb-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant={gradeBadge}>Hóa học {exam.grade_id}</Badge>
                    <Badge variant="outline">{CATEGORY_LABELS[exam.category]}</Badge>
                  </div>
                  <CardTitle className="pt-2 text-lg">{exam.title}</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex flex-wrap items-center gap-4 font-mono text-xs text-ink-muted tabular-nums">
                    <span className="inline-flex items-center gap-1.5">
                      <Clock className="h-3.5 w-3.5" strokeWidth={1.6} />
                      <span>{exam.duration_minutes} phút</span>
                    </span>
                    <span>{exam.question_count} câu hỏi</span>
                    <span>Thang {exam.total_points} điểm</span>
                  </div>

                  {exam.latest_attempt ? (
                    <div className="flex items-center justify-between rounded-[var(--radius-control)] border border-border bg-bg px-3.5 py-2.5 text-xs">
                      <span className="inline-flex items-center gap-1.5 text-ink-muted">
                        <CheckCircle2 className="h-3.5 w-3.5 text-success" strokeWidth={1.8} />
                        <span>Lần gần nhất:</span>
                        <strong className="font-mono text-ink tabular-nums">
                          {exam.latest_attempt.score ?? 0}/{exam.latest_attempt.max_score}
                        </strong>
                      </span>
                      <Link
                        to={`/app/results/${exam.latest_attempt.id}`}
                        className="font-medium text-primary hover:underline"
                      >
                        Xem bài làm
                      </Link>
                    </div>
                  ) : null}

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    {exam.active_attempt_id ? (
                      <Button asChild className="w-full sm:w-auto">
                        <Link to={`/app/exams/${exam.id}/attempt/${exam.active_attempt_id}`}>
                          <span>Tiếp tục phiên đang làm</span>
                          <ArrowRight className="h-4 w-4" strokeWidth={1.6} />
                        </Link>
                      </Button>
                    ) : (
                      <Button
                        className="w-full sm:w-auto"
                        onClick={() => startMutation.mutate(exam.id)}
                        disabled={startMutation.isPending || exam.question_count === 0}
                      >
                        {startMutation.isPending && startMutation.variables === exam.id ? (
                          <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.6} />
                        ) : (
                          <Play className="h-4 w-4" strokeWidth={1.6} />
                        )}
                        <span>Bắt đầu làm bài</span>
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Recent Attempt History Section */}
      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <History className="h-5 w-5 text-primary" strokeWidth={1.6} />
          <h2 className="text-lg font-semibold text-ink">Lịch sử làm bài gần đây</h2>
        </div>

        <Card flat>
          <CardContent className="p-0">
            {historyQuery.isPending ? (
              <div className="p-5">
                <div className="h-24 animate-pulse rounded-[var(--radius-control)] bg-surface-lavender/50" />
              </div>
            ) : historyQuery.isError ? (
              <div className="p-5 text-sm text-ink-muted">
                Không thể tải lịch sử làm bài lúc này.
              </div>
            ) : historyQuery.data.length === 0 ? (
              <div className="p-6 text-center text-sm text-ink-muted">
                Bạn chưa có lượt làm bài nào. Hãy chọn một đề thi ở trên để bắt đầu!
              </div>
            ) : (
              <div className="overflow-x-auto" tabIndex={0}>
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-border bg-surface-pastel/75 text-xs text-ink">
                    <tr>
                      <th scope="col" className="px-5 py-3 font-semibold">
                        Đề thi
                      </th>
                      <th scope="col" className="px-4 py-3 font-semibold">
                        Trạng thái
                      </th>
                      <th scope="col" className="px-4 py-3 font-semibold">
                        Điểm số
                      </th>
                      <th scope="col" className="px-4 py-3 font-semibold">
                        Thời gian
                      </th>
                      <th scope="col" className="px-5 py-3 text-right font-semibold">
                        Chi tiết
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {historyQuery.data.slice(0, 15).map((item) => {
                      const gradeBadge =
                        item.grade_id === 12
                          ? 'grade12'
                          : item.grade_id === 11
                            ? 'grade11'
                            : 'grade10';

                      return (
                        <tr key={item.attempt_id} className="transition-colors hover:bg-bg">
                          <td className="px-5 py-3.5">
                            <p className="font-medium text-ink">{item.exam_title}</p>
                            <div className="mt-1 flex flex-wrap items-center gap-1.5">
                              <Badge variant={gradeBadge}>Hóa {item.grade_id}</Badge>
                              <Badge variant="outline">{CATEGORY_LABELS[item.category]}</Badge>
                            </div>
                          </td>
                          <td className="px-4 py-3.5">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <Badge
                                variant={item.status === 'submitted' ? 'success' : 'lavender'}
                              >
                                {item.status === 'submitted' ? 'Đã nộp' : 'Đang làm'}
                              </Badge>
                              {item.is_overtime ? (
                                <Badge variant="warning">Hết giờ</Badge>
                              ) : null}
                            </div>
                          </td>
                          <td className="px-4 py-3.5 font-mono text-sm font-semibold text-ink tabular-nums">
                            {item.status === 'submitted'
                              ? `${item.score ?? 0} / ${item.max_score}`
                              : '—'}
                          </td>
                          <td className="px-4 py-3.5 font-mono text-xs text-ink-muted tabular-nums">
                            {new Date(item.submitted_at ?? item.started_at).toLocaleString('vi-VN')}
                          </td>
                          <td className="px-5 py-3.5 text-right">
                            {item.status === 'submitted' ? (
                              <Button asChild variant="ghost" size="sm">
                                <Link to={`/app/results/${item.attempt_id}`}>Xem kết quả</Link>
                              </Button>
                            ) : (
                              <Button asChild variant="outline" size="sm">
                                <Link to={`/app/exams/${item.exam_id}/attempt/${item.attempt_id}`}>
                                  Tiếp tục
                                </Link>
                              </Button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      </section>
    </div>
  );
}
