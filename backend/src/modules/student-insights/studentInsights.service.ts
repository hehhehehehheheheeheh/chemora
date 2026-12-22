import type { ExamCategory, QuestionDifficulty } from '../../db/schema.js';
import {
  listPublishedExamsByGrades,
  listPublishedLessonsByGrades,
  listSubmittedAttemptsForStudent,
  listSubmittedGradedAnswersForStudent,
} from './studentInsights.repository.js';
import type { StudentInsightsQuery } from './studentInsights.schema.js';

export const MIN_ANSWERS_FOR_DIAGNOSIS = 5;
const STRENGTH_ACCURACY_THRESHOLD = 75;
const WEAKNESS_ACCURACY_THRESHOLD = 65;
const MAX_SCORE_TREND_ITEMS = 20;
const MAX_STRENGTHS = 3;
const MAX_WEAK_TOPICS = 5;
const MAX_WEEKLY_SUGGESTIONS = 3;

const DIFFICULTY_META: ReadonlyArray<{ difficulty: QuestionDifficulty; label: string }> = [
  { difficulty: 'easy', label: 'Biết' },
  { difficulty: 'medium', label: 'Hiểu' },
  { difficulty: 'hard', label: 'Vận dụng' },
  { difficulty: 'expert', label: 'Vận dụng cao' },
];

const EXAM_CATEGORY_PRIORITY: Record<ExamCategory, number> = {
  practice: 0,
  chapter_test: 1,
  semester: 2,
  thpt_mock: 3,
};

export interface TopicInsightItem {
  grade_id: number;
  topic: string;
  chapter_id: string | null;
  chapter_title: string | null;
  total_answered: number;
  correct_count: number;
  accuracy_rate: number;
  is_sufficient: boolean;
}

export interface DifficultyInsightItem {
  difficulty: QuestionDifficulty;
  label: string;
  total_answered: number;
  correct_count: number;
  accuracy_rate: number | null;
}

export interface ScoreTrendPoint {
  attempt_id: string;
  exam_id: string;
  exam_title: string;
  grade_id: number;
  category: ExamCategory;
  score: number;
  max_score: number;
  percent_score: number;
  submitted_at: string;
}

export interface WeeklyReviewSuggestion {
  grade_id: number;
  topic: string;
  chapter_id: string | null;
  chapter_title: string | null;
  total_answered: number;
  correct_count: number;
  accuracy_rate: number;
  reason: string;
  mistakes_link: {
    grade_id: number;
    topic: string;
  };
  related_lesson: {
    id: string;
    title: string;
    slug: string;
    grade_id: number;
  } | null;
  related_exam: {
    id: string;
    title: string;
    grade_id: number;
    category: ExamCategory;
  } | null;
}

export interface StudentInsightsResponse {
  grade_filter: 10 | 11 | 12 | null;
  summary: {
    total_submitted_attempts: number;
    total_answered_questions: number;
    overall_accuracy_rate: number | null;
    average_percent_score: number | null;
    latest_percent_score: number | null;
    previous_percent_score: number | null;
    score_delta_percent: number | null;
    min_answers_for_diagnosis: number;
    has_enough_data_for_weakness: boolean;
  };
  topics: TopicInsightItem[];
  by_difficulty: DifficultyInsightItem[];
  score_trend: ScoreTrendPoint[];
  strengths: TopicInsightItem[];
  weak_topics: TopicInsightItem[];
  weekly_suggestions: WeeklyReviewSuggestion[];
}

// Matches studentMistakes.service.ts topic resolution identically
function resolveQuestionTopic(tags: string[] | null, chapterTitle: string | null): string {
  const firstTag = Array.isArray(tags) && typeof tags[0] === 'string' ? tags[0].trim() : '';
  if (firstTag.length > 0) return firstTag;
  const trimmedChapter = chapterTitle?.trim() ?? '';
  if (trimmedChapter.length > 0) return trimmedChapter;
  return 'Chưa phân loại';
}

