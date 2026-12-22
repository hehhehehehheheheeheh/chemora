import { useQuery } from '@tanstack/react-query';
import {
  ArrowLeft,
  Award,
  CheckCircle2,
  Clock,
  Loader2,
  TrendingUp,
  Users,
} from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { type AdminExamCategory, fetchAdminExamResults } from '@/api/adminExams.api';
import { ApiError } from '@/api/httpClient';
import { LabCallout } from '@/components/chemistry/LabCallout';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';

const CATEGORY_LABELS: Record<AdminExamCategory, string> = {
  practice: 'Luyện tập',
  chapter_test: 'Kiểm tra chương',
  semester: 'Ôn thi học kỳ',
  thpt_mock: 'Thi thử THPT',
};

export default function AdminExamResultsPage() {
  const { id = '' } = useParams<{ id: string }>();

  const resultsQuery = useQuery({
    queryKey: ['admin', 'exam-results', id],
    queryFn: () => fetchAdminExamResults(id),
    enabled: Boolean(id),
    retry: false,
  });

  if (resultsQuery.isPending) {
    return (
      <div className="flex items-center justify-center py-20 text-ink-muted">
        <Loader2 className="mr-2 h-5 w-5 animate-spin text-primary" strokeWidth={1.6} />
        <span className="text-sm">Đang tải thống kê kết quả đề thi...</span>
      </div>
    );
  }

  if (resultsQuery.isError || !resultsQuery.data) {
    return (
      <div className="space-y-4">
        <Button asChild variant="ghost" size="sm">
          <Link to="/admin/exams">
            <ArrowLeft className="h-4 w-4" strokeWidth={1.6} />
            <span>Quay lại danh sách đề thi</span>
          </Link>
        </Button>
        <LabCallout variant="warning" title="Không thể tải kết quả đề thi" role="alert">
          {resultsQuery.error instanceof ApiError
            ? resultsQuery.error.message
            : 'Không tìm thấy đề thi hoặc bạn không có quyền xem kết quả này.'}
        </LabCallout>
      </div>
    );
  }

  const { exam, summary, attempts } = resultsQuery.data;
  const gradeBadge =
    exam.grade_id === 12 ? 'grade12' : exam.grade_id === 11 ? 'grade11' : 'grade10';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button asChild variant="ghost" size="sm">
          <Link to="/admin/exams">
            <ArrowLeft className="h-4 w-4" strokeWidth={1.6} />
            <span>Quay lại danh sách đề thi</span>
          </Link>
        </Button>
        <Button asChild variant="outline" size="sm">
          <Link to={`/admin/exams/${exam.id}/edit`}>Xem nội dung đề thi</Link>
        </Button>
      </div>

      {/* Exam Header */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant={gradeBadge}>Hóa học {exam.grade_id}</Badge>
          <Badge variant="outline">{CATEGORY_LABELS[exam.category]}</Badge>
          <Badge variant={exam.is_published ? 'success' : 'outline'}>
            {exam.is_published ? 'Đã xuất bản' : 'Bản nháp'}
          </Badge>
        </div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-ink sm:text-[1.75rem]">
          {exam.title}
        </h1>
        <p className="font-mono text-xs text-ink-muted tabular-nums">
          Thời lượng {exam.duration_minutes} phút · Thang điểm {exam.total_points}
        </p>
      </div>

      {/* Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card flat className="rounded-[16px] border-border bg-surface">
          <CardContent className="p-5">
            <div className="flex items-center justify-between text-xs font-medium text-ink-muted">
              <span>Đã nộp / Tổng lượt</span>
              <Users className="h-4 w-4 text-primary" strokeWidth={1.6} />
            </div>
            <p className="mt-2 font-display text-2xl font-bold text-ink tabular-nums sm:text-[1.75rem]">
              {summary.submitted_count}
              <span className="text-base font-normal text-ink-muted">
                {' '}
                / {summary.total_attempts}
              </span>
            </p>
          </CardContent>
        </Card>

        <Card flat className="rounded-[16px] border-border bg-surface">
          <CardContent className="p-5">
            <div className="flex items-center justify-between text-xs font-medium text-ink-muted">
              <span>Điểm trung bình</span>
              <TrendingUp className="h-4 w-4 text-primary" strokeWidth={1.6} />
            </div>
            <p className="mt-2 font-display text-2xl font-bold text-primary tabular-nums sm:text-[1.75rem]">
              {summary.avg_score}
              <span className="text-base font-normal text-ink-muted"> / {exam.total_points}</span>
            </p>
          </CardContent>
        </Card>

        <Card flat className="rounded-[16px] border-border bg-surface">
          <CardContent className="p-5">
            <div className="flex items-center justify-between text-xs font-medium text-ink-muted">
              <span>Điểm cao nhất</span>
              <Award className="h-4 w-4 text-success" strokeWidth={1.6} />
            </div>
            <p className="mt-2 font-display text-2xl font-bold text-ink tabular-nums sm:text-[1.75rem]">
              {summary.max_score}
              <span className="text-base font-normal text-ink-muted"> / {exam.total_points}</span>
            </p>
          </CardContent>
        </Card>

        <Card flat className="rounded-[16px] border-border bg-surface">
          <CardContent className="p-5">
            <div className="flex items-center justify-between text-xs font-medium text-ink-muted">
              <span>Tỷ lệ đạt (≥ 50%)</span>
              <CheckCircle2 className="h-4 w-4 text-success" strokeWidth={1.6} />
            </div>
            <p className="mt-2 font-display text-2xl font-bold text-ink tabular-nums sm:text-[1.75rem]">
              {summary.pass_rate}%
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Attempts Table */}
      <Card flat>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Danh sách lượt làm bài của học sinh</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {attempts.length === 0 ? (
            <div className="p-6">
              <EmptyState
                icon={Users}
                title="Chưa có học sinh làm đề này"
                description="Khi học sinh bắt đầu hoặc nộp bài, điểm số và thống kê sẽ hiển thị tại đây."
              />
            </div>
          ) : (
            <div className="overflow-x-auto" tabIndex={0}>
              <table className="w-full text-left text-sm">
                <thead className="border-y border-border bg-surface-pastel/75 text-xs text-ink">
                  <tr>
                    <th scope="col" className="px-5 py-3 font-semibold">
                      Học sinh
                    </th>
                    <th scope="col" className="px-4 py-3 font-semibold">
                      Trạng thái
                    </th>
                    <th scope="col" className="px-4 py-3 font-semibold">
                      Điểm số
                    </th>
                    <th scope="col" className="px-4 py-3 font-semibold">
                      Câu đúng
                    </th>
                    <th scope="col" className="px-4 py-3 font-semibold">
                      Bắt đầu
                    </th>
                    <th scope="col" className="px-5 py-3 font-semibold">
                      Nộp bài
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {attempts.map((att) => (
                    <tr key={att.attempt_id} className="transition-colors hover:bg-bg">
                      <td className="px-5 py-3.5 font-medium text-ink">{att.student_name}</td>
                      <td className="px-4 py-3.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Badge variant={att.status === 'submitted' ? 'success' : 'lavender'}>
                            {att.status === 'submitted' ? 'Đã nộp' : 'Đang làm'}
                          </Badge>
                          {att.is_overtime ? (
                            <Badge variant="warning">
                              <Clock className="h-3 w-3" strokeWidth={1.6} />
                              <span>Quá giờ</span>
                            </Badge>
                          ) : null}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 font-mono text-sm font-semibold text-ink tabular-nums">
                        {att.status === 'submitted' ? `${att.score ?? 0} / ${att.max_score}` : '—'}
                      </td>
                      <td className="px-4 py-3.5 font-mono text-xs text-ink-muted tabular-nums">
                        {att.status === 'submitted' ? att.correct_count : '—'}
                      </td>
                      <td className="px-4 py-3.5 font-mono text-xs text-ink-muted tabular-nums">
                        {new Date(att.started_at).toLocaleString('vi-VN')}
                      </td>
                      <td className="px-5 py-3.5 font-mono text-xs text-ink-muted tabular-nums">
                        {att.submitted_at
                          ? new Date(att.submitted_at).toLocaleString('vi-VN')
                          : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
