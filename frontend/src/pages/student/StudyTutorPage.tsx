import { useRef, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  ClipboardCheck,
  Compass,
  FlaskConical,
  ListChecks,
  Loader2,
  Microscope,
  Search,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { ApiError } from '@/api/httpClient';
import {
  queryStudentTutor,
  type StudentTutorResponse,
  type TutorGradeFilter,
} from '@/api/tutor.api';
import { ChemFormula } from '@/components/chemistry/ChemFormula';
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
  type ChemistryFormula,
  type FormulaGradeId,
} from '@/data/formulas';
import { cn } from '@/lib/utils';

type GradeSelection = TutorGradeFilter | 'all';

const GRADE_OPTIONS: ReadonlyArray<{ value: GradeSelection; label: string }> = [
  { value: 'all', label: 'Tất cả' },
  { value: 10, label: 'Hóa 10' },
  { value: 11, label: 'Hóa 11' },
  { value: 12, label: 'Hóa 12' },
];

const QUICK_TOPIC_CHIPS: readonly string[] = [
  'Cấu tạo nguyên tử',
  'Tính pH dung dịch',
  'Tốc độ phản ứng',
  'Thủy phân ester',
  'Điện phân',
];

function gradeBadgeVariant(gradeId: number): 'grade10' | 'grade11' | 'grade12' {
  if (gradeId === 10) return 'grade10';
  if (gradeId === 11) return 'grade11';
  return 'grade12';
}

function toFormulaGradeFilter(gradeFilter: number | null): FormulaGradeId | 'all' {
  if (gradeFilter === 10 || gradeFilter === 11 || gradeFilter === 12) {
    return gradeFilter;
  }
  return 'all';
}

