import { type ChangeEvent, type FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  BarChart3,
  Check,
  CheckCircle2,
  Copy,
  Database,
  Download,
  Eye,
  FileJson,
  Loader2,
  Pencil,
  Plus,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { fetchAdminChapters } from '@/api/adminCms.api';
import type { AdminQuestionDifficulty, AdminQuestionType } from '@/api/adminExams.api';
import { ApiError } from '@/api/httpClient';
import {
  createQuestionBankItem,
  deleteQuestionBankItem,
  fetchQuestionBank,
  importQuestionBankItems,
  questionBankQueryKeys,
  updateQuestionBankItem,
  type QuestionBankItem,
  type UpsertQuestionBankItemPayload,
} from '@/api/questionBank.api';
import {
  bankItemToDraftQuestion,
  buildSampleQuestionBankJson,
  createBlankQuestion,
  DIFFICULTY_LABELS,
  draftToBankItemPayload,
  isValidHttpUrl,
  OPTION_LETTERS,
  QUESTION_TYPE_LABELS,
  validateAndParseImportedJson,
  type DraftQuestion,
} from '@/components/admin/questionDraftUtils';
import { ChemMarkdown, renderInlineChemistry } from '@/components/chemistry/ChemMarkdown';
import { LabCallout } from '@/components/chemistry/LabCallout';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';

function getGradeBadgeVariant(gradeId: number): 'grade10' | 'grade11' | 'grade12' {
  if (gradeId === 12) return 'grade12';
  if (gradeId === 11) return 'grade11';
  return 'grade10';
}

function getDifficultyBadgeVariant(
  difficulty: AdminQuestionDifficulty,
): 'success' | 'lavender' | 'warning' | 'pink' {
  if (difficulty === 'easy') return 'success';
  if (difficulty === 'medium') return 'lavender';
  if (difficulty === 'hard') return 'warning';
  return 'pink';
}

function QuestionLivePreview({ draft }: { draft: DraftQuestion }) {
  return (
    <div className="space-y-3 rounded-[var(--radius-control)] border border-border bg-bg p-4 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-muted">
          Xem trước hiển thị (ChemMarkdown)
        </p>
        <Badge variant={getDifficultyBadgeVariant(draft.difficulty)}>
          {DIFFICULTY_LABELS[draft.difficulty]}
        </Badge>
      </div>

      <div className="text-ink">
        {draft.prompt_md.trim() ? (
          <ChemMarkdown content={draft.prompt_md} />
        ) : (
          <p className="italic text-ink-muted">(Chưa nhập nội dung câu hỏi)</p>
        )}
      </div>

      {draft.image_url.trim() && isValidHttpUrl(draft.image_url) ? (
        <img
          src={draft.image_url.trim()}
          alt="Hình minh họa câu hỏi"
          className="max-h-52 rounded-[var(--radius-control)] border border-border object-contain"
        />
      ) : null}

      {draft.type === 'mcq' ? (
        <div className="space-y-1.5">
          {draft.options.map((opt) => {
            const isCorrect = draft.correct_option === opt.id;
            return (
              <div
                key={opt.id}
                className={cn(
                  'flex items-start gap-2 rounded-[var(--radius-control)] border px-3 py-2 text-sm',
                  isCorrect
                    ? 'border-success bg-success-bg/70 text-ink'
                    : 'border-border bg-surface text-ink-body',
                )}
              >
                <span className="font-mono text-xs font-bold text-primary">{opt.id}.</span>
                <div className="min-w-0 flex-1">
                  {opt.text_md.trim() ? (
                    renderInlineChemistry(opt.text_md)
                  ) : (
                    <span className="italic text-ink-muted">(Trống)</span>
                  )}
                </div>
                {isCorrect ? (
                  <Badge variant="success" className="shrink-0">
                    Đáp án đúng
                  </Badge>
                ) : null}
              </div>
            );
          })}
        </div>
      ) : null}

      {draft.type === 'true_false_4' ? (
        <div className="space-y-1.5">
          {draft.statements.map((stmt) => {
            const isTrue = draft.tf_answers[stmt.id];
            return (
              <div
                key={stmt.id}
                className="flex items-start justify-between gap-2 rounded-[var(--radius-control)] border border-border bg-surface px-3 py-2 text-sm"
              >
                <div className="flex min-w-0 flex-1 items-start gap-2">
                  <span className="font-mono text-xs font-semibold text-primary">{stmt.id})</span>
                  <div className="min-w-0 flex-1">
                    {stmt.text_md.trim() ? (
                      renderInlineChemistry(stmt.text_md)
                    ) : (
                      <span className="italic text-ink-muted">(Trống)</span>
                    )}
                  </div>
                </div>
                <Badge variant={isTrue ? 'success' : 'danger'} className="shrink-0">
                  {isTrue ? 'Đúng' : 'Sai'}
                </Badge>
              </div>
            );
          })}
        </div>
      ) : null}

      {draft.type === 'short_calc' ? (
        <div className="rounded-[var(--radius-control)] border border-success/30 bg-success-bg/50 px-3 py-2 font-mono text-xs text-ink">
          Đáp án chuẩn:{' '}
          <strong>{draft.expected_value.trim() || '—'}</strong>
          {draft.unit.trim() ? ` ${draft.unit.trim()}` : ''} (sai số ±
          {draft.tolerance.trim() || '0'})
        </div>
      ) : null}

      {draft.explanation_md.trim() ? (
        <div className="rounded-[var(--radius-control)] border border-border bg-surface-pastel/40 p-3">
          <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-ink-muted">
            Lời giải chi tiết
          </p>
          <ChemMarkdown content={draft.explanation_md} className="text-sm" />
        </div>
      ) : null}
    </div>
  );
}

