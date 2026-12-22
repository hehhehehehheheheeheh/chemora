import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  BarChart3,
  ClipboardCheck,
  Copy,
  Eye,
  EyeOff,
  FilePlus2,
  Loader2,
  Lock,
  Pencil,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import {
  type AdminExamCategory,
  duplicateAdminExam,
  fetchAdminExams,
  publishAdminExam,
} from '@/api/adminExams.api';
import { ApiError } from '@/api/httpClient';
import { LabCallout } from '@/components/chemistry/LabCallout';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';

const CATEGORY_LABELS: Record<AdminExamCategory, string> = {
  practice: 'Luyện tập',
  chapter_test: 'Kiểm tra chương',
  semester: 'Ôn thi học kỳ',
  thpt_mock: 'Thi thử THPT',
};

export default function AdminExamsPage() {
  const [gradeFilter, setGradeFilter] = useState<number | undefined>(undefined);
  const [categoryFilter, setCategoryFilter] = useState<AdminExamCategory | undefined>(undefined);
  const [statusFilter, setStatusFilter] = useState<'all' | 'published' | 'draft'>('all');
  const [actionError, setActionError] = useState<string | null>(null);

  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const examsQuery = useQuery({
    queryKey: ['admin', 'exams', gradeFilter ?? 'all', categoryFilter ?? 'all', statusFilter],
    queryFn: () =>
      fetchAdminExams({
        grade: gradeFilter,
        category: categoryFilter,
        status: statusFilter,
      }),
  });

  const publishMutation = useMutation({
    mutationFn: ({ id, isPublished }: { id: string; isPublished: boolean }) =>
      publishAdminExam(id, isPublished),
    onSuccess: () => {
      setActionError(null);
      void queryClient.invalidateQueries({ queryKey: ['admin', 'exams'] });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'overview'] });
    },
    onError: (err) => {
      setActionError(
        err instanceof ApiError ? err.message : 'Không thể cập nhật trạng thái xuất bản đề thi.',
      );
    },
  });

  const duplicateMutation = useMutation({
    mutationFn: duplicateAdminExam,
    onSuccess: (duplicated) => {
      setActionError(null);
      void queryClient.invalidateQueries({ queryKey: ['admin', 'exams'] });
      navigate(`/admin/exams/${duplicated.id}/edit`);
    },
    onError: (err) => {
      setActionError(
        err instanceof ApiError ? err.message : 'Không thể nhân bản đề thi thành bản nháp.',
      );
    },
  });

  const totalAttempts = (examsQuery.data ?? []).reduce((sum, e) => sum + e.submitted_count, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-ink sm:text-[1.75rem]">
            Quản lý đề thi & kiểm tra
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            Soạn đề trắc nghiệm, Đúng/Sai 4 ý, tính toán ngắn hoặc nhập tệp JSON chuẩn và theo dõi
            kết quả học sinh.
          </p>
        </div>
        <Button asChild size="sm">
          <Link to="/admin/exams/new">
            <FilePlus2 className="h-4 w-4" strokeWidth={1.6} />
            <span>Tạo đề mới</span>
          </Link>
        </Button>
      </div>

      {actionError ? (
        <LabCallout variant="warning" title="Thao tác chưa thành công" role="alert">
          {actionError}
        </LabCallout>
      ) : null}

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center gap-3">
        <select
          aria-label="Lọc theo khối lớp"
          value={gradeFilter ?? ''}
          onChange={(e) => setGradeFilter(e.target.value ? Number(e.target.value) : undefined)}
          className="h-10 rounded-[var(--radius-control)] border border-border-strong bg-surface px-3 text-sm text-ink focus-visible:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/20"
        >
          <option value="">Tất cả khối lớp</option>
          <option value="10">Hóa học 10</option>
          <option value="11">Hóa học 11</option>
          <option value="12">Hóa học 12</option>
        </select>

        <select
          aria-label="Lọc theo phân loại đề"
          value={categoryFilter ?? ''}
          onChange={(e) =>
            setCategoryFilter(
              e.target.value ? (e.target.value as AdminExamCategory) : undefined,
            )
          }
          className="h-10 rounded-[var(--radius-control)] border border-border-strong bg-surface px-3 text-sm text-ink focus-visible:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/20"
        >
          <option value="">Tất cả phân loại</option>
          <option value="practice">Luyện tập</option>
          <option value="chapter_test">Kiểm tra chương</option>
          <option value="semester">Ôn thi học kỳ</option>
          <option value="thpt_mock">Thi thử THPT</option>
        </select>

        <select
          aria-label="Lọc theo trạng thái xuất bản"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'all' | 'published' | 'draft')}
          className="h-10 rounded-[var(--radius-control)] border border-border-strong bg-surface px-3 text-sm text-ink focus-visible:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/20"
        >
          <option value="all">Tất cả trạng thái</option>
          <option value="published">Đã xuất bản</option>
          <option value="draft">Bản nháp</option>
        </select>

        <span className="font-mono text-xs text-ink-muted tabular-nums">
          {examsQuery.data?.length ?? 0} đề thi · {totalAttempts} lượt đã nộp
        </span>
      </div>

      {/* Exams Workbench Table */}
      <Card flat>
        <CardContent className="p-0">
          {examsQuery.isPending ? (
            <div className="p-6">
              <div className="h-32 animate-pulse rounded-[var(--radius-control)] bg-surface-lavender/50" />
            </div>
          ) : examsQuery.isError ? (
            <div className="p-6">
              <LabCallout variant="warning" title="Không thể tải danh sách đề thi" role="alert">
                {examsQuery.error instanceof ApiError
                  ? examsQuery.error.message
                  : 'Đã xảy ra lỗi khi tải danh sách đề thi.'}
              </LabCallout>
            </div>
          ) : (examsQuery.data?.length ?? 0) === 0 ? (
            <div className="p-6">
              <EmptyState
                icon={ClipboardCheck}
                title="Chưa có đề thi phù hợp bộ lọc"
                description='Bấm "Tạo đề mới" để soạn đề thủ công hoặc nhập nhanh bộ câu hỏi từ tệp JSON mẫu.'
              />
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
                      Cấu trúc
                    </th>
                    <th scope="col" className="px-4 py-3 font-semibold">
                      Lượt làm
                    </th>
                    <th scope="col" className="px-4 py-3 font-semibold">
                      Trạng thái
                    </th>
                    <th scope="col" className="px-5 py-3 text-right font-semibold">
                      Thao tác
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {examsQuery.data.map((exam) => {
                    const gradeBadge =
                      exam.grade_id === 12
                        ? 'grade12'
                        : exam.grade_id === 11
                          ? 'grade11'
                          : 'grade10';
                    const isPublishingThis =
                      publishMutation.isPending && publishMutation.variables?.id === exam.id;
                    const isDuplicatingThis =
                      duplicateMutation.isPending && duplicateMutation.variables === exam.id;

                    return (
                      <tr key={exam.id} className="transition-colors hover:bg-bg">
                        <td className="px-5 py-3.5">
                          <div className="space-y-1.5">
                            <p className="font-medium text-ink">{exam.title}</p>
                            <div className="flex flex-wrap items-center gap-1.5">
                              <Badge variant={gradeBadge}>Hóa {exam.grade_id}</Badge>
                              <Badge variant="outline">{CATEGORY_LABELS[exam.category]}</Badge>
                              {exam.is_locked ? (
                                <Badge variant="lavender">
                                  <Lock className="h-3 w-3" strokeWidth={1.6} />
                                  <span>Đã khóa sửa</span>
                                </Badge>
                              ) : null}
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3.5 font-mono text-xs text-ink-muted tabular-nums">
                          <div>{exam.question_count} câu hỏi</div>
                          <div>
                            {exam.duration_minutes} phút · {exam.total_points} điểm
                          </div>
                        </td>
                        <td className="px-4 py-3.5 font-mono text-xs text-ink tabular-nums">
                          <span>{exam.submitted_count}</span>
                          <span className="text-ink-muted"> / {exam.attempt_count} lượt</span>
                        </td>
                        <td className="px-4 py-3.5">
                          <Badge variant={exam.is_published ? 'success' : 'outline'}>
                            {exam.is_published ? 'Đã xuất bản' : 'Bản nháp'}
                          </Badge>
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          <div className="inline-flex flex-wrap items-center justify-end gap-1">
                            {exam.is_locked ? (
                              <>
                                <Button asChild variant="ghost" size="sm">
                                  <Link to={`/admin/exams/${exam.id}/edit`}>
                                    <Eye className="h-3.5 w-3.5" strokeWidth={1.6} />
                                    <span>Xem</span>
                                  </Link>
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  disabled={duplicateMutation.isPending}
                                  onClick={() => duplicateMutation.mutate(exam.id)}
                                >
                                  {isDuplicatingThis ? (
                                    <Loader2 className="h-3.5 w-3.5 animate-spin" strokeWidth={1.6} />
                                  ) : (
                                    <Copy className="h-3.5 w-3.5" strokeWidth={1.6} />
                                  )}
                                  <span>Nhân bản nháp</span>
                                </Button>
                              </>
                            ) : (
                              <Button asChild variant="ghost" size="sm">
                                <Link to={`/admin/exams/${exam.id}/edit`}>
                                  <Pencil className="h-3.5 w-3.5" strokeWidth={1.6} />
                                  <span>Chỉnh sửa</span>
                                </Link>
                              </Button>
                            )}

                            <Button
                              variant="ghost"
                              size="sm"
                              disabled={
                                publishMutation.isPending ||
                                (!exam.is_published && exam.question_count === 0)
                              }
                              onClick={() =>
                                publishMutation.mutate({
                                  id: exam.id,
                                  isPublished: !exam.is_published,
                                })
                              }
                            >
                              {isPublishingThis ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" strokeWidth={1.6} />
                              ) : exam.is_published ? (
                                <EyeOff className="h-3.5 w-3.5" strokeWidth={1.6} />
                              ) : (
                                <Eye className="h-3.5 w-3.5" strokeWidth={1.6} />
                              )}
                              <span>{exam.is_published ? 'Gỡ xuất bản' : 'Xuất bản'}</span>
                            </Button>

                            <Button asChild variant="outline" size="sm">
                              <Link to={`/admin/exams/${exam.id}/results`}>
                                <BarChart3 className="h-3.5 w-3.5" strokeWidth={1.6} />
                                <span>Kết quả</span>
                              </Link>
                            </Button>
                          </div>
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
    </div>
  );
}
