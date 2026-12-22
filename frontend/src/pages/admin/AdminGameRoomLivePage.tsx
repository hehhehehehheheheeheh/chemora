import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  Brain,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Flag,
  Loader2,
  Play,
  RefreshCw,
  SkipForward,
  Square,
  Trophy,
  Users,
  Zap,
} from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import {
  advanceAdminRoom,
  fetchAdminRoomState,
  finishAdminRoom,
  startAdminRoom,
  type GameRoomMode,
  type GameRoomStatus,
} from '@/api/gameRooms.api';
import { ApiError } from '@/api/httpClient';
import { renderInlineChemistry } from '@/components/chemistry/ChemMarkdown';
import { LabCallout } from '@/components/chemistry/LabCallout';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { cn } from '@/lib/utils';

const STATUS_META: Record<
  GameRoomStatus,
  { label: string; variant: 'warning' | 'success' | 'outline' }
> = {
  waiting: { label: 'Phòng chờ', variant: 'warning' },
  playing: { label: 'Đang diễn ra', variant: 'success' },
  finished: { label: 'Đã kết thúc', variant: 'outline' },
};

const MODE_LABELS: Record<GameRoomMode, string> = {
  speed_race: 'Nhanh tay',
  knowledge_duel: 'Đấu kiến thức',
};

