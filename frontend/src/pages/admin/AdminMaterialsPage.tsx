import { type ChangeEvent, type FormEvent, useMemo, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowDown,
  ArrowUp,
  BookMarked,
  CheckCircle2,
  Download,
  Eye,
  EyeOff,
  FileText,
  FileUp,
  Loader2,
  Map as MapIcon,
  Pencil,
  Plus,
  RefreshCw,
  Save,
  ScrollText,
  Send,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { fetchAdminLessons } from '@/api/adminCms.api';
import { ApiError } from '@/api/httpClient';
import {
  MAX_PDF_BYTES,
  createAdminMaterial,
  deleteAdminMaterial,
  downloadBase64Pdf,
  fetchAdminMaterialDetail,
  fetchAdminMaterialFile,
  fetchAdminMaterials,
  formatFileSize,
  publishAdminMaterial,
  updateAdminMaterial,
  type AdminMaterialDetail,
  type MaterialKind,
  type MaterialPdfUpload,
} from '@/api/materials.api';
import { ChemMarkdown } from '@/components/chemistry/ChemMarkdown';
import { LabCallout } from '@/components/chemistry/LabCallout';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';

interface DraftStep {
  key: string;
  title: string;
  summary: string;
  lesson_id: string;
}

const KIND_META: Record<
  MaterialKind,
  { label: string; badgeVariant: 'lavender' | 'pink' | 'outline'; Icon: typeof MapIcon }
> = {
  roadmap: { label: 'Lộ trình học', badgeVariant: 'lavender', Icon: MapIcon },
  curriculum: { label: 'Giáo trình', badgeVariant: 'pink', Icon: BookMarked },
  outline: { label: 'Đề cương', badgeVariant: 'outline', Icon: ScrollText },
};

const GRADES = [
  { id: 10 as const, label: 'Hóa học 10', badgeVariant: 'grade10' as const },
  { id: 11 as const, label: 'Hóa học 11', badgeVariant: 'grade11' as const },
  { id: 12 as const, label: 'Hóa học 12', badgeVariant: 'grade12' as const },
];

function gradeBadgeVariant(gradeId: number): 'grade10' | 'grade11' | 'grade12' {
  if (gradeId === 10) return 'grade10';
  if (gradeId === 11) return 'grade11';
  return 'grade12';
}

function createEmptyStep(index: number): DraftStep {
  return {
    key: `step-${Date.now()}-${index}-${Math.random().toString(36).slice(2, 7)}`,
    title: '',
    summary: '',
    lesson_id: '',
  };
}

function readFileAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = result.indexOf(',');
      if (commaIdx === -1) {
        reject(new Error('Không thể đọc dữ liệu tệp PDF.'));
        return;
      }
      resolve(result.slice(commaIdx + 1));
    };
    reader.onerror = () => reject(new Error('Không thể đọc tệp đã chọn.'));
    reader.readAsDataURL(file);
  });
}

function readFileAsText(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
    reader.onerror = () => reject(new Error('Không thể đọc tệp văn bản.'));
    reader.readAsText(file, 'utf-8');
  });
}

