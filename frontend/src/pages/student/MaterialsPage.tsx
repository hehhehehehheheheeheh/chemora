import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowLeft,
  ArrowRight,
  BookMarked,
  BookOpen,
  Bookmark,
  BookmarkCheck,
  Download,
  FileText,
  Loader2,
  Map as MapIcon,
  RefreshCw,
  RotateCcw,
  ScrollText,
  User,
} from 'lucide-react';
import { Link, useOutletContext, useSearchParams } from 'react-router-dom';
import { useStudentBookmarks, useToggleStudentBookmark } from '@/api/bookmarks.api';
import { ApiError } from '@/api/httpClient';
import {
  downloadBase64Pdf,
  fetchStudentMaterialDetail,
  fetchStudentMaterialFile,
  fetchStudentMaterials,
  formatFileSize,
  type MaterialKind,
} from '@/api/materials.api';
import type { StudentUser } from '@/api/studentAuth.api';
import { ChemMarkdown } from '@/components/chemistry/ChemMarkdown';
import { LabCallout } from '@/components/chemistry/LabCallout';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { cn } from '@/lib/utils';

const KIND_META: Record<
  MaterialKind,
  { label: string; shortLabel: string; badgeVariant: 'lavender' | 'pink' | 'outline'; Icon: typeof MapIcon }
> = {
  roadmap: {
    label: 'Lộ trình học',
    shortLabel: 'Lộ trình',
    badgeVariant: 'lavender',
    Icon: MapIcon,
  },
  curriculum: {
    label: 'Giáo trình',
    shortLabel: 'Giáo trình',
    badgeVariant: 'pink',
    Icon: BookMarked,
  },
  outline: {
    label: 'Đề cương',
    shortLabel: 'Đề cương',
    badgeVariant: 'outline',
    Icon: ScrollText,
  },
};

const GRADES = [
  { id: 10, label: 'Hóa học 10', badgeVariant: 'grade10' as const },
  { id: 11, label: 'Hóa học 11', badgeVariant: 'grade11' as const },
  { id: 12, label: 'Hóa học 12', badgeVariant: 'grade12' as const },
] as const;

function gradeBadgeVariant(gradeId: number): 'grade10' | 'grade11' | 'grade12' {
  if (gradeId === 10) return 'grade10';
  if (gradeId === 11) return 'grade11';
  return 'grade12';
}

