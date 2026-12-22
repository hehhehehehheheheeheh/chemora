import { randomInt } from 'node:crypto';
import type { StudentUserContext } from '../../plugins/studentAuth.js';
import { AppError } from '../../utils/errors.js';
import {
  advanceRoomAtomic,
  countAnswersForRound,
  countPlayersByRoomIds,
  findExamById,
  findPlayerMembership,
  findQuestionAnswerKey,
  findQuestionForDisplay,
  findRoomById,
  findRoomByIdAndHost,
  findStudentAnswerForRound,
  finishRoomAtomic,
  insertGameRoomIfCodeFree,
  joinRoomByCodeAtomic,
  listHostPracticeMcqSources,
  listOrderedMcqQuestionIdsForExam,
  listRoomPlayersOrdered,
  listRoomsByHost,
  listRoomsJoinedByStudent,
  startRoomAtomic,
  submitRoomAnswerAtomic,
  type GameRoomRow,
} from './gameRooms.repository.js';
import type { CreateRoomBody, SubmitRoomAnswerBody } from './gameRooms.schema.js';

const JOIN_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const JOIN_CODE_LENGTH = 6;
const MAX_JOIN_CODE_ATTEMPTS = 16;
const MAX_ROOM_QUESTIONS = 30;

function generateJoinCode(): string {
  let code = '';
  for (let i = 0; i < JOIN_CODE_LENGTH; i += 1) {
    code += JOIN_CODE_ALPHABET[randomInt(0, JOIN_CODE_ALPHABET.length)]!;
  }
  return code;
}

export interface SanitizedRoomQuestion {
  index: number;
  id: string;
  prompt_md: string;
  image_url?: string;
  options: Array<{ id: string; text_md: string }>;
}

function sanitizeMcqQuestion(
  index: number,
  id: string,
  raw: Record<string, unknown>,
): SanitizedRoomQuestion {
  const prompt_md = typeof raw.prompt_md === 'string' ? raw.prompt_md : '';
  const image_url = typeof raw.image_url === 'string' && raw.image_url.trim() ? raw.image_url : undefined;
  const options = Array.isArray(raw.options)
    ? raw.options
        .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
        .map((item) => ({
          id: String(item.id ?? '').trim(),
          text_md: String(item.text_md ?? ''),
        }))
        .filter((opt) => opt.id.length > 0)
    : [];

  return {
    index,
    id,
    prompt_md,
    ...(image_url ? { image_url } : {}),
    options,
  };
}

function formatHostRoomSummary(room: GameRoomRow, playerCount: number) {
  return {
    id: room.id,
    join_code: room.joinCode,
    title: room.title,
    mode: room.mode,
    status: room.status,
    source_exam_id: room.sourceExamId,
    question_time_seconds: room.questionTimeSeconds,
    total_questions: room.questionIdsJson.length,
    current_question_index: room.currentQuestionIndex,
    player_count: playerCount,
    started_at: room.startedAt?.toISOString() ?? null,
    finished_at: room.finishedAt?.toISOString() ?? null,
    created_at: room.createdAt.toISOString(),
  };
}

