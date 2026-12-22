import type { MaterialKind, RoadmapStep } from '../../db/schema.js';
import { AppError } from '../../utils/errors.js';
import {
  createMaterialRecord,
  deleteMaterialRecord,
  ensureGradesSeeded,
  findAdminMaterialById,
  findAdminMaterialFile,
  findOwnedLessonsByIds,
  findPublishedLessonsForRoadmap,
  findPublishedMaterialById,
  findPublishedMaterialFile,
  listAdminMaterials,
  listPublishedMaterials,
  setMaterialPublishedRecord,
  updateMaterialRecord,
} from './materials.repository.js';
import {
  MAX_PDF_BYTES,
  type CreateMaterialBody,
  type PdfUploadInput,
  type RoadmapStepInput,
  type UpdateMaterialBody,
} from './materials.schema.js';

const PDF_MAGIC_HEADER = '%PDF-';
const MAX_PDF_BASE64_CHARS = Math.ceil(MAX_PDF_BYTES / 3) * 4;
const BASE64_PATTERN = /^[A-Za-z0-9+/]+={0,2}$/;

function sanitizePdfFilename(rawFilename: string): string {
  // Strip any directory paths (Unix or Windows separators)
  const segments = rawFilename.split(/[\\/]/).filter((part) => part.trim().length > 0);
  const baseName = segments.length > 0 ? segments[segments.length - 1]! : 'tai-lieu.pdf';

  // Remove control chars, path dots, and unsafe filesystem characters
  const withoutExt = baseName.replace(/\.pdf$/i, '');
  const safeStem = withoutExt
    .replace(/[\x00-\x1f\x7f<>:"/\\|?*]+/g, '_')
    .replace(/[^a-zA-Z0-9\p{L}\p{N}._\- ]+/gu, '_')
    .replace(/^\.+|\.+$/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 120);

  return `${safeStem || 'tai-lieu'}.pdf`;
}

function decodeAndValidatePdf(input: PdfUploadInput): {
  filename: string;
  content: Buffer;
  sizeBytes: number;
} {
  if (input.content_type !== 'application/pdf') {
    throw new AppError(400, 'VALIDATION_ERROR', 'Chỉ chấp nhận tệp định dạng application/pdf.');
  }

  const normalizedBase64 = input.base64.replace(/\s+/g, '');
  if (normalizedBase64.length === 0) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Tệp PDF không được để trống.');
  }

  if (normalizedBase64.length > MAX_PDF_BASE64_CHARS) {
    throw new AppError(
      400,
      'VALIDATION_ERROR',
      'Tệp PDF vượt quá dung lượng tối đa 10 MB.',
    );
  }

  if (normalizedBase64.length % 4 !== 0 || !BASE64_PATTERN.test(normalizedBase64)) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Dữ liệu base64 của tệp PDF không hợp lệ.');
  }

  const decoded = Buffer.from(normalizedBase64, 'base64');
  if (decoded.byteLength <= 0) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Tệp PDF không được để trống.');
  }

  if (decoded.byteLength > MAX_PDF_BYTES) {
    throw new AppError(
      400,
      'VALIDATION_ERROR',
      'Tệp PDF vượt quá dung lượng tối đa 10 MB.',
    );
  }

  if (
    decoded.byteLength < PDF_MAGIC_HEADER.length ||
    decoded.subarray(0, PDF_MAGIC_HEADER.length).toString('ascii') !== PDF_MAGIC_HEADER
  ) {
    throw new AppError(
      400,
      'VALIDATION_ERROR',
      'Nội dung tệp không khớp chuẩn PDF (%PDF-). Vui lòng tải lên tệp PDF hợp lệ.',
    );
  }

  return {
    filename: sanitizePdfFilename(input.filename),
    content: decoded,
    sizeBytes: decoded.byteLength,
  };
}

function normalizeRoadmapSteps(steps: RoadmapStepInput[] | null | undefined): RoadmapStep[] | null {
  if (!steps || steps.length === 0) return null;
  const sorted = [...steps].sort((a, b) => a.order_index - b.order_index);
  return sorted.map((step, index) => ({
    order_index: step.order_index >= 1 ? step.order_index : index + 1,
    title: step.title.trim(),
    summary: step.summary ?? null,
    lesson_id: step.lesson_id ?? null,
  }));
}

