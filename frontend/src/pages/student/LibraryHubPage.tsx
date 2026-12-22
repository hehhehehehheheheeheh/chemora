import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowRight,
  BookMarked,
  BookOpen,
  Bookmark,
  BookmarkX,
  Clock,
  FileText,
  FolderOpen,
  Loader2,
  Map as MapIcon,
  RefreshCw,
  ScrollText,
  Sigma,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import {
  useStudentBookmarks,
  useToggleStudentBookmark,
  type BookmarkKind,
  type LessonBookmarkItem,
  type MaterialBookmarkItem,
} from '@/api/bookmarks.api';
import { ApiError } from '@/api/httpClient';
import type { MaterialKind } from '@/api/materials.api';
import { fetchStudentMistakes, studentMistakesQueryKeys } from '@/api/mistakes.api';
import { LabCallout } from '@/components/chemistry/LabCallout';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { CHEMISTRY_FORMULAS } from '@/data/formulas';

const MATERIAL_KIND_META: Record<
  MaterialKind,
  { label: string; badgeVariant: 'lavender' | 'pink' | 'outline'; Icon: typeof MapIcon }
> = {
  roadmap: {
    label: 'Lộ trình',
    badgeVariant: 'lavender',
    Icon: MapIcon,
  },
  curriculum: {
    label: 'Giáo trình',
    badgeVariant: 'pink',
    Icon: BookMarked,
  },
  outline: {
    label: 'Đề cương',
    badgeVariant: 'outline',
    Icon: ScrollText,
  },
};

function gradeBadgeVariant(gradeId: number): 'grade10' | 'grade11' | 'grade12' {
  if (gradeId === 10) return 'grade10';
  if (gradeId === 11) return 'grade11';
  return 'grade12';
}