export function MaterialsPage() {
  const outletContext = useOutletContext<{ student?: StudentUser } | null>();
  const [searchParams, setSearchParams] = useSearchParams();
  const defaultGrade = outletContext?.student?.grade_id ?? undefined;
  const initialMaterialId = (searchParams.get('id') ?? '').trim() || null;

  const [selectedGrade, setSelectedGrade] = useState<number | undefined>(defaultGrade);
  const [selectedKind, setSelectedKind] = useState<MaterialKind | undefined>(undefined);
  const [onlySaved, setOnlySaved] = useState(false);
  const [activeMaterialId, setActiveMaterialId] = useState<string | null>(initialMaterialId);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [downloadError, setDownloadError] = useState<string | null>(null);
  const [pendingBookmarkId, setPendingBookmarkId] = useState<string | null>(null);
  const [bookmarkActionError, setBookmarkActionError] = useState<string | null>(null);

  const listQuery = useQuery({
    queryKey: ['student', 'materials', selectedGrade ?? 'all', selectedKind ?? 'all'],
    queryFn: () => fetchStudentMaterials({ grade: selectedGrade, kind: selectedKind }),
  });

  const detailQuery = useQuery({
    queryKey: ['student', 'material-detail', activeMaterialId],
    queryFn: () => fetchStudentMaterialDetail(activeMaterialId!),
    enabled: Boolean(activeMaterialId),
  });

  const materialBookmarksQuery = useStudentBookmarks('material');
  const toggleBookmarkMutation = useToggleStudentBookmark();

  const savedMaterialIds = useMemo(() => {
    const ids = new Set<string>();
    for (const item of materialBookmarksQuery.data?.items ?? []) {
      if (item.kind === 'material') {
        ids.add(item.resource_id);
      }
    }
    return ids;
  }, [materialBookmarksQuery.data]);

  const handleToggleBookmark = (materialId: string) => {
    const currentlySaved = savedMaterialIds.has(materialId);
    setBookmarkActionError(null);
    setPendingBookmarkId(materialId);

    toggleBookmarkMutation.mutate(
      {
        kind: 'material',
        resourceId: materialId,
        currentlySaved,
      },
      {
        onError: (err) => {
          setBookmarkActionError(
            err instanceof ApiError
              ? err.message
              : 'Không thể cập nhật trạng thái lưu tài liệu. Vui lòng thử lại.',
          );
        },
        onSettled: () => {
          setPendingBookmarkId((current) => (current === materialId ? null : current));
        },
      },
    );
  };

  const handleDownloadPdf = async (materialId: string) => {
    setDownloadError(null);
    setDownloadingPdf(true);
    try {
      const file = await fetchStudentMaterialFile(materialId);
      downloadBase64Pdf(file.filename, file.base64);
    } catch (err) {
      setDownloadError(
        err instanceof ApiError ? err.message : 'Không thể tải xuống tệp PDF lúc này.',
      );
    } finally {
      setDownloadingPdf(false);
    }
  };

  // Reader View when a material is selected
  if (activeMaterialId) {
    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              setActiveMaterialId(null);
              setDownloadError(null);
              setBookmarkActionError(null);
              if (searchParams.has('id')) {
                const next = new URLSearchParams(searchParams);
                next.delete('id');
                setSearchParams(next, { replace: true });
              }
            }}
          >
            <ArrowLeft className="h-4 w-4" strokeWidth={1.6} />
            <span>Quay lại danh sách tài liệu</span>
          </Button>
        </div>

        {detailQuery.isPending ? (
          <div className="space-y-4" role="status" aria-busy="true" aria-label="Đang tải tài liệu">
            <div className="h-28 animate-pulse rounded-[var(--radius-card)] bg-surface-lavender/60" />
            <div className="h-72 animate-pulse rounded-[var(--radius-card)] bg-surface-lavender/40" />
          </div>
        ) : detailQuery.isError ? (
          <div className="space-y-4">
            <LabCallout variant="warning" title="Không thể mở tài liệu" role="alert">
              {detailQuery.error instanceof ApiError
                ? detailQuery.error.message
                : 'Tài liệu không tồn tại hoặc đã được giáo viên gỡ xuất bản.'}
            </LabCallout>
            <div className="flex items-center gap-2">
              <Button type="button" variant="outline" size="sm" onClick={() => void detailQuery.refetch()}>
                <RefreshCw className="h-4 w-4" strokeWidth={1.6} />
                <span>Thử lại</span>
              </Button>
            </div>
          </div>
        ) : (
          (() => {
            const detail = detailQuery.data;
            const kindMeta = KIND_META[detail.kind];
            const KindIcon = kindMeta.Icon;
            const isDetailSaved = savedMaterialIds.has(detail.id);
            const isDetailMutating =
              toggleBookmarkMutation.isPending && pendingBookmarkId === detail.id;

            return (
              <div className="space-y-6">
                {/* Document Header Card */}
                <Card>
                  <CardHeader className="space-y-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant={kindMeta.badgeVariant}>
                        <KindIcon className="h-3.5 w-3.5" strokeWidth={1.6} />
                        <span>{kindMeta.label}</span>
                      </Badge>
                      <Badge variant={gradeBadgeVariant(detail.grade_id)}>
                        Hóa học {detail.grade_id}
                      </Badge>
                      {detail.has_pdf ? (
                        <Badge variant="outline" className="font-mono tabular-nums">
                          <FileText className="h-3.5 w-3.5 text-primary" strokeWidth={1.6} />
                          <span>PDF · {formatFileSize(detail.pdf_size_bytes)}</span>
                        </Badge>
                      ) : null}
                    </div>

                    <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                      <div className="space-y-1.5">
                        <h1 className="text-2xl font-bold tracking-[-0.02em] text-ink">
                          {detail.title}
                        </h1>
                        {detail.summary ? (
                          <p className="max-w-3xl text-sm leading-relaxed text-ink-muted">
                            {detail.summary}
                          </p>
                        ) : null}
                        <div className="flex flex-wrap items-center gap-4 pt-1 text-xs text-ink-muted">
                          <span className="inline-flex items-center gap-1.5">
                            <User className="h-3.5 w-3.5" strokeWidth={1.6} />
                            <span>Biên soạn: {detail.instructor_name}</span>
                          </span>
                          <span className="font-mono tabular-nums">
                            Cập nhật: {new Date(detail.updated_at).toLocaleDateString('vi-VN')}
                          </span>
                        </div>
                      </div>

                      <div className="flex shrink-0 flex-wrap items-center gap-2">
                        <Button
                          type="button"
                          variant={isDetailSaved ? 'secondary' : 'outline'}
                          size="sm"
                          aria-pressed={isDetailSaved}
                          aria-label={
                            isDetailSaved
                              ? `Bỏ lưu tài liệu ${detail.title}`
                              : `Lưu tài liệu ${detail.title}`
                          }
                          disabled={isDetailMutating}
                          onClick={() => handleToggleBookmark(detail.id)}
                          className={cn(
                            isDetailSaved && 'border-primary/45 bg-surface-pink text-primary',
                          )}
                        >
                          {isDetailMutating ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : isDetailSaved ? (
                            <BookmarkCheck className="h-4 w-4" strokeWidth={1.7} />
                          ) : (
                            <Bookmark className="h-4 w-4" strokeWidth={1.6} />
                          )}
                          <span>{isDetailSaved ? 'Đã lưu' : 'Lưu tài liệu'}</span>
                        </Button>

                        {detail.has_pdf ? (
                          <Button
                            type="button"
                            disabled={downloadingPdf}
                            onClick={() => void handleDownloadPdf(detail.id)}
                          >
                            {downloadingPdf ? (
                              <Loader2 className="h-4 w-4 animate-spin" />
                            ) : (
                              <Download className="h-4 w-4" strokeWidth={1.6} />
                            )}
                            <span>Tải tài liệu PDF</span>
                          </Button>
                        ) : null}
                      </div>
                    </div>

                    {bookmarkActionError ? (
                      <LabCallout
                        variant="warning"
                        title="Không thể cập nhật trạng thái lưu tài liệu"
                        role="alert"
                      >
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

                    {downloadError ? (
                      <LabCallout variant="warning" title="Không thể tải tệp PDF" role="alert">
                        {downloadError}
                      </LabCallout>
                    ) : null}
                  </CardHeader>
                </Card>

                {/* Ordered Roadmap Steps */}
                {detail.roadmap_steps.length > 0 ? (
                  <Card>
                    <CardHeader className="border-b border-border pb-4">
                      <CardTitle className="text-lg">Lộ trình học theo từng bước</CardTitle>
                      <CardDescription>
                        Thực hiện tuần tự các bước dưới đây và mở trực tiếp bài học liên kết khi sẵn sàng.
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="p-0">
                      <ol className="divide-y divide-border" role="list">
                        {detail.roadmap_steps.map((step, index) => (
                          <li
                            key={`${step.order_index}-${index}`}
                            className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6"
                          >
                            <div className="flex items-start gap-3.5">
                              <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] border border-border bg-surface-lavender font-mono text-xs font-semibold text-primary tabular-nums">
                                {String(step.order_index || index + 1).padStart(2, '0')}
                              </span>
                              <div className="space-y-1">
                                <h3 className="text-sm font-semibold text-ink sm:text-base">
                                  {step.title}
                                </h3>
                                {step.summary ? (
                                  <p className="text-sm leading-relaxed text-ink-muted">
                                    {step.summary}
                                  </p>
                                ) : null}
                              </div>
                            </div>

                            {step.lesson_slug ? (
                              <Button asChild variant="secondary" size="sm" className="shrink-0">
                                <Link to={`/app/lessons/${step.lesson_slug}`}>
                                  <BookOpen className="h-3.5 w-3.5" strokeWidth={1.6} />
                                  <span>{step.lesson_title || 'Mở bài học'}</span>
                                  <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.6} />
                                </Link>
                              </Button>
                            ) : null}
                          </li>
                        ))}
                      </ol>
                    </CardContent>
                  </Card>
                ) : null}

                {/* Markdown Body */}
                {detail.body_md ? (
                  <Card>
                    <CardContent className="p-5 sm:p-8">
                      <ChemMarkdown content={detail.body_md} />
                    </CardContent>
                  </Card>
                ) : null}

                {/* PDF-only callout */}
                {detail.has_pdf && !detail.body_md && detail.roadmap_steps.length === 0 ? (
                  <LabCallout variant="lavender" title="Tài liệu định dạng PDF">
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                      <p>
                        Tài liệu <strong>{detail.pdf_filename}</strong> (
                        {formatFileSize(detail.pdf_size_bytes)}) đã sẵn sàng để tải về máy và học ngoại tuyến.
                      </p>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={downloadingPdf}
                        onClick={() => void handleDownloadPdf(detail.id)}
                      >
                        {downloadingPdf ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <Download className="h-4 w-4" strokeWidth={1.6} />
                        )}
                        <span>Tải tài liệu PDF</span>
                      </Button>
                    </div>
                  </LabCallout>
                ) : null}
              </div>
            );
          })()
        )}
      </div>
    );
  }

  // Catalog View
  const materials = listQuery.data ?? [];
  const displayedMaterials = onlySaved
    ? materials.filter((item) => savedMaterialIds.has(item.id))
    : materials;
  const hasActiveFilters =
    selectedGrade !== undefined || selectedKind !== undefined || onlySaved;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-ink sm:text-[1.75rem]">
            Lộ trình, giáo trình & đề cương
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            Khám phá lộ trình học theo chương trình THPT, giáo trình biên soạn và đề cương PDF từ các giáo viên Hóa học.
          </p>
        </div>

        {/* Grade Filter */}
        <div
          className="chemora-glass-strong inline-flex flex-wrap rounded-full p-1"
          role="tablist"
          aria-label="Chọn khối lớp"
        >
          <button
            type="button"
            role="tab"
            aria-selected={selectedGrade === undefined}
            onClick={() => setSelectedGrade(undefined)}
            className={cn(
              'min-h-[38px] rounded-full px-3.5 text-sm font-semibold transition-colors',
              selectedGrade === undefined
                ? 'bg-primary text-primary-foreground shadow-xs'
                : 'text-ink-muted hover:text-ink',
            )}
          >
            Tất cả
          </button>
          {GRADES.map((g) => (
            <button
              key={g.id}
              type="button"
              role="tab"
              aria-selected={selectedGrade === g.id}
              onClick={() => setSelectedGrade(g.id)}
              className={cn(
                'min-h-[38px] rounded-full px-3.5 text-sm font-semibold transition-colors',
                selectedGrade === g.id
                  ? 'bg-primary text-primary-foreground shadow-xs'
                  : 'text-ink-muted hover:text-ink',
              )}
            >
              {g.label}
            </button>
          ))}
        </div>
      </div>

      {/* Kind Filter & Saved Filter */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Lọc theo loại tài liệu">
          <button
            type="button"
            aria-pressed={selectedKind === undefined}
            onClick={() => setSelectedKind(undefined)}
            className={cn(
              'min-h-[38px] cursor-pointer rounded-[var(--radius-control)] border px-3.5 text-sm font-medium transition-colors',
              selectedKind === undefined
                ? 'border-primary bg-surface-lavender text-primary'
                : 'border-border bg-surface text-ink-muted hover:text-ink',
            )}
          >
            Tất cả
          </button>
          {(['roadmap', 'curriculum', 'outline'] as const).map((k) => {
            const meta = KIND_META[k];
            const Icon = meta.Icon;
            return (
              <button
                key={k}
                type="button"
                aria-pressed={selectedKind === k}
                onClick={() => setSelectedKind(k)}
                className={cn(
                  'inline-flex min-h-[38px] cursor-pointer items-center gap-2 rounded-[var(--radius-control)] border px-3.5 text-sm font-medium transition-colors',
                  selectedKind === k
                    ? 'border-primary bg-surface-lavender text-primary'
                    : 'border-border bg-surface text-ink-muted hover:text-ink',
                )}
              >
                <Icon className="h-4 w-4" strokeWidth={1.6} />
                <span>{meta.shortLabel}</span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            aria-pressed={onlySaved}
            onClick={() => setOnlySaved((prev) => !prev)}
            className={cn(
              'inline-flex min-h-[38px] cursor-pointer items-center gap-2 rounded-full border px-4 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/35',
              onlySaved
                ? 'border-primary bg-surface-pink text-primary shadow-xs'
                : 'border-border-strong/75 bg-white/80 text-ink-muted hover:border-primary/45 hover:text-ink',
            )}
          >
            {onlySaved ? (
              <BookmarkCheck className="h-4 w-4" strokeWidth={1.7} />
            ) : (
              <Bookmark className="h-4 w-4" strokeWidth={1.7} />
            )}
            <span>
              Chỉ xem tài liệu đã lưu
              {materialBookmarksQuery.isPending ? '' : ` (${savedMaterialIds.size})`}
            </span>
          </button>

          {hasActiveFilters ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                setSelectedGrade(undefined);
                setSelectedKind(undefined);
                setOnlySaved(false);
              }}
            >
              <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.7} />
              <span>Đặt lại</span>
            </Button>
          ) : null}
        </div>
      </div>

      {/* Bookmarks load error (non-blocking) */}
      {materialBookmarksQuery.isError ? (
        <LabCallout variant="warning" title="Chưa tải được danh sách tài liệu đã lưu" role="alert">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p>
              {materialBookmarksQuery.error instanceof ApiError
                ? materialBookmarksQuery.error.message
                : 'Không thể đồng bộ tài liệu đã lưu lúc này. Bạn vẫn có thể xem toàn bộ tài liệu bên dưới.'}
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
      ) : null}

      {/* Bookmark mutation error */}
      {bookmarkActionError ? (
        <LabCallout
          variant="warning"
          title="Không thể cập nhật trạng thái lưu tài liệu"
          role="alert"
        >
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

      {/* Materials Grid */}
      {listQuery.isPending ? (
        <div
          className="grid gap-4 md:grid-cols-2"
          role="status"
          aria-busy="true"
          aria-label="Đang tải tài liệu"
        >
          <div className="h-44 animate-pulse rounded-[var(--radius-card)] bg-surface-lavender/60" />
          <div className="h-44 animate-pulse rounded-[var(--radius-card)] bg-surface-lavender/45" />
        </div>
      ) : listQuery.isError ? (
        <div className="space-y-4">
          <LabCallout variant="warning" title="Không thể tải danh sách tài liệu" role="alert">
            {listQuery.error instanceof ApiError
              ? listQuery.error.message
              : 'Đã xảy ra lỗi khi tải tài liệu.'}
          </LabCallout>
          <Button type="button" variant="outline" size="sm" onClick={() => void listQuery.refetch()}>
            <RefreshCw className="h-4 w-4" strokeWidth={1.6} />
            <span>Thử lại</span>
          </Button>
        </div>
      ) : displayedMaterials.length === 0 ? (
        <EmptyState
          icon={onlySaved ? Bookmark : BookMarked}
          title={
            onlySaved && savedMaterialIds.size === 0
              ? 'Bạn chưa lưu tài liệu nào'
              : onlySaved
                ? 'Không có tài liệu đã lưu trong bộ lọc này'
                : 'Chưa có tài liệu nào phù hợp'
          }
          description={
            onlySaved && savedMaterialIds.size === 0
              ? 'Nhấn nút "Lưu tài liệu" ở mỗi thẻ tài liệu để ghim lại những lộ trình, giáo trình và đề cương cần ôn tập.'
              : onlySaved
                ? 'Tài liệu bạn đã lưu nằm ở khối lớp hoặc phân loại khác. Hãy đặt lại bộ lọc để xem toàn bộ.'
                : 'Các giáo viên chưa xuất bản tài liệu ở bộ lọc này. Bạn hãy thử chọn khối lớp khác hoặc chuyển sang xem tất cả.'
          }
          action={
            hasActiveFilters ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setSelectedGrade(undefined);
                  setSelectedKind(undefined);
                  setOnlySaved(false);
                }}
              >
                Xem tất cả tài liệu
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {displayedMaterials.map((item) => {
            const meta = KIND_META[item.kind];
            const KindIcon = meta.Icon;
            const isSaved = savedMaterialIds.has(item.id);
            const isMutatingThis =
              toggleBookmarkMutation.isPending && pendingBookmarkId === item.id;

            return (
              <Card
                key={item.id}
                className={cn(
                  'flex flex-col justify-between transition-colors hover:border-border-strong',
                  isSaved && 'border-primary/35',
                )}
              >
                <CardHeader className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant={meta.badgeVariant}>
                        <KindIcon className="h-3.5 w-3.5" strokeWidth={1.6} />
                        <span>{meta.label}</span>
                      </Badge>
                      <Badge variant={gradeBadgeVariant(item.grade_id)}>
                        Hóa học {item.grade_id}
                      </Badge>
                      {item.has_pdf ? (
                        <Badge variant="outline" className="font-mono tabular-nums">
                          <FileText className="h-3.5 w-3.5 text-primary" strokeWidth={1.6} />
                          <span>PDF · {formatFileSize(item.pdf_size_bytes)}</span>
                        </Badge>
                      ) : null}
                      {item.roadmap_step_count > 0 ? (
                        <Badge variant="outline" className="font-mono tabular-nums">
                          {item.roadmap_step_count} bước
                        </Badge>
                      ) : null}
                    </div>

                    <Button
                      type="button"
                      variant={isSaved ? 'secondary' : 'outline'}
                      size="sm"
                      aria-pressed={isSaved}
                      aria-label={
                        isSaved
                          ? `Bỏ lưu tài liệu ${item.title}`
                          : `Lưu tài liệu ${item.title}`
                      }
                      disabled={isMutatingThis}
                      onClick={() => handleToggleBookmark(item.id)}
                      className={cn(
                        'shrink-0',
                        isSaved && 'border-primary/45 bg-surface-pink text-primary',
                      )}
                    >
                      {isMutatingThis ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : isSaved ? (
                        <BookmarkCheck className="h-3.5 w-3.5" strokeWidth={1.8} />
                      ) : (
                        <Bookmark className="h-3.5 w-3.5" strokeWidth={1.7} />
                      )}
                      <span>{isSaved ? 'Đã lưu' : 'Lưu tài liệu'}</span>
                    </Button>
                  </div>

                  <div className="space-y-1.5">
                    <CardTitle className="text-lg">{item.title}</CardTitle>
                    {item.summary ? (
                      <CardDescription className="line-clamp-3">{item.summary}</CardDescription>
                    ) : null}
                  </div>
                </CardHeader>

                <CardContent className="flex items-center justify-between gap-3 border-t border-border pt-4">
                  <span className="inline-flex min-w-0 items-center gap-1.5 text-xs text-ink-muted">
                    <User className="h-3.5 w-3.5 shrink-0" strokeWidth={1.6} />
                    <span className="truncate">{item.instructor_name}</span>
                  </span>

                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      setDownloadError(null);
                      setBookmarkActionError(null);
                      setActiveMaterialId(item.id);
                    }}
                  >
                    <span>Xem chi tiết</span>
                    <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.6} />
                  </Button>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default MaterialsPage;