export default function AdminMaterialsPage() {
  const queryClient = useQueryClient();

  // List filters
  const [gradeFilter, setGradeFilter] = useState<number | undefined>(undefined);
  const [kindFilter, setKindFilter] = useState<MaterialKind | undefined>(undefined);

  // Editor panel state
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [loadingDetailId, setLoadingDetailId] = useState<string | null>(null);

  const [kind, setKind] = useState<MaterialKind>('roadmap');
  const [gradeId, setGradeId] = useState<10 | 11 | 12>(10);
  const [title, setTitle] = useState('');
  const [summary, setSummary] = useState('');
  const [bodyMd, setBodyMd] = useState('');
  const [steps, setSteps] = useState<DraftStep[]>([]);
  const [existingPdf, setExistingPdf] = useState<{ filename: string; size_bytes: number } | null>(
    null,
  );
  const [pendingPdf, setPendingPdf] = useState<{
    upload: MaterialPdfUpload;
    size_bytes: number;
  } | null>(null);
  const [removePdf, setRemovePdf] = useState(false);
  const [showPreview, setShowPreview] = useState(false);

  // Feedback & row actions
  const [formError, setFormError] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  const pdfInputRef = useRef<HTMLInputElement | null>(null);
  const mdInputRef = useRef<HTMLInputElement | null>(null);

  const materialsQuery = useQuery({
    queryKey: ['admin', 'materials', gradeFilter ?? 'all', kindFilter ?? 'all'],
    queryFn: () => fetchAdminMaterials({ grade: gradeFilter, kind: kindFilter }),
  });

  const lessonsQuery = useQuery({
    queryKey: ['admin', 'lessons', 'all-for-roadmap'],
    queryFn: () => fetchAdminLessons({ status: 'all' }),
    enabled: editorOpen,
  });

  const sortedLessons = useMemo(() => {
    const items = lessonsQuery.data ?? [];
    return [...items].sort((a, b) => {
      if (a.grade_id === gradeId && b.grade_id !== gradeId) return -1;
      if (b.grade_id === gradeId && a.grade_id !== gradeId) return 1;
      return a.grade_id - b.grade_id || a.order_index - b.order_index;
    });
  }, [lessonsQuery.data, gradeId]);

  const resetForm = () => {
    setEditingId(null);
    setKind('roadmap');
    setGradeId(10);
    setTitle('');
    setSummary('');
    setBodyMd('');
    setSteps([]);
    setExistingPdf(null);
    setPendingPdf(null);
    setRemovePdf(false);
    setShowPreview(false);
    setFormError(null);
    if (pdfInputRef.current) pdfInputRef.current.value = '';
    if (mdInputRef.current) mdInputRef.current.value = '';
  };

  const openCreateForm = () => {
    resetForm();
    if (gradeFilter === 10 || gradeFilter === 11 || gradeFilter === 12) {
      setGradeId(gradeFilter);
    }
    if (kindFilter) {
      setKind(kindFilter);
    }
    setActionNotice(null);
    setActionError(null);
    setEditorOpen(true);
  };

  const populateFormFromDetail = (detail: AdminMaterialDetail) => {
    setEditingId(detail.id);
    setKind(detail.kind);
    setGradeId((detail.grade_id === 11 ? 11 : detail.grade_id === 12 ? 12 : 10) as 10 | 11 | 12);
    setTitle(detail.title);
    setSummary(detail.summary ?? '');
    setBodyMd(detail.body_md ?? '');
    setSteps(
      detail.roadmap_steps.map((s, idx) => ({
        key: `loaded-${idx}-${s.order_index}`,
        title: s.title,
        summary: s.summary ?? '',
        lesson_id: s.lesson_id ?? '',
      })),
    );
    setExistingPdf(
      detail.has_pdf && detail.pdf_filename
        ? { filename: detail.pdf_filename, size_bytes: detail.pdf_size_bytes ?? 0 }
        : null,
    );
    setPendingPdf(null);
    setRemovePdf(false);
    setShowPreview(false);
    setFormError(null);
    if (pdfInputRef.current) pdfInputRef.current.value = '';
    setEditorOpen(true);
  };

  const handleOpenEdit = async (id: string) => {
    setActionError(null);
    setActionNotice(null);
    setLoadingDetailId(id);
    try {
      const detail = await fetchAdminMaterialDetail(id);
      populateFormFromDetail(detail);
    } catch (err) {
      setActionError(
        err instanceof ApiError ? err.message : 'Không thể tải chi tiết tài liệu để chỉnh sửa.',
      );
    } finally {
      setLoadingDetailId(null);
    }
  };

  const saveMutation = useMutation({
    mutationFn: async (publishFlag: boolean) => {
      const cleanedTitle = title.trim();
      if (cleanedTitle.length < 2) {
        throw new Error('Tiêu đề tài liệu phải có ít nhất 2 ký tự.');
      }

      const normalizedSteps = steps
        .map((step, idx) => ({
          order_index: idx + 1,
          title: step.title.trim(),
          summary: step.summary.trim() || null,
          lesson_id: step.lesson_id || null,
        }))
        .filter((step) => step.title.length > 0);

      const hasExistingPdfAfterEdit = Boolean(existingPdf) && !removePdf;
      const hasAnyPdf = Boolean(pendingPdf) || hasExistingPdfAfterEdit;
      const hasBody = bodyMd.trim().length > 0;
      const hasSteps = normalizedSteps.length > 0;

      if (!hasBody && !hasSteps && !hasAnyPdf) {
        throw new Error(
          'Vui lòng nhập nội dung Markdown, thêm ít nhất 1 bước lộ trình hoặc tải lên tệp PDF.',
        );
      }

      if (editingId) {
        return updateAdminMaterial(editingId, {
          kind,
          grade_id: gradeId,
          title: cleanedTitle,
          summary: summary.trim() || null,
          body_md: bodyMd.trim() ? bodyMd : null,
          roadmap_steps: normalizedSteps,
          ...(pendingPdf ? { pdf_upload: pendingPdf.upload } : {}),
          ...(removePdf && !pendingPdf ? { remove_pdf: true } : {}),
          is_published: publishFlag,
        });
      }

      return createAdminMaterial({
        kind,
        grade_id: gradeId,
        title: cleanedTitle,
        summary: summary.trim() || null,
        body_md: bodyMd.trim() ? bodyMd : null,
        roadmap_steps: normalizedSteps.length > 0 ? normalizedSteps : null,
        pdf_upload: pendingPdf?.upload ?? null,
        is_published: publishFlag,
      });
    },
    onSuccess: (saved) => {
      setFormError(null);
      setActionError(null);
      setActionNotice(
        saved.is_published
          ? `Đã lưu và xuất bản "${saved.title}".`
          : `Đã lưu bản nháp "${saved.title}".`,
      );
      setEditorOpen(false);
      resetForm();
      void queryClient.invalidateQueries({ queryKey: ['admin', 'materials'] });
    },
    onError: (err) => {
      setFormError(
        err instanceof ApiError
          ? err.message
          : err instanceof Error
            ? err.message
            : 'Không thể lưu tài liệu.',
      );
    },
  });

  const publishMutation = useMutation({
    mutationFn: ({ id, isPublished }: { id: string; isPublished: boolean }) =>
      publishAdminMaterial(id, isPublished),
    onSuccess: (updated) => {
      setActionError(null);
      setActionNotice(
        updated.is_published
          ? 'Tài liệu đã được xuất bản tới học sinh.'
          : 'Tài liệu đã chuyển về trạng thái bản nháp.',
      );
      void queryClient.invalidateQueries({ queryKey: ['admin', 'materials'] });
    },
    onError: (err) => {
      setActionError(err instanceof ApiError ? err.message : 'Không thể đổi trạng thái xuất bản.');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: deleteAdminMaterial,
    onSuccess: (_res, deletedId) => {
      setConfirmDeleteId(null);
      if (editingId === deletedId) {
        setEditorOpen(false);
        resetForm();
      }
      setActionError(null);
      setActionNotice('Đã xóa tài liệu cùng tệp PDF đính kèm.');
      void queryClient.invalidateQueries({ queryKey: ['admin', 'materials'] });
    },
    onError: (err) => {
      setActionError(err instanceof ApiError ? err.message : 'Không thể xóa tài liệu.');
    },
  });

  const handleDownloadPdf = async (id: string) => {
    setActionError(null);
    setDownloadingId(id);
    try {
      const file = await fetchAdminMaterialFile(id);
      downloadBase64Pdf(file.filename, file.base64);
    } catch (err) {
      setActionError(err instanceof ApiError ? err.message : 'Không thể tải tệp PDF.');
    } finally {
      setDownloadingId(null);
    }
  };

  const handleSelectPdfFile = async (event: ChangeEvent<HTMLInputElement>) => {
    setFormError(null);
    const file = event.target.files?.[0];
    if (!file) return;

    const isPdfName = file.name.toLowerCase().endsWith('.pdf');
    const isPdfMime = file.type === '' || file.type === 'application/pdf';
    if (!isPdfName || !isPdfMime) {
      setFormError('Vui lòng chỉ chọn tệp có định dạng .pdf.');
      event.target.value = '';
      return;
    }

    if (file.size <= 0) {
      setFormError('Tệp PDF được chọn đang rỗng.');
      event.target.value = '';
      return;
    }

    if (file.size > MAX_PDF_BYTES) {
      setFormError('Tệp PDF vượt quá giới hạn tối đa 10 MB. Vui lòng nén tệp trước khi tải lên.');
      event.target.value = '';
      return;
    }

    try {
      const base64 = await readFileAsBase64(file);
      setPendingPdf({
        upload: {
          filename: file.name,
          content_type: 'application/pdf',
          base64,
        },
        size_bytes: file.size,
      });
      setRemovePdf(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Không thể đọc tệp PDF.');
      event.target.value = '';
    }
  };

  const handleImportMarkdownFile = async (event: ChangeEvent<HTMLInputElement>) => {
    setFormError(null);
    const file = event.target.files?.[0];
    if (!file) return;

    if (file.size > 512 * 1024) {
      setFormError('Tệp Markdown/văn bản vượt quá 512 KB.');
      event.target.value = '';
      return;
    }

    try {
      const text = await readFileAsText(file);
      setBodyMd(text.slice(0, 100_000));
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Không thể nhập tệp Markdown.');
    } finally {
      event.target.value = '';
    }
  };

  const handleAddStep = () => {
    setSteps((prev) => [...prev, createEmptyStep(prev.length + 1)]);
  };

  const handleUpdateStep = (key: string, field: 'title' | 'summary' | 'lesson_id', value: string) => {
    setSteps((prev) => prev.map((s) => (s.key === key ? { ...s, [field]: value } : s)));
  };

  const handleRemoveStep = (key: string) => {
    setSteps((prev) => prev.filter((s) => s.key !== key));
  };

  const handleMoveStep = (index: number, direction: -1 | 1) => {
    setSteps((prev) => {
      const target = index + direction;
      if (target < 0 || target >= prev.length) return prev;
      const copy = [...prev];
      const current = copy[index]!;
      copy[index] = copy[target]!;
      copy[target] = current;
      return copy;
    });
  };

  const handleFormSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    saveMutation.mutate(false);
  };

  const materials = materialsQuery.data ?? [];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-ink sm:text-[1.75rem]">
            Lộ trình, giáo trình & đề cương
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            Quản lý tài liệu học tập riêng của bạn: soạn lộ trình liên kết bài giảng, nội dung Markdown và đính kèm tệp PDF.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {editorOpen ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setEditorOpen(false);
                resetForm();
              }}
            >
              <X className="h-4 w-4" strokeWidth={1.6} />
              <span>Đóng biểu mẫu</span>
            </Button>
          ) : (
            <Button type="button" size="sm" onClick={openCreateForm}>
              <Plus className="h-4 w-4" strokeWidth={1.6} />
              <span>Tạo tài liệu mới</span>
            </Button>
          )}
        </div>
      </div>

      {/* Global notifications */}
      {actionNotice ? (
        <LabCallout variant="lavender" title="Thông báo" role="status">
          <div className="flex items-center justify-between gap-3">
            <span>{actionNotice}</span>
            <button
              type="button"
              onClick={() => setActionNotice(null)}
              className="text-xs font-medium text-primary hover:underline"
            >
              Đóng
            </button>
          </div>
        </LabCallout>
      ) : null}

      {actionError ? (
        <LabCallout variant="warning" title="Thao tác chưa hoàn tất" role="alert">
          {actionError}
        </LabCallout>
      ) : null}

      {/* Create / Edit Panel */}
      {editorOpen ? (
        <Card>
          <CardHeader className="border-b border-border pb-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <CardTitle>
                  {editingId ? 'Chỉnh sửa tài liệu học tập' : 'Tạo tài liệu học tập mới'}
                </CardTitle>
                <CardDescription>
                  Bạn có thể soạn nội dung Markdown, tạo các bước lộ trình, hoặc chỉ tải lên tệp PDF (tối đa 10 MB).
                </CardDescription>
              </div>
              <Badge variant={KIND_META[kind].badgeVariant}>{KIND_META[kind].label}</Badge>
            </div>
          </CardHeader>

          <CardContent className="pt-5">
            <form onSubmit={handleFormSubmit} className="space-y-6">
              {formError ? (
                <LabCallout variant="warning" title="Kiểm tra lại thông tin" role="alert">
                  {formError}
                </LabCallout>
              ) : null}

              {/* Kind, Grade, Title */}
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div className="space-y-1.5">
                  <Label htmlFor="material-kind">Loại tài liệu</Label>
                  <select
                    id="material-kind"
                    value={kind}
                    onChange={(e) => setKind(e.target.value as MaterialKind)}
                    className="flex h-11 w-full rounded-[var(--radius-control)] border border-border-strong bg-surface px-3 text-sm text-ink focus-visible:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/20 sm:h-10"
                  >
                    <option value="roadmap">Lộ trình học</option>
                    <option value="curriculum">Giáo trình</option>
                    <option value="outline">Đề cương</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="material-grade">Khối lớp</Label>
                  <select
                    id="material-grade"
                    value={gradeId}
                    onChange={(e) => setGradeId(Number(e.target.value) as 10 | 11 | 12)}
                    className="flex h-11 w-full rounded-[var(--radius-control)] border border-border-strong bg-surface px-3 text-sm text-ink focus-visible:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/20 sm:h-10"
                  >
                    {GRADES.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor="material-title">Tiêu đề tài liệu</Label>
                  <Input
                    id="material-title"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Ví dụ: Lộ trình ôn tập Cân bằng hóa học - Hóa 11"
                    maxLength={200}
                    required
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="material-summary">Tóm tắt ngắn (tùy chọn)</Label>
                <Input
                  id="material-summary"
                  value={summary}
                  onChange={(e) => setSummary(e.target.value)}
                  placeholder="Mô tả mục tiêu, phạm vi kiến thức hoặc hướng dẫn học tập..."
                  maxLength={1000}
                />
              </div>

              {/* Roadmap Steps Editor */}
              {kind === 'roadmap' || steps.length > 0 ? (
                <div className="space-y-3 rounded-[var(--radius-card)] border border-border bg-surface-lavender/35 p-4 sm:p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-semibold text-ink">Các bước trong lộ trình</h3>
                      <p className="text-xs text-ink-muted">
                        Sắp xếp thứ tự học và liên kết tới bài học của bạn (chỉ bài học & chương đã xuất bản mới hiện liên kết cho học sinh).
                      </p>
                    </div>
                    <Button type="button" variant="outline" size="sm" onClick={handleAddStep}>
                      <Plus className="h-4 w-4" strokeWidth={1.6} />
                      <span>Thêm bước</span>
                    </Button>
                  </div>

                  {steps.length === 0 ? (
                    <p className="rounded-[var(--radius-control)] border border-dashed border-border-strong bg-surface px-4 py-3 text-xs text-ink-muted">
                      Chưa có bước nào. Nhấn &ldquo;Thêm bước&rdquo; để xây dựng lộ trình tuần tự hoặc chỉ tải lên tệp PDF / nội dung Markdown bên dưới.
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {steps.map((step, index) => (
                        <div
                          key={step.key}
                          className="rounded-[var(--radius-control)] border border-border bg-surface p-3.5"
                        >
                          <div className="mb-3 flex items-center justify-between gap-2">
                            <span className="font-mono text-xs font-medium text-primary tabular-nums">
                              Bước {String(index + 1).padStart(2, '0')}
                            </span>
                            <div className="flex items-center gap-1">
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                disabled={index === 0}
                                onClick={() => handleMoveStep(index, -1)}
                                aria-label={`Chuyển bước ${index + 1} lên`}
                              >
                                <ArrowUp className="h-3.5 w-3.5" strokeWidth={1.6} />
                              </Button>
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                disabled={index === steps.length - 1}
                                onClick={() => handleMoveStep(index, 1)}
                                aria-label={`Chuyển bước ${index + 1} xuống`}
                              >
                                <ArrowDown className="h-3.5 w-3.5" strokeWidth={1.6} />
                              </Button>
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                onClick={() => handleRemoveStep(step.key)}
                                aria-label={`Xóa bước ${index + 1}`}
                                className="text-danger hover:text-danger"
                              >
                                <Trash2 className="h-3.5 w-3.5" strokeWidth={1.6} />
                              </Button>
                            </div>
                          </div>

                          <div className="grid gap-3 md:grid-cols-2">
                            <div className="space-y-1">
                              <Label htmlFor={`step-title-${step.key}`} className="text-xs">
                                Tiêu đề bước
                              </Label>
                              <Input
                                id={`step-title-${step.key}`}
                                value={step.title}
                                onChange={(e) => handleUpdateStep(step.key, 'title', e.target.value)}
                                placeholder="Ví dụ: Nắm vững thuyết Brønsted – Lowry"
                                maxLength={200}
                              />
                            </div>

                            <div className="space-y-1">
                              <Label htmlFor={`step-lesson-${step.key}`} className="text-xs">
                                Liên kết bài học của bạn (tùy chọn)
                              </Label>
                              <select
                                id={`step-lesson-${step.key}`}
                                value={step.lesson_id}
                                onChange={(e) =>
                                  handleUpdateStep(step.key, 'lesson_id', e.target.value)
                                }
                                className="flex h-11 w-full rounded-[var(--radius-control)] border border-border-strong bg-surface px-3 text-sm text-ink focus-visible:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/20 sm:h-10"
                              >
                                <option value="">-- Không liên kết bài học --</option>
                                {sortedLessons.map((lesson) => (
                                  <option key={lesson.id} value={lesson.id}>
                                    [Hóa {lesson.grade_id}] {lesson.title}
                                    {lesson.is_published ? '' : ' (Bản nháp)'}
                                  </option>
                                ))}
                              </select>
                            </div>

                            <div className="space-y-1 md:col-span-2">
                              <Label htmlFor={`step-summary-${step.key}`} className="text-xs">
                                Ghi chú bước học (tùy chọn)
                              </Label>
                              <Input
                                id={`step-summary-${step.key}`}
                                value={step.summary}
                                onChange={(e) =>
                                  handleUpdateStep(step.key, 'summary', e.target.value)
                                }
                                placeholder="Gợi ý thời lượng, bài tập đi kèm hoặc kiến thức cần ghi nhớ..."
                                maxLength={500}
                              />
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ) : null}

              {/* PDF Attachment */}
              <div className="space-y-3 rounded-[var(--radius-card)] border border-border bg-surface p-4 sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold text-ink">Tệp PDF đính kèm (tùy chọn)</h3>
                    <p className="text-xs text-ink-muted">
                      Chấp nhận tệp chuẩn `.pdf`, dung lượng tối đa 10 MB. Có thể tạo giáo trình / đề cương chỉ gồm PDF.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      ref={pdfInputRef}
                      type="file"
                      accept="application/pdf,.pdf"
                      onChange={handleSelectPdfFile}
                      className="hidden"
                      id="material-pdf-input"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => pdfInputRef.current?.click()}
                    >
                      <Upload className="h-4 w-4" strokeWidth={1.6} />
                      <span>
                        {pendingPdf || (existingPdf && !removePdf) ? 'Thay tệp PDF' : 'Chọn tệp PDF'}
                      </span>
                    </Button>
                  </div>
                </div>

                {pendingPdf ? (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-control)] border border-border bg-surface-lavender/50 px-3.5 py-2.5 text-sm">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <FileText className="h-4 w-4 shrink-0 text-primary" strokeWidth={1.6} />
                      <span className="truncate font-medium text-ink">
                        {pendingPdf.upload.filename}
                      </span>
                      <Badge variant="lavender" className="font-mono tabular-nums">
                        {formatFileSize(pendingPdf.size_bytes)}
                      </Badge>
                      <Badge variant="success">Tệp mới</Badge>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setPendingPdf(null);
                        if (pdfInputRef.current) pdfInputRef.current.value = '';
                      }}
                    >
                      <X className="h-3.5 w-3.5" strokeWidth={1.6} />
                      <span>Bỏ chọn</span>
                    </Button>
                  </div>
                ) : existingPdf && !removePdf ? (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-control)] border border-border bg-surface-lavender/35 px-3.5 py-2.5 text-sm">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <FileText className="h-4 w-4 shrink-0 text-primary" strokeWidth={1.6} />
                      <span className="truncate font-medium text-ink">{existingPdf.filename}</span>
                      <Badge variant="outline" className="font-mono tabular-nums">
                        {formatFileSize(existingPdf.size_bytes)}
                      </Badge>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="text-danger hover:text-danger"
                      onClick={() => setRemovePdf(true)}
                    >
                      <Trash2 className="h-3.5 w-3.5" strokeWidth={1.6} />
                      <span>Gỡ tệp PDF</span>
                    </Button>
                  </div>
                ) : removePdf && existingPdf ? (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-control)] border border-warning-border bg-warning-bg px-3.5 py-2.5 text-xs text-warning">
                    <span>
                      Tệp <strong>{existingPdf.filename}</strong> sẽ bị xóa khi bạn lưu thay đổi.
                    </span>
                    <button
                      type="button"
                      onClick={() => setRemovePdf(false)}
                      className="font-semibold underline"
                    >
                      Hoàn tác
                    </button>
                  </div>
                ) : (
                  <p className="text-xs text-ink-muted">Chưa đính kèm tệp PDF nào.</p>
                )}
              </div>

              {/* Markdown Body + Import + Live Preview */}
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Label htmlFor="material-body-md">
                    Nội dung Markdown / Công thức Hóa học (tùy chọn nếu đã có PDF hoặc bước lộ trình)
                  </Label>
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      ref={mdInputRef}
                      type="file"
                      accept=".md,.txt,text/markdown,text/plain"
                      onChange={handleImportMarkdownFile}
                      className="hidden"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => mdInputRef.current?.click()}
                    >
                      <FileUp className="h-3.5 w-3.5" strokeWidth={1.6} />
                      <span>Nhập tệp .md / .txt</span>
                    </Button>
                    <Button
                      type="button"
                      variant={showPreview ? 'secondary' : 'outline'}
                      size="sm"
                      onClick={() => setShowPreview((prev) => !prev)}
                    >
                      {showPreview ? (
                        <>
                          <EyeOff className="h-3.5 w-3.5" strokeWidth={1.6} />
                          <span>Ẩn xem trước</span>
                        </>
                      ) : (
                        <>
                          <Eye className="h-3.5 w-3.5" strokeWidth={1.6} />
                          <span>Xem trước Markdown</span>
                        </>
                      )}
                    </Button>
                  </div>
                </div>

                <div className={cn('grid gap-4', showPreview ? 'lg:grid-cols-2' : 'grid-cols-1')}>
                  <textarea
                    id="material-body-md"
                    rows={10}
                    value={bodyMd}
                    onChange={(e) => setBodyMd(e.target.value)}
                    placeholder={
                      '## Mục tiêu học tập\n\nHỗ trợ Markdown và công thức hóa học $\\ce{H2SO4}$, phương trình:\n\n$$\n\\ce{Fe + 2HCl -> FeCl2 + H2 ^}\n$$'
                    }
                    className="w-full rounded-[var(--radius-control)] border border-border-strong bg-surface p-3.5 font-mono text-sm leading-relaxed text-ink placeholder:text-ink-muted/70 focus-visible:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/20"
                  />

                  {showPreview ? (
                    <div className="min-h-[240px] rounded-[var(--radius-control)] border border-border bg-surface p-4">
                      <p className="mb-2 border-b border-border pb-2 text-xs font-medium text-ink-muted">
                        Xem trước hiển thị
                      </p>
                      {bodyMd.trim() ? (
                        <ChemMarkdown content={bodyMd} />
                      ) : (
                        <p className="text-sm text-ink-muted">
                          Nhập nội dung Markdown bên trái để xem trước công thức và bố cục.
                        </p>
                      )}
                    </div>
                  ) : null}
                </div>
              </div>

              {/* Submit Actions */}
              <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-border pt-4">
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => {
                    setEditorOpen(false);
                    resetForm();
                  }}
                  disabled={saveMutation.isPending}
                >
                  Hủy
                </Button>
                <Button
                  type="submit"
                  variant="outline"
                  disabled={saveMutation.isPending}
                >
                  {saveMutation.isPending ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Save className="h-4 w-4" strokeWidth={1.6} />
                  )}
                  <span>Lưu bản nháp</span>
                </Button>
                <Button
                  type="button"
                  disabled={saveMutation.isPending}
                  onClick={() => saveMutation.mutate(true)}
                >
                  {saveMutation.isPending ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Send className="h-4 w-4" strokeWidth={1.6} />
                  )}
                  <span>Lưu & xuất bản</span>
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      ) : null}

      {/* Filter Bar */}
      <Card flat>
        <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Lọc theo khối lớp">
            <button
              type="button"
              onClick={() => setGradeFilter(undefined)}
              className={cn(
                'min-h-[36px] rounded-[8px] px-3 text-xs font-medium transition-colors',
                gradeFilter === undefined
                  ? 'bg-primary text-primary-foreground'
                  : 'bg-surface-lavender/50 text-ink-muted hover:text-ink',
              )}
            >
              Tất cả khối
            </button>
            {GRADES.map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => setGradeFilter(g.id)}
                className={cn(
                  'min-h-[36px] rounded-[8px] px-3 text-xs font-medium transition-colors',
                  gradeFilter === g.id
                    ? 'bg-primary text-primary-foreground'
                    : 'bg-surface-lavender/50 text-ink-muted hover:text-ink',
                )}
              >
                {g.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Lọc theo loại tài liệu">
            <button
              type="button"
              onClick={() => setKindFilter(undefined)}
              className={cn(
                'min-h-[36px] rounded-[8px] border px-3 text-xs font-medium transition-colors',
                kindFilter === undefined
                  ? 'border-primary bg-surface-lavender text-primary'
                  : 'border-border bg-surface text-ink-muted hover:text-ink',
              )}
            >
              Tất cả loại
            </button>
            {(['roadmap', 'curriculum', 'outline'] as const).map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => setKindFilter(k)}
                className={cn(
                  'min-h-[36px] rounded-[8px] border px-3 text-xs font-medium transition-colors',
                  kindFilter === k
                    ? 'border-primary bg-surface-lavender text-primary'
                    : 'border-border bg-surface text-ink-muted hover:text-ink',
                )}
              >
                {KIND_META[k].label}
              </button>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Materials List */}
      {materialsQuery.isPending ? (
        <div className="space-y-3" role="status" aria-busy="true" aria-label="Đang tải tài liệu">
          <div className="h-24 animate-pulse rounded-[var(--radius-card)] bg-surface-lavender/60" />
          <div className="h-24 animate-pulse rounded-[var(--radius-card)] bg-surface-lavender/40" />
        </div>
      ) : materialsQuery.isError ? (
        <div className="space-y-3">
          <LabCallout variant="warning" title="Không thể tải danh sách tài liệu" role="alert">
            {materialsQuery.error instanceof ApiError
              ? materialsQuery.error.message
              : 'Đã xảy ra lỗi khi tải dữ liệu.'}
          </LabCallout>
          <Button variant="outline" size="sm" onClick={() => void materialsQuery.refetch()}>
            <RefreshCw className="h-4 w-4" strokeWidth={1.6} />
            <span>Thử lại</span>
          </Button>
        </div>
      ) : materials.length === 0 ? (
        <EmptyState
          icon={BookMarked}
          title="Chưa có tài liệu nào trong mục này"
          description="Tạo lộ trình học, giáo trình hoặc đề cương ôn tập đầu tiên của bạn để chia sẻ cho học sinh."
          action={
            <Button size="sm" onClick={openCreateForm}>
              <Plus className="h-4 w-4" strokeWidth={1.6} />
              <span>Tạo tài liệu mới</span>
            </Button>
          }
        />
      ) : (
        <div className="space-y-3">
          {materials.map((item) => {
            const meta = KIND_META[item.kind];
            const KindIcon = meta.Icon;
            const isConfirmingDelete = confirmDeleteId === item.id;

            return (
              <Card key={item.id} flat className="chemora-card-lift rounded-[16px]">
                <CardContent className="flex flex-col gap-4 p-4 sm:p-5 lg:flex-row lg:items-center lg:justify-between">
                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant={meta.badgeVariant}>
                        <KindIcon className="h-3.5 w-3.5" strokeWidth={1.6} />
                        <span>{meta.label}</span>
                      </Badge>
                      <Badge variant={gradeBadgeVariant(item.grade_id)}>
                        Hóa học {item.grade_id}
                      </Badge>
                      {item.is_published ? (
                        <Badge variant="success">
                          <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={1.6} />
                          <span>Đã xuất bản</span>
                        </Badge>
                      ) : (
                        <Badge variant="warning">Bản nháp</Badge>
                      )}
                      {item.has_pdf ? (
                        <Badge variant="outline" className="font-mono tabular-nums">
                          <FileText className="h-3.5 w-3.5 text-primary" strokeWidth={1.6} />
                          <span>PDF · {formatFileSize(item.pdf_size_bytes)}</span>
                        </Badge>
                      ) : null}
                      {item.roadmap_step_count > 0 ? (
                        <Badge variant="outline" className="font-mono tabular-nums">
                          {item.roadmap_step_count} bước
                        </Badge>
                      ) : null}
                    </div>

                    <div>
                      <h2 className="text-base font-semibold text-ink">{item.title}</h2>
                      {item.summary ? (
                        <p className="mt-1 line-clamp-2 text-sm text-ink-muted">{item.summary}</p>
                      ) : null}
                    </div>

                    <div className="flex flex-wrap items-center gap-3 text-xs text-ink-muted">
                      {item.pdf_filename ? (
                        <span className="truncate">Tệp: {item.pdf_filename}</span>
                      ) : null}
                      <span className="font-mono tabular-nums">
                        Cập nhật: {new Date(item.updated_at).toLocaleDateString('vi-VN')}
                      </span>
                    </div>
                  </div>

                  {/* Row Actions */}
                  <div className="flex flex-wrap items-center gap-2 lg:shrink-0">
                    <Button
                      type="button"
                      variant={item.is_published ? 'outline' : 'secondary'}
                      size="sm"
                      disabled={publishMutation.isPending}
                      onClick={() =>
                        publishMutation.mutate({ id: item.id, isPublished: !item.is_published })
                      }
                    >
                      {item.is_published ? 'Gỡ xuất bản' : 'Xuất bản'}
                    </Button>

                    {item.has_pdf ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={downloadingId === item.id}
                        onClick={() => void handleDownloadPdf(item.id)}
                      >
                        {downloadingId === item.id ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Download className="h-3.5 w-3.5" strokeWidth={1.6} />
                        )}
                        <span>PDF</span>
                      </Button>
                    ) : null}

                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={loadingDetailId === item.id}
                      onClick={() => void handleOpenEdit(item.id)}
                    >
                      {loadingDetailId === item.id ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Pencil className="h-3.5 w-3.5" strokeWidth={1.6} />
                      )}
                      <span>Sửa</span>
                    </Button>

                    {isConfirmingDelete ? (
                      <div className="flex items-center gap-1.5 rounded-[var(--radius-control)] border border-danger/30 bg-danger-bg px-2 py-1">
                        <Button
                          type="button"
                          variant="destructive"
                          size="sm"
                          disabled={deleteMutation.isPending}
                          onClick={() => deleteMutation.mutate(item.id)}
                        >
                          {deleteMutation.isPending ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            'Xác nhận xóa'
                          )}
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => setConfirmDeleteId(null)}
                        >
                          Hủy
                        </Button>
                      </div>
                    ) : (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="text-danger hover:bg-danger-bg hover:text-danger"
                        onClick={() => setConfirmDeleteId(item.id)}
                        aria-label={`Xóa ${item.title}`}
                      >
                        <Trash2 className="h-4 w-4" strokeWidth={1.6} />
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
