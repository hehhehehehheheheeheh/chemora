import { type FormEvent, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Eye, EyeOff, FlaskConical, Loader2 } from 'lucide-react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { z } from 'zod';
import { ApiError } from '@/api/httpClient';
import { fetchPublicRegistrationStatus, registerStudentApi } from '@/api/studentAuth.api';
import { ChemoraMark } from '@/components/chemistry/ChemoraMark';
import { LabCallout } from '@/components/chemistry/LabCallout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { SystemStatusTag } from '@/components/ui/system-status-tag';
import { cn } from '@/lib/utils';
import { applyAuthenticatedSession, roleHomePath, useActiveSessionRole } from './authSession';

const USERNAME_REGEX = /^[a-z0-9][a-z0-9._-]{2,29}$/;

const registerSchema = z.object({
  full_name: z.string().trim().min(2, 'Họ tên cần ít nhất 2 ký tự.').max(120),
  username: z
    .string()
    .transform((val) => val.trim().toLowerCase())
    .refine((val) => val.length >= 3 && val.length <= 30, 'Tên đăng nhập cần từ 3 đến 30 ký tự.')
    .refine(
      (val) => USERNAME_REGEX.test(val),
      'Tên đăng nhập chỉ gồm chữ không dấu, số, dấu chấm (.), gạch dưới (_) hoặc gạch ngang (-) và bắt đầu bằng chữ hoặc số.',
    )
    .refine((val) => val !== 'admin', 'Tên đăng nhập này không khả dụng cho tài khoản học sinh.'),
  email: z.string().trim().email('Vui lòng nhập email hợp lệ.'),
  password: z.string().min(8, 'Mật khẩu cần ít nhất 8 ký tự.').max(200),
  grade_id: z.union([z.literal(10), z.literal(11), z.literal(12)]),
  learning_goal: z.string().trim().max(200).optional(),
});

const GRADE_CHOICES = [
  { id: 10 as const, label: 'Hóa học 10' },
  { id: 11 as const, label: 'Hóa học 11' },
  { id: 12 as const, label: 'Hóa học 12' },
];

const LEARNING_GOALS = [
  'Củng cố kiến thức cơ bản',
  'Ôn tập kiểm tra trên lớp',
  'Luyện thi tốt nghiệp THPT',
  'Nâng cao năng lực Hóa học',
] as const;

