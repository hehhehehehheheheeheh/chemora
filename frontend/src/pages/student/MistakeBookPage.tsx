import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  BookMarked,
  BookOpen,
  CheckCircle2,
  Eye,
  EyeOff,
  ExternalLink,
  Filter,
  Loader2,
  Lock,
  Play,
  RefreshCw,
  RotateCcw,
  Search,
  Sparkles,
  Target,
  TrendingUp,
  X,
  XCircle,
} from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { ApiError } from '@/api/httpClient';
import {
  fetchMistakeSolution,
  fetchStudentMistakes,
  retryStudentMistake,
  studentMistakesQueryKeys,
  updateMistakeResolved,
  type MistakeDifficulty,
  type MistakeSolutionResponse,
  type MistakeStatusFilter,
  type RetryMistakeResponse,
  type RetryMistakeValue,
  type StudentMistakeItem,
  type StudentMistakesFilters,
} from '@/api/mistakes.api';
import { ChemMarkdown, renderInlineChemistry } from '@/components/chemistry/ChemMarkdown';
import { LabCallout } from '@/components/chemistry/LabCallout';
import { LabProgress } from '@/components/chemistry/LabProgress';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';

const DIFFICULTY_LABELS: Record<MistakeDifficulty, string> = {
  easy: 'Biết',
  medium: 'Hiểu',
  hard: 'Vận dụng',
  expert: 'Vận dụng cao',
};

const GRADE_BADGE_VARIANT: Record<number, 'grade10' | 'grade11' | 'grade12'> = {
  10: 'grade10',
  11: 'grade11',
  12: 'grade12',
};

const SELECT_CLASS =
  'flex h-11 w-full rounded-[var(--radius-control)] border border-border-strong/85 bg-surface px-3.5 py-2 text-sm text-ink transition-[border-color,box-shadow,background-color] duration-150 focus-visible:border-primary focus-visible:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/20 sm:h-10';

function getAnswerKeySummary(
  item: StudentMistakeItem,
  answerKey: Record<string, unknown>,
): string {
  if (item.type === 'mcq') {
    const correct = typeof answerKey.correct_option === 'string' ? answerKey.correct_option.trim().toUpperCase() : '—';
    return `Phương án ${correct}`;
  }
  if (item.type === 'true_false_4') {
    const answers =
      answerKey.answers && typeof answerKey.answers === 'object' && !Array.isArray(answerKey.answers)
        ? (answerKey.answers as Record<string, boolean>)
        : {};
    const parts = Object.entries(answers).map(([k, v]) => `${k}) ${v ? 'Đúng' : 'Sai'}`);
    return parts.length > 0 ? parts.join(' · ') : '—';
  }
  if (item.type === 'short_calc') {
    const expected = answerKey.expected_value !== undefined ? String(answerKey.expected_value) : '—';
    const unit = item.content_json.unit ? ` ${item.content_json.unit}` : '';
    const tol = answerKey.tolerance ? ` (±${String(answerKey.tolerance)})` : '';
    return `${expected}${unit}${tol}`;
  }
  return 'Xem lời giải chi tiết';
}

function LastWrongAnswerDisplay({ item }: { item: StudentMistakeItem }) {
  if (item.was_skipped) {
    return <span className="text-ink-muted italic">Bỏ trống (chưa trả lời)</span>;
  }

  if (item.type === 'mcq') {
    const picked = typeof item.latest_submitted_value === 'string'
      ? item.latest_submitted_value.trim().toUpperCase()
      : String(item.latest_submitted_value ?? '');
    const matchedOpt = item.content_json.options?.find(
      (opt) => opt.id.trim().toUpperCase() === picked,
    );
    return (
      <span className="inline-flex flex-wrap items-center gap-1.5 text-ink">
        <Badge variant="danger">{picked || '—'}</Badge>
        {matchedOpt ? (
          <span className="text-xs text-ink-body">{renderInlineChemistry(matchedOpt.text_md)}</span>
        ) : null}
      </span>
    );
  }

  if (item.type === 'true_false_4') {
    const submittedMap =
      item.latest_submitted_value &&
      typeof item.latest_submitted_value === 'object' &&
      !Array.isArray(item.latest_submitted_value)
        ? (item.latest_submitted_value as Record<string, unknown>)
        : {};
    const statementIds = item.content_json.statements?.map((s) => s.id) ?? Object.keys(submittedMap);
    return (
      <div className="flex flex-wrap gap-1.5">
        {statementIds.map((id) => {
          const val = submittedMap[id];
          const label = typeof val === 'boolean' ? (val ? 'Đúng' : 'Sai') : 'Trống';
          return (
            <Badge key={id} variant={typeof val === 'boolean' ? 'outline' : 'warning'}>
              {id}) {label}
            </Badge>
          );
        })}
      </div>
    );
  }

  if (item.type === 'short_calc') {
    return (
      <span className="font-mono font-semibold text-danger tabular-nums">
        {String(item.latest_submitted_value ?? '')}
        {item.content_json.unit ? ` ${item.content_json.unit}` : ''}
      </span>
    );
  }

  return <span className="text-ink-muted">{String(item.latest_submitted_value ?? '—')}</span>;
}

interface RetryAnswerInputProps {
  item: StudentMistakeItem;
  value: RetryMistakeValue;
  onChange: (next: RetryMistakeValue) => void;
  disabled?: boolean;
  idPrefix: string;
}

