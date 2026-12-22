import { type FormEvent, useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  ArrowRight,
  Award,
  BookOpen,
  Calendar,
  CheckCircle2,
  ClipboardList,
  Clock,
  GraduationCap,
  Hash,
  Loader2,
  MessageSquare,
  Play,
  RefreshCw,
  UserCheck,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import {
  type AssignmentSubmissionStatus,
  type StudentClassAssignment,
  fetchStudentClassDetail,
  fetchStudentClasses,
  joinStudentClass,
  startStudentClassAssignment,
  studentClassesQueryKeys,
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
import { cn } from '@/lib/utils';

const STATUS_META: Record<
  AssignmentSubmissionStatus,
  { label: string; variant: 'success' | 'warning' | 'lavender' | 'outline' }
> = {
  on_time: { label: 'Đã nộp đúng hạn', variant: 'success' },
  late: { label: 'Nộp trễ hạn', variant: 'warning' },
  in_progress: { label: 'Đang làm dở', variant: 'lavender' },
  pending: { label: 'Chưa làm', variant: 'outline' },
};

const EXAM_CATEGORY_LABELS: Record<string, string> = {
  practice: 'Luyện tập',
  chapter_test: 'Kiểm tra chương',
  semester: 'Ôn thi học kỳ',
  thpt_mock: 'Thi thử THPT',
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

function isAssignmentOverdue(assignment: StudentClassAssignment): boolean {
  if (!assignment.due_at) return false;
  if (assignment.status === 'on_time' || assignment.status === 'late') return false;
  const dueMs = new Date(assignment.due_at).getTime();
  return !Number.isNaN(dueMs) && Date.now() > dueMs;
}

export function StudentClassesPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [joinCode, setJoinCode] = useState('');
  const [joinError, setJoinError] = useState<string | null>(null);
  const [joinSuccess, setJoinSuccess] = useState<string | null>(null);
  const [selectedClassId, setSelectedClassId] = useState<string>('');
  const [startingAssignmentId, setStartingAssignmentId] = useState<string | null>(null);
  const [startError, setStartError] = useState<string | null>(null);

  const classesQuery = useQuery({
    queryKey: studentClassesQueryKeys.list(),
    queryFn: fetchStudentClasses,
  });

  const classes = classesQuery.data ?? [];

  useEffect(() => {
    if (classes.length === 0) {
      if (selectedClassId !== '') setSelectedClassId('');
      return;
    }
    if (!selectedClassId || !classes.some((c) => c.id === selectedClassId)) {
      setSelectedClassId(classes[0]!.id);
    }
  }, [classes, selectedClassId]);

  const classDetailQuery = useQuery({
    queryKey: studentClassesQueryKeys.detail(selectedClassId),
    queryFn: () => fetchStudentClassDetail(selectedClassId),
    enabled: Boolean(selectedClassId),
  });

  const classDetail = classDetailQuery.data;

  const joinMutation = useMutation({
    mutationFn: joinStudentClass,
    onSuccess: (result) => {
      setJoinError(null);
      setJoinCode('');
      setSelectedClassId(result.class_id);
      setJoinSuccess(
        result.already_joined
          ? `Bạn đã là thành viên của lớp "${result.name}".`
          : `Đã tham gia thành công lớp "${result.name}".`,
      );
      void queryClient.invalidateQueries({ queryKey: studentClassesQueryKeys.all });
    },
    onError: (err) => {
      setJoinSuccess(null);
      setJoinError(
        err instanceof ApiError
          ? err.message
          : 'Không thể tham gia lớp học. Vui lòng kiểm tra lại mã tham gia.',
      );
    },
  });

  const startAssignmentMutation = useMutation({
    mutationFn: ({ classId, assignmentId }: { classId: string; assignmentId: string }) =>
      startStudentClassAssignment(classId, assignmentId),
    onMutate: (vars) => {
      setStartingAssignmentId(vars.assignmentId);
      setStartError(null);
    },
    onSuccess: (res) => {
      setStartingAssignmentId(null);
      void queryClient.invalidateQueries({ queryKey: studentClassesQueryKeys.all });
      if (res.already_submitted) {
        navigate(`/app/results/${res.attempt_id}`);
      } else {
        navigate(`/app/exams/${res.exam_id}/attempt/${res.attempt_id}`);
      }
    },
    onError: (err) => {
      setStartingAssignmentId(null);
      setStartError(
        err instanceof ApiError
          ? err.message
          : 'Không thể mở bài tập lúc này. Vui lòng thử lại sau.',
      );
    },
  });

  const handleJoinSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setJoinError(null);
    setJoinSuccess(null);
    const cleaned = joinCode.trim().toUpperCase();
    if (cleaned.length < 4) {
      setJoinError('Vui lòng nhập đầy đủ mã tham gia lớp học do giáo viên cung cấp.');
      return;
    }
    joinMutation.mutate(cleaned);
  };

  const submittedCount = useMemo(() => {
    if (!classDetail) return 0;
    return classDetail.assignments.filter(
      (a) => a.status === 'on_time' || a.status === 'late',
    ).length;
  }, [classDetail]);

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-ink sm:text-[1.75rem]">
            Lớp học của tôi
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            Tham gia lớp học bằng mã của giáo viên để nhận bài tập, theo dõi hạn nộp và xem nhận xét
            riêng cho từng bài làm.
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => {
            void classesQuery.refetch();
            if (selectedClassId) void classDetailQuery.refetch();
          }}
        >
          <RefreshCw className="h-4 w-4" strokeWidth={1.6} />
          <span>Làm mới</span>
        </Button>
      </div>

      {/* Prominent Join by Code Card */}
      <Card glass bento className="chemora-noise border-powder-pink/75">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-lg">
            <Hash className="h-5 w-5 text-primary" strokeWidth={1.6} />
            <span>Tham gia lớp học bằng mã</span>
          </CardTitle>
          <CardDescription>
            Nhập mã lớp do giáo viên chia sẻ (không phân biệt chữ hoa / chữ thường).
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {joinError ? (
            <LabCallout variant="warning" title="Không thể tham gia lớp" role="alert">
              {joinError}
            </LabCallout>
          ) : null}

          {joinSuccess ? (
            <LabCallout variant="lavender" title="Tham gia lớp học" role="status">
              {joinSuccess}
            </LabCallout>
          ) : null}

          <form onSubmit={handleJoinSubmit} className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <div className="flex-1 space-y-1.5">
              <Label htmlFor="student-class-join-code">Mã lớp học</Label>
              <Input
                id="student-class-join-code"
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                placeholder="Nhập mã lớp (VD: CHM12A)"
                maxLength={16}
                autoComplete="off"
                spellCheck={false}
                className="h-12 bg-surface font-mono text-lg font-semibold tracking-[0.2em] uppercase"
                required
              />
            </div>
            <Button
              type="submit"
              size="lg"
              className="h-12 sm:min-w-[180px]"
              disabled={joinMutation.isPending}
            >
              {joinMutation.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.6} />
              ) : (
                <ArrowRight className="h-4 w-4" strokeWidth={1.6} />
              )}
              <span>Tham gia lớp</span>
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Open Library Reassurance Callout */}
      <LabCallout
        variant="lavender"
        title="Lớp học bổ sung bài tập — Không giới hạn thư viện chung"
      >
        Tham gia lớp học giúp bạn nhận bài tập và nhận xét trực tiếp từ giáo viên, đồng thời vẫn giữ
        nguyên toàn quyền tự học trong kho bài giảng, đề luyện tập, thí nghiệm ảo và sổ tay công
        thức chung của CHEMORA.
      </LabCallout>

      {/* Joined Classes + Assignments Workspace */}
      {classesQuery.isPending ? (
        <div className="grid gap-4 md:grid-cols-2" role="status" aria-busy="true">
          <div className="h-40 animate-pulse rounded-[var(--radius-card)] bg-surface-pastel/50" />
          <div className="h-40 animate-pulse rounded-[var(--radius-card)] bg-surface-pastel/50" />
        </div>
      ) : classesQuery.isError ? (
        <LabCallout variant="warning" title="Không tải được danh sách lớp học" role="alert">
          {classesQuery.error instanceof ApiError
            ? classesQuery.error.message
            : 'Đã xảy ra lỗi khi tải các lớp học bạn đã tham gia.'}
        </LabCallout>
      ) : classes.length === 0 ? (
        <EmptyState
          icon={GraduationCap}
          title="Bạn chưa tham gia lớp học nào"
          description="Hãy nhập mã lớp từ giáo viên vào ô phía trên để nhận bài tập và theo dõi kết quả học tập cùng lớp."
        />
      ) : (
        <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
          {/* Joined Classes List */}
          <div className="space-y-3 lg:col-span-4">
            <div className="flex items-center justify-between px-1">
              <h2 className="font-display text-base font-semibold text-ink">
                Lớp đã tham gia
              </h2>
              <span className="font-mono text-xs text-ink-muted tabular-nums">
                {classes.length} lớp
              </span>
            </div>

            <div className="space-y-2.5">
              {classes.map((cls) => {
                const isSelected = cls.id === selectedClassId;
                return (
                  <button
                    key={cls.id}
                    type="button"
                    onClick={() => {
                      setSelectedClassId(cls.id);
                      setStartError(null);
                    }}
                    className={cn(
                      'w-full rounded-[var(--radius-card)] border p-4 text-left transition-colors cursor-pointer',
                      isSelected
                        ? 'border-primary bg-surface-pastel/75 shadow-[var(--shadow-soft)]'
                        : 'border-border bg-surface hover:border-border-strong hover:bg-bg',
                    )}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <Badge variant={getGradeBadgeVariant(cls.grade_id)}>
                        Hóa {cls.grade_id}
                      </Badge>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {cls.is_archived ? (
                          <Badge variant="outline">Đã lưu trữ</Badge>
                        ) : cls.pending_count > 0 ? (
                          <Badge variant="warning">{cls.pending_count} chưa nộp</Badge>
                        ) : cls.assignment_count > 0 ? (
                          <Badge variant="success">Đã xong</Badge>
                        ) : null}
                      </div>
                    </div>

                    <p className="mt-2 font-display text-base font-semibold text-ink">
                      {cls.name}
                    </p>
                    <p className="mt-1 inline-flex items-center gap-1.5 text-xs text-ink-muted">
                      <UserCheck className="h-3.5 w-3.5 text-primary" strokeWidth={1.6} />
                      <span>GV: {cls.instructor_name}</span>
                    </p>

                    <div className="mt-2.5 flex items-center justify-between font-mono text-[11px] text-ink-muted tabular-nums">
                      <span className="inline-flex items-center gap-1">
                        <ClipboardList className="h-3.5 w-3.5 text-primary" strokeWidth={1.6} />
                        {cls.assignment_count} bài tập
                      </span>
                      <span>
                        Vào ngày {new Date(cls.joined_at).toLocaleDateString('vi-VN')}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Selected Class Assignments Detail */}
          <div className="space-y-5 lg:col-span-8">
            {classDetailQuery.isPending ? (
              <Card flat>
                <CardContent className="flex items-center justify-center py-16 text-ink-muted">
                  <Loader2 className="mr-2 h-5 w-5 animate-spin text-primary" strokeWidth={1.6} />
                  <span className="text-sm">Đang tải danh sách bài tập của lớp...</span>
                </CardContent>
              </Card>
            ) : classDetailQuery.isError || !classDetail ? (
              <LabCallout variant="warning" title="Không thể tải chi tiết lớp học" role="alert">
                {classDetailQuery.error instanceof ApiError
                  ? classDetailQuery.error.message
                  : 'Không thể tải danh sách bài tập của lớp học này.'}
              </LabCallout>
            ) : (
              <>
                {/* Class Banner Card */}
                <Card glass className="border-border-strong/75">
                  <CardContent className="space-y-4 p-5 sm:p-6">
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant={getGradeBadgeVariant(classDetail.grade_id)}>
                          Hóa học {classDetail.grade_id}
                        </Badge>
                        <Badge variant="lavender">
                          <UserCheck className="h-3 w-3" strokeWidth={1.6} />
                          <span>GV: {classDetail.instructor_name}</span>
                        </Badge>
                        {classDetail.is_archived ? (
                          <Badge variant="outline">Lớp đã lưu trữ</Badge>
                        ) : null}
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

                    {classDetail.assignments.length > 0 ? (
                      <LabProgress
                        completed={submittedCount}
                        total={classDetail.assignments.length}
                        label="Tiến độ hoàn thành bài tập trong lớp"
                      />
                    ) : null}
                  </CardContent>
                </Card>

                {classDetail.is_archived ? (
                  <LabCallout variant="warning" title="Lớp học này đã được lưu trữ">
                    Bạn vẫn có thể xem lại kết quả, lời giải và nhận xét của giáo viên cho các bài
                    đã nộp, nhưng không thể bắt đầu bài tập mới trong lớp đã lưu trữ.
                  </LabCallout>
                ) : null}

                {startError ? (
                  <LabCallout variant="warning" title="Không thể bắt đầu bài tập" role="alert">
                    {startError}
                  </LabCallout>
                ) : null}

                {/* Assignments List */}
                {classDetail.assignments.length === 0 ? (
                  <EmptyState
                    icon={ClipboardList}
                    title="Giáo viên chưa giao bài tập nào cho lớp này"
                    description="Khi giáo viên giao bài tập mới, danh sách bài làm và hạn nộp sẽ tự động hiển thị tại đây."
                  />
                ) : (
                  <div className="space-y-4">
                    {classDetail.assignments.map((assignment) => {
                      const statusInfo = STATUS_META[assignment.status];
                      const overdue = isAssignmentOverdue(assignment);
                      const isSubmitted =
                        assignment.status === 'on_time' || assignment.status === 'late';
                      const canStart =
                        !isSubmitted && !classDetail.is_archived && assignment.exam_is_published;
                      const isStarting = startingAssignmentId === assignment.id;
                      const categoryLabel =
                        EXAM_CATEGORY_LABELS[assignment.exam_category] ?? assignment.exam_category;

                      return (
                        <Card key={assignment.id} flat className="border-border bg-surface">
                          <CardContent className="space-y-4 p-5 sm:p-6">
                            {/* Top badges & score */}
                            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                              <div className="space-y-1.5">
                                <div className="flex flex-wrap items-center gap-2">
                                  <Badge variant={statusInfo.variant}>{statusInfo.label}</Badge>
                                  <Badge variant="outline">{categoryLabel}</Badge>
                                  {overdue ? (
                                    <Badge variant="danger">
                                      <AlertCircle className="h-3 w-3" strokeWidth={1.6} />
                                      <span>Đã quá hạn</span>
                                    </Badge>
                                  ) : null}
                                </div>
                                <h3 className="font-display text-lg font-semibold tracking-tight text-ink">
                                  {assignment.title}
                                </h3>
                                {assignment.exam_title !== assignment.title ? (
                                  <p className="inline-flex items-center gap-1.5 text-xs text-ink-muted">
                                    <BookOpen className="h-3.5 w-3.5" strokeWidth={1.6} />
                                    <span>Đề thi: {assignment.exam_title}</span>
                                  </p>
                                ) : null}
                              </div>

                              {isSubmitted ? (
                                <div className="flex shrink-0 items-center gap-2 rounded-[var(--radius-control)] border border-border-strong/70 bg-surface-pink px-3.5 py-2">
                                  <Award className="h-4 w-4 text-primary" strokeWidth={1.6} />
                                  <div className="text-right">
                                    <p className="text-[11px] font-medium text-ink-muted">Điểm số</p>
                                    <p className="font-mono text-base font-bold text-primary tabular-nums">
                                      {assignment.score ?? 0} / {assignment.max_score}
                                    </p>
                                  </div>
                                </div>
                              ) : null}
                            </div>

                            {/* Metadata row */}
                            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 font-mono text-xs text-ink-muted tabular-nums">
                              <span className="inline-flex items-center gap-1">
                                <Clock className="h-3.5 w-3.5 text-primary" strokeWidth={1.6} />
                                {assignment.duration_minutes} phút
                              </span>
                              <span>Thang điểm {assignment.total_points}</span>
                              <span
                                className={cn(
                                  'inline-flex items-center gap-1',
                                  overdue && 'font-semibold text-danger',
                                )}
                              >
                                <Calendar className="h-3.5 w-3.5" strokeWidth={1.6} />
                                Hạn nộp:{' '}
                                {assignment.due_at
                                  ? formatDateTimeVi(assignment.due_at)
                                  : 'Không giới hạn'}
                              </span>
                              {isSubmitted && assignment.submitted_at ? (
                                <span className="inline-flex items-center gap-1 text-success">
                                  <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={1.6} />
                                  Nộp lúc {formatDateTimeVi(assignment.submitted_at)}
                                </span>
                              ) : null}
                            </div>

                            {/* Teacher Instructions */}
                            {assignment.instructions ? (
                              <div className="rounded-[var(--radius-control)] border border-border bg-bg px-4 py-3 text-sm leading-relaxed text-ink-body">
                                <p className="mb-1 text-xs font-semibold text-ink">
                                  Hướng dẫn của giáo viên
                                </p>
                                <p className="whitespace-pre-line">{assignment.instructions}</p>
                              </div>
                            ) : null}

                            {/* Private Teacher Feedback */}
                            {assignment.teacher_feedback &&
                            assignment.teacher_feedback.trim().length > 0 ? (
                              <LabCallout variant="pink" title="Nhận xét của giáo viên">
                                <div className="space-y-1.5">
                                  <p className="whitespace-pre-line">
                                    {assignment.teacher_feedback}
                                  </p>
                                  {assignment.feedback_updated_at ? (
                                    <p className="inline-flex items-center gap-1 font-mono text-[11px] text-ink-muted">
                                      <MessageSquare
                                        className="h-3 w-3 text-primary"
                                        strokeWidth={1.6}
                                      />
                                      <span>
                                        Cập nhật lúc {formatDateTimeVi(assignment.feedback_updated_at)}
                                      </span>
                                    </p>
                                  ) : null}
                                </div>
                              </LabCallout>
                            ) : null}

                            {/* Action Button */}
                            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
                              {isSubmitted && assignment.attempt_id ? (
                                <Button asChild variant="outline">
                                  <Link to={`/app/results/${assignment.attempt_id}`}>
                                    <span>Xem kết quả & lời giải</span>
                                    <ArrowRight className="h-4 w-4" strokeWidth={1.6} />
                                  </Link>
                                </Button>
                              ) : canStart ? (
                                <Button
                                  type="button"
                                  disabled={isStarting || startAssignmentMutation.isPending}
                                  onClick={() =>
                                    startAssignmentMutation.mutate({
                                      classId: classDetail.id,
                                      assignmentId: assignment.id,
                                    })
                                  }
                                >
                                  {isStarting ? (
                                    <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.6} />
                                  ) : (
                                    <Play className="h-4 w-4" strokeWidth={1.6} />
                                  )}
                                  <span>
                                    {assignment.status === 'in_progress'
                                      ? 'Tiếp tục làm bài'
                                      : 'Bắt đầu làm bài'}
                                  </span>
                                </Button>
                              ) : (
                                <p className="text-xs text-ink-muted">
                                  {classDetail.is_archived
                                    ? 'Lớp đã lưu trữ nên không thể bắt đầu bài làm mới.'
                                    : !assignment.exam_is_published
                                      ? 'Đề thi hiện đang tạm ẩn bởi giáo viên.'
                                      : 'Chưa có lượt làm bài để hiển thị.'}
                                </p>
                              )}
                            </div>
                          </CardContent>
                        </Card>
                      );
                    })}
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default StudentClassesPage;