async function assertRoadmapLessonsOwned(
  instructorId: string,
  steps: RoadmapStep[] | null,
): Promise<void> {
  if (!steps || steps.length === 0) return;

  const uniqueLessonIds = Array.from(
    new Set(steps.map((s) => s.lesson_id).filter((id): id is string => Boolean(id))),
  );
  if (uniqueLessonIds.length === 0) return;

  const ownedLessons = await findOwnedLessonsByIds(instructorId, uniqueLessonIds);
  if (ownedLessons.length !== uniqueLessonIds.length) {
    throw new AppError(
      400,
      'VALIDATION_ERROR',
      'Bài học liên kết trong lộ trình không tồn tại hoặc không thuộc quyền quản lý của bạn.',
    );
  }
}

function assertHasMeaningfulContent(params: {
  bodyMd: string | null;
  roadmapSteps: RoadmapStep[] | null;
  hasPdf: boolean;
}): void {
  const hasBody = Boolean(params.bodyMd && params.bodyMd.trim().length > 0);
  const hasSteps = Boolean(params.roadmapSteps && params.roadmapSteps.length > 0);
  if (!hasBody && !hasSteps && !params.hasPdf) {
    throw new AppError(
      400,
      'VALIDATION_ERROR',
      'Tài liệu phải có ít nhất nội dung Markdown, các bước lộ trình hoặc tệp PDF đính kèm.',
    );
  }
}

function mapAdminDetail(row: {
  id: string;
  kind: MaterialKind;
  gradeId: number;
  title: string;
  summary: string | null;
  bodyMd: string | null;
  roadmapStepsJson: RoadmapStep[] | null;
  pdfFilename: string | null;
  pdfSizeBytes: number | null;
  isPublished: boolean;
  createdAt: Date;
  updatedAt: Date;
}) {
  const steps = Array.isArray(row.roadmapStepsJson) ? row.roadmapStepsJson : [];
  return {
    id: row.id,
    kind: row.kind,
    grade_id: row.gradeId,
    title: row.title,
    summary: row.summary,
    body_md: row.bodyMd,
    roadmap_steps: steps.map((step) => ({
      order_index: step.order_index,
      title: step.title,
      summary: step.summary ?? null,
      lesson_id: step.lesson_id ?? null,
    })),
    has_pdf: Boolean(row.pdfFilename && row.pdfSizeBytes && row.pdfSizeBytes > 0),
    pdf_filename: row.pdfFilename,
    pdf_size_bytes: row.pdfSizeBytes,
    is_published: row.isPublished,
    created_at: row.createdAt.toISOString(),
    updated_at: row.updatedAt.toISOString(),
  };
}

export async function getAdminMaterialsList(
  instructorId: string,
  filters: { gradeId?: number; kind?: MaterialKind },
) {
  const rows = await listAdminMaterials(instructorId, filters);
  return rows.map((row) => {
    const steps = Array.isArray(row.roadmapStepsJson) ? row.roadmapStepsJson : [];
    return {
      id: row.id,
      kind: row.kind,
      grade_id: row.gradeId,
      title: row.title,
      summary: row.summary,
      has_body: Boolean(row.hasBody),
      roadmap_step_count: steps.length,
      has_pdf: Boolean(row.pdfFilename && row.pdfSizeBytes && row.pdfSizeBytes > 0),
      pdf_filename: row.pdfFilename,
      pdf_size_bytes: row.pdfSizeBytes,
      is_published: row.isPublished,
      created_at: row.createdAt.toISOString(),
      updated_at: row.updatedAt.toISOString(),
    };
  });
}

export async function getAdminMaterialDetail(instructorId: string, materialId: string) {
  const row = await findAdminMaterialById(instructorId, materialId);
  if (!row) {
    throw new AppError(404, 'NOT_FOUND', 'Không tìm thấy tài liệu.');
  }
  return mapAdminDetail(row);
}