function RetryAnswerInput({ item, value, onChange, disabled, idPrefix }: RetryAnswerInputProps) {
  if (item.type === 'mcq' && item.content_json.options) {
    const selectedId = typeof value === 'string' ? value : '';
    return (
      <div className="space-y-2" role="radiogroup" aria-label="Chọn đáp án làm lại">
        {item.content_json.options.map((opt) => {
          const isSelected = selectedId === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              role="radio"
              aria-checked={isSelected}
              disabled={disabled}
              onClick={() => onChange(opt.id)}
              className={cn(
                'flex min-h-[46px] w-full items-start gap-3 rounded-[var(--radius-control)] border px-3.5 py-2.5 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-65',
                isSelected
                  ? 'border-primary bg-surface-pastel/85 text-ink'
                  : 'border-border bg-surface text-ink hover:border-border-strong hover:bg-bg',
              )}
            >
              <span
                className={cn(
                  'mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border font-mono text-xs font-semibold',
                  isSelected
                    ? 'border-primary bg-primary text-primary-foreground'
                    : 'border-border-strong text-ink-muted',
                )}
              >
                {opt.id}
              </span>
              <span className="text-sm leading-relaxed">{renderInlineChemistry(opt.text_md)}</span>
            </button>
          );
        })}
      </div>
    );
  }

  if (item.type === 'true_false_4' && item.content_json.statements) {
    const currentMap =
      value && typeof value === 'object' && !Array.isArray(value)
        ? (value as Record<string, boolean>)
        : {};

    return (
      <div className="space-y-2.5">
        {item.content_json.statements.map((stmt) => {
          const picked = currentMap[stmt.id];
          return (
            <div
              key={stmt.id}
              className="flex flex-col gap-2.5 rounded-[var(--radius-control)] border border-border bg-bg p-3.5 sm:flex-row sm:items-center sm:justify-between"
            >
              <p className="text-sm leading-relaxed text-ink">
                <span className="mr-2 font-mono font-semibold text-primary">{stmt.id})</span>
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
                    disabled={disabled}
                    aria-pressed={picked === choice.val}
                    onClick={() =>
                      onChange({
                        ...currentMap,
                        [stmt.id]: choice.val,
                      })
                    }
                    className={cn(
                      'min-h-[38px] min-w-[66px] rounded-[var(--radius-control)] border px-3 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-65',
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
    );
  }

  if (item.type === 'short_calc') {
    const inputId = `${idPrefix}-short-calc-${item.question_id}`;
    return (
      <div className="max-w-sm space-y-2">
        <Label htmlFor={inputId}>
          Nhập đáp án số{item.content_json.unit ? ` (${item.content_json.unit})` : ''}
        </Label>
        <Input
          id={inputId}
          type="text"
          inputMode="decimal"
          disabled={disabled}
          placeholder="Ví dụ: 2,5 hoặc 2.5"
          className="font-mono tabular-nums"
          value={typeof value === 'string' ? value : ''}
          onChange={(e) => onChange(e.target.value)}
        />
        <p className="text-xs text-ink-muted">
          Hỗ trợ cả dấu phẩy (2,5) và dấu chấm (2.5) cho số thập phân.
        </p>
      </div>
    );
  }

  return (
    <p className="text-sm text-ink-muted">
      Dạng câu hỏi này chưa hỗ trợ tự chấm trực tiếp. Bạn có thể xem lời giải để đối chiếu.
    </p>
  );
}

function hasRetryInputValue(item: StudentMistakeItem, value: RetryMistakeValue): boolean {
  if (item.type === 'mcq') return typeof value === 'string' && value.trim().length > 0;
  if (item.type === 'short_calc') return typeof value === 'string' && value.trim().length > 0;
  if (item.type === 'true_false_4') {
    return (
      value !== null &&
      typeof value === 'object' &&
      !Array.isArray(value) &&
      Object.values(value).some((v) => typeof v === 'boolean')
    );
  }
  return false;
}

function SolutionPanel({
  item,
  solution,
}: {
  item: StudentMistakeItem;
  solution: { answer_key_json: Record<string, unknown>; explanation_md: string | null };
}) {
  return (
    <div className="space-y-3 rounded-[var(--radius-control)] border border-border-strong/65 bg-surface-pastel/45 p-4">
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <Badge variant="success">Đáp án chuẩn</Badge>
        <span className="font-mono font-semibold text-ink">
          {getAnswerKeySummary(item, solution.answer_key_json)}
        </span>
      </div>
      {solution.explanation_md ? (
        <LabCallout variant="lavender" title="Lời giải chi tiết">
          <ChemMarkdown content={solution.explanation_md} />
        </LabCallout>
      ) : (
        <p className="text-xs text-ink-muted">Câu hỏi này hiện chưa có lời giải chi tiết bằng văn bản.</p>
      )}
    </div>
  );
}

interface MistakeCardProps {
  item: StudentMistakeItem;
  solution?: MistakeSolutionResponse;
  solutionOpen: boolean;
  solutionLoading: boolean;
  solutionError?: string;
  onToggleSolution: () => void;
  onToggleResolved: () => void;
  isUpdatingResolved: boolean;
  onRetrySuccess: (questionId: string, result: RetryMistakeResponse) => void;
}

function MistakeCard({
  item,
  solution,
  solutionOpen,
  solutionLoading,
  solutionError,
  onToggleSolution,
  onToggleResolved,
  isUpdatingResolved,
  onRetrySuccess,
}: MistakeCardProps) {
  const [retryOpen, setRetryOpen] = useState(false);
  const [retryInput, setRetryInput] = useState<RetryMistakeValue>(
    item.type === 'true_false_4' ? {} : '',
  );
  const [retryResult, setRetryResult] = useState<RetryMistakeResponse | null>(null);
  const [retryError, setRetryError] = useState<string | null>(null);

  const retryMutation = useMutation({
    mutationFn: (val: RetryMistakeValue) => retryStudentMistake(item.question_id, val),
    onSuccess: (data) => {
      setRetryError(null);
      setRetryResult(data);
      onRetrySuccess(item.question_id, data);
    },
    onError: (err) => {
      setRetryError(
        err instanceof ApiError ? err.message : 'Không thể chấm câu trả lời. Vui lòng thử lại.',
      );
    },
  });

  const canRetryType =
    item.type === 'mcq' || item.type === 'true_false_4' || item.type === 'short_calc';

  return (
    <Card flat className={cn(item.is_resolved && 'border-success/35 bg-surface/85')}>
      <CardContent className="space-y-4 p-5 sm:p-6">
        {/* Metadata Header */}
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={GRADE_BADGE_VARIANT[item.grade_id] ?? 'lavender'}>
              Hóa {item.grade_id}
            </Badge>
            <Badge variant="lavender">{item.topic}</Badge>
            <Badge variant="outline">{DIFFICULTY_LABELS[item.difficulty]}</Badge>
            <Badge variant="danger">
              Sai {item.wrong_count} lần
            </Badge>
            {item.was_skipped ? <Badge variant="outline">Bỏ trống</Badge> : null}
            {item.is_partial ? <Badge variant="warning">Đúng một phần</Badge> : null}
            {item.is_resolved ? (
              <Badge variant="success">
                <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={1.8} />
                <span>Đã hiểu</span>
              </Badge>
            ) : (
              <Badge variant="pink">Cần ôn lại</Badge>
            )}
            {item.retry_count > 0 ? (
              <span className="font-mono text-xs text-ink-muted tabular-nums">
                Tự luyện: {item.correct_retry_count}/{item.retry_count} đúng
              </span>
            ) : null}
          </div>

          <Link
            to={`/app/results/${item.latest_attempt_id}`}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-primary hover:underline"
          >
            <span className="line-clamp-1 max-w-[240px]">{item.latest_exam_title}</span>
            <ExternalLink className="h-3.5 w-3.5 shrink-0" strokeWidth={1.6} />
          </Link>
        </div>

        {/* Question Prompt */}
        <div className="space-y-3">
          <ChemMarkdown content={item.content_json.prompt_md} className="text-sm sm:text-base" />

          {item.content_json.image_url ? (
            <div className="overflow-hidden rounded-[var(--radius-control)] border border-border bg-bg p-2">
              <img
                src={item.content_json.image_url}
                alt="Hình minh họa câu hỏi"
                className="mx-auto max-h-72 w-auto rounded-[6px] object-contain"
              />
            </div>
          ) : null}

          {/* Read-only preview of options/statements when retry widget is closed */}
          {!retryOpen && item.type === 'mcq' && item.content_json.options ? (
            <div className="grid gap-2 sm:grid-cols-2">
              {item.content_json.options.map((opt) => (
                <div
                  key={opt.id}
                  className="flex items-start gap-2 rounded-[var(--radius-control)] border border-border bg-bg/75 px-3 py-2 text-xs text-ink-body"
                >
                  <span className="font-mono font-semibold text-primary">{opt.id}.</span>
                  <span className="leading-relaxed">{renderInlineChemistry(opt.text_md)}</span>
                </div>
              ))}
            </div>
          ) : null}

          {!retryOpen && item.type === 'true_false_4' && item.content_json.statements ? (
            <div className="space-y-1.5">
              {item.content_json.statements.map((stmt) => (
                <div
                  key={stmt.id}
                  className="rounded-[var(--radius-control)] border border-border bg-bg/75 px-3 py-2 text-xs text-ink-body"
                >
                  <span className="mr-1.5 font-mono font-semibold text-primary">{stmt.id})</span>
                  {renderInlineChemistry(stmt.text_md)}
                </div>
              ))}
            </div>
          ) : null}
        </div>

        {/* Last Wrong Attempt Summary */}
        <div className="flex flex-col gap-2 rounded-[var(--radius-control)] border border-border bg-bg/85 px-3.5 py-2.5 text-xs sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-medium text-ink-muted">Lần sai gần nhất:</span>
            <LastWrongAnswerDisplay item={item} />
          </div>
          <span className="font-mono text-[11px] text-ink-muted tabular-nums">
            {new Date(item.latest_wrong_at).toLocaleString('vi-VN')}
          </span>
        </div>

        {/* Anti-oracle lock notice when question is part of an active attempt */}
        {item.in_active_attempt ? (
          <LabCallout
            variant="warning"
            title="Đang bị khóa tạm thời do bài thi chưa nộp"
            role="status"
          >
            <span className="inline-flex items-center gap-1.5">
              <Lock className="h-3.5 w-3.5 shrink-0" strokeWidth={1.7} />
              <span>
                Câu hỏi này nằm trong một bài thi bạn đang làm dở. Hãy nộp bài trước khi xem lời
                giải hoặc tự luyện lại câu này.
              </span>
            </span>
          </LabCallout>
        ) : null}

        {/* Action Controls */}
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <Button
            type="button"
            size="sm"
            variant={item.is_resolved ? 'outline' : 'secondary'}
            disabled={isUpdatingResolved}
            onClick={onToggleResolved}
          >
            {isUpdatingResolved ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" strokeWidth={1.8} />
            ) : item.is_resolved ? (
              <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.8} />
            ) : (
              <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={1.8} />
            )}
            <span>{item.is_resolved ? 'Đưa về cần ôn' : 'Đánh dấu đã hiểu'}</span>
          </Button>

          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={item.in_active_attempt || solutionLoading}
            onClick={onToggleSolution}
          >
            {solutionLoading ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" strokeWidth={1.8} />
            ) : solutionOpen ? (
              <EyeOff className="h-3.5 w-3.5" strokeWidth={1.8} />
            ) : (
              <Eye className="h-3.5 w-3.5" strokeWidth={1.8} />
            )}
            <span>{solutionOpen ? 'Ẩn lời giải' : 'Xem lời giải'}</span>
          </Button>

          {canRetryType ? (
            <Button
              type="button"
              size="sm"
              variant={retryOpen ? 'ghost' : 'default'}
              disabled={item.in_active_attempt}
              onClick={() => {
                setRetryOpen((open) => !open);
                setRetryError(null);
              }}
            >
              <Sparkles className="h-3.5 w-3.5" strokeWidth={1.8} />
              <span>{retryOpen ? 'Đóng khung làm lại' : 'Làm lại câu này'}</span>
            </Button>
          ) : null}
        </div>

        {/* Solution Error / Content */}
        {solutionError ? (
          <LabCallout variant="warning" title="Không thể mở lời giải" role="alert">
            {solutionError}
          </LabCallout>
        ) : null}

        {solutionOpen && solution ? <SolutionPanel item={item} solution={solution} /> : null}

        {/* Inline Retry Interactive Section */}
        {retryOpen && !item.in_active_attempt ? (
          <div className="space-y-4 rounded-[var(--radius-card)] border border-primary/25 bg-surface-pastel/35 p-4">
            <div className="flex items-center justify-between gap-2">
              <p className="font-display text-sm font-semibold text-ink">
                Tự luyện lại câu hỏi này
              </p>
              <span className="text-xs text-ink-muted">Không ảnh hưởng điểm bài thi cũ</span>
            </div>

            <RetryAnswerInput
              item={item}
              value={retryInput}
              onChange={setRetryInput}
              disabled={retryMutation.isPending}
              idPrefix="inline"
            />

            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                size="sm"
                disabled={retryMutation.isPending || !hasRetryInputValue(item, retryInput)}
                onClick={() => retryMutation.mutate(retryInput)}
              >
                {retryMutation.isPending ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" strokeWidth={1.8} />
                ) : (
                  <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={1.8} />
                )}
                <span>Kiểm tra đáp án</span>
              </Button>
              {retryResult ? (
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    setRetryInput(item.type === 'true_false_4' ? {} : '');
                    setRetryResult(null);
                    setRetryError(null);
                  }}
                >
                  <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.8} />
                  <span>Thử lại lần nữa</span>
                </Button>
              ) : null}
            </div>

            {retryError ? (
              <LabCallout variant="warning" title="Lỗi chấm đáp án" role="alert">
                {retryError}
              </LabCallout>
            ) : null}

            {retryResult ? (
              <div className="space-y-3" aria-live="polite" role="status">
                <div
                  className={cn(
                    'flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-control)] border px-4 py-3 text-sm',
                    retryResult.is_correct
                      ? 'border-success/40 bg-success-bg/75 text-success'
                      : 'border-danger/40 bg-danger-bg/75 text-danger',
                  )}
                >
                  <div className="flex items-center gap-2 font-semibold">
                    {retryResult.is_correct ? (
                      <CheckCircle2 className="h-4 w-4 shrink-0" strokeWidth={1.8} />
                    ) : (
                      <XCircle className="h-4 w-4 shrink-0" strokeWidth={1.8} />
                    )}
                    <span>
                      {retryResult.is_correct
                        ? 'Chính xác! Bạn đã làm đúng câu này.'
                        : 'Chưa đúng. Xem lại đáp án chuẩn và lời giải bên dưới nhé.'}
                    </span>
                  </div>

                  {retryResult.is_correct && !item.is_resolved ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      disabled={isUpdatingResolved}
                      onClick={onToggleResolved}
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={1.8} />
                      <span>Đánh dấu đã hiểu</span>
                    </Button>
                  ) : null}
                </div>

                <SolutionPanel
                  item={item}
                  solution={{
                    answer_key_json: retryResult.answer_key_json,
                    explanation_md: retryResult.explanation_md,
                  }}
                />
              </div>
            ) : null}
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}

