import { type FormEvent, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Eye, EyeOff, Loader2, Lock, ShieldCheck, User } from 'lucide-react';
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { z } from 'zod';
import { ApiError } from '@/api/httpClient';
import { loginApi } from '@/api/login.api';
import { ChemoraMark } from '@/components/chemistry/ChemoraMark';
import { LabCallout } from '@/components/chemistry/LabCallout';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { SystemStatusTag } from '@/components/ui/system-status-tag';
import {
  applyAuthenticatedSession,
  resolveSafeNextPath,
  useActiveSessionRole,
} from './authSession';

const USERNAME_REGEX = /^[a-z0-9][a-z0-9._-]{2,29}$/;
const emailCheckSchema = z.string().email().max(255);

const loginSchema = z.object({
  identifier: z
    .string()
    .trim()
    .min(1, 'Vui lòng nhập tên đăng nhập hoặc email.')
    .max(255)
    .transform((val) => val.toLowerCase())
    .refine(
      (val) => (val.includes('@') ? emailCheckSchema.safeParse(val).success : USERNAME_REGEX.test(val)),
      'Vui lòng nhập tên đăng nhập hoặc email hợp lệ.',
    ),
  password: z.string().min(1, 'Vui lòng nhập mật khẩu.'),
});

export function LoginPage() {
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [searchParams] = useSearchParams();
  const passwordChanged = useLocation().state?.passwordChanged === true;
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const rawNext = searchParams.get('next');
  const activeRole = useActiveSessionRole();

  const loginMutation = useMutation({
    mutationFn: loginApi,
    onSuccess: async (data) => {
      if (data.account_type === 'admin') {
        await applyAuthenticatedSession(queryClient, {
          accountType: 'admin',
          teacher: data.teacher,
        });
        navigate(resolveSafeNextPath(rawNext, data.teacher.role), { replace: true });
        return;
      }

      await applyAuthenticatedSession(queryClient, {
        accountType: 'student',
        student: data.student,
      });
      navigate(resolveSafeNextPath(rawNext, 'student'), { replace: true });
    },
    onError: (err) => {
      setFormError(
        err instanceof ApiError ? err.message : 'Đăng nhập thất bại. Vui lòng thử lại.',
      );
    },
  });

  if (!loginMutation.isPending && activeRole) {
    return <Navigate to={resolveSafeNextPath(rawNext, activeRole)} replace />;
  }

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);

    const parsed = loginSchema.safeParse({ identifier, password });
    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message ?? 'Thông tin đăng nhập không hợp lệ.');
      return;
    }

    loginMutation.mutate(parsed.data);
  };

  return (
    <div className="min-h-dvh bg-bg-viewport bg-rose-grid-60 p-2 text-ink sm:p-4 lg:p-5">
      <div className="chemora-shell relative mx-auto flex min-h-[calc(100dvh-1rem)] w-full flex-col bg-rose-grid-60 sm:min-h-[calc(100dvh-2rem)] lg:min-h-[calc(100dvh-2.5rem)]">
        <div
          aria-hidden="true"
          className="chemora-glow-rose absolute -left-24 top-16 h-72 w-72 sm:h-96 sm:w-96"
        />
        <div
          aria-hidden="true"
          className="chemora-glow-deep absolute -right-24 bottom-12 h-72 w-72 sm:h-96 sm:w-96"
        />

        <header className="relative z-10 px-4 pt-4 sm:px-7 sm:pt-5 lg:px-10">
          <div className="chemora-glass-strong mx-auto flex h-16 max-w-[1320px] items-center justify-between rounded-full px-3 sm:px-5">
            <Link to="/" className="inline-flex items-center gap-2.5 rounded-full py-1 pl-1 pr-2">
              <ChemoraMark size="sm" variant="solid" />
              <span className="font-display text-sm font-bold tracking-[-0.03em] text-ink sm:text-base">
                CHEMORA
              </span>
            </Link>

            <Link
              to="/"
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full px-3.5 text-xs font-semibold text-ink-muted transition-colors hover:bg-surface-pastel/80 hover:text-ink sm:text-sm"
            >
              <ArrowLeft className="h-4 w-4" strokeWidth={1.7} />
              <span>Quay lại trang giới thiệu</span>
            </Link>
          </div>
        </header>

        <main className="relative z-10 flex flex-1 items-center justify-center px-5 py-10 sm:px-8">
          <div className="chemora-enter grid w-full max-w-[960px] gap-6 lg:grid-cols-12 lg:items-stretch">
            {/* Left Identity Panel (Desktop) */}
            <aside className="chemora-noise chemora-noise-strong hidden flex-col justify-between rounded-[2rem] bg-plum-ink p-8 text-white-rose shadow-[var(--shadow-card)] lg:col-span-5 lg:flex">
              <div className="space-y-4">
                <SystemStatusTag label="CỔNG ĐĂNG NHẬP DÙNG CHUNG" tone="plum" />
                <h2 className="font-display text-3xl font-bold leading-[1.08] tracking-[-0.04em] text-white-rose">
                  Một phiên đăng nhập, đúng không gian vai trò
                </h2>
                <p className="text-sm leading-relaxed text-white-rose/75">
                  Hệ thống tự động định tuyến tài khoản của bạn vào không gian Học sinh, Giáo viên
                  hoặc Chủ hệ thống sau khi xác thực.
                </p>
              </div>

              <div className="chemora-glass-plum space-y-3 rounded-[1.5rem] p-4">
                <div className="flex items-center gap-2 text-pastel-pink">
                  <ShieldCheck className="h-4 w-4" strokeWidth={1.8} />
                  <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em]">
                    3 KHÔNG GIAN LÀM VIỆC
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <Badge variant="outline" className="border-white-rose/25 bg-white/10 text-white-rose">
                    Học sinh · /app
                  </Badge>
                  <Badge variant="outline" className="border-white-rose/25 bg-white/10 text-white-rose">
                    Giáo viên · /admin
                  </Badge>
                  <Badge variant="outline" className="border-white-rose/25 bg-white/10 text-white-rose">
                    Owner · /owner
                  </Badge>
                </div>
              </div>
            </aside>

            {/* Right Login Glass Form */}
            <div className="chemora-glass-strong rounded-[2rem] p-6 sm:p-8 lg:col-span-7">
              <div className="space-y-2">
                <SystemStatusTag label="XÁC THỰC TÀI KHOẢN" className="lg:hidden" />
                <h1 className="font-display text-2xl font-bold tracking-[-0.03em] text-ink sm:text-[1.85rem]">
                  Đăng nhập CHEMORA
                </h1>
                <p className="text-sm leading-relaxed text-ink-muted">
                  Sử dụng tài khoản của bạn để truy cập đúng không gian Học sinh, Giáo viên hoặc
                  Chủ hệ thống.
                </p>
              </div>

              {passwordChanged ? (
                <p
                  role="status"
                  className="mt-5 rounded-[var(--radius-control)] border border-success/25 bg-success-bg p-3.5 text-sm text-success"
                >
                  Đã đổi mật khẩu. Hãy đăng nhập lại bằng mật khẩu mới.
                </p>
              ) : null}

              <form method="post" onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
                <div className="space-y-1.5">
                  <Label htmlFor="login-identifier">Tên đăng nhập hoặc email</Label>
                  <div className="relative">
                    <User
                      className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted"
                      strokeWidth={1.6}
                      aria-hidden="true"
                    />
                    <Input
                      id="login-identifier"
                      name="identifier"
                      type="text"
                      autoComplete="username"
                      autoCorrect="off"
                      autoCapitalize="none"
                      spellCheck={false}
                      enterKeyHint="next"
                      placeholder="username hoặc ban@example.com"
                      value={identifier}
                      onChange={(e) => {
                        setIdentifier(e.target.value);
                        if (formError) setFormError(null);
                      }}
                      disabled={loginMutation.isPending}
                      aria-invalid={Boolean(formError)}
                      aria-describedby={formError ? 'login-error' : undefined}
                      className="pl-10"
                      required
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="login-password">Mật khẩu</Label>
                  <div className="relative">
                    <Lock
                      className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted"
                      strokeWidth={1.6}
                      aria-hidden="true"
                    />
                    <Input
                      id="login-password"
                      name="password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      enterKeyHint="done"
                      placeholder="••••••••"
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        if (formError) setFormError(null);
                      }}
                      disabled={loginMutation.isPending}
                      aria-invalid={Boolean(formError)}
                      aria-describedby={formError ? 'login-error' : undefined}
                      className="pl-10 pr-11"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      className="absolute right-1.5 top-1/2 inline-flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full text-ink-muted transition-colors hover:bg-surface-pastel/70 hover:text-ink"
                      aria-pressed={showPassword}
                      aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                    >
                      {showPassword ? (
                        <EyeOff className="h-4 w-4" strokeWidth={1.6} />
                      ) : (
                        <Eye className="h-4 w-4" strokeWidth={1.6} />
                      )}
                    </button>
                  </div>
                </div>

                {formError ? (
                  <LabCallout
                    id="login-error"
                    variant="warning"
                    title="Không thể đăng nhập"
                    role="alert"
                  >
                    {formError}
                  </LabCallout>
                ) : null}

                <Button
                  type="submit"
                  variant="pulse"
                  size="lg"
                  className="w-full"
                  disabled={loginMutation.isPending}
                >
                  {loginMutation.isPending ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.7} />
                      <span>Đang đăng nhập...</span>
                    </>
                  ) : (
                    <span>Đăng nhập vào CHEMORA</span>
                  )}
                </Button>
              </form>

              <div className="mt-6 space-y-3 border-t border-border pt-5 text-center">
                <p className="text-xs leading-relaxed text-ink-muted">
                  Tài khoản học sinh mở quyền truy cập Bài học, Lộ trình &amp; tài liệu, Đề thi và
                  Phòng trò chơi.
                </p>
                <p className="text-sm text-ink-muted">
                  Chưa có tài khoản học sinh?{' '}
                  <Link to="/register" className="font-semibold text-primary hover:underline">
                    Đăng ký ngay
                  </Link>
                </p>
              </div>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
