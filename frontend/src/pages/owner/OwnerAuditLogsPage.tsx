import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { History } from 'lucide-react';
import { ApiError } from '@/api/httpClient';
import { fetchOwnerAuditLogs } from '@/api/owner.api';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';

export default function OwnerAuditLogsPage() {
  const [page, setPage] = useState(1);
  const query = useQuery({
    queryKey: ['owner', 'audit-logs', page],
    queryFn: () => fetchOwnerAuditLogs(page),
  });

  return (
    <section className="mx-auto max-w-5xl space-y-5">
      <header>
        <h1 className="font-display text-2xl font-bold tracking-tight text-ink sm:text-[1.75rem]">
          Nhật ký hệ thống
        </h1>
        <p className="mt-1 text-sm text-ink-muted">
          Ghi nhận các thao tác quản trị: cấp/khóa Admin, khóa/mở học sinh, phân công nội dung cũ và
          thay đổi cấu hình.
        </p>
      </header>

      <Card flat>
        {query.isPending ? (
          <p role="status" className="p-6 text-sm text-ink-muted">
            Đang tải nhật ký…
          </p>
        ) : query.isError ? (
          <div role="alert" className="space-y-3 p-6 text-sm">
            <p>{query.error instanceof ApiError ? query.error.message : 'Không thể tải nhật ký.'}</p>
            <Button variant="outline" onClick={() => void query.refetch()}>
              Thử lại
            </Button>
          </div>
        ) : !query.data.logs.length ? (
          <div className="flex flex-col items-center gap-3 px-5 py-14 text-center">
            <History className="size-9 text-primary" aria-hidden />
            <h2 className="font-semibold">Chưa có bản ghi nhật ký</h2>
            <p className="text-sm text-ink-muted">
              Các thao tác quản trị hệ thống sẽ được ghi nhận tự động tại đây.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto" tabIndex={0}>
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border bg-surface-pastel/75 text-xs text-ink">
                <tr>
                  <th scope="col" className="px-5 py-3 font-semibold">
                    Hành động
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    Nội dung
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    Thực hiện bởi
                  </th>
                  <th scope="col" className="px-5 py-3 text-right font-semibold">
                    Thời gian
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {query.data.logs.map((log) => (
                  <tr key={log.id} className="transition-colors hover:bg-bg">
                    <td className="px-5 py-3.5 align-top">
                      <Badge variant="lavender" className="font-mono text-[11px]">
                        {log.action}
                      </Badge>
                    </td>
                    <td className="px-4 py-3.5 align-top text-ink">{log.summary}</td>
                    <td className="px-4 py-3.5 align-top text-xs text-ink-muted">
                      {log.actor_username ? `@${log.actor_username}` : 'Owner'}
                    </td>
                    <td className="px-5 py-3.5 text-right align-top font-mono text-xs text-ink-muted tabular-nums">
                      <time>{new Date(log.created_at).toLocaleString('vi-VN')}</time>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {page > 1 || query.data?.has_more ? (
        <nav aria-label="Phân trang nhật ký" className="flex items-center justify-end gap-3 text-sm">
          <Button size="sm" variant="outline" disabled={page === 1} onClick={() => setPage(page - 1)}>
            Trước
          </Button>
          <span>Trang {page}</span>
          <Button
            size="sm"
            variant="outline"
            disabled={!query.data?.has_more}
            onClick={() => setPage(page + 1)}
          >
            Sau
          </Button>
        </nav>
      ) : null}
    </section>
  );
}