function buildHostLiveState(room: GameRoomRow, now: Date) {
  const players = listRoomPlayersOrdered(room.id);
  const totalQuestions = room.questionIdsJson.length;
  const hasActiveQuestion =
    room.status === 'playing' &&
    room.currentQuestionIndex >= 0 &&
    room.currentQuestionIndex < totalQuestions;

  let currentQuestion: (SanitizedRoomQuestion & { correct_option?: string }) | null = null;
  let answeredCount = 0;

  if (hasActiveQuestion) {
    const questionId = room.questionIdsJson[room.currentQuestionIndex]!;
    const displayRow = findQuestionForDisplay(questionId);
    answeredCount = countAnswersForRound(room.id, room.currentQuestionIndex);

    if (displayRow) {
      const sanitized = sanitizeMcqQuestion(
        room.currentQuestionIndex,
        displayRow.id,
        displayRow.contentJson,
      );

      // NEVER leak correct_option while playing before the round deadline
      const isPastDeadline =
        room.questionDeadlineAt !== null && now.getTime() > room.questionDeadlineAt.getTime();
      if (isPastDeadline) {
        const answerRow = findQuestionAnswerKey(questionId);
        const correctOption = String(answerRow?.answerKeyJson?.correct_option ?? '')
          .trim()
          .toUpperCase();
        currentQuestion = correctOption ? { ...sanitized, correct_option: correctOption } : sanitized;
      } else {
        currentQuestion = sanitized;
      }
    }
  }

  return {
    id: room.id,
    join_code: room.joinCode,
    title: room.title,
    mode: room.mode,
    status: room.status,
    source_exam_id: room.sourceExamId,
    question_time_seconds: room.questionTimeSeconds,
    current_question_index: room.currentQuestionIndex,
    total_questions: totalQuestions,
    question_started_at: room.questionStartedAt?.toISOString() ?? null,
    question_deadline_at: room.questionDeadlineAt?.toISOString() ?? null,
    started_at: room.startedAt?.toISOString() ?? null,
    finished_at: room.finishedAt?.toISOString() ?? null,
    created_at: room.createdAt.toISOString(),
    server_now: now.toISOString(),
    answered_count: answeredCount,
    current_question: currentQuestion,
    players: players.map((p, idx) => ({
      rank: idx + 1,
      student_id: p.studentId,
      display_name: p.displayName,
      score: p.score,
      correct_count: p.correctCount,
      joined_at: p.joinedAt.toISOString(),
    })),
  };
}

// ---------- Host Admin Services ----------

export function getHostRoomSources(hostId: string) {
  return listHostPracticeMcqSources(hostId).map((row) => ({
    id: row.id,
    title: row.title,
    grade_id: row.gradeId,
    mcq_count: row.mcqCount,
  }));
}

export function listHostRooms(hostId: string) {
  const rooms = listRoomsByHost(hostId);
  const playerCounts = countPlayersByRoomIds(rooms.map((r) => r.id));
  return rooms.map((room) => formatHostRoomSummary(room, playerCounts.get(room.id) ?? 0));
}

export function createHostRoom(hostId: string, body: CreateRoomBody) {
  const sourceExam = findExamById(body.source_exam_id);
  if (!sourceExam || sourceExam.instructorId !== hostId) {
    throw new AppError(
      404,
      'NOT_FOUND',
      'Không tìm thấy đề luyện tập thuộc quyền quản lý của bạn.',
    );
  }

  if (sourceExam.category !== 'practice' || !sourceExam.isPublished) {
    throw new AppError(
      400,
      'VALIDATION_ERROR',
      'Chỉ được dùng đề luyện tập (practice) đã xuất bản làm nguồn câu hỏi cho phòng chơi.',
    );
  }

  const mcqIds = listOrderedMcqQuestionIdsForExam(sourceExam.id, MAX_ROOM_QUESTIONS);
  if (mcqIds.length === 0) {
    throw new AppError(
      400,
      'VALIDATION_ERROR',
      'Đề nguồn cần có ít nhất 1 câu hỏi trắc nghiệm (MCQ) để tạo phòng chơi.',
    );
  }

  let created: GameRoomRow | null = null;
  for (let attempt = 0; attempt < MAX_JOIN_CODE_ATTEMPTS; attempt += 1) {
    const joinCode = generateJoinCode();
    created = insertGameRoomIfCodeFree({
      joinCode,
      hostId,
      sourceExamId: sourceExam.id,
      title: body.title,
      mode: body.mode,
      questionIds: mcqIds,
      questionTimeSeconds: body.question_time_seconds,
    });
    if (created) break;
  }

  if (!created) {
    throw new AppError(
      500,
      'INTERNAL_ERROR',
      'Không thể sinh mã phòng duy nhất lúc này. Vui lòng thử lại.',
    );
  }

  return formatHostRoomSummary(created, 0);
}

export function getHostRoomState(hostId: string, roomId: string) {
  const room = findRoomByIdAndHost(roomId, hostId);
  if (!room) {
    throw new AppError(404, 'NOT_FOUND', 'Không tìm thấy phòng chơi.');
  }
  return buildHostLiveState(room, new Date());
}