export function StudentRegisterPage() {
  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [gradeId, setGradeId] = useState<10 | 11 | 12>(10);
  const [learningGoal, setLearningGoal] = useState<string>(LEARNING_GOALS[0]);
  const [formError, setFormError] = useState<string | null>(null);
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const activeRole = useActiveSessionRole();
  const registrationStatusQuery = useQuery({
    queryKey: ['public', 'registration-status'],
    queryFn: fetchPublicRegistrationStatus,
    retry: false,
    staleTime: 30_000,
  });
  const registrationClosed = registrationStatusQuery.data?.allow_student_registration === false;

  const registerMutation = useMutation({
    mutationFn: registerStudentApi,
    onSuccess: async (data) => {
      await applyAuthenticatedSession(queryClient, {
        accountType: 'student',
        student: data.student,
      });
      navigate('/app', { replace: true });
    },
    onError: (err) => {
      setFormError(
        err instanceof ApiError ? err.message : 'Đăng ký thất bại. Vui lòng thử lại.',
      );
    },
  });

  if (!registerMutation.isPending && activeRole) {
    return <Navigate to={roleHomePath(activeRole)} replace />;
  }

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);

    const parsed = registerSchema.safeParse({
      full_name: fullName,
      username,
      email,
      password,
      grade_id: gradeId,
      learning_goal: learningGoal,
    });

    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message ?? 'Thông tin đăng ký chưa hợp lệ.');
      return;
    }

    registerMutation.mutate(parsed.data);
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

        <main className="relative z-10 flex flex-1 items-center justify-center px-5 py-8 sm:px-8">
          <div className="chemora-enter grid w-full max-w-[1000px] gap-6 lg:grid-cols-12 lg:items-stretch">
            {/* Left Lab Onboarding Summary (Desktop) */}
            <aside className="chemora-noise chemora-noise-strong hidden flex-col justify-between rounded-[2rem] bg-plum-ink p-8 text-white-rose shadow-[var(--shadow-card)] lg:col-span-5 lg:flex">
              <div className="space-y-4">
                <SystemStatusTag label="TÀI KHOẢN HỌC SINH THPT" tone="plum" />
                <h2 className="font-display text-3xl font-bold leading-[1.08] tracking-[-0.04em] text-white-rose">
                  Mở không gian tự học Hóa học cá nhân hóa
                </h2>
                <p className="text-sm leading-relaxed text-white-rose/75">
                  Lưu tiến độ đọc bài giảng theo chương, tải giáo trình và đề cương PDF, làm đề
                  kiểm tra tính giờ và tham gia phòng trò chơi trực tiếp.
                </p>
              </div>

              <div className="chemora-glass-plum space-y-3 rounded-[1.5rem] p-4">
                <div className="flex items-center gap-2 text-pastel-pink">
                  <FlaskConical className="h-4 w-4" strokeWidth={1.8} />
                  <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em]">
                    KHỐI LỚP ĐANG CHỌN: HÓA {gradeId}
                  </span>
                </div>
                <p className="text-xs leading-relaxed text-white-rose/80">
                  Mục tiêu: <strong className="text-white-rose">{learningGoal}</strong>. Bạn luôn
                  có thể xem bài học ở cả 3 khối 10, 11 và 12 trong thư viện.
                </p>
              </div>
            </aside>

            {/* Right Register Glass Card */}
            <div className="chemora-glass-strong rounded-[2rem] p-6 sm:p-8 lg:col-span-7">
              <div className="space-y-2">
                <SystemStatusTag label="ĐĂNG KÝ HỌC SINH" className="lg:hidden" />
                <h1 className="font-display text-2xl font-bold tracking-[-0.03em] text-ink sm:text-[1.85rem]">
                  Tạo tài khoản học sinh
                </h1>
                <p className="text-sm leading-relaxed text-ink-muted">
                  Chọn đúng khối lớp và mục tiêu để mở không gian học liệu và phòng thi CHEMORA.
                </p>
              </div>

              {registrationClosed ? (
                <div className="mt-6 space-y-4">
                  <LabCallout variant="warning" title="Tạm đóng đăng ký học sinh mới" role="status">
                    Chủ hệ thống hiện đang tạm dừng mở tài khoản mới. Nếu bạn đã có tài khoản, hãy
                    đăng nhập để tiếp tục học tập.
                  </LabCallout>
                  <div className="flex flex-wrap gap-3">
                    <Button asChild>
                      <Link to="/login">Đến trang đăng nhập</Link>
                    </Button>
                    <Button asChild variant="outline">
                      <Link to="/">Về trang chủ</Link>
                    </Button>
                  </div>
                </div>
              ) : (
                <form method="post" onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label htmlFor="student-reg-name">Họ và tên</Label>
                      <Input
                        id="student-reg-name"
                        name="full_name"
                        type="text"
                        autoComplete="name"
                        enterKeyHint="next"
                        placeholder="Nguyễn Minh An"
                        value={fullName}
                        onChange={(e) => {
                          setFullName(e.target.value);
                          if (formError) setFormError(null);
                        }}
                        disabled={registerMutation.isPending}
                        required
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="student-reg-username">Tên đăng nhập</Label>
                      <Input
                        id="student-reg-username"
                        name="username"
                        type="text"
                        autoComplete="username"
                        autoCorrect="off"
                        autoCapitalize="none"
                        spellCheck={false}
                        enterKeyHint="next"
                        placeholder="minhan_10a"
                        value={username}
                        onChange={(e) => {
                          setUsername(e.target.value);
                          if (formError) setFormError(null);
                        }}
                        disabled={registerMutation.isPending}
                        aria-invalid={Boolean(formError)}
                        aria-describedby="student-reg-username-hint"
                        required
                      />
                    </div>
                  </div>
                  <p id="student-reg-username-hint" className="-mt-2 text-xs text-ink-muted">
                    Tên đăng nhập gồm 3–30 ký tự chữ không dấu, số, dấu chấm (.), gạch dưới (_)
                    hoặc gạch ngang (-).
                  </p>

                  <div className="space-y-1.5">
                    <Label htmlFor="student-reg-email">Email</Label>
                    <Input
                      id="student-reg-email"
                      name="email"
                      type="email"
                      autoComplete="email"
                      spellCheck={false}
                      enterKeyHint="next"
                      placeholder="minhan@example.com"
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        if (formError) setFormError(null);
                      }}
                      disabled={registerMutation.isPending}
                      required
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="student-reg-password">Mật khẩu (tối thiểu 8 ký tự)</Label>
                    <div className="relative">
                      <Input
                        id="student-reg-password"
                        name="password"
                        type={showPassword ? 'text' : 'password'}
                        autoComplete="new-password"
                        enterKeyHint="done"
                        placeholder="••••••••"
                        value={password}
                        onChange={(e) => {
                          setPassword(e.target.value);
                          if (formError) setFormError(null);
                        }}
                        disabled={registerMutation.isPending}
                        className="pr-11"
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

                  <fieldset className="space-y-2">
                    <legend className="text-sm font-medium text-ink">Khối lớp hiện tại</legend>
                    <div className="grid grid-cols-3 gap-2">
                      {GRADE_CHOICES.map((g) => (
                        <button
                          key={g.id}
                          type="button"
                          onClick={() => setGradeId(g.id)}
                          aria-pressed={gradeId === g.id}
                          className={cn(
                            'min-h-[44px] rounded-full border text-xs font-semibold transition-colors sm:text-sm',
                            gradeId === g.id
                              ? 'border-primary bg-primary text-primary-foreground shadow-xs'
                              : 'border-border-strong/80 bg-white/80 text-ink-muted hover:bg-surface-pastel/70 hover:text-ink',
                          )}
                        >
                          {g.label}
                        </button>
                      ))}
                    </div>
                  </fieldset>

                  <div className="space-y-1.5">
                    <Label htmlFor="student-reg-goal">Mục tiêu học tập</Label>
                    <select
                      id="student-reg-goal"
                      value={learningGoal}
                      onChange={(e) => setLearningGoal(e.target.value)}
                      disabled={registerMutation.isPending}
                      className="flex h-11 w-full rounded-[var(--radius-control)] border border-border-strong/85 bg-surface px-4 text-sm text-ink transition-colors focus-visible:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/20 sm:h-10"
                    >
                      {LEARNING_GOALS.map((goal) => (
                        <option key={goal} value={goal}>
                          {goal}
                        </option>
                      ))}
                    </select>
                  </div>

                  {formError ? (
                    <LabCallout
                      id="student-register-error"
                      variant="warning"
                      title="Chưa thể tạo tài khoản"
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
                    disabled={registerMutation.isPending}
                  >
                    {registerMutation.isPending ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.7} />
                        <span>Đang tạo tài khoản...</span>
                      </>
                    ) : (
                      <span>Tạo tài khoản và bắt đầu học</span>
                    )}
                  </Button>
                </form>
              )}

              <p className="mt-6 border-t border-border pt-5 text-center text-sm text-ink-muted">
                Đã có tài khoản?{' '}
                <Link to="/login" className="font-semibold text-primary hover:underline">
                  Đăng nhập
                </Link>
              </p>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
