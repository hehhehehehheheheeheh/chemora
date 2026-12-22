import { Fragment, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { GraduationCap, Lock, Unlock } from 'lucide-react';
import { ApiError } from '@/api/httpClient';
import {
  fetchOwnerStudents,
  updateOwnerStudentStatus,
  type ManagedStudentUser,
} from '@/api/owner.api';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';

export default function OwnerStudentsPage() {
  const client = useQueryClient();
  const [page, setPage] = useState(1);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [notice, setNotice] = useState('');

  const list = useQuery({
    queryKey: ['owner', 'students', page],
    queryFn: () => fetchOwnerStudents(page),
  });

  const statusMutation = useMutation({
    mutationFn: (student: ManagedStudentUser) =>
      updateOwnerStudentStatus(student.id, !student.is_active),
    onSuccess: async (student) => {
      setConfirmId(null);
      setNotice(
        `Đã ${student.is_active ? 'mở khóa' : 'khóa'} tài khoản học sinh ${student.username ?? student.email}.`,
      );
      await Promise.all([
        client.invalidateQueries({ queryKey: ['owner', 'students'] }),
        client.invalidateQueries({ queryKey: ['owner', 'overview'] }),
        client.invalidateQueries({ queryKey: ['owner', 'audit-logs'] }),
      ]);
    },
  });

  return (
    <section className="mx-auto max-w-5xl space-y-5">
      <header>
        <h1 className="font-display text-2xl font-bold tracking-tight text-ink sm:text-[1.75rem]">
          Quản lý tài khoản học sinh
        </h1>
        <p className="mt-1 text-sm text-ink-muted">
          Theo dõi trạng thái hoạt động, khóa hoặc mở khóa quyền truy cập của học sinh trên hệ
          thống.
        </p>
      </header>

      {notice ? (
        <p role="status" className="rounded-xl bg-success-bg p-3 text-sm text-success">
          {notice}
        </p>
      ) : null}
      {statusMutation.error ? (
        <p role="alert" className="text-sm text-danger">
          {statusMutation.error instanceof ApiError
            ? statusMutation.error.message
            : 'Không thể cập nhật trạng thái học sinh.'}
        </p>
      ) : null}

      <Card flat>
        {list.isPending ? (
          <p role="status" className="p-6 text-sm text-ink-muted">
            Đang tải danh sách học sinh…
          </p>
        ) : list.isError ? (
          <div role="alert" className="space-y-3 p-6 text-sm">
            <p>{list.error instanceof ApiError ? list.error.message : 'Không thể tải danh sách.'}</p>
            <Button variant="outline" onClick={() => void list.refetch()}>
              Thử lại
            </Button>
          </div>
        ) : !list.data.students.length ? (
          <div className="flex flex-col items-center gap-3 px-5 py-14 text-center">
            <GraduationCap className="size-9 text-primary" aria-hidden />
            <h2 className="font-semibold">Chưa có học sinh nào đăng ký</h2>
            <p className="text-sm text-ink-muted">
              Học sinh tự đăng ký tại trang <code>/register</code> sẽ xuất hiện tại đây.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto" tabIndex={0}>
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border bg-surface-pastel/75 text-xs text-ink">
                <tr>
                  <th scope="col" className="px-5 py-3 font-semibold">
                    Học sinh
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    Khối lớp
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
                {list.data.students.map((stu) => {
                  const gradeVariant =
                    stu.grade_id === 12 ? 'grade12' : stu.grade_id === 11 ? 'grade11' : 'grade10';
                  return (
                    <Fragment key={stu.id}>
                      <tr className="transition-colors hover:bg-bg">
                        <td className="px-5 py-3.5">
                          <p className="font-semibold text-ink">{stu.full_name}</p>
                          <p className="mt-0.5 text-xs text-ink-muted">
                            {stu.username ? `@${stu.username} · ` : ''}
                            {stu.email}
                          </p>
                        </td>
                        <td className="px-4 py-3.5">
                          <Badge variant={gradeVariant}>Hóa {stu.grade_id ?? 10}</Badge>
                        </td>
                        <td className="px-4 py-3.5">
                          <Badge variant={stu.is_active ? 'success' : 'warning'}>
                            {stu.is_active ? 'Hoạt động' : 'Đã khóa'}
                          </Badge>
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={statusMutation.isPending}
                            aria-expanded={confirmId === stu.id}
                            onClick={() => {
                              setNotice('');
                              statusMutation.reset();
                              setConfirmId(stu.id === confirmId ? null : stu.id);
                            }}
                          >
                            {stu.is_active ? (
                              <Lock className="size-4" />
                            ) : (
                              <Unlock className="size-4" />
                            )}
                            <span>{stu.is_active ? 'Khóa' : 'Mở khóa'}</span>
                          </Button>
                        </td>
                      </tr>

                      {stu.id === confirmId ? (
                        <tr className="bg-bg">
                          <td colSpan={4} className="px-5 py-3">
                            <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
                              <p className="min-w-0 flex-1 text-ink">
                                {stu.is_active
                                  ? `Khóa tài khoản học sinh ${stu.full_name} và đăng xuất tất cả phiên hiện tại?`
                                  : `Mở khóa để ${stu.full_name} đăng nhập lại?`}
                              </p>
                              <div className="flex items-center gap-2">
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => setConfirmId(null)}
                                  disabled={statusMutation.isPending}
                                >
                                  Hủy
                                </Button>
                                <Button
                                  size="sm"
                                  variant={stu.is_active ? 'destructive' : 'default'}
                                  disabled={statusMutation.isPending}
                                  onClick={() => statusMutation.mutate(stu)}
                                >
                                  Xác nhận
                                </Button>
                              </div>
                            </div>
                          </td>
                        </tr>
                      ) : null}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {page > 1 || list.data?.has_more ? (
        <nav aria-label="Phân trang học sinh" className="flex items-center justify-end gap-3 text-sm">
          <Button
            size="sm"
            variant="outline"
            disabled={page === 1 || statusMutation.isPending}
            onClick={() => setPage(page - 1)}
          >
            Trước
          </Button>
          <span>Trang {page}</span>
          <Button
            size="sm"
            variant="outline"
            disabled={!list.data?.has_more || statusMutation.isPending}
            onClick={() => setPage(page + 1)}
          >
            Sau
          </Button>
        </nav>
      ) : null}
    </section>
  );
}
