import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  Brain,
  CheckCircle2,
  Clock,
  Loader2,
  RefreshCw,
  Trophy,
  Users,
  XCircle,
  Zap,
} from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import {
  fetchStudentRoomState,
  submitStudentRoomAnswer,
  type GameRoomMode,
  type StudentGameRoomState,
} from '@/api/gameRooms.api';
import { ApiError } from '@/api/httpClient';
import { renderInlineChemistry } from '@/components/chemistry/ChemMarkdown';
import { LabCallout } from '@/components/chemistry/LabCallout';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { cn } from '@/lib/utils';

const MODE_LABELS: Record<GameRoomMode, string> = {
  speed_race: 'Nhanh tay',
  knowledge_duel: 'Đấu kiến thức',
};

export function StudentGameRoomLivePage() {
  const { id = '' } = useParams<{ id: string }>();
  const queryClient = useQueryClient();

  const [submitError, setSubmitError] = useState<string | null>(null);
  const [remainingSeconds, setRemainingSeconds] = useState<number | null>(null);

  const roomQuery = useQuery({
    queryKey: ['student', 'rooms', id],
    queryFn: () => fetchStudentRoomState(id),
    enabled: Boolean(id),
    retry: false,
    refetchInterval: (query) => {
      if (query.state.error) return false;
      const data = query.state.data;
      return data && data.status !== 'finished' ? 2500 : false;
    },
  });

  const room = roomQuery.data;

  // Clear stale submit error whenever round changes
  useEffect(() => {
    setSubmitError(null);
  }, [room?.current_question_index, room?.status]);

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

  const answerMutation = useMutation({
    mutationFn: (optionId: string) =>
      submitStudentRoomAnswer(id, {
        question_index: room?.current_question_index ?? 0,
        option_id: optionId,
      }),
    onSuccess: (res) => {
      setSubmitError(null);
      queryClient.setQueryData<StudentGameRoomState | undefined>(['student', 'rooms', id], (prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          my_score: res.my_score,
          my_correct_count: res.my_correct_count,
          round_correct_option: res.correct_option,
          my_answer: {
            question_index: res.question_index,
            selected_option: res.selected_option,
            is_correct: res.is_correct,
            points_earned: res.points_earned,
            correct_option: res.correct_option,
            answered_at: new Date().toISOString(),
          },
        };
      });
      void queryClient.invalidateQueries({ queryKey: ['student', 'rooms', id] });
    },
    onError: (err) => {
      setSubmitError(
        err instanceof ApiError ? err.message : 'Không thể gửi đáp án. Vui lòng thử lại.',
      );
      void queryClient.invalidateQueries({ queryKey: ['student', 'rooms', id] });
    },
  });

  if (roomQuery.isPending) {
    return (
      <div className="flex min-h-[280px] items-center justify-center text-ink-muted">
        <Loader2 className="mr-2 h-5 w-5 animate-spin text-primary" strokeWidth={1.6} />
        <span className="text-sm">Đang kết nối phòng trò chơi...</span>
      </div>
    );
  }

  if (roomQuery.isError || !room) {
    return (
      <div className="mx-auto max-w-2xl space-y-4">
        <Button asChild variant="ghost" size="sm">
          <Link to="/app/rooms">
            <ArrowLeft className="h-4 w-4" strokeWidth={1.6} />
            <span>Quay lại danh sách phòng</span>
          </Link>
        </Button>
        <LabCallout variant="warning" title="Không thể vào phòng chơi" role="alert">
          {roomQuery.error instanceof ApiError
            ? roomQuery.error.message
            : 'Phòng không tồn tại hoặc bạn chưa tham gia phòng này bằng mã.'}
        </LabCallout>
        <Button variant="outline" size="sm" onClick={() => void roomQuery.refetch()}>
          <RefreshCw className="h-4 w-4" strokeWidth={1.6} />
          <span>Thử lại</span>
        </Button>
      </div>
    );
  }

  const timeUp = remainingSeconds !== null && remainingSeconds <= 0;
  const hasAnswered = Boolean(room.my_answer);
  const optionsDisabled = hasAnswered || timeUp || answerMutation.isPending;
  const revealedCorrect = room.my_answer?.correct_option ?? room.round_correct_option;

  const progressPct =
    remainingSeconds !== null && room.question_time_seconds > 0
      ? Math.max(0, Math.min(100, (remainingSeconds / room.question_time_seconds) * 100))
      : 0;

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      {/* Top bar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <Link
            to="/app/rooms"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-muted hover:text-ink"
          >
            <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.6} />
            <span>Phòng trò chơi</span>
          </Link>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-bold tracking-[-0.02em] text-ink sm:text-2xl">
              {room.title}
            </h1>
            <Badge variant={room.mode === 'speed_race' ? 'pink' : 'lavender'}>
              {room.mode === 'speed_race' ? (
                <Zap className="h-3 w-3" strokeWidth={1.6} />
              ) : (
                <Brain className="h-3 w-3" strokeWidth={1.6} />
              )}
              <span>{MODE_LABELS[room.mode]}</span>
            </Badge>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 font-mono text-xs tabular-nums">
          <div className="rounded-[var(--radius-control)] border border-border bg-surface px-3 py-2 text-ink">
            <span className="text-ink-muted">Điểm: </span>
            <strong className="font-semibold text-primary">{room.my_score}</strong>
          </div>
          <div className="rounded-[var(--radius-control)] border border-border bg-surface px-3 py-2 text-ink">
            <span className="text-ink-muted">Hạng: </span>
            <strong className="font-semibold">#{room.my_rank}</strong>
          </div>
        </div>
      </div>

      {/* WAITING LOBBY */}
      {room.status === 'waiting' ? (
        <div className="grid gap-6 lg:grid-cols-12">
          <Card className="lg:col-span-7">
            <CardContent className="flex flex-col items-center justify-center space-y-4 py-12 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-[14px] border border-border bg-surface-lavender text-primary">
                <Loader2 className="h-6 w-6 animate-spin" strokeWidth={1.6} />
              </div>
              <div className="space-y-1.5">
                <h2 className="text-lg font-semibold text-ink">Đang chờ giáo viên bắt đầu…</h2>
                <p className="max-w-md text-sm text-ink-muted">
                  Bạn đã có mặt trong phòng. Màn hình sẽ tự động chuyển sang câu hỏi đầu tiên ngay
                  khi giáo viên bấm bắt đầu.
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-3 pt-2 font-mono text-xs text-ink-muted tabular-nums">
                <Badge variant="outline">{room.total_questions} câu hỏi</Badge>
                <Badge variant="outline">{room.question_time_seconds} giây / câu</Badge>
                <Badge variant="lavender">
                  {room.mode === 'speed_race'
                    ? 'Trả lời càng nhanh điểm càng cao'
                    : 'Mỗi câu đúng 100 điểm'}
                </Badge>
              </div>
            </CardContent>
          </Card>

          <Card className="lg:col-span-5">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-base">Bạn chơi trong phòng</CardTitle>
                <Badge variant="outline" className="font-mono tabular-nums">
                  <Users className="h-3 w-3" strokeWidth={1.6} />
                  <span>{room.leaderboard.length}</span>
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="p-0">
              <ul className="divide-y divide-border">
                {room.leaderboard.map((entry, idx) => (
                  <li
                    key={`${entry.display_name}-${idx}`}
                    className={cn(
                      'flex items-center justify-between px-5 py-2.5 text-sm',
                      entry.is_me && 'bg-surface-lavender/45',
                    )}
                  >
                    <span className="truncate font-medium text-ink">{entry.display_name}</span>
                    {entry.is_me ? <Badge variant="lavender">Bạn</Badge> : null}
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        </div>
      ) : null}

      {/* PLAYING ACTIVE QUESTION */}
      {room.status === 'playing' && room.current_question ? (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-8">
            {submitError ? (
              <LabCallout variant="warning" title="Thông báo" role="alert">
                {submitError}
              </LabCallout>
            ) : null}

            <Card>
              <CardHeader className="space-y-3 border-b border-border pb-4">
                <div className="flex items-center justify-between gap-3">
                  <Badge variant="lavender" className="font-mono tabular-nums">
                    Câu {String(room.current_question.index + 1).padStart(2, '0')} /{' '}
                    {room.total_questions}
                  </Badge>
                  <div
                    className={cn(
                      'inline-flex items-center gap-1.5 rounded-[var(--radius-control)] border px-3 py-1.5 font-mono text-sm font-semibold tabular-nums',
                      remainingSeconds !== null && remainingSeconds <= 5
                        ? 'border-danger/40 bg-danger-bg text-danger'
                        : 'border-border bg-bg text-ink',
                    )}
                    aria-label="Thời gian còn lại"
                  >
                    <Clock className="h-4 w-4" strokeWidth={1.6} />
                    <span>{remainingSeconds !== null ? `${remainingSeconds}s` : '--'}</span>
                  </div>
                </div>

                <div className="h-2 w-full overflow-hidden rounded-full bg-surface-lavender">
                  <div
                    className={cn(
                      'h-full rounded-full transition-all duration-200',
                      remainingSeconds !== null && remainingSeconds <= 5 ? 'bg-danger' : 'bg-primary',
                    )}
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
              </CardHeader>

              <CardContent className="space-y-6 pt-6">
                <div className="text-base leading-[1.75] text-ink sm:text-[1.0625rem]">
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

                {/* Clickable Options */}
                <div className="grid gap-3 sm:grid-cols-2" role="group" aria-label="Chọn đáp án">
                  {room.current_question.options.map((opt) => {
                    const isSelected =
                      room.my_answer?.selected_option.toUpperCase() === opt.id.toUpperCase();
                    const isCorrectOpt =
                      Boolean(revealedCorrect) &&
                      revealedCorrect?.toUpperCase() === opt.id.toUpperCase();
                    const isWrongSelected = isSelected && room.my_answer && !room.my_answer.is_correct;

                    return (
                      <button
                        key={opt.id}
                        type="button"
                        disabled={optionsDisabled}
                        onClick={() => answerMutation.mutate(opt.id)}
                        className={cn(
                          'flex min-h-[60px] w-full items-start gap-3 rounded-[var(--radius-control)] border px-4 py-3.5 text-left transition-colors duration-150',
                          isCorrectOpt
                            ? 'border-success bg-success-bg text-ink'
                            : isWrongSelected
                              ? 'border-danger bg-danger-bg text-ink'
                              : isSelected
                                ? 'border-primary bg-surface-lavender text-ink'
                                : 'border-border-strong bg-surface text-ink hover:border-primary hover:bg-surface-lavender/50',
                          optionsDisabled ? 'cursor-default' : 'cursor-pointer',
                        )}
                      >
                        <span
                          className={cn(
                            'mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border font-mono text-xs font-semibold',
                            isCorrectOpt
                              ? 'border-success bg-success text-white'
                              : isWrongSelected
                                ? 'border-danger bg-danger text-white'
                                : isSelected
                                  ? 'border-primary bg-primary text-primary-foreground'
                                  : 'border-border-strong bg-bg text-ink',
                          )}
                        >
                          {opt.id}
                        </span>
                        <span className="text-sm leading-relaxed sm:text-base">
                          {renderInlineChemistry(opt.text_md)}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Immediate Server Feedback */}
                {room.my_answer ? (
                  <div
                    role="status"
                    aria-live="polite"
                    className={cn(
                      'flex flex-col gap-2 rounded-[var(--radius-control)] border p-4 sm:flex-row sm:items-center sm:justify-between',
                      room.my_answer.is_correct
                        ? 'border-success/40 bg-success-bg text-success'
                        : 'border-danger/40 bg-danger-bg text-danger',
                    )}
                  >
                    <div className="flex items-start gap-2.5">
                      {room.my_answer.is_correct ? (
                        <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" strokeWidth={1.8} />
                      ) : (
                        <XCircle className="mt-0.5 h-5 w-5 shrink-0" strokeWidth={1.8} />
                      )}
                      <div className="text-sm">
                        <p className="font-semibold">
                          {room.my_answer.is_correct
                            ? `Chính xác! Bạn nhận được +${room.my_answer.points_earned} điểm.`
                            : room.my_answer.correct_option
                              ? `Chưa chính xác. Đáp án đúng là ${room.my_answer.correct_option}.`
                              : 'Chưa chính xác. Đáp án đúng sẽ hiển thị khi hết giờ.'}
                        </p>
                        <p className="mt-0.5 text-xs opacity-90">
                          Đang chờ giáo viên chuyển sang câu tiếp theo…
                        </p>
                      </div>
                    </div>
                    <span className="shrink-0 font-mono text-sm font-bold tabular-nums">
                      +{room.my_answer.points_earned} đ
                    </span>
                  </div>
                ) : timeUp ? (
                  <div
                    role="status"
                    aria-live="polite"
                    className="rounded-[var(--radius-control)] border border-border bg-bg p-4 text-sm text-ink-muted"
                  >
                    Đã hết thời gian trả lời câu này.
                    {revealedCorrect ? (
                      <>
                        {' '}
                        Đáp án đúng là{' '}
                        <strong className="font-mono font-semibold text-ink">
                          {revealedCorrect}
                        </strong>
                        .
                      </>
                    ) : null}{' '}
                    Đang chờ giáo viên chuyển câu tiếp theo…
                  </div>
                ) : null}
              </CardContent>
            </Card>
          </div>

          {/* Live Leaderboard */}
          <div className="lg:col-span-4">
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-base">
                  <Trophy className="h-4 w-4 text-primary" strokeWidth={1.6} />
                  <span>Bảng xếp hạng trực tiếp</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="p-0">
                <ul className="divide-y divide-border">
                  {room.leaderboard.slice(0, 10).map((entry, idx) => (
                    <li
                      key={`${entry.rank}-${entry.display_name}-${idx}`}
                      className={cn(
                        'flex items-center justify-between gap-2 px-5 py-2.5 text-sm',
                        entry.is_me && 'bg-surface-lavender/55',
                      )}
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span
                          className={cn(
                            'flex h-6 w-6 shrink-0 items-center justify-center rounded-full font-mono text-xs font-semibold tabular-nums',
                            entry.rank === 1
                              ? 'bg-primary text-primary-foreground'
                              : 'border border-border bg-bg text-ink-muted',
                          )}
                        >
                          {entry.rank}
                        </span>
                        <span className="truncate font-medium text-ink">
                          {entry.display_name}
                          {entry.is_me ? ' (Bạn)' : ''}
                        </span>
                      </div>
                      <span className="shrink-0 font-mono text-xs font-semibold text-ink tabular-nums">
                        {entry.score} đ
                      </span>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          </div>
        </div>
      ) : null}

      {/* FINISHED PODIUM & LEADERBOARD */}
      {room.status === 'finished' ? (
        <div className="space-y-6">
          <Card className="border-border-strong bg-surface-lavender/45">
            <CardContent className="flex flex-col gap-4 p-6 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-primary">
                  <Trophy className="h-5 w-5" strokeWidth={1.6} />
                  <span className="text-xs font-semibold uppercase tracking-wider">
                    Kết quả chung cuộc
                  </span>
                </div>
                <h2 className="text-xl font-bold text-ink">
                  Bạn đạt hạng #{room.my_rank} với {room.my_score} điểm
                </h2>
                <p className="text-sm text-ink-muted">
                  Trả lời đúng{' '}
                  <strong className="font-mono text-ink tabular-nums">
                    {room.my_correct_count}/{room.total_questions}
                  </strong>{' '}
                  câu hỏi trong phòng chơi này.
                </p>
              </div>
              <Button asChild>
                <Link to="/app/rooms">Tham gia phòng khác</Link>
              </Button>
            </CardContent>
          </Card>

          {/* Top 3 Podium */}
          {room.leaderboard.length > 0 ? (
            <div className="grid gap-4 sm:grid-cols-3">
              {room.leaderboard.slice(0, 3).map((entry, idx) => (
                <Card
                  key={`${entry.rank}-${entry.display_name}-${idx}`}
                  className={cn(
                    entry.rank === 1 && 'border-primary/50 bg-surface-pastel/40',
                    entry.is_me && 'ring-2 ring-primary/20',
                  )}
                >
                  <CardHeader className="pb-2">
                    <div className="flex items-center justify-between">
                      <Badge variant={entry.rank === 1 ? 'default' : 'lavender'}>
                        Hạng #{entry.rank}
                      </Badge>
                      {entry.is_me ? <Badge variant="pink">Bạn</Badge> : null}
                    </div>
                    <CardTitle className="pt-2 truncate text-base">{entry.display_name}</CardTitle>
                    <CardDescription className="font-mono text-xs tabular-nums">
                      Đúng {entry.correct_count}/{room.total_questions} câu
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <p className="font-mono text-2xl font-bold text-ink tabular-nums">
                      {entry.score} <span className="text-sm font-normal text-ink-muted">điểm</span>
                    </p>
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : null}

          {/* Full Standings Table */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Bảng xếp hạng đầy đủ</CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <div className="overflow-x-auto" tabIndex={0}>
                <table className="w-full text-left text-sm">
                  <thead className="border-y border-border bg-surface-pastel/75 text-xs font-semibold text-ink">
                    <tr>
                      <th scope="col" className="px-5 py-3 font-semibold">
                        Hạng
                      </th>
                      <th scope="col" className="px-4 py-3 font-semibold">
                        Thí sinh
                      </th>
                      <th scope="col" className="px-4 py-3 font-semibold">
                        Số câu đúng
                      </th>
                      <th scope="col" className="px-5 py-3 text-right font-semibold">
                        Tổng điểm
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {room.leaderboard.map((entry, idx) => (
                      <tr
                        key={`${entry.rank}-${entry.display_name}-${idx}`}
                        className={cn(
                          'transition-colors hover:bg-bg',
                          entry.is_me && 'bg-surface-pastel/45 font-medium',
                        )}
                      >
                        <td className="px-5 py-3 font-mono text-xs font-semibold tabular-nums">
                          #{entry.rank}
                        </td>
                        <td className="px-4 py-3 text-ink">
                          {entry.display_name}
                          {entry.is_me ? (
                            <Badge variant="lavender" className="ml-2">
                              Bạn
                            </Badge>
                          ) : null}
                        </td>
                        <td className="px-4 py-3 font-mono text-xs text-ink-muted tabular-nums">
                          {entry.correct_count}/{room.total_questions}
                        </td>
                        <td className="px-5 py-3 text-right font-mono font-semibold text-ink tabular-nums">
                          {entry.score} đ
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </div>
      ) : null}
    </div>
  );
}

export default StudentGameRoomLivePage;
