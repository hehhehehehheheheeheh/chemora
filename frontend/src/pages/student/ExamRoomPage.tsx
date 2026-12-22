import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Clock,
  CloudOff,
  Flag,
  Grid,
  Loader2,
  Send,
  X,
} from 'lucide-react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ApiError } from '@/api/httpClient';
import {
  type DraftAnswerValue,
  type PublicQuestionItem,
  fetchActiveExamAttempt,
  saveExamAttemptDraft,
  submitStudentExamAttempt,
} from '@/api/studentExams.api';
import { renderInlineChemistry } from '@/components/chemistry/ChemMarkdown';
import { ChemoraMark } from '@/components/chemistry/ChemoraMark';
import { LabCallout } from '@/components/chemistry/LabCallout';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { StudentAuthGuard } from '@/layouts/StudentLayout';
import { cn } from '@/lib/utils';

type AnswerStatus = 'empty' | 'partial' | 'complete';
type DraftSaveState = 'idle' | 'saving' | 'saved' | 'error';

const LESSON_SLUG_PATTERN = /^[a-z0-9-]{1,120}$/;

function formatSeconds(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  const mm = String(mins).padStart(2, '0');
  const ss = String(secs).padStart(2, '0');
  return hrs > 0 ? `${String(hrs).padStart(2, '0')}:${mm}:${ss}` : `${mm}:${ss}`;
}

function getQuestionAnswerStatus(
  question: PublicQuestionItem,
  value: DraftAnswerValue | undefined,
): AnswerStatus {
  if (value === undefined) return 'empty';
  if (question.type === 'true_false_4') {
    if (typeof value !== 'object' || Array.isArray(value)) return 'empty';
    const statements = question.content_json.statements ?? [];
    const expectedCount = statements.length > 0 ? statements.length : 4;
    const pickedCount = statements.filter((s) => typeof value[s.id] === 'boolean').length;
    if (pickedCount === 0) return 'empty';
    return pickedCount >= expectedCount ? 'complete' : 'partial';
  }
  if (typeof value === 'string') {
    return value.trim().length > 0 ? 'complete' : 'empty';
  }
  return 'empty';
}