export function MistakeBookPage() {
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();

  // Initialize filters from validated URL query params (e.g. deep links from Insights)
  const initialGradeParam = searchParams.get('grade');
  const initialGrade: '' | '10' | '11' | '12' =
    initialGradeParam === '10' || initialGradeParam === '11' || initialGradeParam === '12'
      ? initialGradeParam
      : '';
  const initialTopicParam = (searchParams.get('topic') ?? '').trim().slice(0, 120);

  // Filter states
  const [grade, setGrade] = useState<'' | '10' | '11' | '12'>(initialGrade);
  const [topic, setTopic] = useState<string>(initialTopicParam);
  const [difficulty, setDifficulty] = useState<'' | MistakeDifficulty>('');
  const [status, setStatus] = useState<MistakeStatusFilter>('all');
  const [search, setSearch] = useState<string>('');
  const [showAllTopics, setShowAllTopics] = useState(false);

  // On-demand solution state
  const [solutionsByQuestion, setSolutionsByQuestion] = useState<
    Record<string, MistakeSolutionResponse>
  >({});
  const [openSolutions, setOpenSolutions] = useState<Record<string, boolean>>({});
  const [loadingSolutions, setLoadingSolutions] = useState<Record<string, boolean>>({});
  const [solutionErrors, setSolutionErrors] = useState<Record<string, string>>({});

  // Sequential practice session mode
  const [practiceQueue, setPracticeQueue] = useState<StudentMistakeItem[] | null>(null);
  const [practiceIndex, setPracticeIndex] = useState(0);
  const [practiceInput, setPracticeInput] = useState<RetryMistakeValue>('');
  const [practiceFeedback, setPracticeFeedback] = useState<RetryMistakeResponse | null>(null);
  const [practiceError, setPracticeError] = useState<string | null>(null);
  const [practiceStats, setPracticeStats] = useState({
    answered: 0,
    correct: 0,
    resolved: 0,
  });
  const [practiceResolvedIds, setPracticeResolvedIds] = useState<Set<string>>(() => new Set());
  const [practiceCompleted, setPracticeCompleted] = useState(false);

  const queryFilters: StudentMistakesFilters = useMemo(
    () => ({
      grade: grade ? (Number(grade) as 10 | 11 | 12) : undefined,
      topic: topic || undefined,
      difficulty: difficulty || undefined,
      status,
      search: search.trim() || undefined,
    }),
    [grade, topic, difficulty, status, search],
  );

  const mistakesQuery = useQuery({
    queryKey: studentMistakesQueryKeys.list(queryFilters),
    queryFn: () => fetchStudentMistakes(queryFilters),
    staleTime: 0,
    refetchOnMount: 'always',
  });

  const resolveMutation = useMutation({
    mutationFn: ({ questionId, isResolved }: { questionId: string; isResolved: boolean }) =>
      updateMistakeResolved(questionId, isResolved),
    onSuccess: (updated) => {
      void queryClient.invalidateQueries({ queryKey: studentMistakesQueryKeys.all });
      void queryClient.invalidateQueries({ queryKey: ['student', 'achievements'] });
      if (practiceQueue && updated.is_resolved) {
        setPracticeResolvedIds((prev) => {
          if (prev.has(updated.question_id)) return prev;
          const next = new Set(prev);
          next.add(updated.question_id);
          setPracticeStats((s) => ({ ...s, resolved: s.resolved + 1 }));
          return next;
        });
      }
    },
  });

  const practiceRetryMutation = useMutation({
    mutationFn: ({ questionId, value }: { questionId: string; value: RetryMistakeValue }) =>
      retryStudentMistake(questionId, value),
    onSuccess: (data) => {
      setPracticeError(null);
      setPracticeFeedback(data);
      setPracticeStats((prev) => ({
        ...prev,
        answered: prev.answered + 1,
        correct: prev.correct + (data.is_correct ? 1 : 0),
      }));
      void queryClient.invalidateQueries({ queryKey: studentMistakesQueryKeys.all });
    },
    onError: (err) => {
      setPracticeError(
        err instanceof ApiError ? err.message : 'Không thể chấm đáp án. Vui lòng thử lại.',
      );
    },
  });

  const handleToggleSolution = async (questionId: string) => {
    if (openSolutions[questionId]) {
      setOpenSolutions((prev) => ({ ...prev, [questionId]: false }));
      return;
    }

    if (solutionsByQuestion[questionId]) {
      setOpenSolutions((prev) => ({ ...prev, [questionId]: true }));
      return;
    }

    setLoadingSolutions((prev) => ({ ...prev, [questionId]: true }));
    setSolutionErrors((prev) => {
      const next = { ...prev };
      delete next[questionId];
      return next;
    });

    try {
      const data = await fetchMistakeSolution(questionId);
      setSolutionsByQuestion((prev) => ({ ...prev, [questionId]: data }));
      setOpenSolutions((prev) => ({ ...prev, [questionId]: true }));
    } catch (err) {
      setSolutionErrors((prev) => ({
        ...prev,
        [questionId]:
          err instanceof ApiError ? err.message : 'Không thể tải lời giải. Vui lòng thử lại.',
      }));
    } finally {
      setLoadingSolutions((prev) => ({ ...prev, [questionId]: false }));
    }
  };

  const handleInlineRetrySuccess = (questionId: string, result: RetryMistakeResponse) => {
    setSolutionsByQuestion((prev) => ({
      ...prev,
      [questionId]: {
        question_id: questionId,
        answer_key_json: result.answer_key_json,
        explanation_md: result.explanation_md,
      },
    }));
    void queryClient.invalidateQueries({ queryKey: studentMistakesQueryKeys.all });
  };

  const data = mistakesQuery.data;
  const items = data?.items ?? [];
  const summary = data?.summary;
  const filtersMeta = data?.filters_meta;

  const eligibleForPractice = useMemo(
    () =>
      items.filter(
        (item) =>
          !item.is_resolved &&
          !item.in_active_attempt &&
          (item.type === 'mcq' || item.type === 'true_false_4' || item.type === 'short_calc'),
      ),
    [items],
  );

  const hasActiveFilters = Boolean(
    grade || topic || difficulty || status !== 'all' || search.trim(),
  );

  const resetFilters = () => {
    setGrade('');
    setTopic('');
    setDifficulty('');
    setStatus('all');
    setSearch('');
    if (searchParams.toString().length > 0) {
      setSearchParams({}, { replace: true });
    }
  };

  const startPracticeSession = () => {
    if (eligibleForPractice.length === 0) return;
    const first = eligibleForPractice[0]!;
    setPracticeQueue(eligibleForPractice);
    setPracticeIndex(0);
    setPracticeInput(first.type === 'true_false_4' ? {} : '');
    setPracticeFeedback(null);
    setPracticeError(null);
    setPracticeStats({ answered: 0, correct: 0, resolved: 0 });
    setPracticeResolvedIds(new Set());
    setPracticeCompleted(false);
  };

  const exitPracticeSession = () => {
    setPracticeQueue(null);
    setPracticeIndex(0);
    setPracticeFeedback(null);
    setPracticeError(null);
    setPracticeCompleted(false);
  };

  const advancePracticeQuestion = () => {
    if (!practiceQueue) return;
    const nextIdx = practiceIndex + 1;
    if (nextIdx >= practiceQueue.length) {
      setPracticeCompleted(true);
      return;
    }
    const nextItem = practiceQueue[nextIdx]!;
    setPracticeIndex(nextIdx);
    setPracticeInput(nextItem.type === 'true_false_4' ? {} : '');
    setPracticeFeedback(null);
    setPracticeError(null);
  };

  // Sequential Practice Mode View
  if (practiceQueue) {
    const currentItem = practiceQueue[practiceIndex];

    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Button type="button" variant="ghost" size="sm" onClick={exitPracticeSession}>
            <ArrowLeft className="h-4 w-4" strokeWidth={1.6} />
            <span>Quay lại Sổ tay câu sai</span>
          </Button>
          <Badge variant="pink">Ôn tập chuỗi câu sai</Badge>
        </div>

        {practiceCompleted || !currentItem ? (
          <Card glass>
            <CardContent className="space-y-6 p-6 sm:p-8">
              <div className="flex flex-col items-center text-center">
                <span className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl border border-border-strong/70 bg-surface-pastel text-primary">
                  <Sparkles className="h-7 w-7" strokeWidth={1.6} />
                </span>
                <h1 className="font-display text-2xl font-bold tracking-tight text-ink">
                  Hoàn thành phiên ôn tập chuỗi câu sai
                </h1>
                <p className="mt-1.5 max-w-lg text-sm text-ink-muted">
                  Bạn đã ôn luyện hết danh sách câu sai chưa khắc phục trong bộ lọc hiện tại. Điểm
                  các bài thi cũ vẫn được giữ nguyên.
                </p>
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <div className="rounded-[var(--radius-control)] border border-border bg-surface p-4 text-center">
                  <p className="text-xs font-medium text-ink-muted">Đã tự luyện</p>
                  <p className="mt-1 font-mono text-2xl font-bold text-ink tabular-nums">
                    {practiceStats.answered} / {practiceQueue.length}
                  </p>
                </div>
                <div className="rounded-[var(--radius-control)] border border-success/30 bg-success-bg/50 p-4 text-center">
                  <p className="text-xs font-medium text-success">Làm đúng khi ôn lại</p>
                  <p className="mt-1 font-mono text-2xl font-bold text-success tabular-nums">
                    {practiceStats.correct}
                  </p>
                </div>
                <div className="rounded-[var(--radius-control)] border border-border bg-surface-pastel/60 p-4 text-center">
                  <p className="text-xs font-medium text-ink-muted">Đánh dấu đã hiểu</p>
                  <p className="mt-1 font-mono text-2xl font-bold text-primary tabular-nums">
                    {practiceStats.resolved}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap justify-center gap-3">
                <Button type="button" onClick={exitPracticeSession}>
                  <BookMarked className="h-4 w-4" strokeWidth={1.6} />
                  <span>Về danh sách sổ câu sai</span>
                </Button>
                <Button type="button" variant="outline" asChild>
                  <Link to="/app/exams">Vào phòng thi luyện đề</Link>
                </Button>
              </div>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-5">
            <Card flat>
              <CardContent className="p-5">
                <LabProgress
                  completed={practiceIndex + (practiceFeedback ? 1 : 0)}
                  total={practiceQueue.length}
                  label={`Tiến độ phiên ôn tập — Câu ${practiceIndex + 1} / ${practiceQueue.length}`}
                />
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="border-b border-border pb-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-semibold text-ink-muted tabular-nums">
                      Câu {String(practiceIndex + 1).padStart(2, '0')}
                    </span>
                    <Badge variant={GRADE_BADGE_VARIANT[currentItem.grade_id] ?? 'lavender'}>
                      Hóa {currentItem.grade_id}
                    </Badge>
                    <Badge variant="lavender">{currentItem.topic}</Badge>
                    <Badge variant="outline">{DIFFICULTY_LABELS[currentItem.difficulty]}</Badge>
                    <Badge variant="danger">Đã sai {currentItem.wrong_count} lần</Badge>
                  </div>
                  <Link
                    to={`/app/results/${currentItem.latest_attempt_id}`}
                    className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                  >
                    <span>Xem bài thi gốc</span>
                    <ExternalLink className="h-3.5 w-3.5" strokeWidth={1.6} />
                  </Link>
                </div>
              </CardHeader>

              <CardContent className="space-y-5 p-5 sm:p-6">
                <ChemMarkdown content={currentItem.content_json.prompt_md} />

                {currentItem.content_json.image_url ? (
                  <div className="overflow-hidden rounded-[var(--radius-control)] border border-border bg-bg p-2">
                    <img
                      src={currentItem.content_json.image_url}
                      alt={`Hình minh họa câu ${practiceIndex + 1}`}
                      className="mx-auto max-h-80 w-auto rounded-[6px] object-contain"
                    />
                  </div>
                ) : null}

                <RetryAnswerInput
                  item={currentItem}
                  value={practiceInput}
                  onChange={setPracticeInput}
                  disabled={practiceRetryMutation.isPending || Boolean(practiceFeedback)}
                  idPrefix="practice"
                />

                {practiceError ? (
                  <LabCallout variant="warning" title="Không thể kiểm tra đáp án" role="alert">
                    {practiceError}
                  </LabCallout>
                ) : null}

                {!practiceFeedback ? (
                  <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                    <Button
                      type="button"
                      disabled={
                        practiceRetryMutation.isPending ||
                        !hasRetryInputValue(currentItem, practiceInput)
                      }
                      onClick={() =>
                        practiceRetryMutation.mutate({
                          questionId: currentItem.question_id,
                          value: practiceInput,
                        })
                      }
                    >
                      {practiceRetryMutation.isPending ? (
                        <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.7} />
                      ) : (
                        <CheckCircle2 className="h-4 w-4" strokeWidth={1.7} />
                      )}
                      <span>Kiểm tra đáp án</span>
                    </Button>

                    <Button type="button" variant="ghost" onClick={advancePracticeQuestion}>
                      <span>Bỏ qua câu này</span>
                      <ArrowRight className="h-4 w-4" strokeWidth={1.6} />
                    </Button>
                  </div>
                ) : (
                  <div className="space-y-4 pt-2" aria-live="polite" role="status">
                    <div
                      className={cn(
                        'flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-control)] border px-4 py-3 text-sm',
                        practiceFeedback.is_correct
                          ? 'border-success/40 bg-success-bg/75 text-success'
                          : 'border-danger/40 bg-danger-bg/75 text-danger',
                      )}
                    >
                      <div className="flex items-center gap-2 font-semibold">
                        {practiceFeedback.is_correct ? (
                          <CheckCircle2 className="h-4 w-4 shrink-0" strokeWidth={1.8} />
                        ) : (
                          <XCircle className="h-4 w-4 shrink-0" strokeWidth={1.8} />
                        )}
                        <span>
                          {practiceFeedback.is_correct
                            ? 'Tuyệt vời! Bạn đã trả lời chính xác.'
                            : 'Chưa chính xác. Hãy đọc kỹ lời giải để tránh nhầm lần sau.'}
                        </span>
                      </div>

                      {!practiceResolvedIds.has(currentItem.question_id) ? (
                        <Button
                          type="button"
                          size="sm"
                          variant="secondary"
                          disabled={resolveMutation.isPending}
                          onClick={() =>
                            resolveMutation.mutate({
                              questionId: currentItem.question_id,
                              isResolved: true,
                            })
                          }
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={1.8} />
                          <span>Đánh dấu đã hiểu</span>
                        </Button>
                      ) : (
                        <Badge variant="success">
                          <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={1.8} />
                          <span>Đã đánh dấu hiểu</span>
                        </Badge>
                      )}
                    </div>

                    <SolutionPanel
                      item={currentItem}
                      solution={{
                        answer_key_json: practiceFeedback.answer_key_json,
                        explanation_md: practiceFeedback.explanation_md,
                      }}
                    />

                    <div className="flex justify-end">
                      <Button type="button" onClick={advancePracticeQuestion}>
                        <span>
                          {practiceIndex + 1 < practiceQueue.length
                            ? 'Câu tiếp theo'
                            : 'Xem tổng kết phiên ôn tập'}
                        </span>
                        <ArrowRight className="h-4 w-4" strokeWidth={1.6} />
                      </Button>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        )}
      </div>
    );
  }

  // Standard Mistake Book View
  const visibleTopics =
    summary && !showAllTopics ? summary.by_topic.slice(0, 6) : (summary?.by_topic ?? []);

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="mb-1.5 flex items-center gap-2">
            <Badge variant="pink">
              <BookMarked className="h-3.5 w-3.5" strokeWidth={1.7} />
              <span>Tự động tổng hợp sau khi nộp bài</span>
            </Badge>
          </div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-ink sm:text-[1.75rem]">
            Sổ tay câu sai
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            Hệ thống tự động gom các câu làm sai, đúng một phần hoặc bỏ trống từ lịch sử bài thi để
            bạn luyện lại mà không ảnh hưởng điểm cũ.
          </p>
        </div>

        <Button
          type="button"
          variant="pulse"
          disabled={eligibleForPractice.length === 0}
          onClick={startPracticeSession}
        >
          <Play className="h-4 w-4" strokeWidth={1.8} />
          <span>
            Ôn tập chuỗi câu sai
            {eligibleForPractice.length > 0 ? ` (${eligibleForPractice.length} câu)` : ''}
          </span>
        </Button>
      </div>

      {/* Loading / Error State */}
      {mistakesQuery.isPending ? (
        <div className="space-y-4" role="status" aria-busy="true" aria-label="Đang tải sổ tay câu sai">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[1, 2, 3, 4].map((n) => (
              <div
                key={n}
                className="h-28 animate-pulse rounded-[var(--radius-card)] bg-surface-pastel/60"
              />
            ))}
          </div>
          <div className="h-44 animate-pulse rounded-[var(--radius-card)] bg-surface-pastel/50" />
        </div>
      ) : mistakesQuery.isError ? (
        <div className="space-y-4">
          <LabCallout variant="warning" title="Không thể tải Sổ tay câu sai" role="alert">
            {mistakesQuery.error instanceof ApiError
              ? mistakesQuery.error.message
              : 'Đã xảy ra lỗi khi tải danh sách câu sai.'}
          </LabCallout>
          <Button type="button" variant="outline" onClick={() => void mistakesQuery.refetch()}>
            <RefreshCw className="h-4 w-4" strokeWidth={1.6} />
            <span>Thử lại</span>
          </Button>
        </div>
      ) : (
        <>
          {/* KPI Summary Cards */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card glass>
              <CardContent className="p-5">
                <div className="flex items-center justify-between text-xs font-medium text-ink-muted">
                  <span>Tổng câu đã lưu</span>
                  <BookOpen className="h-4 w-4 text-primary" strokeWidth={1.6} />
                </div>
                <p className="mt-2 font-mono text-2xl font-bold text-ink tabular-nums">
                  {summary?.total_saved ?? 0}
                </p>
                <p className="mt-1 text-xs text-ink-muted">Ghi nhận từ tất cả đề đã nộp</p>
              </CardContent>
            </Card>

            <Card glass>
              <CardContent className="p-5">
                <div className="flex items-center justify-between text-xs font-medium text-ink-muted">
                  <span>Đã khắc phục</span>
                  <CheckCircle2 className="h-4 w-4 text-success" strokeWidth={1.6} />
                </div>
                <p className="mt-2 font-mono text-2xl font-bold text-success tabular-nums">
                  {summary?.resolved_count ?? 0}
                </p>
                <p className="mt-1 text-xs text-ink-muted">Đã đánh dấu hiểu sau lần sai cuối</p>
              </CardContent>
            </Card>

            <Card glass>
              <CardContent className="p-5">
                <div className="flex items-center justify-between text-xs font-medium text-ink-muted">
                  <span>Cần ôn lại</span>
                  <Target className="h-4 w-4 text-danger" strokeWidth={1.6} />
                </div>
                <p className="mt-2 font-mono text-2xl font-bold text-danger tabular-nums">
                  {summary?.unresolved_count ?? 0}
                </p>
                <p className="mt-1 text-xs text-ink-muted">Ưu tiên tự luyện trong tuần này</p>
              </CardContent>
            </Card>

            <Card glass>
              <CardContent className="p-5">
                <div className="flex items-center justify-between text-xs font-medium text-ink-muted">
                  <span>Tỉ lệ cải thiện</span>
                  <TrendingUp className="h-4 w-4 text-primary" strokeWidth={1.6} />
                </div>
                <p className="mt-2 font-mono text-2xl font-bold text-primary tabular-nums">
                  {summary?.improvement_rate ?? 0}%
                </p>
                <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-surface-pastel/80">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-primary to-plum-ink transition-[width] duration-300"
                    style={{ width: `${summary?.improvement_rate ?? 0}%` }}
                  />
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Topic Breakdown Bars */}
          {summary && summary.by_topic.length > 0 ? (
            <Card flat>
              <CardHeader className="pb-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <CardTitle className="text-base">Điểm yếu theo chuyên đề</CardTitle>
                    <CardDescription>
                      Nhấn vào một chủ đề để lọc nhanh các câu sai thuộc phần kiến thức đó.
                    </CardDescription>
                  </div>
                  {summary.by_topic.length > 6 ? (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setShowAllTopics((v) => !v)}
                    >
                      <span>
                        {showAllTopics
                          ? 'Thu gọn'
                          : `Xem tất cả (${summary.by_topic.length})`}
                      </span>
                    </Button>
                  ) : null}
                </div>
              </CardHeader>
              <CardContent className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {visibleTopics.map((entry) => {
                  const resolvedInTopic = entry.total_count - entry.unresolved_count;
                  const masteryPct =
                    entry.total_count > 0
                      ? Math.round((resolvedInTopic / entry.total_count) * 100)
                      : 0;
                  const isSelected = topic === entry.topic && (!grade || Number(grade) === entry.grade_id);

                  return (
                    <button
                      key={`${entry.grade_id}-${entry.topic}`}
                      type="button"
                      onClick={() => {
                        if (isSelected) {
                          setTopic('');
                        } else {
                          setTopic(entry.topic);
                          setGrade(String(entry.grade_id) as '10' | '11' | '12');
                        }
                      }}
                      className={cn(
                        'flex flex-col gap-2 rounded-[var(--radius-control)] border p-3.5 text-left transition-colors',
                        isSelected
                          ? 'border-primary bg-surface-pastel/75'
                          : 'border-border bg-bg/80 hover:border-border-strong hover:bg-surface',
                      )}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <Badge variant={GRADE_BADGE_VARIANT[entry.grade_id] ?? 'lavender'}>
                          Hóa {entry.grade_id}
                        </Badge>
                        <span className="font-mono text-xs text-ink-muted tabular-nums">
                          Cần ôn: <strong className="text-danger">{entry.unresolved_count}</strong>/
                          {entry.total_count}
                        </span>
                      </div>
                      <p className="line-clamp-1 text-sm font-semibold text-ink">{entry.topic}</p>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-danger/15">
                        <div
                          className="h-full rounded-full bg-success transition-[width] duration-300"
                          style={{ width: `${masteryPct}%` }}
                        />
                      </div>
                    </button>
                  );
                })}
              </CardContent>
            </Card>
          ) : null}

          {/* Semantic <search> Filter Bar */}
          <Card glass>
            <CardContent className="p-4 sm:p-5">
              <search aria-label="Bộ lọc sổ tay câu sai">
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-12">
                  <div className="space-y-1.5 lg:col-span-4">
                    <Label htmlFor="mistake-search-input">Tìm theo nội dung hoặc tên đề</Label>
                    <div className="relative">
                      <Search
                        className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-ink-muted"
                        strokeWidth={1.6}
                      />
                      <Input
                        id="mistake-search-input"
                        type="search"
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        placeholder="Nhập công thức, từ khóa câu hỏi..."
                        className="pl-10 pr-9"
                      />
                      {search ? (
                        <button
                          type="button"
                          aria-label="Xóa từ khóa tìm kiếm"
                          onClick={() => setSearch('')}
                          className="absolute top-1/2 right-2.5 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full text-ink-muted hover:bg-surface-pastel hover:text-ink"
                        >
                          <X className="h-3.5 w-3.5" strokeWidth={1.8} />
                        </button>
                      ) : null}
                    </div>
                  </div>

                  <div className="space-y-1.5 lg:col-span-2">
                    <Label htmlFor="mistake-grade-select">Khối lớp</Label>
                    <select
                      id="mistake-grade-select"
                      value={grade}
                      onChange={(e) => setGrade(e.target.value as '' | '10' | '11' | '12')}
                      className={SELECT_CLASS}
                    >
                      <option value="">Tất cả khối</option>
                      <option value="10">Hóa 10</option>
                      <option value="11">Hóa 11</option>
                      <option value="12">Hóa 12</option>
                    </select>
                  </div>

                  <div className="space-y-1.5 lg:col-span-2">
                    <Label htmlFor="mistake-topic-select">Chủ đề</Label>
                    <select
                      id="mistake-topic-select"
                      value={topic}
                      onChange={(e) => setTopic(e.target.value)}
                      className={SELECT_CLASS}
                    >
                      <option value="">Tất cả chủ đề</option>
                      {(filtersMeta?.topics ?? []).map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1.5 lg:col-span-2">
                    <Label htmlFor="mistake-difficulty-select">Mức độ</Label>
                    <select
                      id="mistake-difficulty-select"
                      value={difficulty}
                      onChange={(e) => setDifficulty(e.target.value as '' | MistakeDifficulty)}
                      className={SELECT_CLASS}
                    >
                      <option value="">Tất cả mức độ</option>
                      <option value="easy">Biết</option>
                      <option value="medium">Hiểu</option>
                      <option value="hard">Vận dụng</option>
                      <option value="expert">Vận dụng cao</option>
                    </select>
                  </div>

                  <div className="space-y-1.5 lg:col-span-2">
                    <Label htmlFor="mistake-status-select">Trạng thái</Label>
                    <select
                      id="mistake-status-select"
                      value={status}
                      onChange={(e) => setStatus(e.target.value as MistakeStatusFilter)}
                      className={SELECT_CLASS}
                    >
                      <option value="all">Tất cả</option>
                      <option value="unresolved">Cần ôn</option>
                      <option value="resolved">Đã hiểu</option>
                    </select>
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted">
                  <span className="inline-flex items-center gap-1.5">
                    <Filter className="h-3.5 w-3.5 text-primary" strokeWidth={1.6} />
                    <span>
                      Đang hiển thị <strong className="font-mono text-ink">{items.length}</strong>{' '}
                      câu hỏi
                    </span>
                  </span>
                  {hasActiveFilters ? (
                    <Button type="button" variant="ghost" size="sm" onClick={resetFilters}>
                      <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.6} />
                      <span>Đặt lại bộ lọc</span>
                    </Button>
                  ) : null}
                </div>
              </search>
            </CardContent>
          </Card>

          {/* Mistakes List or Empty State */}
          {items.length === 0 ? (
            summary && summary.total_saved > 0 ? (
              <EmptyState
                icon={AlertCircle}
                title="Không có câu hỏi nào khớp với bộ lọc"
                description="Thử mở rộng khối lớp, chủ đề, mức độ hoặc chuyển trạng thái về Tất cả để xem các câu sai đã lưu."
                action={
                  <Button type="button" variant="outline" onClick={resetFilters}>
                    <RotateCcw className="h-4 w-4" strokeWidth={1.6} />
                    <span>Đặt lại bộ lọc</span>
                  </Button>
                }
              />
            ) : (
              <EmptyState
                icon={CheckCircle2}
                title="Sổ tay câu sai của bạn đang trống"
                description="Tuyệt vời! Bạn chưa có câu hỏi nào bị làm sai hoặc bỏ trống trong các bài thi đã nộp. Hãy vào phòng thi để luyện đề và hệ thống sẽ tự động ghi lại những câu cần ôn tập."
                action={
                  <Button asChild>
                    <Link to="/app/exams">Vào phòng thi luyện đề</Link>
                  </Button>
                }
              />
            )
          ) : (
            <section className="space-y-4" aria-label="Danh sách câu sai">
              {items.map((item) => (
                <MistakeCard
                  key={item.question_id}
                  item={item}
                  solution={solutionsByQuestion[item.question_id]}
                  solutionOpen={Boolean(openSolutions[item.question_id])}
                  solutionLoading={Boolean(loadingSolutions[item.question_id])}
                  solutionError={solutionErrors[item.question_id]}
                  onToggleSolution={() => void handleToggleSolution(item.question_id)}
                  onToggleResolved={() =>
                    resolveMutation.mutate({
                      questionId: item.question_id,
                      isResolved: !item.is_resolved,
                    })
                  }
                  isUpdatingResolved={
                    resolveMutation.isPending &&
                    resolveMutation.variables?.questionId === item.question_id
                  }
                  onRetrySuccess={handleInlineRetrySuccess}
                />
              ))}
            </section>
          )}
        </>
      )}
    </div>
  );
}

export default MistakeBookPage;
