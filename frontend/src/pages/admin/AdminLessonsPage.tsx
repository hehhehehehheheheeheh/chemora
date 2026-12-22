import { type FormEvent, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  BookOpen,
  Check,
  Eye,
  EyeOff,
  FilePlus2,
  Filter,
  FolderOpen,
  FolderPlus,
  Loader2,
  Pencil,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import {
  type AdminChapter,
  type LessonKind,
  createAdminChapter,
  deleteAdminChapter,
  deleteAdminLesson,
  fetchAdminChapters,
  fetchAdminLessons,
  updateAdminChapter,
} from '@/api/adminCms.api';
import { ApiError } from '@/api/httpClient';
import { ElementIndexIcon } from '@/components/chemistry/ElementIndexIcon';
import { LabCallout } from '@/components/chemistry/LabCallout';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export default function AdminLessonsPage() {
  const [gradeFilter, setGradeFilter] = useState<number | undefined>(undefined);
  const [chapterFilter, setChapterFilter] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'published' | 'draft'>('all');
  const [kindFilter, setKindFilter] = useState<'all' | LessonKind>('all');
  const [showChapterForm, setShowChapterForm] = useState(false);

  // Quick Create Chapter fields
  const [chGrade, setChGrade] = useState<number>(10);
  const [chOrder, setChOrder] = useState('1');
  const [chSymbol, setChSymbol] = useState('Ng');
  const [chTitle, setChTitle] = useState('');
  const [chDesc, setChDesc] = useState('');
  const [chPublished, setChPublished] = useState(true);

  // Inline Edit Chapter fields
  const [editingChapterId, setEditingChapterId] = useState<string | null>(null);
  const [editGrade, setEditGrade] = useState<number>(10);
  const [editOrder, setEditOrder] = useState('1');
  const [editSymbol, setEditSymbol] = useState('');
  const [editTitle, setEditTitle] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [editPublished, setEditPublished] = useState(true);

  const [actionError, setActionError] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);

  const queryClient = useQueryClient();

  const chaptersQuery = useQuery({
    queryKey: ['admin', 'chapters', gradeFilter ?? 'all'],
    queryFn: () => fetchAdminChapters(gradeFilter),
  });

  const lessonsQuery = useQuery({
    queryKey: [
      'admin',
      'lessons',
      gradeFilter ?? 'all',
      chapterFilter || 'all',
      statusFilter,
      kindFilter,
    ],
    queryFn: () =>
      fetchAdminLessons({
        grade: gradeFilter,
        chapter_id: chapterFilter || undefined,
        status: statusFilter,
        kind: kindFilter,
      }),
  });

  const createChapterMutation = useMutation({
    mutationFn: createAdminChapter,
    onSuccess: () => {
      setActionError(null);
      setActionNotice('Đã tạo chương học mới thành công.');
      setChTitle('');
      setChDesc('');
      setShowChapterForm(false);
      void queryClient.invalidateQueries({ queryKey: ['admin', 'chapters'] });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'overview'] });
    },
    onError: (err) => {
      setActionNotice(null);
      setActionError(err instanceof ApiError ? err.message : 'Không thể tạo chương mới.');
    },
  });

  const updateChapterMutation = useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: string;
      payload: Parameters<typeof updateAdminChapter>[1];
    }) => updateAdminChapter(id, payload),
    onSuccess: (updated) => {
      setActionError(null);
      setEditingChapterId(null);
      setActionNotice(
        `Đã cập nhật chương "${updated.title}" (${updated.is_published ? 'Đã xuất bản' : 'Chưa xuất bản'}).`,
      );
      void queryClient.invalidateQueries({ queryKey: ['admin', 'chapters'] });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'lessons'] });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'overview'] });
    },
    onError: (err) => {
      setActionNotice(null);
      setActionError(err instanceof ApiError ? err.message : 'Không thể cập nhật chương học.');
    },
  });

  const deleteChapterMutation = useMutation({
    mutationFn: deleteAdminChapter,
    onSuccess: (result) => {
      setActionError(null);
      setActionNotice('Đã xóa chương rỗng thành công.');
      if (chapterFilter === result.id) {
        setChapterFilter('');
      }
      if (editingChapterId === result.id) {
        setEditingChapterId(null);
      }
      void queryClient.invalidateQueries({ queryKey: ['admin', 'chapters'] });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'overview'] });
    },
    onError: (err) => {
      setActionNotice(null);
      setActionError(
        err instanceof ApiError
          ? err.message
          : 'Không thể xóa chương học. Chỉ được xóa chương rỗng chưa có bài học.',
      );
    },
  });

  const deleteLessonMutation = useMutation({
    mutationFn: deleteAdminLesson,
    onSuccess: () => {
      setActionError(null);
      setActionNotice('Đã xóa bài học nháp thành công.');
      void queryClient.invalidateQueries({ queryKey: ['admin', 'lessons'] });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'chapters'] });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'overview'] });
    },
    onError: (err) => {
      setActionNotice(null);
      setActionError(
        err instanceof ApiError
          ? err.message
          : 'Không thể xóa bài học. Chỉ được xóa bản nháp chưa có học sinh học.',
      );
    },
  });

  const handleCreateChapter = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setActionError(null);
    setActionNotice(null);
    createChapterMutation.mutate({
      grade_id: chGrade,
      order_index: Number(chOrder) || 1,
      symbol: chSymbol.trim() || null,
      title: chTitle.trim(),
      description: chDesc.trim() || null,
      is_published: chPublished,
    });
  };

  const startEditChapter = (chapter: AdminChapter) => {
    setActionError(null);
    setActionNotice(null);
    setShowChapterForm(false);
    setEditingChapterId(chapter.id);
    setEditGrade(chapter.grade_id);
    setEditOrder(String(chapter.order_index));
    setEditSymbol(chapter.symbol ?? '');
    setEditTitle(chapter.title);
    setEditDesc(chapter.description ?? '');
    setEditPublished(chapter.is_published);
  };

  const handleUpdateChapter = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!editingChapterId) return;
    setActionError(null);
    setActionNotice(null);
    updateChapterMutation.mutate({
      id: editingChapterId,
      payload: {
        grade_id: editGrade,
        order_index: Number(editOrder) || 1,
        symbol: editSymbol.trim() || null,
        title: editTitle.trim(),
        description: editDesc.trim() || null,
        is_published: editPublished,
      },
    });
  };

  const chapters = chaptersQuery.data ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-ink sm:text-[1.75rem]">
            Quản lý chương & bài học
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            Quản lý các chương học thuộc quyền phụ trách, trạng thái xuất bản và trình soạn thảo bài giảng.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setEditingChapterId(null);
              setShowChapterForm((prev) => !prev);
            }}
          >
            <FolderPlus className="h-4 w-4" strokeWidth={1.6} />
            <span>{showChapterForm ? 'Ẩn biểu mẫu chương' : 'Thêm chương mới'}</span>
          </Button>
          <Button asChild size="sm">
            <Link to="/admin/lessons/new">
              <FilePlus2 className="h-4 w-4" strokeWidth={1.6} />
              <span>Soạn bài mới</span>
            </Link>
          </Button>
        </div>
      </div>

      {actionError ? (
        <LabCallout variant="warning" title="Thao tác chưa thành công" role="alert">
          {actionError}
        </LabCallout>
      ) : null}

      {actionNotice ? (
        <LabCallout variant="lavender" title="Cập nhật thành công" role="status">
          {actionNotice}
        </LabCallout>
      ) : null}

      {/* Inline Create Chapter Panel */}
      {showChapterForm ? (
        <Card flat>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Tạo chương học mới</CardTitle>
            <CardDescription className="text-xs">
              Chương mới sẽ thuộc quyền quản lý của bạn. Bạn có thể tạo ở trạng thái nháp hoặc xuất bản ngay.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreateChapter} className="grid gap-4 sm:grid-cols-12">
              <div className="space-y-1.5 sm:col-span-3">
                <Label htmlFor="ch-grade">Khối lớp</Label>
                <select
                  id="ch-grade"
                  value={chGrade}
                  onChange={(e) => setChGrade(Number(e.target.value))}
                  className="flex h-11 w-full rounded-[var(--radius-control)] border border-border-strong bg-surface px-3 text-sm text-ink focus-visible:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/20 sm:h-10"
                >
                  <option value={10}>Hóa học 10</option>
                  <option value={11}>Hóa học 11</option>
                  <option value={12}>Hóa học 12</option>
                </select>
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="ch-order">Thứ tự</Label>
                <Input
                  id="ch-order"
                  type="number"
                  min={1}
                  max={99}
                  value={chOrder}
                  onChange={(e) => setChOrder(e.target.value)}
                  className="font-mono tabular-nums"
                  required
                />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="ch-symbol">Ký hiệu ô</Label>
                <Input
                  id="ch-symbol"
                  maxLength={4}
                  placeholder="Ng"
                  value={chSymbol}
                  onChange={(e) => setChSymbol(e.target.value)}
                />
              </div>
              <div className="space-y-1.5 sm:col-span-5">
                <Label htmlFor="ch-title">Tên chương</Label>
                <Input
                  id="ch-title"
                  placeholder="Ví dụ: Cấu tạo nguyên tử"
                  value={chTitle}
                  onChange={(e) => setChTitle(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5 sm:col-span-7">
                <Label htmlFor="ch-desc">Mô tả ngắn (tùy chọn)</Label>
                <Input
                  id="ch-desc"
                  placeholder="Tóm tắt kiến thức trọng tâm của chương..."
                  value={chDesc}
                  onChange={(e) => setChDesc(e.target.value)}
                />
              </div>
              <div className="flex items-end sm:col-span-2">
                <label className="flex h-10 cursor-pointer items-center gap-2 text-xs font-medium text-ink">
                  <input
                    type="checkbox"
                    checked={chPublished}
                    onChange={(e) => setChPublished(e.target.checked)}
                    className="h-4 w-4 rounded border-border-strong accent-primary"
                  />
                  <span>Xuất bản ngay</span>
                </label>
              </div>
              <div className="flex items-end sm:col-span-3">
                <Button
                  type="submit"
                  className="w-full"
                  disabled={createChapterMutation.isPending}
                >
                  {createChapterMutation.isPending ? (
                    <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.6} />
                  ) : (
                    <span>Lưu chương</span>
                  )}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      ) : null}

      {/* Inline Edit Chapter Panel */}
      {editingChapterId ? (
        <Card flat>
          <CardHeader className="flex flex-row items-center justify-between pb-3">
            <div>
              <CardTitle className="text-base">Chỉnh sửa chương học</CardTitle>
              <CardDescription className="text-xs">
                Cập nhật tên, thứ tự, mô tả hoặc trạng thái hiển thị của chương.
              </CardDescription>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setEditingChapterId(null)}
            >
              <X className="h-4 w-4" strokeWidth={1.6} />
              <span>Đóng</span>
            </Button>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleUpdateChapter} className="grid gap-4 sm:grid-cols-12">
              <div className="space-y-1.5 sm:col-span-3">
                <Label htmlFor="edit-ch-grade">Khối lớp</Label>
                <select
                  id="edit-ch-grade"
                  value={editGrade}
                  onChange={(e) => setEditGrade(Number(e.target.value))}
                  className="flex h-11 w-full rounded-[var(--radius-control)] border border-border-strong bg-surface px-3 text-sm text-ink focus-visible:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/20 sm:h-10"
                >
                  <option value={10}>Hóa học 10</option>
                  <option value={11}>Hóa học 11</option>
                  <option value={12}>Hóa học 12</option>
                </select>
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="edit-ch-order">Thứ tự</Label>
                <Input
                  id="edit-ch-order"
                  type="number"
                  min={1}
                  max={99}
                  value={editOrder}
                  onChange={(e) => setEditOrder(e.target.value)}
                  className="font-mono tabular-nums"
                  required
                />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="edit-ch-symbol">Ký hiệu ô</Label>
                <Input
                  id="edit-ch-symbol"
                  maxLength={4}
                  value={editSymbol}
                  onChange={(e) => setEditSymbol(e.target.value)}
                />
              </div>
              <div className="space-y-1.5 sm:col-span-5">
                <Label htmlFor="edit-ch-title">Tên chương</Label>
                <Input
                  id="edit-ch-title"
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5 sm:col-span-7">
                <Label htmlFor="edit-ch-desc">Mô tả ngắn</Label>
                <Input
                  id="edit-ch-desc"
                  value={editDesc}
                  onChange={(e) => setEditDesc(e.target.value)}
                />
              </div>
              <div className="flex items-end sm:col-span-2">
                <label className="flex h-10 cursor-pointer items-center gap-2 text-xs font-medium text-ink">
                  <input
                    type="checkbox"
                    checked={editPublished}
                    onChange={(e) => setEditPublished(e.target.checked)}
                    className="h-4 w-4 rounded border-border-strong accent-primary"
                  />
                  <span>Xuất bản</span>
                </label>
              </div>
              <div className="flex items-end gap-2 sm:col-span-3">
                <Button
                  type="submit"
                  className="w-full"
                  disabled={updateChapterMutation.isPending}
                >
                  {updateChapterMutation.isPending ? (
                    <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.6} />
                  ) : (
                    <>
                      <Check className="h-4 w-4" strokeWidth={1.6} />
                      <span>Lưu thay đổi</span>
                    </>
                  )}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      ) : null}

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center gap-3">
        <select
          aria-label="Lọc theo khối lớp"
          value={gradeFilter ?? ''}
          onChange={(e) => {
            setGradeFilter(e.target.value ? Number(e.target.value) : undefined);
            setChapterFilter('');
          }}
          className="h-10 rounded-[var(--radius-control)] border border-border-strong bg-surface px-3 text-sm text-ink focus-visible:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/20"
        >
          <option value="">Tất cả khối lớp</option>
          <option value="10">Hóa học 10</option>
          <option value="11">Hóa học 11</option>
          <option value="12">Hóa học 12</option>
        </select>

        <select
          aria-label="Lọc theo chương học"
          value={chapterFilter}
          onChange={(e) => setChapterFilter(e.target.value)}
          className="h-10 max-w-xs rounded-[var(--radius-control)] border border-border-strong bg-surface px-3 text-sm text-ink focus-visible:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/20"
        >
          <option value="">Tất cả chương học</option>
          {chapters.map((ch) => (
            <option key={ch.id} value={ch.id}>
              Hóa {ch.grade_id} · Ch.{String(ch.order_index).padStart(2, '0')} — {ch.title} (
              {ch.lesson_count})
            </option>
          ))}
        </select>

        <select
          aria-label="Lọc theo trạng thái xuất bản"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'all' | 'published' | 'draft')}
          className="h-10 rounded-[var(--radius-control)] border border-border-strong bg-surface px-3 text-sm text-ink focus-visible:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/20"
        >
          <option value="all">Tất cả trạng thái</option>
          <option value="published">Đã xuất bản</option>
          <option value="draft">Bản nháp</option>
        </select>

        <select
          aria-label="Lọc theo phân loại bài học"
          value={kindFilter}
          onChange={(e) => setKindFilter(e.target.value as 'all' | LessonKind)}
          className="h-10 rounded-[var(--radius-control)] border border-border-strong bg-surface px-3 text-sm text-ink focus-visible:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/20"
        >
          <option value="all">Tất cả loại bài học</option>
          <option value="curriculum">Bài học chương trình</option>
          <option value="everyday">Hóa học đời sống</option>
        </select>

        {chapterFilter ? (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setChapterFilter('')}
          >
            <X className="h-3.5 w-3.5" strokeWidth={1.6} />
            <span>Bỏ lọc chương</span>
          </Button>
        ) : null}

        <span className="font-mono text-xs text-ink-muted tabular-nums">
          {chapters.length} chương · {lessonsQuery.data?.length ?? 0} bài học
        </span>
      </div>

      {/* Own Chapters Section (including empty chapters) */}
      <Card flat>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <CardTitle className="text-base">Chương học của bạn</CardTitle>
              <CardDescription className="text-xs">
                Hiển thị tất cả chương (kể cả chương rỗng). Bấm tên chương để lọc nhanh danh sách bài học bên dưới.
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {chaptersQuery.isPending ? (
            <div className="h-20 animate-pulse rounded-[var(--radius-control)] bg-surface-lavender/50" />
          ) : chapters.length === 0 ? (
            <EmptyState
              icon={FolderOpen}
              title="Bạn chưa có chương học nào"
              description='Bấm "Thêm chương mới" để tạo chương học đầu tiên cho lớp phụ trách.'
            />
          ) : (
            <div className="divide-y divide-border rounded-[var(--radius-control)] border border-border">
              {chapters.map((chapter) => {
                const isSelected = chapterFilter === chapter.id;
                const isEmpty = chapter.lesson_count === 0;
                return (
                  <div
                    key={chapter.id}
                    className={`flex flex-col gap-3 p-3.5 sm:flex-row sm:items-center sm:justify-between ${
                      isSelected ? 'bg-surface-lavender/40' : 'bg-surface'
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <ElementIndexIcon
                        index={chapter.order_index}
                        symbol={chapter.symbol || 'Ch'}
                        tone={
                          chapter.grade_id === 12
                            ? 'pink'
                            : chapter.grade_id === 11
                              ? 'lavender'
                              : 'grade10'
                        }
                        className="h-9 w-9 shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              setChapterFilter((prev) => (prev === chapter.id ? '' : chapter.id))
                            }
                            className="truncate text-left text-sm font-semibold text-ink hover:text-primary"
                          >
                            {chapter.title}
                          </button>
                          <Badge
                            variant={
                              chapter.grade_id === 12
                                ? 'grade12'
                                : chapter.grade_id === 11
                                  ? 'grade11'
                                  : 'grade10'
                            }
                          >
                            Hóa {chapter.grade_id}
                          </Badge>
                          <Badge variant={chapter.is_published ? 'success' : 'outline'}>
                            {chapter.is_published ? 'Đã xuất bản' : 'Chưa xuất bản'}
                          </Badge>
                          <span className="font-mono text-xs text-ink-muted tabular-nums">
                            {chapter.lesson_count} bài học
                          </span>
                        </div>
                        {chapter.description ? (
                          <p className="mt-0.5 truncate text-xs text-ink-muted">
                            {chapter.description}
                          </p>
                        ) : null}
                      </div>
                    </div>

                    <div className="flex shrink-0 flex-wrap items-center gap-1">
                      <Button
                        type="button"
                        variant={isSelected ? 'secondary' : 'ghost'}
                        size="sm"
                        onClick={() =>
                          setChapterFilter((prev) => (prev === chapter.id ? '' : chapter.id))
                        }
                      >
                        <Filter className="h-3.5 w-3.5" strokeWidth={1.6} />
                        <span>{isSelected ? 'Đang lọc' : 'Lọc bài'}</span>
                      </Button>

                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        disabled={updateChapterMutation.isPending}
                        onClick={() =>
                          updateChapterMutation.mutate({
                            id: chapter.id,
                            payload: { is_published: !chapter.is_published },
                          })
                        }
                      >
                        {chapter.is_published ? (
                          <>
                            <EyeOff className="h-3.5 w-3.5" strokeWidth={1.6} />
                            <span>Gỡ xuất bản</span>
                          </>
                        ) : (
                          <>
                            <Eye className="h-3.5 w-3.5" strokeWidth={1.6} />
                            <span>Xuất bản</span>
                          </>
                        )}
                      </Button>

                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => startEditChapter(chapter)}
                      >
                        <Pencil className="h-3.5 w-3.5" strokeWidth={1.6} />
                        <span>Sửa</span>
                      </Button>

                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        disabled={deleteChapterMutation.isPending || !isEmpty}
                        title={
                          isEmpty
                            ? `Xóa chương rỗng "${chapter.title}"`
                            : 'Chỉ được xóa chương rỗng chưa có bài học'
                        }
                        aria-label={`Xóa chương ${chapter.title}`}
                        onClick={() => {
                          if (window.confirm(`Xóa chương rỗng "${chapter.title}"?`)) {
                            deleteChapterMutation.mutate(chapter.id);
                          }
                        }}
                      >
                        <Trash2
                          className={`h-3.5 w-3.5 ${isEmpty ? 'text-danger' : 'text-ink-muted/40'}`}
                          strokeWidth={1.6}
                        />
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Lessons Workbench Table */}
      <Card flat>
        <CardContent className="p-0">
          {lessonsQuery.isPending ? (
            <div className="p-6">
              <div className="h-32 animate-pulse rounded-[var(--radius-control)] bg-surface-lavender/50" />
            </div>
          ) : (lessonsQuery.data?.length ?? 0) === 0 ? (
            <div className="p-6">
              <EmptyState
                icon={BookOpen}
                title="Chưa có bài học phù hợp bộ lọc"
                description={
                  chapters.length === 0
                    ? 'Hãy bấm "Thêm chương mới" trước, sau đó tạo bài học trong chương đó.'
                    : 'Bấm "Soạn bài mới" để tạo bài học đầu tiên với trình soạn thảo KaTeX chia đôi.'
                }
              />
            </div>
          ) : (
            <div className="overflow-x-auto" tabIndex={0}>
              <table className="w-full text-left text-sm">
                <thead className="border-b border-border bg-surface-pastel/75 text-xs text-ink">
                  <tr>
                    <th scope="col" className="px-5 py-3 font-semibold">
                      Bài học
                    </th>
                    <th scope="col" className="px-4 py-3 font-semibold">
                      Chương
                    </th>
                    <th scope="col" className="px-4 py-3 font-semibold">
                      Trạng thái
                    </th>
                    <th scope="col" className="px-4 py-3 font-semibold">
                      Cập nhật
                    </th>
                    <th scope="col" className="px-5 py-3 text-right font-semibold">
                      Thao tác
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {lessonsQuery.data!.map((lesson) => (
                    <tr key={lesson.id} className="transition-colors hover:bg-bg">
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-3">
                          <ElementIndexIcon
                            index={lesson.order_index}
                            symbol={lesson.chapter_symbol || 'Ch'}
                            tone={
                              lesson.grade_id === 12
                                ? 'pink'
                                : lesson.grade_id === 11
                                  ? 'lavender'
                                  : 'grade10'
                            }
                            className="h-9 w-9"
                          />
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <p className="font-medium text-ink">{lesson.title}</p>
                              {lesson.lesson_kind === 'everyday' ? (
                                <Badge variant="pink">
                                  <Sparkles className="h-3 w-3" strokeWidth={1.7} />
                                  <span>Hóa học đời sống</span>
                                </Badge>
                              ) : (
                                <Badge variant="outline">Chương trình</Badge>
                              )}
                            </div>
                            <p className="font-mono text-[11px] text-ink-muted">/{lesson.slug}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-ink-muted">
                        <Badge
                          variant={
                            lesson.grade_id === 12
                              ? 'grade12'
                              : lesson.grade_id === 11
                                ? 'grade11'
                                : 'grade10'
                          }
                          className="mr-1.5"
                        >
                          Hóa {lesson.grade_id}
                        </Badge>
                        <span>{lesson.chapter_title}</span>
                      </td>
                      <td className="px-4 py-3.5">
                        <Badge variant={lesson.is_published ? 'success' : 'outline'}>
                          {lesson.is_published ? 'Đã xuất bản' : 'Bản nháp'}
                        </Badge>
                      </td>
                      <td className="px-4 py-3.5 font-mono text-xs text-ink-muted tabular-nums">
                        {new Date(lesson.updated_at).toLocaleDateString('vi-VN')}
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <div className="inline-flex items-center gap-1">
                          <Button asChild variant="ghost" size="sm">
                            <Link to={`/admin/lessons/${lesson.id}/edit`}>
                              <Pencil className="h-3.5 w-3.5" strokeWidth={1.6} />
                              <span>Sửa</span>
                            </Link>
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                              if (
                                window.confirm(
                                  lesson.is_published
                                    ? `Bài "${lesson.title}" đang xuất bản. Bạn cần gỡ xuất bản trước khi xóa. Vẫn thử gửi yêu cầu xóa?`
                                    : `Xóa bài học nháp "${lesson.title}"?`,
                                )
                              ) {
                                deleteLessonMutation.mutate(lesson.id);
                              }
                            }}
                            disabled={deleteLessonMutation.isPending}
                            aria-label={`Xóa ${lesson.title}`}
                          >
                            <Trash2 className="h-3.5 w-3.5 text-danger" strokeWidth={1.6} />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
