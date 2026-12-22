import { apiRequest } from './httpClient';

export type TutorGradeFilter = 10 | 11 | 12;

export interface TutorLessonMatch {
  lesson_id: string;
  slug: string;
  title: string;
  chapter_title: string;
  grade_id: number;
  lesson_kind: 'curriculum' | 'everyday';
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

export interface StudentTutorQueryInput {
  query: string;
  grade?: TutorGradeFilter | null;
}

export const studentTutorQueryKeys = {
  all: ['student', 'tutor'] as const,
};

export function queryStudentTutor(
  input: StudentTutorQueryInput,
): Promise<StudentTutorResponse> {
  const body: { query: string; grade?: TutorGradeFilter } = {
    query: input.query.trim(),
  };

  if (input.grade === 10 || input.grade === 11 || input.grade === 12) {
    body.grade = input.grade;
  }

  return apiRequest<StudentTutorResponse>('/student/tutor', {
    method: 'POST',
    body,
    authScope: 'student',
  });
}
