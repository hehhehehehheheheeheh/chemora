import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  LayoutTemplate,
  Loader2,
  RefreshCw,
  Save,
  Send,
} from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  type LessonKind,
  createAdminLesson,
  fetchAdminChapters,
  fetchAdminLessonDetail,
  fetchAdminLessonQuizCandidates,
  updateAdminLesson,
} from '@/api/adminCms.api';
import { ApiError } from '@/api/httpClient';
import { ChemMarkdown } from '@/components/chemistry/ChemMarkdown';
import { LabCallout } from '@/components/chemistry/LabCallout';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

const DEFAULT_LESSON_MD =
  '## 1. Khái niệm trọng tâm\n\nViết nội dung lý thuyết kèm công thức như $\\ce{CH3COOH}$ hoặc phương trình phản ứng.\n\n$$\n\\ce{CH3COOH + C2H5OH <=>[H2SO4 đặc, t^o] CH3COOC2H5 + H2O}\n$$\n\n> [!NOTE] Ghi nhớ\n> Phản ứng ester hóa là phản ứng thuận nghịch, cần xúc tác $\\ce{H2SO4}$ đặc.\n';

const GDPT_2018_LESSON_TEMPLATE = `## 1. Mục tiêu bài học

- Nêu được khái niệm, cấu tạo và đặc điểm trọng tâm của bài học theo chương trình GDPT 2018.
- Viết được các phương trình hóa học minh họa và vận dụng giải bài tập cơ bản.

## 2. Kiến thức trọng tâm

Trình bày khái niệm cốt lõi, tính chất vật lí và tính chất hóa học đặc trưng.

> [!NOTE] Định nghĩa trọng tâm
> Ghi ngắn gọn quy luật hoặc khái niệm học sinh cần nắm vững.

## 3. Hình ảnh & Video minh họa

- Mô tả thí nghiệm minh họa hiện tượng quan sát được (màu sắc, kết tủa, khí thoát ra).
- Gợi ý học sinh quan sát thí nghiệm hoặc hình mô phỏng phân tử đi kèm.

## 4. Sơ đồ tư duy

- **Nhánh 1 — Cấu tạo:** Đặc điểm liên kết, nhóm chức hoặc cấu hình electron.
- **Nhánh 2 — Tính chất:** Các phản ứng đặc trưng và điều kiện xảy ra.
- **Nhánh 3 — Điều chế & Ứng dụng:** Phương pháp điều chế trong phòng thí nghiệm và công nghiệp.

## 5. Công thức cần nhớ

$$
\\ce{CH3COOH + C2H5OH <=>[H2SO4 đặc, t^o] CH3COOC2H5 + H2O}
$$

- Công thức tính nhanh: $n = \\frac{m}{M}$, $C_M = \\frac{n}{V}$.

## 6. Ví dụ có lời giải chi tiết

**Ví dụ:** Trình bày đề bài minh họa ngắn gọn có số liệu rõ ràng.

**Hướng dẫn giải:**
1. Tính số mol các chất tham gia phản ứng.
2. Viết phương trình hóa học và xác định chất dư, chất hết.
3. Tính kết quả cuối cùng kèm đơn vị chuẩn.

> [!TIP] Mẹo giải nhanh
> Áp dụng bảo toàn khối lượng hoặc bảo toàn electron để rút ngắn bước tính.

## 7. Bài tập tương tác

1. **Câu hỏi tự kiểm tra 1:** Học sinh tự dự đoán hiện tượng trước khi đối chiếu lý thuyết.
2. **Câu hỏi tự kiểm tra 2:** Hoàn thành bài kiểm tra cuối bài (3–5 câu luyện tập) ở cuối trang để củng cố kiến thức.

## 8. Vận dụng thực tiễn

Liên hệ ứng dụng hóa học trong đời sống, sản xuất, bảo vệ sức khỏe hoặc môi trường.`;

