import { type ChangeEvent, type FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  BookmarkPlus,
  CheckCircle2,
  Copy,
  Database,
  Download,
  Eye,
  FileJson,
  Link2,
  Loader2,
  Lock,
  Plus,
  Save,
  Search,
  Send,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { fetchAdminChapters } from '@/api/adminCms.api';
import {
  type AdminExamCategory,
  type AdminExamQuestionInput,
  type AdminQuestionDifficulty,
  type AdminQuestionType,
  createAdminExam,
  duplicateAdminExam,
  fetchAdminExamDetail,
  updateAdminExam,
} from '@/api/adminExams.api';
import { ApiError } from '@/api/httpClient';
import {
  createQuestionBankItem,
  fetchQuestionBank,
  questionBankQueryKeys,
  sampleQuestionBankItems,
  type QuestionBankItem,
} from '@/api/questionBank.api';
import {
  bankItemToDraftQuestion,
  buildSampleExamJson,
  createBlankQuestion,
  DIFFICULTY_LABELS,
  draftToBankItemPayload,
  draftToExamQuestionInput,
  hydrateQuestionsFromDetail,
  isValidHttpUrl,
  OPTION_LETTERS,
  QUESTION_TYPE_LABELS,
  validateAndParseImportedJson,
  type DraftQuestion,
  type ParsedJsonPreview,
} from '@/components/admin/questionDraftUtils';
import { renderInlineChemistry } from '@/components/chemistry/ChemMarkdown';
import { LabCallout } from '@/components/chemistry/LabCallout';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';

type InsertMode = 'append' | 'replace';

export default function AdminExamEditorPage() {
  const { id } = useParams<{ id?: string }>();
  const isEditMode = Boolean(id);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [title, setTitle] = useState('');
  const [gradeId, setGradeId] = useState<number>(10);
  const [chapterId, setChapterId] = useState<string>('');
  const [category, setCategory] = useState<AdminExamCategory>('practice');
  const [durationMinutes, setDurationMinutes] = useState('30');
  const [questions, setQuestions] = useState<DraftQuestion[]>(() => [createBlankQuestion('mcq')]);
  const [hydratedId, setHydratedId] = useState<string | null>(null);

  const [previewOpenIds, setPreviewOpenIds] = useState<Set<string>>(() => new Set());
  const [formError, setFormError] = useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = useState<string | null>(null);
  const [jsonErrors, setJsonErrors] = useState<string[]>([]);
  const [jsonPreview, setJsonPreview] = useState<ParsedJsonPreview | null>(null);

  // Per-question save-to-bank state
  const [savingBankUid, setSavingBankUid] = useState<string | null>(null);
  const [bankSavedUids, setBankSavedUids] = useState<Set<string>>(() => new Set());

  // Bank Picker <dialog> state
  const pickerDialogRef = useRef<HTMLDialogElement | null>(null);
  const [isPickerOpen, setIsPickerOpen] = useState(false);
  const [pickerChapterId, setPickerChapterId] = useState('');
  const [pickerTopic, setPickerTopic] = useState('');
  const [pickerType, setPickerType] = useState<AdminQuestionType | ''>('');
  const [pickerDifficulty, setPickerDifficulty] = useState<AdminQuestionDifficulty | ''>('');
  const [pickerSearch, setPickerSearch] = useState('');
  const [selectedBankItems, setSelectedBankItems] = useState<Map<string, QuestionBankItem>>(
    () => new Map(),
  );
  const [pickerInsertMode, setPickerInsertMode] = useState<InsertMode>('append');

  // Matrix Sampler <dialog> state
  const matrixDialogRef = useRef<HTMLDialogElement | null>(null);
  const [isMatrixOpen, setIsMatrixOpen] = useState(false);
  const [matrixChapterId, setMatrixChapterId] = useState('');
  const [matrixTopic, setMatrixTopic] = useState('');
  const [matrixKnowCount, setMatrixKnowCount] = useState('4');
  const [matrixUnderstandCount, setMatrixUnderstandCount] = useState('4');
  const [matrixApplyCount, setMatrixApplyCount] = useState('2');
  const [matrixExcludeExisting, setMatrixExcludeExisting] = useState(true);
  const [matrixInsertMode, setMatrixInsertMode] = useState<InsertMode>('append');
  const [matrixError, setMatrixError] = useState<string | null>(null);
  const [matrixSampledItems, setMatrixSampledItems] = useState<QuestionBankItem[] | null>(null);

  useEffect(() => {
    const dialog = pickerDialogRef.current;
    if (!dialog) return;
    if (isPickerOpen && !dialog.open) dialog.showModal();
    else if (!isPickerOpen && dialog.open) dialog.close();
  }, [isPickerOpen]);

  useEffect(() => {
    const dialog = matrixDialogRef.current;
    if (!dialog) return;
    if (isMatrixOpen && !dialog.open) dialog.showModal();
    else if (!isMatrixOpen && dialog.open) dialog.close();
  }, [isMatrixOpen]);

  const detailQuery = useQuery({
    queryKey: ['admin', 'exam-detail', id],
    queryFn: () => fetchAdminExamDetail(id!),
    enabled: isEditMode,
    retry: false,
  });

  const chaptersQuery = useQuery({
    queryKey: ['admin', 'chapters', gradeId],
    queryFn: () => fetchAdminChapters(gradeId),
  });

  const pickerFilters = useMemo(
    () => ({
      grade: gradeId,
      chapter_id: pickerChapterId || undefined,
      topic: pickerTopic || undefined,
      type: pickerType || undefined,
      difficulty: pickerDifficulty || undefined,
      search: pickerSearch.trim() || undefined,
    }),
    [gradeId, pickerChapterId, pickerTopic, pickerType, pickerDifficulty, pickerSearch],
  );

  const pickerBankQuery = useQuery({
    queryKey: questionBankQueryKeys.list(pickerFilters),
    queryFn: () => fetchQuestionBank(pickerFilters),
    enabled: isPickerOpen,
  });

  const matrixTopicsQuery = useQuery({
    queryKey: questionBankQueryKeys.list({ grade: gradeId }),
    queryFn: () => fetchQuestionBank({ grade: gradeId }),
    enabled: isMatrixOpen,
  });

  useEffect(() => {
    if (isEditMode && detailQuery.data && hydratedId !== detailQuery.data.id) {
      const d = detailQuery.data;
      setTitle(d.title);
      setGradeId(d.grade_id);
      setChapterId(d.chapter_id ?? '');
      setCategory(d.category);
      setDurationMinutes(String(d.duration_minutes));
      setQuestions(hydrateQuestionsFromDetail(d));
      setHydratedId(d.id);
      setFormError(null);
      setSaveSuccess(null);
      setJsonPreview(null);
      setJsonErrors([]);
    }
  }, [isEditMode, detailQuery.data, hydratedId]);

  const isLocked = Boolean(isEditMode && detailQuery.data?.is_locked);

  const totalPoints = useMemo(() => {
    const sum = questions.reduce((acc, q) => {
      const p = Number(q.points);
      return acc + (Number.isFinite(p) && p > 0 ? p : 0);
    }, 0);
    return Number(sum.toFixed(2));
  }, [questions]);

  const existingLinkedBankIds = useMemo(
    () =>
      questions
        .map((q) => q.bank_item_id)
        .filter((bid): bid is string => typeof bid === 'string' && bid.length > 0),
    [questions],
  );

  const saveMutation = useMutation({
    mutationFn: (payload: Parameters<typeof createAdminExam>[0]) =>
      isEditMode && id ? updateAdminExam(id, payload) : createAdminExam(payload),
    onSuccess: (saved) => {
      setFormError(null);
      setSaveSuccess(
        saved.is_published
          ? 'Đã lưu và xuất bản đề thi thành công!'
          : 'Đã lưu bản nháp đề thi thành công!',
      );
      setQuestions(hydrateQuestionsFromDetail(saved));
      void queryClient.invalidateQueries({ queryKey: ['admin', 'exams'] });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'exam-detail', saved.id] });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'overview'] });
      void queryClient.invalidateQueries({ queryKey: questionBankQueryKeys.all });
      if (!isEditMode) {
        navigate(`/admin/exams/${saved.id}/edit`, { replace: true });
      }
    },
    onError: (err) => {
      setSaveSuccess(null);
      setFormError(
        err instanceof ApiError
          ? err.message
          : 'Không thể lưu đề thi. Vui lòng kiểm tra lại dữ liệu.',
      );
    },
  });

  const duplicateMutation = useMutation({
    mutationFn: () => duplicateAdminExam(id!),
    onSuccess: (dup) => {
      void queryClient.invalidateQueries({ queryKey: ['admin', 'exams'] });
      navigate(`/admin/exams/${dup.id}/edit`);
    },
    onError: (err) => {
      setFormError(
        err instanceof ApiError ? err.message : 'Không thể nhân bản đề thi thành bản nháp.',
      );
    },
  });

  const saveToBankMutation = useMutation({
    mutationFn: async ({ q, idx }: { q: DraftQuestion; idx: number }) => {
      const selectedChapter = (chaptersQuery.data ?? []).find((c) => c.id === chapterId);
      const fallbackTopic = selectedChapter?.title || title.trim() || `Hóa học ${gradeId}`;
      const converted = draftToBankItemPayload(
        q,
        {
          gradeId,
          chapterId: chapterId || null,
          fallbackTopic,
        },
        `Câu ${idx + 1}`,
      );
      if (!converted.ok) {
        throw new Error(converted.error);
      }
      return {
        uid: q.uid,
        created: await createQuestionBankItem(converted.value),
      };
    },
    onMutate: ({ q }) => {
      setSavingBankUid(q.uid);
      setFormError(null);
    },
    onSuccess: ({ uid, created }) => {
      setSavingBankUid(null);
      setBankSavedUids((prev) => new Set(prev).add(uid));
      if (!isLocked) {
        setQuestions((prev) =>
          prev.map((item) =>
            item.uid === uid
              ? { ...item, topic: created.topic, bank_item_id: created.id }
              : item,
          ),
        );
      }
      setSaveSuccess(`Đã lưu câu hỏi vào ngân hàng (Chuyên đề: ${created.topic}).`);
      void queryClient.invalidateQueries({ queryKey: questionBankQueryKeys.all });
    },
    onError: (err) => {
      setSavingBankUid(null);
      setSaveSuccess(null);
      setFormError(
        err instanceof Error ? err.message : 'Không thể lưu câu hỏi vào ngân hàng.',
      );
    },
  });

  const matrixSampleMutation = useMutation({
    mutationFn: sampleQuestionBankItems,
    onSuccess: (res) => {
      setMatrixError(null);
      setMatrixSampledItems(res.items);
    },
    onError: (err) => {
      setMatrixSampledItems(null);
      setMatrixError(
        err instanceof ApiError
          ? err.message
          : 'Không thể sinh câu hỏi theo ma trận. Vui lòng thử lại.',
      );
    },
  });

  // Content edits detach bank_item_id visually to mirror server-side verification
  const updateQuestion = (
    uid: string,
    updater: (prev: DraftQuestion) => DraftQuestion,
    options?: { preserveBankLink?: boolean },
  ) => {
    setQuestions((prev) =>
      prev.map((q) => {
        if (q.uid !== uid) return q;
        const next = updater(q);
        if (!options?.preserveBankLink && q.bank_item_id) {
          return { ...next, bank_item_id: null };
        }
        return next;
      }),
    );
  };

  const moveQuestion = (index: number, delta: -1 | 1) => {
    setQuestions((prev) => {
      const target = index + delta;
      if (target < 0 || target >= prev.length) return prev;
      const copy = [...prev];
      const temp = copy[index]!;
      copy[index] = copy[target]!;
      copy[target] = temp;
      return copy;
    });
  };

  const removeQuestion = (uid: string) => {
    setQuestions((prev) => prev.filter((q) => q.uid !== uid));
  };

  const applyDraftList = (incoming: DraftQuestion[], mode: InsertMode, sourceLabel: string) => {
    if (incoming.length === 0) return;
    if (mode === 'replace') {
      setQuestions(incoming);
      setSaveSuccess(`Đã thay thế danh sách câu hỏi bằng ${incoming.length} câu ${sourceLabel}.`);
    } else {
      const nextCount = questions.length + incoming.length;
      if (nextCount > 100) {
        setFormError(
          `Mỗi đề thi tối đa 100 câu hỏi (hiện có ${questions.length} câu, không thể thêm ${incoming.length} câu).`,
        );
        return;
      }
      setQuestions((prev) => [...prev, ...incoming]);
      setSaveSuccess(`Đã thêm ${incoming.length} câu hỏi ${sourceLabel} vào cuối đề.`);
    }
    setFormError(null);
  };

  const handleConfirmBankPicker = () => {
    const chosen = Array.from(selectedBankItems.values());
    if (chosen.length === 0) return;
    const drafts = chosen.map(bankItemToDraftQuestion);
    applyDraftList(drafts, pickerInsertMode, 'từ ngân hàng');
    setSelectedBankItems(new Map());
    setIsPickerOpen(false);
  };

  const handleRunMatrixSample = (e: FormEvent) => {
    e.preventDefault();
    setMatrixError(null);

    const know = Number(matrixKnowCount || '0');
    const understand = Number(matrixUnderstandCount || '0');
    const apply = Number(matrixApplyCount || '0');

    if (
      !Number.isInteger(know) ||
      !Number.isInteger(understand) ||
      !Number.isInteger(apply) ||
      know < 0 ||
      understand < 0 ||
      apply < 0
    ) {
      setMatrixError('Số lượng câu mỗi mức độ phải là số nguyên không âm.');
      return;
    }

    const total = know + understand + apply;
    if (total < 1 || total > 100) {
      setMatrixError('Tổng số câu hỏi cần sinh phải từ 1 đến 100.');
      return;
    }

    matrixSampleMutation.mutate({
      grade_id: gradeId,
      chapter_id: matrixChapterId || null,
      topic: matrixTopic || null,
      know_count: know,
      understand_count: understand,
      apply_count: apply,
      exclude_ids: matrixExcludeExisting ? existingLinkedBankIds : [],
    });
  };

  const handleConfirmMatrixSample = () => {
    if (!matrixSampledItems || matrixSampledItems.length === 0) return;
    const drafts = matrixSampledItems.map(bankItemToDraftQuestion);
    applyDraftList(drafts, matrixInsertMode, 'sinh theo ma trận');
    setMatrixSampledItems(null);
    setIsMatrixOpen(false);
  };

  const handleDownloadSampleJson = () => {
    const jsonText = buildSampleExamJson();
    const blob = new Blob([jsonText], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'chemora-de-thi-mau.json';
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const handleJsonFilePick = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    if (file.size > 1024 * 1024) {
      setJsonErrors(['Tệp JSON vượt quá giới hạn 1 MB.']);
      setJsonPreview(null);
      return;
    }

    const text = await file.text();
    const parsed = validateAndParseImportedJson(file.name, text);
    if (!parsed.ok) {
      setJsonErrors(parsed.errors);
      setJsonPreview(null);
      return;
    }

    setJsonErrors([]);
    setJsonPreview(parsed.preview);
  };

  const applyJsonPreview = () => {
    if (!jsonPreview) return;
    if (jsonPreview.title && !title.trim()) setTitle(jsonPreview.title);
    if (jsonPreview.grade_id) {
      setGradeId(jsonPreview.grade_id);
      setChapterId('');
    }
    if (jsonPreview.category) setCategory(jsonPreview.category);
    if (jsonPreview.duration_minutes) setDurationMinutes(String(jsonPreview.duration_minutes));
    setQuestions(jsonPreview.questions);
    setJsonPreview(null);
    setJsonErrors([]);
    setFormError(null);
    setSaveSuccess(
      `Đã áp dụng ${jsonPreview.questions.length} câu hỏi từ tệp JSON vào trình soạn thảo.`,
    );
  };

  const buildPayloadAndSubmit = (publish: boolean) => {
    setFormError(null);
    setSaveSuccess(null);

    const trimmedTitle = title.trim();
    if (trimmedTitle.length < 3) {
      setFormError('Tên đề thi phải có ít nhất 3 ký tự.');
      return;
    }

    const duration = Number(durationMinutes);
    if (!Number.isInteger(duration) || duration < 1 || duration > 300) {
      setFormError('Thời gian làm bài phải là số nguyên từ 1 đến 300 phút.');
      return;
    }

    if (publish && questions.length === 0) {
      setFormError('Đề thi phải có ít nhất 1 câu hỏi trước khi xuất bản.');
      return;
    }

    const normalized: AdminExamQuestionInput[] = [];
    for (let i = 0; i < questions.length; i += 1) {
      const converted = draftToExamQuestionInput(questions[i]!, `Câu ${i + 1}`);
      if (!converted.ok) {
        setFormError(converted.error);
        return;
      }
      normalized.push(converted.value);
    }

    saveMutation.mutate({
      title: trimmedTitle,
      grade_id: gradeId,
      chapter_id: chapterId || null,
      category,
      duration_minutes: duration,
      shuffle_questions: false,
      is_published: publish,
      questions: normalized,
    });
  };

  if (isEditMode && detailQuery.isPending) {
    return (
      <div className="flex items-center justify-center py-20 text-ink-muted">
        <Loader2 className="mr-2 h-5 w-5 animate-spin text-primary" strokeWidth={1.6} />
        <span className="text-sm">Đang tải nội dung đề thi...</span>
      </div>
    );
  }

  if (isEditMode && (detailQuery.isError || !detailQuery.data)) {
    return (
      <div className="space-y-4">
        <Button asChild variant="ghost" size="sm">
          <Link to="/admin/exams">
            <ArrowLeft className="h-4 w-4" strokeWidth={1.6} />
            <span>Quay lại danh sách đề thi</span>
          </Link>
        </Button>
        <LabCallout variant="warning" title="Không thể tải đề thi" role="alert">
          {detailQuery.error instanceof ApiError
            ? detailQuery.error.message
            : 'Không tìm thấy đề thi thuộc quyền quản lý của bạn.'}
        </LabCallout>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-12">
      {/* Top Bar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <Button asChild variant="ghost" size="sm" className="-ml-2.5">
            <Link to="/admin/exams">
              <ArrowLeft className="h-4 w-4" strokeWidth={1.6} />
              <span>Quay lại danh sách đề thi</span>
            </Link>
          </Button>
          <h1 className="text-xl font-bold tracking-tight text-ink sm:text-2xl">
            {isEditMode
              ? isLocked
                ? 'Xem đề thi (Chế độ chỉ đọc)'
                : 'Chỉnh sửa đề thi'
              : 'Tạo đề thi mới'}
          </h1>
        </div>

        {!isLocked ? (
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={saveMutation.isPending}
              onClick={() => buildPayloadAndSubmit(false)}
            >
              {saveMutation.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.6} />
              ) : (
                <Save className="h-4 w-4" strokeWidth={1.6} />
              )}
              <span>Lưu bản nháp</span>
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={saveMutation.isPending || questions.length === 0}
              onClick={() => buildPayloadAndSubmit(true)}
            >
              {saveMutation.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.6} />
              ) : (
                <Send className="h-4 w-4" strokeWidth={1.6} />
              )}
              <span>Lưu & Xuất bản</span>
            </Button>
          </div>
        ) : null}
      </div>

      {/* Locked Exam Notice */}
      {isLocked ? (
        <LabCallout variant="warning" title="Đề thi đang bị khóa chỉnh sửa" role="status">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm">
              Đề thi này đã được xuất bản hoặc đã có học sinh làm bài (
              <strong className="font-mono">{detailQuery.data?.attempt_count ?? 0}</strong> lượt),
              nên hệ thống khóa chỉnh sửa trực tiếp để bảo toàn lịch sử chấm điểm.
            </p>
            <Button
              type="button"
              size="sm"
              className="shrink-0"
              disabled={duplicateMutation.isPending}
              onClick={() => duplicateMutation.mutate()}
            >
              {duplicateMutation.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.6} />
              ) : (
                <Copy className="h-4 w-4" strokeWidth={1.6} />
              )}
              <span>Nhân bản thành bản nháp để sửa</span>
            </Button>
          </div>
        </LabCallout>
      ) : null}

      {formError ? (
        <LabCallout variant="warning" title="Vui lòng kiểm tra lại thông tin đề thi" role="alert">
          {formError}
        </LabCallout>
      ) : null}

      {saveSuccess ? (
        <LabCallout variant="lavender" title="Cập nhật thành công" role="status">
          {saveSuccess}
        </LabCallout>
      ) : null}

      {/* Exam Metadata Card */}
      <Card flat>
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="text-base">Thông tin chung của đề thi</CardTitle>
              <CardDescription className="text-xs">
                Tổng điểm được tự động cộng từ điểm của từng câu hỏi bên dưới.
              </CardDescription>
            </div>
            <div className="flex items-center gap-2 font-mono text-xs tabular-nums">
              <Badge variant="lavender">{questions.length} câu hỏi</Badge>
              <Badge variant="default">Tổng {totalPoints} điểm</Badge>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <fieldset disabled={isLocked} className="grid gap-4 sm:grid-cols-12">
            <div className="space-y-1.5 sm:col-span-6">
              <Label htmlFor="exam-title">Tên đề thi</Label>
              <Input
                id="exam-title"
                placeholder="Ví dụ: Kiểm tra 15 phút Chương 1 — Cấu tạo nguyên tử"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
              />
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="exam-grade">Khối lớp</Label>
              <select
                id="exam-grade"
                value={gradeId}
                onChange={(e) => {
                  setGradeId(Number(e.target.value));
                  setChapterId('');
                }}
                className="flex h-11 w-full rounded-[var(--radius-control)] border border-border-strong bg-surface px-3 text-sm text-ink sm:h-10"
              >
                <option value={10}>Hóa học 10</option>
                <option value={11}>Hóa học 11</option>
                <option value={12}>Hóa học 12</option>
              </select>
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="exam-category">Phân loại</Label>
              <select
                id="exam-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as AdminExamCategory)}
                className="flex h-11 w-full rounded-[var(--radius-control)] border border-border-strong bg-surface px-3 text-sm text-ink sm:h-10"
              >
                <option value="practice">Luyện tập</option>
                <option value="chapter_test">Kiểm tra chương</option>
                <option value="semester">Ôn thi học kỳ</option>
                <option value="thpt_mock">Thi thử THPT</option>
              </select>
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="exam-duration">Thời gian (phút)</Label>
              <Input
                id="exam-duration"
                type="number"
                min={1}
                max={300}
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(e.target.value)}
                className="font-mono tabular-nums"
              />
            </div>

            <div className="space-y-1.5 sm:col-span-6">
              <Label htmlFor="exam-chapter">Gắn với chương học của bạn (tùy chọn)</Label>
              <select
                id="exam-chapter"
                value={chapterId}
                onChange={(e) => setChapterId(e.target.value)}
                className="flex h-11 w-full rounded-[var(--radius-control)] border border-border-strong bg-surface px-3 text-sm text-ink sm:h-10"
              >
                <option value="">Không gắn chương cụ thể</option>
                {(chaptersQuery.data ?? []).map((ch) => (
                  <option key={ch.id} value={ch.id}>
                    Chương {ch.order_index}: {ch.title}
                  </option>
                ))}
              </select>
            </div>
          </fieldset>
        </CardContent>
      </Card>

      {/* JSON Exam File Import Card */}
      {!isLocked ? (
        <Card flat>
          <CardHeader className="pb-3">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-1">
                <CardTitle className="flex items-center gap-2 text-base">
                  <FileJson className="h-4 w-4 text-primary" strokeWidth={1.6} />
                  <span>Nhập đề thi nhanh từ tệp JSON</span>
                </CardTitle>
                <CardDescription className="text-xs">
                  Hỗ trợ đầy đủ 3 định dạng: Trắc nghiệm (<code>mcq</code>), Đúng/Sai 4 ý (
                  <code>true_false_4</code>), Trả lời ngắn (<code>short_calc</code>). Lưu ý: tệp
                  PDF chỉ dùng cho mục <strong>Tài liệu / Đề cương</strong>, hệ thống không tự
                  động tách câu hỏi từ PDF.
                </CardDescription>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleDownloadSampleJson}
                >
                  <Download className="h-4 w-4" strokeWidth={1.6} />
                  <span>Tải tệp JSON mẫu</span>
                </Button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".json,application/json"
                  className="hidden"
                  onChange={handleJsonFilePick}
                />
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <Upload className="h-4 w-4" strokeWidth={1.6} />
                  <span>Chọn tệp .json</span>
                </Button>
              </div>
            </div>
          </CardHeader>

          {jsonErrors.length > 0 || jsonPreview ? (
            <CardContent className="pt-0">
              {jsonErrors.length > 0 ? (
                <LabCallout variant="warning" title="Tệp JSON chưa đúng định dạng" role="alert">
                  <ul className="list-disc space-y-1 pl-4 text-xs">
                    {jsonErrors.map((err, i) => (
                      <li key={i}>{err}</li>
                    ))}
                  </ul>
                </LabCallout>
              ) : null}

              {jsonPreview ? (
                <div className="rounded-[var(--radius-control)] border border-primary/30 bg-surface-lavender/40 p-4">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="space-y-1">
                      <p className="flex items-center gap-1.5 text-sm font-semibold text-ink">
                        <CheckCircle2 className="h-4 w-4 text-success" strokeWidth={1.8} />
                        <span>Đã kiểm tra hợp lệ: {jsonPreview.fileName}</span>
                      </p>
                      <p className="font-mono text-xs text-ink-muted tabular-nums">
                        {jsonPreview.questions.length} câu hỏi · Tổng {jsonPreview.totalPoints} điểm
                        ({jsonPreview.counts.mcq} trắc nghiệm, {jsonPreview.counts.true_false_4}{' '}
                        đúng/sai, {jsonPreview.counts.short_calc} tính toán)
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setJsonPreview(null)}
                      >
                        Hủy xem trước
                      </Button>
                      <Button type="button" size="sm" onClick={applyJsonPreview}>
                        Áp dụng vào trình soạn thảo
                      </Button>
                    </div>
                  </div>
                </div>
              ) : null}
            </CardContent>
          ) : null}
        </Card>
      ) : null}

      {/* Questions Builder Section */}
      <section className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-semibold text-ink">
              Danh sách câu hỏi ({questions.length})
            </h2>
            <p className="text-xs text-ink-muted">
              Hỗ trợ cú pháp công thức hóa học <code>$\ce&#123;H2SO4&#125;$</code> và toán học KaTeX.
            </p>
          </div>
          {!isLocked ? (
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => {
                  setPickerChapterId(chapterId || '');
                  setPickerTopic('');
                  setPickerType('');
                  setPickerDifficulty('');
                  setPickerSearch('');
                  setSelectedBankItems(new Map());
                  setPickerInsertMode('append');
                  setIsPickerOpen(true);
                }}
              >
                <Database className="h-4 w-4" strokeWidth={1.6} />
                <span>Chọn từ ngân hàng</span>
              </Button>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => {
                  setMatrixChapterId(chapterId || '');
                  setMatrixTopic('');
                  setMatrixError(null);
                  setMatrixSampledItems(null);
                  setMatrixInsertMode('append');
                  setIsMatrixOpen(true);
                }}
              >
                <Sparkles className="h-4 w-4" strokeWidth={1.6} />
                <span>Sinh đề theo ma trận</span>
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setQuestions((prev) => [...prev, createBlankQuestion('mcq')])}
              >
                <Plus className="h-4 w-4" strokeWidth={1.6} />
                <span>Trắc nghiệm</span>
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() =>
                  setQuestions((prev) => [...prev, createBlankQuestion('true_false_4')])
                }
              >
                <Plus className="h-4 w-4" strokeWidth={1.6} />
                <span>Đúng / Sai (4 ý)</span>
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() =>
                  setQuestions((prev) => [...prev, createBlankQuestion('short_calc')])
                }
              >
                <Plus className="h-4 w-4" strokeWidth={1.6} />
                <span>Trả lời ngắn</span>
              </Button>
            </div>
          ) : null}
        </div>

        {questions.map((q, idx) => {
          const isPreviewOpen = previewOpenIds.has(q.uid);
          const typeLabel = QUESTION_TYPE_LABELS[q.type];
          const isSavingThisToBank = savingBankUid === q.uid;
          const isSavedToBank = bankSavedUids.has(q.uid);

          return (
            <Card key={q.uid} flat>
              <CardHeader className="border-b border-border pb-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="lavender" className="font-mono tabular-nums">
                      Câu {String(idx + 1).padStart(2, '0')}
                    </Badge>
                    <Badge variant="outline">{typeLabel}</Badge>
                    {q.bank_item_id ? (
                      <Badge variant="pink">
                        <Link2 className="h-3 w-3" strokeWidth={1.6} />
                        <span>Từ ngân hàng</span>
                      </Badge>
                    ) : null}
                    {isLocked ? (
                      <Lock className="h-3.5 w-3.5 text-ink-muted" strokeWidth={1.6} />
                    ) : null}
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      disabled={saveToBankMutation.isPending}
                      onClick={() => saveToBankMutation.mutate({ q, idx })}
                    >
                      {isSavingThisToBank ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" strokeWidth={1.6} />
                      ) : isSavedToBank ? (
                        <CheckCircle2 className="h-3.5 w-3.5 text-success" strokeWidth={1.6} />
                      ) : (
                        <BookmarkPlus className="h-3.5 w-3.5" strokeWidth={1.6} />
                      )}
                      <span>{isSavedToBank ? 'Đã lưu ngân hàng' : 'Lưu vào ngân hàng'}</span>
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() =>
                        setPreviewOpenIds((prev) => {
                          const next = new Set(prev);
                          if (next.has(q.uid)) next.delete(q.uid);
                          else next.add(q.uid);
                          return next;
                        })
                      }
                    >
                      <Eye className="h-3.5 w-3.5" strokeWidth={1.6} />
                      <span>{isPreviewOpen ? 'Ẩn xem trước' : 'Xem trước công thức'}</span>
                    </Button>
                    {!isLocked ? (
                      <>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          disabled={idx === 0}
                          onClick={() => moveQuestion(idx, -1)}
                          aria-label={`Đưa câu ${idx + 1} lên trên`}
                        >
                          <ArrowUp className="h-3.5 w-3.5" strokeWidth={1.6} />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          disabled={idx === questions.length - 1}
                          onClick={() => moveQuestion(idx, 1)}
                          aria-label={`Đưa câu ${idx + 1} xuống dưới`}
                        >
                          <ArrowDown className="h-3.5 w-3.5" strokeWidth={1.6} />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => removeQuestion(q.uid)}
                          aria-label={`Xóa câu ${idx + 1}`}
                        >
                          <Trash2 className="h-3.5 w-3.5 text-danger" strokeWidth={1.6} />
                        </Button>
                      </>
                    ) : null}
                  </div>
                </div>
              </CardHeader>

              <CardContent className="space-y-4 pt-4">
                <fieldset disabled={isLocked} className="space-y-4">
                  {/* Difficulty + Points + Topic + Image URL */}
                  <div className="grid gap-3 sm:grid-cols-12">
                    <div className="space-y-1 sm:col-span-3">
                      <Label htmlFor={`diff-${q.uid}`}>Mức độ</Label>
                      <select
                        id={`diff-${q.uid}`}
                        value={q.difficulty}
                        onChange={(e) =>
                          updateQuestion(q.uid, (prev) => ({
                            ...prev,
                            difficulty: e.target.value as AdminQuestionDifficulty,
                          }))
                        }
                        className="flex h-10 w-full rounded-[var(--radius-control)] border border-border-strong bg-surface px-3 text-sm text-ink"
                      >
                        <option value="easy">Biết</option>
                        <option value="medium">Hiểu</option>
                        <option value="hard">Vận dụng</option>
                        <option value="expert">Vận dụng cao</option>
                      </select>
                    </div>
                    <div className="space-y-1 sm:col-span-2">
                      <Label htmlFor={`pts-${q.uid}`}>Điểm</Label>
                      <Input
                        id={`pts-${q.uid}`}
                        type="number"
                        step="0.25"
                        min="0.1"
                        max="100"
                        value={q.points}
                        onChange={(e) =>
                          updateQuestion(
                            q.uid,
                            (prev) => ({ ...prev, points: e.target.value }),
                            { preserveBankLink: true },
                          )
                        }
                        className="font-mono tabular-nums"
                      />
                    </div>
                    <div className="space-y-1 sm:col-span-3">
                      <Label htmlFor={`topic-${q.uid}`}>Chuyên đề (tùy chọn)</Label>
                      <Input
                        id={`topic-${q.uid}`}
                        placeholder="Ví dụ: Cấu tạo nguyên tử"
                        value={q.topic}
                        onChange={(e) =>
                          updateQuestion(
                            q.uid,
                            (prev) => ({ ...prev, topic: e.target.value }),
                            { preserveBankLink: true },
                          )
                        }
                      />
                    </div>
                    <div className="space-y-1 sm:col-span-4">
                      <Label htmlFor={`img-${q.uid}`}>URL hình ảnh (tùy chọn)</Label>
                      <Input
                        id={`img-${q.uid}`}
                        type="url"
                        placeholder="https://..."
                        value={q.image_url}
                        onChange={(e) =>
                          updateQuestion(q.uid, (prev) => ({ ...prev, image_url: e.target.value }))
                        }
                      />
                    </div>
                  </div>

                  {/* Prompt */}
                  <div className="space-y-1.5">
                    <Label htmlFor={`prompt-${q.uid}`}>Nội dung câu hỏi</Label>
                    <textarea
                      id={`prompt-${q.uid}`}
                      rows={3}
                      placeholder="Nhập đề bài... Ví dụ: Cho $\ce{Fe}$ tác dụng với dung dịch $\ce{HCl}$ dư."
                      value={q.prompt_md}
                      onChange={(e) =>
                        updateQuestion(q.uid, (prev) => ({ ...prev, prompt_md: e.target.value }))
                      }
                      className="w-full rounded-[var(--radius-control)] border border-border-strong bg-surface px-3 py-2 text-sm text-ink focus:border-primary focus:outline-none"
                    />
                  </div>

                  {/* Live Chemistry & Image Preview */}
                  {isPreviewOpen ? (
                    <div className="space-y-2 rounded-[var(--radius-control)] border border-border bg-bg p-3.5 text-sm">
                      <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-muted">
                        Xem trước hiển thị hóa học
                      </p>
                      <div className="leading-relaxed text-ink">
                        {renderInlineChemistry(q.prompt_md || '(Chưa nhập nội dung câu hỏi)')}
                      </div>
                      {q.image_url.trim() && isValidHttpUrl(q.image_url) ? (
                        <img
                          src={q.image_url.trim()}
                          alt={`Hình minh họa câu ${idx + 1}`}
                          className="max-h-56 rounded-[var(--radius-control)] border border-border object-contain"
                        />
                      ) : null}
                    </div>
                  ) : null}

                  {/* MCQ Editor */}
                  {q.type === 'mcq' ? (
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between">
                        <Label>Các phương án trả lời (chọn đáp án đúng)</Label>
                        {!isLocked && q.options.length < 6 ? (
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() =>
                              updateQuestion(q.uid, (prev) => {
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
                        {q.options.map((opt, optIdx) => {
                          const isCorrect = q.correct_option === opt.id;
                          return (
                            <div key={opt.id} className="flex items-center gap-2">
                              <button
                                type="button"
                                disabled={isLocked}
                                onClick={() =>
                                  updateQuestion(q.uid, (prev) => ({
                                    ...prev,
                                    correct_option: opt.id,
                                  }))
                                }
                                className={cn(
                                  'flex h-10 w-10 shrink-0 items-center justify-center rounded-[var(--radius-control)] border font-mono text-xs font-bold transition-colors',
                                  isCorrect
                                    ? 'border-success bg-success-bg text-success'
                                    : 'border-border-strong bg-surface text-ink-muted hover:text-ink',
                                )}
                                title={`Đặt ${opt.id} là đáp án đúng`}
                                aria-label={`Đặt phương án ${opt.id} là đáp án đúng`}
                              >
                                {opt.id}
                              </button>
                              <Input
                                placeholder={`Nội dung phương án ${opt.id}...`}
                                value={opt.text_md}
                                onChange={(e) =>
                                  updateQuestion(q.uid, (prev) => ({
                                    ...prev,
                                    options: prev.options.map((o, i) =>
                                      i === optIdx ? { ...o, text_md: e.target.value } : o,
                                    ),
                                  }))
                                }
                              />
                              {!isLocked && q.options.length > 2 ? (
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="sm"
                                  onClick={() =>
                                    updateQuestion(q.uid, (prev) => {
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

                  {/* True / False 4 Editor */}
                  {q.type === 'true_false_4' ? (
                    <div className="space-y-2.5">
                      <Label>4 mệnh đề Đúng / Sai (chấm điểm từng phần chuẩn GDPT 2018)</Label>
                      <div className="space-y-2">
                        {q.statements.map((stmt) => {
                          const ansVal = q.tf_answers[stmt.id];
                          return (
                            <div
                              key={stmt.id}
                              className="flex flex-col gap-2 sm:flex-row sm:items-center"
                            >
                              <span className="w-7 shrink-0 font-mono text-xs font-semibold text-primary">
                                {stmt.id})
                              </span>
                              <Input
                                placeholder={`Nhập mệnh đề ${stmt.id})...`}
                                value={stmt.text_md}
                                onChange={(e) =>
                                  updateQuestion(q.uid, (prev) => ({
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
                                    disabled={isLocked}
                                    onClick={() =>
                                      updateQuestion(q.uid, (prev) => ({
                                        ...prev,
                                        tf_answers: { ...prev.tf_answers, [stmt.id]: choice.val },
                                      }))
                                    }
                                    className={cn(
                                      'h-10 min-w-[64px] rounded-[var(--radius-control)] border px-3 text-xs font-semibold transition-colors',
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
                    </div>
                  ) : null}

                  {/* Short Calculation Editor */}
                  {q.type === 'short_calc' ? (
                    <div className="grid gap-3 sm:grid-cols-3">
                      <div className="space-y-1">
                        <Label htmlFor={`exp-${q.uid}`}>Đáp án số chuẩn</Label>
                        <Input
                          id={`exp-${q.uid}`}
                          type="text"
                          inputMode="decimal"
                          placeholder="Ví dụ: 2.479"
                          className="font-mono tabular-nums"
                          value={q.expected_value}
                          onChange={(e) =>
                            updateQuestion(q.uid, (prev) => ({
                              ...prev,
                              expected_value: e.target.value,
                            }))
                          }
                        />
                      </div>
                      <div className="space-y-1">
                        <Label htmlFor={`tol-${q.uid}`}>Sai số cho phép (±)</Label>
                        <Input
                          id={`tol-${q.uid}`}
                          type="text"
                          inputMode="decimal"
                          placeholder="0.01"
                          className="font-mono tabular-nums"
                          value={q.tolerance}
                          onChange={(e) =>
                            updateQuestion(q.uid, (prev) => ({
                              ...prev,
                              tolerance: e.target.value,
                            }))
                          }
                        />
                      </div>
                      <div className="space-y-1">
                        <Label htmlFor={`unit-${q.uid}`}>Đơn vị (tùy chọn)</Label>
                        <Input
                          id={`unit-${q.uid}`}
                          placeholder="Ví dụ: g, mol, L, %"
                          value={q.unit}
                          onChange={(e) =>
                            updateQuestion(q.uid, (prev) => ({ ...prev, unit: e.target.value }))
                          }
                        />
                      </div>
                    </div>
                  ) : null}

                  {/* Explanation */}
                  <div className="space-y-1.5">
                    <Label htmlFor={`expl-${q.uid}`}>
                      Lời giải chi tiết (tùy chọn — chỉ mở sau khi học sinh nộp bài)
                    </Label>
                    <textarea
                      id={`expl-${q.uid}`}
                      rows={2}
                      placeholder="Giải thích các bước tính toán hoặc phương trình hóa học..."
                      value={q.explanation_md}
                      onChange={(e) =>
                        updateQuestion(q.uid, (prev) => ({
                          ...prev,
                          explanation_md: e.target.value,
                        }))
                      }
                      className="w-full rounded-[var(--radius-control)] border border-border-strong bg-surface px-3 py-2 text-sm text-ink focus:border-primary focus:outline-none"
                    />
                  </div>
                </fieldset>
              </CardContent>
            </Card>
          );
        })}
      </section>

      {/* Native <dialog>: Pick Questions from Bank */}
      <dialog
        ref={pickerDialogRef}
        aria-labelledby="exam-bank-picker-title"
        onCancel={(e) => {
          e.preventDefault();
          setIsPickerOpen(false);
        }}
        className="m-auto max-h-[90vh] w-[min(95vw,60rem)] overflow-hidden rounded-[var(--radius-card)] border border-border-strong bg-surface p-0 text-ink shadow-xl backdrop:bg-ink/35 backdrop:backdrop-blur-[2px]"
      >
        <div className="flex max-h-[90vh] flex-col">
          <div className="flex items-center justify-between border-b border-border px-5 py-4">
            <div>
              <h2 id="exam-bank-picker-title" className="text-base font-bold text-ink">
                Chọn câu hỏi từ ngân hàng — Hóa học {gradeId}
              </h2>
              <p className="text-xs text-ink-muted">
                Câu hỏi được sao chép vào đề thi dưới dạng bản chụp độc lập để bảo toàn lịch sử chấm
                điểm.
              </p>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setIsPickerOpen(false)}
              aria-label="Đóng hộp thoại chọn từ ngân hàng"
            >
              <X className="h-4 w-4" strokeWidth={1.6} />
            </Button>
          </div>

          <div className="space-y-3 border-b border-border bg-bg/50 px-5 py-3">
            <div className="grid gap-2.5 sm:grid-cols-12">
              <div className="sm:col-span-3">
                <select
                  aria-label="Lọc theo chương"
                  value={pickerChapterId}
                  onChange={(e) => setPickerChapterId(e.target.value)}
                  className="h-9 w-full rounded-[var(--radius-control)] border border-border-strong bg-surface px-2.5 text-xs text-ink"
                >
                  <option value="">Tất cả chương Hóa {gradeId}</option>
                  {(chaptersQuery.data ?? []).map((ch) => (
                    <option key={ch.id} value={ch.id}>
                      C{ch.order_index}: {ch.title}
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-3">
                <select
                  aria-label="Lọc theo chuyên đề"
                  value={pickerTopic}
                  onChange={(e) => setPickerTopic(e.target.value)}
                  className="h-9 w-full rounded-[var(--radius-control)] border border-border-strong bg-surface px-2.5 text-xs text-ink"
                >
                  <option value="">Tất cả chuyên đề</option>
                  {(pickerBankQuery.data?.topics ?? []).map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-2">
                <select
                  aria-label="Lọc theo dạng"
                  value={pickerType}
                  onChange={(e) => setPickerType(e.target.value as AdminQuestionType | '')}
                  className="h-9 w-full rounded-[var(--radius-control)] border border-border-strong bg-surface px-2.5 text-xs text-ink"
                >
                  <option value="">Tất cả dạng</option>
                  <option value="mcq">Trắc nghiệm</option>
                  <option value="true_false_4">Đúng / Sai</option>
                  <option value="short_calc">Trả lời ngắn</option>
                </select>
              </div>
              <div className="sm:col-span-2">
                <select
                  aria-label="Lọc theo mức độ"
                  value={pickerDifficulty}
                  onChange={(e) =>
                    setPickerDifficulty(e.target.value as AdminQuestionDifficulty | '')
                  }
                  className="h-9 w-full rounded-[var(--radius-control)] border border-border-strong bg-surface px-2.5 text-xs text-ink"
                >
                  <option value="">Tất cả mức độ</option>
                  <option value="easy">Biết</option>
                  <option value="medium">Hiểu</option>
                  <option value="hard">Vận dụng</option>
                  <option value="expert">Vận dụng cao</option>
                </select>
              </div>
              <search className="sm:col-span-2">
                <div className="relative">
                  <Search
                    className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted"
                    strokeWidth={1.6}
                  />
                  <Input
                    type="search"
                    aria-label="Tìm câu hỏi trong ngân hàng"
                    placeholder="Tìm nhanh..."
                    value={pickerSearch}
                    onChange={(e) => setPickerSearch(e.target.value)}
                    className="h-9 pl-8 text-xs"
                  />
                </div>
              </search>
            </div>
          </div>

          <div className="flex-1 space-y-2 overflow-y-auto p-5">
            {pickerBankQuery.isPending ? (
              <div className="flex items-center justify-center py-12 text-ink-muted">
                <Loader2 className="mr-2 h-4 w-4 animate-spin text-primary" strokeWidth={1.6} />
                <span className="text-sm">Đang tải ngân hàng câu hỏi...</span>
              </div>
            ) : pickerBankQuery.isError ? (
              <LabCallout variant="warning" title="Không thể tải ngân hàng câu hỏi" role="alert">
                {pickerBankQuery.error instanceof ApiError
                  ? pickerBankQuery.error.message
                  : 'Đã xảy ra lỗi khi tải ngân hàng.'}
              </LabCallout>
            ) : (pickerBankQuery.data?.items.length ?? 0) === 0 ? (
              <p className="py-10 text-center text-sm text-ink-muted">
                Không có câu hỏi Hóa {gradeId} nào khớp bộ lọc hiện tại.
              </p>
            ) : (
              pickerBankQuery.data.items.map((item) => {
                const checked = selectedBankItems.has(item.id);
                const alreadyInExam = existingLinkedBankIds.includes(item.id);
                const promptMd =
                  typeof item.content_json?.prompt_md === 'string'
                    ? item.content_json.prompt_md
                    : '';

                return (
                  <label
                    key={item.id}
                    className={cn(
                      'flex cursor-pointer items-start gap-3 rounded-[var(--radius-control)] border p-3 transition-colors',
                      checked
                        ? 'border-primary bg-surface-lavender/40'
                        : 'border-border bg-surface hover:bg-bg',
                    )}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() =>
                        setSelectedBankItems((prev) => {
                          const next = new Map(prev);
                          if (next.has(item.id)) next.delete(item.id);
                          else next.set(item.id, item);
                          return next;
                        })
                      }
                      className="mt-1 h-4 w-4 accent-primary"
                    />
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge variant="lavender">{DIFFICULTY_LABELS[item.difficulty]}</Badge>
                        <Badge variant="outline">{QUESTION_TYPE_LABELS[item.type]}</Badge>
                        <Badge variant="pink">{item.topic}</Badge>
                        <span className="font-mono text-xs text-ink-muted">
                          {item.default_points} điểm
                        </span>
                        {alreadyInExam ? (
                          <Badge variant="warning">Đã có trong đề</Badge>
                        ) : null}
                      </div>
                      <div className="text-sm text-ink">{renderInlineChemistry(promptMd)}</div>
                    </div>
                  </label>
                );
              })
            )}
          </div>

          <div className="space-y-3 border-t border-border bg-bg/60 px-5 py-3.5">
            <fieldset className="flex flex-wrap items-center gap-4 text-xs">
              <legend className="sr-only">Chế độ chèn câu hỏi</legend>
              <label className="inline-flex cursor-pointer items-center gap-1.5 font-medium text-ink">
                <input
                  type="radio"
                  name="picker-insert-mode"
                  value="append"
                  checked={pickerInsertMode === 'append'}
                  onChange={() => setPickerInsertMode('append')}
                  className="accent-primary"
                />
                <span>Thêm vào cuối đề (giữ {questions.length} câu hiện tại)</span>
              </label>
              <label className="inline-flex cursor-pointer items-center gap-1.5 font-medium text-danger">
                <input
                  type="radio"
                  name="picker-insert-mode"
                  value="replace"
                  checked={pickerInsertMode === 'replace'}
                  onChange={() => setPickerInsertMode('replace')}
                  className="accent-danger"
                />
                <span>Thay thế toàn bộ {questions.length} câu hỏi hiện tại</span>
              </label>
            </fieldset>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-xs text-ink-muted tabular-nums">
                Đã chọn {selectedBankItems.size} câu hỏi
              </span>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setIsPickerOpen(false)}
                >
                  Hủy
                </Button>
                <Button
                  type="button"
                  size="sm"
                  disabled={selectedBankItems.size === 0}
                  onClick={handleConfirmBankPicker}
                >
                  {pickerInsertMode === 'replace'
                    ? `Thay thế bằng ${selectedBankItems.size} câu đã chọn`
                    : `Thêm ${selectedBankItems.size} câu vào đề`}
                </Button>
              </div>
            </div>
          </div>
        </div>
      </dialog>

      {/* Native <dialog>: Matrix Random Sampler */}
      <dialog
        ref={matrixDialogRef}
        aria-labelledby="exam-matrix-title"
        onCancel={(e) => {
          e.preventDefault();
          if (!matrixSampleMutation.isPending) setIsMatrixOpen(false);
        }}
        className="m-auto max-h-[90vh] w-[min(94vw,46rem)] overflow-hidden rounded-[var(--radius-card)] border border-border-strong bg-surface p-0 text-ink shadow-xl backdrop:bg-ink/35 backdrop:backdrop-blur-[2px]"
      >
        <div className="flex max-h-[90vh] flex-col">
          <div className="flex items-center justify-between border-b border-border px-5 py-4">
            <div>
              <h2 id="exam-matrix-title" className="text-base font-bold text-ink">
                Sinh câu hỏi ngẫu nhiên theo ma trận — Hóa học {gradeId}
              </h2>
              <p className="text-xs text-ink-muted">
                Chọn ngẫu nhiên không lặp theo 3 mức độ: Biết, Hiểu và Vận dụng (gộp Vận dụng & Vận
                dụng cao).
              </p>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={matrixSampleMutation.isPending}
              onClick={() => setIsMatrixOpen(false)}
              aria-label="Đóng hộp thoại sinh theo ma trận"
            >
              <X className="h-4 w-4" strokeWidth={1.6} />
            </Button>
          </div>

          <div className="flex-1 space-y-4 overflow-y-auto p-5">
            <form onSubmit={handleRunMatrixSample} className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label htmlFor="mtx-chapter">Lọc theo chương (tùy chọn)</Label>
                  <select
                    id="mtx-chapter"
                    value={matrixChapterId}
                    onChange={(e) => setMatrixChapterId(e.target.value)}
                    className="h-10 w-full rounded-[var(--radius-control)] border border-border-strong bg-surface px-3 text-sm text-ink"
                  >
                    <option value="">Tất cả chương Hóa {gradeId}</option>
                    {(chaptersQuery.data ?? []).map((ch) => (
                      <option key={ch.id} value={ch.id}>
                        Chương {ch.order_index}: {ch.title}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <Label htmlFor="mtx-topic">Lọc theo chuyên đề (tùy chọn)</Label>
                  <select
                    id="mtx-topic"
                    value={matrixTopic}
                    onChange={(e) => setMatrixTopic(e.target.value)}
                    className="h-10 w-full rounded-[var(--radius-control)] border border-border-strong bg-surface px-3 text-sm text-ink"
                  >
                    <option value="">Tất cả chuyên đề Hóa {gradeId}</option>
                    {(matrixTopicsQuery.data?.topics ?? []).map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <div className="space-y-1">
                  <Label htmlFor="mtx-know">Số câu Biết</Label>
                  <Input
                    id="mtx-know"
                    type="number"
                    min={0}
                    max={50}
                    value={matrixKnowCount}
                    onChange={(e) => setMatrixKnowCount(e.target.value)}
                    className="font-mono tabular-nums"
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="mtx-understand">Số câu Hiểu</Label>
                  <Input
                    id="mtx-understand"
                    type="number"
                    min={0}
                    max={50}
                    value={matrixUnderstandCount}
                    onChange={(e) => setMatrixUnderstandCount(e.target.value)}
                    className="font-mono tabular-nums"
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="mtx-apply">Số câu Vận dụng</Label>
                  <Input
                    id="mtx-apply"
                    type="number"
                    min={0}
                    max={50}
                    value={matrixApplyCount}
                    onChange={(e) => setMatrixApplyCount(e.target.value)}
                    className="font-mono tabular-nums"
                  />
                </div>
              </div>

              <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-ink">
                <input
                  type="checkbox"
                  checked={matrixExcludeExisting}
                  onChange={(e) => setMatrixExcludeExisting(e.target.checked)}
                  className="h-4 w-4 accent-primary"
                />
                <span>
                  Loại trừ các câu ngân hàng đã có trong đề hiện tại ({existingLinkedBankIds.length}{' '}
                  câu)
                </span>
              </label>

              <div>
                <Button type="submit" variant="secondary" size="sm" disabled={matrixSampleMutation.isPending}>
                  {matrixSampleMutation.isPending ? (
                    <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.6} />
                  ) : (
                    <Sparkles className="h-4 w-4" strokeWidth={1.6} />
                  )}
                  <span>Lấy mẫu ngẫu nhiên từ ngân hàng</span>
                </Button>
              </div>
            </form>

            {matrixError ? (
              <LabCallout variant="warning" title="Không đủ câu hỏi theo ma trận" role="alert">
                {matrixError}
              </LabCallout>
            ) : null}

            {matrixSampledItems ? (
              <div className="space-y-2.5 rounded-[var(--radius-control)] border border-primary/30 bg-surface-lavender/35 p-4">
                <p className="flex items-center gap-1.5 text-sm font-semibold text-ink">
                  <CheckCircle2 className="h-4 w-4 text-success" strokeWidth={1.8} />
                  <span>Đã sinh ngẫu nhiên {matrixSampledItems.length} câu hỏi hợp lệ</span>
                </p>
                <ul className="max-h-52 space-y-1.5 overflow-y-auto text-xs">
                  {matrixSampledItems.map((item, idx) => {
                    const promptMd =
                      typeof item.content_json?.prompt_md === 'string'
                        ? item.content_json.prompt_md
                        : '';
                    return (
                      <li
                        key={item.id}
                        className="rounded-[var(--radius-control)] border border-border bg-surface px-3 py-2"
                      >
                        <div className="mb-1 flex flex-wrap items-center gap-1.5">
                          <span className="font-mono font-semibold text-primary">#{idx + 1}</span>
                          <Badge variant="lavender">{DIFFICULTY_LABELS[item.difficulty]}</Badge>
                          <Badge variant="outline">{item.topic}</Badge>
                        </div>
                        <div className="line-clamp-2 text-ink">
                          {renderInlineChemistry(promptMd)}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ) : null}
          </div>

          <div className="space-y-3 border-t border-border bg-bg/60 px-5 py-3.5">
            <fieldset className="flex flex-wrap items-center gap-4 text-xs">
              <legend className="sr-only">Chế độ chèn câu hỏi sinh theo ma trận</legend>
              <label className="inline-flex cursor-pointer items-center gap-1.5 font-medium text-ink">
                <input
                  type="radio"
                  name="matrix-insert-mode"
                  value="append"
                  checked={matrixInsertMode === 'append'}
                  onChange={() => setMatrixInsertMode('append')}
                  className="accent-primary"
                />
                <span>Thêm vào cuối đề (giữ {questions.length} câu hiện tại)</span>
              </label>
              <label className="inline-flex cursor-pointer items-center gap-1.5 font-medium text-danger">
                <input
                  type="radio"
                  name="matrix-insert-mode"
                  value="replace"
                  checked={matrixInsertMode === 'replace'}
                  onChange={() => setMatrixInsertMode('replace')}
                  className="accent-danger"
                />
                <span>Thay thế toàn bộ {questions.length} câu hỏi hiện tại</span>
              </label>
            </fieldset>

            <div className="flex items-center justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setIsMatrixOpen(false)}
              >
                Đóng
              </Button>
              <Button
                type="button"
                size="sm"
                disabled={!matrixSampledItems || matrixSampledItems.length === 0}
                onClick={handleConfirmMatrixSample}
              >
                {matrixInsertMode === 'replace'
                  ? `Thay thế toàn bộ bằng ${matrixSampledItems?.length ?? 0} câu`
                  : `Thêm ${matrixSampledItems?.length ?? 0} câu vào cuối đề`}
              </Button>
            </div>
          </div>
        </div>
      </dialog>
    </div>
  );
}