export function startHostRoom(hostId: string, roomId: string) {
  const now = new Date();
  const result = startRoomAtomic(roomId, hostId, now);

  if (result.status === 'not_found') {
    throw new AppError(404, 'NOT_FOUND', 'Không tìm thấy phòng chơi.');
  }
  if (result.status === 'empty_questions') {
    throw new AppError(400, 'VALIDATION_ERROR', 'Phòng chơi không có câu hỏi nào.');
  }
  if (result.status === 'invalid_state') {
    throw new AppError(
      409,
      'CONFLICT',
      'Chỉ có thể bắt đầu khi phòng đang ở trạng thái chờ (waiting).',
    );
  }

  return buildHostLiveState(result.room, now);
}

export function advanceHostRoom(hostId: string, roomId: string) {
  const now = new Date();
  const result = advanceRoomAtomic(roomId, hostId, now);

  if (result.status === 'not_found') {
    throw new AppError(404, 'NOT_FOUND', 'Không tìm thấy phòng chơi.');
  }
  if (result.status !== 'ok') {
    throw new AppError(
      409,
      'CONFLICT',
      'Chỉ có thể chuyển câu tiếp theo khi phòng đang diễn ra (playing).',
    );
  }

  return buildHostLiveState(result.room, now);
}

export function finishHostRoom(hostId: string, roomId: string) {
  const now = new Date();
  const result = finishRoomAtomic(roomId, hostId, now);

  if (result.status === 'not_found') {
    throw new AppError(404, 'NOT_FOUND', 'Không tìm thấy phòng chơi.');
  }
  if (result.status === 'invalid_state' || result.status === 'empty_questions') {
    throw new AppError(409, 'CONFLICT', 'Không thể kết thúc phòng chơi ở trạng thái hiện tại.');
  }

  return buildHostLiveState(result.room, now);
}

// ---------- Student Services ----------

export function listStudentJoinedRooms(studentId: string) {
  const rows = listRoomsJoinedByStudent(studentId);
  const playerCounts = countPlayersByRoomIds(rows.map((r) => r.room.id));

  return rows.map((row) => ({
    id: row.room.id,
    title: row.room.title,
    mode: row.room.mode,
    status: row.room.status,
    question_time_seconds: row.room.questionTimeSeconds,
    total_questions: row.room.questionIdsJson.length,
    current_question_index: row.room.currentQuestionIndex,
    player_count: playerCounts.get(row.room.id) ?? 1,
    my_score: row.myScore,
    my_correct_count: row.myCorrectCount,
    joined_at: row.joinedAt.toISOString(),
    started_at: row.room.startedAt?.toISOString() ?? null,
    finished_at: row.room.finishedAt?.toISOString() ?? null,
  }));
}

export function joinRoomForStudent(student: StudentUserContext, joinCode: string) {
  const normalizedCode = joinCode.trim().toUpperCase();
  const result = joinRoomByCodeAtomic(normalizedCode, student.id, student.full_name);

  if (result.status === 'not_found') {
    throw new AppError(404, 'NOT_FOUND', 'Mã phòng không tồn tại. Vui lòng kiểm tra lại.');
  }
  if (result.status === 'finished') {
    throw new AppError(409, 'CONFLICT', 'Phòng chơi này đã kết thúc.');
  }

  return {
    room_id: result.room.id,
    status: result.room.status,
    title: result.room.title,
    mode: result.room.mode,
  };
}

