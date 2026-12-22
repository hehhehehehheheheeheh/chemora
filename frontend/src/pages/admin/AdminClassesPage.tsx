import { type FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Archive,
  ArchiveRestore,
  BarChart3,
  Calendar,
  Check,
  CheckCircle2,
  ClipboardList,
  Clock,
  Copy,
  Download,
  FilePlus2,
  FolderOpen,
  GraduationCap,
  Loader2,
  MessageSquare,
  Pencil,
  Plus,
  RefreshCw,
  Save,
  Trash2,
  TrendingUp,
  UserMinus,
  Users,
  X,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { fetchAdminExams } from '@/api/adminExams.api';
import {
  type AdminAssignmentReport,
  type AdminClassAssignment,
  type AdminClassMember,
  type AssignmentSubmissionStatus,
  type ClassArchiveFilter,
  adminClassesQueryKeys,
  createAdminClass,
  createAdminClassAssignment,
  deleteAdminClassAssignment,
  fetchAdminAssignmentReport,
  fetchAdminClassDetail,
  fetchAdminClasses,
  removeAdminClassMember,
  updateAdminAssignmentFeedback,
  updateAdminClass,
} from '@/api/classes.api';
import { ApiError } from '@/api/httpClient';
import { LabCallout } from '@/components/chemistry/LabCallout';
import { LabProgress } from '@/components/chemistry/LabProgress';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { buildCsvContent, downloadCsvFile } from '@/lib/csvExport';
import { cn } from '@/lib/utils';

type DetailTab = 'assignments' | 'members';

const ARCHIVE_FILTER_OPTIONS: Array<{ value: ClassArchiveFilter; label: string }> = [
  { value: 'active', label: 'Đang hoạt động' },
  { value: 'archived', label: 'Đã lưu trữ' },
  { value: 'all', label: 'Tất cả' },
];

const GRADE_OPTIONS = [10, 11, 12] as const;

const STATUS_META: Record<
  AssignmentSubmissionStatus,
  { label: string; badgeVariant: 'success' | 'warning' | 'lavender' | 'outline' }
> = {
  on_time: { label: 'Đúng hạn', badgeVariant: 'success' },
  late: { label: 'Nộp trễ', badgeVariant: 'warning' },
  in_progress: { label: 'Đang làm', badgeVariant: 'lavender' },
  pending: { label: 'Chưa làm', badgeVariant: 'outline' },
};

function getGradeBadgeVariant(gradeId: number): 'grade10' | 'grade11' | 'grade12' {
  if (gradeId === 12) return 'grade12';
  if (gradeId === 11) return 'grade11';
  return 'grade10';
}

function formatDateTimeVi(iso: string | null | undefined): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatDateVi(iso: string | null | undefined): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

/**
 * Converts a `<input type="datetime-local">` value (`YYYY-MM-DDTHH:mm`)
 * interpreted in the user's local timezone into a UTC ISO-8601 string.
 */
function localDateTimeInputToIso(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(trimmed);
  if (match) {
    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    const hours = Number(match[4]);
    const minutes = Number(match[5]);
    const seconds = match[6] ? Number(match[6]) : 0;
    const localDate = new Date(year, month - 1, day, hours, minutes, seconds, 0);
    if (Number.isNaN(localDate.getTime())) return null;
    return localDate.toISOString();
  }
  const fallback = new Date(trimmed);
  return Number.isNaN(fallback.getTime()) ? null : fallback.toISOString();
}

function slugifyFilenamePart(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
}

function exportReportToCsv(report: AdminAssignmentReport): void {
  const headers = [
    'STT',
    'Họ và tên',
    'Tên đăng nhập',
    'Trạng thái',
    'Điểm',
    'Điểm tối đa',
    'Bắt đầu lúc',
    'Nộp bài lúc',
    'Nộp trễ',
    'Nhận xét của giáo viên',
  ];

  const rows = report.rows.map((row, index) => [
    index + 1,
    row.full_name,
    row.username,
    STATUS_META[row.status].label,
    row.score,
    row.max_score,
    row.started_at ? formatDateTimeVi(row.started_at) : '',
    row.submitted_at ? formatDateTimeVi(row.submitted_at) : '',
    row.is_late ? 'Có' : 'Không',
    row.teacher_feedback ?? '',
  ]);

  const csvContent = buildCsvContent(headers, rows);
  const classSlug = slugifyFilenamePart(report.class_info.name) || 'lop-hoc';
  const assignmentSlug = slugifyFilenamePart(report.assignment.title) || 'bai-tap';
  downloadCsvFile(`bao-cao-${classSlug}-${assignmentSlug}.csv`, csvContent);
}

type ConfirmAction =
  | { type: 'remove-member'; member: AdminClassMember }
  | { type: 'delete-assignment'; assignment: AdminClassAssignment }
  | null;

export function AdminClassesPage() {
  const queryClient = useQueryClient();

  const [archiveFilter, setArchiveFilter] = useState<ClassArchiveFilter>('active');
  const [selectedClassId, setSelectedClassId] = useState<string>('');
  const [activeTab, setActiveTab] = useState<DetailTab>('assignments');
  const [selectedAssignmentId, setSelectedAssignmentId] = useState<string>('');

  // Create class form
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [newClassName, setNewClassName] = useState('');
  const [newClassGrade, setNewClassGrade] = useState<number>(10);
  const [newClassDescription, setNewClassDescription] = useState('');
  const [createClassError, setCreateClassError] = useState<string | null>(null);

  // Edit class modal (<dialog>)
  const editDialogRef = useRef<HTMLDialogElement | null>(null);
  const [editClassName, setEditClassName] = useState('');
  const [editClassGrade, setEditClassGrade] = useState<number>(10);
  const [editClassDescription, setEditClassDescription] = useState('');
  const [editClassError, setEditClassError] = useState<string | null>(null);

  // Confirm modal (<dialog>)
  const confirmDialogRef = useRef<HTMLDialogElement | null>(null);
  const [confirmAction, setConfirmAction] = useState<ConfirmAction>(null);

  // Create assignment form
  const [assignExamId, setAssignExamId] = useState('');
  const [assignTitle, setAssignTitle] = useState('');
  const [assignInstructions, setAssignInstructions] = useState('');
  const [assignDueAtLocal, setAssignDueAtLocal] = useState('');
  const [assignError, setAssignError] = useState<string | null>(null);
  const [assignSuccess, setAssignSuccess] = useState<string | null>(null);

  // Inline feedback drafts & status per student
  const [feedbackDrafts, setFeedbackDrafts] = useState<Record<string, string>>({});
  const [savingFeedbackKey, setSavingFeedbackKey] = useState<string | null>(null);
  const [savedFeedbackKey, setSavedFeedbackKey] = useState<string | null>(null);
  const [feedbackError, setFeedbackError] = useState<string | null>(null);

  // Copy join code feedback & class action notice
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [actionMessage, setActionMessage] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  // Queries
  const classesQuery = useQuery({
    queryKey: adminClassesQueryKeys.list(archiveFilter),
    queryFn: () => fetchAdminClasses(archiveFilter),
  });

  const publishedExamsQuery = useQuery({
    queryKey: ['admin', 'exams', { status: 'published' }],
    queryFn: () => fetchAdminExams({ status: 'published' }),
  });

  const classes = classesQuery.data ?? [];
  const publishedExams = publishedExamsQuery.data ?? [];

  // Auto-select first available class when list changes
  useEffect(() => {
    if (classes.length === 0) {
      if (selectedClassId !== '') setSelectedClassId('');
      return;
    }
    if (!selectedClassId || !classes.some((c) => c.id === selectedClassId)) {
      setSelectedClassId(classes[0]!.id);
    }
  }, [classes, selectedClassId]);

  // Auto-select first published exam for assignment form
  useEffect(() => {
    if (publishedExams.length === 0) {
      if (assignExamId !== '') setAssignExamId('');
      return;
    }
    if (!assignExamId || !publishedExams.some((e) => e.id === assignExamId)) {
      setAssignExamId(publishedExams[0]!.id);
    }
  }, [publishedExams, assignExamId]);

  const classDetailQuery = useQuery({
    queryKey: adminClassesQueryKeys.detail(selectedClassId),
    queryFn: () => fetchAdminClassDetail(selectedClassId),
    enabled: Boolean(selectedClassId),
  });

  const classDetail = classDetailQuery.data;

  // Reset or sync selected assignment when switching class or assignments list changes
  useEffect(() => {
    const assignments = classDetail?.assignments ?? [];
    if (assignments.length === 0) {
      if (selectedAssignmentId !== '') setSelectedAssignmentId('');
      return;
    }
    if (!selectedAssignmentId || !assignments.some((a) => a.id === selectedAssignmentId)) {
      setSelectedAssignmentId(assignments[0]!.id);
    }
  }, [classDetail?.id, classDetail?.assignments, selectedAssignmentId]);

  const reportQuery = useQuery({
    queryKey: adminClassesQueryKeys.report(selectedClassId, selectedAssignmentId),
    queryFn: () => fetchAdminAssignmentReport(selectedClassId, selectedAssignmentId),
    enabled: Boolean(selectedClassId && selectedAssignmentId && activeTab === 'assignments'),
  });

  const report = reportQuery.data;

  // Clear stale inline feedback error when changing assignment
  useEffect(() => {
    setFeedbackError(null);
    setSavedFeedbackKey(null);
  }, [selectedClassId, selectedAssignmentId]);

  // Open / close confirm dialog
  useEffect(() => {
    const dialog = confirmDialogRef.current;
    if (!dialog) return;
    if (confirmAction && !dialog.open) {
      dialog.showModal();
    } else if (!confirmAction && dialog.open) {
      dialog.close();
    }
  }, [confirmAction]);

  // Mutations
  const createClassMutation = useMutation({
    mutationFn: createAdminClass,
    onSuccess: (created) => {
      setCreateClassError(null);
      setNewClassName('');
      setNewClassDescription('');
      setShowCreateForm(false);
      setArchiveFilter('active');
      setSelectedClassId(created.id);
      setActionMessage(`Đã tạo lớp học "${created.name}" với mã tham gia ${created.join_code}.`);
      setActionError(null);
      void queryClient.invalidateQueries({ queryKey: adminClassesQueryKeys.all });
    },
    onError: (err) => {
      setCreateClassError(
        err instanceof ApiError ? err.message : 'Không thể tạo lớp học mới. Vui lòng thử lại.',
      );
    },
  });

  const updateClassMutation = useMutation({
    mutationFn: ({
      classId,
      payload,
    }: {
      classId: string;
      payload: { name?: string; grade_id?: number; description?: string | null; is_archived?: boolean };
    }) => updateAdminClass(classId, payload),
    onSuccess: (updated, variables) => {
      setEditClassError(null);
      setActionError(null);
      if (editDialogRef.current?.open) {
        editDialogRef.current.close();
      }
      if (typeof variables.payload.is_archived === 'boolean') {
        setActionMessage(
          variables.payload.is_archived
            ? `Đã chuyển lớp "${updated.name}" sang trạng thái lưu trữ.`
            : `Đã khôi phục lớp "${updated.name}" về trạng thái đang hoạt động.`,
        );
      } else {
        setActionMessage(`Đã cập nhật thông tin lớp "${updated.name}".`);
      }
      void queryClient.invalidateQueries({ queryKey: adminClassesQueryKeys.all });
    },
    onError: (err) => {
      const msg =
        err instanceof ApiError ? err.message : 'Không thể cập nhật thông tin lớp học.';
      if (editDialogRef.current?.open) {
        setEditClassError(msg);
      } else {
        setActionError(msg);
      }
    },
  });

  const createAssignmentMutation = useMutation({
    mutationFn: ({
      classId,
      payload,
    }: {
      classId: string;
      payload: { exam_id: string; title?: string; instructions?: string; due_at?: string | null };
    }) => createAdminClassAssignment(classId, payload),
    onSuccess: (created) => {
      setAssignError(null);
      setAssignTitle('');
      setAssignInstructions('');
      setAssignDueAtLocal('');
      setAssignSuccess(`Đã giao bài tập "${created.title}" cho lớp.`);
      setSelectedAssignmentId(created.id);
      void queryClient.invalidateQueries({ queryKey: adminClassesQueryKeys.all });
    },
    onError: (err) => {
      setAssignSuccess(null);
      setAssignError(
        err instanceof ApiError ? err.message : 'Không thể giao bài tập mới. Vui lòng thử lại.',
      );
    },
  });

  const deleteAssignmentMutation = useMutation({
    mutationFn: ({ classId, assignmentId }: { classId: string; assignmentId: string }) =>
      deleteAdminClassAssignment(classId, assignmentId),
    onSuccess: (_, variables) => {
      setConfirmAction(null);
      setActionError(null);
      setActionMessage('Đã xóa bài tập khỏi lớp học.');
      if (selectedAssignmentId === variables.assignmentId) {
        setSelectedAssignmentId('');
      }
      void queryClient.invalidateQueries({ queryKey: adminClassesQueryKeys.all });
    },
    onError: (err) => {
      setConfirmAction(null);
      setActionError(
        err instanceof ApiError ? err.message : 'Không thể xóa bài tập khỏi lớp học.',
      );
    },
  });

  const removeMemberMutation = useMutation({
    mutationFn: ({ classId, studentId }: { classId: string; studentId: string }) =>
      removeAdminClassMember(classId, studentId),
    onSuccess: () => {
      setConfirmAction(null);
      setActionError(null);
      setActionMessage('Đã xóa học sinh khỏi danh sách lớp học.');
      void queryClient.invalidateQueries({ queryKey: adminClassesQueryKeys.all });
    },
    onError: (err) => {
      setConfirmAction(null);
      setActionError(
        err instanceof ApiError ? err.message : 'Không thể xóa học sinh khỏi lớp học.',
      );
    },
  });

  const feedbackMutation = useMutation({
    mutationFn: ({
      classId,
      assignmentId,
      studentId,
      feedback,
    }: {
      classId: string;
      assignmentId: string;
      studentId: string;
      feedback: string | null;
    }) => updateAdminAssignmentFeedback(classId, assignmentId, studentId, feedback),
    onMutate: (vars) => {
      const key = `${vars.assignmentId}:${vars.studentId}`;
      setSavingFeedbackKey(key);
      setFeedbackError(null);
    },
    onSuccess: (_, vars) => {
      const key = `${vars.assignmentId}:${vars.studentId}`;
      setSavingFeedbackKey((prev) => (prev === key ? null : prev));
      setSavedFeedbackKey(key);
      setFeedbackDrafts((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
      window.setTimeout(() => {
        setSavedFeedbackKey((prev) => (prev === key ? null : prev));
      }, 2500);
      void queryClient.invalidateQueries({
        queryKey: adminClassesQueryKeys.report(vars.classId, vars.assignmentId),
      });
    },
    onError: (err, vars) => {
      const key = `${vars.assignmentId}:${vars.studentId}`;
      setSavingFeedbackKey((prev) => (prev === key ? null : prev));
      setFeedbackError(
        err instanceof ApiError ? err.message : 'Không thể lưu nhận xét cho học sinh.',
      );
    },
  });

  const handleCreateClassSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setCreateClassError(null);
    const trimmedName = newClassName.trim();
    if (trimmedName.length < 3) {
      setCreateClassError('Vui lòng nhập tên lớp học (ít nhất 3 ký tự).');
      return;
    }
    createClassMutation.mutate({
      name: trimmedName,
      grade_id: newClassGrade,
      description: newClassDescription.trim() || undefined,
    });
  };

  const openEditClassDialog = () => {
    if (!classDetail) return;
    setEditClassName(classDetail.name);
    setEditClassGrade(classDetail.grade_id);
    setEditClassDescription(classDetail.description ?? '');
    setEditClassError(null);
    editDialogRef.current?.showModal();
  };

  const handleEditClassSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!classDetail) return;
    const trimmedName = editClassName.trim();
    if (trimmedName.length < 3) {
      setEditClassError('Tên lớp học cần ít nhất 3 ký tự.');
      return;
    }
    updateClassMutation.mutate({
      classId: classDetail.id,
      payload: {
        name: trimmedName,
        grade_id: editClassGrade,
        description: editClassDescription.trim() || null,
      },
    });
  };

  const handleCreateAssignmentSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!classDetail) return;
    setAssignError(null);
    setAssignSuccess(null);

    if (!assignExamId) {
      setAssignError('Vui lòng chọn một đề thi đã xuất bản của bạn để giao.');
      return;
    }

    let dueAtIso: string | null = null;
    if (assignDueAtLocal.trim() !== '') {
      dueAtIso = localDateTimeInputToIso(assignDueAtLocal);
      if (!dueAtIso) {
        setAssignError('Hạn nộp không hợp lệ. Vui lòng chọn lại ngày và giờ.');
        return;
      }
    }

    createAssignmentMutation.mutate({
      classId: classDetail.id,
      payload: {
        exam_id: assignExamId,
        title: assignTitle.trim() || undefined,
        instructions: assignInstructions.trim() || undefined,
        due_at: dueAtIso,
      },
    });
  };

  const handleCopyJoinCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(code);
      window.setTimeout(() => {
        setCopiedCode((prev) => (prev === code ? null : prev));
      }, 2200);
    } catch {
      setActionError('Trình duyệt không cho phép sao chép tự động. Bạn có thể chọn và sao chép mã thủ công.');
    }
  };

  const handleConfirmProceed = () => {
    if (!confirmAction || !classDetail) return;
    if (confirmAction.type === 'remove-member') {
      removeMemberMutation.mutate({
        classId: classDetail.id,
        studentId: confirmAction.member.student_id,
      });
    } else if (confirmAction.type === 'delete-assignment') {
      deleteAssignmentMutation.mutate({
        classId: classDetail.id,
        assignmentId: confirmAction.assignment.id,
      });
    }
  };

  const previewDueIso = useMemo(
    () => (assignDueAtLocal ? localDateTimeInputToIso(assignDueAtLocal) : null),
    [assignDueAtLocal],
  );

  // Stacked distribution bar percentages
  const distributionSegments = useMemo(() => {
    if (!report) return [];
    const total = Math.max(report.summary.total_members, 0);
    if (total === 0) return [];
    return [
      {
        key: 'on_time',
        label: 'Đúng hạn',
        count: report.summary.on_time_count,
        percent: (report.summary.on_time_count / total) * 100,
        barClass: 'bg-success',
        dotClass: 'bg-success',
      },
      {
        key: 'late',
        label: 'Nộp trễ',
        count: report.summary.late_count,
        percent: (report.summary.late_count / total) * 100,
        barClass: 'bg-warning',
        dotClass: 'bg-warning',
      },
      {
        key: 'in_progress',
        label: 'Đang làm',
        count: report.summary.in_progress_count,
        percent: (report.summary.in_progress_count / total) * 100,
        barClass: 'bg-primary',
        dotClass: 'bg-primary',
      },
      {
        key: 'pending',
        label: 'Chưa làm',
        count: report.summary.pending_count,
        percent: (report.summary.pending_count / total) * 100,
        barClass: 'bg-border-strong/55',
        dotClass: 'bg-border-strong',
      },
    ];
  }, [report]);

  const isCreateFormVisible = showCreateForm || (classesQuery.isSuccess && classes.length === 0 && archiveFilter === 'active');

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-ink sm:text-[1.75rem]">
            Quản lý lớp học & giao bài tập
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            Tạo lớp theo mã tham gia, giao đề thi đã xuất bản, theo dõi tiến độ nộp bài, viết nhận
            xét riêng cho từng học sinh và xuất báo cáo CSV tương thích Excel.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              void classesQuery.refetch();
              void publishedExamsQuery.refetch();
              if (selectedClassId) void classDetailQuery.refetch();
              if (selectedClassId && selectedAssignmentId) void reportQuery.refetch();
            }}
          >
            <RefreshCw className="h-4 w-4" strokeWidth={1.6} />
            <span>Làm mới</span>
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={() => {
              setShowCreateForm((prev) => !prev);
              setCreateClassError(null);
            }}
          >
            <Plus className="h-4 w-4" strokeWidth={1.6} />
            <span>{showCreateForm ? 'Đóng biểu mẫu tạo lớp' : 'Tạo lớp học mới'}</span>
          </Button>
        </div>
      </div>

      {/* Global status notices */}
      {actionMessage ? (
        <LabCallout variant="lavender" title="Thông báo" role="status">
          <div className="flex items-center justify-between gap-3">
            <span>{actionMessage}</span>
            <button
              type="button"
              onClick={() => setActionMessage(null)}
              className="rounded-full p-1 text-ink-muted hover:bg-white/70 hover:text-ink cursor-pointer"
              aria-label="Đóng thông báo"
            >
              <X className="h-4 w-4" strokeWidth={1.6} />
            </button>
          </div>
        </LabCallout>
      ) : null}

      {actionError ? (
        <LabCallout variant="warning" title="Thao tác chưa hoàn tất" role="alert">
          <div className="flex items-center justify-between gap-3">
            <span>{actionError}</span>
            <button
              type="button"
              onClick={() => setActionError(null)}
              className="rounded-full p-1 text-ink-muted hover:bg-white/70 hover:text-ink cursor-pointer"
              aria-label="Đóng cảnh báo"
            >
              <X className="h-4 w-4" strokeWidth={1.6} />
            </button>
          </div>
        </LabCallout>
      ) : null}

      {/* Create Class Form */}
      {isCreateFormVisible ? (
        <Card glass className="border-border-strong/75">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <GraduationCap className="h-5 w-5 text-primary" strokeWidth={1.6} />
              <span>Tạo lớp học mới</span>
            </CardTitle>
            <CardDescription className="text-xs">
              Hệ thống tự động tạo mã tham gia riêng cho lớp để học sinh nhập vào tài khoản CHEMORA.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {createClassError ? (
              <LabCallout variant="warning" title="Không thể tạo lớp học" role="alert">
                {createClassError}
              </LabCallout>
            ) : null}

            <form onSubmit={handleCreateClassSubmit} className="space-y-4">
              <div className="grid gap-4 md:grid-cols-12">
                <div className="space-y-1.5 md:col-span-6">
                  <Label htmlFor="new-class-name">Tên lớp học</Label>
                  <Input
                    id="new-class-name"
                    value={newClassName}
                    onChange={(e) => setNewClassName(e.target.value)}
                    placeholder="Ví dụ: Lớp 12A1 — Ôn thi THPT Hóa học"
                    maxLength={120}
                    required
                  />
                </div>

                <div className="space-y-1.5 md:col-span-3">
                  <Label htmlFor="new-class-grade">Khối lớp</Label>
                  <select
                    id="new-class-grade"
                    value={newClassGrade}
                    onChange={(e) => setNewClassGrade(Number(e.target.value))}
                    className="flex h-11 w-full rounded-[var(--radius-control)] border border-border-strong/85 bg-surface px-3 text-sm text-ink focus-visible:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/20 sm:h-10"
                  >
                    {GRADE_OPTIONS.map((g) => (
                      <option key={g} value={g}>
                        Hóa học lớp {g}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5 md:col-span-3">
                  <Label htmlFor="new-class-desc">Mô tả ngắn (tùy chọn)</Label>
                  <Input
                    id="new-class-desc"
                    value={newClassDescription}
                    onChange={(e) => setNewClassDescription(e.target.value)}
                    placeholder="Ví dụ: Học kỳ II, nhóm nâng cao"
                    maxLength={240}
                  />
                </div>
              </div>

              <div className="flex flex-wrap justify-end gap-2 border-t border-border pt-3">
                {classes.length > 0 ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setShowCreateForm(false)}
                  >
                    Hủy
                  </Button>
                ) : null}
                <Button type="submit" size="sm" disabled={createClassMutation.isPending}>
                  {createClassMutation.isPending ? (
                    <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.6} />
                  ) : (
                    <Plus className="h-4 w-4" strokeWidth={1.6} />
                  )}
                  <span>Tạo lớp & sinh mã tham gia</span>
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      ) : null}

      {/* Main Two-Column Workspace */}
      <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
        {/* Left Sidebar: Class List */}
        <Card flat className="lg:col-span-4">
          <CardHeader className="space-y-3 pb-3">
            <div className="flex items-center justify-between gap-2">
              <CardTitle className="text-base">Danh sách lớp của bạn</CardTitle>
              <span className="font-mono text-xs text-ink-muted tabular-nums">
                {classes.length} lớp
              </span>
            </div>

            {/* Active / Archived / All Filter */}
            <div
              role="group"
              aria-label="Lọc trạng thái lớp học"
              className="grid grid-cols-3 gap-1 rounded-[var(--radius-control)] border border-border bg-bg p-1"
            >
              {ARCHIVE_FILTER_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  aria-pressed={archiveFilter === opt.value}
                  onClick={() => setArchiveFilter(opt.value)}
                  className={cn(
                    'rounded-[10px] px-2 py-1.5 text-xs font-semibold transition-colors cursor-pointer',
                    archiveFilter === opt.value
                      ? 'bg-primary text-primary-foreground shadow-xs'
                      : 'text-ink-muted hover:bg-surface-pastel/60 hover:text-ink',
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </CardHeader>

          <CardContent className="space-y-2.5">
            {classesQuery.isPending ? (
              <div className="space-y-2.5" role="status" aria-busy="true">
                <div className="h-24 animate-pulse rounded-[var(--radius-control)] bg-surface-pastel/50" />
                <div className="h-24 animate-pulse rounded-[var(--radius-control)] bg-surface-pastel/50" />
              </div>
            ) : classesQuery.isError ? (
              <LabCallout variant="warning" title="Không tải được danh sách lớp" role="alert">
                {classesQuery.error instanceof ApiError
                  ? classesQuery.error.message
                  : 'Đã xảy ra lỗi khi tải danh sách lớp học.'}
              </LabCallout>
            ) : classes.length === 0 ? (
              <EmptyState
                icon={FolderOpen}
                title={
                  archiveFilter === 'archived'
                    ? 'Chưa có lớp nào được lưu trữ'
                    : 'Bạn chưa có lớp học nào'
                }
                description={
                  archiveFilter === 'archived'
                    ? 'Các lớp sau khi hoàn thành năm học có thể được chuyển vào lưu trữ tại đây.'
                    : 'Tạo lớp học đầu tiên để nhận mã tham gia và bắt đầu giao bài tập cho học sinh.'
                }
              />
            ) : (
              <div className="space-y-2">
                {classes.map((cls) => {
                  const isSelected = cls.id === selectedClassId;
                  return (
                    <button
                      key={cls.id}
                      type="button"
                      onClick={() => {
                        setSelectedClassId(cls.id);
                        setAssignSuccess(null);
                        setAssignError(null);
                      }}
                      className={cn(
                        'w-full rounded-[var(--radius-control)] border p-3.5 text-left transition-colors cursor-pointer',
                        isSelected
                          ? 'border-primary bg-surface-pastel/75 shadow-xs'
                          : 'border-border bg-surface hover:border-border-strong hover:bg-bg',
                      )}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-1.5">
                        <Badge variant={getGradeBadgeVariant(cls.grade_id)}>
                          Hóa {cls.grade_id}
                        </Badge>
                        {cls.is_archived ? (
                          <Badge variant="outline">Đã lưu trữ</Badge>
                        ) : (
                          <span className="font-mono text-[11px] font-semibold tracking-[0.14em] text-primary">
                            {cls.join_code}
                          </span>
                        )}
                      </div>
                      <p className="mt-2 font-display text-sm font-semibold text-ink">
                        {cls.name}
                      </p>
                      {cls.description ? (
                        <p className="mt-0.5 line-clamp-2 text-xs text-ink-muted">
                          {cls.description}
                        </p>
                      ) : null}
                      <div className="mt-2.5 flex flex-wrap items-center gap-3 font-mono text-[11px] text-ink-muted tabular-nums">
                        <span className="inline-flex items-center gap-1">
                          <Users className="h-3.5 w-3.5 text-primary" strokeWidth={1.6} />
                          {cls.member_count} học sinh
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <ClipboardList className="h-3.5 w-3.5 text-primary" strokeWidth={1.6} />
                          {cls.assignment_count} bài tập
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Right Detail Panel */}
        <div className="space-y-6 lg:col-span-8">
          {!selectedClassId ? (
            <EmptyState
              icon={GraduationCap}
              title="Chọn một lớp học để xem chi tiết"
              description="Chọn lớp ở danh sách bên trái hoặc tạo lớp học mới để giao bài tập, theo dõi điểm số và quản lý danh sách học sinh."
            />
          ) : classDetailQuery.isPending ? (
            <Card flat>
              <CardContent className="flex items-center justify-center py-16 text-ink-muted">
                <Loader2 className="mr-2 h-5 w-5 animate-spin text-primary" strokeWidth={1.6} />
                <span className="text-sm">Đang tải thông tin lớp học...</span>
              </CardContent>
            </Card>
          ) : classDetailQuery.isError || !classDetail ? (
            <LabCallout variant="warning" title="Không thể tải chi tiết lớp học" role="alert">
              {classDetailQuery.error instanceof ApiError
                ? classDetailQuery.error.message
                : 'Không tìm thấy lớp học hoặc bạn không có quyền truy cập.'}
            </LabCallout>
          ) : (
            <>
              {/* Selected Class Overview Card */}
              <Card glass className="border-border-strong/75">
                <CardContent className="space-y-5 p-5 sm:p-6">
                  <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant={getGradeBadgeVariant(classDetail.grade_id)}>
                          Hóa học {classDetail.grade_id}
                        </Badge>
                        {classDetail.is_archived ? (
                          <Badge variant="warning">Lớp đã lưu trữ</Badge>
                        ) : (
                          <Badge variant="success">Đang hoạt động</Badge>
                        )}
                        <span className="font-mono text-xs text-ink-muted">
                          Tạo ngày {formatDateVi(classDetail.created_at)}
                        </span>
                      </div>
                      <h2 className="font-display text-xl font-bold tracking-tight text-ink sm:text-2xl">
                        {classDetail.name}
                      </h2>
                      {classDetail.description ? (
                        <p className="text-sm leading-relaxed text-ink-body">
                          {classDetail.description}
                        </p>
                      ) : null}
                    </div>

                    {/* Join Code Box */}
                    <div className="flex flex-col items-start gap-2 rounded-[var(--radius-control)] border border-border-strong/80 bg-white/85 px-4 py-3 md:items-end">
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                        Mã tham gia lớp
                      </span>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-lg font-bold tracking-[0.2em] text-primary">
                          {classDetail.join_code}
                        </span>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => void handleCopyJoinCode(classDetail.join_code)}
                          aria-label={`Sao chép mã lớp ${classDetail.join_code}`}
                        >
                          {copiedCode === classDetail.join_code ? (
                            <>
                              <Check className="h-3.5 w-3.5 text-success" strokeWidth={1.8} />
                              <span>Đã chép</span>
                            </>
                          ) : (
                            <>
                              <Copy className="h-3.5 w-3.5" strokeWidth={1.6} />
                              <span>Sao chép</span>
                            </>
                          )}
                        </Button>
                      </div>
                    </div>
                  </div>

                  {/* Class actions + Tabs */}
                  <div className="flex flex-col gap-3 border-t border-border pt-4 sm:flex-row sm:items-center sm:justify-between">
                    <div
                      role="tablist"
                      aria-label="Mục quản lý lớp học"
                      className="inline-flex rounded-full border border-border bg-white/80 p-1"
                    >
                      <button
                        type="button"
                        role="tab"
                        aria-selected={activeTab === 'assignments'}
                        onClick={() => setActiveTab('assignments')}
                        className={cn(
                          'inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold transition-colors cursor-pointer',
                          activeTab === 'assignments'
                            ? 'bg-primary text-primary-foreground'
                            : 'text-ink-muted hover:text-ink',
                        )}
                      >
                        <ClipboardList className="h-3.5 w-3.5" strokeWidth={1.6} />
                        <span>Bài tập & Báo cáo ({classDetail.assignments.length})</span>
                      </button>
                      <button
                        type="button"
                        role="tab"
                        aria-selected={activeTab === 'members'}
                        onClick={() => setActiveTab('members')}
                        className={cn(
                          'inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold transition-colors cursor-pointer',
                          activeTab === 'members'
                            ? 'bg-primary text-primary-foreground'
                            : 'text-ink-muted hover:text-ink',
                        )}
                      >
                        <Users className="h-3.5 w-3.5" strokeWidth={1.6} />
                        <span>Học sinh trong lớp ({classDetail.members.length})</span>
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={openEditClassDialog}
                      >
                        <Pencil className="h-3.5 w-3.5" strokeWidth={1.6} />
                        <span>Chỉnh sửa lớp</span>
                      </Button>
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        disabled={updateClassMutation.isPending}
                        onClick={() =>
                          updateClassMutation.mutate({
                            classId: classDetail.id,
                            payload: { is_archived: !classDetail.is_archived },
                          })
                        }
                      >
                        {classDetail.is_archived ? (
                          <>
                            <ArchiveRestore className="h-3.5 w-3.5" strokeWidth={1.6} />
                            <span>Khôi phục lớp</span>
                          </>
                        ) : (
                          <>
                            <Archive className="h-3.5 w-3.5" strokeWidth={1.6} />
                            <span>Lưu trữ lớp</span>
                          </>
                        )}
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* TAB 1: ASSIGNMENTS & REPORT */}
              {activeTab === 'assignments' ? (
                <div className="space-y-6">
                  {/* Assign New Task Card */}
                  <Card flat>
                    <CardHeader className="pb-3">
                      <CardTitle className="text-base">Giao bài tập mới cho lớp</CardTitle>
                      <CardDescription className="text-xs">
                        Chỉ chọn từ các đề thi đã xuất bản của chính bạn. Có thể đặt tiêu đề riêng,
                        hướng dẫn làm bài và hạn nộp theo múi giờ máy tính hiện tại.
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      {classDetail.is_archived ? (
                        <LabCallout variant="warning" title="Lớp đang ở trạng thái lưu trữ">
                          Hãy khôi phục lớp học trước khi giao thêm bài tập mới cho học sinh.
                        </LabCallout>
                      ) : publishedExamsQuery.isPending ? (
                        <div className="h-28 animate-pulse rounded-[var(--radius-control)] bg-surface-pastel/50" />
                      ) : publishedExamsQuery.isError ? (
                        <LabCallout
                          variant="warning"
                          title="Không tải được danh sách đề thi"
                          role="alert"
                        >
                          {publishedExamsQuery.error instanceof ApiError
                            ? publishedExamsQuery.error.message
                            : 'Đã xảy ra lỗi khi tải danh sách đề thi đã xuất bản.'}
                        </LabCallout>
                      ) : publishedExams.length === 0 ? (
                        <LabCallout variant="lavender" title="Chưa có đề thi nào được xuất bản">
                          <div className="space-y-3">
                            <p>
                              Bạn cần có ít nhất một đề thi ở trạng thái{' '}
                              <strong className="font-semibold text-ink">Đã xuất bản</strong> để
                              giao bài tập cho lớp.
                            </p>
                            <Button asChild size="sm">
                              <Link to="/admin/exams/new">
                                <FilePlus2 className="h-4 w-4" strokeWidth={1.6} />
                                <span>Tạo đề thi mới</span>
                              </Link>
                            </Button>
                          </div>
                        </LabCallout>
                      ) : (
                        <form onSubmit={handleCreateAssignmentSubmit} className="space-y-4">
                          {assignError ? (
                            <LabCallout variant="warning" title="Chưa thể giao bài" role="alert">
                              {assignError}
                            </LabCallout>
                          ) : null}
                          {assignSuccess ? (
                            <LabCallout variant="lavender" title="Giao bài thành công" role="status">
                              {assignSuccess}
                            </LabCallout>
                          ) : null}

                          <div className="grid gap-4 md:grid-cols-12">
                            <div className="space-y-1.5 md:col-span-7">
                              <Label htmlFor="assign-exam">Đề thi đã xuất bản</Label>
                              <select
                                id="assign-exam"
                                value={assignExamId}
                                onChange={(e) => setAssignExamId(e.target.value)}
                                className="flex h-11 w-full rounded-[var(--radius-control)] border border-border-strong/85 bg-surface px-3 text-sm text-ink focus-visible:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/20 sm:h-10"
                                required
                              >
                                {publishedExams.map((exam) => (
                                  <option key={exam.id} value={exam.id}>
                                    [Hóa {exam.grade_id}] {exam.title} ({exam.duration_minutes} phút ·{' '}
                                    {exam.total_points}đ)
                                  </option>
                                ))}
                              </select>
                            </div>

                            <div className="space-y-1.5 md:col-span-5">
                              <Label htmlFor="assign-due-at">Hạn nộp bài (tùy chọn)</Label>
                              <Input
                                id="assign-due-at"
                                type="datetime-local"
                                value={assignDueAtLocal}
                                onChange={(e) => setAssignDueAtLocal(e.target.value)}
                              />
                              {previewDueIso ? (
                                <p className="text-[11px] text-ink-muted">
                                  Hạn nộp giờ địa phương: {formatDateTimeVi(previewDueIso)}
                                </p>
                              ) : null}
                            </div>
                          </div>

                          <div className="grid gap-4 md:grid-cols-12">
                            <div className="space-y-1.5 md:col-span-5">
                              <Label htmlFor="assign-title">
                                Tiêu đề bài giao (tùy chọn, mặc định theo tên đề)
                              </Label>
                              <Input
                                id="assign-title"
                                value={assignTitle}
                                onChange={(e) => setAssignTitle(e.target.value)}
                                placeholder="Ví dụ: Bài tập tuần 4 — Este & Lipit"
                                maxLength={180}
                              />
                            </div>
                            <div className="space-y-1.5 md:col-span-7">
                              <Label htmlFor="assign-instructions">
                                Ghi chú / dặn dò học sinh (tùy chọn)
                              </Label>
                              <Input
                                id="assign-instructions"
                                value={assignInstructions}
                                onChange={(e) => setAssignInstructions(e.target.value)}
                                placeholder="Ví dụ: Làm bài nghiêm túc, xem lại bảng tuần hoàn trước khi làm."
                                maxLength={500}
                              />
                            </div>
                          </div>

                          <div className="flex justify-end border-t border-border pt-3">
                            <Button
                              type="submit"
                              size="sm"
                              disabled={createAssignmentMutation.isPending}
                            >
                              {createAssignmentMutation.isPending ? (
                                <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.6} />
                              ) : (
                                <Plus className="h-4 w-4" strokeWidth={1.6} />
                              )}
                              <span>Giao bài tập cho lớp</span>
                            </Button>
                          </div>
                        </form>
                      )}
                    </CardContent>
                  </Card>

                  {/* Assigned Tasks List */}
                  <Card flat>
                    <CardHeader className="pb-3">
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <CardTitle className="text-base">Danh sách bài tập đã giao</CardTitle>
                          <CardDescription className="text-xs">
                            Nhấp vào một bài tập để mở báo cáo chi tiết và nhập nhận xét riêng cho
                            từng học sinh.
                          </CardDescription>
                        </div>
                        <span className="font-mono text-xs text-ink-muted tabular-nums">
                          {classDetail.assignments.length} bài tập
                        </span>
                      </div>
                    </CardHeader>
                    <CardContent>
                      {classDetail.assignments.length === 0 ? (
                        <EmptyState
                          icon={ClipboardList}
                          title="Lớp chưa có bài tập nào"
                          description="Chọn một đề thi đã xuất bản ở khung phía trên để giao bài tập đầu tiên cho lớp."
                        />
                      ) : (
                        <div className="space-y-2.5">
                          {classDetail.assignments.map((assignment) => {
                            const isSelected = assignment.id === selectedAssignmentId;
                            return (
                              <div
                                key={assignment.id}
                                className={cn(
                                  'flex flex-col gap-3 rounded-[var(--radius-control)] border p-4 transition-colors sm:flex-row sm:items-center sm:justify-between',
                                  isSelected
                                    ? 'border-primary bg-surface-pastel/65'
                                    : 'border-border bg-surface hover:border-border-strong',
                                )}
                              >
                                <button
                                  type="button"
                                  onClick={() => setSelectedAssignmentId(assignment.id)}
                                  className="min-w-0 flex-1 text-left cursor-pointer"
                                >
                                  <div className="flex flex-wrap items-center gap-2">
                                    <span className="font-display text-sm font-semibold text-ink">
                                      {assignment.title}
                                    </span>
                                    {isSelected ? (
                                      <Badge variant="pink">Đang xem báo cáo</Badge>
                                    ) : null}
                                  </div>
                                  {assignment.exam_title &&
                                  assignment.exam_title !== assignment.title ? (
                                    <p className="mt-0.5 text-xs text-ink-muted">
                                      Đề nguồn: {assignment.exam_title}
                                    </p>
                                  ) : null}
                                  <div className="mt-1.5 flex flex-wrap items-center gap-3 font-mono text-xs text-ink-muted tabular-nums">
                                    <span className="inline-flex items-center gap-1">
                                      <Calendar className="h-3.5 w-3.5" strokeWidth={1.6} />
                                      Hạn nộp:{' '}
                                      {assignment.due_at
                                        ? formatDateTimeVi(assignment.due_at)
                                        : 'Không giới hạn'}
                                    </span>
                                    <span>Giao ngày {formatDateVi(assignment.created_at)}</span>
                                  </div>
                                </button>

                                <div className="flex shrink-0 items-center gap-2">
                                  <Button
                                    type="button"
                                    size="sm"
                                    variant={isSelected ? 'default' : 'outline'}
                                    onClick={() => setSelectedAssignmentId(assignment.id)}
                                  >
                                    <BarChart3 className="h-3.5 w-3.5" strokeWidth={1.6} />
                                    <span>Báo cáo</span>
                                  </Button>
                                  <Button
                                    type="button"
                                    size="icon"
                                    variant="ghost"
                                    aria-label={`Xóa bài tập ${assignment.title}`}
                                    onClick={() =>
                                      setConfirmAction({
                                        type: 'delete-assignment',
                                        assignment,
                                      })
                                    }
                                    className="text-ink-muted hover:text-danger"
                                  >
                                    <Trash2 className="h-4 w-4" strokeWidth={1.6} />
                                  </Button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </CardContent>
                  </Card>

                  {/* Live Assignment Report */}
                  {selectedAssignmentId ? (
                    <Card flat>
                      <CardHeader className="pb-4">
                        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <Badge variant="pink">
                                <BarChart3 className="h-3 w-3" strokeWidth={1.6} />
                                <span>Báo cáo bài tập</span>
                              </Badge>
                              {report ? (
                                <span className="font-mono text-xs text-ink-muted">
                                  Thang điểm {report.assignment.max_score}
                                </span>
                              ) : null}
                            </div>
                            <CardTitle className="text-lg">
                              {report ? report.assignment.title : 'Đang tải báo cáo bài tập...'}
                            </CardTitle>
                            {report ? (
                              <CardDescription className="text-xs">
                                Đề thi: {report.assignment.exam_title} · Hạn nộp:{' '}
                                {report.assignment.due_at
                                  ? formatDateTimeVi(report.assignment.due_at)
                                  : 'Không giới hạn'}
                              </CardDescription>
                            ) : null}
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => void reportQuery.refetch()}
                            >
                              <RefreshCw className="h-3.5 w-3.5" strokeWidth={1.6} />
                              <span>Cập nhật</span>
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              disabled={!report}
                              onClick={() => {
                                if (report) exportReportToCsv(report);
                              }}
                            >
                              <Download className="h-4 w-4" strokeWidth={1.6} />
                              <span>Xuất báo cáo CSV (mở bằng Excel)</span>
                            </Button>
                          </div>
                        </div>
                      </CardHeader>

                      <CardContent className="space-y-5">
                        {reportQuery.isPending ? (
                          <div className="flex items-center justify-center py-12 text-ink-muted">
                            <Loader2
                              className="mr-2 h-5 w-5 animate-spin text-primary"
                              strokeWidth={1.6}
                            />
                            <span className="text-sm">Đang tổng hợp dữ liệu nộp bài...</span>
                          </div>
                        ) : reportQuery.isError || !report ? (
                          <LabCallout
                            variant="warning"
                            title="Không thể tải báo cáo bài tập"
                            role="alert"
                          >
                            {reportQuery.error instanceof ApiError
                              ? reportQuery.error.message
                              : 'Đã xảy ra lỗi khi tải báo cáo bài tập.'}
                          </LabCallout>
                        ) : (
                          <>
                            {report.assignment.instructions ? (
                              <LabCallout variant="lavender" title="Hướng dẫn đã giao cho lớp">
                                {report.assignment.instructions}
                              </LabCallout>
                            ) : null}

                            {/* Summary Metric Cards */}
                            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                              <div className="rounded-[16px] border border-success/25 bg-success-bg/70 p-3.5">
                                <div className="flex items-center justify-between text-xs font-medium text-success">
                                  <span>Đúng hạn</span>
                                  <CheckCircle2 className="h-4 w-4" strokeWidth={1.6} />
                                </div>
                                <p className="mt-1.5 font-display text-2xl font-bold text-ink tabular-nums">
                                  {report.summary.on_time_count}
                                </p>
                              </div>

                              <div className="rounded-[16px] border border-warning-border bg-warning-bg/85 p-3.5">
                                <div className="flex items-center justify-between text-xs font-medium text-warning">
                                  <span>Nộp trễ</span>
                                  <Clock className="h-4 w-4" strokeWidth={1.6} />
                                </div>
                                <p className="mt-1.5 font-display text-2xl font-bold text-ink tabular-nums">
                                  {report.summary.late_count}
                                </p>
                              </div>

                              <div className="rounded-[16px] border border-border-strong/70 bg-surface-pastel/65 p-3.5">
                                <div className="flex items-center justify-between text-xs font-medium text-ink">
                                  <span>Đang làm</span>
                                  <Loader2 className="h-4 w-4 text-primary" strokeWidth={1.6} />
                                </div>
                                <p className="mt-1.5 font-display text-2xl font-bold text-ink tabular-nums">
                                  {report.summary.in_progress_count}
                                </p>
                              </div>

                              <div className="rounded-[16px] border border-border bg-bg p-3.5">
                                <div className="flex items-center justify-between text-xs font-medium text-ink-muted">
                                  <span>Chưa làm</span>
                                  <Users className="h-4 w-4" strokeWidth={1.6} />
                                </div>
                                <p className="mt-1.5 font-display text-2xl font-bold text-ink tabular-nums">
                                  {report.summary.pending_count}
                                </p>
                              </div>

                              <div className="rounded-[16px] border border-border-strong/80 bg-surface-pink p-3.5">
                                <div className="flex items-center justify-between text-xs font-medium text-primary">
                                  <span>Điểm trung bình</span>
                                  <TrendingUp className="h-4 w-4" strokeWidth={1.6} />
                                </div>
                                <p className="mt-1.5 font-display text-2xl font-bold text-primary tabular-nums">
                                  {report.summary.avg_score !== null
                                    ? report.summary.avg_score
                                    : '—'}
                                  <span className="text-xs font-normal text-ink-muted">
                                    {' '}
                                    / {report.assignment.max_score}
                                  </span>
                                </p>
                              </div>
                            </div>

                            {/* Visual Stacked Distribution Bar + Completion Progress */}
                            <div className="space-y-4 rounded-[var(--radius-control)] border border-border bg-bg/70 p-4">
                              <LabProgress
                                completed={report.summary.submitted_count}
                                total={report.summary.total_members}
                                label="Tỷ lệ hoàn thành nộp bài của cả lớp"
                              />

                              {report.summary.total_members > 0 ? (
                                <div className="space-y-2">
                                  <div className="flex items-center justify-between text-xs text-ink-muted">
                                    <span className="font-medium">Phân bố trạng thái nộp bài</span>
                                    <span className="font-mono tabular-nums">
                                      Tổng {report.summary.total_members} học sinh
                                    </span>
                                  </div>
                                  <div
                                    className="flex h-3.5 w-full overflow-hidden rounded-full border border-border-strong/60 bg-white"
                                    role="img"
                                    aria-label={`Phân bố nộp bài: ${report.summary.on_time_count} đúng hạn, ${report.summary.late_count} nộp trễ, ${report.summary.in_progress_count} đang làm, ${report.summary.pending_count} chưa làm`}
                                  >
                                    {distributionSegments.map((seg) =>
                                      seg.count > 0 ? (
                                        <div
                                          key={seg.key}
                                          style={{ width: `${seg.percent}%` }}
                                          title={`${seg.label}: ${seg.count} (${Math.round(seg.percent)}%)`}
                                          className={cn(
                                            'h-full transition-[width] duration-300',
                                            seg.barClass,
                                          )}
                                        />
                                      ) : null,
                                    )}
                                  </div>
                                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-ink-muted">
                                    {distributionSegments.map((seg) => (
                                      <span
                                        key={seg.key}
                                        className="inline-flex items-center gap-1.5 font-mono tabular-nums"
                                      >
                                        <span
                                          className={cn('h-2.5 w-2.5 rounded-full', seg.dotClass)}
                                          aria-hidden="true"
                                        />
                                        <span>
                                          {seg.label}: {seg.count} ({Math.round(seg.percent)}%)
                                        </span>
                                      </span>
                                    ))}
                                  </div>
                                </div>
                              ) : null}
                            </div>

                            {feedbackError ? (
                              <LabCallout
                                variant="warning"
                                title="Không lưu được nhận xét"
                                role="alert"
                              >
                                {feedbackError}
                              </LabCallout>
                            ) : null}

                            {/* Per-student report table */}
                            {report.rows.length === 0 ? (
                              <EmptyState
                                icon={Users}
                                title="Lớp chưa có học sinh tham gia"
                                description={`Chia sẻ mã tham gia ${classDetail.join_code} cho học sinh để theo dõi tiến độ làm bài tại đây.`}
                              />
                            ) : (
                              <div className="overflow-x-auto rounded-[var(--radius-control)] border border-border">
                                <table className="w-full text-left text-sm">
                                  <thead className="border-b border-border bg-surface-pastel/75 text-xs text-ink">
                                    <tr>
                                      <th scope="col" className="px-4 py-3 font-semibold">
                                        Học sinh
                                      </th>
                                      <th scope="col" className="px-3 py-3 font-semibold">
                                        Trạng thái
                                      </th>
                                      <th scope="col" className="px-3 py-3 font-semibold">
                                        Điểm số
                                      </th>
                                      <th scope="col" className="px-3 py-3 font-semibold">
                                        Thời gian nộp
                                      </th>
                                      <th
                                        scope="col"
                                        className="min-w-[260px] px-4 py-3 font-semibold"
                                      >
                                        Nhận xét riêng cho học sinh
                                      </th>
                                    </tr>
                                  </thead>
                                  <tbody className="divide-y divide-border bg-surface">
                                    {report.rows.map((row) => {
                                      const statusInfo = STATUS_META[row.status];
                                      const draftKey = `${report.assignment.id}:${row.student_id}`;
                                      const currentFeedback =
                                        draftKey in feedbackDrafts
                                          ? feedbackDrafts[draftKey]!
                                          : (row.teacher_feedback ?? '');
                                      const isDirty =
                                        draftKey in feedbackDrafts &&
                                        currentFeedback.trim() !==
                                          (row.teacher_feedback ?? '').trim();
                                      const isSaving = savingFeedbackKey === draftKey;
                                      const isSaved = savedFeedbackKey === draftKey;

                                      return (
                                        <tr
                                          key={row.student_id}
                                          className="align-top transition-colors hover:bg-bg/70"
                                        >
                                          <td className="px-4 py-3.5">
                                            <p className="font-medium text-ink">{row.full_name}</p>
                                            <p className="font-mono text-xs text-ink-muted">
                                              @{row.username}
                                            </p>
                                          </td>
                                          <td className="px-3 py-3.5">
                                            <Badge variant={statusInfo.badgeVariant}>
                                              {statusInfo.label}
                                            </Badge>
                                          </td>
                                          <td className="px-3 py-3.5 font-mono text-sm font-semibold text-ink tabular-nums">
                                            {row.score !== null
                                              ? `${row.score} / ${row.max_score}`
                                              : '—'}
                                          </td>
                                          <td className="px-3 py-3.5 font-mono text-xs text-ink-muted tabular-nums">
                                            {formatDateTimeVi(row.submitted_at)}
                                          </td>
                                          <td className="px-4 py-3">
                                            <div className="space-y-1.5">
                                              <label
                                                htmlFor={`feedback-${row.student_id}`}
                                                className="sr-only"
                                              >
                                                Nhận xét riêng cho {row.full_name}
                                              </label>
                                              <div className="flex items-start gap-2">
                                                <textarea
                                                  id={`feedback-${row.student_id}`}
                                                  rows={2}
                                                  value={currentFeedback}
                                                  onChange={(e) =>
                                                    setFeedbackDrafts((prev) => ({
                                                      ...prev,
                                                      [draftKey]: e.target.value,
                                                    }))
                                                  }
                                                  placeholder="Nhập nhận xét riêng (chỉ học sinh này nhìn thấy)..."
                                                  maxLength={1000}
                                                  className="min-h-[60px] flex-1 rounded-[12px] border border-border-strong/80 bg-white px-3 py-2 text-xs leading-relaxed text-ink placeholder:text-ink-muted/65 focus-visible:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/20"
                                                />
                                                <Button
                                                  type="button"
                                                  size="sm"
                                                  variant={isDirty ? 'default' : 'outline'}
                                                  disabled={isSaving}
                                                  onClick={() =>
                                                    feedbackMutation.mutate({
                                                      classId: classDetail.id,
                                                      assignmentId: report.assignment.id,
                                                      studentId: row.student_id,
                                                      feedback: currentFeedback.trim() || null,
                                                    })
                                                  }
                                                  className="shrink-0"
                                                >
                                                  {isSaving ? (
                                                    <Loader2
                                                      className="h-3.5 w-3.5 animate-spin"
                                                      strokeWidth={1.6}
                                                    />
                                                  ) : isSaved ? (
                                                    <Check
                                                      className="h-3.5 w-3.5 text-success"
                                                      strokeWidth={1.8}
                                                    />
                                                  ) : (
                                                    <Save className="h-3.5 w-3.5" strokeWidth={1.6} />
                                                  )}
                                                  <span>{isSaved ? 'Đã lưu' : 'Lưu'}</span>
                                                </Button>
                                              </div>
                                              {row.feedback_updated_at ? (
                                                <p className="inline-flex items-center gap-1 font-mono text-[11px] text-ink-muted">
                                                  <MessageSquare
                                                    className="h-3 w-3 text-primary"
                                                    strokeWidth={1.6}
                                                  />
                                                  <span>
                                                    Cập nhật {formatDateTimeVi(row.feedback_updated_at)}
                                                  </span>
                                                </p>
                                              ) : null}
                                            </div>
                                          </td>
                                        </tr>
                                      );
                                    })}
                                  </tbody>
                                </table>
                              </div>
                            )}
                          </>
                        )}
                      </CardContent>
                    </Card>
                  ) : null}
                </div>
              ) : (
                /* TAB 2: MEMBERS MANAGEMENT */
                <Card flat>
                  <CardHeader className="pb-3">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <CardTitle className="text-base">
                          Danh sách học sinh trong lớp ({classDetail.members.length})
                        </CardTitle>
                        <CardDescription className="text-xs">
                          Học sinh tham gia lớp bằng mã{' '}
                          <span className="font-mono font-semibold text-ink">
                            {classDetail.join_code}
                          </span>
                          .
                        </CardDescription>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <LabCallout variant="lavender" title="Lưu ý về dữ liệu học tập của học sinh">
                      Xóa học sinh khỏi lớp chỉ ngắt liên kết thành viên với lớp học này và{' '}
                      <strong className="font-semibold text-ink">
                        không xóa lịch sử làm bài, điểm số hay tiến độ học tập chung
                      </strong>{' '}
                      của học sinh trên CHEMORA.
                    </LabCallout>

                    {classDetail.members.length === 0 ? (
                      <EmptyState
                        icon={Users}
                        title="Chưa có học sinh nào tham gia lớp"
                        description={`Gửi mã tham gia ${classDetail.join_code} cho học sinh để các em vào mục Lớp học và tham gia lớp của bạn.`}
                      />
                    ) : (
                      <div className="overflow-x-auto rounded-[var(--radius-control)] border border-border">
                        <table className="w-full text-left text-sm">
                          <thead className="border-b border-border bg-surface-pastel/75 text-xs text-ink">
                            <tr>
                              <th scope="col" className="px-4 py-3 font-semibold">
                                Học sinh
                              </th>
                              <th scope="col" className="px-4 py-3 font-semibold">
                                Tên đăng nhập
                              </th>
                              <th scope="col" className="px-4 py-3 font-semibold">
                                Ngày tham gia
                              </th>
                              <th scope="col" className="px-4 py-3 text-right font-semibold">
                                Thao tác
                              </th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-border bg-surface">
                            {classDetail.members.map((member) => (
                              <tr
                                key={member.student_id}
                                className="transition-colors hover:bg-bg/70"
                              >
                                <td className="px-4 py-3.5 font-medium text-ink">
                                  {member.full_name}
                                </td>
                                <td className="px-4 py-3.5 font-mono text-xs text-ink-muted">
                                  @{member.username}
                                </td>
                                <td className="px-4 py-3.5 font-mono text-xs text-ink-muted tabular-nums">
                                  {formatDateTimeVi(member.joined_at)}
                                </td>
                                <td className="px-4 py-3.5 text-right">
                                  <Button
                                    type="button"
                                    size="sm"
                                    variant="outline"
                                    onClick={() =>
                                      setConfirmAction({
                                        type: 'remove-member',
                                        member,
                                      })
                                    }
                                    className="border-danger/30 text-danger hover:border-danger hover:bg-danger-bg hover:text-danger"
                                  >
                                    <UserMinus className="h-3.5 w-3.5" strokeWidth={1.6} />
                                    <span>Xóa khỏi lớp</span>
                                  </Button>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </CardContent>
                </Card>
              )}
            </>
          )}
        </div>
      </div>

      {/* Native <dialog> Modal: Edit Class Info */}
      <dialog
        ref={editDialogRef}
        aria-labelledby="edit-class-dialog-title"
        className="m-auto w-[min(92vw,520px)] rounded-[var(--radius-card)] border border-border-strong/80 bg-surface p-0 text-ink shadow-[var(--shadow-shell)] backdrop:bg-plum-ink/35 backdrop:backdrop-blur-xs"
      >
        <form onSubmit={handleEditClassSubmit} className="space-y-4 p-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2
                id="edit-class-dialog-title"
                className="font-display text-lg font-bold text-ink"
              >
                Chỉnh sửa thông tin lớp học
              </h2>
              <p className="mt-0.5 text-xs text-ink-muted">
                Mã tham gia lớp sẽ được giữ nguyên sau khi cập nhật thông tin.
              </p>
            </div>
            <button
              type="button"
              onClick={() => editDialogRef.current?.close()}
              className="rounded-full p-1.5 text-ink-muted hover:bg-surface-pastel/70 hover:text-ink cursor-pointer"
              aria-label="Đóng hộp thoại"
            >
              <X className="h-4 w-4" strokeWidth={1.6} />
            </button>
          </div>

          {editClassError ? (
            <LabCallout variant="warning" title="Không thể cập nhật" role="alert">
              {editClassError}
            </LabCallout>
          ) : null}

          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="edit-class-name">Tên lớp học</Label>
              <Input
                id="edit-class-name"
                value={editClassName}
                onChange={(e) => setEditClassName(e.target.value)}
                maxLength={120}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="edit-class-grade">Khối lớp</Label>
              <select
                id="edit-class-grade"
                value={editClassGrade}
                onChange={(e) => setEditClassGrade(Number(e.target.value))}
                className="flex h-11 w-full rounded-[var(--radius-control)] border border-border-strong/85 bg-surface px-3 text-sm text-ink focus-visible:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/20 sm:h-10"
              >
                {GRADE_OPTIONS.map((g) => (
                  <option key={g} value={g}>
                    Hóa học lớp {g}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="edit-class-desc">Mô tả lớp học</Label>
              <textarea
                id="edit-class-desc"
                rows={3}
                value={editClassDescription}
                onChange={(e) => setEditClassDescription(e.target.value)}
                maxLength={240}
                placeholder="Ghi chú về lịch học hoặc mục tiêu ôn tập của lớp..."
                className="w-full rounded-[var(--radius-control)] border border-border-strong/85 bg-surface px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-muted/65 focus-visible:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/20"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 border-t border-border pt-4">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => editDialogRef.current?.close()}
            >
              Hủy
            </Button>
            <Button type="submit" size="sm" disabled={updateClassMutation.isPending}>
              {updateClassMutation.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.6} />
              ) : (
                <Save className="h-4 w-4" strokeWidth={1.6} />
              )}
              <span>Lưu thay đổi</span>
            </Button>
          </div>
        </form>
      </dialog>

      {/* Native <dialog> Modal: Confirm Destructive Action */}
      <dialog
        ref={confirmDialogRef}
        onCancel={(e) => {
          e.preventDefault();
          setConfirmAction(null);
        }}
        aria-labelledby="confirm-action-title"
        className="m-auto w-[min(92vw,460px)] rounded-[var(--radius-card)] border border-border-strong/80 bg-surface p-0 text-ink shadow-[var(--shadow-shell)] backdrop:bg-plum-ink/35 backdrop:backdrop-blur-xs"
      >
        <div className="space-y-4 p-6">
          <div className="flex items-start justify-between gap-3">
            <h2 id="confirm-action-title" className="font-display text-lg font-bold text-ink">
              {confirmAction?.type === 'remove-member'
                ? 'Xác nhận xóa học sinh khỏi lớp'
                : 'Xác nhận xóa bài tập đã giao'}
            </h2>
            <button
              type="button"
              onClick={() => setConfirmAction(null)}
              className="rounded-full p-1.5 text-ink-muted hover:bg-surface-pastel/70 hover:text-ink cursor-pointer"
              aria-label="Đóng hộp thoại xác nhận"
            >
              <X className="h-4 w-4" strokeWidth={1.6} />
            </button>
          </div>

          <p className="text-sm leading-relaxed text-ink-body">
            {confirmAction?.type === 'remove-member' ? (
              <>
                Bạn có chắc muốn xóa học sinh{' '}
                <strong className="font-semibold text-ink">{confirmAction.member.full_name}</strong>{' '}
                (@{confirmAction.member.username}) khỏi lớp học này? Lịch sử làm bài và tiến độ
                chung của học sinh trên CHEMORA vẫn được giữ nguyên.
              </>
            ) : confirmAction?.type === 'delete-assignment' ? (
              <>
                Bạn có chắc muốn gỡ bài tập{' '}
                <strong className="font-semibold text-ink">
                  {confirmAction.assignment.title}
                </strong>{' '}
                khỏi lớp này? Đề thi gốc và các lượt bài đã nộp của học sinh sẽ không bị xóa khỏi hệ
                thống.
              </>
            ) : null}
          </p>

          <div className="flex justify-end gap-2 border-t border-border pt-4">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setConfirmAction(null)}
            >
              Hủy
            </Button>
            <Button
              type="button"
              variant="destructive"
              size="sm"
              disabled={removeMemberMutation.isPending || deleteAssignmentMutation.isPending}
              onClick={handleConfirmProceed}
            >
              {removeMemberMutation.isPending || deleteAssignmentMutation.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.6} />
              ) : (
                <Trash2 className="h-4 w-4" strokeWidth={1.6} />
              )}
              <span>
                {confirmAction?.type === 'remove-member' ? 'Xóa khỏi lớp' : 'Xóa bài tập'}
              </span>
            </Button>
          </div>
        </div>
      </dialog>
    </div>
  );
}

export default AdminClassesPage;
