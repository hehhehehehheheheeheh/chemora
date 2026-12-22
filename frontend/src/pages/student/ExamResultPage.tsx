import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  BookMarked,
  CheckCircle2,
  Clock,
  Loader2,
  RotateCcw,
  XCircle,
} from 'lucide-react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ApiError } from '@/api/httpClient';
import { fetchStudentAttemptResult, startStudentExamAttempt } from '@/api/studentExams.api';
import { ChemMarkdown, renderInlineChemistry } from '@/components/chemistry/ChemMarkdown';
import { LabCallout } from '@/components/chemistry/LabCallout';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { cn } from '@/lib/utils';

const LESSON_SLUG_PATTERN = /^[a-z0-9-]{1,120}$/;

function formatShortCalcValue(value: unknown, unit?: string): string {
  if (value === null || value === undefined || String(value).trim() === '') {
    return 'Chưa trả lời';
  }
  return `${String(value)}${unit ? ` ${unit}` : ''}`;
}

export function ExamResultPage() {
  const { attemptId = '' } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const rawFromLesson = searchParams.get('fromLesson');
  const fromLesson =
    rawFromLesson && LESSON_SLUG_PATTERN.test(rawFromLesson) ? rawFromLesson : null;

  // Always fetch fresh from server (never trust stale location.state across user switches)
  const resultQuery = useQuery({
    queryKey: ['student', 'attempt-result', attemptId],
    queryFn: () => fetchStudentAttemptResult(attemptId),
    enabled: Boolean(attemptId),
    staleTime: 0,
    refetchOnMount: 'always',
    retry: false,
  });

  const retryQuizMutation = useMutation({
    mutationFn: (examId: string) => startStudentExamAttempt(examId),
    onSuccess: (started, examId) => {
      if (fromLesson) {
        void queryClient.invalidateQueries({ queryKey: ['student', 'lesson', fromLesson] });
      }
      navigate(
        fromLesson
          ? `/app/exams/${encodeURIComponent(examId)}/attempt/${encodeURIComponent(started.attempt_id)}?fromLesson=${encodeURIComponent(fromLesson)}`
          : `/app/exams/${encodeURIComponent(examId)}/attempt/${encodeURIComponent(started.attempt_id)}`,
      );
    },
  });

  if (resultQuery.isPending) {
    return (
      <div className="flex items-center justify-center py-20 text-ink-muted">
        <Loader2 className="mr-2 h-5 w-5 animate-spin text-primary" strokeWidth={1.6} />
        <span className="text-sm">Đang tải kết quả bài thi...</span>
      </div>
    );
  }

  if (resultQuery.isError || !resultQuery.data) {
    return (
      <div className="space-y-4">
        <LabCallout variant="warning" title="Không thể tải kết quả bài làm" role="alert">
          {resultQuery.error instanceof ApiError
            ? resultQuery.error.message
            : 'Không tìm thấy kết quả bài thi.'}
        </LabCallout>
        <div className="flex flex-wrap items-center gap-2">
          {fromLesson ? (
            <Button asChild>
              <Link to={`/app/lessons/${encodeURIComponent(fromLesson)}`}>
                <ArrowLeft className="h-4 w-4" strokeWidth={1.6} />
                <span>Quay lại bài học</span>
              </Link>
            </Button>
          ) : null}
          <Button asChild variant="outline">
            <Link to="/app/exams">Quay lại phòng thi</Link>
          </Button>
        </div>
      </div>
    );
  }

  const result = resultQuery.data;
  const wrongCount = result.results.filter((r) => !r.is_correct).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {fromLesson ? (
            <Button asChild variant="outline" size="sm">
              <Link to={`/app/lessons/${encodeURIComponent(fromLesson)}`}>
                <ArrowLeft className="h-4 w-4" strokeWidth={1.6} />
                <span>Quay lại bài học</span>
              </Link>
            </Button>
          ) : null}
          <Button asChild variant="ghost" size="sm">
            <Link to="/app/exams">
              {!fromLesson ? <ArrowLeft className="h-4 w-4" strokeWidth={1.6} /> : null}
              <span>Quay lại phòng thi</span>
            </Link>
          </Button>
        </div>

        {fromLesson ? (
          <Button
            type="button"
            size="sm"
            onClick={() => retryQuizMutation.mutate(result.exam.id)}
            disabled={retryQuizMutation.isPending}
          >
            {retryQuizMutation.isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.6} />
            ) : (
              <RotateCcw className="h-4 w-4" strokeWidth={1.6} />
            )}
            <span>Làm lại bài kiểm tra</span>
          </Button>
        ) : null}
      </div>

      {retryQuizMutation.isError ? (
        <LabCallout variant="warning" title="Không thể bắt đầu lượt làm mới" role="alert">
          {retryQuizMutation.error instanceof ApiError
            ? retryQuizMutation.error.message
            : 'Vui lòng thử lại sau ít phút.'}
        </LabCallout>
      ) : null}

      {/* Score Summary Card */}
      <Card>
        <CardHeader className="pb-4">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="lavender">Kết quả đã chấm trên máy chủ</Badge>
            {result.is_overtime ? (
              <Badge variant="warning">
                <Clock className="h-3.5 w-3.5" strokeWidth={1.6} />
                <span>Nộp tự động do hết giờ</span>
              </Badge>
            ) : null}
          </div>
          <CardTitle className="pt-2 text-2xl">{result.exam.title}</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="rounded-[var(--radius-control)] border border-border bg-surface-lavender/50 p-4">
              <p className="text-xs font-medium text-ink-muted">Tổng điểm</p>
              <p className="mt-1 font-mono text-2xl font-bold text-primary tabular-nums">
                {result.score} / {result.max_score}
              </p>
            </div>
            <div className="rounded-[var(--radius-control)] border border-border bg-bg p-4">
              <p className="text-xs font-medium text-ink-muted">Số câu đúng hoàn toàn</p>
              <p className="mt-1 font-mono text-2xl font-semibold text-ink tabular-nums">
                {result.correct_count} / {result.total_questions}
              </p>
            </div>
            <div className="rounded-[var(--radius-control)] border border-border bg-bg p-4">
              <p className="text-xs font-medium text-ink-muted">Thời điểm nộp bài</p>
              <p className="mt-1.5 font-mono text-sm font-medium text-ink tabular-nums">
                {result.submitted_at
                  ? new Date(result.submitted_at).toLocaleString('vi-VN')
                  : '—'}
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {wrongCount > 0 ? (
        <LabCallout variant="pink" title="Các câu chưa đúng đã được lưu tự động">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p>
              Bạn có <strong className="font-semibold text-ink">{wrongCount} câu</strong> chưa đạt
              điểm tuyệt đối trong bài thi này. Hãy mở Sổ tay câu sai để luyện lại và khắc phục lỗ
              hổng kiến thức.
            </p>
            <Button asChild size="sm" className="shrink-0">
              <Link to="/app/library/mistakes">
                <BookMarked className="h-4 w-4" strokeWidth={1.6} />
                <span>Mở Sổ tay câu sai để ôn lại {wrongCount} câu chưa đúng</span>
                <ArrowRight className="h-4 w-4" strokeWidth={1.6} />
              </Link>
            </Button>
          </div>
        </LabCallout>
      ) : null}

      {/* Detailed Review with Explanations (unlocked only after submission) */}
      <section className="space-y-4">
        <h2 className="text-lg font-semibold text-ink">Chi tiết bài làm & Lời giải</h2>

        {result.results.map((item, idx) => {
          const isPartial = !item.is_correct && item.earned_points > 0;
          const correctMcqOption =
            item.type === 'mcq' && typeof item.answer_key_json.correct_option === 'string'
              ? item.answer_key_json.correct_option.trim().toUpperCase()
              : null;
          const submittedMcqOption =
            item.type === 'mcq' && typeof item.submitted_value === 'string'
              ? item.submitted_value.trim().toUpperCase()
              : null;

          const expectedTfMap =
            item.type === 'true_false_4' &&
            item.answer_key_json.answers &&
            typeof item.answer_key_json.answers === 'object'
              ? (item.answer_key_json.answers as Record<string, boolean>)
              : {};
          const submittedTfMap =
            item.type === 'true_false_4' &&
            item.submitted_value &&
            typeof item.submitted_value === 'object' &&
            !Array.isArray(item.submitted_value)
              ? (item.submitted_value as Record<string, unknown>)
              : {};

          return (
            <Card key={item.question_id} flat>
              <CardContent className="space-y-4 p-5 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-semibold text-ink-muted tabular-nums">
                      Câu {String(idx + 1).padStart(2, '0')}
                    </span>
                    {item.is_correct ? (
                      <Badge variant="success">
                        <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={1.8} />
                        <span>Đúng (+{item.earned_points})</span>
                      </Badge>
                    ) : isPartial ? (
                      <Badge variant="warning">
                        <AlertCircle className="h-3.5 w-3.5" strokeWidth={1.8} />
                        <span>Đúng một phần (+{item.earned_points})</span>
                      </Badge>
                    ) : (
                      <Badge variant="danger">
                        <XCircle className="h-3.5 w-3.5" strokeWidth={1.8} />
                        <span>Chưa đúng (+{item.earned_points})</span>
                      </Badge>
                    )}
                    <span className="font-mono text-xs text-ink-muted tabular-nums">
                      / {item.points} điểm
                    </span>
                  </div>
                </div>

                <div className="text-sm leading-relaxed text-ink sm:text-base">
                  {renderInlineChemistry(item.content_json.prompt_md)}
                </div>

                {item.content_json.image_url ? (
                  <div className="overflow-hidden rounded-[var(--radius-control)] border border-border bg-bg p-2">
                    <img
                      src={item.content_json.image_url}
                      alt={`Hình minh họa câu ${idx + 1}`}
                      className="mx-auto max-h-80 w-auto rounded-[6px] object-contain"
                    />
                  </div>
                ) : null}

                {/* MCQ Full Options Breakdown */}
                {item.type === 'mcq' && item.content_json.options ? (
                  <div className="space-y-2">
                    {item.content_json.options.map((opt) => {
                      const optId = opt.id.toUpperCase();
                      const isCorrectOpt = optId === correctMcqOption;
                      const isPickedOpt = optId === submittedMcqOption;

                      return (
                        <div
                          key={opt.id}
                          className={cn(
                            'flex items-start justify-between gap-3 rounded-[var(--radius-control)] border px-3.5 py-2.5 text-sm',
                            isCorrectOpt
                              ? 'border-success/50 bg-success-bg/60 text-ink'
                              : isPickedOpt
                                ? 'border-danger/50 bg-danger-bg/60 text-ink'
                                : 'border-border bg-bg text-ink-muted',
                          )}
                        >
                          <div className="flex items-start gap-2.5">
                            <span
                              className={cn(
                                'mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border font-mono text-[11px] font-semibold',
                                isCorrectOpt
                                  ? 'border-success bg-success text-white'
                                  : isPickedOpt
                                    ? 'border-danger bg-danger text-white'
                                    : 'border-border-strong text-ink-muted',
                              )}
                            >
                              {optId}
                            </span>
                            <span className="leading-relaxed">
                              {renderInlineChemistry(opt.text_md)}
                            </span>
                          </div>
                          <div className="flex shrink-0 items-center gap-1.5 text-[11px] font-medium">
                            {isPickedOpt ? (
                              <Badge variant={isCorrectOpt ? 'success' : 'danger'}>
                                Bạn chọn
                              </Badge>
                            ) : null}
                            {isCorrectOpt ? <Badge variant="success">Đáp án</Badge> : null}
                          </div>
                        </div>
                      );
                    })}
                    {!submittedMcqOption ? (
                      <p className="text-xs text-ink-muted">Bạn chưa chọn phương án cho câu này.</p>
                    ) : null}
                  </div>
                ) : null}

                {/* True/False 4 Full Statements Breakdown */}
                {item.type === 'true_false_4' && item.content_json.statements ? (
                  <div className="space-y-2">
                    {item.content_json.statements.map((stmt) => {
                      const expectedVal = expectedTfMap[stmt.id];
                      const pickedRaw = submittedTfMap[stmt.id];
                      const hasBoolPick = typeof pickedRaw === 'boolean';
                      const matched = hasBoolPick && pickedRaw === expectedVal;

                      return (
                        <div
                          key={stmt.id}
                          className={cn(
                            'flex flex-col gap-2 rounded-[var(--radius-control)] border p-3.5 text-sm sm:flex-row sm:items-center sm:justify-between',
                            matched
                              ? 'border-success/40 bg-success-bg/40'
                              : 'border-border bg-bg',
                          )}
                        >
                          <p className="leading-relaxed text-ink">
                            <span className="mr-2 font-mono font-semibold text-primary">
                              {stmt.id})
                            </span>
                            {renderInlineChemistry(stmt.text_md)}
                          </p>
                          <div className="flex shrink-0 flex-wrap items-center gap-2 text-xs">
                            <Badge
                              variant={
                                !hasBoolPick ? 'outline' : matched ? 'success' : 'danger'
                              }
                            >
                              Bạn chọn:{' '}
                              {!hasBoolPick ? 'Chưa chọn' : pickedRaw ? 'Đúng' : 'Sai'}
                            </Badge>
                            <Badge variant="lavender">
                              Đáp án: {expectedVal ? 'Đúng' : 'Sai'}
                            </Badge>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : null}

                {/* Short Calculation Breakdown */}
                {item.type === 'short_calc' ? (
                  <div className="grid gap-3 text-xs sm:grid-cols-2">
                    <div className="rounded-[var(--radius-control)] border border-border bg-bg p-3">
                      <span className="font-medium text-ink-muted">Bài làm của bạn: </span>
                      <span className="font-mono font-semibold text-ink">
                        {formatShortCalcValue(item.submitted_value, item.content_json.unit)}
                      </span>
                    </div>
                    <div className="rounded-[var(--radius-control)] border border-border bg-success-bg/70 p-3">
                      <span className="font-medium text-success">Đáp án chuẩn: </span>
                      <span className="font-mono font-semibold text-success">
                        {String(item.answer_key_json.expected_value ?? '')}
                        {item.content_json.unit ? ` ${item.content_json.unit}` : ''}
                        {item.answer_key_json.tolerance
                          ? ` (±${String(item.answer_key_json.tolerance)})`
                          : ''}
                      </span>
                    </div>
                  </div>
                ) : null}

                {item.explanation_md ? (
                  <LabCallout variant="lavender" title="Lời giải chi tiết">
                    <ChemMarkdown content={item.explanation_md} />
                  </LabCallout>
                ) : null}
              </CardContent>
            </Card>
          );
        })}
      </section>
    </div>
  );
}
