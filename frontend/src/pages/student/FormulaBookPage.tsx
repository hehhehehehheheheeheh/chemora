import { useMemo, useState } from 'react';
import {
  BookOpen,
  Bookmark,
  BookmarkCheck,
  ChevronDown,
  ChevronUp,
  ClipboardCheck,
  FlaskConical,
  Loader2,
  RefreshCw,
  RotateCcw,
  Search,
  X,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { useStudentBookmarks, useToggleStudentBookmark } from '@/api/bookmarks.api';
import { ApiError } from '@/api/httpClient';
import { ChemFormula } from '@/components/chemistry/ChemFormula';
import { ChemMarkdown } from '@/components/chemistry/ChemMarkdown';
import { LabCallout } from '@/components/chemistry/LabCallout';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  CHEMISTRY_FORMULAS,
  filterFormulas,
  getTopicsForGrade,
  type ChemistryFormula,
  type FormulaGradeId,
} from '@/data/formulas';
import { cn } from '@/lib/utils';

type GradeFilter = FormulaGradeId | 'all';

const GRADE_OPTIONS: ReadonlyArray<{ value: GradeFilter; label: string }> = [
  { value: 'all', label: 'Tất cả' },
  { value: 10, label: 'Hóa 10' },
  { value: 11, label: 'Hóa 11' },
  { value: 12, label: 'Hóa 12' },
];

function gradeBadgeVariant(gradeId: FormulaGradeId): 'grade10' | 'grade11' | 'grade12' {
  if (gradeId === 10) return 'grade10';
  if (gradeId === 11) return 'grade11';
  return 'grade12';
}

