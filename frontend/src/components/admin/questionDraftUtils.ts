import type {
  AdminExamCategory,
  AdminExamDetail,
  AdminExamQuestionInput,
  AdminQuestionDifficulty,
  AdminQuestionType,
} from '@/api/adminExams.api';
import type { QuestionBankItem, UpsertQuestionBankItemPayload } from '@/api/questionBank.api';

export type DraftQuestion = {
  uid: string;
  type: AdminQuestionType;
  difficulty: AdminQuestionDifficulty;
  points: string;
  topic: string;
  bank_item_id: string | null;
  prompt_md: string;
  image_url: string;
  explanation_md: string;
  // mcq
  options: Array<{ id: string; text_md: string }>;
  correct_option: string;
  // true_false_4
  statements: Array<{ id: 'a' | 'b' | 'c' | 'd'; text_md: string }>;
  tf_answers: { a: boolean; b: boolean; c: boolean; d: boolean };
  // short_calc
  unit: string;
  expected_value: string;
  tolerance: string;
};

export interface ParsedJsonPreview {
  fileName: string;
  title?: string;
  grade_id?: number;
  category?: AdminExamCategory;
  duration_minutes?: number;
  questions: DraftQuestion[];
  totalPoints: number;
  counts: { mcq: number; true_false_4: number; short_calc: number };
}

export const DIFFICULTY_LABELS: Record<AdminQuestionDifficulty, string> = {
  easy: 'Biết',
  medium: 'Hiểu',
  hard: 'Vận dụng',
  expert: 'Vận dụng cao',
};

export const QUESTION_TYPE_LABELS: Record<AdminQuestionType, string> = {
  mcq: 'Trắc nghiệm (MCQ)',
  true_false_4: 'Đúng / Sai (4 ý)',
  short_calc: 'Trả lời ngắn (Tính toán)',
};

export const OPTION_LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'] as const;
export const TF_IDS: Array<'a' | 'b' | 'c' | 'd'> = ['a', 'b', 'c', 'd'];

let uidSeq = 1;
export function nextDraftUid(): string {
  uidSeq += 1;
  return `q_${Date.now()}_${uidSeq}`;
}