export function QuestionBankPage() {
  const queryClient = useQueryClient();

  // Filter state
  const [gradeFilter, setGradeFilter] = useState<number | undefined>(undefined);
  const [chapterFilter, setChapterFilter] = useState<string>('');
  const [topicFilter, setTopicFilter] = useState<string>('');
  const [typeFilter, setTypeFilter] = useState<AdminQuestionType | undefined>(undefined);
  const [difficultyFilter, setDifficultyFilter] = useState<AdminQuestionDifficulty | undefined>(
    undefined,
  );
  const [searchInput, setSearchInput] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');

  // UI state
  const [expandedIds, setExpandedIds] = useState<Set<string>>(() => new Set());
  const [pageNotice, setPageNotice] = useState<string | null>(null);
  const [pageError, setPageError] = useState<string | null>(null);

  // Create / Edit dialog state
  const editorDialogRef = useRef<HTMLDialogElement | null>(null);
  const [isEditorOpen, setIsEditorOpen] = useState(false);
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [formGradeId, setFormGradeId] = useState<number>(10);
  const [formChapterId, setFormChapterId] = useState<string>('');
  const [formDraft, setFormDraft] = useState<DraftQuestion>(() => createBlankQuestion('mcq'));
  const [formError, setFormError] = useState<string | null>(null);

  // Delete confirmation dialog state
  const deleteDialogRef = useRef<HTMLDialogElement | null>(null);
  const [deletingItem, setDeletingItem] = useState<QuestionBankItem | null>(null);

  // Bulk JSON import dialog state
  const importDialogRef = useRef<HTMLDialogElement | null>(null);
  const importFileRef = useRef<HTMLInputElement | null>(null);
  const [isImportOpen, setIsImportOpen] = useState(false);
  const [importGradeId, setImportGradeId] = useState<number>(10);
  const [importChapterId, setImportChapterId] = useState<string>('');
  const [importDefaultTopic, setImportDefaultTopic] = useState<string>('');
  const [importJsonText, setImportJsonText] = useState<string>('');
  const [importErrors, setImportErrors] = useState<string[]>([]);
  const [importCopied, setImportCopied] = useState(false);

  // Sync native <dialog> showModal / close
  useEffect(() => {
    const dialog = editorDialogRef.current;
    if (!dialog) return;
    if (isEditorOpen && !dialog.open) {
      dialog.showModal();
    } else if (!isEditorOpen && dialog.open) {
      dialog.close();
    }
  }, [isEditorOpen]);

  useEffect(() => {
    const dialog = deleteDialogRef.current;
    if (!dialog) return;
    if (deletingItem && !dialog.open) {
      dialog.showModal();
    } else if (!deletingItem && dialog.open) {
      dialog.close();
    }
  }, [deletingItem]);

  useEffect(() => {
    const dialog = importDialogRef.current;
    if (!dialog) return;
    if (isImportOpen && !dialog.open) {
      dialog.showModal();
    } else if (!isImportOpen && dialog.open) {
      dialog.close();
    }
  }, [isImportOpen]);

  const queryFilters = useMemo(
    () => ({
      grade: gradeFilter,
      chapter_id: chapterFilter || undefined,
      topic: topicFilter || undefined,
      type: typeFilter,
      difficulty: difficultyFilter,
      search: appliedSearch || undefined,
    }),
    [gradeFilter, chapterFilter, topicFilter, typeFilter, difficultyFilter, appliedSearch],
  );

  const bankQuery = useQuery({
    queryKey: questionBankQueryKeys.list(queryFilters),
    queryFn: () => fetchQuestionBank(queryFilters),
  });

  const filterChaptersQuery = useQuery({
    queryKey: ['admin', 'chapters', gradeFilter ?? 'all'],
    queryFn: () => fetchAdminChapters(gradeFilter),
  });

  const formChaptersQuery = useQuery({
    queryKey: ['admin', 'chapters', formGradeId],
    queryFn: () => fetchAdminChapters(formGradeId),
    enabled: isEditorOpen,
  });

  const importChaptersQuery = useQuery({
    queryKey: ['admin', 'chapters', importGradeId],
    queryFn: () => fetchAdminChapters(importGradeId),
    enabled: isImportOpen,
  });

  const saveMutation = useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: string | null;
      payload: UpsertQuestionBankItemPayload;
    }) => (id ? updateQuestionBankItem(id, payload) : createQuestionBankItem(payload)),
    onSuccess: (_saved, vars) => {
      setIsEditorOpen(false);
      setFormError(null);
      setPageError(null);
      setPageNotice(
        vars.id
          ? 'Đã cập nhật câu hỏi trong ngân hàng. Các đề thi đã xuất bản vẫn giữ nguyên bản chụp gốc.'
          : 'Đã thêm câu hỏi mới vào ngân hàng.',
      );
      void queryClient.invalidateQueries({ queryKey: questionBankQueryKeys.all });
    },
    onError: (err) => {
      setFormError(
        err instanceof ApiError
          ? err.message
          : 'Không thể lưu câu hỏi. Vui lòng kiểm tra lại dữ liệu.',
      );
    },
  });

  const deleteMutation = useMutation({
    mutationFn: deleteQuestionBankItem,
    onSuccess: () => {
      setDeletingItem(null);
      setPageError(null);
      setPageNotice('Đã xóa câu hỏi khỏi ngân hàng. Các đề thi đã tạo vẫn giữ nguyên nội dung.');
      void queryClient.invalidateQueries({ queryKey: questionBankQueryKeys.all });
    },
    onError: (err) => {
      setDeletingItem(null);
      setPageError(
        err instanceof ApiError ? err.message : 'Không thể xóa câu hỏi khỏi ngân hàng.',
      );
    },
  });

  const importMutation = useMutation({
    mutationFn: importQuestionBankItems,
    onSuccess: (res) => {
      setIsImportOpen(false);
      setImportJsonText('');
      setImportErrors([]);
      setPageError(null);
      setPageNotice(`Đã nhập thành công ${res.imported_count} câu hỏi vào ngân hàng.`);
      void queryClient.invalidateQueries({ queryKey: questionBankQueryKeys.all });
    },
    onError: (err) => {
      if (err instanceof ApiError) {
        const detailMsgs = err.details
          .map((d) => {
            if (d && typeof d === 'object' && 'message' in d) {
              const obj = d as { field?: string; message?: string };
              return obj.field ? `${obj.field}: ${obj.message ?? ''}` : String(obj.message ?? '');
            }
            return '';
          })
          .filter(Boolean);
        setImportErrors(detailMsgs.length > 0 ? [err.message, ...detailMsgs.slice(0, 6)] : [err.message]);
      } else {
        setImportErrors(['Không thể nhập danh sách câu hỏi JSON.']);
      }
    },
  });

  const openCreateDialog = () => {
    setEditingItemId(null);
    setFormGradeId(gradeFilter ?? 10);
    setFormChapterId(chapterFilter || '');
    const blank = createBlankQuestion('mcq');
    blank.topic = topicFilter || '';
    setFormDraft(blank);
    setFormError(null);
    setIsEditorOpen(true);
  };

  const openEditDialog = (item: QuestionBankItem) => {
    setEditingItemId(item.id);
    setFormGradeId(item.grade_id);
    setFormChapterId(item.chapter_id ?? '');
    setFormDraft(bankItemToDraftQuestion(item));
    setFormError(null);
    setIsEditorOpen(true);
  };

  const handleFormTypeChange = (nextType: AdminQuestionType) => {
    setFormDraft((prev) => {
      if (prev.type === nextType) return prev;
      const fresh = createBlankQuestion(nextType);
      return {
        ...fresh,
        uid: prev.uid,
        difficulty: prev.difficulty,
        points: prev.points,
        topic: prev.topic,
        prompt_md: prev.prompt_md,
        image_url: prev.image_url,
        explanation_md: prev.explanation_md,
      };
    });
  };

  const handleSaveSubmit = (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const converted = draftToBankItemPayload(
      formDraft,
      { gradeId: formGradeId, chapterId: formChapterId || null },
      'Câu hỏi',
    );
    if (!converted.ok) {
      setFormError(converted.error);
      return;
    }

    saveMutation.mutate({ id: editingItemId, payload: converted.value });
  };

  const handleDownloadSampleBankJson = () => {
    const jsonText = buildSampleQuestionBankJson();
    const blob = new Blob([jsonText], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'chemora-ngan-hang-cau-hoi-mau.json';
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const handleCopySampleBankJson = async () => {
    try {
      await navigator.clipboard.writeText(buildSampleQuestionBankJson());
      setImportCopied(true);
      window.setTimeout(() => setImportCopied(false), 2000);
    } catch {
      setImportErrors(['Trình duyệt không cho phép sao chép tự động. Vui lòng tải tệp mẫu.']);
    }
  };

  const handleImportFilePick = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (file.size > 1024 * 1024) {
      setImportErrors(['Tệp JSON vượt quá giới hạn 1 MB.']);
      return;
    }
    const text = await file.text();
    setImportJsonText(text);
    setImportErrors([]);
  };

  const handleImportSubmit = (e: FormEvent) => {
    e.preventDefault();
    setImportErrors([]);

    if (!importJsonText.trim()) {
      setImportErrors(['Vui lòng dán nội dung JSON hoặc chọn tệp .json trước khi nhập.']);
      return;
    }

    let rawParsed: unknown;
    try {
      rawParsed = JSON.parse(importJsonText);
    } catch {
      setImportErrors([
        'Nội dung không phải JSON hợp lệ. Vui lòng kiểm tra dấu ngoặc, dấu phẩy và mã hóa UTF-8.',
      ]);
      return;
    }

    const validated = validateAndParseImportedJson('import.json', importJsonText);
    if (!validated.ok) {
      setImportErrors(validated.errors);
      return;
    }

    // Read per-item grade_id/chapter_id if present in raw JSON, otherwise fall back to dialog defaults
    const rawArray: unknown[] = Array.isArray(rawParsed)
      ? rawParsed
      : rawParsed && typeof rawParsed === 'object'
        ? (((rawParsed as Record<string, unknown>).items as unknown[]) ??
          ((rawParsed as Record<string, unknown>).questions as unknown[]) ??
          [])
        : [];

    const payloadItems: UpsertQuestionBankItemPayload[] = [];
    const conversionErrors: string[] = [];

    validated.preview.questions.forEach((draft, idx) => {
      const rawObj =
        rawArray[idx] && typeof rawArray[idx] === 'object'
          ? (rawArray[idx] as Record<string, unknown>)
          : {};
      const itemGrade =
        rawObj.grade_id === 10 || rawObj.grade_id === 11 || rawObj.grade_id === 12
          ? rawObj.grade_id
          : (validated.preview.grade_id ?? importGradeId);
      const itemChapter =
        typeof rawObj.chapter_id === 'string' && rawObj.chapter_id.trim().length > 0
          ? rawObj.chapter_id.trim()
          : itemGrade === importGradeId && importChapterId
            ? importChapterId
            : null;

      const converted = draftToBankItemPayload(
        draft,
        {
          gradeId: itemGrade,
          chapterId: itemChapter,
          fallbackTopic: importDefaultTopic,
        },
        `Câu ${idx + 1}`,
      );
      if (!converted.ok) {
        conversionErrors.push(converted.error);
      } else {
        payloadItems.push(converted.value);
      }
    });

    if (conversionErrors.length > 0) {
      setImportErrors(conversionErrors.slice(0, 8));
      return;
    }

    importMutation.mutate({ items: payloadItems });
  };

  const items = bankQuery.data?.items ?? [];
  const topics = bankQuery.data?.topics ?? [];

  const handleSearchSubmit = (e: FormEvent) => {
    e.preventDefault();
    setAppliedSearch(searchInput.trim());
  };

  return (
    <div className="space-y-6 pb-10">
      {/* Page Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-ink sm:text-[1.75rem]">
            Ngân hàng câu hỏi
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            Lưu trữ, phân loại câu hỏi theo khối, chương, chuyên đề và mức độ nhận thức để tái sử
            dụng hoặc sinh đề theo ma trận.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              setImportErrors([]);
              setImportGradeId(gradeFilter ?? 10);
              setImportChapterId(chapterFilter || '');
              setImportDefaultTopic(topicFilter || '');
              setIsImportOpen(true);
            }}
          >
            <FileJson className="h-4 w-4" strokeWidth={1.6} />
            <span>Nhập JSON hàng loạt</span>
          </Button>
          <Button type="button" size="sm" onClick={openCreateDialog}>
            <Plus className="h-4 w-4" strokeWidth={1.6} />
            <span>Thêm câu hỏi</span>
          </Button>
        </div>
      </div>

      {pageError ? (
        <LabCallout variant="warning" title="Thao tác chưa thành công" role="alert">
          {pageError}
        </LabCallout>
      ) : null}

      {pageNotice ? (
        <LabCallout variant="lavender" title="Cập nhật ngân hàng thành công" role="status">
          {pageNotice}
        </LabCallout>
      ) : null}

      {/* Filter Bar + Semantic <search> */}
      <Card flat>
        <CardContent className="space-y-3 pt-4">
          <div className="grid gap-3 sm:grid-cols-12">
            <div className="sm:col-span-2">
              <select
                aria-label="Lọc theo khối lớp"
                value={gradeFilter ?? ''}
                onChange={(e) => {
                  const next = e.target.value ? Number(e.target.value) : undefined;
                  setGradeFilter(next);
                  setChapterFilter('');
                  setTopicFilter('');
                }}
                className="h-10 w-full rounded-[var(--radius-control)] border border-border-strong bg-surface px-3 text-sm text-ink"
              >
                <option value="">Tất cả khối</option>
                <option value="10">Hóa học 10</option>
                <option value="11">Hóa học 11</option>
                <option value="12">Hóa học 12</option>
              </select>
            </div>

            <div className="sm:col-span-3">
              <select
                aria-label="Lọc theo chương học"
                value={chapterFilter}
                onChange={(e) => setChapterFilter(e.target.value)}
                className="h-10 w-full rounded-[var(--radius-control)] border border-border-strong bg-surface px-3 text-sm text-ink"
              >
                <option value="">Tất cả chương</option>
                {(filterChaptersQuery.data ?? []).map((ch) => (
                  <option key={ch.id} value={ch.id}>
                    Hóa {ch.grade_id} · C{ch.order_index}: {ch.title}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-3">
              <select
                aria-label="Lọc theo chuyên đề"
                value={topicFilter}
                onChange={(e) => setTopicFilter(e.target.value)}
                className="h-10 w-full rounded-[var(--radius-control)] border border-border-strong bg-surface px-3 text-sm text-ink"
              >
                <option value="">Tất cả chuyên đề ({topics.length})</option>
                {topics.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <select
                aria-label="Lọc theo loại câu hỏi"
                value={typeFilter ?? ''}
                onChange={(e) =>
                  setTypeFilter(
                    e.target.value ? (e.target.value as AdminQuestionType) : undefined,
                  )
                }
                className="h-10 w-full rounded-[var(--radius-control)] border border-border-strong bg-surface px-3 text-sm text-ink"
              >
                <option value="">Tất cả dạng</option>
                <option value="mcq">Trắc nghiệm</option>
                <option value="true_false_4">Đúng / Sai (4 ý)</option>
                <option value="short_calc">Trả lời ngắn</option>
              </select>
            </div>

            <div className="sm:col-span-2">
              <select
                aria-label="Lọc theo mức độ nhận thức"
                value={difficultyFilter ?? ''}
                onChange={(e) =>
                  setDifficultyFilter(
                    e.target.value ? (e.target.value as AdminQuestionDifficulty) : undefined,
                  )
                }
                className="h-10 w-full rounded-[var(--radius-control)] border border-border-strong bg-surface px-3 text-sm text-ink"
              >
                <option value="">Tất cả mức độ</option>
                <option value="easy">Biết</option>
                <option value="medium">Hiểu</option>
                <option value="hard">Vận dụng</option>
                <option value="expert">Vận dụng cao</option>
              </select>
            </div>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <search className="flex flex-1 items-center gap-2">
              <form onSubmit={handleSearchSubmit} className="flex w-full max-w-md items-center gap-2">
                <div className="relative flex-1">
                  <Search
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted"
                    strokeWidth={1.6}
                  />
                  <Input
                    type="search"
                    aria-label="Tìm kiếm câu hỏi theo nội dung hoặc chuyên đề"
                    placeholder="Tìm theo nội dung câu hỏi hoặc chuyên đề..."
                    value={searchInput}
                    onChange={(e) => setSearchInput(e.target.value)}
                    className="pl-9"
                  />
                </div>
                <Button type="submit" variant="secondary" size="sm">
                  Tìm kiếm
                </Button>
                {appliedSearch ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setSearchInput('');
                      setAppliedSearch('');
                    }}
                  >
                    Xóa lọc
                  </Button>
                ) : null}
              </form>
            </search>

            <span className="font-mono text-xs text-ink-muted tabular-nums">
              Hiển thị {items.length} câu hỏi
            </span>
          </div>
        </CardContent>
      </Card>

      {/* Question Bank List */}
      {bankQuery.isPending ? (
        <div className="space-y-3">
          <div className="h-28 animate-pulse rounded-[var(--radius-card)] bg-surface-lavender/50" />
          <div className="h-28 animate-pulse rounded-[var(--radius-card)] bg-surface-lavender/50" />
        </div>
      ) : bankQuery.isError ? (
        <LabCallout variant="warning" title="Không thể tải ngân hàng câu hỏi" role="alert">
          {bankQuery.error instanceof ApiError
            ? bankQuery.error.message
            : 'Đã xảy ra lỗi khi tải danh sách câu hỏi.'}
        </LabCallout>
      ) : items.length === 0 ? (
        <Card flat>
          <CardContent className="p-6">
            <EmptyState
              icon={Database}
              title="Chưa có câu hỏi phù hợp trong ngân hàng"
              description='Bấm "Thêm câu hỏi" để soạn mới hoặc "Nhập JSON hàng loạt" để nạp nhanh bộ câu hỏi theo chuyên đề.'
            />
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {items.map((item) => {
            const isExpanded = expandedIds.has(item.id);
            const promptMd =
              typeof item.content_json?.prompt_md === 'string' ? item.content_json.prompt_md : '';
            const previewDraft = isExpanded ? bankItemToDraftQuestion(item) : null;

            return (
              <Card key={item.id} flat>
                <CardContent className="space-y-3 pt-4">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0 flex-1 space-y-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge variant={getGradeBadgeVariant(item.grade_id)}>
                          Hóa {item.grade_id}
                        </Badge>
                        <Badge variant={getDifficultyBadgeVariant(item.difficulty)}>
                          {DIFFICULTY_LABELS[item.difficulty]}
                        </Badge>
                        <Badge variant="outline">{QUESTION_TYPE_LABELS[item.type]}</Badge>
                        <Badge variant="lavender">{item.topic}</Badge>
                        {item.chapter_title ? (
                          <span className="text-xs text-ink-muted">· {item.chapter_title}</span>
                        ) : null}
                        <span className="font-mono text-xs text-ink-muted tabular-nums">
                          · {item.default_points} điểm
                        </span>
                      </div>

                      <div className="text-sm leading-relaxed text-ink">
                        {renderInlineChemistry(promptMd)}
                      </div>

                      {/* Snapshot stats */}
                      <div className="flex flex-wrap items-center gap-2 pt-0.5 text-xs text-ink-muted">
                        <span className="inline-flex items-center gap-1 rounded-[var(--radius-badge)] border border-border bg-bg px-2.5 py-0.5 font-mono tabular-nums">
                          <BarChart3 className="h-3 w-3 text-primary" strokeWidth={1.6} />
                          <span>Đã dùng: {item.stats.exam_usage_count} đề</span>
                        </span>
                        <span className="inline-flex items-center gap-1 rounded-[var(--radius-badge)] border border-border bg-bg px-2.5 py-0.5 font-mono tabular-nums">
                          {item.stats.submitted_answer_count > 0 ? (
                            <>
                              <span>
                                Tỉ lệ đúng: <strong className="text-ink">{item.stats.accuracy_rate}%</strong>
                              </span>
                              <span>
                                ({item.stats.correct_count}/{item.stats.submitted_answer_count} lượt nộp)
                              </span>
                            </>
                          ) : (
                            <span>Chưa có lượt nộp bài</span>
                          )}
                        </span>
                      </div>
                    </div>

                    <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() =>
                          setExpandedIds((prev) => {
                            const next = new Set(prev);
                            if (next.has(item.id)) next.delete(item.id);
                            else next.add(item.id);
                            return next;
                          })
                        }
                      >
                        <Eye className="h-3.5 w-3.5" strokeWidth={1.6} />
                        <span>{isExpanded ? 'Thu gọn' : 'Chi tiết'}</span>
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => openEditDialog(item)}
                      >
                        <Pencil className="h-3.5 w-3.5" strokeWidth={1.6} />
                        <span>Sửa</span>
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => setDeletingItem(item)}
                        aria-label="Xóa câu hỏi khỏi ngân hàng"
                      >
                        <Trash2 className="h-3.5 w-3.5 text-danger" strokeWidth={1.6} />
                      </Button>
                    </div>
                  </div>

                  {previewDraft ? <QuestionLivePreview draft={previewDraft} /> : null}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Native <dialog>: Create / Edit Question Bank Item */}
      <dialog
        ref={editorDialogRef}
        aria-labelledby="qbank-editor-title"
        onCancel={(e) => {
          e.preventDefault();
          if (!saveMutation.isPending) setIsEditorOpen(false);
        }}
        className="m-auto max-h-[92vh] w-[min(96vw,68rem)] overflow-hidden rounded-[var(--radius-card)] border border-border-strong bg-surface p-0 text-ink shadow-xl backdrop:bg-ink/35 backdrop:backdrop-blur-[2px]"
      >
        <form onSubmit={handleSaveSubmit} className="flex max-h-[92vh] flex-col">
          <div className="flex items-center justify-between border-b border-border px-5 py-4">
            <div>
              <h2 id="qbank-editor-title" className="text-base font-bold text-ink">
                {editingItemId ? 'Chỉnh sửa câu hỏi trong ngân hàng' : 'Thêm câu hỏi mới vào ngân hàng'}
              </h2>
              <p className="text-xs text-ink-muted">
                Thay đổi tại đây chỉ áp dụng cho ngân hàng và các đề tạo mới, không làm thay đổi
                các đề thi đã xuất bản.
              </p>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={saveMutation.isPending}
              onClick={() => setIsEditorOpen(false)}
              aria-label="Đóng hộp thoại"
            >
              <X className="h-4 w-4" strokeWidth={1.6} />
            </Button>
          </div>

          <div className="grid flex-1 gap-5 overflow-y-auto p-5 lg:grid-cols-12">
            {/* Form Column */}
            <div className="space-y-4 lg:col-span-7">
              {formError ? (
                <LabCallout variant="warning" title="Vui lòng kiểm tra lại dữ liệu" role="alert">
                  {formError}
                </LabCallout>
              ) : null}

              <div className="grid gap-3 sm:grid-cols-12">
                <div className="space-y-1 sm:col-span-4">
                  <Label htmlFor="qb-grade">Khối lớp</Label>
                  <select
                    id="qb-grade"
                    value={formGradeId}
                    onChange={(e) => {
                      setFormGradeId(Number(e.target.value));
                      setFormChapterId('');
                    }}
                    className="h-10 w-full rounded-[var(--radius-control)] border border-border-strong bg-surface px-3 text-sm text-ink"
                  >
                    <option value={10}>Hóa học 10</option>
                    <option value={11}>Hóa học 11</option>
                    <option value={12}>Hóa học 12</option>
                  </select>
                </div>

                <div className="space-y-1 sm:col-span-8">
                  <Label htmlFor="qb-chapter">Chương học (tùy chọn)</Label>
                  <select
                    id="qb-chapter"
                    value={formChapterId}
                    onChange={(e) => setFormChapterId(e.target.value)}
                    className="h-10 w-full rounded-[var(--radius-control)] border border-border-strong bg-surface px-3 text-sm text-ink"
                  >
                    <option value="">Không gắn chương cụ thể</option>
                    {(formChaptersQuery.data ?? []).map((ch) => (
                      <option key={ch.id} value={ch.id}>
                        Chương {ch.order_index}: {ch.title}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1 sm:col-span-6">
                  <Label htmlFor="qb-topic">Chuyên đề *</Label>
                  <Input
                    id="qb-topic"
                    list="qb-existing-topics"
                    placeholder="Ví dụ: Cấu tạo nguyên tử, Ester - Lipid..."
                    value={formDraft.topic}
                    onChange={(e) =>
                      setFormDraft((prev) => ({ ...prev, topic: e.target.value }))
                    }
                    required
                  />
                  <datalist id="qb-existing-topics">
                    {topics.map((t) => (
                      <option key={t} value={t} />
                    ))}
                  </datalist>
                </div>

                <div className="space-y-1 sm:col-span-6">
                  <Label htmlFor="qb-type">Dạng câu hỏi</Label>
                  <select
                    id="qb-type"
                    value={formDraft.type}
                    onChange={(e) => handleFormTypeChange(e.target.value as AdminQuestionType)}
                    className="h-10 w-full rounded-[var(--radius-control)] border border-border-strong bg-surface px-3 text-sm text-ink"
                  >
                    <option value="mcq">Trắc nghiệm (MCQ)</option>
                    <option value="true_false_4">Đúng / Sai (4 ý)</option>
                    <option value="short_calc">Trả lời ngắn (Tính toán)</option>
                  </select>
                </div>

                <div className="space-y-1 sm:col-span-4">
                  <Label htmlFor="qb-diff">Mức độ</Label>
                  <select
                    id="qb-diff"
                    value={formDraft.difficulty}
                    onChange={(e) =>
                      setFormDraft((prev) => ({
                        ...prev,
                        difficulty: e.target.value as AdminQuestionDifficulty,
                      }))
                    }
                    className="h-10 w-full rounded-[var(--radius-control)] border border-border-strong bg-surface px-3 text-sm text-ink"
                  >
                    <option value="easy">Biết</option>
                    <option value="medium">Hiểu</option>
                    <option value="hard">Vận dụng</option>
                    <option value="expert">Vận dụng cao</option>
                  </select>
                </div>

                <div className="space-y-1 sm:col-span-3">
                  <Label htmlFor="qb-points">Điểm mặc định</Label>
                  <Input
                    id="qb-points"
                    type="number"
                    step="0.25"
                    min="0.1"
                    max="100"
                    value={formDraft.points}
                    onChange={(e) =>
                      setFormDraft((prev) => ({ ...prev, points: e.target.value }))
                    }
                    className="font-mono tabular-nums"
                  />
                </div>

                <div className="space-y-1 sm:col-span-5">
                  <Label htmlFor="qb-image">URL hình ảnh (tùy chọn)</Label>
                  <Input
                    id="qb-image"
                    type="url"
                    placeholder="https://..."
                    value={formDraft.image_url}
                    onChange={(e) =>
                      setFormDraft((prev) => ({ ...prev, image_url: e.target.value }))
                    }
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="qb-prompt">Nội dung câu hỏi *</Label>
                <textarea
                  id="qb-prompt"
                  rows={3}
                  placeholder="Nhập đề bài... Hỗ trợ công thức hóa học $\ce{H2SO4}$ và toán KaTeX."
                  value={formDraft.prompt_md}
                  onChange={(e) =>
                    setFormDraft((prev) => ({ ...prev, prompt_md: e.target.value }))
                  }
                  className="w-full rounded-[var(--radius-control)] border border-border-strong bg-surface px-3 py-2 text-sm text-ink focus:border-primary focus:outline-none"
                  required
                />
              </div>

              {/* Type-specific answers */}
              {formDraft.type === 'mcq' ? (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Label>Các phương án trả lời (chọn đáp án đúng)</Label>
                    {formDraft.options.length < 6 ? (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() =>
                          setFormDraft((prev) => {
                            const nextId = OPTION_LETTERS[prev.options.length];
                            if (!nextId) return prev;
                            return {
                              ...prev,
                              options: [...prev.options, { id: nextId, text_md: '' }],
                            };
                          })
                        }
                      >
                        <Plus className="h-3.5 w-3.5" strokeWidth={1.6} />
                        <span>Thêm phương án</span>
                      </Button>
                    ) : null}
                  </div>
                  <div className="space-y-2">
                    {formDraft.options.map((opt, optIdx) => {
                      const isCorrect = formDraft.correct_option === opt.id;
                      return (
                        <div key={opt.id} className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              setFormDraft((prev) => ({ ...prev, correct_option: opt.id }))
                            }
                            className={cn(
                              'flex h-10 w-10 shrink-0 items-center justify-center rounded-[var(--radius-control)] border font-mono text-xs font-bold transition-colors',
                              isCorrect
                                ? 'border-success bg-success-bg text-success'
                                : 'border-border-strong bg-surface text-ink-muted hover:text-ink',
                            )}
                            aria-label={`Đặt phương án ${opt.id} là đáp án đúng`}
                          >
                            {opt.id}
                          </button>
                          <Input
                            placeholder={`Nội dung phương án ${opt.id}...`}
                            value={opt.text_md}
                            onChange={(e) =>
                              setFormDraft((prev) => ({
                                ...prev,
                                options: prev.options.map((o, i) =>
                                  i === optIdx ? { ...o, text_md: e.target.value } : o,
                                ),
                              }))
                            }
                          />
                          {formDraft.options.length > 2 ? (
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() =>
                                setFormDraft((prev) => {
                                  const filtered = prev.options
                                    .filter((_, i) => i !== optIdx)
                                    .map((o, i) => ({
                                      id: OPTION_LETTERS[i]!,
                                      text_md: o.text_md,
                                    }));
                                  const nextCorrect = filtered.some(
                                    (o) => o.id === prev.correct_option,
                                  )
                                    ? prev.correct_option
                                    : filtered[0]!.id;
                                  return {
                                    ...prev,
                                    options: filtered,
                                    correct_option: nextCorrect,
                                  };
                                })
                              }
                              aria-label={`Xóa phương án ${opt.id}`}
                            >
                              <Trash2 className="h-3.5 w-3.5 text-ink-muted" strokeWidth={1.6} />
                            </Button>
                          ) : null}
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : null}

              {formDraft.type === 'true_false_4' ? (
                <div className="space-y-2">
                  <Label>4 mệnh đề Đúng / Sai</Label>
                  {formDraft.statements.map((stmt) => {
                    const ansVal = formDraft.tf_answers[stmt.id];
                    return (
                      <div key={stmt.id} className="flex flex-col gap-2 sm:flex-row sm:items-center">
                        <span className="w-7 shrink-0 font-mono text-xs font-semibold text-primary">
                          {stmt.id})
                        </span>
                        <Input
                          placeholder={`Nhập mệnh đề ${stmt.id})...`}
                          value={stmt.text_md}
                          onChange={(e) =>
                            setFormDraft((prev) => ({
                              ...prev,
                              statements: prev.statements.map((s) =>
                                s.id === stmt.id ? { ...s, text_md: e.target.value } : s,
                              ),
                            }))
                          }
                        />
                        <div className="flex shrink-0 gap-1.5">
                          {[
                            { val: true, label: 'Đúng' },
                            { val: false, label: 'Sai' },
                          ].map((choice) => (
                            <button
                              key={choice.label}
                              type="button"
                              onClick={() =>
                                setFormDraft((prev) => ({
                                  ...prev,
                                  tf_answers: { ...prev.tf_answers, [stmt.id]: choice.val },
                                }))
                              }
                              className={cn(
                                'h-10 min-w-[60px] rounded-[var(--radius-control)] border px-3 text-xs font-semibold transition-colors',
                                ansVal === choice.val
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

              {formDraft.type === 'short_calc' ? (
                <div className="grid gap-3 sm:grid-cols-3">
                  <div className="space-y-1">
                    <Label htmlFor="qb-exp">Đáp án số chuẩn *</Label>
                    <Input
                      id="qb-exp"
                      type="text"
                      inputMode="decimal"
                      placeholder="Ví dụ: 2.479"
                      className="font-mono tabular-nums"
                      value={formDraft.expected_value}
                      onChange={(e) =>
                        setFormDraft((prev) => ({ ...prev, expected_value: e.target.value }))
                      }
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="qb-tol">Sai số cho phép (±)</Label>
                    <Input
                      id="qb-tol"
                      type="text"
                      inputMode="decimal"
                      placeholder="0.01"
                      className="font-mono tabular-nums"
                      value={formDraft.tolerance}
                      onChange={(e) =>
                        setFormDraft((prev) => ({ ...prev, tolerance: e.target.value }))
                      }
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="qb-unit">Đơn vị (tùy chọn)</Label>
                    <Input
                      id="qb-unit"
                      placeholder="g, mol, L, %..."
                      value={formDraft.unit}
                      onChange={(e) =>
                        setFormDraft((prev) => ({ ...prev, unit: e.target.value }))
                      }
                    />
                  </div>
                </div>
              ) : null}

              <div className="space-y-1.5">
                <Label htmlFor="qb-expl">Lời giải chi tiết (tùy chọn)</Label>
                <textarea
                  id="qb-expl"
                  rows={3}
                  placeholder="Trình bày hướng dẫn giải, phương trình phản ứng hoặc công thức tính..."
                  value={formDraft.explanation_md}
                  onChange={(e) =>
                    setFormDraft((prev) => ({ ...prev, explanation_md: e.target.value }))
                  }
                  className="w-full rounded-[var(--radius-control)] border border-border-strong bg-surface px-3 py-2 text-sm text-ink focus:border-primary focus:outline-none"
                />
              </div>
            </div>

            {/* Live Preview Column */}
            <div className="lg:col-span-5">
              <div className="sticky top-0">
                <QuestionLivePreview draft={formDraft} />
              </div>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-border bg-bg/60 px-5 py-3">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={saveMutation.isPending}
              onClick={() => setIsEditorOpen(false)}
            >
              Hủy
            </Button>
            <Button type="submit" size="sm" disabled={saveMutation.isPending}>
              {saveMutation.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.6} />
              ) : (
                <CheckCircle2 className="h-4 w-4" strokeWidth={1.6} />
              )}
              <span>{editingItemId ? 'Lưu thay đổi' : 'Thêm vào ngân hàng'}</span>
            </Button>
          </div>
        </form>
      </dialog>

      {/* Native <dialog>: Delete Confirmation */}
      <dialog
        ref={deleteDialogRef}
        aria-labelledby="qbank-delete-title"
        onCancel={(e) => {
          e.preventDefault();
          if (!deleteMutation.isPending) setDeletingItem(null);
        }}
        className="m-auto w-[min(92vw,28rem)] rounded-[var(--radius-card)] border border-border-strong bg-surface p-5 text-ink shadow-xl backdrop:bg-ink/35 backdrop:backdrop-blur-[2px]"
      >
        <div className="space-y-4">
          <div className="space-y-1.5">
            <h2 id="qbank-delete-title" className="text-base font-bold text-ink">
              Xác nhận xóa câu hỏi khỏi ngân hàng?
            </h2>
            <p className="text-sm text-ink-muted">
              Câu hỏi thuộc chuyên đề <strong>{deletingItem?.topic}</strong> sẽ bị xóa khỏi ngân
              hàng cá nhân. Các đề thi đã tạo hoặc đã xuất bản từ câu hỏi này vẫn giữ nguyên bản
              chụp gốc và kết quả chấm điểm.
            </p>
          </div>
          <div className="flex items-center justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={deleteMutation.isPending}
              onClick={() => setDeletingItem(null)}
            >
              Hủy
            </Button>
            <Button
              type="button"
              variant="destructive"
              size="sm"
              disabled={deleteMutation.isPending || !deletingItem}
              onClick={() => deletingItem && deleteMutation.mutate(deletingItem.id)}
            >
              {deleteMutation.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.6} />
              ) : (
                <Trash2 className="h-4 w-4" strokeWidth={1.6} />
              )}
              <span>Xóa câu hỏi</span>
            </Button>
          </div>
        </div>
      </dialog>

      {/* Native <dialog>: Bulk JSON Import */}
      <dialog
        ref={importDialogRef}
        aria-labelledby="qbank-import-title"
        onCancel={(e) => {
          e.preventDefault();
          if (!importMutation.isPending) setIsImportOpen(false);
        }}
        className="m-auto max-h-[90vh] w-[min(95vw,48rem)] overflow-hidden rounded-[var(--radius-card)] border border-border-strong bg-surface p-0 text-ink shadow-xl backdrop:bg-ink/35 backdrop:backdrop-blur-[2px]"
      >
        <form onSubmit={handleImportSubmit} className="flex max-h-[90vh] flex-col">
          <div className="flex items-center justify-between border-b border-border px-5 py-4">
            <div>
              <h2 id="qbank-import-title" className="text-base font-bold text-ink">
                Nhập câu hỏi hàng loạt từ JSON (tối đa 100 câu)
              </h2>
              <p className="text-xs text-ink-muted">
                Hệ thống kiểm tra toàn bộ danh sách trong 1 giao dịch nguyên tử: nếu có câu sai định
                dạng, sẽ không ghi dở dang dữ liệu.
              </p>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={importMutation.isPending}
              onClick={() => setIsImportOpen(false)}
              aria-label="Đóng hộp thoại nhập JSON"
            >
              <X className="h-4 w-4" strokeWidth={1.6} />
            </Button>
          </div>

          <div className="flex-1 space-y-4 overflow-y-auto p-5">
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleDownloadSampleBankJson}
              >
                <Download className="h-4 w-4" strokeWidth={1.6} />
                <span>Tải JSON mẫu</span>
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleCopySampleBankJson}
              >
                {importCopied ? (
                  <Check className="h-4 w-4 text-success" strokeWidth={1.6} />
                ) : (
                  <Copy className="h-4 w-4" strokeWidth={1.6} />
                )}
                <span>{importCopied ? 'Đã sao chép mẫu' : 'Sao chép JSON mẫu'}</span>
              </Button>
              <input
                ref={importFileRef}
                type="file"
                accept=".json,application/json"
                className="hidden"
                onChange={handleImportFilePick}
              />
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => importFileRef.current?.click()}
              >
                <Upload className="h-4 w-4" strokeWidth={1.6} />
                <span>Chọn tệp .json</span>
              </Button>
            </div>

            <div className="grid gap-3 sm:grid-cols-12">
              <div className="space-y-1 sm:col-span-3">
                <Label htmlFor="imp-grade">Khối mặc định</Label>
                <select
                  id="imp-grade"
                  value={importGradeId}
                  onChange={(e) => {
                    setImportGradeId(Number(e.target.value));
                    setImportChapterId('');
                  }}
                  className="h-10 w-full rounded-[var(--radius-control)] border border-border-strong bg-surface px-3 text-sm text-ink"
                >
                  <option value={10}>Hóa học 10</option>
                  <option value={11}>Hóa học 11</option>
                  <option value={12}>Hóa học 12</option>
                </select>
              </div>
              <div className="space-y-1 sm:col-span-5">
                <Label htmlFor="imp-chapter">Chương mặc định (tùy chọn)</Label>
                <select
                  id="imp-chapter"
                  value={importChapterId}
                  onChange={(e) => setImportChapterId(e.target.value)}
                  className="h-10 w-full rounded-[var(--radius-control)] border border-border-strong bg-surface px-3 text-sm text-ink"
                >
                  <option value="">Không gắn chương</option>
                  {(importChaptersQuery.data ?? []).map((ch) => (
                    <option key={ch.id} value={ch.id}>
                      Chương {ch.order_index}: {ch.title}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1 sm:col-span-4">
                <Label htmlFor="imp-topic">Chuyên đề mặc định</Label>
                <Input
                  id="imp-topic"
                  placeholder="Dùng nếu câu chưa có topic"
                  value={importDefaultTopic}
                  onChange={(e) => setImportDefaultTopic(e.target.value)}
                />
              </div>
            </div>

            {importErrors.length > 0 ? (
              <LabCallout variant="warning" title="Dữ liệu JSON chưa hợp lệ" role="alert">
                <ul className="list-disc space-y-1 pl-4 text-xs">
                  {importErrors.map((err, i) => (
                    <li key={i}>{err}</li>
                  ))}
                </ul>
              </LabCallout>
            ) : null}

            <div className="space-y-1.5">
              <Label htmlFor="imp-json">Nội dung JSON</Label>
              <textarea
                id="imp-json"
                rows={10}
                placeholder='{"items": [ ... ]}'
                value={importJsonText}
                onChange={(e) => setImportJsonText(e.target.value)}
                className="w-full rounded-[var(--radius-control)] border border-border-strong bg-surface px-3 py-2 font-mono text-xs text-ink focus:border-primary focus:outline-none"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-border bg-bg/60 px-5 py-3">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={importMutation.isPending}
              onClick={() => setIsImportOpen(false)}
            >
              Hủy
            </Button>
            <Button type="submit" size="sm" disabled={importMutation.isPending}>
              {importMutation.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.6} />
              ) : (
                <Upload className="h-4 w-4" strokeWidth={1.6} />
              )}
              <span>Nhập vào ngân hàng</span>
            </Button>
          </div>
        </form>
      </dialog>
    </div>
  );
}

export default QuestionBankPage;
