import type { LessonKind } from '../../db/schema.js';
import { AppError } from '../../utils/errors.js';
import { finalizeExpiredTimedAttemptIfNeeded } from '../student-exams/studentExams.service.js';
import {
  listPublishedLessonsForTutor,
  listStudentInProgressAttempts,
  listStudentSubmittedMistakeTopicRows,
} from './studentTutor.repository.js';
import type { QueryStudentTutorBody } from './studentTutor.schema.js';

const TUTOR_DISCLAIMER =
  'Trợ lý tra cứu nội bộ CHEMORA (không phải AI tạo sinh). Kết quả chỉ tổng hợp từ bài học đã xuất bản, công thức chuẩn GDPT 2018 và sổ câu sai của chính bạn.';

const MAX_LESSON_MATCHES = 6;
const MAX_MISTAKE_TOPICS = 5;
const MAX_SNIPPET_LENGTH = 240;

const VIETNAMESE_STOPWORDS = new Set([
  'la',
  'gi',
  'cua',
  'va',
  'cac',
  'cho',
  'hoi',
  've',
  'nhu',
  'the',
  'nao',
  'cach',
  'trong',
  'voi',
  'mot',
  'nhung',
  'khi',
  'hay',
  'giup',
  'toi',
  'em',
  'minh',
  'tim',
  'kiem',
  'tra',
  'cuu',
  'hoc',
  'tap',
  'khong',
  'co',
  'nay',
  'do',
  'day',
  'kia',
  'duoc',
  'da',
  'se',
  'dang',
  'rat',
  'nhieu',
  'hon',
  'nhat',
  'de',
  'bang',
  'bao',
  'nhieu',
]);

export interface TutorLessonMatch {
  lesson_id: string;
  slug: string;
  title: string;
  chapter_title: string;
  grade_id: number;
  lesson_kind: LessonKind;
  snippet: string;
  url: string;
}

export interface TutorMistakeTopic {
  topic: string;
  grade_id: number;
  mistake_count: number;
  unresolved_count: number;
  url: string;
}

export interface StudentTutorResponse {
  mode: 'local_grounded_lookup';
  is_generative_ai: false;
  disclaimer: string;
  query: string;
  normalized_query: string;
  grade_filter: number | null;
  study_steps: string[];
  lesson_matches: TutorLessonMatch[];
  mistake_topics: TutorMistakeTopic[];
}