export function getStudentRoomState(studentId: string, roomId: string) {
  const room = findRoomById(roomId);
  if (!room) {
    throw new AppError(404, 'NOT_FOUND', 'Không tìm thấy phòng chơi.');
  }

  const membership = findPlayerMembership(room.id, studentId);
  if (!membership) {
    throw new AppError(
      403,
      'FORBIDDEN',
      'Bạn cần tham gia phòng bằng mã trước khi xem trạng thái phòng chơi.',
    );
  }

  const now = new Date();
  const totalQuestions = room.questionIdsJson.length;
  const players = listRoomPlayersOrdered(room.id);
  const myIndex = players.findIndex((p) => p.studentId === studentId);
  const myRank = myIndex >= 0 ? myIndex + 1 : players.length;

  const hasActiveQuestion =
    room.status === 'playing' &&
    room.currentQuestionIndex >= 0 &&
    room.currentQuestionIndex < totalQuestions;

  let currentQuestion: SanitizedRoomQuestion | null = null;
  let myAnswer: {
    question_index: number;
    selected_option: string;
    is_correct: boolean;
    points_earned: number;
    correct_option: string | null;
    answered_at: string;
  } | null = null;
  let roundCorrectOption: string | null = null;

  if (hasActiveQuestion) {
    const questionId = room.questionIdsJson[room.currentQuestionIndex]!;
    const displayRow = findQuestionForDisplay(questionId);
    if (displayRow) {
      currentQuestion = sanitizeMcqQuestion(
        room.currentQuestionIndex,
        displayRow.id,
        displayRow.contentJson,
      );
    }

    const savedAnswer = findStudentAnswerForRound(room.id, studentId, room.currentQuestionIndex);
    const isPastDeadline =
      room.questionDeadlineAt !== null && now.getTime() > room.questionDeadlineAt.getTime();

    let revealedCorrectOption: string | null = null;
    if (isPastDeadline) {
      const keyRow = findQuestionAnswerKey(questionId);
      const correctOption = String(keyRow?.answerKeyJson?.correct_option ?? '')
        .trim()
        .toUpperCase();
      revealedCorrectOption = correctOption || null;
      roundCorrectOption = revealedCorrectOption;
    }

    if (savedAnswer) {
      myAnswer = {
        question_index: savedAnswer.questionIndex,
        selected_option: savedAnswer.selectedOption,
        is_correct: savedAnswer.isCorrect,
        points_earned: savedAnswer.pointsEarned,
        correct_option: revealedCorrectOption,
        answered_at: savedAnswer.answeredAt.toISOString(),
      };
    }
  }

  return {
    id: room.id,
    title: room.title,
    mode: room.mode,
    status: room.status,
    question_time_seconds: room.questionTimeSeconds,
    current_question_index: room.currentQuestionIndex,
    total_questions: totalQuestions,
    question_started_at: room.questionStartedAt?.toISOString() ?? null,
    question_deadline_at: room.questionDeadlineAt?.toISOString() ?? null,
    started_at: room.startedAt?.toISOString() ?? null,
    finished_at: room.finishedAt?.toISOString() ?? null,
    server_now: now.toISOString(),
    current_question: currentQuestion,
    my_answer: myAnswer,
    round_correct_option: roundCorrectOption,
    my_score: membership.score,
    my_correct_count: membership.correctCount,
    my_rank: myRank,
    // Strictly sanitized leaderboard: display_name, score, correct_count — NO email, username, or other student IDs
    leaderboard: players.map((p, idx) => ({
      rank: idx + 1,
      display_name: p.displayName,
      score: p.score,
      correct_count: p.correctCount,
      is_me: p.studentId === studentId,
    })),
  };
}

export function submitAnswerForStudent(
  studentId: string,
  roomId: string,
  body: SubmitRoomAnswerBody,
) {
  const result = submitRoomAnswerAtomic({
    roomId,
    studentId,
    questionIndex: body.question_index,
    optionId: body.option_id,
    now: new Date(),
  });

  switch (result.status) {
    case 'room_not_found':
      throw new AppError(404, 'NOT_FOUND', 'Không tìm thấy phòng chơi.');
    case 'not_member':
      throw new AppError(403, 'FORBIDDEN', 'Bạn chưa tham gia phòng chơi này.');
    case 'not_playing':
      throw new AppError(409, 'CONFLICT', 'Phòng chơi hiện không ở trạng thái đang thi đấu.');
    case 'wrong_question_index':
      throw new AppError(409, 'CONFLICT', 'Câu hỏi đã chuyển sang lượt khác.');
    case 'time_expired':
      throw new AppError(409, 'CONFLICT', 'Đã hết thời gian trả lời cho câu hỏi này.');
    case 'invalid_option':
      throw new AppError(400, 'VALIDATION_ERROR', 'Phương án đã chọn không hợp lệ.');
    case 'duplicate':
      throw new AppError(409, 'CONFLICT', 'Bạn đã trả lời câu hỏi này rồi.');
    case 'ok':
      return {
        question_index: result.questionIndex,
        selected_option: result.selectedOption,
        is_correct: result.isCorrect,
        points_earned: result.pointsEarned,
        // Never reveal correct_option while the round is still open to prevent classroom/multi-account leaks
        correct_option: null as string | null,
        my_score: result.myScore,
        my_correct_count: result.myCorrectCount,
      };
  }
}