export async function createAdminMaterial(instructorId: string, input: CreateMaterialBody) {
  await ensureGradesSeeded();

  const normalizedSteps = normalizeRoadmapSteps(input.roadmap_steps);
  await assertRoadmapLessonsOwned(instructorId, normalizedSteps);

  const validatedPdf = input.pdf_upload ? decodeAndValidatePdf(input.pdf_upload) : null;

  assertHasMeaningfulContent({
    bodyMd: input.body_md ?? null,
    roadmapSteps: normalizedSteps,
    hasPdf: Boolean(validatedPdf),
  });

  const created = await createMaterialRecord({
    instructorId,
    kind: input.kind,
    gradeId: input.grade_id,
    title: input.title,
    summary: input.summary ?? null,
    bodyMd: input.body_md ?? null,
    roadmapSteps: normalizedSteps,
    isPublished: input.is_published,
    pdf: validatedPdf,
  });

  return mapAdminDetail(created);
}

export async function updateAdminMaterial(
  instructorId: string,
  materialId: string,
  input: UpdateMaterialBody,
) {
  const existing = await findAdminMaterialById(instructorId, materialId);
  if (!existing) {
    throw new AppError(404, 'NOT_FOUND', 'Không tìm thấy tài liệu.');
  }

  const nextBodyMd = input.body_md !== undefined ? input.body_md : existing.bodyMd;
  const nextSteps =
    input.roadmap_steps !== undefined
      ? normalizeRoadmapSteps(input.roadmap_steps)
      : existing.roadmapStepsJson;

  if (input.roadmap_steps !== undefined) {
    await assertRoadmapLessonsOwned(instructorId, nextSteps);
  }

  let pdfAction:
    | { mode: 'keep' }
    | { mode: 'remove' }
    | { mode: 'replace'; filename: string; content: Buffer; sizeBytes: number } = {
    mode: 'keep',
  };

  if (input.pdf_upload) {
    const validatedPdf = decodeAndValidatePdf(input.pdf_upload);
    pdfAction = {
      mode: 'replace',
      filename: validatedPdf.filename,
      content: validatedPdf.content,
      sizeBytes: validatedPdf.sizeBytes,
    };
  } else if (input.remove_pdf) {
    pdfAction = { mode: 'remove' };
  }

  const existingHasPdf = Boolean(existing.pdfFilename && existing.pdfSizeBytes && existing.pdfSizeBytes > 0);
  const nextHasPdf =
    pdfAction.mode === 'replace' ? true : pdfAction.mode === 'remove' ? false : existingHasPdf;

  assertHasMeaningfulContent({
    bodyMd: nextBodyMd,
    roadmapSteps: nextSteps,
    hasPdf: nextHasPdf,
  });

  const updated = await updateMaterialRecord(instructorId, materialId, {
    ...(input.kind !== undefined ? { kind: input.kind } : {}),
    ...(input.grade_id !== undefined ? { gradeId: input.grade_id } : {}),
    ...(input.title !== undefined ? { title: input.title } : {}),
    ...(input.summary !== undefined ? { summary: input.summary } : {}),
    ...(input.body_md !== undefined ? { bodyMd: input.body_md } : {}),
    ...(input.roadmap_steps !== undefined ? { roadmapStepsJson: nextSteps } : {}),
    ...(input.is_published !== undefined ? { isPublished: input.is_published } : {}),
    pdfAction,
  });

  if (!updated) {
    throw new AppError(404, 'NOT_FOUND', 'Không tìm thấy tài liệu.');
  }

  return mapAdminDetail(updated);
}

export async function publishAdminMaterial(
  instructorId: string,
  materialId: string,
  isPublished: boolean,
) {
  const updated = await setMaterialPublishedRecord(instructorId, materialId, isPublished);
  if (!updated) {
    throw new AppError(404, 'NOT_FOUND', 'Không tìm thấy tài liệu.');
  }

  return {
    id: updated.id,
    is_published: updated.isPublished,
    updated_at: updated.updatedAt.toISOString(),
  };
}