export function normalizeVietnameseText(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function tokenizeQuery(normalizedQuery: string): string[] {
  const rawTokens = normalizedQuery.split(' ').filter(Boolean);
  const meaningful = rawTokens.filter(
    (token) => token.length >= 2 && !VIETNAMESE_STOPWORDS.has(token),
  );
  const base =
    meaningful.length > 0
      ? meaningful
      : rawTokens.filter((token) => token.length >= 2);
  const fallback = base.length > 0 ? base : rawTokens;
  return Array.from(new Set(fallback));
}

function containsWholeWord(haystack: string, needle: string): boolean {
  if (!haystack || !needle) return false;
  return ` ${haystack} `.includes(` ${needle} `);
}

function matchesToken(haystack: string, token: string): boolean {
  if (!haystack || !token) return false;
  if (token.length <= 2) {
    return containsWholeWord(haystack, token);
  }
  return haystack.includes(token);
}

interface QueryMatchSpec {
  normalizedQuery: string;
  tokens: string[];
  tokensPhrase: string;
  bigrams: string[];
}

function buildQueryMatchSpec(normalizedQuery: string, tokens: string[]): QueryMatchSpec {
  const bigrams: string[] = [];
  for (let i = 0; i < tokens.length - 1; i += 1) {
    bigrams.push(`${tokens[i]} ${tokens[i + 1]}`);
  }
  return {
    normalizedQuery,
    tokens,
    tokensPhrase: tokens.join(' '),
    bigrams,
  };
}

function matchesNormalizedFields(
  fields: string[],
  spec: QueryMatchSpec,
  matchedTokens: number,
): boolean {
  const { normalizedQuery, tokens, tokensPhrase, bigrams } = spec;
  if (tokens.length === 0 || matchedTokens === 0) return false;

  const nonEmptyFields = fields.filter(Boolean);
  if (nonEmptyFields.length === 0) return false;

  if (tokens.length === 1) {
    const singleToken = tokens[0]!;
    return nonEmptyFields.some((field) => matchesToken(field, singleToken));
  }

  const hasExactPhrase = nonEmptyFields.some(
    (field) =>
      containsWholeWord(field, tokensPhrase) ||
      (normalizedQuery !== tokensPhrase && containsWholeWord(field, normalizedQuery)),
  );

  if (tokens.length === 2) {
    return hasExactPhrase;
  }

  if (hasExactPhrase) return true;

  const hasBigramInSingleField = bigrams.some((bigram) =>
    nonEmptyFields.some((field) => containsWholeWord(field, bigram)),
  );
  const halfThreshold = Math.ceil(tokens.length * 0.5);
  const highThreshold = Math.ceil(tokens.length * 0.75);

  return (hasBigramInSingleField && matchedTokens >= halfThreshold) || matchedTokens >= highThreshold;
}

function stripMarkdownToPlainText(markdown: string): string {
  let text = markdown;

  // Strip fenced code delimiters while keeping readable content
  text = text.replace(/```[a-zA-Z0-9_-]*\s*/g, ' ').replace(/```/g, ' ');
  // Strip any raw HTML tags
  text = text.replace(/<[^>]*>/g, ' ');
  // Convert images and links to readable text
  text = text.replace(/!\[([^\]]*)\]\([^)]*\)/g, ' $1 ');
  text = text.replace(/\[([^\]]+)\]\([^)]*\)/g, ' $1 ');
  // Unwrap common chemistry/math LaTeX helpers
  text = text.replace(/\\ce\{([^{}]*)\}/g, '$1');
  text = text.replace(/\\text\{([^{}]*)\}/g, '$1');
  text = text.replace(/\\frac\{([^{}]*)\}\{([^{}]*)\}/g, '$1/$2');
  text = text.replace(/\$\$/g, ' ').replace(/\$/g, ' ');
  text = text.replace(/\\[a-zA-Z]+/g, ' ');
  text = text.replace(/[{}]/g, '');
  // Remove Markdown structural punctuation
  text = text.replace(/^\s*#{1,6}\s+/gm, ' ');
  text = text.replace(/^\s*>\s?/gm, ' ');
  text = text.replace(/^\s*[-*+]\s+/gm, ' ');
  text = text.replace(/^\s*\d+\.\s+/gm, ' ');
  text = text.replace(/^\s*\|?[\s:-]+\|[\s|:-]*$/gm, ' ');
  text = text.replace(/\|/g, ' ');
  text = text.replace(/(\*\*|__|~~|`|\*|_)/g, '');
  // Ensure no stray angle brackets remain
  text = text.replace(/[<>]/g, ' ');

  return text.replace(/\s+/g, ' ').trim();
}

function truncateText(text: string, maxLen: number): string {
  if (text.length <= maxLen) return text;
  const slice = text.slice(0, maxLen - 1);
  const lastSpace = slice.lastIndexOf(' ');
  const cut = lastSpace >= Math.floor(maxLen * 0.6) ? slice.slice(0, lastSpace) : slice;
  return `${cut.trimEnd()}…`;
}

function findApproximateMatchOffset(plainText: string, tokens: string[]): number {
  if (!plainText || tokens.length === 0) return -1;
  const words = plainText.split(' ');
  let offset = 0;

  for (const word of words) {
    const normalizedWord = normalizeVietnameseText(word);
    if (normalizedWord) {
      for (const token of tokens) {
        if (matchesToken(normalizedWord, token)) {
          return offset;
        }
      }
    }
    offset += word.length + 1;
  }

  return -1;
}

function buildLessonSnippet(
  summary: string | null,
  plainContent: string,
  tokens: string[],
): string {
  const plainSummary = summary ? stripMarkdownToPlainText(summary) : '';

  if (plainSummary) {
    const normSummary = normalizeVietnameseText(plainSummary);
    if (tokens.some((token) => matchesToken(normSummary, token))) {
      return truncateText(plainSummary, MAX_SNIPPET_LENGTH);
    }
  }

  if (plainContent) {
    const matchOffset = findApproximateMatchOffset(plainContent, tokens);
    if (matchOffset > 40) {
      const startTarget = Math.max(0, matchOffset - 50);
      const nextSpace = plainContent.indexOf(' ', startTarget);
      const windowStart =
        startTarget === 0
          ? 0
          : nextSpace !== -1 && nextSpace < matchOffset
            ? nextSpace + 1
            : startTarget;
      const excerpt = plainContent.slice(windowStart).trim();
      const prefix = windowStart > 0 ? '…' : '';
      return `${prefix}${truncateText(excerpt, MAX_SNIPPET_LENGTH - prefix.length)}`;
    }
    return truncateText(plainContent, MAX_SNIPPET_LENGTH);
  }

  return truncateText(plainSummary, MAX_SNIPPET_LENGTH);
}

function resolveQuestionTopic(tags: string[] | null, chapterTitle: string | null): string {
  const firstTag = Array.isArray(tags) && typeof tags[0] === 'string' ? tags[0].trim() : '';
  if (firstTag.length > 0) return firstTag;
  const trimmedChapter = chapterTitle?.trim() ?? '';
  if (trimmedChapter.length > 0) return trimmedChapter;
  return 'Chưa phân loại';
}

function buildGroundedStudySteps(input: {
  query: string;
  gradeFilter: number | null;
  lessonMatches: TutorLessonMatch[];
  mistakeTopics: TutorMistakeTopic[];
}): string[] {
  const { query, gradeFilter, lessonMatches, mistakeTopics } = input;
  const steps: string[] = [];

  if (lessonMatches.length === 0 && mistakeTopics.length === 0) {
    steps.push(
      `Chưa tìm thấy bài học đã xuất bản hoặc chủ đề câu sai khớp trực tiếp với "${query}". Hãy thử rút gọn từ khóa còn 2–3 từ khóa Hóa học trọng tâm (ví dụ: "nguyên tử", "pH", "tốc độ phản ứng", "ester").`,
    );
    if (gradeFilter !== null) {
      steps.push(
        `Bạn đang lọc riêng Hóa học ${gradeFilter}. Hãy chuyển bộ lọc sang "Tất cả" để tra cứu xuyên suốt chương trình lớp 10–12.`,
      );
    } else {
      steps.push(
        'Mở mục Bài học để duyệt theo từng chương và kiểm tra Sổ tay công thức chuẩn GDPT 2018 cho các ký hiệu, đơn vị đo liên quan.',
      );
    }
    steps.push(
      'Sử dụng Phòng thí nghiệm ảo CHEMORA LAB để quan sát trực quan các mô phỏng pH, cấu tạo nguyên tử, liên kết hóa học hoặc tốc độ phản ứng.',
    );
    return steps;
  }

  if (lessonMatches.length > 0) {
    const topLesson = lessonMatches[0]!;
    steps.push(
      `Ôn lại kiến thức nền trong bài "${topLesson.title}" (Hóa học ${topLesson.grade_id} — ${topLesson.chapter_title}) để nắm chắc khái niệm và quy luật chính.`,
    );
  } else {
    steps.push(
      'Chưa có bài học lý thuyết khớp trực tiếp với từ khóa này; hãy mở mục Bài học theo đúng khối lớp để rà soát chương tương ứng.',
    );
  }

  steps.push(
    'Đối chiếu các công thức chuẩn GDPT 2018 khớp từ khóa (nếu có) và kiểm tra kỹ ký hiệu đại lượng, đơn vị đo cùng điều kiện áp dụng trước khi tính toán.',
  );

  if (mistakeTopics.length > 0) {
    const topMistake = mistakeTopics[0]!;
    steps.push(
      `Ưu tiên rà soát lại chủ đề "${topMistake.topic}" (Hóa học ${topMistake.grade_id}) trong Sổ câu sai — hiện có ${topMistake.unresolved_count}/${topMistake.mistake_count} câu chưa đánh dấu đã khắc phục.`,
    );
  } else {
    steps.push(
      'Chưa ghi nhận chủ đề câu sai trùng khớp trong lịch sử bài đã nộp; bạn có thể kết hợp mô phỏng trong Phòng thí nghiệm ảo để củng cố trực quan.',
    );
  }

  steps.push(
    'Sau khi ôn xong phần lý thuyết và công thức, hãy làm một đề luyện tập ngắn trong mục Ôn thi & Đề kiểm tra để tự kiểm chứng mức độ nắm bài.',
  );

  return steps;
}

export async function queryStudentTutor(
  studentId: string,
  body: QueryStudentTutorBody,
): Promise<StudentTutorResponse> {
  // 1. CRITICAL SERVER-SIDE ACTIVE-ATTEMPT GATE (runs BEFORE any retrieval)
  const inProgressAttempts = await listStudentInProgressAttempts(studentId);
  let hasBlockingActiveAttempt = false;

  for (const attempt of inProgressAttempts) {
    if (attempt.examCategory !== 'practice') {
      const outcome = await finalizeExpiredTimedAttemptIfNeeded({
        id: attempt.id,
        examId: attempt.examId,
        status: attempt.status,
        examCategory: attempt.examCategory,
        expiresAt: attempt.expiresAt,
        draftAnswersJson: attempt.draftAnswersJson,
      });
      if (outcome.finalized) {
        continue;
      }
    }
    hasBlockingActiveAttempt = true;
  }

  if (hasBlockingActiveAttempt) {
    throw new AppError(
      409,
      'ACTIVE_ATTEMPT_IN_PROGRESS',
      'Bạn đang có bài thi chưa nộp. Vui lòng hoàn thành và nộp bài trước khi sử dụng Trợ lý tra cứu.',
    );
  }

  // 2. Normalize & tokenize query
  const trimmedQuery = body.query.trim();
  const normalizedQuery = normalizeVietnameseText(trimmedQuery);
  const tokens = tokenizeQuery(normalizedQuery);
  const querySpec = buildQueryMatchSpec(normalizedQuery, tokens);
  const gradeFilter: number | null =
    body.grade === 10 || body.grade === 11 || body.grade === 12 ? body.grade : null;

  // 3. Strictly grounded local retrieval (published lessons + own submitted mistake topics only)
  const [publishedLessons, submittedMistakeRows] = await Promise.all([
    listPublishedLessonsForTutor(gradeFilter),
    listStudentSubmittedMistakeTopicRows(studentId, gradeFilter),
  ]);

  // 3a. Score & rank published lessons (parent chapter MUST also be published)
  const scoredLessons: Array<{
    score: number;
    gradeId: number;
    chapterOrderIndex: number;
    orderIndex: number;
    match: TutorLessonMatch;
  }> = [];

  if (normalizedQuery.length > 0 && tokens.length > 0) {
    for (const row of publishedLessons) {
      const plainContent = stripMarkdownToPlainText(row.contentMd);
      const normTitle = normalizeVietnameseText(row.title);
      const normChapter = normalizeVietnameseText(row.chapterTitle);
      const normSummary = normalizeVietnameseText(row.summary ?? '');
      const normContent = normalizeVietnameseText(plainContent);
      const lessonFields = [normTitle, normChapter, normSummary, normContent];

      let score = 0;
      let matchedTokens = 0;

      const phraseMatchesTitle =
        normalizedQuery.length >= 2 &&
        (containsWholeWord(normTitle, normalizedQuery) ||
          containsWholeWord(normTitle, querySpec.tokensPhrase));
      const phraseMatchesChapter =
        normalizedQuery.length >= 2 &&
        (containsWholeWord(normChapter, normalizedQuery) ||
          containsWholeWord(normChapter, querySpec.tokensPhrase));
      const phraseMatchesSummary =
        normalizedQuery.length >= 2 &&
        (containsWholeWord(normSummary, normalizedQuery) ||
          containsWholeWord(normSummary, querySpec.tokensPhrase));
      const phraseMatchesContent =
        normalizedQuery.length >= 2 &&
        (containsWholeWord(normContent, normalizedQuery) ||
          containsWholeWord(normContent, querySpec.tokensPhrase));

      if (phraseMatchesTitle) {
        score += 100;
      }
      if (phraseMatchesChapter) {
        score += 60;
      }
      if (phraseMatchesSummary) {
        score += 45;
      }
      if (phraseMatchesContent) {
        score += 30;
      }

      for (const token of tokens) {
        let tokenHit = false;
        if (matchesToken(normTitle, token)) {
          score += 25;
          tokenHit = true;
        }
        if (matchesToken(normChapter, token)) {
          score += 15;
          tokenHit = true;
        }
        if (matchesToken(normSummary, token)) {
          score += 12;
          tokenHit = true;
        }
        if (matchesToken(normContent, token)) {
          score += 6;
          tokenHit = true;
        }
        if (tokenHit) {
          matchedTokens += 1;
        }
      }

      if (score === 0 || !matchesNormalizedFields(lessonFields, querySpec, matchedTokens)) {
        continue;
      }

      if (tokens.length > 1 && matchedTokens === tokens.length) {
        score += 35;
      }

      scoredLessons.push({
        score,
        gradeId: row.gradeId,
        chapterOrderIndex: row.chapterOrderIndex,
        orderIndex: row.orderIndex,
        match: {
          lesson_id: row.lessonId,
          slug: row.slug,
          title: row.title,
          chapter_title: row.chapterTitle,
          grade_id: row.gradeId,
          lesson_kind: row.lessonKind,
          snippet: buildLessonSnippet(row.summary, plainContent, tokens),
          url: `/app/lessons/${row.slug}`,
        },
      });
    }
  }

  scoredLessons.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (a.gradeId !== b.gradeId) return a.gradeId - b.gradeId;
    if (a.chapterOrderIndex !== b.chapterOrderIndex) {
      return a.chapterOrderIndex - b.chapterOrderIndex;
    }
    return a.orderIndex - b.orderIndex;
  });

  const lessonMatches = scoredLessons.slice(0, MAX_LESSON_MATCHES).map((entry) => entry.match);

  // 3b. Aggregate & match student's OWN submitted mistake topics (topic metadata ONLY)
  const uniqueMistakeQuestions = new Map<
    string,
    {
      gradeId: number;
      topic: string;
      extraTags: string[];
      latestWrongAt: Date;
      reviewIsResolved: boolean;
      reviewResolvedAt: Date | null;
    }
  >();

  for (const row of submittedMistakeRows) {
    const wrongAt = row.attemptSubmittedAt ?? row.attemptStartedAt;
    const topic = resolveQuestionTopic(row.tags, row.chapterTitle ?? null);
    const extraTags = Array.isArray(row.tags)
      ? row.tags.filter((t): t is string => typeof t === 'string' && t.trim().length > 0)
      : [];

    const existing = uniqueMistakeQuestions.get(row.questionId);
    if (!existing) {
      uniqueMistakeQuestions.set(row.questionId, {
        gradeId: row.gradeId,
        topic,
        extraTags,
        latestWrongAt: wrongAt,
        reviewIsResolved: Boolean(row.reviewIsResolved),
        reviewResolvedAt: row.reviewResolvedAt ?? null,
      });
    } else if (wrongAt.getTime() >= existing.latestWrongAt.getTime()) {
      existing.latestWrongAt = wrongAt;
    }
  }

  const topicBuckets = new Map<
    string,
    {
      topic: string;
      gradeId: number;
      mistakeCount: number;
      unresolvedCount: number;
      tagPool: Set<string>;
    }
  >();

  for (const item of uniqueMistakeQuestions.values()) {
    const isResolved = Boolean(
      item.reviewIsResolved &&
        item.reviewResolvedAt &&
        item.reviewResolvedAt.getTime() >= item.latestWrongAt.getTime(),
    );

    const key = `${item.gradeId}::${item.topic}`;
    const bucket = topicBuckets.get(key);
    if (!bucket) {
      topicBuckets.set(key, {
        topic: item.topic,
        gradeId: item.gradeId,
        mistakeCount: 1,
        unresolvedCount: isResolved ? 0 : 1,
        tagPool: new Set(item.extraTags),
      });
    } else {
      bucket.mistakeCount += 1;
      if (!isResolved) bucket.unresolvedCount += 1;
      for (const tag of item.extraTags) {
        bucket.tagPool.add(tag);
      }
    }
  }

  const scoredMistakeTopics: Array<{
    score: number;
    entry: TutorMistakeTopic;
  }> = [];

  if (normalizedQuery.length > 0 && tokens.length > 0) {
    for (const bucket of topicBuckets.values()) {
      const normTopic = normalizeVietnameseText(bucket.topic);
      const normalizedTags = Array.from(bucket.tagPool)
        .map((tag) => normalizeVietnameseText(tag))
        .filter(Boolean);
      const topicFields = [normTopic, ...normalizedTags];

      let score = 0;
      let matchedTokens = 0;

      if (
        normalizedQuery.length >= 2 &&
        (containsWholeWord(normTopic, normalizedQuery) ||
          containsWholeWord(normTopic, querySpec.tokensPhrase))
      ) {
        score += 100;
      }

      for (const token of tokens) {
        let hit = false;
        if (matchesToken(normTopic, token)) {
          score += 25;
          hit = true;
        } else if (normalizedTags.some((tag) => matchesToken(tag, token))) {
          score += 12;
          hit = true;
        }
        if (hit) matchedTokens += 1;
      }

      if (score === 0 || !matchesNormalizedFields(topicFields, querySpec, matchedTokens)) {
        continue;
      }
      if (tokens.length > 1 && matchedTokens === tokens.length) {
        score += 25;
      }

      scoredMistakeTopics.push({
        score,
        entry: {
          topic: bucket.topic,
          grade_id: bucket.gradeId,
          mistake_count: bucket.mistakeCount,
          unresolved_count: bucket.unresolvedCount,
          url: `/app/library/mistakes?grade=${bucket.gradeId}&topic=${encodeURIComponent(bucket.topic)}`,
        },
      });
    }
  }

  scoredMistakeTopics.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (b.entry.unresolved_count !== a.entry.unresolved_count) {
      return b.entry.unresolved_count - a.entry.unresolved_count;
    }
    if (b.entry.mistake_count !== a.entry.mistake_count) {
      return b.entry.mistake_count - a.entry.mistake_count;
    }
    return a.entry.topic.localeCompare(b.entry.topic, 'vi');
  });

  const mistakeTopics = scoredMistakeTopics
    .slice(0, MAX_MISTAKE_TOPICS)
    .map((item) => item.entry);

  const studySteps = buildGroundedStudySteps({
    query: trimmedQuery,
    gradeFilter,
    lessonMatches,
    mistakeTopics,
  });

  return {
    mode: 'local_grounded_lookup',
    is_generative_ai: false,
    disclaimer: TUTOR_DISCLAIMER,
    query: trimmedQuery,
    normalized_query: normalizedQuery,
    grade_filter: gradeFilter,
    study_steps: studySteps,
    lesson_matches: lessonMatches,
    mistake_topics: mistakeTopics,
  };
}