export function StudyTutorPage() {
  const [queryInput, setQueryInput] = useState('');
  const [selectedGrade, setSelectedGrade] = useState<GradeSelection>('all');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // STRICT ANTI-CHEAT: result & matchedFormulas are ONLY populated on HTTP 200 and
  // cleared immediately on every new request, error, or 409 ACTIVE_ATTEMPT_IN_PROGRESS.
  const [result, setResult] = useState<StudentTutorResponse | null>(null);
  const [matchedFormulas, setMatchedFormulas] = useState<ChemistryFormula[]>([]);
  const [blockedMessage, setBlockedMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const requestSeqRef = useRef(0);

  const clearResults = () => {
    setResult(null);
    setMatchedFormulas([]);
    setBlockedMessage(null);
    setErrorMessage(null);
  };

  const executeLookup = async (rawQuery: string, gradeChoice: GradeSelection) => {
    const trimmed = rawQuery.trim();
    clearResults();

    if (trimmed.length < 2) {
      setErrorMessage('Vui lòng nhập ít nhất 2 ký tự để bắt đầu tra cứu.');
      return;
    }
    if (trimmed.length > 300) {
      setErrorMessage('Từ khóa tra cứu không được vượt quá 300 ký tự.');
      return;
    }

    const reqId = requestSeqRef.current + 1;
    requestSeqRef.current = reqId;
    setIsSubmitting(true);

    try {
      const response = await queryStudentTutor({
        query: trimmed,
        grade: gradeChoice === 'all' ? null : gradeChoice,
      });

      if (requestSeqRef.current !== reqId) {
        return;
      }

      // Compute local formula matches ONLY AFTER HTTP 200 succeeds
      const localFormulaMatches = filterFormulas(CHEMISTRY_FORMULAS, {
        query: response.query,
        grade: toFormulaGradeFilter(response.grade_filter),
        topic: 'all',
        onlySaved: false,
      });

      setResult(response);
      setMatchedFormulas(localFormulaMatches);
    } catch (err) {
      if (requestSeqRef.current !== reqId) {
        return;
      }

      // Guarantee zero stale results remain on any error or 409
      setResult(null);
      setMatchedFormulas([]);

      if (err instanceof ApiError && err.status === 409 && err.code === 'ACTIVE_ATTEMPT_IN_PROGRESS') {
        setBlockedMessage(
          err.message ||
            'Bạn đang có bài thi chưa nộp. Vui lòng hoàn thành và nộp bài trước khi sử dụng Trợ lý tra cứu.',
        );
      } else if (err instanceof ApiError) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage('Không thể thực hiện tra cứu lúc này. Vui lòng thử lại sau.');
      }
    } finally {
      if (requestSeqRef.current === reqId) {
        setIsSubmitting(false);
      }
    }
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void executeLookup(queryInput, selectedGrade);
  };

  const handleQuickTopicClick = (topic: string) => {
    setQueryInput(topic);
    void executeLookup(topic, selectedGrade);
  };

  const handleGradeSelect = (grade: GradeSelection) => {
    setSelectedGrade(grade);
  };

  const hasAnyMatches =
    result !== null &&
    (result.lesson_matches.length > 0 ||
      matchedFormulas.length > 0 ||
      result.mistake_topics.length > 0);

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="pink">
            <Compass className="h-3.5 w-3.5" strokeWidth={1.6} />
            <span>Tra cứu nội bộ · Không phải AI tạo sinh</span>
          </Badge>
          <Badge variant="lavender">
            <ShieldCheck className="h-3.5 w-3.5 text-primary" strokeWidth={1.7} />
            <span>Học liệu chuẩn GDPT 2018</span>
          </Badge>
        </div>

        <h1 className="font-display text-2xl font-bold tracking-tight text-ink sm:text-[1.75rem]">
          Trợ lý tra cứu học tập (không phải AI tạo sinh)
        </h1>

        <p className="max-w-3xl text-sm leading-relaxed text-ink-muted">
          Tra cứu nhanh bài học đã xuất bản, công thức Hóa học 10–12 và các chủ đề bạn từng làm sai
          để xây lộ trình ôn tập tập trung.
        </p>

        <div className="inline-flex flex-wrap items-center gap-2 rounded-[var(--radius-control)] border border-border-strong/65 bg-surface-pastel/60 px-3.5 py-2 text-xs font-medium text-ink-body">
          <ShieldCheck className="h-4 w-4 shrink-0 text-primary" strokeWidth={1.7} />
          <span>
            Không gửi dữ liệu ra dịch vụ bên ngoài · Chỉ tra cứu trên học liệu đã xuất bản và dữ
            liệu học của chính bạn
          </span>
        </div>
      </div>

      {/* Search Form Card */}
      <Card glass>
        <CardContent className="p-4 sm:p-5">
          <form
            onSubmit={handleSubmit}
            aria-label="Biểu mẫu tra cứu học liệu CHEMORA"
            className="space-y-4"
          >
            <div className="space-y-1.5">
              <Label htmlFor="study-tutor-query">Nhập chủ đề, khái niệm hoặc từ khóa Hóa học</Label>
              <div className="flex flex-col gap-2.5 sm:flex-row">
                <div className="relative flex-1">
                  <Search
                    className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-ink-muted"
                    strokeWidth={1.7}
                  />
                  <Input
                    id="study-tutor-query"
                    type="search"
                    value={queryInput}
                    onChange={(event) => setQueryInput(event.target.value)}
                    minLength={2}
                    maxLength={300}
                    placeholder="Ví dụ: cấu tạo nguyên tử, tính pH dung dịch, tốc độ phản ứng, điện phân..."
                    className="pr-10 pl-10"
                    disabled={isSubmitting}
                  />
                  {queryInput ? (
                    <button
                      type="button"
                      onClick={() => {
                        setQueryInput('');
                        setErrorMessage(null);
                      }}
                      aria-label="Xóa nội dung từ khóa"
                      className="absolute top-1/2 right-2.5 inline-flex h-7 w-7 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full text-ink-muted transition-colors hover:bg-surface-pastel hover:text-ink"
                    >
                      <X className="h-4 w-4" strokeWidth={1.7} />
                    </button>
                  ) : null}
                </div>

                <Button type="submit" disabled={isSubmitting} className="shrink-0 sm:min-w-[136px]">
                  {isSubmitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Đang tra cứu...</span>
                    </>
                  ) : (
                    <>
                      <Search className="h-4 w-4" strokeWidth={1.7} />
                      <span>Tra cứu ngay</span>
                    </>
                  )}
                </Button>
              </div>
              <p className="text-xs text-ink-muted">
                Hỗ trợ tiếng Việt có dấu hoặc không dấu (2–300 ký tự). Tự động tạm khóa khi bạn đang
                làm bài thi chưa nộp.
              </p>
            </div>

            {/* Grade Filter Pills */}
            <div className="flex flex-col gap-3 border-t border-border/70 pt-3.5 sm:flex-row sm:items-center sm:justify-between">
              <div
                className="flex flex-wrap items-center gap-2"
                role="group"
                aria-label="Lọc kết quả tra cứu theo khối lớp"
              >
                <span className="mr-1 text-xs font-semibold tracking-wide text-ink-muted uppercase">
                  Khối lớp:
                </span>
                {GRADE_OPTIONS.map((option) => {
                  const active = selectedGrade === option.value;
                  return (
                    <button
                      key={String(option.value)}
                      type="button"
                      aria-pressed={active}
                      disabled={isSubmitting}
                      onClick={() => handleGradeSelect(option.value)}
                      className={cn(
                        'min-h-[36px] cursor-pointer rounded-full border px-3.5 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/35',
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
            </div>

            {/* Quick Topic Chips */}
            <div className="space-y-2 border-t border-border/70 pt-3.5">
              <p className="text-xs font-semibold tracking-wide text-ink-muted uppercase">
                Gợi ý tra cứu nhanh
              </p>
              <div className="flex flex-wrap gap-2" role="group" aria-label="Chủ đề gợi ý nhanh">
                {QUICK_TOPIC_CHIPS.map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    disabled={isSubmitting}
                    onClick={() => handleQuickTopicClick(chip)}
                    className="inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-full border border-border-strong/75 bg-surface-pink/60 px-3.5 text-xs font-semibold text-ink transition-colors hover:border-primary/50 hover:bg-surface-pink hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/35 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    <Sparkles className="h-3.5 w-3.5 text-primary" strokeWidth={1.7} />
                    <span>{chip}</span>
                  </button>
                ))}
              </div>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* 409 Active Attempt Gate Banner */}
      {blockedMessage ? (
        <LabCallout
          variant="warning"
          role="alert"
          title="Trợ lý tra cứu đang tạm khóa trong khi bạn làm bài thi"
        >
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1">
              <p>{blockedMessage}</p>
              <p className="text-xs text-ink-muted">
                Để bảo đảm tính công bằng khi ôn thi, toàn bộ kết quả tra cứu bài học, công thức và
                chủ đề câu sai chỉ mở lại sau khi bạn hoàn thành và nộp bài.
              </p>
            </div>
            <Button asChild variant="default" size="sm" className="shrink-0">
              <Link to="/app/exams">
                <ClipboardCheck className="h-4 w-4" strokeWidth={1.7} />
                <span>Quay lại hoàn thành &amp; nộp bài</span>
              </Link>
            </Button>
          </div>
        </LabCallout>
      ) : null}

      {/* General Validation / Request Error */}
      {errorMessage ? (
        <LabCallout variant="warning" role="alert" title="Không thể tra cứu">
          <p>{errorMessage}</p>
        </LabCallout>
      ) : null}

      {/* Initial State Before First Lookup */}
      {!isSubmitting && !result && !blockedMessage && !errorMessage ? (
        <EmptyState
          icon={Compass}
          title="Sẵn sàng tra cứu học liệu Hóa học nội bộ"
          description="Nhập một khái niệm Hóa học hoặc chọn nhanh một chủ đề gợi ý ở trên. Hệ thống sẽ tổng hợp bài học đã xuất bản, công thức chuẩn GDPT 2018 và vùng câu sai của chính bạn."
        />
      ) : null}

      {/* Loading Indicator */}
      {isSubmitting ? (
        <Card glass>
          <CardContent className="flex items-center justify-center gap-3 py-10 text-sm text-ink-muted">
            <Loader2 className="h-5 w-5 animate-spin text-primary" />
            <span role="status" aria-live="polite">
              Đang kiểm tra trạng thái bài thi và tra cứu học liệu nội bộ...
            </span>
          </CardContent>
        </Card>
      ) : null}

      {/* Grounded 200 Results */}
      {result ? (
        <div className="space-y-6" aria-live="polite">
          {/* Mode Disclaimer & Summary Bar */}
          <LabCallout variant="lavender" title="Nguồn dữ liệu tra cứu nội bộ">
            <div className="space-y-1.5">
              <p>{result.disclaimer}</p>
              <p className="text-xs text-ink-muted">
                Từ khóa: <strong className="text-ink">{result.query}</strong>
                {' · '}
                Khối lọc:{' '}
                <strong className="text-ink">
                  {result.grade_filter !== null ? `Hóa học ${result.grade_filter}` : 'Tất cả (10–12)'}
                </strong>
                {' · '}
                Khớp{' '}
                <strong className="font-mono text-ink tabular-nums">
                  {result.lesson_matches.length}
                </strong>{' '}
                bài học,{' '}
                <strong className="font-mono text-ink tabular-nums">
                  {matchedFormulas.length}
                </strong>{' '}
                công thức,{' '}
                <strong className="font-mono text-ink tabular-nums">
                  {result.mistake_topics.length}
                </strong>{' '}
                chủ đề câu sai.
              </p>
            </div>
          </LabCallout>

          {/* Study Steps Guidance Card */}
          <Card glass>
            <CardHeader className="pb-3">
              <div className="flex items-center gap-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-xl border border-border-strong/70 bg-surface-pink text-primary">
                  <ListChecks className="h-4 w-4" strokeWidth={1.7} />
                </span>
                <CardTitle className="text-base sm:text-lg">Gợi ý các bước ôn tập</CardTitle>
              </div>
            </CardHeader>
            <CardContent>
              <ol className="space-y-2.5">
                {result.study_steps.map((step, index) => (
                  <li
                    key={`study-step-${index}`}
                    className="flex items-start gap-3 rounded-[var(--radius-control)] border border-border/75 bg-white/80 px-3.5 py-2.5 text-sm leading-relaxed text-ink-body"
                  >
                    <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-surface-pastel font-mono text-xs font-bold text-primary">
                      {index + 1}
                    </span>
                    <span>{step}</span>
                  </li>
                ))}
              </ol>
            </CardContent>
          </Card>

          {/* Honest Empty State when all 3 grounded lists are empty */}
          {!hasAnyMatches ? (
            <EmptyState
              icon={Search}
              title="Chưa tìm thấy học liệu khớp trực tiếp"
              description="Hãy thử rút gọn từ khóa tiếng Việt về khái niệm cốt lõi (ví dụ: nguyên tử, pH, tốc độ phản ứng, ester, điện phân) hoặc khám phá trực tiếp các mục học liệu bên dưới."
              action={
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <Button asChild variant="secondary" size="sm">
                    <Link to="/app/learn">
                      <BookOpen className="h-4 w-4" strokeWidth={1.6} />
                      <span>Chương trình học</span>
                    </Link>
                  </Button>
                  <Button asChild variant="outline" size="sm">
                    <Link to="/app/library/formulas">
                      <FlaskConical className="h-4 w-4" strokeWidth={1.6} />
                      <span>Sổ tay công thức</span>
                    </Link>
                  </Button>
                  <Button asChild variant="outline" size="sm">
                    <Link to="/app/lab">
                      <Microscope className="h-4 w-4" strokeWidth={1.6} />
                      <span>Phòng thí nghiệm ảo</span>
                    </Link>
                  </Button>
                </div>
              }
            />
          ) : (
            <div className="space-y-6">
              {/* 1. Published Lesson Matches */}
              {result.lesson_matches.length > 0 ? (
                <section aria-labelledby="tutor-lessons-heading" className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h2
                      id="tutor-lessons-heading"
                      className="flex items-center gap-2 font-display text-lg font-bold text-ink"
                    >
                      <BookOpen className="h-5 w-5 text-primary" strokeWidth={1.7} />
                      <span>Bài học liên quan ({result.lesson_matches.length})</span>
                    </h2>
                    <Link
                      to="/app/learn"
                      className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
                    >
                      <span>Xem toàn bộ bài học</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>

                  <div className="grid gap-4 md:grid-cols-2">
                    {result.lesson_matches.map((lesson) => (
                      <Card
                        key={lesson.lesson_id}
                        className="flex flex-col justify-between transition-colors hover:border-border-strong"
                      >
                        <CardHeader className="space-y-2.5 pb-3">
                          <div className="flex flex-wrap items-center gap-2">
                            <Badge variant={gradeBadgeVariant(lesson.grade_id)}>
                              Hóa học {lesson.grade_id}
                            </Badge>
                            {lesson.lesson_kind === 'everyday' ? (
                              <Badge variant="pink">Hóa học đời sống</Badge>
                            ) : null}
                            <Badge variant="outline">{lesson.chapter_title}</Badge>
                          </div>
                          <CardTitle className="text-base leading-snug">{lesson.title}</CardTitle>
                        </CardHeader>

                        <CardContent className="pb-4">
                          <p className="text-sm leading-relaxed text-ink-muted">{lesson.snippet}</p>
                        </CardContent>

                        <CardFooter className="mt-auto border-t border-border pt-3.5">
                          <Button asChild variant="secondary" size="sm">
                            <Link to={lesson.url}>
                              <BookOpen className="h-3.5 w-3.5" strokeWidth={1.7} />
                              <span>Mở bài học</span>
                              <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.7} />
                            </Link>
                          </Button>
                        </CardFooter>
                      </Card>
                    ))}
                  </div>
                </section>
              ) : null}

              {/* 2. Local Chemistry Formulas Matches (computed ONLY after HTTP 200) */}
              {matchedFormulas.length > 0 ? (
                <section aria-labelledby="tutor-formulas-heading" className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h2
                      id="tutor-formulas-heading"
                      className="flex items-center gap-2 font-display text-lg font-bold text-ink"
                    >
                      <FlaskConical className="h-5 w-5 text-primary" strokeWidth={1.7} />
                      <span>Công thức chuẩn GDPT 2018 ({matchedFormulas.length})</span>
                    </h2>
                    <Link
                      to="/app/library/formulas"
                      className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
                    >
                      <span>Mở Sổ tay công thức</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>

                  <div className="grid gap-4 md:grid-cols-2">
                    {matchedFormulas.map((formula) => (
                      <Card
                        key={formula.id}
                        className="flex flex-col justify-between transition-colors hover:border-border-strong"
                      >
                        <CardHeader className="space-y-2.5 pb-3">
                          <div className="flex flex-wrap items-center gap-2">
                            <Badge variant={gradeBadgeVariant(formula.grade_id)}>
                              Hóa học {formula.grade_id}
                            </Badge>
                            <Badge variant="lavender">{formula.topic}</Badge>
                          </div>
                          <CardTitle className="text-base leading-snug">{formula.title}</CardTitle>
                        </CardHeader>

                        <CardContent className="space-y-3 pb-4">
                          <div className="overflow-x-auto rounded-[var(--radius-control)] border border-border-strong/65 bg-surface-pastel/45 px-4 py-3 text-center">
                            <ChemFormula formula={formula.formula_latex} displayMode />
                          </div>
                          <div className="flex flex-wrap gap-1.5 text-xs text-ink-muted">
                            {formula.symbols.slice(0, 4).map((sym) => (
                              <span
                                key={`${formula.id}-${sym.symbol}`}
                                className="inline-flex items-center gap-1 rounded-full border border-border bg-white/80 px-2.5 py-0.5"
                              >
                                <ChemFormula formula={sym.symbol} />
                                <span>({sym.unit})</span>
                              </span>
                            ))}
                          </div>
                        </CardContent>

                        <CardFooter className="mt-auto border-t border-border pt-3.5">
                          <Button asChild variant="outline" size="sm">
                            <Link to="/app/library/formulas">
                              <FlaskConical className="h-3.5 w-3.5" strokeWidth={1.7} />
                              <span>Xem chi tiết &amp; ví dụ trong Sổ tay</span>
                              <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.7} />
                            </Link>
                          </Button>
                        </CardFooter>
                      </Card>
                    ))}
                  </div>
                </section>
              ) : null}

              {/* 3. Own Submitted Mistake Topics */}
              {result.mistake_topics.length > 0 ? (
                <section aria-labelledby="tutor-mistakes-heading" className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h2
                      id="tutor-mistakes-heading"
                      className="flex items-center gap-2 font-display text-lg font-bold text-ink"
                    >
                      <AlertTriangle className="h-5 w-5 text-warning" strokeWidth={1.7} />
                      <span>Chủ đề bạn từng làm sai ({result.mistake_topics.length})</span>
                    </h2>
                    <Link
                      to="/app/library/mistakes"
                      className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
                    >
                      <span>Mở Sổ tay câu sai</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {result.mistake_topics.map((topic) => (
                      <Card
                        key={`${topic.grade_id}-${topic.topic}`}
                        className="flex flex-col justify-between transition-colors hover:border-border-strong"
                      >
                        <CardHeader className="space-y-2 pb-3">
                          <div className="flex flex-wrap items-center gap-2">
                            <Badge variant={gradeBadgeVariant(topic.grade_id)}>
                              Hóa học {topic.grade_id}
                            </Badge>
                            {topic.unresolved_count > 0 ? (
                              <Badge variant="warning">
                                Còn {topic.unresolved_count} câu chưa khắc phục
                              </Badge>
                            ) : (
                              <Badge variant="success">Đã rà soát xong</Badge>
                            )}
                          </div>
                          <CardTitle className="text-base leading-snug">{topic.topic}</CardTitle>
                        </CardHeader>

                        <CardContent className="pb-4 text-xs text-ink-muted">
                          Tổng số câu từng sai thuộc chủ đề này:{' '}
                          <strong className="font-mono text-ink tabular-nums">
                            {topic.mistake_count}
                          </strong>{' '}
                          câu.
                        </CardContent>

                        <CardFooter className="mt-auto border-t border-border pt-3.5">
                          <Button asChild variant="secondary" size="sm">
                            <Link to={topic.url}>
                              <span>Ôn lại trong Sổ câu sai</span>
                              <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.7} />
                            </Link>
                          </Button>
                        </CardFooter>
                      </Card>
                    ))}
                  </div>
                </section>
              ) : null}
            </div>
          )}
        </div>
      ) : null}
    </div>
  );
}

export default StudyTutorPage;
