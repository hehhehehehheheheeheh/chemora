import { type FormEvent, useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowRight,
  Brain,
  Check,
  Clock,
  Copy,
  FilePlus2,
  Gamepad2,
  Loader2,
  Plus,
  RefreshCw,
  Users,
  Zap,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import {
  createAdminRoom,
  fetchAdminRoomSources,
  fetchAdminRooms,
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
import { cn } from '@/lib/utils';

const STATUS_META: Record<
  GameRoomStatus,
  { label: string; variant: 'warning' | 'success' | 'outline' }
> = {
  waiting: { label: 'Đang chờ vào phòng', variant: 'warning' },
  playing: { label: 'Đang diễn ra', variant: 'success' },
  finished: { label: 'Đã kết thúc', variant: 'outline' },
};

const MODE_LABELS: Record<GameRoomMode, string> = {
  speed_race: 'Nhanh tay',
  knowledge_duel: 'Đấu kiến thức',
};

const TIME_PRESETS = [15, 20, 30, 45];

export default function AdminGameRoomsPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [title, setTitle] = useState('');
  const [mode, setMode] = useState<GameRoomMode>('speed_race');
  const [sourceExamId, setSourceExamId] = useState('');
  const [questionTimeSeconds, setQuestionTimeSeconds] = useState('20');
  const [formError, setFormError] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  const sourcesQuery = useQuery({
    queryKey: ['admin', 'rooms', 'sources'],
    queryFn: fetchAdminRoomSources,
  });

  const roomsQuery = useQuery({
    queryKey: ['admin', 'rooms'],
    queryFn: fetchAdminRooms,
  });

  useEffect(() => {
    const sources = sourcesQuery.data;
    if (!sources || sources.length === 0) return;
    if (!sourceExamId || !sources.some((s) => s.id === sourceExamId)) {
      setSourceExamId(sources[0]!.id);
    }
  }, [sourcesQuery.data, sourceExamId]);

  const createMutation = useMutation({
    mutationFn: createAdminRoom,
    onSuccess: (created) => {
      setFormError(null);
      setTitle('');
      void queryClient.invalidateQueries({ queryKey: ['admin', 'rooms'] });
      navigate(`/admin/rooms/${created.id}`);
    },
    onError: (err) => {
      setFormError(
        err instanceof ApiError ? err.message : 'Không thể tạo phòng trò chơi. Vui lòng thử lại.',
      );
    },
  });

  const handleCreate = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);

    const trimmedTitle = title.trim();
    if (trimmedTitle.length < 2) {
      setFormError('Vui lòng nhập tên phòng chơi (ít nhất 2 ký tự).');
      return;
    }
    if (!sourceExamId) {
      setFormError('Vui lòng chọn một đề luyện tập có câu hỏi trắc nghiệm làm nguồn.');
      return;
    }

    const parsedSeconds = Number(questionTimeSeconds);
    if (!Number.isInteger(parsedSeconds) || parsedSeconds < 10 || parsedSeconds > 90) {
      setFormError('Thời gian mỗi câu phải là số nguyên từ 10 đến 90 giây.');
      return;
    }

    createMutation.mutate({
      title: trimmedTitle,
      source_exam_id: sourceExamId,
      mode,
      question_time_seconds: parsedSeconds,
    });
  };

  const handleCopyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(code);
      window.setTimeout(() => {
        setCopiedCode((prev) => (prev === code ? null : prev));
      }, 2000);
    } catch {
      // Clipboard API may be unavailable in restricted contexts
    }
  };

  const sources = sourcesQuery.data ?? [];
  const rooms = roomsQuery.data ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-ink sm:text-[1.75rem]">
            Phòng trò chơi trắc nghiệm trực tuyến
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            Tạo phòng thi đấu Hóa học trực tiếp theo mã tham gia từ các đề luyện tập đã xuất bản của
            bạn.
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            void sourcesQuery.refetch();
            void roomsQuery.refetch();
          }}
        >
          <RefreshCw className="h-4 w-4" strokeWidth={1.6} />
          <span>Làm mới</span>
        </Button>
      </div>

      {/* Create Room Form */}
      <Card flat>
        <CardHeader className="pb-4">
          <CardTitle className="text-base">Tạo phòng chơi mới</CardTitle>
          <CardDescription className="text-xs">
            Hệ thống tự động trích xuất tối đa 30 câu hỏi trắc nghiệm (MCQ) theo thứ tự từ đề luyện
            tập nguồn và sinh mã phòng 6 ký tự.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          {formError ? (
            <LabCallout variant="warning" title="Chưa thể tạo phòng chơi" role="alert">
              {formError}
            </LabCallout>
          ) : null}

          {sourcesQuery.isPending ? (
            <div className="h-32 animate-pulse rounded-[var(--radius-control)] bg-surface-lavender/50" />
          ) : sourcesQuery.isError ? (
            <LabCallout variant="warning" title="Không tải được danh sách đề nguồn" role="alert">
              {sourcesQuery.error instanceof ApiError
                ? sourcesQuery.error.message
                : 'Đã xảy ra lỗi khi tải đề luyện tập.'}
            </LabCallout>
          ) : sources.length === 0 ? (
            <LabCallout variant="lavender" title="Chưa có đề luyện tập trắc nghiệm hợp lệ">
              <div className="space-y-3">
                <p>
                  Để bảo vệ đáp án các bài kiểm tra tính giờ, phòng chơi chỉ sử dụng các{' '}
                  <strong className="font-semibold text-ink">đề luyện tập (practice)</strong> đã
                  xuất bản của chính bạn và có ít nhất 1 câu trắc nghiệm (MCQ).
                </p>
                <Button asChild size="sm">
                  <Link to="/admin/exams/new">
                    <FilePlus2 className="h-4 w-4" strokeWidth={1.6} />
                    <span>Tạo đề luyện tập MCQ mới</span>
                  </Link>
                </Button>
              </div>
            </LabCallout>
          ) : (
            <form onSubmit={handleCreate} className="space-y-5">
              <div className="grid gap-4 md:grid-cols-12">
                <div className="space-y-1.5 md:col-span-6">
                  <Label htmlFor="room-title">Tên phòng chơi</Label>
                  <Input
                    id="room-title"
                    placeholder="Ví dụ: Đấu trường Hóa 10 — Cấu tạo nguyên tử"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    maxLength={180}
                    required
                  />
                </div>

                <div className="space-y-1.5 md:col-span-6">
                  <Label htmlFor="room-source">Đề luyện tập nguồn (MCQ đã xuất bản)</Label>
                  <select
                    id="room-source"
                    value={sourceExamId}
                    onChange={(e) => setSourceExamId(e.target.value)}
                    className="flex h-11 w-full rounded-[var(--radius-control)] border border-border-strong bg-surface px-3 text-sm text-ink focus-visible:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/20 sm:h-10"
                    required
                  >
                    {sources.map((src) => (
                      <option key={src.id} value={src.id}>
                        [Hóa {src.grade_id}] {src.title} ({src.mcq_count} câu MCQ)
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid gap-4 md:grid-cols-12">
                {/* Mode selector */}
                <div className="space-y-2 md:col-span-8">
                  <Label>Chế độ tính điểm</Label>
                  <div className="grid gap-3 sm:grid-cols-2" role="radiogroup" aria-label="Chế độ chơi">
                    <button
                      type="button"
                      role="radio"
                      aria-checked={mode === 'speed_race'}
                      onClick={() => setMode('speed_race')}
                      className={cn(
                        'flex items-start gap-3 rounded-[var(--radius-control)] border p-3.5 text-left transition-colors cursor-pointer',
                        mode === 'speed_race'
                          ? 'border-primary bg-surface-lavender'
                          : 'border-border bg-surface hover:border-border-strong',
                      )}
                    >
                      <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px] border border-border bg-surface text-primary">
                        <Zap className="h-4 w-4" strokeWidth={1.6} />
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-ink">Nhanh tay</p>
                        <p className="mt-0.5 text-xs leading-relaxed text-ink-muted">
                          Thưởng điểm theo tốc độ (100–200đ/câu đúng), sai 0đ.
                        </p>
                      </div>
                    </button>

                    <button
                      type="button"
                      role="radio"
                      aria-checked={mode === 'knowledge_duel'}
                      onClick={() => setMode('knowledge_duel')}
                      className={cn(
                        'flex items-start gap-3 rounded-[var(--radius-control)] border p-3.5 text-left transition-colors cursor-pointer',
                        mode === 'knowledge_duel'
                          ? 'border-primary bg-surface-lavender'
                          : 'border-border bg-surface hover:border-border-strong',
                      )}
                    >
                      <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px] border border-border bg-surface text-primary">
                        <Brain className="h-4 w-4" strokeWidth={1.6} />
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-ink">Đấu kiến thức</p>
                        <p className="mt-0.5 text-xs leading-relaxed text-ink-muted">
                          Điểm cố định 100đ cho mỗi câu đúng, ưu tiên độ chính xác.
                        </p>
                      </div>
                    </button>
                  </div>
                </div>

                {/* Time per question */}
                <div className="space-y-2 md:col-span-4">
                  <Label htmlFor="room-seconds">Thời gian mỗi câu (10–90 giây)</Label>
                  <div className="space-y-2">
                    <Input
                      id="room-seconds"
                      type="number"
                      min={10}
                      max={90}
                      value={questionTimeSeconds}
                      onChange={(e) => setQuestionTimeSeconds(e.target.value)}
                      className="font-mono tabular-nums"
                      required
                    />
                    <div className="flex flex-wrap gap-1.5">
                      {TIME_PRESETS.map((sec) => (
                        <button
                          key={sec}
                          type="button"
                          onClick={() => setQuestionTimeSeconds(String(sec))}
                          className={cn(
                            'rounded-[8px] border px-2.5 py-1 font-mono text-xs tabular-nums transition-colors cursor-pointer',
                            Number(questionTimeSeconds) === sec
                              ? 'border-primary bg-surface-lavender text-ink font-medium'
                              : 'border-border bg-surface text-ink-muted hover:border-border-strong hover:text-ink',
                          )}
                        >
                          {sec}s
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex justify-end border-t border-border pt-4">
                <Button type="submit" disabled={createMutation.isPending}>
                  {createMutation.isPending ? (
                    <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.6} />
                  ) : (
                    <Plus className="h-4 w-4" strokeWidth={1.6} />
                  )}
                  <span>Tạo phòng & lấy mã tham gia</span>
                </Button>
              </div>
            </form>
          )}
        </CardContent>
      </Card>

      {/* Host's Rooms List */}
      <Card flat>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <CardTitle className="text-base">Danh sách phòng chơi của bạn</CardTitle>
              <CardDescription className="text-xs">
                Các phòng mới tạo nhất hiển thị trên cùng. Bấm vào mã phòng để sao chép nhanh.
              </CardDescription>
            </div>
            <span className="font-mono text-xs text-ink-muted tabular-nums">
              {rooms.length} phòng
            </span>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {roomsQuery.isPending ? (
            <div className="p-6">
              <div className="h-32 animate-pulse rounded-[var(--radius-control)] bg-surface-lavender/50" />
            </div>
          ) : roomsQuery.isError ? (
            <div className="p-6">
              <LabCallout variant="warning" title="Không tải được danh sách phòng" role="alert">
                {roomsQuery.error instanceof ApiError
                  ? roomsQuery.error.message
                  : 'Đã xảy ra lỗi khi tải danh sách phòng chơi.'}
              </LabCallout>
            </div>
          ) : rooms.length === 0 ? (
            <div className="p-6">
              <EmptyState
                icon={Gamepad2}
                title="Bạn chưa tạo phòng trò chơi nào"
                description="Chọn một đề luyện tập MCQ ở khung phía trên để tạo phòng thi đấu đầu tiên cho lớp học."
              />
            </div>
          ) : (
            <div className="overflow-x-auto" tabIndex={0}>
              <table className="w-full text-left text-sm">
                <thead className="border-y border-border bg-surface-pastel/75 text-xs text-ink">
                  <tr>
                    <th scope="col" className="px-5 py-3 font-semibold">
                      Phòng chơi
                    </th>
                    <th scope="col" className="px-4 py-3 font-semibold">
                      Mã tham gia
                    </th>
                    <th scope="col" className="px-4 py-3 font-semibold">
                      Chế độ
                    </th>
                    <th scope="col" className="px-4 py-3 font-semibold">
                      Trạng thái
                    </th>
                    <th scope="col" className="px-4 py-3 font-semibold">
                      Thí sinh
                    </th>
                    <th scope="col" className="px-5 py-3 text-right font-semibold">
                      Điều khiển
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {rooms.map((room) => {
                    const statusInfo = STATUS_META[room.status];
                    const isCopied = copiedCode === room.join_code;
                    return (
                      <tr key={room.id} className="transition-colors hover:bg-bg">
                        <td className="px-5 py-3.5">
                          <p className="font-medium text-ink">{room.title}</p>
                          <p className="mt-0.5 flex flex-wrap items-center gap-3 font-mono text-xs text-ink-muted tabular-nums">
                            <span>{room.total_questions} câu</span>
                            <span className="inline-flex items-center gap-1">
                              <Clock className="h-3 w-3" strokeWidth={1.6} />
                              {room.question_time_seconds}s/câu
                            </span>
                            <span>{new Date(room.created_at).toLocaleDateString('vi-VN')}</span>
                          </p>
                        </td>
                        <td className="px-4 py-3.5">
                          <button
                            type="button"
                            onClick={() => void handleCopyCode(room.join_code)}
                            title="Sao chép mã phòng"
                            className="inline-flex items-center gap-1.5 rounded-[var(--radius-control)] border border-border-strong bg-bg px-2.5 py-1.5 font-mono text-xs font-semibold tracking-[0.14em] text-ink transition-colors hover:border-primary hover:bg-surface-lavender cursor-pointer"
                          >
                            <span>{room.join_code}</span>
                            {isCopied ? (
                              <Check className="h-3.5 w-3.5 text-success" strokeWidth={1.8} />
                            ) : (
                              <Copy className="h-3.5 w-3.5 text-ink-muted" strokeWidth={1.6} />
                            )}
                          </button>
                        </td>
                        <td className="px-4 py-3.5">
                          <Badge variant={room.mode === 'speed_race' ? 'pink' : 'lavender'}>
                            {room.mode === 'speed_race' ? (
                              <Zap className="h-3 w-3" strokeWidth={1.6} />
                            ) : (
                              <Brain className="h-3 w-3" strokeWidth={1.6} />
                            )}
                            <span>{MODE_LABELS[room.mode]}</span>
                          </Badge>
                        </td>
                        <td className="px-4 py-3.5">
                          <Badge variant={statusInfo.variant}>{statusInfo.label}</Badge>
                        </td>
                        <td className="px-4 py-3.5 font-mono text-xs text-ink tabular-nums">
                          <span className="inline-flex items-center gap-1.5">
                            <Users className="h-3.5 w-3.5 text-ink-muted" strokeWidth={1.6} />
                            {room.player_count}
                          </span>
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          <Button asChild size="sm" variant={room.status === 'finished' ? 'outline' : 'default'}>
                            <Link to={`/admin/rooms/${room.id}`}>
                              <span>
                                {room.status === 'finished' ? 'Xem bảng xếp hạng' : 'Mở phòng'}
                              </span>
                              <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.6} />
                            </Link>
                          </Button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