export async function deleteAdminMaterial(instructorId: string, materialId: string) {
  const deleted = await deleteMaterialRecord(instructorId, materialId);
  if (!deleted) {
    throw new AppError(404, 'NOT_FOUND', 'Không tìm thấy tài liệu.');
  }

  return { deleted: true, id: deleted.id };
}

export async function getAdminMaterialFile(instructorId: string, materialId: string) {
  const file = await findAdminMaterialFile(instructorId, materialId);
  if (!file || !file.filename) {
    throw new AppError(404, 'NOT_FOUND', 'Không tìm thấy tệp PDF cho tài liệu này.');
  }

  const buffer = Buffer.isBuffer(file.content) ? file.content : Buffer.from(file.content);
  return {
    filename: file.filename,
    content_type: 'application/pdf' as const,
    size_bytes: file.sizeBytes ?? buffer.byteLength,
    base64: buffer.toString('base64'),
  };
}

export async function getStudentMaterialsList(filters: {
  gradeId?: number;
  kind?: MaterialKind;
}) {
  const rows = await listPublishedMaterials(filters);
  return rows.map((row) => {
    const steps = Array.isArray(row.roadmapStepsJson) ? row.roadmapStepsJson : [];
    return {
      id: row.id,
      kind: row.kind,
      grade_id: row.gradeId,
      title: row.title,
      summary: row.summary,
      instructor_name: row.instructorName,
      has_body: Boolean(row.hasBody),
      roadmap_step_count: steps.length,
      has_pdf: Boolean(row.pdfFilename && row.pdfSizeBytes && row.pdfSizeBytes > 0),
      pdf_filename: row.pdfFilename,
      pdf_size_bytes: row.pdfSizeBytes,
      updated_at: row.updatedAt.toISOString(),
    };
  });
}

export async function getStudentMaterialDetail(materialId: string) {
  const row = await findPublishedMaterialById(materialId);
  if (!row) {
    throw new AppError(404, 'NOT_FOUND', 'Không tìm thấy tài liệu.');
  }

  const rawSteps = Array.isArray(row.roadmapStepsJson) ? row.roadmapStepsJson : [];
  const referencedLessonIds = Array.from(
    new Set(rawSteps.map((s) => s.lesson_id).filter((id): id is string => Boolean(id))),
  );

  const publishedLessons = await findPublishedLessonsForRoadmap(referencedLessonIds);
  const publishedLessonMap = new Map(
    publishedLessons.map((lesson) => [lesson.id, { slug: lesson.slug, title: lesson.title }]),
  );

  const enrichedSteps = rawSteps.map((step) => {
    const linked = step.lesson_id ? publishedLessonMap.get(step.lesson_id) : undefined;
    return {
      order_index: step.order_index,
      title: step.title,
      summary: step.summary ?? null,
      ...(linked
        ? {
            lesson_slug: linked.slug,
            lesson_title: linked.title,
          }
        : {}),
    };
  });

  return {
    id: row.id,
    kind: row.kind,
    grade_id: row.gradeId,
    title: row.title,
    summary: row.summary,
    instructor_name: row.instructorName,
    body_md: row.bodyMd,
    roadmap_steps: enrichedSteps,
    has_pdf: Boolean(row.pdfFilename && row.pdfSizeBytes && row.pdfSizeBytes > 0),
    pdf_filename: row.pdfFilename,
    pdf_size_bytes: row.pdfSizeBytes,
    updated_at: row.updatedAt.toISOString(),
  };
}

export async function getStudentMaterialFile(materialId: string) {
  const file = await findPublishedMaterialFile(materialId);
  if (!file || !file.filename) {
    throw new AppError(404, 'NOT_FOUND', 'Không tìm thấy tệp PDF cho tài liệu này.');
  }

  const buffer = Buffer.isBuffer(file.content) ? file.content : Buffer.from(file.content);
  return {
    filename: file.filename,
    content_type: 'application/pdf' as const,
    size_bytes: file.sizeBytes ?? buffer.byteLength,
    base64: buffer.toString('base64'),
  };
}