export function isValidHttpUrl(val: string): boolean {
  const trimmed = val.trim();
  if (!trimmed) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function createBlankQuestion(type: AdminQuestionType): DraftQuestion {
  const defaultPoints = type === 'mcq' ? '0.25' : type === 'true_false_4' ? '1' : '0.5';
  const defaultOptions =
    type === 'mcq'
      ? [
          { id: 'A', text_md: '' },
          { id: 'B', text_md: '' },
          { id: 'C', text_md: '' },
          { id: 'D', text_md: '' },
        ]
      : [
          { id: 'A', text_md: '' },
          { id: 'B', text_md: '' },
        ];

  return {
    uid: nextDraftUid(),
    type,
    difficulty: 'medium',
    points: defaultPoints,
    topic: '',
    bank_item_id: null,
    prompt_md: '',
    image_url: '',
    explanation_md: '',
    options: defaultOptions,
    correct_option: 'A',
    statements: [
      { id: 'a', text_md: '' },
      { id: 'b', text_md: '' },
      { id: 'c', text_md: '' },
      { id: 'd', text_md: '' },
    ],
    tf_answers: { a: true, b: false, c: true, d: false },
    unit: '',
    expected_value: '',
    tolerance: '0.01',
  };
}

function hydrateDraftCore(params: {
  type: AdminQuestionType;
  difficulty: AdminQuestionDifficulty;
  points: number;
  topic: string | null | undefined;
  bankItemId: string | null | undefined;
  contentJson: Record<string, unknown> | null | undefined;
  answerKeyJson: Record<string, unknown> | null | undefined;
  explanationMd: string | null | undefined;
}): DraftQuestion {
  const content = params.contentJson ?? {};
  const key = params.answerKeyJson ?? {};
  const base = createBlankQuestion(params.type);

  base.difficulty = params.difficulty;
  base.points = String(params.points);
  base.topic = params.topic ?? '';
  base.bank_item_id = params.bankItemId ?? null;
  base.prompt_md = typeof content.prompt_md === 'string' ? content.prompt_md : '';
  base.image_url = typeof content.image_url === 'string' ? content.image_url : '';
  base.explanation_md = params.explanationMd ?? '';

  if (params.type === 'mcq') {
    const opts = Array.isArray(content.options)
      ? content.options
          .filter((o): o is Record<string, unknown> => Boolean(o && typeof o === 'object'))
          .map((o) => ({
            id: String(o.id ?? '').toUpperCase(),
            text_md: String(o.text_md ?? ''),
          }))
      : base.options;
    base.options = opts.length >= 2 ? opts : base.options;
    base.correct_option =
      typeof key.correct_option === 'string' ? key.correct_option.toUpperCase() : 'A';
  } else if (params.type === 'true_false_4') {
    const stmts = Array.isArray(content.statements)
      ? content.statements.filter((s): s is Record<string, unknown> =>
          Boolean(s && typeof s === 'object'),
        )
      : [];
    base.statements = TF_IDS.map((id) => {
      const found = stmts.find((s) => String(s.id ?? '').toLowerCase() === id);
      return { id, text_md: found ? String(found.text_md ?? '') : '' };
    });
    const ans =
      key.answers && typeof key.answers === 'object'
        ? (key.answers as Record<string, unknown>)
        : {};
    base.tf_answers = {
      a: Boolean(ans.a),
      b: Boolean(ans.b),
      c: Boolean(ans.c),
      d: Boolean(ans.d),
    };
  } else if (params.type === 'short_calc') {
    base.unit = typeof content.unit === 'string' ? content.unit : '';
    base.expected_value = typeof key.expected_value === 'number' ? String(key.expected_value) : '';
    base.tolerance = typeof key.tolerance === 'number' ? String(key.tolerance) : '0.01';
  }

  return base;
}

export function hydrateQuestionsFromDetail(detail: AdminExamDetail): DraftQuestion[] {
  return detail.questions.map((q) =>
    hydrateDraftCore({
      type: q.type,
      difficulty: q.difficulty,
      points: q.points,
      topic: q.topic ?? null,
      bankItemId: q.bank_item_id ?? null,
      contentJson: q.content_json,
      answerKeyJson: q.answer_key_json,
      explanationMd: q.explanation_md,
    }),
  );
}

export function bankItemToDraftQuestion(item: QuestionBankItem): DraftQuestion {
  return hydrateDraftCore({
    type: item.type,
    difficulty: item.difficulty,
    points: item.default_points,
    topic: item.topic,
    bankItemId: item.id,
    contentJson: item.content_json,
    answerKeyJson: item.answer_key_json,
    explanationMd: item.explanation_md,
  });
}

export function draftToExamQuestionInput(
  q: DraftQuestion,
  label: string,
): { ok: true; value: AdminExamQuestionInput } | { ok: false; error: string } {
  const pts = Number(q.points);
  if (!Number.isFinite(pts) || pts <= 0 || pts > 100) {
    return { ok: false, error: `${label}: Điểm câu hỏi phải lớn hơn 0 và tối đa 100.` };
  }
  if (!q.prompt_md.trim()) {
    return { ok: false, error: `${label}: Nội dung câu hỏi không được để trống.` };
  }
  if (q.image_url.trim() && !isValidHttpUrl(q.image_url)) {
    return {
      ok: false,
      error: `${label}: Đường dẫn ảnh phải là URL http:// hoặc https:// hợp lệ.`,
    };
  }
  if (q.topic.trim().length > 120) {
    return { ok: false, error: `${label}: Chuyên đề tối đa 120 ký tự.` };
  }

  const imageUrl = q.image_url.trim() || undefined;
  const explanationMd = q.explanation_md.trim() || null;
  const topic = q.topic.trim() || null;
  const bankItemId = q.bank_item_id || null;

  if (q.type === 'mcq') {
    if (q.options.length < 2 || q.options.length > 6) {
      return { ok: false, error: `${label} (Trắc nghiệm): Cần từ 2 đến 6 phương án.` };
    }
    for (const opt of q.options) {
      if (!opt.text_md.trim()) {
        return {
          ok: false,
          error: `${label} (Trắc nghiệm): Nội dung phương án ${opt.id} đang trống.`,
        };
      }
    }
    if (!q.options.some((o) => o.id === q.correct_option)) {
      return { ok: false, error: `${label} (Trắc nghiệm): Chưa chọn đáp án đúng hợp lệ.` };
    }
    return {
      ok: true,
      value: {
        type: 'mcq',
        difficulty: q.difficulty,
        points: Number(pts.toFixed(2)),
        topic,
        bank_item_id: bankItemId,
        explanation_md: explanationMd,
        content_json: {
          prompt_md: q.prompt_md.trim(),
          ...(imageUrl ? { image_url: imageUrl } : {}),
          options: q.options.map((o) => ({ id: o.id, text_md: o.text_md.trim() })),
        },
        answer_key_json: { correct_option: q.correct_option },
      },
    };
  }

  if (q.type === 'true_false_4') {
    for (const stmt of q.statements) {
      if (!stmt.text_md.trim()) {
        return {
          ok: false,
          error: `${label} (Đúng/Sai): Mệnh đề ${stmt.id}) không được để trống.`,
        };
      }
    }
    return {
      ok: true,
      value: {
        type: 'true_false_4',
        difficulty: q.difficulty,
        points: Number(pts.toFixed(2)),
        topic,
        bank_item_id: bankItemId,
        explanation_md: explanationMd,
        content_json: {
          prompt_md: q.prompt_md.trim(),
          ...(imageUrl ? { image_url: imageUrl } : {}),
          statements: q.statements.map((s) => ({ id: s.id, text_md: s.text_md.trim() })),
        },
        answer_key_json: {
          answers: { ...q.tf_answers },
        },
      },
    };
  }

  const expected = Number(q.expected_value.trim().replace(',', '.'));
  const tolerance = Number((q.tolerance.trim() || '0').replace(',', '.'));
  if (!q.expected_value.trim() || !Number.isFinite(expected)) {
    return {
      ok: false,
      error: `${label} (Tính toán): Đáp án số phải là số hữu hạn hợp lệ.`,
    };
  }
  if (!Number.isFinite(tolerance) || tolerance < 0) {
    return {
      ok: false,
      error: `${label} (Tính toán): Sai số cho phép phải là số ≥ 0.`,
    };
  }
  return {
    ok: true,
    value: {
      type: 'short_calc',
      difficulty: q.difficulty,
      points: Number(pts.toFixed(2)),
      topic,
      bank_item_id: bankItemId,
      explanation_md: explanationMd,
      content_json: {
        prompt_md: q.prompt_md.trim(),
        ...(imageUrl ? { image_url: imageUrl } : {}),
        ...(q.unit.trim() ? { unit: q.unit.trim() } : {}),
      },
      answer_key_json: {
        expected_value: expected,
        tolerance,
      },
    },
  };
}

export function draftToBankItemPayload(
  q: DraftQuestion,
  meta: { gradeId: number; chapterId: string | null; fallbackTopic?: string },
  label: string,
): { ok: true; value: UpsertQuestionBankItemPayload } | { ok: false; error: string } {
  const topic = q.topic.trim() || meta.fallbackTopic?.trim() || '';
  if (!topic) {
    return { ok: false, error: `${label}: Chuyên đề không được để trống.` };
  }
  if (topic.length > 120) {
    return { ok: false, error: `${label}: Chuyên đề tối đa 120 ký tự.` };
  }

  const converted = draftToExamQuestionInput(q, label);
  if (!converted.ok) return converted;

  return {
    ok: true,
    value: {
      grade_id: meta.gradeId,
      chapter_id: meta.chapterId,
      topic,
      type: converted.value.type,
      difficulty: converted.value.difficulty,
      default_points: converted.value.points,
      content_json: converted.value.content_json,
      answer_key_json: converted.value.answer_key_json,
      explanation_md: converted.value.explanation_md ?? null,
    },
  };
}

export function validateAndParseImportedJson(
  fileName: string,
  rawText: string,
): { ok: true; preview: ParsedJsonPreview } | { ok: false; errors: string[] } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return {
      ok: false,
      errors: [
        'Tệp không phải JSON hợp lệ. Vui lòng kiểm tra dấu ngoặc, dấu phẩy và mã hóa UTF-8.',
      ],
    };
  }

  const errors: string[] = [];
  let title: string | undefined;
  let grade_id: number | undefined;
  let category: AdminExamCategory | undefined;
  let duration_minutes: number | undefined;
  let rawQuestions: unknown[];

  if (Array.isArray(parsed)) {
    rawQuestions = parsed;
  } else if (parsed && typeof parsed === 'object') {
    const obj = parsed as Record<string, unknown>;
    if (typeof obj.title === 'string' && obj.title.trim().length > 0) {
      title = obj.title.trim();
    }
    if (obj.grade_id === 10 || obj.grade_id === 11 || obj.grade_id === 12) {
      grade_id = obj.grade_id;
    }
    if (
      obj.category === 'practice' ||
      obj.category === 'chapter_test' ||
      obj.category === 'semester' ||
      obj.category === 'thpt_mock'
    ) {
      category = obj.category;
    }
    if (
      typeof obj.duration_minutes === 'number' &&
      Number.isInteger(obj.duration_minutes) &&
      obj.duration_minutes >= 1 &&
      obj.duration_minutes <= 300
    ) {
      duration_minutes = obj.duration_minutes;
    }

    const candidateList = Array.isArray(obj.questions)
      ? obj.questions
      : Array.isArray(obj.items)
        ? obj.items
        : null;
    if (!candidateList) {
      return {
        ok: false,
        errors: ['Tệp JSON phải chứa mảng "questions" (hoặc "items") hay là một mảng câu hỏi hợp lệ.'],
      };
    }
    rawQuestions = candidateList;
  } else {
    return { ok: false, errors: ['Cấu trúc tệp JSON không hợp lệ.'] };
  }

  if (rawQuestions.length === 0) {
    return { ok: false, errors: ['Danh sách câu hỏi trong tệp JSON đang trống.'] };
  }
  if (rawQuestions.length > 100) {
    return { ok: false, errors: ['Mỗi đề thi chỉ hỗ trợ tối đa 100 câu hỏi.'] };
  }

  const questions: DraftQuestion[] = [];
  const counts = { mcq: 0, true_false_4: 0, short_calc: 0 };
  let totalPoints = 0;

  rawQuestions.forEach((item, idx) => {
    const label = `Câu ${idx + 1}`;
    if (!item || typeof item !== 'object' || Array.isArray(item)) {
      errors.push(`${label}: dữ liệu câu hỏi phải là đối tượng JSON.`);
      return;
    }
    const q = item as Record<string, unknown>;
    const type = q.type;
    if (type !== 'mcq' && type !== 'true_false_4' && type !== 'short_calc') {
      errors.push(
        `${label}: loại câu hỏi "${String(type ?? '')}" không được hỗ trợ (chỉ hỗ trợ mcq, true_false_4, short_calc).`,
      );
      return;
    }

    const rawPoints = q.points ?? q.default_points;
    const points = Number(rawPoints);
    if (!Number.isFinite(points) || points <= 0 || points > 100) {
      errors.push(`${label}: điểm số (points/default_points) phải là số > 0 và ≤ 100.`);
      return;
    }

    const difficultyRaw = q.difficulty ?? 'medium';
    const difficulty: AdminQuestionDifficulty =
      difficultyRaw === 'easy' ||
      difficultyRaw === 'medium' ||
      difficultyRaw === 'hard' ||
      difficultyRaw === 'expert'
        ? difficultyRaw
        : 'medium';

    const content =
      q.content_json && typeof q.content_json === 'object' && !Array.isArray(q.content_json)
        ? (q.content_json as Record<string, unknown>)
        : null;
    const answerKey =
      q.answer_key_json &&
      typeof q.answer_key_json === 'object' &&
      !Array.isArray(q.answer_key_json)
        ? (q.answer_key_json as Record<string, unknown>)
        : null;

    if (!content) {
      errors.push(`${label}: thiếu content_json.`);
      return;
    }
    if (!answerKey) {
      errors.push(`${label}: thiếu answer_key_json.`);
      return;
    }

    const promptMd = typeof content.prompt_md === 'string' ? content.prompt_md.trim() : '';
    if (!promptMd) {
      errors.push(`${label}: content_json.prompt_md không được để trống.`);
      return;
    }

    const imageUrl = typeof content.image_url === 'string' ? content.image_url.trim() : '';
    if (imageUrl && !isValidHttpUrl(imageUrl)) {
      errors.push(`${label}: image_url phải là liên kết http:// hoặc https:// hợp lệ.`);
      return;
    }

    const topic = typeof q.topic === 'string' ? q.topic.trim().slice(0, 120) : '';
    const bankItemId =
      typeof q.bank_item_id === 'string' && q.bank_item_id.trim().length > 0
        ? q.bank_item_id.trim()
        : null;
    const explanationMd = typeof q.explanation_md === 'string' ? q.explanation_md.trim() : '';

    const draft = createBlankQuestion(type);
    draft.difficulty = difficulty;
    draft.points = String(Number(points.toFixed(2)));
    draft.topic = topic;
    draft.bank_item_id = bankItemId;
    draft.prompt_md = promptMd;
    draft.image_url = imageUrl;
    draft.explanation_md = explanationMd;

    if (type === 'mcq') {
      if (!Array.isArray(content.options) || content.options.length < 2 || content.options.length > 6) {
        errors.push(`${label} (MCQ): cần từ 2 đến 6 phương án trong content_json.options.`);
        return;
      }
      const seenIds = new Set<string>();
      const opts: Array<{ id: string; text_md: string }> = [];
      for (const rawOpt of content.options) {
        if (!rawOpt || typeof rawOpt !== 'object') {
          errors.push(`${label} (MCQ): phương án không hợp lệ.`);
          return;
        }
        const optObj = rawOpt as Record<string, unknown>;
        const optId = String(optObj.id ?? '').trim().toUpperCase();
        const optText = String(optObj.text_md ?? '').trim();
        if (!/^[A-F]$/.test(optId)) {
          errors.push(`${label} (MCQ): mã phương án "${optId}" phải là chữ cái A–F.`);
          return;
        }
        if (seenIds.has(optId)) {
          errors.push(`${label} (MCQ): trùng mã phương án "${optId}".`);
          return;
        }
        if (!optText) {
          errors.push(`${label} (MCQ): phương án ${optId} bị trống nội dung.`);
          return;
        }
        seenIds.add(optId);
        opts.push({ id: optId, text_md: optText });
      }

      const correctOption = String(answerKey.correct_option ?? '').trim().toUpperCase();
      if (!seenIds.has(correctOption)) {
        errors.push(`${label} (MCQ): correct_option "${correctOption}" không khớp phương án nào.`);
        return;
      }
      draft.options = opts;
      draft.correct_option = correctOption;
      counts.mcq += 1;
    } else if (type === 'true_false_4') {
      if (!Array.isArray(content.statements) || content.statements.length !== 4) {
        errors.push(`${label} (Đúng/Sai): phải có đúng 4 mệnh đề a, b, c, d.`);
        return;
      }
      const byId = new Map<string, string>();
      for (const rawStmt of content.statements) {
        if (!rawStmt || typeof rawStmt !== 'object') {
          errors.push(`${label} (Đúng/Sai): mệnh đề không hợp lệ.`);
          return;
        }
        const stmtObj = rawStmt as Record<string, unknown>;
        const sid = String(stmtObj.id ?? '').trim().toLowerCase();
        const text = String(stmtObj.text_md ?? '').trim();
        if (!['a', 'b', 'c', 'd'].includes(sid) || byId.has(sid)) {
          errors.push(`${label} (Đúng/Sai): các mã mệnh đề phải duy nhất gồm a, b, c, d.`);
          return;
        }
        if (!text) {
          errors.push(`${label} (Đúng/Sai): mệnh đề ${sid}) không được để trống.`);
          return;
        }
        byId.set(sid, text);
      }
      const ans =
        answerKey.answers && typeof answerKey.answers === 'object' && !Array.isArray(answerKey.answers)
          ? (answerKey.answers as Record<string, unknown>)
          : null;
      if (
        !ans ||
        typeof ans.a !== 'boolean' ||
        typeof ans.b !== 'boolean' ||
        typeof ans.c !== 'boolean' ||
        typeof ans.d !== 'boolean'
      ) {
        errors.push(
          `${label} (Đúng/Sai): answer_key_json.answers phải chứa đủ 4 giá trị boolean (true/false) cho a, b, c, d.`,
        );
        return;
      }
      draft.statements = TF_IDS.map((id) => ({ id, text_md: byId.get(id) ?? '' }));
      draft.tf_answers = { a: ans.a, b: ans.b, c: ans.c, d: ans.d };
      counts.true_false_4 += 1;
    } else {
      const expected = answerKey.expected_value;
      const tolerance = answerKey.tolerance ?? 0.01;
      if (typeof expected !== 'number' || !Number.isFinite(expected)) {
        errors.push(`${label} (Tính toán): answer_key_json.expected_value phải là số hữu hạn.`);
        return;
      }
      if (typeof tolerance !== 'number' || !Number.isFinite(tolerance) || tolerance < 0) {
        errors.push(`${label} (Tính toán): answer_key_json.tolerance phải là số ≥ 0.`);
        return;
      }
      draft.unit = typeof content.unit === 'string' ? content.unit.trim() : '';
      draft.expected_value = String(expected);
      draft.tolerance = String(tolerance);
      counts.short_calc += 1;
    }

    totalPoints += points;
    questions.push(draft);
  });

  if (errors.length > 0) {
    return { ok: false, errors: errors.slice(0, 8) };
  }

  return {
    ok: true,
    preview: {
      fileName,
      title,
      grade_id,
      category,
      duration_minutes,
      questions,
      totalPoints: Number(totalPoints.toFixed(2)),
      counts,
    },
  };
}

