import { type FormEvent, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowRight,
  Brain,
  Clock,
  Gamepad2,
  Hash,
  Loader2,
  RefreshCw,
  Sparkles,
  Trophy,
  Users,
  Zap,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import {
  fetchStudentRooms,
  joinStudentRoom,
  type GameRoomMode,
  type GameRoomStatus,
} from '@/api/gameRooms.api';
import { ApiError } from '@/api/httpClient';
import { LabCallout } from '@/components/chemistry/LabCallout';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

const STATUS_META: Record<
  GameRoomStatus,
  { label: string; variant: 'warning' | 'success' | 'outline' }
> = {
  waiting: { label: 'Đang chờ bắt đầu', variant: 'warning' },
  playing: { label: 'Đang diễn ra', variant: 'success' },
  finished: { label: 'Đã kết thúc', variant: 'outline' },
};

const MODE_LABELS: Record<GameRoomMode, string> = {
  speed_race: 'Nhanh tay',
  knowledge_duel: 'Đấu kiến thức',
};

export function StudentGameRoomsPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [joinCode, setJoinCode] = useState('');
  const [joinError, setJoinError] = useState<string | null>(null);

  const roomsQuery = useQuery({
    queryKey: ['student', 'rooms'],
    queryFn: fetchStudentRooms,
  });

  const joinMutation = useMutation({
    mutationFn: joinStudentRoom,
    onSuccess: (result) => {
      setJoinError(null);
      setJoinCode('');
      void queryClient.invalidateQueries({ queryKey: ['student', 'rooms'] });
      navigate(`/app/rooms/${result.room_id}`);
    },
    onError: (err) => {
      setJoinError(
        err instanceof ApiError
          ? err.message
          : 'Không thể tham gia phòng chơi. Vui lòng kiểm tra lại mã phòng.',
      );
    },
  });

  const handleJoinSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setJoinError(null);
    const cleaned = joinCode.trim().toUpperCase();
    if (cleaned.length < 4) {
      setJoinError('Vui lòng nhập đầy đủ mã phòng 6 ký tự từ giáo viên.');
      return;
    }
    joinMutation.mutate(cleaned);
  };

  const rooms = roomsQuery.data ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-ink sm:text-[1.75rem]">
            Phòng trò chơi Hóa học
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            Nhập mã phòng do giáo viên chia sẻ để thi đấu trắc nghiệm trực tiếp cùng cả lớp.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={() => void roomsQuery.refetch()}>
          <RefreshCw className="h-4 w-4" strokeWidth={1.6} />
          <span>Làm mới</span>
        </Button>
      </div>

      {/* Prominent Join by Code Card */}
      <Card glass bento className="chemora-noise border-powder-pink/75">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-lg">
            <Hash className="h-5 w-5 text-primary" strokeWidth={1.6} />
            <span>Vào phòng bằng mã</span>
          </CardTitle>
          <CardDescription>
            Nhập mã 6 ký tự không phân biệt chữ hoa / chữ thường (ví dụ: AB3K9Q).
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {joinError ? (
            <LabCallout variant="warning" title="Không thể vào phòng" role="alert">
              {joinError}
            </LabCallout>
          ) : null}

          <form onSubmit={handleJoinSubmit} className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <div className="flex-1 space-y-1.5">
              <Label htmlFor="student-join-code">Mã phòng chơi</Label>
              <Input
                id="student-join-code"
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                placeholder="Nhập mã phòng (VD: AB3K9Q)"
                maxLength={12}
                autoComplete="off"
                spellCheck={false}
                className="h-12 bg-surface font-mono text-lg font-semibold tracking-[0.2em] uppercase"
                required
              />
            </div>
            <Button
              type="submit"
              size="lg"
              className="h-12 sm:min-w-[180px]"
              disabled={joinMutation.isPending}
            >
              {joinMutation.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.6} />
              ) : (
                <ArrowRight className="h-4 w-4" strokeWidth={1.6} />
              )}
              <span>Tham gia ngay</span>
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Solo Chemistry Games Entry Banner */}
      <Card glass bento className="chemora-noise border-border-strong/75 bg-surface-pink/60">
        <CardContent className="flex flex-col items-start justify-between gap-4 p-5 sm:flex-row sm:items-center sm:p-6">
          <div className="space-y-1.5">
            <Badge variant="pink">
              <Sparkles className="h-3.5 w-3.5" strokeWidth={1.6} />
              <span>Chơi tự luyện — Không cần mã phòng</span>
            </Badge>
            <h2 className="font-display text-lg font-bold tracking-tight text-ink">
              Trò chơi hóa học tự luyện — 5 chế độ chơi một mình không cần mã phòng
            </h2>
            <p className="text-sm text-ink-muted">
              Cân bằng phương trình, ghép tên chất – công thức, truy tìm nguyên tố bí ẩn, thử thách
              60 giây và ô chữ Hóa học chuẩn GDPT 2018.
            </p>
          </div>
          <Button asChild size="lg" className="w-full shrink-0 sm:w-auto">
            <Link to="/app/rooms/solo">
              <Gamepad2 className="h-4 w-4" strokeWidth={1.6} />
              <span>Chơi tự luyện ngay</span>
              <ArrowRight className="h-4 w-4" strokeWidth={1.6} />
            </Link>
          </Button>
        </CardContent>
      </Card>

      {/* Joined Rooms List */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-ink">Phòng chơi bạn đã tham gia</h2>
          <span className="font-mono text-xs text-ink-muted tabular-nums">
            {rooms.length} phòng
          </span>
        </div>

        {roomsQuery.isPending ? (
          <div className="grid gap-4 md:grid-cols-2" role="status" aria-busy="true">
            <div className="h-40 animate-pulse rounded-[var(--radius-card)] bg-surface-lavender/50" />
            <div className="h-40 animate-pulse rounded-[var(--radius-card)] bg-surface-lavender/50" />
          </div>
        ) : roomsQuery.isError ? (
          <LabCallout variant="warning" title="Không tải được lịch sử phòng chơi" role="alert">
            {roomsQuery.error instanceof ApiError
              ? roomsQuery.error.message
              : 'Đã xảy ra lỗi khi tải danh sách phòng.'}
          </LabCallout>
        ) : rooms.length === 0 ? (
          <EmptyState
            icon={Gamepad2}
            title="Bạn chưa tham gia phòng trò chơi nào"
            description="Hãy nhập mã phòng từ giáo viên vào ô phía trên để bắt đầu trận đấu Hóa học đầu tiên."
          />
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {rooms.map((room) => {
              const statusMeta = STATUS_META[room.status];
              return (
                <Card key={room.id}>
                  <CardHeader className="pb-3">
                    <div className="flex flex-wrap items-center gap-2">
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
                    <CardTitle className="pt-2 text-lg">{room.title}</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="flex flex-wrap items-center gap-4 font-mono text-xs text-ink-muted tabular-nums">
                      <span>{room.total_questions} câu hỏi</span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5" strokeWidth={1.6} />
                        {room.question_time_seconds}s/câu
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Users className="h-3.5 w-3.5" strokeWidth={1.6} />
                        {room.player_count} thí sinh
                      </span>
                    </div>

                    <div className="flex items-center justify-between rounded-[var(--radius-control)] border border-border bg-bg px-3.5 py-2.5 text-xs">
                      <span className="inline-flex items-center gap-1.5 text-ink-muted">
                        <Trophy className="h-3.5 w-3.5 text-primary" strokeWidth={1.6} />
                        <span>Điểm của bạn:</span>
                        <strong className="font-mono text-ink tabular-nums">
                          {room.my_score} đ
                        </strong>
                      </span>
                      <span className="font-mono text-ink-muted tabular-nums">
                        Đúng {room.my_correct_count}/{room.total_questions}
                      </span>
                    </div>

                    <Button
                      asChild
                      variant={room.status === 'finished' ? 'outline' : 'default'}
                      className="w-full sm:w-auto"
                    >
                      <Link to={`/app/rooms/${room.id}`}>
                        <span>
                          {room.status === 'finished' ? 'Xem bảng xếp hạng' : 'Vào phòng ngay'}
                        </span>
                        <ArrowRight className="h-4 w-4" strokeWidth={1.6} />
                      </Link>
                    </Button>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

export default StudentGameRoomsPage;