export default function AdminGameRoomLivePage() {
  const { id = '' } = useParams<{ id: string }>();
  const queryClient = useQueryClient();

  const [actionError, setActionError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [remainingSeconds, setRemainingSeconds] = useState<number | null>(null);

  const roomQuery = useQuery({
    queryKey: ['admin', 'rooms', id],
    queryFn: () => fetchAdminRoomState(id),
    enabled: Boolean(id),
    retry: false,
    refetchInterval: (query) => {
      if (query.state.error) return false;
      const data = query.state.data;
      return data && data.status !== 'finished' ? 2500 : false;
    },
  });

  const room = roomQuery.data;

  // Server-synchronized countdown for current question
  useEffect(() => {
    if (!room || room.status !== 'playing' || !room.question_deadline_at) {
      setRemainingSeconds(null);
      return;
    }

    const deadlineMs = new Date(room.question_deadline_at).getTime();
    const serverNowMs = new Date(room.server_now).getTime();
    const skewMs = serverNowMs - Date.now();

    const tick = () => {
      const approxServerNow = Date.now() + skewMs;
      const diffSec = Math.max(0, Math.ceil((deadlineMs - approxServerNow) / 1000));
      setRemainingSeconds(diffSec);
    };

    tick();
    const interval = window.setInterval(tick, 250);
    return () => window.clearInterval(interval);
  }, [room?.status, room?.current_question_index, room?.question_deadline_at, room?.server_now]);

  const startMutation = useMutation({
    mutationFn: () => startAdminRoom(id),
    onSuccess: (updated) => {
      setActionError(null);
      queryClient.setQueryData(['admin', 'rooms', id], updated);
      void queryClient.invalidateQueries({ queryKey: ['admin', 'rooms'] });
    },
    onError: (err) => {
      setActionError(err instanceof ApiError ? err.message : 'Không thể bắt đầu trò chơi.');
    },
  });

  const nextMutation = useMutation({
    mutationFn: () => advanceAdminRoom(id),
    onSuccess: (updated) => {
      setActionError(null);
      queryClient.setQueryData(['admin', 'rooms', id], updated);
      void queryClient.invalidateQueries({ queryKey: ['admin', 'rooms'] });
    },
    onError: (err) => {
      setActionError(err instanceof ApiError ? err.message : 'Không thể chuyển câu hỏi tiếp theo.');
    },
  });

  const finishMutation = useMutation({
    mutationFn: () => finishAdminRoom(id),
    onSuccess: (updated) => {
      setActionError(null);
      queryClient.setQueryData(['admin', 'rooms', id], updated);
      void queryClient.invalidateQueries({ queryKey: ['admin', 'rooms'] });
    },
    onError: (err) => {
      setActionError(err instanceof ApiError ? err.message : 'Không thể kết thúc phòng chơi.');
    },
  });

  const handleCopyCode = async () => {
    if (!room) return;
    try {
      await navigator.clipboard.writeText(room.join_code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard API unavailable
    }
  };

  if (roomQuery.isPending) {
    return (
      <div className="flex min-h-[280px] items-center justify-center text-ink-muted">
        <Loader2 className="mr-2 h-5 w-5 animate-spin text-primary" strokeWidth={1.6} />
        <span className="text-sm">Đang tải phòng điều khiển...</span>
      </div>
    );
  }

  if (roomQuery.isError || !room) {
    return (
      <div className="space-y-4">
        <Button asChild variant="ghost" size="sm">
          <Link to="/admin/rooms">
            <ArrowLeft className="h-4 w-4" strokeWidth={1.6} />
            <span>Quay lại danh sách phòng</span>
          </Link>
        </Button>
        <LabCallout variant="warning" title="Không thể tải phòng chơi" role="alert">
          {roomQuery.error instanceof ApiError
            ? roomQuery.error.message
            : 'Phòng chơi không tồn tại hoặc bạn không có quyền quản lý phòng này.'}
        </LabCallout>
        <Button variant="outline" size="sm" onClick={() => void roomQuery.refetch()}>
          <RefreshCw className="h-4 w-4" strokeWidth={1.6} />
          <span>Thử lại</span>
        </Button>
      </div>
    );
  }

  const statusMeta = STATUS_META[room.status];
  const isLastQuestion =
    room.status === 'playing' && room.current_question_index + 1 >= room.total_questions;
  const anyMutating =
    startMutation.isPending || nextMutation.isPending || finishMutation.isPending;

  const progressPct =
    remainingSeconds !== null && room.question_time_seconds > 0
      ? Math.max(0, Math.min(100, (remainingSeconds / room.question_time_seconds) * 100))
      : 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-1.5">
          <Link
            to="/admin/rooms"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-muted hover:text-ink"
          >
            <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.6} />
            <span>Tất cả phòng chơi</span>
          </Link>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-bold tracking-tight text-ink sm:text-2xl">{room.title}</h1>
            <Badge variant={statusMeta.variant}>{statusMeta.label}</Badge>
            <Badge variant={room.mode === 'speed_race' ? 'pink' : 'lavender'}>
              {room.mode === 'speed_race' ? (
                <Zap className="h-3 w-3" strokeWidth={1.6} />
              ) : (
                <Brain className="h-3 w-3" strokeWidth={1.6} />
              )}
              <span>{MODE_LABELS[room.mode]}</span>
            </Badge>
          </div>
          <p className="font-mono text-xs text-ink-muted tabular-nums">
            {room.total_questions} câu hỏi · {room.question_time_seconds}s/câu ·{' '}
            {room.players.length} học sinh đã vào phòng
          </p>
        </div>

        {/* Host Action Controls */}
        <div className="flex flex-wrap items-center gap-2">
          {room.status === 'waiting' ? (
            <>
              <Button onClick={() => startMutation.mutate()} disabled={anyMutating}>
                {startMutation.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.6} />
                ) : (
                  <Play className="h-4 w-4" strokeWidth={1.6} />
                )}
                <span>Bắt đầu trò chơi</span>
              </Button>
              <Button
                variant="outline"
                onClick={() => {
                  if (window.confirm('Kết thúc sớm phòng chơi này?')) {
                    finishMutation.mutate();
                  }
                }}
                disabled={anyMutating}
              >
                <Square className="h-4 w-4" strokeWidth={1.6} />
                <span>Kết thúc sớm</span>
              </Button>
            </>
          ) : room.status === 'playing' ? (
            <>
              <Button onClick={() => nextMutation.mutate()} disabled={anyMutating}>
                {nextMutation.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.6} />
                ) : isLastQuestion ? (
                  <Flag className="h-4 w-4" strokeWidth={1.6} />
                ) : (
                  <SkipForward className="h-4 w-4" strokeWidth={1.6} />
                )}
                <span>
                  {isLastQuestion ? 'Kết thúc & chốt bảng xếp hạng' : 'Câu tiếp theo'}
                </span>
              </Button>
              <Button
                variant="outline"
                onClick={() => {
                  if (window.confirm('Kết thúc sớm và chốt bảng xếp hạng hiện tại?')) {
                    finishMutation.mutate();
                  }
                }}
                disabled={anyMutating}
              >
                <Square className="h-4 w-4" strokeWidth={1.6} />
                <span>Kết thúc sớm</span>
              </Button>
            </>
          ) : (
            <Button asChild variant="outline">
              <Link to="/admin/rooms">Tạo phòng mới</Link>
            </Button>
          )}
        </div>
      </div>

      {actionError ? (
        <LabCallout variant="warning" title="Thao tác chưa thành công" role="alert">
          {actionError}
        </LabCallout>
      ) : null}

      {/* Prominent Copyable Join Code Banner */}
      <Card flat className="border-border-strong bg-surface-lavender/60">
        <CardContent className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-ink-muted">
              Mã tham gia phòng học sinh
            </p>
            <p className="mt-1 font-mono text-3xl font-bold tracking-[0.22em] text-ink tabular-nums sm:text-4xl">
              {room.join_code}
            </p>
            <p className="mt-1 text-xs text-ink-muted">
              Học sinh đăng nhập mục <strong className="text-ink">Phòng chơi</strong> và nhập mã này
              để tham gia trực tiếp.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" onClick={() => void handleCopyCode()}>
              {copied ? (
                <>
                  <Check className="h-4 w-4 text-success" strokeWidth={1.8} />
                  <span>Đã sao chép</span>
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4" strokeWidth={1.6} />
                  <span>Sao chép mã</span>
                </>
              )}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Main Split: Live Question / Lobby State (left) + Roster / Leaderboard (right) */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-5 lg:col-span-7">
          {room.status === 'waiting' ? (
            <Card flat>
              <CardHeader>
                <CardTitle className="text-base">Đang ở phòng chờ</CardTitle>
                <CardDescription>
                  Chia sẻ mã <span className="font-mono font-semibold text-ink">{room.join_code}</span>{' '}
                  cho học sinh. Danh sách thí sinh tự động cập nhật mỗi 2,5 giây. Khi lớp đã sẵn
                  sàng, bấm <strong className="text-ink">Bắt đầu trò chơi</strong>.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="rounded-[var(--radius-control)] border border-border bg-bg p-4 text-sm text-ink-muted">
                  <div className="flex flex-wrap items-center gap-5 font-mono text-xs tabular-nums">
                    <span>Số câu MCQ: {room.total_questions}</span>
                    <span>Thời gian/câu: {room.question_time_seconds}s</span>
                    <span>
                      Cách tính điểm:{' '}
                      {room.mode === 'speed_race' ? '100–200đ theo tốc độ' : 'Cố định 100đ/câu đúng'}
                    </span>
                  </div>
                </div>
              </CardContent>
            </Card>
          ) : room.status === 'playing' && room.current_question ? (
            <Card flat>
              <CardHeader className="space-y-3 border-b border-border pb-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Badge variant="lavender" className="font-mono tabular-nums">
                      Câu {String(room.current_question.index + 1).padStart(2, '0')} /{' '}
                      {room.total_questions}
                    </Badge>
                    <Badge variant="outline" className="font-mono tabular-nums">
                      <CheckCircle2 className="h-3.5 w-3.5 text-primary" strokeWidth={1.6} />
                      <span>
                        Đã trả lời: {room.answered_count}/{room.players.length}
                      </span>
                    </Badge>
                  </div>

                  <div
                    className={cn(
                      'inline-flex items-center gap-1.5 rounded-[var(--radius-control)] border px-3 py-1 font-mono text-sm font-semibold tabular-nums',
                      remainingSeconds !== null && remainingSeconds <= 5
                        ? 'border-danger/40 bg-danger-bg text-danger'
                        : 'border-border bg-bg text-ink',
                    )}
                    aria-label="Thời gian còn lại của câu hỏi"
                  >
                    <Clock className="h-4 w-4" strokeWidth={1.6} />
                    <span>{remainingSeconds !== null ? `${remainingSeconds}s` : '--'}</span>
                  </div>
                </div>

                {/* Progress bar */}
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-lavender">
                  <div
                    className={cn(
                      'h-full rounded-full transition-all duration-200',
                      remainingSeconds !== null && remainingSeconds <= 5 ? 'bg-danger' : 'bg-primary',
                    )}
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
              </CardHeader>

              <CardContent className="space-y-5 pt-5">
                <div className="text-base leading-[1.75] text-ink">
                  {renderInlineChemistry(room.current_question.prompt_md)}
                </div>

                {room.current_question.image_url ? (
                  <div className="overflow-hidden rounded-[var(--radius-control)] border border-border bg-bg p-2">
                    <img
                      src={room.current_question.image_url}
                      alt="Hình minh họa câu hỏi"
                      className="mx-auto max-h-64 rounded object-contain"
                    />
                  </div>
                ) : null}

                <div className="grid gap-2.5 sm:grid-cols-2">
                  {room.current_question.options.map((opt) => {
                    const isRevealedCorrect =
                      Boolean(room.current_question?.correct_option) &&
                      room.current_question?.correct_option?.toUpperCase() === opt.id.toUpperCase();
                    return (
                      <div
                        key={opt.id}
                        className={cn(
                          'flex items-start gap-3 rounded-[var(--radius-control)] border px-3.5 py-3 text-sm',
                          isRevealedCorrect
                            ? 'border-success bg-success-bg text-ink'
                            : 'border-border bg-bg/60 text-ink',
                        )}
                      >
                        <span
                          className={cn(
                            'mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border font-mono text-xs font-semibold',
                            isRevealedCorrect
                              ? 'border-success bg-success text-white'
                              : 'border-border-strong bg-surface text-ink-muted',
                          )}
                        >
                          {opt.id}
                        </span>
                        <span className="leading-relaxed">
                          {renderInlineChemistry(opt.text_md)}
                        </span>
                      </div>
                    );
                  })}
                </div>

                {room.current_question.correct_option ? (
                  <p className="text-xs font-medium text-success">
                    Hết giờ câu này — Đáp án đúng là phương án{' '}
                    <span className="font-mono font-bold">{room.current_question.correct_option}</span>
                    . Bấm &ldquo;{isLastQuestion ? 'Kết thúc & chốt bảng xếp hạng' : 'Câu tiếp theo'}
                    &rdquo; để tiếp tục.
                  </p>
                ) : (
                  <p className="text-xs text-ink-muted">
                    Đáp án đúng được ẩn trên màn hình điều khiển trong khi học sinh đang làm bài để
                    an toàn khi trình chiếu trên lớp.
                  </p>
                )}
              </CardContent>
            </Card>
          ) : (
            <Card flat>
              <CardHeader>
                <div className="flex items-center gap-2 text-primary">
                  <Trophy className="h-5 w-5" strokeWidth={1.6} />
                  <CardTitle className="text-base">Trò chơi đã hoàn tất</CardTitle>
                </div>
                <CardDescription>
                  Bảng xếp hạng cuối cùng đã được chốt và lưu lại. Học sinh tham gia có thể xem lại
                  thứ hạng của mình bất cứ lúc nào.
                </CardDescription>
              </CardHeader>
              <CardContent>
                {room.players.length > 0 ? (
                  <div className="grid gap-3 sm:grid-cols-3">
                    {room.players.slice(0, 3).map((player) => (
                      <div
                        key={player.student_id}
                        className={cn(
                          'rounded-[var(--radius-control)] border p-4',
                          player.rank === 1
                            ? 'border-primary/40 bg-surface-lavender/70'
                            : 'border-border bg-bg',
                        )}
                      >
                        <p className="font-mono text-xs font-semibold text-primary">
                          Hạng #{player.rank}
                        </p>
                        <p className="mt-1 truncate text-sm font-semibold text-ink">
                          {player.display_name}
                        </p>
                        <p className="mt-2 font-mono text-lg font-bold text-ink tabular-nums">
                          {player.score} đ
                        </p>
                        <p className="font-mono text-xs text-ink-muted tabular-nums">
                          Đúng {player.correct_count}/{room.total_questions} câu
                        </p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-ink-muted">
                    Không có học sinh nào tham gia phòng chơi này.
                  </p>
                )}
              </CardContent>
            </Card>
          )}
        </div>

        {/* Live Leaderboard / Roster */}
        <div className="lg:col-span-5">
          <Card flat>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between gap-2">
                <CardTitle className="flex items-center gap-2 text-base">
                  <Trophy className="h-4 w-4 text-primary" strokeWidth={1.6} />
                  <span>
                    {room.status === 'waiting' ? 'Danh sách thí sinh trong phòng' : 'Bảng xếp hạng'}
                  </span>
                </CardTitle>
                <Badge variant="outline" className="font-mono tabular-nums">
                  <Users className="h-3 w-3" strokeWidth={1.6} />
                  <span>{room.players.length}</span>
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="p-0">
              {room.players.length === 0 ? (
                <div className="p-5">
                  <EmptyState
                    icon={Users}
                    title="Chưa có học sinh tham gia"
                    description="Khi học sinh nhập mã phòng, tên của các em sẽ xuất hiện ngay tại đây."
                  />
                </div>
              ) : (
                <ul className="divide-y divide-border">
                  {room.players.map((player) => (
                    <li
                      key={player.student_id}
                      className="flex items-center justify-between gap-3 px-5 py-3 text-sm"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <span
                          className={cn(
                            'flex h-7 w-7 shrink-0 items-center justify-center rounded-full font-mono text-xs font-semibold tabular-nums',
                            player.rank === 1 && room.status !== 'waiting'
                              ? 'bg-primary text-primary-foreground'
                              : 'border border-border bg-bg text-ink-muted',
                          )}
                        >
                          {player.rank}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate font-medium text-ink">{player.display_name}</p>
                          <p className="font-mono text-[11px] text-ink-muted tabular-nums">
                            {room.status === 'waiting'
                              ? `Vào lúc ${new Date(player.joined_at).toLocaleTimeString('vi-VN')}`
                              : `Đúng ${player.correct_count} câu`}
                          </p>
                        </div>
                      </div>
                      <span className="shrink-0 font-mono text-sm font-semibold text-ink tabular-nums">
                        {player.score} đ
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