export function LibraryHubPage() {
  const [pendingKey, setPendingKey] = useState<string | null>(null);
  const [bookmarkActionError, setBookmarkActionError] = useState<string | null>(null);

  const mistakesQuery = useQuery({
    queryKey: studentMistakesQueryKeys.list({ status: 'unresolved' }),
    queryFn: () => fetchStudentMistakes({ status: 'unresolved' }),
    staleTime: 30_000,
  });

  const formulaBookmarksQuery = useStudentBookmarks('formula');
  const lessonBookmarksQuery = useStudentBookmarks('lesson');
  const materialBookmarksQuery = useStudentBookmarks('material');
  const toggleBookmarkMutation = useToggleStudentBookmark();

  const lessonBookmarks = useMemo<LessonBookmarkItem[]>(
    () =>
      (lessonBookmarksQuery.data?.items ?? []).filter(
        (item): item is LessonBookmarkItem => item.kind === 'lesson',
      ),
    [lessonBookmarksQuery.data],
  );

  const materialBookmarks = useMemo<MaterialBookmarkItem[]>(
    () =>
      (materialBookmarksQuery.data?.items ?? []).filter(
        (item): item is MaterialBookmarkItem => item.kind === 'material',
      ),
    [materialBookmarksQuery.data],
  );

  const unresolvedMistakes = mistakesQuery.data?.summary.unresolved_count ?? 0;
  const totalMistakes = mistakesQuery.data?.summary.total_saved ?? 0;
  const resolvedMistakes = mistakesQuery.data?.summary.resolved_count ?? 0;
  const savedFormulaCount = formulaBookmarksQuery.data?.items.length ?? 0;
  const savedLessonCount = lessonBookmarks.length;
  const savedMaterialCount = materialBookmarks.length;

  const handleRemoveBookmark = (kind: Exclude<BookmarkKind, 'formula'>, resourceId: string) => {
    const key = `${kind}:${resourceId}`;
    setBookmarkActionError(null);
    setPendingKey(key);

    toggleBookmarkMutation.mutate(
      {
        kind,
        resourceId,
        currentlySaved: true,
      },
      {
        onError: (err) => {
          setBookmarkActionError(
            err instanceof ApiError
              ? err.message
              : 'Không thể bỏ lưu mục này lúc này. Vui lòng thử lại.',
          );
        },
        onSettled: () => {
          setPendingKey((current) => (current === key ? null : current));
        },
      },
    );
  };

  return (
    <div className="space-y-8">
      <header className="space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="lavender">Không gian cá nhân</Badge>
          <Badge variant="outline">Hóa học THPT 10–12</Badge>
        </div>
        <h1 className="font-display text-2xl font-bold tracking-[-0.03em] text-ink sm:text-3xl">
          Thư viện của tôi
        </h1>
        <p className="max-w-2xl text-sm text-ink-muted">
          Tập trung trọn bộ tài nguyên ôn tập cá nhân: câu hỏi từng làm sai, công thức Hóa học trọng
          tâm, bài học yêu thích và tài liệu đã lưu.
        </p>
      </header>

      {/* Overview KPI Strip */}
      <section aria-label="Tổng quan thư viện cá nhân">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Card glass>
            <CardContent className="flex items-center gap-3.5 p-4">
              <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-danger-bg text-danger">
                <AlertTriangle className="h-5 w-5" strokeWidth={1.7} />
              </span>
              <div className="min-w-0">
                <p className="font-mono text-2xl font-bold leading-tight text-ink tabular-nums">
                  {mistakesQuery.isPending || mistakesQuery.isError ? '—' : unresolvedMistakes}
                </p>
                <p className="truncate text-xs font-medium text-ink-muted">Câu sai cần ôn</p>
              </div>
            </CardContent>
          </Card>

          <Card glass>
            <CardContent className="flex items-center gap-3.5 p-4">
              <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-surface-pastel text-primary">
                <Sigma className="h-5 w-5" strokeWidth={1.7} />
              </span>
              <div className="min-w-0">
                <p className="font-mono text-2xl font-bold leading-tight text-ink tabular-nums">
                  {formulaBookmarksQuery.isPending || formulaBookmarksQuery.isError
                    ? '—'
                    : savedFormulaCount}
                </p>
                <p className="truncate text-xs font-medium text-ink-muted">Công thức đã lưu</p>
              </div>
            </CardContent>
          </Card>

          <Card glass>
            <CardContent className="flex items-center gap-3.5 p-4">
              <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-surface-pink text-primary">
                <BookOpen className="h-5 w-5" strokeWidth={1.7} />
              </span>
              <div className="min-w-0">
                <p className="font-mono text-2xl font-bold leading-tight text-ink tabular-nums">
                  {lessonBookmarksQuery.isPending || lessonBookmarksQuery.isError
                    ? '—'
                    : savedLessonCount}
                </p>
                <p className="truncate text-xs font-medium text-ink-muted">Bài học yêu thích</p>
              </div>
            </CardContent>
          </Card>

          <Card glass>
            <CardContent className="flex items-center gap-3.5 p-4">
              <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-surface-lavender text-primary">
                <BookMarked className="h-5 w-5" strokeWidth={1.7} />
              </span>
              <div className="min-w-0">
                <p className="font-mono text-2xl font-bold leading-tight text-ink tabular-nums">
                  {materialBookmarksQuery.isPending || materialBookmarksQuery.isError
                    ? '—'
                    : savedMaterialCount}
                </p>
                <p className="truncate text-xs font-medium text-ink-muted">Tài liệu đã lưu</p>
              </div>
            </CardContent>
          </Card>
        </div>
      </section>

      {/* Top 2 Notebook Cards */}
      <section aria-label="Sổ tay ôn tập">
        <div className="grid gap-5 md:grid-cols-2">
          <Card className="flex flex-col justify-between">
            <CardHeader>
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-danger-bg text-danger">
                  <AlertTriangle className="h-5 w-5" strokeWidth={1.7} />
                </span>
                <Badge
                  variant={
                    mistakesQuery.isError
                      ? 'warning'
                      : unresolvedMistakes > 0
                        ? 'warning'
                        : 'success'
                  }
                >
                  {mistakesQuery.isPending
                    ? 'Đang tải...'
                    : mistakesQuery.isError
                      ? 'Lỗi tải dữ liệu'
                      : unresolvedMistakes > 0
                        ? `${unresolvedMistakes} câu cần ôn`
                        : 'Chưa có lỗi tồn đọng'}
                </Badge>
              </div>
              <CardTitle className="pt-2 text-xl">Sổ tay câu hỏi sai</CardTitle>
              <CardDescription>
                Tự động gom các câu trả lời sai hoặc bỏ trống từ bài thi đã nộp để làm lại, xem lời
                giải chi tiết và đánh dấu đã hiểu.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-3 gap-2 rounded-2xl border border-border/80 bg-bg/70 p-3 text-center">
                <div>
                  <p className="font-mono text-lg font-bold text-ink tabular-nums">
                    {mistakesQuery.isPending || mistakesQuery.isError ? '—' : totalMistakes}
                  </p>
                  <p className="text-[11px] text-ink-muted">Đã lưu</p>
                </div>
                <div>
                  <p className="font-mono text-lg font-bold text-primary tabular-nums">
                    {mistakesQuery.isPending || mistakesQuery.isError ? '—' : unresolvedMistakes}
                  </p>
                  <p className="text-[11px] text-ink-muted">Cần ôn</p>
                </div>
                <div>
                  <p className="font-mono text-lg font-bold text-success tabular-nums">
                    {mistakesQuery.isPending || mistakesQuery.isError ? '—' : resolvedMistakes}
                  </p>
                  <p className="text-[11px] text-ink-muted">Đã hiểu</p>
                </div>
              </div>
              <Button asChild className="w-full justify-between">
                <Link to="/app/library/mistakes">
                  <span>Mở Sổ tay câu sai</span>
                  <ArrowRight className="h-4 w-4" strokeWidth={1.7} />
                </Link>
              </Button>
            </CardContent>
          </Card>

          <Card className="flex flex-col justify-between">
            <CardHeader>
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-surface-pastel text-primary">
                  <Sigma className="h-5 w-5" strokeWidth={1.7} />
                </span>
                <Badge variant="lavender">
                  <Bookmark className="mr-1 h-3.5 w-3.5" strokeWidth={1.7} />
                  {formulaBookmarksQuery.isPending ? '...' : `${savedFormulaCount} đã lưu`}
                </Badge>
              </div>
              <CardTitle className="pt-2 text-xl">Sổ tay công thức Hóa học</CardTitle>
              <CardDescription>
                Tra cứu nhanh {CHEMISTRY_FORMULAS.length} công thức trọng tâm lớp 10, 11, 12 kèm ký
                hiệu, đơn vị, điều kiện áp dụng và ví dụ minh họa.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-3 gap-2 rounded-2xl border border-border/80 bg-bg/70 p-3 text-center">
                <div>
                  <p className="font-mono text-lg font-bold text-ink tabular-nums">
                    {CHEMISTRY_FORMULAS.filter((f) => f.grade_id === 10).length}
                  </p>
                  <p className="text-[11px] text-ink-muted">Hóa 10</p>
                </div>
                <div>
                  <p className="font-mono text-lg font-bold text-ink tabular-nums">
                    {CHEMISTRY_FORMULAS.filter((f) => f.grade_id === 11).length}
                  </p>
                  <p className="text-[11px] text-ink-muted">Hóa 11</p>
                </div>
                <div>
                  <p className="font-mono text-lg font-bold text-ink tabular-nums">
                    {CHEMISTRY_FORMULAS.filter((f) => f.grade_id === 12).length}
                  </p>
                  <p className="text-[11px] text-ink-muted">Hóa 12</p>
                </div>
              </div>
              <Button asChild variant="outline" className="w-full justify-between">
                <Link to="/app/library/formulas">
                  <span>Mở Sổ tay công thức</span>
                  <ArrowRight className="h-4 w-4" strokeWidth={1.7} />
                </Link>
              </Button>
            </CardContent>
          </Card>
        </div>
      </section>

      {/* Shared bookmark mutation error */}
      {bookmarkActionError ? (
        <LabCallout variant="warning" title="Không thể cập nhật dấu trang" role="alert">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <p>{bookmarkActionError}</p>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setBookmarkActionError(null)}
            >
              Đóng thông báo
            </Button>
          </div>
        </LabCallout>
      ) : null}

      {/* Section 3: Favorite Lessons */}
      <section aria-labelledby="saved-lessons-heading" className="space-y-4">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2
                id="saved-lessons-heading"
                className="font-display text-xl font-bold tracking-tight text-ink"
              >
                Bài học yêu thích
              </h2>
              <Badge variant="pink" className="font-mono tabular-nums">
                {lessonBookmarksQuery.isPending ? '...' : `${savedLessonCount} bài học`}
              </Badge>
            </div>
            <p className="text-sm text-ink-muted">
              Các bài giảng lý thuyết bạn đã đánh dấu để xem lại nhanh trước giờ kiểm tra.
            </p>
          </div>

          <Button asChild variant="ghost" size="sm" className="self-start sm:self-auto">
            <Link to="/app/learn">
              <span>Khám phá bài học</span>
              <ArrowRight className="h-4 w-4" strokeWidth={1.6} />
            </Link>
          </Button>
        </div>

        {lessonBookmarksQuery.isPending ? (
          <div
            className="grid gap-4 md:grid-cols-2"
            role="status"
            aria-busy="true"
            aria-label="Đang tải bài học yêu thích"
          >
            <div className="h-40 animate-pulse rounded-[var(--radius-card)] bg-surface-lavender/60" />
            <div className="h-40 animate-pulse rounded-[var(--radius-card)] bg-surface-lavender/45" />
          </div>
        ) : lessonBookmarksQuery.isError ? (
          <LabCallout variant="warning" title="Không thể tải danh sách bài học yêu thích" role="alert">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <p>
                {lessonBookmarksQuery.error instanceof ApiError
                  ? lessonBookmarksQuery.error.message
                  : 'Đã xảy ra lỗi khi tải các bài học bạn đã lưu.'}
              </p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="shrink-0"
                onClick={() => void lessonBookmarksQuery.refetch()}
              >
                <RefreshCw className="h-3.5 w-3.5" strokeWidth={1.6} />
                <span>Thử lại</span>
              </Button>
            </div>
          </LabCallout>
        ) : lessonBookmarks.length === 0 ? (
          <EmptyState
            icon={BookOpen}
            title="Chưa có bài học yêu thích nào"
            description="Khi đọc bài giảng trong mục Học tập, bạn có thể lưu lại những bài quan trọng để quay lại ôn tập ngay tại đây."
            action={
              <Button asChild variant="outline" size="sm">
                <Link to="/app/learn">
                  <BookOpen className="h-4 w-4" strokeWidth={1.6} />
                  <span>Đi tới kho bài học</span>
                </Link>
              </Button>
            }
          />
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {lessonBookmarks.map((item) => {
              const key = `lesson:${item.resource_id}`;
              const isRemoving = toggleBookmarkMutation.isPending && pendingKey === key;

              return (
                <Card
                  key={item.resource_id}
                  className="flex flex-col justify-between transition-colors hover:border-border-strong"
                >
                  <CardHeader className="space-y-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant={gradeBadgeVariant(item.meta.grade_id)}>
                        Hóa học {item.meta.grade_id}
                      </Badge>
                      <Badge variant="outline" className="font-mono tabular-nums">
                        <Clock className="h-3.5 w-3.5 text-primary" strokeWidth={1.6} />
                        <span>{item.meta.estimated_minutes} phút</span>
                      </Badge>
                    </div>

                    <div className="space-y-1">
                      <CardTitle className="text-lg">{item.meta.title}</CardTitle>
                      <CardDescription className="flex items-center gap-1.5">
                        <FolderOpen className="h-3.5 w-3.5 shrink-0 text-primary" strokeWidth={1.6} />
                        <span className="truncate">{item.meta.chapter_title}</span>
                      </CardDescription>
                    </div>
                  </CardHeader>

                  <CardContent className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-4">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      aria-pressed={true}
                      aria-label={`Bỏ lưu bài học ${item.meta.title}`}
                      disabled={isRemoving}
                      onClick={() => handleRemoveBookmark('lesson', item.resource_id)}
                    >
                      {isRemoving ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <BookmarkX className="h-3.5 w-3.5" strokeWidth={1.7} />
                      )}
                      <span>Bỏ lưu</span>
                    </Button>

                    <Button asChild variant="secondary" size="sm">
                      <Link to={`/app/lessons/${item.meta.slug}`}>
                        <span>Mở bài học</span>
                        <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.6} />
                      </Link>
                    </Button>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </section>

      {/* Section 4: Saved Materials */}
      <section aria-labelledby="saved-materials-heading" className="space-y-4">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2
                id="saved-materials-heading"
                className="font-display text-xl font-bold tracking-tight text-ink"
              >
                Tài liệu đã lưu
              </h2>
              <Badge variant="lavender" className="font-mono tabular-nums">
                {materialBookmarksQuery.isPending ? '...' : `${savedMaterialCount} tài liệu`}
              </Badge>
            </div>
            <p className="text-sm text-ink-muted">
              Lộ trình học, giáo trình và đề cương ôn tập bạn đã đánh dấu trong kho tài liệu.
            </p>
          </div>

          <Button asChild variant="ghost" size="sm" className="self-start sm:self-auto">
            <Link to="/app/materials">
              <span>Mở kho tài liệu</span>
              <ArrowRight className="h-4 w-4" strokeWidth={1.6} />
            </Link>
          </Button>
        </div>

        {materialBookmarksQuery.isPending ? (
          <div
            className="grid gap-4 md:grid-cols-2"
            role="status"
            aria-busy="true"
            aria-label="Đang tải tài liệu đã lưu"
          >
            <div className="h-44 animate-pulse rounded-[var(--radius-card)] bg-surface-lavender/60" />
            <div className="h-44 animate-pulse rounded-[var(--radius-card)] bg-surface-lavender/45" />
          </div>
        ) : materialBookmarksQuery.isError ? (
          <LabCallout variant="warning" title="Không thể tải danh sách tài liệu đã lưu" role="alert">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <p>
                {materialBookmarksQuery.error instanceof ApiError
                  ? materialBookmarksQuery.error.message
                  : 'Đã xảy ra lỗi khi tải các tài liệu bạn đã lưu.'}
              </p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="shrink-0"
                onClick={() => void materialBookmarksQuery.refetch()}
              >
                <RefreshCw className="h-3.5 w-3.5" strokeWidth={1.6} />
                <span>Thử lại</span>
              </Button>
            </div>
          </LabCallout>
        ) : materialBookmarks.length === 0 ? (
          <EmptyState
            icon={BookMarked}
            title="Chưa có tài liệu đã lưu nào"
            description="Ghim lại lộ trình, giáo trình hoặc đề cương PDF hữu ích trong mục Tài liệu để truy cập nhanh bất cứ lúc nào."
            action={
              <Button asChild variant="outline" size="sm">
                <Link to="/app/materials">
                  <BookMarked className="h-4 w-4" strokeWidth={1.6} />
                  <span>Khám phá tài liệu</span>
                </Link>
              </Button>
            }
          />
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {materialBookmarks.map((item) => {
              const kindMeta = MATERIAL_KIND_META[item.meta.material_kind];
              const KindIcon = kindMeta.Icon;
              const key = `material:${item.resource_id}`;
              const isRemoving = toggleBookmarkMutation.isPending && pendingKey === key;

              return (
                <Card
                  key={item.resource_id}
                  className="flex flex-col justify-between transition-colors hover:border-border-strong"
                >
                  <CardHeader className="space-y-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant={kindMeta.badgeVariant}>
                        <KindIcon className="h-3.5 w-3.5" strokeWidth={1.6} />
                        <span>{kindMeta.label}</span>
                      </Badge>
                      <Badge variant={gradeBadgeVariant(item.meta.grade_id)}>
                        Hóa học {item.meta.grade_id}
                      </Badge>
                      {item.meta.has_pdf ? (
                        <Badge variant="outline" className="font-mono tabular-nums">
                          <FileText className="h-3.5 w-3.5 text-primary" strokeWidth={1.6} />
                          <span>Có PDF</span>
                        </Badge>
                      ) : null}
                    </div>

                    <div className="space-y-1.5">
                      <CardTitle className="text-lg">{item.meta.title}</CardTitle>
                      {item.meta.summary ? (
                        <CardDescription className="line-clamp-3">
                          {item.meta.summary}
                        </CardDescription>
                      ) : null}
                    </div>
                  </CardHeader>

                  <CardContent className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-4">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      aria-pressed={true}
                      aria-label={`Bỏ lưu tài liệu ${item.meta.title}`}
                      disabled={isRemoving}
                      onClick={() => handleRemoveBookmark('material', item.resource_id)}
                    >
                      {isRemoving ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <BookmarkX className="h-3.5 w-3.5" strokeWidth={1.7} />
                      )}
                      <span>Bỏ lưu</span>
                    </Button>

                    <Button asChild variant="secondary" size="sm">
                      <Link to={`/app/materials?id=${encodeURIComponent(item.resource_id)}`}>
                        <span>Mở tài liệu</span>
                        <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.6} />
                      </Link>
                    </Button>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}

export default LibraryHubPage;
