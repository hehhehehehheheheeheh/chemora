import { useState, type FormEvent } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { KeyRound } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { changeStaffPassword, logoutAdmin } from '@/api/adminAuth.api';
import { ApiError } from '@/api/httpClient';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { SystemStatusTag } from '@/components/ui/system-status-tag';
import { clearPrivateFeatureQueries } from '@/pages/auth/authSession';

export default function StaffPasswordPage({ username }: { username: string }) {
  const navigate = useNavigate();
  const client = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function finish(event?: FormEvent<HTMLFormElement>) {
    event?.preventDefault();
    if (busy) return;
    setError('');
    const form = event ? new FormData(event.currentTarget) : null;
    const next = String(form?.get('new_password') ?? '');
    if (form && next !== form.get('confirm')) {
      setError('Hai mật khẩu mới không khớp. Vui lòng nhập lại.');
      return;
    }
    setBusy(true);
    try {
      if (form) await changeStaffPassword(String(form.get('current_password')), next);
      else await logoutAdmin();
      await client.cancelQueries({ queryKey: ['admin', 'me'] });
      client.setQueryData(['admin', 'me'], null);
      clearPrivateFeatureQueries(client);
      navigate('/login', { replace: true, state: { passwordChanged: Boolean(form) } });
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Không thể kết nối. Vui lòng thử lại.');
      setBusy(false);
    }
  }

  return (
    <main className="grid min-h-dvh place-items-center bg-bg-viewport bg-rose-grid-60 px-4 py-10">
      <Card glass bento className="chemora-enter w-full max-w-md space-y-5 p-6 sm:p-8">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl border border-powder-pink/70 bg-surface-pastel text-primary">
            <KeyRound className="size-5" aria-hidden />
          </span>
          <SystemStatusTag label="BẢO MẬT TÀI KHOẢN" />
        </div>
        <h1 className="font-display text-2xl font-bold tracking-[-0.03em] text-ink">
          Đổi mật khẩu tạm thời
        </h1>
        <p className="text-sm leading-relaxed text-ink-muted">
          Đặt mật khẩu riêng cho <strong>{username}</strong> trước khi vào trang quản trị. Sau khi
          đổi, hãy đăng nhập lại bằng mật khẩu mới.
        </p>
        <form method="post" onSubmit={finish} className="space-y-4">
          <input type="hidden" name="username" autoComplete="username" value={username} />
          <div className="space-y-2">
            <Label htmlFor="current_password">Mật khẩu tạm thời</Label>
            <Input
              type="password"
              name="current_password"
              id="current_password"
              autoComplete="current-password"
              required
              maxLength={200}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="new_password">Mật khẩu mới</Label>
            <Input
              type="password"
              name="new_password"
              id="new_password"
              autoComplete="new-password"
              required
              minLength={12}
              maxLength={200}
              aria-describedby="new-hint"
            />
            <p id="new-hint" className="text-xs text-ink-muted">
              12–200 ký tự, khác mật khẩu tạm thời.
            </p>
          </div>
          <div className="space-y-2">
            <Label htmlFor="confirm">Nhập lại mật khẩu mới</Label>
            <Input
              type="password"
              name="confirm"
              id="confirm"
              autoComplete="new-password"
              required
              minLength={12}
              maxLength={200}
            />
          </div>
          {error && (
            <p role="alert" className="text-sm text-danger">
              {error}
            </p>
          )}
          <Button type="submit" variant="pulse" className="w-full" disabled={busy}>
            Đổi mật khẩu và đăng nhập lại
          </Button>
          <Button
            type="button"
            variant="ghost"
            className="w-full"
            onClick={() => void finish()}
            disabled={busy}
          >
            Đăng xuất
          </Button>
        </form>
      </Card>
    </main>
  );
}