export function FormulaBookPage() {
  const [selectedGrade, setSelectedGrade] = useState<GradeFilter>('all');
  const [selectedTopic, setSelectedTopic] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [onlySaved, setOnlySaved] = useState(false);
  const [expandedExamples, setExpandedExamples] = useState<Record<string, boolean>>({});
  const [bookmarkActionError, setBookmarkActionError] = useState<string | null>(null);
  const [pendingFormulaId, setPendingFormulaId] = useState<string | null>(null);

  const bookmarksQuery = useStudentBookmarks('formula');
  const toggleBookmarkMutation = useToggleStudentBookmark();

  const savedFormulaIds = useMemo(() => {
    const ids = new Set<string>();
    for (const item of bookmarksQuery.data?.items ?? []) {
      if (item.kind === 'formula') {
        ids.add(item.resource_id);
      }
    }
    return ids;
  }, [bookmarksQuery.data]);

  const availableTopics = useMemo(
    () => getTopicsForGrade(CHEMISTRY_FORMULAS, selectedGrade),
    [selectedGrade],
  );

  const effectiveTopic =
    selectedTopic !== 'all' && availableTopics.includes(selectedTopic) ? selectedTopic : 'all';

  const filteredFormulas = useMemo(
    () =>
      filterFormulas(CHEMISTRY_FORMULAS, {
        grade: selectedGrade,
        topic: effectiveTopic,
        query: searchQuery,
        savedIds: savedFormulaIds,
        onlySaved,
      }),
    [selectedGrade, effectiveTopic, searchQuery, savedFormulaIds, onlySaved],
  );

  const hasActiveFilters =
    selectedGrade !== 'all' ||
    effectiveTopic !== 'all' ||
    searchQuery.trim().length > 0 ||
    onlySaved;

  const handleGradeChange = (grade: GradeFilter) => {
    setSelectedGrade(grade);
    if (selectedTopic !== 'all') {
      const nextTopics = getTopicsForGrade(CHEMISTRY_FORMULAS, grade);
      if (!nextTopics.includes(selectedTopic)) {
        setSelectedTopic('all');
      }
    }
  };

  const handleResetFilters = () => {
    setSelectedGrade('all');
    setSelectedTopic('all');
    setSearchQuery('');
    setOnlySaved(false);
  };

  const handleToggleExample = (formulaId: string) => {
    setExpandedExamples((prev) => ({
      ...prev,
      [formulaId]: !prev[formulaId],
    }));
  };

  const handleToggleBookmark = (formula: ChemistryFormula) => {
    const currentlySaved = savedFormulaIds.has(formula.id);
    setBookmarkActionError(null);
    setPendingFormulaId(formula.id);

    toggleBookmarkMutation.mutate(
      {
        kind: 'formula',
        resourceId: formula.id,
        currentlySaved,
      },
      {
        onError: (err) => {
          setBookmarkActionError(
            err instanceof ApiError
              ? err.message
              : 'Không thể cập nhật trạng thái lưu công thức. Vui lòng thử lại.',
          );
        },
        onSettled: () => {
          setPendingFormulaId((current) => (current === formula.id ? null : current));
        },
      },
    );
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="pink">
              <FlaskConical className="h-3.5 w-3.5" strokeWidth={1.6} />
              <span>Chuẩn GDPT 2018 · Lớp 10–12</span>
            </Badge>
            <Badge variant="outline" className="font-mono tabular-nums">
              {CHEMISTRY_FORMULAS.length} công thức trọng tâm
            </Badge>
          </div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-ink sm:text-[1.75rem]">
            Sổ tay công thức Hóa học THPT
          </h1>
          <p className="max-w-3xl text-sm leading-relaxed text-ink-muted">
            Tra cứu nhanh công thức, ký hiệu đại lượng, điều kiện áp dụng và ví dụ minh họa cho cả
            3 khối lớp. Đánh dấu những công thức cần ghi nhớ để ôn tập trước giờ kiểm tra.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Badge variant="lavender" className="py-1.5 font-mono tabular-nums">
            <BookmarkCheck className="h-3.5 w-3.5 text-primary" strokeWidth={1.7} />
            <span>Đã lưu: {savedFormulaIds.size}</span>
          </Badge>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <Card glass>
        <CardContent className="p-4 sm:p-5">
          <search aria-label="Tìm kiếm và lọc công thức Hóa học" className="space-y-4">
            <div className="grid gap-4 md:grid-cols-12">
              {/* Search input */}
              <div className="space-y-1.5 md:col-span-7">
                <Label htmlFor="formula-search-input">Tìm kiếm công thức</Label>
                <div className="relative">
                  <Search
                    className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-ink-muted"
                    strokeWidth={1.7}
                  />
                  <Input
                    id="formula-search-input"
                    type="search"
                    value={searchQuery}
                    onChange={(event) => setSearchQuery(event.target.value)}
                    placeholder="Nhập tên công thức, ký hiệu hoặc từ khóa (vd: nồng độ mol, Faraday, đkc)..."
                    className="pr-10 pl-10"
                  />
                  {searchQuery ? (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      aria-label="Xóa từ khóa tìm kiếm"
                      className="absolute top-1/2 right-2.5 inline-flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full text-ink-muted transition-colors hover:bg-surface-pastel hover:text-ink"
                    >
                      <X className="h-4 w-4" strokeWidth={1.7} />
                    </button>
                  ) : null}
                </div>
              </div>

              {/* Topic dropdown */}
              <div className="space-y-1.5 md:col-span-5">
                <Label htmlFor="formula-topic-select">Chuyên đề</Label>
                <select
                  id="formula-topic-select"
                  value={effectiveTopic}
                  onChange={(event) => setSelectedTopic(event.target.value)}
                  className="flex h-11 w-full rounded-[var(--radius-control)] border border-border-strong/85 bg-surface px-3.5 py-2 text-sm text-ink transition-[border-color,box-shadow,background-color] duration-150 focus-visible:border-primary focus-visible:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/20 sm:h-10"
                >
                  <option value="all">Tất cả chuyên đề ({availableTopics.length})</option>
                  {availableTopics.map((topic) => (
                    <option key={topic} value={topic}>
                      {topic}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Grade pills + Saved toggle */}
            <div className="flex flex-col gap-3 border-t border-border/70 pt-3.5 sm:flex-row sm:items-center sm:justify-between">
              <div
                className="flex flex-wrap items-center gap-2"
                role="group"
                aria-label="Lọc công thức theo khối lớp"
              >
                {GRADE_OPTIONS.map((option) => {
                  const active = selectedGrade === option.value;
                  return (
                    <button
                      key={String(option.value)}
                      type="button"
                      aria-pressed={active}
                      onClick={() => handleGradeChange(option.value)}
                      className={cn(
                        'min-h-[38px] cursor-pointer rounded-full border px-4 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/35',
                        active
                          ? 'border-primary bg-primary text-primary-foreground shadow-xs'
                          : 'border-border-strong/75 bg-white/80 text-ink-muted hover:border-primary/45 hover:text-ink',
                      )}
                    >
                      {option.label}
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
                  <span>Chỉ xem công thức đã lưu ({savedFormulaIds.size})</span>
                </button>

                {hasActiveFilters ? (
                  <Button type="button" variant="ghost" size="sm" onClick={handleResetFilters}>
                    <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.7} />
                    <span>Đặt lại</span>
                  </Button>
                ) : null}
              </div>
            </div>
          </search>
        </CardContent>
      </Card>

      {/* Bookmarks load error (non-blocking) */}
      {bookmarksQuery.isError ? (
        <LabCallout variant="warning" title="Chưa tải được danh sách công thức đã lưu" role="alert">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p>
              {bookmarksQuery.error instanceof ApiError
                ? bookmarksQuery.error.message
                : 'Không thể đồng bộ dấu trang cá nhân lúc này. Bạn vẫn có thể tra cứu toàn bộ công thức bên dưới.'}
            </p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="shrink-0"
              onClick={() => void bookmarksQuery.refetch()}
            >
              <RefreshCw className="h-3.5 w-3.5" strokeWidth={1.6} />
              <span>Thử lại</span>
            </Button>
          </div>
        </LabCallout>
      ) : null}

      {/* Bookmark mutation error */}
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

      {/* Results count summary */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted">
        <p role="status" aria-live="polite">
          Hiển thị <strong className="font-mono text-ink tabular-nums">{filteredFormulas.length}</strong> /{' '}
          <span className="font-mono tabular-nums">{CHEMISTRY_FORMULAS.length}</span> công thức
        </p>
        {bookmarksQuery.isPending ? (
          <span className="inline-flex items-center gap-1.5">
            <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" />
            <span>Đang đồng bộ công thức đã lưu...</span>
          </span>
        ) : null}
      </div>

      {/* Formula Cards Grid */}
      {filteredFormulas.length === 0 ? (
        <EmptyState
          icon={onlySaved ? Bookmark : FlaskConical}
          title={
            onlySaved && savedFormulaIds.size === 0
              ? 'Bạn chưa lưu công thức nào'
              : 'Không tìm thấy công thức phù hợp'
          }
          description={
            onlySaved && savedFormulaIds.size === 0
              ? 'Nhấn nút "Lưu" ở góc trên mỗi thẻ công thức để ghim lại những công thức quan trọng cần ôn tập.'
              : 'Thử điều chỉnh từ khóa tìm kiếm, chọn lại khối lớp hoặc chuyên đề để xem đầy đủ sổ tay.'
          }
          action={
            hasActiveFilters ? (
              <Button type="button" variant="outline" size="sm" onClick={handleResetFilters}>
                <RotateCcw className="h-4 w-4" strokeWidth={1.6} />
                <span>Xem tất cả công thức</span>
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="grid gap-5 lg:grid-cols-2">
          {filteredFormulas.map((formula) => {
            const isSaved = savedFormulaIds.has(formula.id);
            const isMutatingThis =
              toggleBookmarkMutation.isPending && pendingFormulaId === formula.id;
            const isExampleOpen = Boolean(expandedExamples[formula.id]);
            const examplePanelId = `formula-example-${formula.id}`;

            return (
              <Card
                key={formula.id}
                className={cn(
                  'flex flex-col justify-between transition-colors hover:border-border-strong',
                  isSaved && 'border-primary/35',
                )}
              >
                <div className="flex flex-1 flex-col">
                  <CardHeader className="space-y-3 pb-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant={gradeBadgeVariant(formula.grade_id)}>
                          Hóa học {formula.grade_id}
                        </Badge>
                        <Badge variant="lavender">{formula.topic}</Badge>
                      </div>

                      <Button
                        type="button"
                        variant={isSaved ? 'secondary' : 'outline'}
                        size="sm"
                        aria-pressed={isSaved}
                        aria-label={
                          isSaved
                            ? `Bỏ lưu công thức ${formula.title}`
                            : `Lưu công thức ${formula.title}`
                        }
                        disabled={isMutatingThis}
                        onClick={() => handleToggleBookmark(formula)}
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
                        <span>{isSaved ? 'Đã lưu' : 'Lưu'}</span>
                      </Button>
                    </div>

                    <CardTitle className="text-lg">{formula.title}</CardTitle>
                  </CardHeader>

                  <CardContent className="flex flex-1 flex-col space-y-4">
                    {/* Prominent Formula Display */}
                    <div className="overflow-x-auto rounded-[var(--radius-control)] border border-border-strong/65 bg-surface-pastel/45 px-4 py-3.5 text-center">
                      <ChemFormula formula={formula.formula_latex} displayMode />
                    </div>

                    {/* Symbols & Units Table */}
                    <div className="overflow-x-auto rounded-[var(--radius-control)] border border-border">
                      <table className="w-full border-collapse text-left text-xs sm:text-sm">
                        <thead>
                          <tr className="border-b border-border bg-surface-pastel/55 text-ink-muted">
                            <th scope="col" className="px-3 py-2 font-semibold">
                              Ký hiệu
                            </th>
                            <th scope="col" className="px-3 py-2 font-semibold">
                              Ý nghĩa
                            </th>
                            <th scope="col" className="px-3 py-2 font-semibold whitespace-nowrap">
                              Đơn vị
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border/75 bg-white/75">
                          {formula.symbols.map((item) => (
                            <tr key={`${formula.id}-${item.symbol}`}>
                              <td className="px-3 py-2 align-top font-medium text-ink whitespace-nowrap">
                                <ChemFormula formula={item.symbol} />
                              </td>
                              <td className="px-3 py-2 align-top text-ink-body">
                                <ChemMarkdown content={item.meaning} className="space-y-0 text-xs sm:text-sm" />
                              </td>
                              <td className="px-3 py-2 align-top font-mono text-xs text-ink-muted whitespace-nowrap">
                                {item.unit}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    {/* Conditions Callout */}
                    <LabCallout variant="lavender" title="Điều kiện áp dụng" className="p-3.5 sm:p-4">
                      <ChemMarkdown content={formula.conditions} className="space-y-1 text-xs sm:text-sm" />
                    </LabCallout>

                    {/* Expandable Worked Example */}
                    <div className="rounded-[var(--radius-control)] border border-border/80 bg-white/70">
                      <button
                        type="button"
                        aria-expanded={isExampleOpen}
                        aria-controls={examplePanelId}
                        onClick={() => handleToggleExample(formula.id)}
                        className="flex min-h-[42px] w-full cursor-pointer items-center justify-between gap-2 px-3.5 py-2.5 text-left text-sm font-semibold text-ink transition-colors hover:bg-surface-pastel/45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30"
                      >
                        <span>Ví dụ áp dụng có lời giải</span>
                        {isExampleOpen ? (
                          <ChevronUp className="h-4 w-4 text-primary" strokeWidth={1.7} />
                        ) : (
                          <ChevronDown className="h-4 w-4 text-ink-muted" strokeWidth={1.7} />
                        )}
                      </button>

                      {isExampleOpen ? (
                        <div
                          id={examplePanelId}
                          className="border-t border-border/75 bg-surface-pink/30 px-3.5 py-3 text-sm"
                        >
                          <ChemMarkdown content={formula.example_md} />
                        </div>
                      ) : null}
                    </div>
                  </CardContent>
                </div>

                {/* Real Study Links */}
                <CardFooter className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-border pt-4">
                  <Button asChild variant="secondary" size="sm">
                    <Link to={`/app/learn?grade=${formula.grade_id}`}>
                      <BookOpen className="h-3.5 w-3.5" strokeWidth={1.6} />
                      <span>Học bài Hóa {formula.grade_id}</span>
                    </Link>
                  </Button>
                  <Button asChild variant="outline" size="sm">
                    <Link to={`/app/exams?grade=${formula.grade_id}`}>
                      <ClipboardCheck className="h-3.5 w-3.5" strokeWidth={1.6} />
                      <span>Luyện đề Hóa {formula.grade_id}</span>
                    </Link>
                  </Button>
                </CardFooter>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default FormulaBookPage;
