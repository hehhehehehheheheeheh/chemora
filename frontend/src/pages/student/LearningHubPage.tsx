import { useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Apple,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Droplets,
  FlaskConical,
  HelpCircle,
  Leaf,
  RefreshCw,
  Search,
  Shield,
  Sparkles,
} from 'lucide-react';
import { Link, useOutletContext, useSearchParams } from 'react-router-dom';
import { ApiError } from '@/api/httpClient';
import type { StudentUser } from '@/api/studentAuth.api';
import { type LessonKind, fetchStudentGradeChapters } from '@/api/studentLearning.api';
import { ChemFormula } from '@/components/chemistry/ChemFormula';
import { ElementIndexIcon } from '@/components/chemistry/ElementIndexIcon';
import { LabCallout } from '@/components/chemistry/LabCallout';
import { LabProgress } from '@/components/chemistry/LabProgress';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Input } from '@/components/ui/input';
import {
  EVERYDAY_CHEMISTRY_CASES,
  type EverydayCaseIcon,
  type EverydayGradeId,
  filterEverydayChemistryCases,
} from '@/data/everydayChemistry';
import { cn } from '@/lib/utils';

const GRADES = [
  { id: 10 as EverydayGradeId, label: 'Hóa học 10', tone: 'grade10' as const, badge: 'grade10' as const },
  { id: 11 as EverydayGradeId, label: 'Hóa học 11', tone: 'lavender' as const, badge: 'grade11' as const },
  { id: 12 as EverydayGradeId, label: 'Hóa học 12', tone: 'pink' as const, badge: 'grade12' as const },
] as const;

function parseGradeParam(raw: string | null, fallback: number | null): EverydayGradeId {
  const n = Number(raw);
  if (n === 10 || n === 11 || n === 12) return n;
  if (fallback === 10 || fallback === 11 || fallback === 12) return fallback;
  return 10;
}

function parseKindParam(raw: string | null): LessonKind {
  return raw === 'everyday' ? 'everyday' : 'curriculum';
}

function renderCaseIcon(icon: EverydayCaseIcon) {
  switch (icon) {
    case 'shield':
      return <Shield className="h-5 w-5 text-primary" strokeWidth={1.6} />;
    case 'droplets':
      return <Droplets className="h-5 w-5 text-primary" strokeWidth={1.6} />;
    case 'flask':
      return <FlaskConical className="h-5 w-5 text-primary" strokeWidth={1.6} />;
    case 'apple':
      return <Apple className="h-5 w-5 text-primary" strokeWidth={1.6} />;
    case 'leaf':
      return <Leaf className="h-5 w-5 text-primary" strokeWidth={1.6} />;
    case 'sparkles':
    default:
      return <Sparkles className="h-5 w-5 text-primary" strokeWidth={1.6} />;
  }
}

