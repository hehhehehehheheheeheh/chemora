import { useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  Award,
  BookMarked,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  Compass,
  FlaskConical,
  Lock,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Trophy,
  type LucideIcon,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import {
  fetchStudentAchievements,
  studentAchievementsQueryKeys,
  type AchievementBadgeCategory,
  type AchievementBadgeItem,
  type XpBreakdownKey,
} from '@/api/achievements.api';
import { ApiError } from '@/api/httpClient';
import { LabCallout } from '@/components/chemistry/LabCallout';
import { LabProgress } from '@/components/chemistry/LabProgress';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { SystemStatusTag } from '@/components/ui/system-status-tag';
import { cn } from '@/lib/utils';

const BREAKDOWN_META: Record<
  XpBreakdownKey,
  {
    icon: LucideIcon;
    href: string;
    actionLabel: string;
    helperText: string;
  }
> = {
  lessons: {
    icon: BookOpen,
    href: '/app/learn',
    actionLabel: 'Học bài lý thuyết',
    helperText: 'Mỗi bài học đánh dấu hoàn thành được tính một lần.',
  },
  exams: {
    icon: ClipboardCheck,
    href: '/app/exams',
    actionLabel: 'Vào phòng luyện đề',
    helperText: 'Mỗi đề đã nộp tính một lần, không cộng trùng khi làm lại.',
  },
  mistakes: {
    icon: BookMarked,
    href: '/app/library/mistakes',
    actionLabel: 'Mở sổ tay câu sai',
    helperText: 'Tính trên số câu sai hiện đang ở trạng thái đã hiểu.',
  },
  labs: {
    icon: FlaskConical,
    href: '/app/lab',
    actionLabel: 'Thực hành Phòng Lab',
    helperText: 'Mỗi thí nghiệm ảo đã lưu nhật ký được tính một lần.',
  },
};

const BADGE_CATEGORY_META: Record<
  AchievementBadgeCategory,
  {
    label: string;
    icon: LucideIcon;
    badgeVariant: 'lavender' | 'pink' | 'grade10' | 'grade11' | 'grade12';
  }
> = {
  lessons: {
    label: 'Lý thuyết',
    icon: BookOpen,
    badgeVariant: 'grade10',
  },
  exams: {
    label: 'Luyện đề',
    icon: ClipboardCheck,
    badgeVariant: 'grade11',
  },
  mistakes: {
    label: 'Sổ tay câu sai',
    icon: BookMarked,
    badgeVariant: 'pink',
  },
  labs: {
    label: 'Phòng Lab',
    icon: FlaskConical,
    badgeVariant: 'grade12',
  },
  overall: {
    label: 'Toàn diện',
    icon: Compass,
    badgeVariant: 'lavender',
  },
};

function MilestoneBadgeCard({ badge }: { badge: AchievementBadgeItem }) {
  const meta = BADGE_CATEGORY_META[badge.category];
  const CategoryIcon = meta.icon;
  const percent = badge.target > 0 ? Math.round((badge.progress / badge.target) * 100) : 0;

  return (
    <Card
      glass
      bento
      className={cn(
        'flex flex-col justify-between transition-colors',
        badge.earned
          ? 'border-primary/40 bg-white/85'
          : 'border-border/80 bg-white/60',
      )}
    >
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-2">
          <span
            className={cn(
              'flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border',
              badge.earned
                ? 'border-primary/35 bg-surface-pink text-primary'
                : 'border-border-strong/70 bg-surface-pastel/75 text-ink-muted',
            )}
          >
            <CategoryIcon className="h-5 w-5" strokeWidth={1.7} />
          </span>

          <div className="flex flex-wrap items-center justify-end gap-1.5">
            <Badge variant={meta.badgeVariant}>{meta.label}</Badge>
            {badge.earned ? (
              <Badge variant="success">
                <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={1.8} />
                <span>Đã đạt</span>
              </Badge>
            ) : (
              <Badge variant="outline">
                <Lock className="h-3 w-3" strokeWidth={1.8} />
                <span>Đang tiến tới</span>
              </Badge>
            )}
          </div>
        </div>

        <CardTitle className="pt-2 text-base">{badge.title}</CardTitle>
        <CardDescription className="text-xs leading-relaxed text-ink-body">
          {badge.description}
        </CardDescription>
      </CardHeader>

      <CardContent className="pt-0">
        <div className="space-y-1.5 border-t border-border/70 pt-3">
          <div className="flex items-center justify-between text-xs">
            <span className="text-ink-muted">Tiến độ cột mốc</span>
            <span className="font-mono font-semibold text-ink tabular-nums">
              {badge.progress}/{badge.target}
            </span>
          </div>
          <div
            className="h-2 w-full overflow-hidden rounded-full bg-surface-pastel/85"
            role="progressbar"
            aria-valuenow={percent}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={`${badge.title}: ${badge.progress} trên ${badge.target}`}
          >
            <div
              className={cn(
                'h-full rounded-full transition-[width] duration-300 ease-out',
                badge.earned ? 'bg-success' : 'bg-primary/75',
              )}
              style={{ width: `${percent}%` }}
            />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

export function AchievementsPage() {
  const achievementsQuery = useQuery({
    queryKey: studentAchievementsQueryKeys.summary(),
    queryFn: fetchStudentAchievements,
  });

  return (
    <div className="space-y-7">
      {/* Header */}
      <section className="chemora-glass-strong chemora-noise rounded-[2rem] p-6 sm:p-7">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div className="space-y-2.5">
            <SystemStatusTag label="THÀNH TÍCH CÁ NHÂN · RIÊNG TƯ" />
            <h1 className="font-display text-2xl font-bold tracking-[-0.03em] text-ink sm:text-[2rem]">
              Thành tích &amp; Điểm kinh nghiệm (XP)
            </h1>
            <p className="max-w-2xl text-sm text-ink-muted">
              Theo dõi quá trình tự học Hóa học của riêng bạn qua bài học lý thuyết, luyện đề, sổ
              tay câu sai và thí nghiệm ảo trong Phòng Lab.
            </p>
          </div>

          <Badge
            variant="lavender"
            className="w-fit max-w-full self-start whitespace-normal rounded-2xl px-3.5 py-1.5 text-left text-xs font-medium leading-snug sm:rounded-full lg:self-end"
          >
            <ShieldCheck className="h-4 w-4 shrink-0 text-primary" strokeWidth={1.7} />
            <span>Chỉ hiển thị riêng với bạn — không có bảng xếp hạng công khai</span>
          </Badge>
        </div>
      </section>

      {achievementsQuery.isPending ? (
        <div
          className="space-y-5"
          role="status"
          aria-busy="true"
          aria-label="Đang tải thành tích và điểm kinh nghiệm"
        >
          <div className="h-44 animate-pulse rounded-[var(--radius-bento)] bg-surface-pastel/60" />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[0, 1, 2, 3].map((idx) => (
              <div
                key={idx}
                className="h-40 animate-pulse rounded-[var(--radius-bento)] bg-surface-pastel/55"
              />
            ))}
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[0, 1, 2, 3].map((idx) => (
              <div
                key={idx}
                className="h-44 animate-pulse rounded-[var(--radius-bento)] bg-surface-pastel/45"
              />
            ))}
          </div>
        </div>
      ) : achievementsQuery.isError ? (
        <div className="space-y-4">
          <LabCallout variant="warning" title="Không thể tải dữ liệu thành tích" role="alert">
            {achievementsQuery.error instanceof ApiError
              ? achievementsQuery.error.message
              : 'Đã xảy ra lỗi khi tải trang Thành tích & XP. Vui lòng thử lại.'}
          </LabCallout>
          <Button variant="outline" onClick={() => void achievementsQuery.refetch()}>
            <RefreshCw className="h-4 w-4" strokeWidth={1.6} />
            <span>Thử lại</span>
          </Button>
        </div>
      ) : (() => {
        const data = achievementsQuery.data;
        const earnedBadgesCount = data.badges.filter((badge) => badge.earned).length;
        const sortedBadges = [...data.badges].sort((a, b) => {
          if (a.earned !== b.earned) return a.earned ? -1 : 1;
          return b.progress / b.target - a.progress / a.target;
        });

        return (
          <div className="space-y-7">
            {/* Level & Total XP Hero Card */}
            <section aria-label="Cấp độ và điểm kinh nghiệm hiện tại">
              <Card glass bento className="overflow-hidden">
                <CardContent className="space-y-6 p-6 sm:p-7">
                  <div className="flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
                    <div className="flex items-start gap-4">
                      <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-primary/30 bg-surface-pink text-primary">
                        <Trophy className="h-7 w-7" strokeWidth={1.6} />
                      </span>
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge variant="pink" className="font-mono tabular-nums">
                            Cấp độ {data.level}
                          </Badge>
                          <Badge variant="outline" className="font-mono tabular-nums">
                            {earnedBadgesCount}/{data.badges.length} huy hiệu
                          </Badge>
                        </div>
                        <h2 className="font-display text-2xl font-bold tracking-[-0.02em] text-ink">
                          {data.level_title}
                        </h2>
                        <p className="text-xs text-ink-muted">
                          Cần thêm{' '}
                          <span className="font-mono font-semibold text-ink tabular-nums">
                            {data.xp_to_next_level} XP
                          </span>{' '}
                          để lên Cấp độ {data.level + 1}.
                        </p>
                      </div>
                    </div>

                    <div className="flex items-baseline gap-2 rounded-[1.5rem] border border-border-strong/70 bg-white/80 px-5 py-3.5 md:text-right">
                      <div>
                        <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
                          Tổng điểm XP
                        </p>
                        <p className="mt-0.5 font-display text-3xl font-bold text-primary tabular-nums">
                          {data.total_xp}{' '}
                          <span className="font-mono text-base font-semibold text-ink-muted">
                            XP
                          </span>
                        </p>
                      </div>
                    </div>
                  </div>

                  <LabProgress
                    completed={data.xp_in_level}
                    total={data.xp_per_level}
                    label={`Tiến độ lên Cấp độ ${data.level + 1} (${data.xp_in_level}/${data.xp_per_level} XP)`}
                  />

                  <LabCallout variant="lavender" title="Không gian ghi nhận riêng tư">
                    {data.privacy_note}
                  </LabCallout>
                </CardContent>
              </Card>
            </section>

            {/* Honest Empty-Activity Starter Panel */}
            {data.total_xp === 0 ? (
              <EmptyState
                icon={Sparkles}
                title="Bạn chưa có điểm XP nào — hãy bắt đầu cột mốc đầu tiên"
                description="Điểm XP được hệ thống tự động tổng hợp từ hoạt động học tập thực tế: hoàn thành bài học lý thuyết, nộp bài luyện đề, sửa câu sai trong sổ tay hoặc lưu thí nghiệm ảo trong Phòng Lab."
                action={
                  <div className="flex flex-wrap items-center justify-center gap-2.5">
                    <Button asChild variant="pulse" size="sm">
                      <Link to="/app/learn">
                        <BookOpen className="h-4 w-4" strokeWidth={1.7} />
                        <span>Học bài đầu tiên (+10 XP)</span>
                      </Link>
                    </Button>
                    <Button asChild variant="outline" size="sm">
                      <Link to="/app/exams">
                        <ClipboardCheck className="h-4 w-4" strokeWidth={1.7} />
                        <span>Làm một đề luyện tập (+20 XP)</span>
                      </Link>
                    </Button>
                    <Button asChild variant="secondary" size="sm">
                      <Link to="/app/lab">
                        <FlaskConical className="h-4 w-4" strokeWidth={1.7} />
                        <span>Khám phá Phòng Lab (+10 XP)</span>
                      </Link>
                    </Button>
                  </div>
                }
              />
            ) : null}

            {/* Transparent XP Breakdown */}
            <section className="space-y-4" aria-label="Chi tiết nguồn điểm kinh nghiệm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-9 w-9 items-center justify-center rounded-2xl border border-powder-pink/70 bg-surface-pastel text-primary">
                    <Sparkles className="h-4 w-4" strokeWidth={1.7} />
                  </span>
                  <div>
                    <h2 className="font-display text-lg font-bold tracking-[-0.02em] text-ink">
                      Cách tính XP minh bạch
                    </h2>
                    <p className="text-xs text-ink-muted">
                      Tổng hợp trực tiếp từ dữ liệu học tập của bạn ({data.stats.total_submitted_attempts}{' '}
                      lượt nộp đề đã ghi nhận).
                    </p>
                  </div>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {data.xp_breakdown.map((item) => {
                  const meta = BREAKDOWN_META[item.key];
                  const Icon = meta.icon;

                  return (
                    <Card
                      key={item.key}
                      glass
                      bento
                      className="chemora-card-lift flex flex-col justify-between"
                    >
                      <CardHeader className="pb-3">
                        <div className="flex items-center justify-between gap-2">
                          <span className="flex h-9 w-9 items-center justify-center rounded-2xl border border-border-strong/70 bg-surface-pastel text-primary">
                            <Icon className="h-4 w-4" strokeWidth={1.7} />
                          </span>
                          <Badge variant="pink" className="font-mono tabular-nums">
                            +{item.xp_per_item} XP / mục
                          </Badge>
                        </div>
                        <CardTitle className="pt-2 text-base">{item.label}</CardTitle>
                        <CardDescription className="text-xs leading-relaxed">
                          {meta.helperText}
                        </CardDescription>
                      </CardHeader>

                      <CardContent className="space-y-3 pt-0">
                        <div className="rounded-2xl border border-border/80 bg-white/75 px-3.5 py-2.5">
                          <div className="flex items-baseline justify-between gap-2">
                            <span className="font-mono text-xs text-ink-muted tabular-nums">
                              {item.count} × {item.xp_per_item} XP
                            </span>
                            <span className="font-display text-lg font-bold text-primary tabular-nums">
                              {item.total_xp} XP
                            </span>
                          </div>
                        </div>

                        <Button
                          asChild
                          variant="outline"
                          size="sm"
                          className="w-full justify-between"
                        >
                          <Link to={meta.href}>
                            <span>{meta.actionLabel}</span>
                            <ArrowRight className="h-3.5 w-3.5 shrink-0" strokeWidth={1.7} />
                          </Link>
                        </Button>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            </section>

            {/* Milestones / Badges Grid */}
            <section className="space-y-4" aria-label="Danh sách huy hiệu và cột mốc">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-9 w-9 items-center justify-center rounded-2xl border border-powder-pink/70 bg-surface-pastel text-primary">
                    <Award className="h-4 w-4" strokeWidth={1.7} />
                  </span>
                  <div>
                    <h2 className="font-display text-lg font-bold tracking-[-0.02em] text-ink">
                      Huy hiệu cột mốc cá nhân
                    </h2>
                    <p className="text-xs text-ink-muted">
                      Mở khóa tự động khi bạn hoàn thành từng mục tiêu học tập thực tế.
                    </p>
                  </div>
                </div>

                <Badge variant={earnedBadgesCount > 0 ? 'success' : 'outline'} className="font-mono tabular-nums">
                  Đã đạt {earnedBadgesCount}/{data.badges.length} huy hiệu
                </Badge>
              </div>

              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {sortedBadges.map((badge) => (
                  <MilestoneBadgeCard key={badge.id} badge={badge} />
                ))}
              </div>
            </section>
          </div>
        );
      })()}
    </div>
  );
}

export default AchievementsPage;
