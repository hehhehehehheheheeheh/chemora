import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, FolderKanban, RefreshCw } from 'lucide-react';
import { Link } from 'react-router-dom';
import { ApiError } from '@/api/httpClient';
import { assignLegacyContent, fetchOwnerAssignments } from '@/api/owner.api';
import { LabCallout } from '@/components/chemistry/LabCallout';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

export default function OwnerAssignmentsPage() {
  const client = useQueryClient();
  const [selectedAdminByKey, setSelectedAdminByKey] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const query = useQuery({
    queryKey: ['owner', 'assignments'],
    queryFn: fetchOwnerAssignments,
  });

  const assignMutation = useMutation({
    mutationFn: assignLegacyContent,
    onSuccess: async (res) => {
      setErrorMsg('');
      setNotice(
        res.kind === 'chapter'
          ? `Đã phân công chương cũ cùng ${res.assigned_lessons} bài học con cho giáo viên.`
          : 'Đã phân công đề thi cũ cho giáo viên phụ trách.',
      );
      await Promise.all([
        client.invalidateQueries({ queryKey: ['owner', 'assignments'] }),
        client.invalidateQueries({ queryKey: ['owner', 'overview'] }),
        client.invalidateQueries({ queryKey: ['owner', 'audit-logs'] }),
      ]);
    },
    onError: (err) => {
      setNotice('');
      setErrorMsg(err instanceof ApiError ? err.message : 'Không thể phân công nội dung.');
    },
  });

  if (query.isPending) {
    return (
      <p role="status" className="mx-auto max-w-5xl p-4 text-sm text-ink-muted">
        Đang tải danh sách nội dung cũ chưa có chủ…
      </p>
    );
  }

  if (query.isError) {
    return (
      <div className="mx-auto max-w-5xl space-y-4">
        <LabCallout variant="warning" title="Không thể tải dữ liệu phân công" role="alert">
          {query.error instanceof ApiError ? query.error.message : 'Đã xảy ra lỗi.'}
        </LabCallout>
        <Button variant="outline" onClick={() => void query.refetch()}>
          <RefreshCw className="h-4 w-4" strokeWidth={1.6} />
          <span>Thử lại</span>
        </Button>
      </div>
    );
  }

  const { chapters, exams, active_admins: activeAdmins } = query.data;
  const defaultAdminId = activeAdmins[0]?.id ?? '';

  return (
    <section className="mx-auto max-w-5xl space-y-6">
      <header>
        <h1 className="font-display text-2xl font-bold tracking-tight text-ink sm:text-[1.75rem]">
          Phân công nội dung cũ
        </h1>
        <p className="mt-1 text-sm text-ink-muted">
          Các chương học và đề thi tạo trước khi tách quyền sở hữu vẫn hiển thị cho học sinh nếu đã
          xuất bản, nhưng cần được giao cho một Admin (giáo viên) để tiếp tục chỉnh sửa.
        </p>
      </header>

      {notice ? (
        <p role="status" className="rounded-xl bg-success-bg p-3 text-sm text-success">
          {notice}
        </p>
      ) : null}
      {errorMsg ? (
        <LabCallout variant="warning" title="Phân công chưa thành công" role="alert">
          {errorMsg}
        </LabCallout>
      ) : null}

      {activeAdmins.length === 0 ? (
        <LabCallout variant="warning" title="Chưa có Admin đang hoạt động">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span>Cần có ít nhất một tài khoản Admin đang hoạt động để nhận phân công.</span>
            <Button asChild size="sm">
              <Link to="/owner/users/new">Tạo tài khoản Admin</Link>
            </Button>
          </div>
        </LabCallout>
      ) : null}

      {chapters.length === 0 && exams.length === 0 ? (
        <Card flat className="flex flex-col items-center gap-3 px-6 py-14 text-center">
          <CheckCircle2 className="h-9 w-9 text-success" strokeWidth={1.6} />
          <h2 className="font-semibold text-ink">Tất cả nội dung cũ đã có giáo viên phụ trách</h2>
          <p className="text-sm text-ink-muted">
            Không còn chương học hay đề thi nào chưa phân công trên hệ thống.
          </p>
        </Card>
      ) : (
        <div className="space-y-6">
          <Card flat>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <FolderKanban className="h-4 w-4 text-primary" />
                <span>Chương học cũ chưa có chủ ({chapters.length})</span>
              </CardTitle>
              <CardDescription>
                Khi phân công một chương, toàn bộ bài học con chưa có chủ thuộc chương đó sẽ được
                giao cùng giáo viên.
              </CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              {chapters.length === 0 ? (
                <p className="px-6 pb-6 text-sm text-ink-muted">
                  Không có chương cũ chưa phân công.
                </p>
              ) : (
                <div className="overflow-x-auto" tabIndex={0}>
                  <table className="w-full text-left text-sm">
                    <thead className="border-y border-border bg-surface-pastel/75 text-xs text-ink">
                      <tr>
                        <th scope="col" className="px-5 py-3 font-semibold">
                          Chương học
                        </th>
                        <th scope="col" className="px-4 py-3 font-semibold">
                          Khối & trạng thái
                        </th>
                        <th scope="col" className="px-5 py-3 text-right font-semibold">
                          Phân công giáo viên
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {chapters.map((ch) => {
                        const key = `chapter:${ch.id}`;
                        const targetId = selectedAdminByKey[key] ?? defaultAdminId;
                        return (
                          <tr key={ch.id} className="transition-colors hover:bg-bg">
                            <td className="px-5 py-3.5">
                              <p className="font-semibold text-ink">{ch.title}</p>
                              <p className="mt-0.5 font-mono text-xs text-ink-muted tabular-nums">
                                {ch.unassigned_lesson_count} bài học con
                              </p>
                            </td>
                            <td className="px-4 py-3.5">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <Badge variant="outline">Hóa {ch.grade_id}</Badge>
                                <Badge variant={ch.is_published ? 'success' : 'warning'}>
                                  {ch.is_published ? 'Đang xuất bản' : 'Bản nháp'}
                                </Badge>
                              </div>
                            </td>
                            <td className="px-5 py-3.5">
                              <div className="flex flex-wrap items-center justify-end gap-2">
                                <label htmlFor={`select-${key}`} className="sr-only">
                                  Chọn giáo viên phụ trách cho {ch.title}
                                </label>
                                <select
                                  id={`select-${key}`}
                                  value={targetId}
                                  onChange={(e) =>
                                    setSelectedAdminByKey((prev) => ({
                                      ...prev,
                                      [key]: e.target.value,
                                    }))
                                  }
                                  disabled={activeAdmins.length === 0 || assignMutation.isPending}
                                  className="h-10 rounded-[var(--radius-control)] border border-border-strong bg-surface px-3 text-sm text-ink focus-visible:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/20"
                                >
                                  {activeAdmins.map((adm) => (
                                    <option key={adm.id} value={adm.id}>
                                      {adm.full_name} {adm.username ? `(@${adm.username})` : ''}
                                    </option>
                                  ))}
                                </select>
                                <Button
                                  size="sm"
                                  disabled={!targetId || assignMutation.isPending}
                                  onClick={() =>
                                    assignMutation.mutate({
                                      kind: 'chapter',
                                      id: ch.id,
                                      instructor_id: targetId,
                                    })
                                  }
                                >
                                  Phân công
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

          <Card flat>
            <CardHeader>
              <CardTitle className="text-base">Đề thi cũ chưa có chủ ({exams.length})</CardTitle>
              <CardDescription>
                Phân công đề thi để giáo viên có thể xem kết quả và nhân bản chỉnh sửa.
              </CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              {exams.length === 0 ? (
                <p className="px-6 pb-6 text-sm text-ink-muted">
                  Không có đề thi cũ chưa phân công.
                </p>
              ) : (
                <div className="overflow-x-auto" tabIndex={0}>
                  <table className="w-full text-left text-sm">
                    <thead className="border-y border-border bg-surface-pastel/75 text-xs text-ink">
                      <tr>
                        <th scope="col" className="px-5 py-3 font-semibold">
                          Đề thi
                        </th>
                        <th scope="col" className="px-4 py-3 font-semibold">
                          Phân loại & trạng thái
                        </th>
                        <th scope="col" className="px-5 py-3 text-right font-semibold">
                          Phân công giáo viên
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {exams.map((ex) => {
                        const key = `exam:${ex.id}`;
                        const targetId = selectedAdminByKey[key] ?? defaultAdminId;
                        return (
                          <tr key={ex.id} className="transition-colors hover:bg-bg">
                            <td className="px-5 py-3.5">
                              <p className="font-semibold text-ink">{ex.title}</p>
                            </td>
                            <td className="px-4 py-3.5">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <Badge variant="outline">Hóa {ex.grade_id}</Badge>
                                <Badge variant="lavender">{ex.category}</Badge>
                                <Badge variant={ex.is_published ? 'success' : 'warning'}>
                                  {ex.is_published ? 'Đang xuất bản' : 'Bản nháp'}
                                </Badge>
                              </div>
                            </td>
                            <td className="px-5 py-3.5">
                              <div className="flex flex-wrap items-center justify-end gap-2">
                                <label htmlFor={`select-${key}`} className="sr-only">
                                  Chọn giáo viên phụ trách cho {ex.title}
                                </label>
                                <select
                                  id={`select-${key}`}
                                  value={targetId}
                                  onChange={(e) =>
                                    setSelectedAdminByKey((prev) => ({
                                      ...prev,
                                      [key]: e.target.value,
                                    }))
                                  }
                                  disabled={activeAdmins.length === 0 || assignMutation.isPending}
                                  className="h-10 rounded-[var(--radius-control)] border border-border-strong bg-surface px-3 text-sm text-ink focus-visible:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/20"
                                >
                                  {activeAdmins.map((adm) => (
                                    <option key={adm.id} value={adm.id}>
                                      {adm.full_name} {adm.username ? `(@${adm.username})` : ''}
                                    </option>
                                  ))}
                                </select>
                                <Button
                                  size="sm"
                                  disabled={!targetId || assignMutation.isPending}
                                  onClick={() =>
                                    assignMutation.mutate({
                                      kind: 'exam',
                                      id: ex.id,
                                      instructor_id: targetId,
                                    })
                                  }
                                >
                                  Phân công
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
      )}
    </section>
  );
}