function ExamRoomContent() {
  const { attemptId = '' } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const rawFromLesson = searchParams.get('fromLesson');
  const fromLesson =
    rawFromLesson && LESSON_SLUG_PATTERN.test(rawFromLesson) ? rawFromLesson : null;

  const buildResultUrl = useCallback(
    (targetAttemptId: string) =>
      fromLesson
        ? `/app/results/${encodeURIComponent(targetAttemptId)}?fromLesson=${encodeURIComponent(fromLesson)}`
        : `/app/results/${encodeURIComponent(targetAttemptId)}`,
    [fromLesson],
  );

  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, DraftAnswerValue>>({});
  const [flaggedIds, setFlaggedIds] = useState<Set<string>>(() => new Set());
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);
  const [confirmSubmitOpen, setConfirmSubmitOpen] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [remainingSeconds, setRemainingSeconds] = useState<number | null>(null);
  const [draftSaveState, setDraftSaveState] = useState<DraftSaveState>('idle');

  const hydratedAttemptRef = useRef<string | null>(null);
  const dirtyDraftRef = useRef(false);
  const draftTimerRef = useRef<number | null>(null);
  const autoSubmitTriggeredRef = useRef(false);
  const latestAnswersRef = useRef<Record<string, DraftAnswerValue>>({});

  // Keep latestAnswersRef synced for timer-triggered auto-submit
  useEffect(() => {
    latestAnswersRef.current = answers;
  }, [answers]);

  // Reset local room state whenever attemptId changes
  useEffect(() => {
    hydratedAttemptRef.current = null;
    dirtyDraftRef.current = false;
    autoSubmitTriggeredRef.current = false;
    setCurrentIdx(0);
    setAnswers({});
    setFlaggedIds(new Set());
    setRemainingSeconds(null);
    setSubmitError(null);
    setDraftSaveState('idle');
    if (draftTimerRef.current !== null) {
      window.clearTimeout(draftTimerRef.current);
      draftTimerRef.current = null;
    }
  }, [attemptId]);

  // Always fetch fresh attempt state from server (never rely on stale location.state across reloads/user switches)
  const attemptQuery = useQuery({
    queryKey: ['student', 'attempt', attemptId],
    queryFn: () => fetchActiveExamAttempt(attemptId),
    enabled: Boolean(attemptId),
    staleTime: 0,
    gcTime: 0,
    refetchOnMount: 'always',
    retry: false,
    refetchOnWindowFocus: false,
  });

  const attempt = attemptQuery.data;

  // Hydrate answers from server-saved draft_answers on fresh load
  useEffect(() => {
    if (!attempt || hydratedAttemptRef.current === attempt.attempt_id) return;
    hydratedAttemptRef.current = attempt.attempt_id;
    const serverDraft = attempt.draft_answers ?? {};
    setAnswers(serverDraft);
    latestAnswersRef.current = serverDraft;
    dirtyDraftRef.current = false;
    setDraftSaveState(Object.keys(serverDraft).length > 0 ? 'saved' : 'idle');
  }, [attempt]);

  const isTimedExam = Boolean(attempt && attempt.exam.category !== 'practice');
  const isTimeUp = Boolean(isTimedExam && remainingSeconds === 0);

  const submitMutation = useMutation({
    mutationFn: (overrideAnswers?: Record<string, DraftAnswerValue>) => {
      const source = overrideAnswers ?? latestAnswersRef.current;
      const payload = (attempt?.questions ?? []).map((q) => ({
        question_id: q.id,
        value: source[q.id] ?? null,
      }));
      return submitStudentExamAttempt(attemptId, payload);
    },
    onSuccess: (result) => {
      if (draftTimerRef.current !== null) {
        window.clearTimeout(draftTimerRef.current);
        draftTimerRef.current = null;
      }
      void queryClient.invalidateQueries({ queryKey: ['student', 'exams'] });
      void queryClient.invalidateQueries({ queryKey: ['student', 'attempts', 'history'] });
      void queryClient.invalidateQueries({ queryKey: ['student', 'dashboard'] });
      void queryClient.invalidateQueries({ queryKey: ['student', 'insights'] });
      void queryClient.invalidateQueries({ queryKey: ['student', 'mistakes'] });
      void queryClient.invalidateQueries({ queryKey: ['student', 'classes'] });
      void queryClient.invalidateQueries({ queryKey: ['student', 'achievements'] });
      if (fromLesson) {
        void queryClient.invalidateQueries({ queryKey: ['student', 'lesson', fromLesson] });
      }
      navigate(buildResultUrl(result.attempt_id), { replace: true });
    },
    onError: (err) => {
      setConfirmSubmitOpen(false);
      if (err instanceof ApiError && err.code === 'ATTEMPT_ALREADY_SUBMITTED') {
        void queryClient.invalidateQueries({ queryKey: ['student', 'exams'] });
        void queryClient.invalidateQueries({ queryKey: ['student', 'attempts', 'history'] });
        void queryClient.invalidateQueries({ queryKey: ['student', 'dashboard'] });
        void queryClient.invalidateQueries({ queryKey: ['student', 'insights'] });
        void queryClient.invalidateQueries({ queryKey: ['student', 'mistakes'] });
        void queryClient.invalidateQueries({ queryKey: ['student', 'classes'] });
        void queryClient.invalidateQueries({ queryKey: ['student', 'achievements'] });
        if (fromLesson) {
          void queryClient.invalidateQueries({ queryKey: ['student', 'lesson', fromLesson] });
        }
        navigate(buildResultUrl(attemptId), { replace: true });
        return;
      }
      setSubmitError(
        err instanceof ApiError ? err.message : 'Không thể nộp bài. Vui lòng thử lại.',
      );
    },
  });

  const triggerAutoSubmitOnce = useCallback(() => {
    if (autoSubmitTriggeredRef.current || submitMutation.isPending) return;
    autoSubmitTriggeredRef.current = true;
    if (draftTimerRef.current !== null) {
      window.clearTimeout(draftTimerRef.current);
      draftTimerRef.current = null;
    }
    setConfirmSubmitOpen(false);
    submitMutation.mutate(latestAnswersRef.current);
  }, [submitMutation]);

  // Compute server-synchronized countdown
  useEffect(() => {
    if (!attempt) return;
    const expiresMs = new Date(attempt.expires_at).getTime();
    const serverNowMs = new Date(attempt.server_now).getTime();
    const skewMs = serverNowMs - Date.now();

    const updateTick = () => {
      const approxServerNow = Date.now() + skewMs;
      const secsLeft = Math.max(0, Math.floor((expiresMs - approxServerNow) / 1000));
      setRemainingSeconds(secsLeft);
    };

    updateTick();
    const interval = window.setInterval(updateTick, 1000);
    return () => window.clearInterval(interval);
  }, [attempt]);

  // Auto-submit timed exam once when countdown reaches 0
  useEffect(() => {
    if (isTimeUp) {
      triggerAutoSubmitOnce();
    }
  }, [isTimeUp, triggerAutoSubmitOnce]);

  // Debounced auto-save draft answers (~600ms)
  useEffect(() => {
    if (!attempt || !dirtyDraftRef.current || isTimeUp || submitMutation.isPending) return;

    if (draftTimerRef.current !== null) {
      window.clearTimeout(draftTimerRef.current);
    }

    setDraftSaveState('saving');
    const snapshot = answers;
    const targetAttemptId = attempt.attempt_id;

    draftTimerRef.current = window.setTimeout(async () => {
      draftTimerRef.current = null;
      if (autoSubmitTriggeredRef.current) return;
      try {
        const payload: Record<string, string | Record<string, boolean> | null> = {};
        for (const q of attempt.questions) {
          payload[q.id] = snapshot[q.id] ?? null;
        }
        await saveExamAttemptDraft(targetAttemptId, payload);
        setDraftSaveState('saved');
      } catch (err) {
        if (err instanceof ApiError && err.code === 'ATTEMPT_ALREADY_SUBMITTED') {
          navigate(buildResultUrl(targetAttemptId), { replace: true });
          return;
        }
        setDraftSaveState('error');
      }
    }, 600);

    return () => {
      if (draftTimerRef.current !== null) {
        window.clearTimeout(draftTimerRef.current);
        draftTimerRef.current = null;
      }
    };
  }, [answers, attempt, buildResultUrl, isTimeUp, navigate, submitMutation.isPending]);

  useEffect(() => {
    if (!mobileSheetOpen && !confirmSubmitOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMobileSheetOpen(false);
        setConfirmSubmitOpen(false);
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [mobileSheetOpen, confirmSubmitOpen]);

  const updateAnswers = (
    updater: (prev: Record<string, DraftAnswerValue>) => Record<string, DraftAnswerValue>,
  ) => {
    if (isTimeUp || submitMutation.isPending) return;
    dirtyDraftRef.current = true;
    setAnswers(updater);
  };

  const { completedCount, partialCount } = useMemo(() => {
    if (!attempt) return { completedCount: 0, partialCount: 0 };
    let complete = 0;
    let partial = 0;
    for (const q of attempt.questions) {
      const st = getQuestionAnswerStatus(q, answers[q.id]);
      if (st === 'complete') complete += 1;
      else if (st === 'partial') partial += 1;
    }
    return { completedCount: complete, partialCount: partial };
  }, [attempt, answers]);

  if (attemptQuery.isPending) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-bg text-ink-muted">
        <Loader2 className="mr-2 h-5 w-5 animate-spin text-primary" strokeWidth={1.6} />
        <span className="text-sm">Đang chuẩn bị đề thi...</span>
      </div>
    );
  }

  if (attemptQuery.isError || !attempt) {
    const isAlreadySubmitted =
      attemptQuery.error instanceof ApiError &&
      attemptQuery.error.code === 'ATTEMPT_ALREADY_SUBMITTED';

    return (
      <div className="flex min-h-screen items-center justify-center bg-bg px-4">
        <div className="w-full max-w-md space-y-4">
          <LabCallout
            variant="warning"
            title={isAlreadySubmitted ? 'Bài thi đã được nộp' : 'Không thể mở phòng thi'}
            role="alert"
          >
            {attemptQuery.error instanceof ApiError
              ? attemptQuery.error.message
              : 'Không tìm thấy phiên làm bài hợp lệ.'}
          </LabCallout>
          <div className="flex flex-wrap gap-3">
            {isAlreadySubmitted ? (
              <Button asChild>
                <Link to={buildResultUrl(attemptId)}>Xem kết quả bài làm</Link>
              </Button>
            ) : null}
            {fromLesson ? (
              <Button asChild variant="outline">
                <Link to={`/app/lessons/${encodeURIComponent(fromLesson)}`}>Quay lại bài học</Link>
              </Button>
            ) : null}
            <Button asChild variant="outline">
              <Link to="/app/exams">Quay lại phòng thi</Link>
            </Button>
          </div>
        </div>
      </div>
    );
  }

  const question = attempt.questions[currentIdx];
  if (!question) return null;

  const isFlagged = flaggedIds.has(question.id);
  const toggleFlag = () => {
    setFlaggedIds((prev) => {
      const next = new Set(prev);
      if (next.has(question.id)) next.delete(question.id);
      else next.add(question.id);
      return next;
    });
  };

  const inputsLocked = isTimeUp || submitMutation.isPending;

  const answerSheetGrid = (
    <div className="space-y-4">
      <div className="flex items-center justify-between text-xs text-ink-muted">
        <span>Đã hoàn thành</span>
        <span className="font-mono font-semibold text-ink tabular-nums">
          {completedCount} / {attempt.questions.length}
          {partialCount > 0 ? ` (${partialCount} làm dở)` : ''}
        </span>
      </div>

      <div className="grid grid-cols-5 gap-2">
        {attempt.questions.map((q, idx) => {
          const status = getQuestionAnswerStatus(q, answers[q.id]);
          const flagged = flaggedIds.has(q.id);
          const isCurrent = idx === currentIdx;
          return (
            <button
              key={q.id}
              type="button"
              onClick={() => {
                setCurrentIdx(idx);
                setMobileSheetOpen(false);
              }}
              className={cn(
                'relative flex h-11 items-center justify-center rounded-[10px] border font-mono text-xs font-medium transition-colors tabular-nums',
                isCurrent
                  ? 'border-primary bg-primary text-primary-foreground'
                  : status === 'complete'
                    ? 'border-primary/40 bg-surface-lavender text-primary'
                    : status === 'partial'
                      ? 'border-warning/60 bg-warning-bg text-warning'
                      : 'border-border bg-surface text-ink-muted hover:border-border-strong hover:text-ink',
              )}
              aria-label={`Câu ${idx + 1}${
                status === 'complete'
                  ? ', đã hoàn thành'
                  : status === 'partial'
                    ? ', đang làm dở'
                    : ''
              }${flagged ? ', đã đánh dấu' : ''}`}
            >
              {String(idx + 1).padStart(2, '0')}
              {flagged ? (
                <span
                  className="absolute right-1 top-1 h-1.5 w-1.5 rounded-full bg-accent-pink"
                  aria-hidden="true"
                />
              ) : null}
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap gap-3 border-t border-border pt-3 text-[11px] text-ink-muted">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-surface-lavender ring-1 ring-primary/40" />
          Đã làm đủ
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-warning-bg ring-1 ring-warning/60" />
          Làm dở
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-surface ring-1 ring-border" />
          Chưa làm
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-accent-pink" />
          Đánh dấu
        </span>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-dvh flex-col bg-bg text-ink">
      {/* Calm Focus Mode Top Bar */}
      <header className="sticky top-0 z-30 border-b border-border bg-surface/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-2.5">
            <ChemoraMark size="sm" variant="solid" />
            <div className="min-w-0">
              <p className="truncate font-display text-sm font-semibold text-ink">
                {attempt.exam.title}
              </p>
              <div className="flex items-center gap-2 text-[11px] text-ink-muted">
                <span>Hóa học {attempt.exam.grade_id}</span>
                {draftSaveState === 'saving' ? (
                  <span className="inline-flex items-center gap-1 text-primary" role="status">
                    <Loader2 className="h-3 w-3 animate-spin" strokeWidth={1.8} />
                    <span>Đang lưu…</span>
                  </span>
                ) : draftSaveState === 'saved' ? (
                  <span className="inline-flex items-center gap-1 text-success" role="status">
                    <Check className="h-3 w-3" strokeWidth={2} />
                    <span>Đã lưu nháp</span>
                  </span>
                ) : draftSaveState === 'error' ? (
                  <span className="inline-flex items-center gap-1 text-warning" role="status">
                    <CloudOff className="h-3 w-3" strokeWidth={1.8} />
                    <span>Chưa đồng bộ nháp</span>
                  </span>
                ) : null}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            {fromLesson ? (
              <Button asChild variant="ghost" size="sm" className="hidden sm:inline-flex">
                <Link to={`/app/lessons/${encodeURIComponent(fromLesson)}`}>
                  <ArrowLeft className="h-4 w-4" strokeWidth={1.6} />
                  <span>Bài học</span>
                </Link>
              </Button>
            ) : null}
            <div
              className={cn(
                'inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 font-mono text-sm font-semibold tabular-nums',
                isTimedExam && remainingSeconds !== null && remainingSeconds <= 60
                  ? 'border-danger/50 bg-danger-bg text-danger'
                  : 'border-border-strong/70 bg-bg text-ink',
              )}
              aria-label="Thời gian còn lại"
            >
              <Clock className="h-4 w-4 shrink-0" strokeWidth={1.6} />
              <span>{remainingSeconds !== null ? formatSeconds(remainingSeconds) : '--:--'}</span>
            </div>

            <Button
              size="sm"
              onClick={() => setConfirmSubmitOpen(true)}
              disabled={submitMutation.isPending}
            >
              <Send className="h-4 w-4" strokeWidth={1.6} />
              <span>Nộp bài</span>
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto grid w-full max-w-6xl flex-1 gap-6 px-4 py-6 sm:px-6 lg:grid-cols-12 lg:py-8">
        {/* Question Canvas (Focus Mode <= 760px center width) */}
        <div className="min-w-0 space-y-5 lg:col-span-8">
          {isTimeUp ? (
            <LabCallout variant="warning" title="Hết thời gian làm bài" role="alert">
              Đồng hồ đã về 00:00. Các ô trả lời đã được khóa và hệ thống đang tự động nộp bài làm
              của bạn.
            </LabCallout>
          ) : null}

          {submitError ? (
            <LabCallout variant="warning" title="Lỗi khi nộp bài" role="alert">
              {submitError}
            </LabCallout>
          ) : null}

          <Card className="max-w-[760px]">
            <CardContent className="space-y-6 p-5 sm:p-7">
              <div className="flex items-center justify-between gap-2 border-b border-border pb-4">
                <div className="flex items-center gap-2">
                  <Badge variant="lavender" className="font-mono tabular-nums">
                    Câu {String(currentIdx + 1).padStart(2, '0')} / {attempt.questions.length}
                  </Badge>
                  <span className="font-mono text-xs text-ink-muted tabular-nums">
                    {question.points} điểm
                  </span>
                </div>
                <Button
                  type="button"
                  variant={isFlagged ? 'secondary' : 'ghost'}
                  size="sm"
                  onClick={toggleFlag}
                >
                  <Flag
                    className={cn('h-4 w-4', isFlagged && 'text-accent-pink')}
                    strokeWidth={1.6}
                  />
                  <span>{isFlagged ? 'Đã đánh dấu' : 'Đánh dấu'}</span>
                </Button>
              </div>

              <div className="text-base leading-[1.75] text-ink">
                {renderInlineChemistry(question.content_json.prompt_md)}
              </div>

              {question.content_json.image_url ? (
                <div className="overflow-hidden rounded-[var(--radius-control)] border border-border bg-bg p-2">
                  <img
                    src={question.content_json.image_url}
                    alt={`Hình minh họa câu ${currentIdx + 1}`}
                    className="mx-auto max-h-80 w-auto rounded-[6px] object-contain"
                  />
                </div>
              ) : null}

              {/* MCQ Options */}
              {question.type === 'mcq' && question.content_json.options ? (
                <div className="space-y-2.5" role="radiogroup" aria-label="Các phương án trả lời">
                  {question.content_json.options.map((opt) => {
                    const selected = answers[question.id] === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        role="radio"
                        disabled={inputsLocked}
                        aria-checked={selected}
                        onClick={() =>
                          updateAnswers((prev) => ({ ...prev, [question.id]: opt.id }))
                        }
                        className={cn(
                          'flex min-h-[52px] w-full items-start gap-3.5 rounded-[var(--radius-control)] border px-4 py-3 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-65',
                          selected
                            ? 'border-primary bg-surface-lavender text-ink'
                            : 'border-border bg-surface text-ink hover:border-border-strong hover:bg-bg',
                        )}
                      >
                        <span
                          className={cn(
                            'mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border font-mono text-xs font-semibold',
                            selected
                              ? 'border-primary bg-primary text-primary-foreground'
                              : 'border-border-strong text-ink-muted',
                          )}
                        >
                          {opt.id}
                        </span>
                        <span className="text-sm leading-relaxed sm:text-base">
                          {renderInlineChemistry(opt.text_md)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              ) : null}

              {/* True/False 4 statements */}
              {question.type === 'true_false_4' && question.content_json.statements ? (
                <div className="space-y-3">
                  {question.content_json.statements.map((stmt) => {
                    const currentMap =
                      answers[question.id] && typeof answers[question.id] === 'object'
                        ? (answers[question.id] as Record<string, boolean>)
                        : {};
                    const picked = currentMap[stmt.id];

                    return (
                      <div
                        key={stmt.id}
                        className="flex flex-col gap-3 rounded-[var(--radius-control)] border border-border bg-bg p-4 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <p className="text-sm leading-relaxed text-ink">
                          <span className="mr-2 font-mono font-semibold text-primary">
                            {stmt.id})
                          </span>
                          {renderInlineChemistry(stmt.text_md)}
                        </p>
                        <div className="flex shrink-0 gap-2">
                          {[
                            { val: true, label: 'Đúng' },
                            { val: false, label: 'Sai' },
                          ].map((choice) => (
                            <button
                              key={choice.label}
                              type="button"
                              disabled={inputsLocked}
                              aria-pressed={picked === choice.val}
                              onClick={() =>
                                updateAnswers((prev) => ({
                                  ...prev,
                                  [question.id]: {
                                    ...(prev[question.id] &&
                                    typeof prev[question.id] === 'object'
                                      ? (prev[question.id] as Record<string, boolean>)
                                      : {}),
                                    [stmt.id]: choice.val,
                                  },
                                }))
                              }
                              className={cn(
                                'min-h-[40px] min-w-[68px] rounded-[var(--radius-control)] border px-3 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-65',
                                picked === choice.val
                                  ? 'border-primary bg-primary text-primary-foreground'
                                  : 'border-border-strong bg-surface text-ink-muted hover:text-ink',
                              )}
                            >
                              {choice.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : null}

              {/* Short Calculation */}
              {question.type === 'short_calc' ? (
                <div className="max-w-sm space-y-2">
                  <label
                    htmlFor={`short-calc-${question.id}`}
                    className="text-sm font-medium text-ink"
                  >
                    Nhập kết quả số
                    {question.content_json.unit ? ` (${question.content_json.unit})` : ''}
                  </label>
                  <Input
                    id={`short-calc-${question.id}`}
                    type="text"
                    inputMode="decimal"
                    disabled={inputsLocked}
                    placeholder="Ví dụ: 2.479"
                    className="font-mono tabular-nums"
                    value={
                      typeof answers[question.id] === 'string'
                        ? (answers[question.id] as string)
                        : ''
                    }
                    onChange={(e) =>
                      updateAnswers((prev) => ({ ...prev, [question.id]: e.target.value }))
                    }
                  />
                </div>
              ) : null}
            </CardContent>
          </Card>

          {/* Bottom Navigation Controls */}
          <div className="flex max-w-[760px] items-center justify-between gap-2">
            <Button
              variant="outline"
              onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
              disabled={currentIdx === 0}
            >
              <ArrowLeft className="h-4 w-4" strokeWidth={1.6} />
              <span>Câu trước</span>
            </Button>

            <Button
              variant="secondary"
              className="lg:hidden"
              onClick={() => setMobileSheetOpen(true)}
            >
              <Grid className="h-4 w-4" strokeWidth={1.6} />
              <span className="font-mono tabular-nums">
                {completedCount}/{attempt.questions.length}
              </span>
            </Button>

            {currentIdx < attempt.questions.length - 1 ? (
              <Button onClick={() => setCurrentIdx((i) => i + 1)}>
                <span>Câu tiếp</span>
                <ArrowRight className="h-4 w-4" strokeWidth={1.6} />
              </Button>
            ) : (
              <Button
                onClick={() => setConfirmSubmitOpen(true)}
                disabled={submitMutation.isPending}
              >
                <Send className="h-4 w-4" strokeWidth={1.6} />
                <span>Nộp bài</span>
              </Button>
            )}
          </div>
        </div>

        {/* Desktop Answer Sheet Sidebar */}
        <aside className="hidden lg:col-span-4 lg:block">
          <Card className="sticky top-24">
            <CardContent className="p-5">
              <h2 className="mb-4 text-sm font-semibold text-ink">Phiếu trả lời</h2>
              {answerSheetGrid}
            </CardContent>
          </Card>
        </aside>
      </main>

      {/* Mobile Bottom Sheet for Answer Sheet */}
      {mobileSheetOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-end lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Phiếu trả lời"
        >
          <div
            className="fixed inset-0 bg-plum-ink/35 backdrop-blur-xs"
            onClick={() => setMobileSheetOpen(false)}
            aria-hidden="true"
          />
          <div className="relative z-10 max-h-[75dvh] w-full overflow-y-auto rounded-t-[2rem] border-t border-border bg-surface p-5">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-display text-base font-bold text-ink">Phiếu trả lời</h2>
              <button
                type="button"
                onClick={() => setMobileSheetOpen(false)}
                className="inline-flex h-11 w-11 items-center justify-center rounded-full text-ink-muted hover:bg-surface-pastel hover:text-ink"
                aria-label="Đóng phiếu trả lời"
              >
                <X className="h-5 w-5" strokeWidth={1.6} />
              </button>
            </div>
            {answerSheetGrid}
          </div>
        </div>
      ) : null}

      {/* Confirm Submit Dialog */}
      {confirmSubmitOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center px-4"
          role="dialog"
          aria-modal="true"
          aria-label="Xác nhận nộp bài"
        >
          <div
            className="fixed inset-0 bg-plum-ink/35 backdrop-blur-xs"
            onClick={() => setConfirmSubmitOpen(false)}
            aria-hidden="true"
          />
          <Card bento className="relative z-10 w-full max-w-md shadow-[var(--shadow-card)]">
            <CardContent className="space-y-4 p-6">
              <h2 className="text-lg font-semibold text-ink">Xác nhận nộp bài thi?</h2>
              <p className="text-sm leading-relaxed text-ink-muted">
                Bạn đã hoàn thành{' '}
                <strong className="font-mono text-ink tabular-nums">
                  {completedCount}/{attempt.questions.length}
                </strong>{' '}
                câu hỏi
                {partialCount > 0 ? ` (còn ${partialCount} câu Đúng/Sai đang làm dở)` : ''}. Sau khi
                nộp, hệ thống sẽ chấm điểm trên máy chủ và mở đáp án cùng lời giải chi tiết.
              </p>
              <div className="flex items-center justify-end gap-2 pt-2">
                <Button
                  variant="outline"
                  onClick={() => setConfirmSubmitOpen(false)}
                  disabled={submitMutation.isPending}
                >
                  Tiếp tục làm
                </Button>
                <Button
                  onClick={() => submitMutation.mutate(undefined)}
                  disabled={submitMutation.isPending}
                >
                  {submitMutation.isPending ? (
                    <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.6} />
                  ) : (
                    <Send className="h-4 w-4" strokeWidth={1.6} />
                  )}
                  <span>Nộp bài ngay</span>
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      ) : null}
    </div>
  );
}

export function ExamRoomPage() {
  return <StudentAuthGuard>{() => <ExamRoomContent />}</StudentAuthGuard>;
}
