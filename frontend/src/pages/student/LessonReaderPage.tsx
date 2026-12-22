import { useMemo } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  ListTree,
  Loader2,
  Play,
  RefreshCw,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useStudentBookmarks, useToggleStudentBookmark } from '@/api/bookmarks.api';
import { ApiError } from '@/api/httpClient';
import { startStudentExamAttempt } from '@/api/studentExams.api';
import {
  fetchStudentLesson,
  updateStudentLessonProgress,
} from '@/api/studentLearning.api';
import { ChemMarkdown, extractMarkdownHeadings } from '@/components/chemistry/ChemMarkdown';
import { ElementIndexIcon } from '@/components/chemistry/ElementIndexIcon';
import { LabCallout } from '@/components/chemistry/LabCallout';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { cn } from '@/lib/utils';

export function LessonReaderPage() {
  const { slug = '' } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const lessonQuery = useQuery({
    queryKey: ['student', 'lesson', slug],
    queryFn: () => fetchStudentLesson(slug),
    enabled: Boolean(slug),
  });

  const lessonBookmarksQuery = useStudentBookmarks('lesson');
  const toggleBookmarkMutation = useToggleStudentBookmark();

  const progressMutation = useMutation({
    mutationFn: ({ lessonId, status }: { lessonId: string; status: 'in_progress' | 'completed' }) =>
      updateStudentLessonProgress(lessonId, status),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['student', 'lesson', slug] });
      void queryClient.invalidateQueries({ queryKey: ['student', 'dashboard'] });
      void queryClient.invalidateQueries({ queryKey: ['student', 'chapters'] });
      void queryClient.invalidateQueries({ queryKey: ['student', 'achievements'] });
    },
  });

  const startEndQuizMutation = useMutation({
    mutationFn: (examId: string) => startStudentExamAttempt(examId),
    onSuccess: (started, examId) => {
      void queryClient.invalidateQueries({ queryKey: ['student', 'lesson', slug] });
      navigate(
        `/app/exams/${encodeURIComponent(examId)}/attempt/${encodeURIComponent(started.attempt_id)}?fromLesson=${encodeURIComponent(slug)}`,
      );
    },
  });

  const headings = useMemo(
    () => (lessonQuery.data ? extractMarkdownHeadings(lessonQuery.data.content_md) : []),
    [lessonQuery.data],
  );

  if (lessonQuery.isPending) {
    return (
      <div className="space-y-5" role="status" aria-busy="true" aria-label="Đang tải bài học">
        <div className="h-12 w-2/3 animate-pulse rounded-[var(--radius-control)] bg-surface-lavender/60" />
        <div className="h-96 animate-pulse rounded-[var(--radius-card)] bg-surface-lavender/40" />
      </div>
    );
  }

  if (lessonQuery.isError) {
    return (
      <div className="space-y-4">
        <LabCallout variant="warning" title="Không thể tải bài học" role="alert">
          {lessonQuery.error instanceof ApiError
            ? lessonQuery.error.message
            : 'Đã xảy ra lỗi khi tải nội dung bài học.'}
        </LabCallout>
        <div className="flex items-center gap-3">
          <Button variant="outline" onClick={() => void lessonQuery.refetch()}>
            <RefreshCw className="h-4 w-4" strokeWidth={1.6} />
            <span>Thử lại</span>
          </Button>
          <Button asChild variant="secondary">
            <Link to="/app/learn">Quay lại thư viện</Link>
          </Button>
        </div>
      </div>
    );
  }

  const lesson = lessonQuery.data;
  const currentIdx = lesson.chapter_lessons.findIndex((item) => item.id === lesson.id);
  const prevLesson = currentIdx > 0 ? lesson.chapter_lessons[currentIdx - 1] : null;
  const nextLesson =
    currentIdx >= 0 && currentIdx < lesson.chapter_lessons.length - 1
      ? lesson.chapter_lessons[currentIdx + 1]
      : null;

  const isCompleted = lesson.progress_status === 'completed';
  const isBookmarked = Boolean(
    lessonBookmarksQuery.data?.items.some((item) => item.resource_id === lesson.id),
  );
  const endQuiz = lesson.end_quiz;
  const latestQuizAttempt = endQuiz?.latest_attempt ?? null;

  return (
    <div className="space-y-6">
      {/* Breadcrumb */}
      <div className="flex flex-wrap items-center gap-2 text-xs text-ink-muted">
        <Link
          to={
            lesson.lesson_kind === 'everyday'
              ? `/app/learn?grade=${lesson.chapter.grade_id}&kind=everyday`
              : `/app/learn?grade=${lesson.chapter.grade_id}`
          }
          className="hover:text-primary"
        >
          {lesson.lesson_kind === 'everyday' ? 'Hóa học đời sống' : 'Thư viện học liệu'}
        </Link>
        <span>/</span>
        <span>Hóa học {lesson.chapter.grade_id}</span>
        <span>/</span>
        <span className="font-medium text-ink">{lesson.chapter.title}</span>
      </div>

      {/* 3-Column Reading-First Layout on Desktop */}
      <div className="grid gap-6 xl:grid-cols-12">
        {/* Left: Chapter Lesson List */}
        <aside className="hidden xl:col-span-3 xl:block">
          <div className="sticky top-24 rounded-[var(--radius-card)] border border-border bg-surface p-4">
            <div className="mb-3 flex items-center gap-2.5 border-b border-border pb-3">
              <ElementIndexIcon
                index={lesson.chapter.order_index}
                symbol={lesson.chapter.symbol || 'Ch'}
                tone={
                  lesson.chapter.grade_id === 12
                    ? 'pink'
                    : lesson.chapter.grade_id === 11
                      ? 'lavender'
                      : 'grade10'
                }
                className="h-10 w-10"
              />
              <p className="line-clamp-2 text-xs font-semibold leading-snug text-ink">
                {lesson.chapter.title}
              </p>
            </div>
            <ul className="space-y-1" role="list">
              {lesson.chapter_lessons.map((item) => (
                <li key={item.id}>
                  <Link
                    to={`/app/lessons/${item.slug}`}
                    className={cn(
                      'flex items-center justify-between gap-2 rounded-[8px] px-2.5 py-2 text-xs transition-colors',
                      item.id === lesson.id
                        ? 'bg-surface-lavender font-semibold text-primary'
                        : 'text-ink-muted hover:bg-surface-lavender/50 hover:text-ink',
                    )}
                  >
                    <span className="truncate">
                      {String(item.order_index).padStart(2, '0')}. {item.title}
                    </span>
                    {item.progress_status === 'completed' ? (
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-success" strokeWidth={1.8} />
                    ) : null}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </aside>

        {/* Center: Calm Reading Canvas */}
        <article className="min-w-0 xl:col-span-6">
          <Card flat className="border-border bg-surface shadow-[var(--shadow-soft)]">
            <CardContent className="p-6 sm:p-8">
              <header className="space-y-3 border-b border-border pb-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge
                      variant={
                        lesson.chapter.grade_id === 12
                          ? 'grade12'
                          : lesson.chapter.grade_id === 11
                            ? 'grade11'
                            : 'grade10'
                      }
                    >
                      Hóa học {lesson.chapter.grade_id}
                    </Badge>
                    {lesson.lesson_kind === 'everyday' ? (
                      <Badge variant="pink">
                        <Sparkles className="h-3.5 w-3.5" strokeWidth={1.7} />
                        <span>Hóa học đời sống</span>
                      </Badge>
                    ) : null}
                    <span className="inline-flex items-center gap-1 font-mono text-xs text-ink-muted tabular-nums">
                      <Clock className="h-3.5 w-3.5" strokeWidth={1.6} />
                      <span>{lesson.estimated_minutes} phút đọc</span>
                    </span>
                    {isCompleted ? (
                      <Badge variant="success">
                        <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={1.6} />
                        <span>Đã hoàn thành</span>
                      </Badge>
                    ) : null}
                  </div>

                  <Button
                    type="button"
                    variant={isBookmarked ? 'secondary' : 'outline'}
                    size="sm"
                    aria-pressed={isBookmarked}
                    disabled={toggleBookmarkMutation.isPending}
                    onClick={() =>
                      toggleBookmarkMutation.mutate({
                        kind: 'lesson',
                        resourceId: lesson.id,
                        currentlySaved: isBookmarked,
                      })
                    }
                    className="shrink-0"
                  >
                    {toggleBookmarkMutation.isPending ? (
                      <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.6} />
                    ) : (
                      <Bookmark
                        className={cn('h-4 w-4', isBookmarked && 'fill-primary text-primary')}
                        strokeWidth={1.6}
                      />
                    )}
                    <span>{isBookmarked ? 'Đã lưu bài học' : 'Lưu bài học'}</span>
                  </Button>
                </div>

                <h1 className="text-2xl font-bold leading-tight tracking-[-0.02em] text-ink sm:text-[1.9rem]">
                  {lesson.title}
                </h1>
                {lesson.summary ? (
                  <p className="text-sm leading-relaxed text-ink-muted">{lesson.summary}</p>
                ) : null}
              </header>

              {/* Lesson Markdown + KaTeX/mhchem Body */}
              <div className="pt-6">
                <ChemMarkdown content={lesson.content_md} />
              </div>

              {/* Optional Mindmap Section */}
              {lesson.mindmap_url ? (
                <section className="mt-8 space-y-3 border-t border-border pt-6">
                  <h2 className="text-lg font-semibold text-ink">Sơ đồ tư duy bài học</h2>
                  <div className="bg-dot-grid overflow-hidden rounded-[var(--radius-card)] border border-border p-3">
                    <img
                      src={lesson.mindmap_url}
                      alt={`Sơ đồ tư duy: ${lesson.title}`}
                      className="mx-auto max-h-[480px] w-auto rounded-[10px] object-contain"
                    />
                  </div>
                </section>
              ) : null}

              {/* Lesson-End Quick Quiz Card */}
              {endQuiz ? (
                <section
                  aria-labelledby="lesson-end-quiz-heading"
                  className="mt-8 rounded-[var(--radius-card)] border border-primary/25 bg-surface-lavender/45 p-5 shadow-[var(--shadow-soft)] sm:p-6"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Badge variant="lavender">
                      <ClipboardCheck className="h-3.5 w-3.5" strokeWidth={1.7} />
                      <span>Kiểm tra cuối bài</span>
                    </Badge>
                    {latestQuizAttempt?.status === 'submitted' &&
                    latestQuizAttempt.score !== null ? (
                      <Badge variant="success" className="font-mono tabular-nums">
                        Điểm gần nhất: {latestQuizAttempt.score} / {latestQuizAttempt.max_score}
                      </Badge>
                    ) : latestQuizAttempt?.status === 'in_progress' ? (
                      <Badge variant="warning">Đang có bài làm dở</Badge>
                    ) : null}
                  </div>

                  <h2
                    id="lesson-end-quiz-heading"
                    className="mt-3 text-lg font-bold tracking-tight text-ink"
                  >
                    {endQuiz.title}
                  </h2>
                  <p className="mt-1 text-sm text-ink-muted">
                    Kiểm tra nhanh kiến thức ·{' '}
                    <span className="font-mono font-medium text-ink tabular-nums">
                      {endQuiz.question_count} câu hỏi
                    </span>{' '}
                    ·{' '}
                    <span className="font-mono font-medium text-ink tabular-nums">
                      {endQuiz.duration_minutes} phút
                    </span>
                  </p>

                  {startEndQuizMutation.isError ? (
                    <div className="mt-4">
                      <LabCallout
                        variant="warning"
                        title="Không thể mở bài kiểm tra cuối bài"
                        role="alert"
                      >
                        {startEndQuizMutation.error instanceof ApiError
                          ? startEndQuizMutation.error.message
                          : 'Vui lòng thử lại sau ít phút.'}
                      </LabCallout>
                    </div>
                  ) : null}

                  <div className="mt-4 flex flex-wrap items-center gap-2.5">
                    <Button
                      type="button"
                      onClick={() => startEndQuizMutation.mutate(endQuiz.exam_id)}
                      disabled={startEndQuizMutation.isPending}
                    >
                      {startEndQuizMutation.isPending ? (
                        <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.7} />
                      ) : latestQuizAttempt?.status === 'submitted' ? (
                        <RotateCcw className="h-4 w-4" strokeWidth={1.7} />
                      ) : (
                        <Play className="h-4 w-4" strokeWidth={1.7} />
                      )}
                      <span>
                        {latestQuizAttempt?.status === 'in_progress'
                          ? 'Tiếp tục làm bài'
                          : latestQuizAttempt?.status === 'submitted'
                            ? 'Làm lại kiểm tra'
                            : 'Bắt đầu kiểm tra'}
                      </span>
                    </Button>

                    {latestQuizAttempt?.status === 'submitted' ? (
                      <Button asChild variant="outline" size="sm">
                        <Link
                          to={`/app/results/${encodeURIComponent(latestQuizAttempt.attempt_id)}?fromLesson=${encodeURIComponent(lesson.slug)}`}
                        >
                          <span>Xem lại kết quả</span>
                        </Link>
                      </Button>
                    ) : null}
                  </div>
                </section>
              ) : null}

              {/* Completion + Prev / Next Footer */}
              <footer className="mt-10 flex flex-col gap-4 border-t border-border pt-6 sm:flex-row sm:items-center sm:justify-between">
                <Button
                  variant={isCompleted ? 'secondary' : 'default'}
                  onClick={() =>
                    progressMutation.mutate({
                      lessonId: lesson.id,
                      status: isCompleted ? 'in_progress' : 'completed',
                    })
                  }
                  disabled={progressMutation.isPending}
                >
                  {progressMutation.isPending ? (
                    <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.6} />
                  ) : (
                    <CheckCircle2 className="h-4 w-4" strokeWidth={1.6} />
                  )}
                  <span>{isCompleted ? 'Đã hoàn thành bài học' : 'Đánh dấu hoàn thành'}</span>
                </Button>

                <div className="flex items-center gap-2">
                  {prevLesson ? (
                    <Button asChild variant="outline" size="sm">
                      <Link to={`/app/lessons/${prevLesson.slug}`}>
                        <ArrowLeft className="h-4 w-4" strokeWidth={1.6} />
                        <span>Bài trước</span>
                      </Link>
                    </Button>
                  ) : null}
                  {nextLesson ? (
                    <Button asChild variant="outline" size="sm">
                      <Link to={`/app/lessons/${nextLesson.slug}`}>
                        <span>Bài tiếp</span>
                        <ArrowRight className="h-4 w-4" strokeWidth={1.6} />
                      </Link>
                    </Button>
                  ) : null}
                </div>
              </footer>
            </CardContent>
          </Card>
        </article>

        {/* Right: Table of Contents */}
        <aside className="hidden xl:col-span-3 xl:block">
          <div className="sticky top-24 rounded-[var(--radius-card)] border border-border bg-surface p-4">
            <div className="mb-3 flex items-center gap-2 border-b border-border pb-2.5 text-xs font-semibold text-ink">
              <ListTree className="h-4 w-4 text-primary" strokeWidth={1.6} />
              <span>Mục lục bài học</span>
            </div>
            {headings.length === 0 ? (
              <p className="text-xs text-ink-muted">Bài học không chia mục con.</p>
            ) : (
              <nav aria-label="Mục lục bài học">
                <ul className="space-y-1.5 text-xs" role="list">
                  {headings.map((h) => (
                    <li key={h.id} className={h.level === 3 ? 'pl-3' : undefined}>
                      <a
                        href={`#${h.id}`}
                        className="block rounded py-1 text-ink-muted transition-colors hover:text-primary"
                      >
                        {h.text}
                      </a>
                    </li>
                  ))}
                </ul>
              </nav>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
