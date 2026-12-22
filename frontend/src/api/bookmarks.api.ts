import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from './httpClient';
import type { MaterialKind } from './materials.api';

export type BookmarkKind = 'formula' | 'lesson' | 'material';

export interface FormulaBookmarkItem {
  kind: 'formula';
  resource_id: string;
  created_at: string;
}

export interface LessonBookmarkMeta {
  title: string;
  slug: string;
  grade_id: number;
  chapter_title: string;
  estimated_minutes: number;
}

export interface LessonBookmarkItem {
  kind: 'lesson';
  resource_id: string;
  created_at: string;
  meta: LessonBookmarkMeta;
}

export interface MaterialBookmarkMeta {
  title: string;
  material_kind: MaterialKind;
  grade_id: number;
  summary: string | null;
  has_pdf: boolean;
}

export interface MaterialBookmarkItem {
  kind: 'material';
  resource_id: string;
  created_at: string;
  meta: MaterialBookmarkMeta;
}

export type StudentBookmarkItem =
  | FormulaBookmarkItem
  | LessonBookmarkItem
  | MaterialBookmarkItem;

export interface StudentBookmarksResponse {
  items: StudentBookmarkItem[];
}

export interface SaveStudentBookmarkResult {
  kind: BookmarkKind;
  resource_id: string;
  saved: true;
  created_at: string;
}

export interface RemoveStudentBookmarkResult {
  kind: BookmarkKind;
  resource_id: string;
  saved: false;
}

export type ToggleStudentBookmarkResult =
  | SaveStudentBookmarkResult
  | RemoveStudentBookmarkResult;

export function fetchStudentBookmarks(kind?: BookmarkKind): Promise<StudentBookmarksResponse> {
  const query = kind ? `?kind=${encodeURIComponent(kind)}` : '';
  return apiRequest<StudentBookmarksResponse>(`/student/bookmarks${query}`, {
    method: 'GET',
  });
}

export function saveStudentBookmark(
  kind: BookmarkKind,
  resourceId: string,
): Promise<SaveStudentBookmarkResult> {
  return apiRequest<SaveStudentBookmarkResult>(
    `/student/bookmarks/${encodeURIComponent(kind)}/${encodeURIComponent(resourceId)}`,
    { method: 'PUT' },
  );
}

export function removeStudentBookmark(
  kind: BookmarkKind,
  resourceId: string,
): Promise<RemoveStudentBookmarkResult> {
  return apiRequest<RemoveStudentBookmarkResult>(
    `/student/bookmarks/${encodeURIComponent(kind)}/${encodeURIComponent(resourceId)}`,
    { method: 'DELETE' },
  );
}

export function useStudentBookmarks(kind?: BookmarkKind) {
  return useQuery({
    queryKey: ['student', 'bookmarks', kind ?? 'all'],
    queryFn: () => fetchStudentBookmarks(kind),
  });
}

export interface ToggleBookmarkVariables {
  kind: BookmarkKind;
  resourceId: string;
  currentlySaved: boolean;
}

export function useToggleStudentBookmark() {
  const queryClient = useQueryClient();

  return useMutation<ToggleStudentBookmarkResult, Error, ToggleBookmarkVariables>({
    mutationFn: ({ kind, resourceId, currentlySaved }) =>
      currentlySaved
        ? removeStudentBookmark(kind, resourceId)
        : saveStudentBookmark(kind, resourceId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['student', 'bookmarks'] });
    },
  });
}