export function buildSampleExamJson(): string {
  const sample = {
    title: 'Đề luyện tập Hóa học 10 — Cấu tạo nguyên tử & Liên kết',
    grade_id: 10,
    category: 'practice',
    duration_minutes: 30,
    questions: [
      {
        type: 'mcq',
        difficulty: 'easy',
        points: 2,
        topic: 'Cấu tạo nguyên tử',
        content_json: {
          prompt_md: 'Nguyên tố nào sau đây có số hiệu nguyên tử $Z = 11$ và thuộc nhóm IA?',
          options: [
            { id: 'A', text_md: '$\\ce{Li}$' },
            { id: 'B', text_md: '$\\ce{Na}$' },
            { id: 'C', text_md: '$\\ce{K}$' },
            { id: 'D', text_md: '$\\ce{Mg}$' },
          ],
        },
        answer_key_json: {
          correct_option: 'B',
        },
        explanation_md: 'Natri ($\\ce{Na}$) có $Z = 11$, cấu hình electron $1s^2 2s^2 2p^6 3s^1$.',
      },
      {
        type: 'true_false_4',
        difficulty: 'medium',
        points: 4,
        topic: 'Liên kết hóa học',
        content_json: {
          prompt_md: 'Xét phân tử nước ($\\ce{H2O}$) ở điều kiện thường:',
          statements: [
            { id: 'a', text_md: 'Liên kết $\\ce{O-H}$ là liên kết cộng hóa trị phân cực.' },
            { id: 'b', text_md: 'Phân tử $\\ce{H2O}$ có dạng thẳng nên không phân cực.' },
            { id: 'c', text_md: 'Giữa các phân tử nước tồn tại liên kết hydrogen.' },
            { id: 'd', text_md: 'Phân tử khối trung bình của $\\ce{H2O}$ xấp xỉ $18$ amu.' },
          ],
        },
        answer_key_json: {
          answers: { a: true, b: false, c: true, d: true },
        },
        explanation_md:
          'Phân tử $\\ce{H2O}$ có dạng góc ($\\approx 104,5^\\circ$) nên là phân tử phân cực; mệnh đề b sai.',
      },
      {
        type: 'short_calc',
        difficulty: 'hard',
        points: 4,
        topic: 'Phản ứng oxi hóa - khử',
        content_json: {
          prompt_md:
            'Cho $0,2$ mol $\\ce{Zn}$ tác dụng hoàn toàn với dung dịch $\\ce{H2SO4}$ loãng dư. Tính thể tích khí $\\ce{H2}$ thu được ở đkc ($25^\\circ\\text{C}, 1\\text{ bar}$).',
          unit: 'L',
        },
        answer_key_json: {
          expected_value: 4.958,
          tolerance: 0.02,
        },
        explanation_md:
          'Phương trình: $\\ce{Zn + H2SO4 -> ZnSO4 + H2}$. Ta có $n_{\\ce{H2}} = n_{\\ce{Zn}} = 0,2$ mol $\\Rightarrow V = 0,2 \\times 24,79 = 4,958$ L.',
      },
    ],
  };
  return JSON.stringify(sample, null, 2);
}