const TEMPLATE_SNIPPETS = [
  { label: 'Phương trình \\ce', insert: '\n$$\n\\ce{Fe + 2HCl -> FeCl2 + H2 ^}\n$$\n' },
  { label: 'Công thức inline', insert: ' $\\ce{H2SO4}$ ' },
  { label: 'Khối Định nghĩa', insert: '\n> [!NOTE] Định nghĩa\n> Nội dung ghi nhớ trọng tâm.\n' },
  { label: 'Mẹo giải nhanh', insert: '\n> [!TIP] Mẹo giải nhanh\n> Gợi ý rút gọn bước tính toán.\n' },
  {
    label: 'Cảnh báo dễ sai',
    insert: '\n> [!WARNING] Lưu ý điều kiện\n> Kiểm tra điều kiện nhiệt độ và xúc tác.\n',
  },
] as const;

export default function AdminLessonEditorPage() {
  const { id } = useParams();
  const isEditing = Boolean(id);
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [chapterId, setChapterId] = useState('');
  const [orderIndex, setOrderIndex] = useState('1');
  const [title, setTitle] = useState('');
  const [slug, setSlug] = useState('');
  const [summary, setSummary] = useState('');
  const [estimatedMinutes, setEstimatedMinutes] = useState('15');
  const [lessonKind, setLessonKind] = useState<LessonKind>('curriculum');
  const [mindmapUrl, setMindmapUrl] = useState('');
  const [endQuizExamId, setEndQuizExamId] = useState('');
  const [linkedQuizTitle, setLinkedQuizTitle] = useState<string | null>(null);
  const [contentMd, setContentMd] = useState(() => (isEditing ? '' : DEFAULT_LESSON_MD));
  const [isPublished, setIsPublished] = useState(false);
  const [confirmUnpublish, setConfirmUnpublish] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  const chaptersQuery = useQuery({
    queryKey: ['admin', 'chapters', 'all'],
    queryFn: () => fetchAdminChapters(),
  });

  const detailQuery = useQuery({
    queryKey: ['admin', 'lesson-detail', id],
    queryFn: () => fetchAdminLessonDetail(id!),
    enabled: isEditing,
  });

  const selectedChapterForQuery = (chaptersQuery.data ?? []).find((ch) => ch.id === chapterId);
  const selectedChapterGrade = selectedChapterForQuery?.grade_id ?? detailQuery.data?.grade_id;

  const quizCandidatesQuery = useQuery({
    queryKey: ['admin', 'lesson-quiz-candidates', selectedChapterGrade ?? 'none'],
    queryFn: () => fetchAdminLessonQuizCandidates(selectedChapterGrade),
    enabled: Boolean(selectedChapterGrade),
  });

  useEffect(() => {
    if (!isEditing && !chapterId && chaptersQuery.data && chaptersQuery.data.length > 0) {
      setChapterId(chaptersQuery.data[0]!.id);
    }
  }, [isEditing, chapterId, chaptersQuery.data]);

  useEffect(() => {
    const detail = detailQuery.data;
    if (!detail) return;
    setChapterId(detail.chapter_id);
    setOrderIndex(String(detail.order_index));
    setTitle(detail.title);
    setSlug(detail.slug);
    setSummary(detail.summary ?? '');
    setEstimatedMinutes(String(detail.estimated_minutes));
    setLessonKind(detail.lesson_kind);
    setMindmapUrl(detail.mindmap_url ?? '');
    setEndQuizExamId(detail.end_quiz_exam_id ?? '');
    setLinkedQuizTitle(detail.end_quiz_exam_title ?? null);
    setContentMd(detail.content_md);
    setIsPublished(detail.is_published);
    setConfirmUnpublish(false);
  }, [detailQuery.data]);

  const handleChapterChange = (nextChapterId: string) => {
    const prevGrade = selectedChapterForQuery?.grade_id ?? detailQuery.data?.grade_id;
    const nextChapter = (chaptersQuery.data ?? []).find((ch) => ch.id === nextChapterId);
    setChapterId(nextChapterId);
    if (prevGrade && nextChapter && nextChapter.grade_id !== prevGrade) {
      setEndQuizExamId('');
      setLinkedQuizTitle(null);
    }
  };

  const handleInsertStandardTemplate = () => {
    setContentMd((prev) =>
      prev.trim().length > 0
        ? `${prev.trimEnd()}\n\n---\n\n${GDPT_2018_LESSON_TEMPLATE}`
        : GDPT_2018_LESSON_TEMPLATE,
    );
  };

  const saveMutation = useMutation({
    mutationFn: async (publishFlag: boolean) => {
      const payload = {
        chapter_id: chapterId,
        order_index: Number(orderIndex) || 1,
        title: title.trim(),
        ...(slug.trim() ? { slug: slug.trim() } : {}),
        summary: summary.trim() || null,
        content_md: contentMd,
        mindmap_url: mindmapUrl.trim() || null,
        estimated_minutes: Number(estimatedMinutes) || 15,
        lesson_kind: lessonKind,
        is_published: publishFlag,
        end_quiz_exam_id: endQuizExamId || null,
      };

      if (isEditing && id) {
        return updateAdminLesson(id, payload);
      }
      return createAdminLesson(payload);
    },
    onSuccess: (saved) => {
      const wasPublished = isPublished;
      setSaveError(null);
      setIsPublished(saved.is_published);
      setLessonKind(saved.lesson_kind);
      setSlug(saved.slug);
      setEndQuizExamId(saved.end_quiz_exam_id ?? '');
      setLinkedQuizTitle(saved.end_quiz_exam_title ?? null);
      setConfirmUnpublish(false);

      if (saved.is_published) {
        setSaveMessage(
          wasPublished
            ? 'Đã lưu thay đổi bài học (vẫn giữ trạng thái xuất bản).'
            : 'Đã xuất bản bài học. Học sinh đã có thể đọc bài này.',
        );
      } else {
        setSaveMessage(
          wasPublished
            ? 'Đã gỡ xuất bản và chuyển bài học về bản nháp.'
            : 'Đã lưu bản nháp thành công.',
        );
      }

      // Immediately hydrate detail cache so reopening within 30s never shows stale content
      queryClient.setQueryData(['admin', 'lesson-detail', saved.id], saved);
      void queryClient.invalidateQueries({ queryKey: ['admin', 'lessons'] });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'chapters'] });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'overview'] });

      if (!isEditing) {
        navigate(`/admin/lessons/${saved.id}/edit`, { replace: true });
      }
    },
    onError: (err) => {
      setSaveMessage(null);
      setSaveError(err instanceof ApiError ? err.message : 'Không thể lưu bài học.');
    },
  });

  const handleSave = (publishFlag: boolean) => {
    setSaveMessage(null);
    setSaveError(null);

    if (!chapterId) {
      setSaveError('Vui lòng chọn chương học (hoặc tạo chương mới ở mục Quản lý bài học).');
      return;
    }
    if (title.trim().length < 2) {
      setSaveError('Tên bài học cần ít nhất 2 ký tự.');
      return;
    }
    if (!contentMd.trim()) {
      setSaveError('Nội dung bài học không được để trống.');
      return;
    }
    saveMutation.mutate(publishFlag);
  };

  if (isEditing && detailQuery.isPending) {
    return (
      <div className="flex items-center justify-center py-20 text-ink-muted">
        <Loader2 className="mr-2 h-5 w-5 animate-spin text-primary" strokeWidth={1.6} />
        <span className="text-sm">Đang tải nội dung bài học...</span>
      </div>
    );
  }

  if (isEditing && detailQuery.isError) {
    const errorMessage =
      detailQuery.error instanceof ApiError
        ? detailQuery.error.message
        : 'Không thể tải dữ liệu bài học. Vui lòng kiểm tra kết nối hoặc quyền sở hữu bài học.';

    return (
      <div className="space-y-4 py-8">
        <LabCallout variant="warning" title="Không thể mở bài học để chỉnh sửa" role="alert">
          {errorMessage}
        </LabCallout>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            size="sm"
            onClick={() => void detailQuery.refetch()}
            disabled={detailQuery.isFetching}
          >
            <RefreshCw
              className={`h-4 w-4 ${detailQuery.isFetching ? 'animate-spin' : ''}`}
              strokeWidth={1.6}
            />
            <span>Thử tải lại</span>
          </Button>
          <Button asChild variant="outline" size="sm">
            <Link to="/admin/lessons">
              <ArrowLeft className="h-4 w-4" strokeWidth={1.6} />
              <span>Quay lại danh sách</span>
            </Link>
          </Button>
        </div>
      </div>
    );
  }

  const selectedChapter = (chaptersQuery.data ?? []).find((ch) => ch.id === chapterId);
  const isSelectedChapterUnpublished = Boolean(selectedChapter && !selectedChapter.is_published);

  return (
    <div className="space-y-5">
      {/* Sticky Top Action Bar */}
      <div className="flex flex-col gap-3 border-b border-border pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <Button asChild variant="ghost" size="sm">
            <Link to="/admin/lessons">
              <ArrowLeft className="h-4 w-4" strokeWidth={1.6} />
              <span>Danh sách</span>
            </Link>
          </Button>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg font-bold tracking-tight text-ink sm:text-xl">
                {isEditing ? 'Chỉnh sửa bài học' : 'Soạn bài học mới'}
              </h1>
              <Badge variant={isPublished ? 'success' : 'outline'}>
                {isPublished ? 'Đã xuất bản' : 'Bản nháp'}
              </Badge>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isPublished ? (
            <>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setConfirmUnpublish((prev) => !prev)}
                disabled={saveMutation.isPending}
              >
                <EyeOff className="h-4 w-4" strokeWidth={1.6} />
                <span>Gỡ xuất bản về bản nháp</span>
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={() => handleSave(true)}
                disabled={saveMutation.isPending}
              >
                {saveMutation.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.6} />
                ) : (
                  <Save className="h-4 w-4" strokeWidth={1.6} />
                )}
                <span>Lưu thay đổi (vẫn xuất bản)</span>
              </Button>
            </>
          ) : (
            <>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => handleSave(false)}
                disabled={saveMutation.isPending}
              >
                {saveMutation.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.6} />
                ) : (
                  <Save className="h-4 w-4" strokeWidth={1.6} />
                )}
                <span>Lưu nháp</span>
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={() => handleSave(true)}
                disabled={saveMutation.isPending}
              >
                {saveMutation.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.6} />
                ) : (
                  <Send className="h-4 w-4" strokeWidth={1.6} />
                )}
                <span>Xuất bản bài học</span>
              </Button>
            </>
          )}
        </div>
      </div>

      {/* Inline Unpublish Confirmation */}
      {isPublished && confirmUnpublish ? (
        <LabCallout variant="warning" title="Xác nhận gỡ xuất bản về bản nháp" role="alert">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm">
              Học sinh sẽ không còn nhìn thấy bài học này sau khi gỡ xuất bản. Các nội dung bạn đang chỉnh sửa vẫn được lưu lại dưới dạng bản nháp.
            </p>
            <div className="flex shrink-0 items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setConfirmUnpublish(false)}
                disabled={saveMutation.isPending}
              >
                Hủy
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={() => handleSave(false)}
                disabled={saveMutation.isPending}
              >
                {saveMutation.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.6} />
                ) : (
                  <EyeOff className="h-4 w-4" strokeWidth={1.6} />
                )}
                <span>Xác nhận gỡ xuất bản</span>
              </Button>
            </div>
          </div>
        </LabCallout>
      ) : null}

      {isSelectedChapterUnpublished ? (
        <LabCallout variant="warning" title="Chương học đang chưa xuất bản">
          Chương &ldquo;{selectedChapter?.title}&rdquo; hiện ở trạng thái ẩn. Ngay cả khi bài học này được xuất bản, học sinh vẫn chưa thể nhìn thấy cho đến khi bạn xuất bản chương học trong mục Quản lý chương &amp; bài học.
        </LabCallout>
      ) : null}

      {saveError ? (
        <LabCallout variant="warning" title="Không thể lưu bài học" role="alert">
          {saveError}
        </LabCallout>
      ) : null}

      {saveMessage ? (
        <LabCallout variant="lavender" title="Đã lưu thay đổi" role="status">
          <span className="inline-flex items-center gap-1.5">
            <CheckCircle2 className="h-4 w-4 text-success" strokeWidth={1.8} />
            <span>{saveMessage}</span>
          </span>
        </LabCallout>
      ) : null}

      {/* Metadata Bar */}
      <Card flat>
        <CardContent className="grid gap-4 p-5 sm:grid-cols-12">
          <div className="space-y-1.5 sm:col-span-4">
            <Label htmlFor="lesson-chapter">Chương học</Label>
            <select
              id="lesson-chapter"
              value={chapterId}
              onChange={(e) => handleChapterChange(e.target.value)}
              className="flex h-11 w-full rounded-[var(--radius-control)] border border-border-strong bg-surface px-3 text-sm text-ink sm:h-10"
            >
              <option value="">— Chọn chương học —</option>
              {(chaptersQuery.data ?? []).map((ch) => (
                <option key={ch.id} value={ch.id}>
                  Hóa {ch.grade_id} · Ch.{String(ch.order_index).padStart(2, '0')} — {ch.title}
                  {ch.is_published ? '' : ' (Chưa xuất bản)'}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5 sm:col-span-5">
            <Label htmlFor="lesson-title">Tiêu đề bài học</Label>
            <Input
              id="lesson-title"
              placeholder="Ví dụ: Ester — Cấu tạo và tính chất hóa học"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
            />
          </div>

          <div className="space-y-1.5 sm:col-span-1">
            <Label htmlFor="lesson-order">STT</Label>
            <Input
              id="lesson-order"
              type="number"
              min={1}
              value={orderIndex}
              onChange={(e) => setOrderIndex(e.target.value)}
              className="font-mono tabular-nums"
            />
          </div>

          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="lesson-minutes">Thời lượng (phút)</Label>
            <Input
              id="lesson-minutes"
              type="number"
              min={1}
              max={240}
              value={estimatedMinutes}
              onChange={(e) => setEstimatedMinutes(e.target.value)}
              className="font-mono tabular-nums"
            />
          </div>

          <div className="space-y-1.5 sm:col-span-5">
            <Label htmlFor="lesson-summary">Tóm tắt ngắn</Label>
            <Input
              id="lesson-summary"
              placeholder="Mô tả 1–2 câu hiển thị ở danh sách bài học"
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
            />
          </div>

          <div className="space-y-1.5 sm:col-span-3">
            <Label htmlFor="lesson-slug">Slug URL (tự sinh nếu trống)</Label>
            <Input
              id="lesson-slug"
              placeholder="ester-cau-tao"
              value={slug}
              onChange={(e) => setSlug(e.target.value)}
              className="font-mono text-xs"
            />
          </div>

          <div className="space-y-1.5 sm:col-span-4">
            <Label htmlFor="lesson-mindmap">URL Sơ đồ tư duy R2 (tùy chọn)</Label>
            <Input
              id="lesson-mindmap"
              type="url"
              placeholder="https://media.chemora.vn/mindmaps/..."
              value={mindmapUrl}
              onChange={(e) => setMindmapUrl(e.target.value)}
            />
          </div>

          <div className="space-y-1.5 sm:col-span-4">
            <Label htmlFor="lesson-kind">Phân loại bài học</Label>
            <select
              id="lesson-kind"
              value={lessonKind}
              onChange={(e) => setLessonKind(e.target.value as LessonKind)}
              className="flex h-11 w-full rounded-[var(--radius-control)] border border-border-strong bg-surface px-3 text-sm text-ink sm:h-10"
            >
              <option value="curriculum">Bài học chương trình</option>
              <option value="everyday">Hóa học đời sống</option>
            </select>
            <p className="text-xs text-ink-muted">
              Chọn &ldquo;Hóa học đời sống&rdquo; để hiển thị bài học trong mục ứng dụng thực tiễn của học sinh.
            </p>
          </div>

          <div className="space-y-1.5 sm:col-span-8">
            <Label htmlFor="lesson-end-quiz">Kiểm tra cuối bài (3–5 câu luyện tập)</Label>
            <select
              id="lesson-end-quiz"
              value={endQuizExamId}
              onChange={(e) => {
                const nextId = e.target.value;
                setEndQuizExamId(nextId);
                const found = (quizCandidatesQuery.data ?? []).find((q) => q.id === nextId);
                setLinkedQuizTitle(found ? found.title : null);
              }}
              disabled={!selectedChapterGrade || quizCandidatesQuery.isPending}
              className="flex h-11 w-full rounded-[var(--radius-control)] border border-border-strong bg-surface px-3 text-sm text-ink disabled:cursor-not-allowed disabled:opacity-60 sm:h-10"
            >
              <option value="">
                {!selectedChapterGrade
                  ? '— Chọn chương học trước để lọc đề luyện tập cùng khối —'
                  : '— Không gắn kiểm tra cuối bài —'}
              </option>
              {endQuizExamId &&
              quizCandidatesQuery.data &&
              !quizCandidatesQuery.data.some((q) => q.id === endQuizExamId) ? (
                <option value={endQuizExamId}>
                  {linkedQuizTitle ?? endQuizExamId} (Đề đã gỡ xuất bản hoặc không còn đủ điều kiện)
                </option>
              ) : null}
              {(quizCandidatesQuery.data ?? []).map((candidate) => (
                <option key={candidate.id} value={candidate.id}>
                  {candidate.title} ({candidate.question_count} câu · {candidate.duration_minutes}{' '}
                  phút)
                </option>
              ))}
            </select>
            <p className="text-xs text-ink-muted">
              Chỉ hiển thị đề luyện tập đã xuất bản cùng khối lớp
              {selectedChapterGrade ? ` (Hóa ${selectedChapterGrade})` : ''} và có từ 3 đến 5 câu
              hỏi.
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Split Editor (Left: Markdown + Formula Toolbar | Right: Live KaTeX/mhchem Preview) */}
      <div className="grid gap-5 lg:grid-cols-2">
        <Card flat className="flex flex-col overflow-hidden">
          <div className="flex flex-wrap items-center gap-1.5 border-b border-border bg-bg px-4 py-2.5">
            <span className="mr-1 text-xs font-semibold text-ink-muted">Chèn nhanh:</span>
            <button
              type="button"
              onClick={handleInsertStandardTemplate}
              className="inline-flex items-center gap-1.5 rounded-[8px] border border-primary/40 bg-surface-lavender px-2.5 py-1 text-xs font-semibold text-primary transition-colors hover:border-primary hover:bg-primary hover:text-primary-foreground"
            >
              <LayoutTemplate className="h-3.5 w-3.5" strokeWidth={1.7} />
              <span>Chèn khung bài học chuẩn</span>
            </button>
            {TEMPLATE_SNIPPETS.map((snippet) => (
              <button
                key={snippet.label}
                type="button"
                onClick={() => setContentMd((prev) => `${prev}${snippet.insert}`)}
                className="rounded-[8px] border border-border bg-surface px-2.5 py-1 text-xs font-medium text-ink transition-colors hover:border-primary hover:text-primary"
              >
                {snippet.label}
              </button>
            ))}
          </div>

          <textarea
            aria-label="Nội dung bài học Markdown và KaTeX"
            value={contentMd}
            onChange={(e) => setContentMd(e.target.value)}
            rows={22}
            className="min-h-[480px] w-full flex-1 resize-y bg-surface p-5 font-mono text-sm leading-relaxed text-ink focus:outline-none"
            placeholder="Nhập nội dung bài học Markdown + công thức KaTeX/mhchem..."
          />
        </Card>

        <Card flat className="flex flex-col overflow-hidden">
          <div className="flex items-center justify-between border-b border-border bg-bg px-4 py-2.5">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink">
              <Eye className="h-3.5 w-3.5 text-primary" strokeWidth={1.6} />
              <span>Xem trước trực tiếp (góc nhìn học sinh)</span>
            </span>
            <span className="font-mono text-[11px] text-ink-muted">KaTeX + mhchem</span>
          </div>

          <div className="min-h-[480px] flex-1 overflow-y-auto bg-surface p-6">
            {title.trim() ? (
              <h2 className="mb-4 border-b border-border pb-3 text-2xl font-bold tracking-[-0.02em] text-ink">
                {title}
              </h2>
            ) : null}
            <ChemMarkdown content={contentMd} />
          </div>
        </Card>
      </div>
    </div>
  );
}
