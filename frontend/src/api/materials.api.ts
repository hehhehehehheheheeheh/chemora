import { apiRequest } from './httpClient';

export type MaterialKind = 'roadmap' | 'curriculum' | 'outline';

export const MAX_PDF_BYTES = 10 * 1024 * 1024; // 10 MiB

export interface AdminRoadmapStep {
  order_index: number;
  title: string;
  summary: string | null;
  lesson_id: string | null;
}

export interface StudentRoadmapStep {
  order_index: number;
  title: string;
  summary: string | null;
  lesson_slug?: string;
  lesson_title?: string;
}

export interface AdminMaterialSummary {
  id: string;
  kind: MaterialKind;
  grade_id: number;
  title: string;
  summary: string | null;
  has_body: boolean;
  roadmap_step_count: number;
  has_pdf: boolean;
  pdf_filename: string | null;
  pdf_size_bytes: number | null;
  is_published: boolean;
  created_at: string;
  updated_at: string;
}

export interface AdminMaterialDetail {
  id: string;
  kind: MaterialKind;
  grade_id: number;
  title: string;
  summary: string | null;
  body_md: string | null;
  roadmap_steps: AdminRoadmapStep[];
  has_pdf: boolean;
  pdf_filename: string | null;
  pdf_size_bytes: number | null;
  is_published: boolean;
  created_at: string;
  updated_at: string;
}

export interface StudentMaterialSummary {
  id: string;
  kind: MaterialKind;
  grade_id: number;
  title: string;
  summary: string | null;
  instructor_name: string;
  has_body: boolean;
  roadmap_step_count: number;
  has_pdf: boolean;
  pdf_filename: string | null;
  pdf_size_bytes: number | null;
  updated_at: string;
}

export interface StudentMaterialDetail {
  id: string;
  kind: MaterialKind;
  grade_id: number;
  title: string;
  summary: string | null;
  instructor_name: string;
  body_md: string | null;
  roadmap_steps: StudentRoadmapStep[];
  has_pdf: boolean;
  pdf_filename: string | null;
  pdf_size_bytes: number | null;
  updated_at: string;
}

export interface MaterialPdfUpload {
  filename: string;
  content_type: 'application/pdf';
  base64: string;
}

export interface MaterialFilePayload {
  filename: string;
  content_type: 'application/pdf';
  size_bytes: number;
  base64: string;
}

export interface RoadmapStepPayload {
  order_index: number;
  title: string;
  summary?: string | null;
  lesson_id?: string | null;
}

export interface CreateAdminMaterialPayload {
  kind: MaterialKind;
  grade_id: 10 | 11 | 12;
  title: string;
  summary?: string | null;
  body_md?: string | null;
  roadmap_steps?: RoadmapStepPayload[] | null;
  pdf_upload?: MaterialPdfUpload | null;
  is_published?: boolean;
}

export interface UpdateAdminMaterialPayload {
  kind?: MaterialKind;
  grade_id?: 10 | 11 | 12;
  title?: string;
  summary?: string | null;
  body_md?: string | null;
  roadmap_steps?: RoadmapStepPayload[] | null;
  pdf_upload?: MaterialPdfUpload | null;
  remove_pdf?: boolean;
  is_published?: boolean;
}

function buildFilterQuery(filters?: { grade?: number; kind?: MaterialKind }): string {
  const params = new URLSearchParams();
  if (filters?.grade) params.set('grade', String(filters.grade));
  if (filters?.kind) params.set('kind', filters.kind);
  const qs = params.toString();
  return qs ? `?${qs}` : '';
}

export function fetchAdminMaterials(filters?: {
  grade?: number;
  kind?: MaterialKind;
}): Promise<AdminMaterialSummary[]> {
  return apiRequest<AdminMaterialSummary[]>(`/admin/materials${buildFilterQuery(filters)}`, {
    method: 'GET',
    authScope: 'admin',
  });
}

export function fetchAdminMaterialDetail(id: string): Promise<AdminMaterialDetail> {
  return apiRequest<AdminMaterialDetail>(`/admin/materials/${encodeURIComponent(id)}`, {
    method: 'GET',
    authScope: 'admin',
  });
}

export function createAdminMaterial(
  payload: CreateAdminMaterialPayload,
): Promise<AdminMaterialDetail> {
  return apiRequest<AdminMaterialDetail>('/admin/materials', {
    method: 'POST',
    body: payload,
    authScope: 'admin',
  });
}

export function updateAdminMaterial(
  id: string,
  payload: UpdateAdminMaterialPayload,
): Promise<AdminMaterialDetail> {
  return apiRequest<AdminMaterialDetail>(`/admin/materials/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body: payload,
    authScope: 'admin',
  });
}

export function publishAdminMaterial(
  id: string,
  isPublished: boolean,
): Promise<{ id: string; is_published: boolean; updated_at: string }> {
  return apiRequest<{ id: string; is_published: boolean; updated_at: string }>(
    `/admin/materials/${encodeURIComponent(id)}/publish`,
    {
      method: 'PATCH',
      body: { is_published: isPublished },
      authScope: 'admin',
    },
  );
}

export function deleteAdminMaterial(id: string): Promise<{ deleted: boolean; id: string }> {
  return apiRequest<{ deleted: boolean; id: string }>(
    `/admin/materials/${encodeURIComponent(id)}`,
    {
      method: 'DELETE',
      authScope: 'admin',
    },
  );
}

export function fetchAdminMaterialFile(id: string): Promise<MaterialFilePayload> {
  return apiRequest<MaterialFilePayload>(`/admin/materials/${encodeURIComponent(id)}/file`, {
    method: 'GET',
    authScope: 'admin',
  });
}

export function fetchStudentMaterials(filters?: {
  grade?: number;
  kind?: MaterialKind;
}): Promise<StudentMaterialSummary[]> {
  return apiRequest<StudentMaterialSummary[]>(`/student/materials${buildFilterQuery(filters)}`, {
    method: 'GET',
    authScope: 'student',
  });
}

export function fetchStudentMaterialDetail(id: string): Promise<StudentMaterialDetail> {
  return apiRequest<StudentMaterialDetail>(`/student/materials/${encodeURIComponent(id)}`, {
    method: 'GET',
    authScope: 'student',
  });
}

export function fetchStudentMaterialFile(id: string): Promise<MaterialFilePayload> {
  return apiRequest<MaterialFilePayload>(`/student/materials/${encodeURIComponent(id)}/file`, {
    method: 'GET',
    authScope: 'student',
  });
}

export function formatFileSize(bytes: number | null | undefined): string {
  if (!bytes || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function downloadBase64Pdf(filename: string, base64: string): void {
  const binary = window.atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }

  const blob = new Blob([bytes], { type: 'application/pdf' });
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = filename.toLowerCase().endsWith('.pdf') ? filename : `${filename}.pdf`;
  link.rel = 'noopener';
  document.body.appendChild(link);
  link.click();
  link.remove();

  window.setTimeout(() => {
    URL.revokeObjectURL(objectUrl);
  }, 1000);
}