export function LearningHubPage() {
  const { student } = useOutletContext<{ student: StudentUser }>();
  const [searchParams, setSearchParams] = useSearchParams();

  const [selectedGrade, setSelectedGrade] = useState<EverydayGradeId>(() =>
    parseGradeParam(searchParams.get('grade'), student.grade_id),
  );
  const [activeKind, setActiveKind] = useState<LessonKind>(() =>
    parseKindParam(searchParams.get('kind')),
  );
  const [everydayScope, setEverydayScope] = useState<'grade' | 'all'>('grade');
  const [everydaySearch, setEverydaySearch] = useState('');
  const [expandedCaseIds, setExpandedCaseIds] = useState<Record<string, boolean>>({});

  // Sync state when navigating via deep links such as /app/learn?grade=11&kind=everyday
  useEffect(() => {
    const rawGrade = searchParams.get('grade');
    if (rawGrade) {
      const nextGrade = parseGradeParam(rawGrade, student.grade_id);
      setSelectedGrade(nextGrade);
    }
    const nextKind = parseKindParam(searchParams.get('kind'));
    setActiveKind(nextKind);
  }, [searchParams, student.grade_id]);

  const handleSelectGrade = (grade: EverydayGradeId) => {
    setSelectedGrade(grade);
    const next = new URLSearchParams(searchParams);
    next.set('grade', String(grade));
    if (activeKind === 'everyday') {
      next.set('kind', 'everyday');
    } else {
      next.delete('kind');
    }
    setSearchParams(next, { replace: true });
  };

  const handleSelectKind = (kind: LessonKind) => {
    setActiveKind(kind);
    const next = new URLSearchParams(searchParams);
    next.set('grade', String(selectedGrade));
    if (kind === 'everyday') {
      next.set('kind', 'everyday');
    } else {
      next.delete('kind');
    }
    setSearchParams(next, { replace: true });
  };

  const chaptersQuery = useQuery({
    queryKey: ['student', 'chapters', selectedGrade, activeKind],
    queryFn: () => fetchStudentGradeChapters(selectedGrade, activeKind),
  });

  const activeGradeMeta = GRADES.find((g) => g.id === selectedGrade) ?? GRADES[0];

  const curatedCases = useMemo(
    () =>
      filterEverydayChemistryCases(EVERYDAY_CHEMISTRY_CASES, {
        grade: everydayScope === 'all' ? 'all' : selectedGrade,
        query: everydaySearch,
      }),
    [everydayScope, selectedGrade, everydaySearch],
  );

  const teacherEverydayLessons = useMemo(() => {
    if (activeKind !== 'everyday' || !chaptersQuery.data) return [];
    return chaptersQuery.data.flatMap((chapter) =>
      chapter.lessons.map((lesson) => ({
        ...lesson,
        chapter_title: chapter.title,
        chapter_order_index: chapter.order_index,
        chapter_symbol: chapter.symbol,
      })),
    );
  }, [activeKind, chaptersQuery.data]);

  const toggleDiscoveryAnswer = (caseId: string) => {
    setExpandedCaseIds((prev) => ({
      ...prev,
      [caseId]: !prev[caseId],
    }));
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-ink sm:text-[1.75rem]">
            Thư viện học liệu
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            Chọn khối lớp để học bài theo lộ trình chương trình THPT hoặc khám phá Hóa học đời sống.
          </p>
        </div>

        {/* Grade Switcher */}
        <div
          className="chemora-glass-strong inline-flex rounded-full p-1"
          role="tablist"
          aria-label="Chọn khối lớp"
        >
          {GRADES.map((g) => (
            <button
              key={g.id}
              type="button"
              role="tab"
              aria-selected={selectedGrade === g.id}
              onClick={() => handleSelectGrade(g.id)}
              className={cn(
                'min-h-[40px] rounded-full px-4 text-sm font-semibold transition-colors',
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

      {/* Mode Tabs: Curriculum vs Everyday Chemistry */}
      <div
        className="flex flex-wrap items-center gap-2 border-b border-border pb-3"
        role="tablist"
        aria-label="Chọn chuyên mục học liệu"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeKind === 'curriculum'}
          onClick={() => handleSelectKind('curriculum')}
          className={cn(
            'inline-flex min-h-[40px] items-center gap-2 rounded-full border px-4 text-sm font-semibold transition-colors',
            activeKind === 'curriculum'
              ? 'border-primary bg-primary text-primary-foreground shadow-xs'
              : 'border-border bg-surface text-ink-muted hover:border-border-strong hover:text-ink',
          )}
        >
          <BookOpen className="h-4 w-4" strokeWidth={1.7} />
          <span>Bài học chương trình</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeKind === 'everyday'}
          onClick={() => handleSelectKind('everyday')}
          className={cn(
            'inline-flex min-h-[40px] items-center gap-2 rounded-full border px-4 text-sm font-semibold transition-colors',
            activeKind === 'everyday'
              ? 'border-primary bg-primary text-primary-foreground shadow-xs'
              : 'border-border bg-surface text-ink-muted hover:border-border-strong hover:text-ink',
          )}
        >
          <Sparkles className="h-4 w-4" strokeWidth={1.7} />
          <span>Hóa học đời sống</span>
        </button>
      </div>

      {activeKind === 'curriculum' ? (
        chaptersQuery.isPending ? (
          <div className="space-y-4" role="status" aria-busy="true" aria-label="Đang tải học liệu">
            <div className="h-36 animate-pulse rounded-[var(--radius-card)] bg-surface-lavender/60" />
            <div className="h-36 animate-pulse rounded-[var(--radius-card)] bg-surface-lavender/50" />
          </div>
        ) : chaptersQuery.isError ? (
          <div className="space-y-4">
            <LabCallout variant="warning" title="Không thể tải danh sách chương" role="alert">
              {chaptersQuery.error instanceof ApiError
                ? chaptersQuery.error.message
                : 'Đã có lỗi khi tải học liệu.'}
            </LabCallout>
            <Button variant="outline" onClick={() => void chaptersQuery.refetch()}>
              <RefreshCw className="h-4 w-4" strokeWidth={1.6} />
              <span>Thử lại</span>
            </Button>
          </div>
        ) : chaptersQuery.data.length === 0 ? (
          <EmptyState
            icon={BookOpen}
            title={`Chưa có bài học chương trình nào cho ${activeGradeMeta.label}`}
            description="Giáo viên chưa xuất bản bài học chương trình nào ở khối lớp này. Bạn có thể chuyển sang tab Hóa học đời sống hoặc khối lớp khác."
          />
        ) : (
          <div className="space-y-5">
            {chaptersQuery.data.map((chapter) => (
              <Card key={chapter.id}>
                <CardHeader className="border-b border-border pb-4">
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                    <div className="flex items-start gap-3.5">
                      <ElementIndexIcon
                        index={chapter.order_index}
                        symbol={chapter.symbol || 'Ch'}
                        tone={activeGradeMeta.tone}
                      />
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge variant={activeGradeMeta.badge}>
                            Chương {String(chapter.order_index).padStart(2, '0')}
                          </Badge>
                          <span className="font-mono text-xs text-ink-muted tabular-nums">
                            {chapter.total_lessons} bài học
                          </span>
                        </div>
                        <CardTitle className="text-lg">{chapter.title}</CardTitle>
                        {chapter.description ? (
                          <CardDescription>{chapter.description}</CardDescription>
                        ) : null}
                      </div>
                    </div>
                    <div className="w-full sm:w-52">
                      <LabProgress
                        completed={chapter.completed_lessons}
                        total={chapter.total_lessons}
                        label="Hoàn thành chương"
                      />
                    </div>
                  </div>
                </CardHeader>

                <CardContent className="p-0">
                  {chapter.lessons.length === 0 ? (
                    <p className="px-6 py-5 text-sm text-ink-muted">
                      Chương này hiện chưa có bài học đã xuất bản.
                    </p>
                  ) : (
                    <ul className="divide-y divide-border" role="list">
                      {chapter.lessons.map((lesson) => (
                        <li key={lesson.id}>
                          <Link
                            to={`/app/lessons/${lesson.slug}`}
                            className="flex flex-col gap-2 px-5 py-4 transition-colors hover:bg-surface-lavender/40 sm:flex-row sm:items-center sm:justify-between sm:px-6"
                          >
                            <div className="flex items-start gap-3">
                              <span className="mt-0.5 font-mono text-xs font-medium text-ink-muted tabular-nums">
                                {String(lesson.order_index).padStart(2, '0')}
                              </span>
                              <div className="space-y-0.5">
                                <p className="text-sm font-semibold text-ink">{lesson.title}</p>
                                {lesson.summary ? (
                                  <p className="line-clamp-1 text-xs text-ink-muted">
                                    {lesson.summary}
                                  </p>
                                ) : null}
                              </div>
                            </div>

                            <div className="flex items-center gap-3 pl-7 sm:pl-0">
                              <span className="inline-flex items-center gap-1 font-mono text-xs text-ink-muted tabular-nums">
                                <Clock className="h-3.5 w-3.5" strokeWidth={1.6} />
                                <span>{lesson.estimated_minutes}p</span>
                              </span>
                              {lesson.progress_status === 'completed' ? (
                                <Badge variant="success">
                                  <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={1.6} />
                                  <span>Đã xong</span>
                                </Badge>
                              ) : lesson.progress_status === 'in_progress' ? (
                                <Badge variant="lavender">Đang đọc</Badge>
                              ) : null}
                              <ArrowRight className="h-4 w-4 text-ink-muted" strokeWidth={1.6} />
                            </div>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        )
      ) : (
        <div className="space-y-8">
          {/* Teacher-Published Everyday Chemistry Lessons */}
          {chaptersQuery.isPending ? (
            <div
              className="h-28 animate-pulse rounded-[var(--radius-card)] bg-surface-lavender/50"
              role="status"
              aria-busy="true"
              aria-label="Đang tải bài học Hóa học đời sống"
            />
          ) : chaptersQuery.isError ? (
            <LabCallout variant="warning" title="Không thể tải bài giảng Hóa học đời sống" role="alert">
              {chaptersQuery.error instanceof ApiError
                ? chaptersQuery.error.message
                : 'Đã có lỗi khi tải bài học từ giáo viên. Các tình huống khám phá bên dưới vẫn sẵn sàng để bạn đọc.'}
            </LabCallout>
          ) : teacherEverydayLessons.length > 0 ? (
            <section aria-labelledby="teacher-everyday-heading" className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2
                    id="teacher-everyday-heading"
                    className="font-display text-lg font-bold tracking-tight text-ink"
                  >
                    Bài giảng Hóa học đời sống ({activeGradeMeta.label})
                  </h2>
                  <p className="text-xs text-ink-muted">
                    Các bài đọc ứng dụng thực tiễn do giáo viên biên soạn và xuất bản cho khối lớp này.
                  </p>
                </div>
                <Badge variant="pink">
                  <Sparkles className="h-3.5 w-3.5" strokeWidth={1.7} />
                  <span>{teacherEverydayLessons.length} bài đọc</span>
                </Badge>
              </div>

              <Card>
                <CardContent className="p-0">
                  <ul className="divide-y divide-border" role="list">
                    {teacherEverydayLessons.map((lesson) => (
                      <li key={lesson.id}>
                        <Link
                          to={`/app/lessons/${lesson.slug}`}
                          className="flex flex-col gap-2 px-5 py-4 transition-colors hover:bg-surface-lavender/40 sm:flex-row sm:items-center sm:justify-between sm:px-6"
                        >
                          <div className="flex items-start gap-3">
                            <ElementIndexIcon
                              index={lesson.chapter_order_index}
                              symbol={lesson.chapter_symbol || 'ĐS'}
                              tone={activeGradeMeta.tone}
                              className="h-9 w-9 shrink-0"
                            />
                            <div className="space-y-1">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <p className="text-sm font-semibold text-ink">{lesson.title}</p>
                                <Badge variant="pink">Hóa học đời sống</Badge>
                              </div>
                              <p className="text-xs text-ink-muted">
                                {lesson.chapter_title}
                                {lesson.summary ? ` · ${lesson.summary}` : ''}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-3 pl-12 sm:pl-0">
                            <span className="inline-flex items-center gap-1 font-mono text-xs text-ink-muted tabular-nums">
                              <Clock className="h-3.5 w-3.5" strokeWidth={1.6} />
                              <span>{lesson.estimated_minutes}p</span>
                            </span>
                            {lesson.progress_status === 'completed' ? (
                              <Badge variant="success">
                                <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={1.6} />
                                <span>Đã xong</span>
                              </Badge>
                            ) : lesson.progress_status === 'in_progress' ? (
                              <Badge variant="lavender">Đang đọc</Badge>
                            ) : null}
                            <ArrowRight className="h-4 w-4 text-ink-muted" strokeWidth={1.6} />
                          </div>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
            </section>
          ) : null}

          {/* Curated Discovery Cards: Khám phá Hóa học đời sống */}
          <section aria-labelledby="curated-everyday-heading" className="space-y-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <h2
                  id="curated-everyday-heading"
                  className="font-display text-lg font-bold tracking-tight text-ink sm:text-xl"
                >
                  Khám phá Hóa học đời sống
                </h2>
                <p className="mt-0.5 text-sm text-ink-muted">
                  Giải mã các hiện tượng quen thuộc quanh ta bằng phản ứng và kiến thức Hóa học THPT chuẩn xác, an toàn.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex rounded-full border border-border bg-surface p-0.5 text-xs">
                  <button
                    type="button"
                    aria-pressed={everydayScope === 'grade'}
                    onClick={() => setEverydayScope('grade')}
                    className={cn(
                      'rounded-full px-3 py-1.5 font-semibold transition-colors',
                      everydayScope === 'grade'
                        ? 'bg-primary text-primary-foreground'
                        : 'text-ink-muted hover:text-ink',
                    )}
                  >
                    Theo {activeGradeMeta.label}
                  </button>
                  <button
                    type="button"
                    aria-pressed={everydayScope === 'all'}
                    onClick={() => setEverydayScope('all')}
                    className={cn(
                      'rounded-full px-3 py-1.5 font-semibold transition-colors',
                      everydayScope === 'all'
                        ? 'bg-primary text-primary-foreground'
                        : 'text-ink-muted hover:text-ink',
                    )}
                  >
                    Tất cả khối (10–12)
                  </button>
                </div>
              </div>
            </div>

            <div className="relative max-w-md">
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted"
                strokeWidth={1.6}
              />
              <Input
                type="search"
                aria-label="Tìm kiếm hiện tượng Hóa học đời sống"
                placeholder="Tìm hiện tượng, công thức... (VD: xà phòng, sắt bị gỉ, pH)"
                value={everydaySearch}
                onChange={(e) => setEverydaySearch(e.target.value)}
                className="pl-10"
              />
            </div>

            {curatedCases.length === 0 ? (
              <EmptyState
                icon={Sparkles}
                title="Không tìm thấy tình huống phù hợp"
                description="Thử từ khóa khác hoặc chuyển sang chế độ xem Tất cả khối (10–12)."
              />
            ) : (
              <div className="grid gap-5 lg:grid-cols-2">
                {curatedCases.map((item) => {
                  const isExpanded = Boolean(expandedCaseIds[item.id]);
                  const gradeBadge =
                    item.grade_id === 12
                      ? 'grade12'
                      : item.grade_id === 11
                        ? 'grade11'
                        : 'grade10';

                  return (
                    <Card
                      key={item.id}
                      className="flex flex-col border-border bg-surface shadow-[var(--shadow-soft)]"
                    >
                      <CardHeader className="space-y-3 pb-3">
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-center gap-2.5">
                            <span
                              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] border border-primary/20 bg-surface-lavender/70"
                              aria-hidden="true"
                            >
                              {renderCaseIcon(item.icon)}
                            </span>
                            <div className="flex flex-wrap items-center gap-1.5">
                              <Badge variant={gradeBadge}>Hóa học {item.grade_id}</Badge>
                              <Badge variant="lavender">{item.category}</Badge>
                            </div>
                          </div>
                        </div>
                        <CardTitle className="text-base leading-snug sm:text-lg">
                          {item.title}
                        </CardTitle>
                        <CardDescription className="text-sm leading-relaxed text-ink-muted">
                          {item.phenomenon}
                        </CardDescription>
                      </CardHeader>

                      <CardContent className="flex flex-1 flex-col space-y-4 pt-1">
                        {/* Key Formula Display */}
                        <div className="overflow-x-auto rounded-[var(--radius-control)] border border-primary/20 bg-surface-lavender/35 px-4 py-3 text-center">
                          <ChemFormula formula={item.formula_latex} displayMode />
                        </div>

                        {/* Conceptual Chemistry Explanation */}
                        <p className="text-sm leading-relaxed text-ink">
                          {item.chemistry_explanation}
                        </p>

                        {/* Expandable Discovery Question */}
                        <div className="rounded-[var(--radius-control)] border border-border bg-bg p-3.5">
                          <button
                            type="button"
                            aria-expanded={isExpanded}
                            onClick={() => toggleDiscoveryAnswer(item.id)}
                            className="flex w-full items-start justify-between gap-2 text-left text-sm font-semibold text-ink hover:text-primary"
                          >
                            <span className="inline-flex items-start gap-2">
                              <HelpCircle
                                className="mt-0.5 h-4 w-4 shrink-0 text-primary"
                                strokeWidth={1.7}
                              />
                              <span>Câu hỏi khám phá: {item.discovery_question}</span>
                            </span>
                            {isExpanded ? (
                              <ChevronUp className="mt-0.5 h-4 w-4 shrink-0 text-ink-muted" />
                            ) : (
                              <ChevronDown className="mt-0.5 h-4 w-4 shrink-0 text-ink-muted" />
                            )}
                          </button>

                          {isExpanded ? (
                            <p className="mt-2.5 border-t border-border pt-2.5 text-sm leading-relaxed text-ink-muted">
                              <strong className="font-semibold text-ink">Giải thích: </strong>
                              {item.discovery_answer}
                            </p>
                          ) : null}
                        </div>

                        <p className="text-xs text-ink-muted">{item.safety_note}</p>

                        {/* Related Internal Study Links */}
                        <div className="mt-auto flex flex-wrap items-center gap-2 border-t border-border pt-3">
                          {item.related_links.map((link) => (
                            <Button key={link.to + link.label} asChild variant="outline" size="sm">
                              <Link to={link.to}>
                                <span>{link.label}</span>
                                <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.6} />
                              </Link>
                            </Button>
                          ))}
                        </div>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
