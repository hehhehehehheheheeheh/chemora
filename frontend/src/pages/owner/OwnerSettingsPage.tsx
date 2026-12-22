import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Save, Settings } from 'lucide-react';
import { ApiError } from '@/api/httpClient';
import { fetchOwnerSettings, updateOwnerSettings } from '@/api/owner.api';
import { LabCallout } from '@/components/chemistry/LabCallout';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

export default function OwnerSettingsPage() {
  const client = useQueryClient();
  const [notice, setNotice] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const settingsQuery = useQuery({
    queryKey: ['owner', 'settings'],
    queryFn: fetchOwnerSettings,
  });

  const saveMutation = useMutation({
    mutationFn: updateOwnerSettings,
    onSuccess: async (data) => {
      setErrorMsg('');
      setNotice(
        data.allow_student_registration
          ? 'Đã mở cho phép học sinh tự đăng ký tài khoản.'
          : 'Đã tạm đóng đăng ký học sinh mới.',
      );
      await Promise.all([
        client.invalidateQueries({ queryKey: ['owner', 'settings'] }),
        client.invalidateQueries({ queryKey: ['owner', 'overview'] }),
        client.invalidateQueries({ queryKey: ['owner', 'audit-logs'] }),
        client.invalidateQueries({ queryKey: ['public', 'registration-status'] }),
      ]);
    },
    onError: (err) => {
      setNotice('');
      setErrorMsg(err instanceof ApiError ? err.message : 'Không thể lưu cấu hình.');
    },
  });

  if (settingsQuery.isPending) {
    return (
      <p role="status" className="mx-auto max-w-3xl p-4 text-sm text-ink-muted">
        Đang tải cấu hình hệ thống…
      </p>
    );
  }

  if (settingsQuery.isError) {
    return (
      <div className="mx-auto max-w-3xl space-y-4">
        <LabCallout variant="warning" title="Không thể tải cấu hình" role="alert">
          {settingsQuery.error instanceof ApiError ? settingsQuery.error.message : 'Lỗi kết nối.'}
        </LabCallout>
      </div>
    );
  }

  const allowReg = settingsQuery.data.allow_student_registration;

  return (
    <section className="mx-auto max-w-3xl space-y-5">
      <header>
        <h1 className="font-display text-2xl font-bold tracking-tight text-ink sm:text-[1.75rem]">
          Cấu hình hệ thống
        </h1>
        <p className="mt-1 text-sm text-ink-muted">
          Các thiết lập vận hành cấp hệ thống áp dụng ngay trên máy chủ.
        </p>
      </header>

      {notice ? (
        <p role="status" className="rounded-xl bg-success-bg p-3 text-sm text-success">
          {notice}
        </p>
      ) : null}
      {errorMsg ? (
        <LabCallout variant="warning" title="Lưu cấu hình thất bại" role="alert">
          {errorMsg}
        </LabCallout>
      ) : null}

      <Card flat>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle className="flex items-center gap-2 text-base">
              <Settings className="h-4 w-4 text-primary" />
              <span>Đăng ký tài khoản học sinh</span>
            </CardTitle>
            <Badge variant={allowReg ? 'success' : 'warning'}>
              {allowReg ? 'Đang mở' : 'Đang đóng'}
            </Badge>
          </div>
          <CardDescription>
            Khi tắt, học sinh mới không thể tự đăng ký tại <code>/register</code> (API đăng ký sẽ
            từ chối). Các học sinh đã có tài khoản vẫn đăng nhập bình thường.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button
            variant={allowReg ? 'outline' : 'default'}
            disabled={saveMutation.isPending}
            onClick={() =>
              saveMutation.mutate({
                allow_student_registration: !allowReg,
              })
            }
          >
            <Save className="h-4 w-4" strokeWidth={1.6} />
            <span>
              {allowReg ? 'Tạm đóng đăng ký học sinh' : 'Mở lại đăng ký học sinh'}
            </span>
          </Button>
        </CardContent>
      </Card>
    </section>
  );
}
