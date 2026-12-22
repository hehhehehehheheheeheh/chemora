import { Fragment, useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  ShieldCheck,
  Unlock,
  UserPlus,
  UsersRound,
} from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ApiError } from '@/api/httpClient';
import {
  createOwnerAdmin,
  fetchOwnerAdmins,
  updateOwnerAdminStatus,
  type ManagedAdminUser,
} from '@/api/owner.api';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export default function OwnerUsersPage({ creating = false }: { creating?: boolean }) {
  return creating ? <CreateAdminForm /> : <AdminUsersList />;
}

function AdminUsersList() {
  const client = useQueryClient();
  const location = useLocation();
  const [page, setPage] = useState(1);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string>(
    location.state?.created ? `Đã tạo tài khoản Admin (giáo viên) ${location.state.created}.` : '',
  );

  const list = useQuery({
    queryKey: ['owner', 'users', page],
    queryFn: () => fetchOwnerAdmins(page),
  });

  const statusMutation = useMutation({
    mutationFn: (user: ManagedAdminUser) => updateOwnerAdminStatus(user.id, !user.is_active),
    onSuccess: async (user) => {
      setConfirmId(null);
      setNotice(
        `Đã ${user.is_active ? 'kích hoạt' : 'khóa'} tài khoản Admin ${user.username ?? user.email}.`,
      );
      await Promise.all([
        client.invalidateQueries({ queryKey: ['owner', 'users'] }),
        client.invalidateQueries({ queryKey: ['owner', 'overview'] }),
        client.invalidateQueries({ queryKey: ['owner', 'assignments'] }),
        client.invalidateQueries({ queryKey: ['owner', 'audit-logs'] }),
      ]);
    },
  });

  return (
    <section className="mx-auto max-w-5xl space-y-5">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-ink sm:text-[1.75rem]">
            Tài khoản Admin (Giáo viên)
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            Chỉ Owner được cấp, duyệt hoặc khóa tài khoản Admin. Admin trực tiếp đăng học liệu, ra
            đề thi và mở phòng trò chơi.
          </p>
        </div>
        <Button asChild size="sm">
          <Link to="/owner/users/new">
            <UserPlus className="size-4" />
            <span>Tạo tài khoản Admin</span>
          </Link>
        </Button>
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
            : 'Thao tác thất bại.'}
        </p>
      ) : null}

      <Card flat>
        {list.isPending ? (
          <p role="status" className="p-6 text-sm text-ink-muted">
            Đang tải danh sách Admin…
          </p>
        ) : list.isError ? (
          <div role="alert" className="space-y-3 p-6 text-sm">
            <p>{list.error instanceof ApiError ? list.error.message : 'Không thể tải danh sách.'}</p>
            <Button variant="outline" onClick={() => void list.refetch()}>
              Thử lại
            </Button>
          </div>
        ) : !list.data.users.length ? (
          <div className="flex flex-col items-center gap-3 px-5 py-14 text-center">
            <UsersRound className="size-9 text-primary" aria-hidden />
            <h2 className="font-semibold">Chưa có tài khoản Admin nào</h2>
            <p className="text-sm text-ink-muted">
              Chọn “Tạo tài khoản Admin” để cấp tài khoản cho giáo viên đầu tiên.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto" tabIndex={0}>
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border bg-surface-pastel/75 text-xs text-ink">
                <tr>
                  <th scope="col" className="px-5 py-3 font-semibold">
                    Giáo viên
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    Vai trò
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
                {list.data.users.map((user) => (
                  <Fragment key={user.id}>
                    <tr className="transition-colors hover:bg-bg">
                      <td className="px-5 py-3.5">
                        <p className="font-semibold text-ink">{user.full_name}</p>
                        <p className="mt-0.5 text-xs text-ink-muted">
                          {user.username ? `@${user.username} · ` : ''}
                          {user.email}
                        </p>
                      </td>
                      <td className="px-4 py-3.5">
                        <Badge variant="lavender">Admin · Giáo viên</Badge>
                      </td>
                      <td className="px-4 py-3.5">
                        {user.pending_review ? (
                          <Badge variant="warning">Cựu biên tập viên · Chờ duyệt</Badge>
                        ) : (
                          <Badge variant={user.is_active ? 'success' : 'warning'}>
                            {user.is_active ? 'Hoạt động' : 'Đã khóa'}
                          </Badge>
                        )}
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={statusMutation.isPending}
                          aria-expanded={confirmId === user.id}
                          aria-label={`${user.is_active ? 'Khóa' : 'Kích hoạt'} ${user.username ?? user.email}`}
                          onClick={() => {
                            setNotice('');
                            statusMutation.reset();
                            setConfirmId(user.id === confirmId ? null : user.id);
                          }}
                        >
                          {user.is_active ? <Lock className="size-4" /> : <Unlock className="size-4" />}
                          <span>
                            {user.is_active
                              ? 'Khóa'
                              : user.pending_review
                                ? 'Duyệt & kích hoạt'
                                : 'Mở khóa'}
                          </span>
                        </Button>
                      </td>
                    </tr>

                    {user.id === confirmId ? (
                      <tr className="bg-bg">
                        <td colSpan={4} className="px-5 py-3">
                          <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
                            <p className="min-w-0 flex-1 text-ink">
                              {user.is_active
                                ? `Khóa tài khoản ${user.full_name} và đăng xuất khỏi tất cả thiết bị?`
                                : user.pending_review
                                  ? `Duyệt nâng tài khoản cựu biên tập viên ${user.full_name} thành Admin (giáo viên) hoạt động?`
                                  : `Cho phép ${user.full_name} đăng nhập trở lại?`}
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
                                variant={user.is_active ? 'destructive' : 'default'}
                                disabled={statusMutation.isPending}
                                onClick={() => statusMutation.mutate(user)}
                              >
                                Xác nhận
                              </Button>
                            </div>
                          </div>
                        </td>
                      </tr>
                    ) : null}
                  </Fragment>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {page > 1 || list.data?.has_more ? (
        <nav aria-label="Phân trang tài khoản Admin" className="flex items-center justify-end gap-3 text-sm">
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

function CreateAdminForm() {
  const navigate = useNavigate();
  const client = useQueryClient();
  const [password, setPassword] = useState('');
  const [visible, setVisible] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    const form = new FormData(event.currentTarget);
    setError('');
    setSaving(true);
    try {
      const user = await createOwnerAdmin({
        full_name: String(form.get('full_name')).trim(),
        username: String(form.get('username')).trim(),
        email: String(form.get('email')).trim(),
        password,
        is_active: form.has('is_active'),
      });
      setPassword('');
      await Promise.all([
        client.invalidateQueries({ queryKey: ['owner', 'users'] }),
        client.invalidateQueries({ queryKey: ['owner', 'overview'] }),
        client.invalidateQueries({ queryKey: ['owner', 'assignments'] }),
        client.invalidateQueries({ queryKey: ['owner', 'audit-logs'] }),
      ]);
      navigate('/owner/users', { replace: true, state: { created: user.username } });
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Chưa thể tạo tài khoản. Vui lòng thử lại.');
      setSaving(false);
    }
  }

  return (
    <section className="mx-auto max-w-3xl space-y-5">
      <Link
        to="/owner/users"
        className="inline-flex items-center gap-2 text-sm font-medium text-primary hover:underline"
      >
        <ArrowLeft className="size-4" />
        <span>Quay lại danh sách Admin</span>
      </Link>
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-ink sm:text-[1.75rem]">
          Cấp tài khoản Admin (Giáo viên)
        </h1>
        <p className="mt-1 text-sm text-ink-muted">
          Tài khoản mới có vai trò <strong>Admin (Giáo viên)</strong>, đăng nhập tại trang chung{' '}
          <code>/login</code> và chỉ quản lý học liệu, đề thi, phòng chơi của riêng mình.
        </p>
      </div>

      <Card className="p-5 sm:p-7">
        <form method="post" onSubmit={submit} className="space-y-6">
          <div className="grid gap-5 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="admin-name">Họ và tên giáo viên</Label>
              <Input
                id="admin-name"
                name="full_name"
                required
                autoComplete="name"
                minLength={2}
                maxLength={120}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="admin-email">Email</Label>
              <Input
                id="admin-email"
                name="email"
                type="email"
                required
                autoComplete="email"
                spellCheck={false}
                maxLength={255}
              />
            </div>
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="admin-username">Tên đăng nhập</Label>
              <Input
                id="admin-username"
                name="username"
                required
                autoComplete="username"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                pattern="[A-Za-z0-9][A-Za-z0-9._\-]{2,29}"
                maxLength={30}
                aria-describedby="admin-username-hint"
              />
              <p id="admin-username-hint" className="text-xs text-ink-muted">
                3–30 ký tự, bắt đầu bằng chữ không dấu hoặc số (hỗ trợ dấu chấm, gạch dưới, gạch
                ngang; không dùng tên dành riêng <code>admin</code>).
              </p>
            </div>
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="admin-password">Mật khẩu tạm thời</Label>
              <div className="flex flex-wrap gap-2">
                <div className="relative min-w-0 flex-[1_1_15rem]">
                  <Input
                    id="admin-password"
                    name="password"
                    autoComplete="new-password"
                    type={visible ? 'text' : 'password'}
                    className="pr-12"
                    required
                    minLength={12}
                    maxLength={200}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    aria-describedby="admin-password-hint"
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="absolute right-0 top-0"
                    aria-pressed={visible}
                    aria-label={visible ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                    onClick={() => setVisible(!visible)}
                  >
                    {visible ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                  </Button>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    const bytes = crypto.getRandomValues(new Uint8Array(18));
                    setPassword(btoa(String.fromCharCode(...bytes)));
                    setVisible(true);
                  }}
                >
                  <KeyRound className="size-4" />
                  <span>Tạo ngẫu nhiên</span>
                </Button>
              </div>
              <p id="admin-password-hint" className="text-xs leading-relaxed text-ink-muted">
                12–200 ký tự. Hãy lưu mật khẩu trước khi tạo để gửi riêng cho giáo viên. Hệ thống
                không hiển thị lại mật khẩu sau khi lưu.
              </p>
            </div>
          </div>

          <div className="space-y-3 border-t border-border pt-4">
            <label className="flex min-h-10 cursor-pointer items-center gap-2 text-sm font-medium">
              <input type="checkbox" name="is_active" defaultChecked className="size-4 accent-primary" />
              <span>Cho phép đăng nhập ngay</span>
            </label>
            <p className="flex items-start gap-2 text-sm text-ink-muted">
              <ShieldCheck className="size-5 shrink-0 text-primary" />
              <span>Giáo viên bắt buộc đổi mật khẩu tạm thời trong lần đăng nhập đầu tiên.</span>
            </p>
          </div>

          {error ? (
            <p role="alert" className="text-sm font-medium text-danger">
              {error}
            </p>
          ) : null}

          <div className="flex flex-wrap justify-end gap-3">
            <Button
              type="button"
              variant="outline"
              disabled={saving}
              onClick={() => navigate('/owner/users')}
            >
              Hủy
            </Button>
            <Button type="submit" disabled={saving}>
              <UserPlus className="size-4" />
              <span>{saving ? 'Đang tạo…' : 'Tạo tài khoản Admin'}</span>
            </Button>
          </div>
        </form>
      </Card>
    </section>
  );
}