function normalizeForMatch(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/gi, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function computeTitleOverlapScore(candidateTitle: string, topic: string): number {
  const normCandidate = normalizeForMatch(candidateTitle);
  const normTopic = normalizeForMatch(topic);
  if (!normCandidate || !normTopic || normTopic === 'chua phan loai') return 0;

  if (normCandidate === normTopic) return 100;
  if (normTopic.length >= 3 && normCandidate.includes(normTopic)) return 80;
  if (normCandidate.length >= 4 && normTopic.includes(normCandidate)) return 60;

  const topicWords = normTopic.split(' ').filter((w) => w.length >= 2);
  if (topicWords.length === 0) return 0;
  const candidateWords = new Set(normCandidate.split(' ').filter((w) => w.length >= 2));

  let matched = 0;
  for (const word of topicWords) {
    if (candidateWords.has(word)) matched += 1;
  }

  if (topicWords.length === 1) {
    return matched === 1 && topicWords[0]!.length >= 3 ? 40 : 0;
  }

  return matched >= 2 ? 20 + matched * 10 : 0;
}

interface TopicBucketInternal {
  gradeId: number;
  topic: string;
  totalAnswered: number;
  correctCount: number;
  chapterCounts: Map<string, { count: number; title: string | null }>;
}

function pickPrimaryChapter(
  chapterCounts: Map<string, { count: number; title: string | null }>,
): { chapterId: string | null; chapterTitle: string | null } {
  let bestId: string | null = null;
  let bestCount = -1;
  let bestTitle: string | null = null;

  for (const [id, info] of chapterCounts.entries()) {
    if (info.count > bestCount || (info.count === bestCount && bestId !== null && id < bestId)) {
      bestId = id;
      bestCount = info.count;
      bestTitle = info.title;
    }
  }

  return { chapterId: bestId, chapterTitle: bestTitle };
}

export async function getStudentInsights(
  studentId: string,
  query: StudentInsightsQuery,
): Promise<StudentInsightsResponse> {
  const gradeFilter = query.grade as 10 | 11 | 12 | undefined;

  const [gradedAnswers, submittedAttempts] = await Promise.all([
    listSubmittedGradedAnswersForStudent(studentId, gradeFilter),
    listSubmittedAttemptsForStudent(studentId, gradeFilter),
  ]);

  // 1. Aggregate by (grade_id, topic) and by difficulty
  const topicBuckets = new Map<string, TopicBucketInternal>();
  const difficultyTotals = new Map<QuestionDifficulty, { total: number; correct: number }>();
  for (const meta of DIFFICULTY_META) {
    difficultyTotals.set(meta.difficulty, { total: 0, correct: 0 });
  }

  let totalAnsweredQuestions = 0;
  let totalCorrectQuestions = 0;

  for (const row of gradedAnswers) {
    if (row.isCorrect === null) continue;

    totalAnsweredQuestions += 1;
    const isCorrect = row.isCorrect === true;
    if (isCorrect) totalCorrectQuestions += 1;

    // Difficulty bucket
    const diffBucket = difficultyTotals.get(row.difficulty);
    if (diffBucket) {
      diffBucket.total += 1;
      if (isCorrect) diffBucket.correct += 1;
    }

    // Topic bucket
    const topic = resolveQuestionTopic(row.tags, row.chapterTitle ?? null);
    const key = `${row.gradeId}::${topic}`;
    let bucket = topicBuckets.get(key);
    if (!bucket) {
      bucket = {
        gradeId: row.gradeId,
        topic,
        totalAnswered: 0,
        correctCount: 0,
        chapterCounts: new Map(),
      };
      topicBuckets.set(key, bucket);
    }

    bucket.totalAnswered += 1;
    if (isCorrect) bucket.correctCount += 1;

    if (row.chapterId) {
      const chEntry = bucket.chapterCounts.get(row.chapterId);
      if (chEntry) {
        chEntry.count += 1;
        if (!chEntry.title && row.chapterTitle) {
          chEntry.title = row.chapterTitle;
        }
      } else {
        bucket.chapterCounts.set(row.chapterId, {
          count: 1,
          title: row.chapterTitle ?? null,
        });
      }
    }
  }

  const topics: TopicInsightItem[] = Array.from(topicBuckets.values())
    .map((bucket) => {
      const { chapterId, chapterTitle } = pickPrimaryChapter(bucket.chapterCounts);
      const accuracyRate = Math.round((bucket.correctCount / bucket.totalAnswered) * 100);
      return {
        grade_id: bucket.gradeId,
        topic: bucket.topic,
        chapter_id: chapterId,
        chapter_title: chapterTitle,
        total_answered: bucket.totalAnswered,
        correct_count: bucket.correctCount,
        accuracy_rate: accuracyRate,
        is_sufficient: bucket.totalAnswered >= MIN_ANSWERS_FOR_DIAGNOSIS,
      };
    })
    .sort((a, b) => {
      if (a.is_sufficient !== b.is_sufficient) return a.is_sufficient ? -1 : 1;
      if (a.accuracy_rate !== b.accuracy_rate) return a.accuracy_rate - b.accuracy_rate;
      if (b.total_answered !== a.total_answered) return b.total_answered - a.total_answered;
      return a.topic.localeCompare(b.topic, 'vi');
    });

  const byDifficulty: DifficultyInsightItem[] = DIFFICULTY_META.map((meta) => {
    const stat = difficultyTotals.get(meta.difficulty)!;
    return {
      difficulty: meta.difficulty,
      label: meta.label,
      total_answered: stat.total,
      correct_count: stat.correct,
      accuracy_rate: stat.total > 0 ? Math.round((stat.correct / stat.total) * 100) : null,
    };
  });

  // 2. Score trend (chronological oldest -> newest, capped at last 20)
  const chronologicalAttempts = [...submittedAttempts].sort((a, b) => {
    const aTime = (a.submittedAt ?? a.startedAt).getTime();
    const bTime = (b.submittedAt ?? b.startedAt).getTime();
    if (aTime !== bTime) return aTime - bTime;
    const aStart = a.startedAt.getTime();
    const bStart = b.startedAt.getTime();
    if (aStart !== bStart) return aStart - bStart;
    return a.attemptId.localeCompare(b.attemptId);
  });

  const allTrendPoints: ScoreTrendPoint[] = chronologicalAttempts.map((attempt) => {
    const score = attempt.score ?? 0;
    const maxScore = attempt.maxScore;
    const percentScore = maxScore > 0 ? Math.round((score / maxScore) * 100) : 0;
    const submittedAt = attempt.submittedAt ?? attempt.startedAt;
    return {
      attempt_id: attempt.attemptId,
      exam_id: attempt.examId,
      exam_title: attempt.examTitle,
      grade_id: attempt.gradeId,
      category: attempt.category,
      score,
      max_score: maxScore,
      percent_score: percentScore,
      submitted_at: submittedAt.toISOString(),
    };
  });

  const scoreTrend = allTrendPoints.slice(-MAX_SCORE_TREND_ITEMS);

  // 3. Summary metrics
  const totalSubmittedAttempts = allTrendPoints.length;
  const overallAccuracyRate =
    totalAnsweredQuestions > 0
      ? Math.round((totalCorrectQuestions / totalAnsweredQuestions) * 100)
      : null;

  const averagePercentScore =
    totalSubmittedAttempts > 0
      ? Math.round(
          allTrendPoints.reduce((acc, item) => acc + item.percent_score, 0) /
            totalSubmittedAttempts,
        )
      : null;

  const latestPercentScore =
    totalSubmittedAttempts >= 1 ? allTrendPoints[totalSubmittedAttempts - 1]!.percent_score : null;
  const previousPercentScore =
    totalSubmittedAttempts >= 2 ? allTrendPoints[totalSubmittedAttempts - 2]!.percent_score : null;
  const scoreDeltaPercent =
    latestPercentScore !== null && previousPercentScore !== null
      ? latestPercentScore - previousPercentScore
      : null;

  // 4. Strengths & Weaknesses (strictly enforce >= MIN_ANSWERS_FOR_DIAGNOSIS)
  const hasEnoughDataForWeakness = topics.some((t) => t.is_sufficient);

  const strengths = topics
    .filter(
      (t) =>
        t.total_answered >= MIN_ANSWERS_FOR_DIAGNOSIS &&
        t.accuracy_rate >= STRENGTH_ACCURACY_THRESHOLD,
    )
    .sort((a, b) => {
      if (b.accuracy_rate !== a.accuracy_rate) return b.accuracy_rate - a.accuracy_rate;
      if (b.total_answered !== a.total_answered) return b.total_answered - a.total_answered;
      return a.topic.localeCompare(b.topic, 'vi');
    })
    .slice(0, MAX_STRENGTHS);

  const weakTopics = topics
    .filter(
      (t) =>
        t.total_answered >= MIN_ANSWERS_FOR_DIAGNOSIS &&
        t.accuracy_rate < WEAKNESS_ACCURACY_THRESHOLD,
    )
    .sort((a, b) => {
      if (a.accuracy_rate !== b.accuracy_rate) return a.accuracy_rate - b.accuracy_rate;
      if (b.total_answered !== a.total_answered) return b.total_answered - a.total_answered;
      return a.topic.localeCompare(b.topic, 'vi');
    })
    .slice(0, MAX_WEAK_TOPICS);

  // 5. Weekly review suggestions (top 3 weak topics, strictly real published DB links)
  const suggestionTargets = weakTopics.slice(0, MAX_WEEKLY_SUGGESTIONS);
  const suggestionGrades = Array.from(new Set(suggestionTargets.map((t) => t.grade_id)));

  const [publishedLessons, publishedExams] =
    suggestionTargets.length > 0
      ? await Promise.all([
          listPublishedLessonsByGrades(suggestionGrades),
          listPublishedExamsByGrades(suggestionGrades),
        ])
      : [[], []];

  const weeklySuggestions: WeeklyReviewSuggestion[] = suggestionTargets.map((target) => {
    // Match related published lesson (ONLY published lessons in published chapters)
    let matchedLesson: (typeof publishedLessons)[number] | null = null;

    if (target.chapter_id) {
      const chapterLessons = publishedLessons.filter((l) => l.chapterId === target.chapter_id);
      if (chapterLessons.length > 0) {
        let best = chapterLessons[0]!;
        let bestScore = computeTitleOverlapScore(best.title, target.topic);
        for (const candidate of chapterLessons.slice(1)) {
          const score = computeTitleOverlapScore(candidate.title, target.topic);
          if (score > bestScore) {
            best = candidate;
            bestScore = score;
          }
        }
        matchedLesson = best;
      }
    }

    if (!matchedLesson) {
      const gradeLessons = publishedLessons.filter((l) => l.gradeId === target.grade_id);
      let best: (typeof publishedLessons)[number] | null = null;
      let bestScore = 0;
      for (const candidate of gradeLessons) {
        const lessonScore = computeTitleOverlapScore(candidate.title, target.topic);
        const chapterScore = computeTitleOverlapScore(candidate.chapterTitle, target.topic);
        const score = Math.max(lessonScore, chapterScore);
        if (score > bestScore) {
          best = candidate;
          bestScore = score;
        }
      }
      matchedLesson = best;
    }

    // Match related published exam (ONLY published exams, category = 'practice' preferred)
    let matchedExam: (typeof publishedExams)[number] | null = null;

    const chapterExams = target.chapter_id
      ? publishedExams.filter((e) => e.chapterId === target.chapter_id)
      : [];

    if (chapterExams.length > 0) {
      const sorted = [...chapterExams].sort((a, b) => {
        const catDiff = EXAM_CATEGORY_PRIORITY[a.category] - EXAM_CATEGORY_PRIORITY[b.category];
        if (catDiff !== 0) return catDiff;
        const overlapDiff =
          computeTitleOverlapScore(b.title, target.topic) -
          computeTitleOverlapScore(a.title, target.topic);
        if (overlapDiff !== 0) return overlapDiff;
        return a.title.localeCompare(b.title, 'vi');
      });
      matchedExam = sorted[0] ?? null;
    } else {
      const gradeExams = publishedExams.filter((e) => e.gradeId === target.grade_id);
      if (gradeExams.length > 0) {
        const sorted = [...gradeExams].sort((a, b) => {
          const aOverlap = computeTitleOverlapScore(a.title, target.topic) > 0 ? 1 : 0;
          const bOverlap = computeTitleOverlapScore(b.title, target.topic) > 0 ? 1 : 0;
          if (bOverlap !== aOverlap) return bOverlap - aOverlap;
          const catDiff = EXAM_CATEGORY_PRIORITY[a.category] - EXAM_CATEGORY_PRIORITY[b.category];
          if (catDiff !== 0) return catDiff;
          return a.title.localeCompare(b.title, 'vi');
        });
        matchedExam = sorted[0] ?? null;
      }
    }

    return {
      grade_id: target.grade_id,
      topic: target.topic,
      chapter_id: target.chapter_id,
      chapter_title: target.chapter_title,
      total_answered: target.total_answered,
      correct_count: target.correct_count,
      accuracy_rate: target.accuracy_rate,
      reason: `Bạn mới trả lời đúng ${target.correct_count}/${target.total_answered} câu (${target.accuracy_rate}%) ở chuyên đề này.`,
      mistakes_link: {
        grade_id: target.grade_id,
        topic: target.topic,
      },
      related_lesson: matchedLesson
        ? {
            id: matchedLesson.id,
            title: matchedLesson.title,
            slug: matchedLesson.slug,
            grade_id: matchedLesson.gradeId,
          }
        : null,
      related_exam: matchedExam
        ? {
            id: matchedExam.id,
            title: matchedExam.title,
            grade_id: matchedExam.gradeId,
            category: matchedExam.category,
          }
        : null,
    };
  });

  return {
    grade_filter: gradeFilter ?? null,
    summary: {
      total_submitted_attempts: totalSubmittedAttempts,
      total_answered_questions: totalAnsweredQuestions,
      overall_accuracy_rate: overallAccuracyRate,
      average_percent_score: averagePercentScore,
      latest_percent_score: latestPercentScore,
      previous_percent_score: previousPercentScore,
      score_delta_percent: scoreDeltaPercent,
      min_answers_for_diagnosis: MIN_ANSWERS_FOR_DIAGNOSIS,
      has_enough_data_for_weakness: hasEnoughDataForWeakness,
    },
    topics,
    by_difficulty: byDifficulty,
    score_trend: scoreTrend,
    strengths,
    weak_topics: weakTopics,
    weekly_suggestions: weeklySuggestions,
  };
}