export function buildSampleQuestionBankJson(): string {
  const sample = {
    items: [
      {
        grade_id: 10,
        topic: 'Cấu tạo nguyên tử',
        type: 'mcq',
        difficulty: 'easy',
        default_points: 0.25,
        content_json: {
          prompt_md: 'Nguyên tố nào sau đây có số hiệu nguyên tử $Z = 11$ và thuộc nhóm IA?',
          options: [
            { id: 'A', text_md: '$\\ce{Li}$' },
            { id: 'B', text_md: '$\\ce{Na}$' },
            { id: 'C', text_md: '$\\ce{K}$' },
            { id: 'D', text_md: '$\\ce{Mg}$' },
          ],
        },
        answer_key_json: { correct_option: 'B' },
        explanation_md: 'Natri ($\\ce{Na}$) có $Z = 11$, cấu hình electron $1s^2 2s^2 2p^6 3s^1$.',
      },
      {
        grade_id: 10,
        topic: 'Liên kết hóa học',
        type: 'true_false_4',
        difficulty: 'medium',
        default_points: 1,
        content_json: {
          prompt_md: 'Xét phân tử nước ($\\ce{H2O}$) ở điều kiện thường:',
          statements: [
            { id: 'a', text_md: 'Liên kết $\\ce{O-H}$ là liên kết cộng hóa trị phân cực.' },
            { id: 'b', text_md: 'Phân tử $\\ce{H2O}$ có dạng thẳng nên không phân cực.' },
            { id: 'c', text_md: 'Giữa các phân tử nước tồn tại liên kết hydrogen.' },
            { id: 'd', text_md: 'Phân tử khối trung bình của $\\ce{H2O}$ xấp xỉ $18$ amu.' },
          ],
        },
        answer_key_json: { answers: { a: true, b: false, c: true, d: true } },
        explanation_md: 'Phân tử $\\ce{H2O}$ có dạng góc nên phân cực; mệnh đề b sai.',
      },
      {
        grade_id: 10,
        topic: 'Phản ứng oxi hóa - khử',
        type: 'short_calc',
        difficulty: 'hard',
        default_points: 0.5,
        content_json: {
          prompt_md:
            'Cho $0,2$ mol $\\ce{Zn}$ tác dụng hoàn toàn với dung dịch $\\ce{H2SO4}$ loãng dư. Tính thể tích khí $\\ce{H2}$ ở đkc.',
          unit: 'L',
        },
        answer_key_json: { expected_value: 4.958, tolerance: 0.02 },
        explanation_md: '$V = 0,2 \\times 24,79 = 4,958$ L.',
      },
    ],
  };
  return JSON.stringify(sample, null, 2);
}
