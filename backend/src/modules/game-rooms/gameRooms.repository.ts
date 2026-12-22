import { and, asc, count, desc, eq, inArray, sql } from 'drizzle-orm';
import { db } from '../../db/index.js';
import {
  examQuestions,
  exams,
  gameRoomAnswers,
  gameRoomPlayers,
  gameRooms,
  questions,
  type GameRoomMode,
  type GameRoomStatus,
} from '../../db/schema.js';

export type GameRoomRow = typeof gameRooms.$inferSelect;

export interface RoomSourceExamRow {
  id: string;
  title: string;
  gradeId: number;
  mcqCount: number;
}

export interface RoomPlayerRow {
  studentId: string;
  displayName: string;
  score: number;
  correctCount: number;
  joinedAt: Date;
}

export function listHostPracticeMcqSources(hostId: string): RoomSourceExamRow[] {
  const hostPracticeExams = db
    .select({
      id: exams.id,
      title: exams.title,
      gradeId: exams.gradeId,
    })
    .from(exams)
    .where(
      and(
        eq(exams.instructorId, hostId),
        eq(exams.category, 'practice'),
        eq(exams.isPublished, true),
      ),
    )
    .orderBy(asc(exams.gradeId), asc(exams.title))
    .all();

  if (hostPracticeExams.length === 0) return [];

  const examIds = hostPracticeExams.map((e) => e.id);
  const mcqRows = db
    .select({
      examId: examQuestions.examId,
    })
    .from(examQuestions)
    .innerJoin(questions, eq(examQuestions.questionId, questions.id))
    .where(and(inArray(examQuestions.examId, examIds), eq(questions.type, 'mcq')))
    .all();

  const mcqCountByExam = new Map<string, number>();
  for (const row of mcqRows) {
    mcqCountByExam.set(row.examId, (mcqCountByExam.get(row.examId) ?? 0) + 1);
  }

  return hostPracticeExams
    .map((exam) => ({
      id: exam.id,
      title: exam.title,
      gradeId: exam.gradeId,
      mcqCount: mcqCountByExam.get(exam.id) ?? 0,
    }))
    .filter((exam) => exam.mcqCount >= 1);
}

export function findExamById(examId: string) {
  return (
    db
      .select({
        id: exams.id,
        title: exams.title,
        gradeId: exams.gradeId,
        instructorId: exams.instructorId,
        category: exams.category,
        isPublished: exams.isPublished,
      })
      .from(exams)
      .where(eq(exams.id, examId))
      .get() ?? null
  );
}

export function listOrderedMcqQuestionIdsForExam(examId: string, limit = 30): string[] {
  const rows = db
    .select({
      questionId: examQuestions.questionId,
    })
    .from(examQuestions)
    .innerJoin(questions, eq(examQuestions.questionId, questions.id))
    .where(and(eq(examQuestions.examId, examId), eq(questions.type, 'mcq')))
    .orderBy(asc(examQuestions.orderIndex))
    .limit(limit)
    .all();

  return rows.map((r) => r.questionId);
}

export function insertGameRoomIfCodeFree(input: {
  joinCode: string;
  hostId: string;
  sourceExamId: string;
  title: string;
  mode: GameRoomMode;
  questionIds: string[];
  questionTimeSeconds: number;
}): GameRoomRow | null {
  const inserted = db
    .insert(gameRooms)
    .values({
      joinCode: input.joinCode,
      hostId: input.hostId,
      sourceExamId: input.sourceExamId,
      title: input.title,
      mode: input.mode,
      questionIdsJson: input.questionIds,
      questionTimeSeconds: input.questionTimeSeconds,
      status: 'waiting',
      currentQuestionIndex: -1,
    })
    .onConflictDoNothing({ target: gameRooms.joinCode })
    .returning()
    .get();

  return inserted ?? null;
}

export function listRoomsByHost(hostId: string): GameRoomRow[] {
  return db
    .select()
    .from(gameRooms)
    .where(eq(gameRooms.hostId, hostId))
    .orderBy(desc(gameRooms.createdAt), desc(gameRooms.id))
    .all();
}

export function countPlayersByRoomIds(roomIds: string[]): Map<string, number> {
  const counts = new Map<string, number>();
  if (roomIds.length === 0) return counts;

  const rows = db
    .select({
      roomId: gameRoomPlayers.roomId,
    })
    .from(gameRoomPlayers)
    .where(inArray(gameRoomPlayers.roomId, roomIds))
    .all();

  for (const row of rows) {
    counts.set(row.roomId, (counts.get(row.roomId) ?? 0) + 1);
  }
  return counts;
}

export function findRoomById(roomId: string): GameRoomRow | null {
  return db.select().from(gameRooms).where(eq(gameRooms.id, roomId)).get() ?? null;
}

export function findRoomByIdAndHost(roomId: string, hostId: string): GameRoomRow | null {
  return (
    db
      .select()
      .from(gameRooms)
      .where(and(eq(gameRooms.id, roomId), eq(gameRooms.hostId, hostId)))
      .get() ?? null
  );
}

// STRICT DISPLAY PROJECTION: never selects answerKeyJson or explanationMd
export function findQuestionForDisplay(questionId: string) {
  return (
    db
      .select({
        id: questions.id,
        type: questions.type,
        difficulty: questions.difficulty,
        contentJson: questions.contentJson,
      })
      .from(questions)
      .where(eq(questions.id, questionId))
      .get() ?? null
  );
}

// SERVER-ONLY GRADING PROJECTION: used exclusively when grading or revealing after answer/deadline
export function findQuestionAnswerKey(questionId: string) {
  return (
    db
      .select({
        id: questions.id,
        answerKeyJson: questions.answerKeyJson,
      })
      .from(questions)
      .where(eq(questions.id, questionId))
      .get() ?? null
  );
}

export function listRoomPlayersOrdered(roomId: string): RoomPlayerRow[] {
  return db
    .select({
      studentId: gameRoomPlayers.studentId,
      displayName: gameRoomPlayers.displayName,
      score: gameRoomPlayers.score,
      correctCount: gameRoomPlayers.correctCount,
      joinedAt: gameRoomPlayers.joinedAt,
    })
    .from(gameRoomPlayers)
    .where(eq(gameRoomPlayers.roomId, roomId))
    .orderBy(
      desc(gameRoomPlayers.score),
      desc(gameRoomPlayers.correctCount),
      asc(gameRoomPlayers.joinedAt),
    )
    .all();
}

export function countAnswersForRound(roomId: string, questionIndex: number): number {
  const row = db
    .select({ value: count() })
    .from(gameRoomAnswers)
    .where(and(eq(gameRoomAnswers.roomId, roomId), eq(gameRoomAnswers.questionIndex, questionIndex)))
    .get();
  return row?.value ?? 0;
}

export function findPlayerMembership(roomId: string, studentId: string): RoomPlayerRow | null {
  return (
    db
      .select({
        studentId: gameRoomPlayers.studentId,
        displayName: gameRoomPlayers.displayName,
        score: gameRoomPlayers.score,
        correctCount: gameRoomPlayers.correctCount,
        joinedAt: gameRoomPlayers.joinedAt,
      })
      .from(gameRoomPlayers)
      .where(and(eq(gameRoomPlayers.roomId, roomId), eq(gameRoomPlayers.studentId, studentId)))
      .get() ?? null
  );
}

export function findStudentAnswerForRound(
  roomId: string,
  studentId: string,
  questionIndex: number,
) {
  return (
    db
      .select({
        questionIndex: gameRoomAnswers.questionIndex,
        selectedOption: gameRoomAnswers.selectedOption,
        isCorrect: gameRoomAnswers.isCorrect,
        pointsEarned: gameRoomAnswers.pointsEarned,
        answeredAt: gameRoomAnswers.answeredAt,
      })
      .from(gameRoomAnswers)
      .where(
        and(
          eq(gameRoomAnswers.roomId, roomId),
          eq(gameRoomAnswers.studentId, studentId),
          eq(gameRoomAnswers.questionIndex, questionIndex),
        ),
      )
      .get() ?? null
  );
}

export function listRoomsJoinedByStudent(studentId: string) {
  return db
    .select({
      room: gameRooms,
      myScore: gameRoomPlayers.score,
      myCorrectCount: gameRoomPlayers.correctCount,
      joinedAt: gameRoomPlayers.joinedAt,
    })
    .from(gameRoomPlayers)
    .innerJoin(gameRooms, eq(gameRoomPlayers.roomId, gameRooms.id))
    .where(eq(gameRoomPlayers.studentId, studentId))
    .orderBy(desc(gameRoomPlayers.joinedAt), desc(gameRooms.createdAt))
    .all();
}

export type HostTransitionResult =
  | { status: 'ok'; room: GameRoomRow }
  | { status: 'not_found' }
  | { status: 'invalid_state'; currentStatus: GameRoomStatus }
  | { status: 'empty_questions' };

export function startRoomAtomic(
  roomId: string,
  hostId: string,
  now: Date,
): HostTransitionResult {
  return db.transaction(
    (tx): HostTransitionResult => {
      const existing = tx
        .select()
        .from(gameRooms)
        .where(and(eq(gameRooms.id, roomId), eq(gameRooms.hostId, hostId)))
        .get();

      if (!existing) return { status: 'not_found' };
      if (existing.status !== 'waiting') {
        return { status: 'invalid_state', currentStatus: existing.status };
      }
      if (!Array.isArray(existing.questionIdsJson) || existing.questionIdsJson.length === 0) {
        return { status: 'empty_questions' };
      }

      const deadline = new Date(now.getTime() + existing.questionTimeSeconds * 1000);
      const updated = tx
        .update(gameRooms)
        .set({
          status: 'playing',
          currentQuestionIndex: 0,
          startedAt: now,
          questionStartedAt: now,
          questionDeadlineAt: deadline,
        })
        .where(
          and(
            eq(gameRooms.id, roomId),
            eq(gameRooms.hostId, hostId),
            eq(gameRooms.status, 'waiting'),
          ),
        )
        .returning()
        .get();

      if (!updated) {
        return { status: 'invalid_state', currentStatus: existing.status };
      }
      return { status: 'ok', room: updated };
    },
    { behavior: 'immediate' },
  );
}

export function advanceRoomAtomic(
  roomId: string,
  hostId: string,
  now: Date,
): HostTransitionResult {
  return db.transaction(
    (tx): HostTransitionResult => {
      const existing = tx
        .select()
        .from(gameRooms)
        .where(and(eq(gameRooms.id, roomId), eq(gameRooms.hostId, hostId)))
        .get();

      if (!existing) return { status: 'not_found' };
      if (existing.status !== 'playing') {
        return { status: 'invalid_state', currentStatus: existing.status };
      }

      const totalQuestions = Array.isArray(existing.questionIdsJson)
        ? existing.questionIdsJson.length
        : 0;
      const nextIndex = existing.currentQuestionIndex + 1;

      if (nextIndex < totalQuestions) {
        const deadline = new Date(now.getTime() + existing.questionTimeSeconds * 1000);
        const updated = tx
          .update(gameRooms)
          .set({
            currentQuestionIndex: nextIndex,
            questionStartedAt: now,
            questionDeadlineAt: deadline,
          })
          .where(
            and(
              eq(gameRooms.id, roomId),
              eq(gameRooms.hostId, hostId),
              eq(gameRooms.status, 'playing'),
              eq(gameRooms.currentQuestionIndex, existing.currentQuestionIndex),
            ),
          )
          .returning()
          .get();

        if (!updated) {
          return { status: 'invalid_state', currentStatus: existing.status };
        }
        return { status: 'ok', room: updated };
      }

      const finished = tx
        .update(gameRooms)
        .set({
          status: 'finished',
          finishedAt: now,
        })
        .where(
          and(
            eq(gameRooms.id, roomId),
            eq(gameRooms.hostId, hostId),
            eq(gameRooms.status, 'playing'),
          ),
        )
        .returning()
        .get();

      if (!finished) {
        return { status: 'invalid_state', currentStatus: existing.status };
      }
      return { status: 'ok', room: finished };
    },
    { behavior: 'immediate' },
  );
}

export function finishRoomAtomic(
  roomId: string,
  hostId: string,
  now: Date,
): HostTransitionResult {
  return db.transaction(
    (tx): HostTransitionResult => {
      const existing = tx
        .select()
        .from(gameRooms)
        .where(and(eq(gameRooms.id, roomId), eq(gameRooms.hostId, hostId)))
        .get();

      if (!existing) return { status: 'not_found' };
      if (existing.status === 'finished') {
        return { status: 'ok', room: existing };
      }

      const updated = tx
        .update(gameRooms)
        .set({
          status: 'finished',
          finishedAt: now,
        })
        .where(
          and(
            eq(gameRooms.id, roomId),
            eq(gameRooms.hostId, hostId),
            inArray(gameRooms.status, ['waiting', 'playing']),
          ),
        )
        .returning()
        .get();

      return { status: 'ok', room: updated ?? existing };
    },
    { behavior: 'immediate' },
  );
}

export type JoinRoomResult =
  | { status: 'not_found' }
  | { status: 'finished' }
  | { status: 'ok'; room: GameRoomRow };

export function joinRoomByCodeAtomic(
  joinCode: string,
  studentId: string,
  displayName: string,
): JoinRoomResult {
  return db.transaction(
    (tx): JoinRoomResult => {
      const room = tx.select().from(gameRooms).where(eq(gameRooms.joinCode, joinCode)).get();
      if (!room) return { status: 'not_found' };
      if (room.status === 'finished') return { status: 'finished' };

      const existing = tx
        .select({ roomId: gameRoomPlayers.roomId })
        .from(gameRoomPlayers)
        .where(and(eq(gameRoomPlayers.roomId, room.id), eq(gameRoomPlayers.studentId, studentId)))
        .get();

      if (!existing) {
        tx.insert(gameRoomPlayers)
          .values({
            roomId: room.id,
            studentId,
            displayName,
            score: 0,
            correctCount: 0,
          })
          .onConflictDoNothing()
          .run();
      }

      return { status: 'ok', room };
    },
    { behavior: 'immediate' },
  );
}

export type SubmitRoomAnswerResult =
  | { status: 'room_not_found' }
  | { status: 'not_member' }
  | { status: 'not_playing' }
  | { status: 'wrong_question_index' }
  | { status: 'time_expired' }
  | { status: 'invalid_option' }
  | { status: 'duplicate' }
  | {
      status: 'ok';
      questionIndex: number;
      selectedOption: string;
      isCorrect: boolean;
      pointsEarned: number;
      correctOption: string;
      myScore: number;
      myCorrectCount: number;
    };

export function submitRoomAnswerAtomic(input: {
  roomId: string;
  studentId: string;
  questionIndex: number;
  optionId: string;
  now: Date;
}): SubmitRoomAnswerResult {
  return db.transaction(
    (tx): SubmitRoomAnswerResult => {
      const room = tx.select().from(gameRooms).where(eq(gameRooms.id, input.roomId)).get();
      if (!room) return { status: 'room_not_found' };

      const membership = tx
        .select({
          studentId: gameRoomPlayers.studentId,
        })
        .from(gameRoomPlayers)
        .where(
          and(
            eq(gameRoomPlayers.roomId, room.id),
            eq(gameRoomPlayers.studentId, input.studentId),
          ),
        )
        .get();
      if (!membership) return { status: 'not_member' };

      if (room.status !== 'playing') return { status: 'not_playing' };
      if (input.questionIndex !== room.currentQuestionIndex) {
        return { status: 'wrong_question_index' };
      }

      if (
        !room.questionDeadlineAt ||
        input.now.getTime() > room.questionDeadlineAt.getTime()
      ) {
        return { status: 'time_expired' };
      }

      const questionId = room.questionIdsJson[input.questionIndex];
      if (!questionId) return { status: 'wrong_question_index' };

      const questionRow = tx
        .select({
          id: questions.id,
          contentJson: questions.contentJson,
          answerKeyJson: questions.answerKeyJson,
        })
        .from(questions)
        .where(eq(questions.id, questionId))
        .get();
      if (!questionRow) return { status: 'wrong_question_index' };

      const rawOptions = Array.isArray(questionRow.contentJson?.options)
        ? questionRow.contentJson.options
        : [];
      const validOptionIds = rawOptions
        .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
        .map((item) => String(item.id ?? '').trim())
        .filter((id) => id.length > 0);

      const matchedOption = validOptionIds.find(
        (id) => id.toUpperCase() === input.optionId.trim().toUpperCase(),
      );
      if (!matchedOption) {
        return { status: 'invalid_option' };
      }

      const correctOption = String(questionRow.answerKeyJson?.correct_option ?? '')
        .trim()
        .toUpperCase();
      const isCorrect =
        correctOption.length > 0 && matchedOption.toUpperCase() === correctOption;

      let pointsEarned = 0;
      if (isCorrect) {
        if (room.mode === 'knowledge_duel') {
          pointsEarned = 100;
        } else {
          // speed_race: 100..200 pts scaled by remaining server-clock ratio
          const totalMs = Math.max(1000, room.questionTimeSeconds * 1000);
          const remainingMs = Math.max(
            0,
            Math.min(totalMs, room.questionDeadlineAt.getTime() - input.now.getTime()),
          );
          const remainingRatio = remainingMs / totalMs;
          pointsEarned = 100 + Math.round(100 * remainingRatio);
        }
      }

      const inserted = tx
        .insert(gameRoomAnswers)
        .values({
          roomId: room.id,
          studentId: input.studentId,
          questionIndex: input.questionIndex,
          questionId: questionRow.id,
          selectedOption: matchedOption,
          isCorrect,
          pointsEarned,
          answeredAt: input.now,
        })
        .onConflictDoNothing()
        .returning({ roomId: gameRoomAnswers.roomId })
        .get();

      if (!inserted) {
        return { status: 'duplicate' };
      }

      const updatedPlayer = tx
        .update(gameRoomPlayers)
        .set({
          score: sql`${gameRoomPlayers.score} + ${pointsEarned}`,
          correctCount: sql`${gameRoomPlayers.correctCount} + ${isCorrect ? 1 : 0}`,
        })
        .where(
          and(
            eq(gameRoomPlayers.roomId, room.id),
            eq(gameRoomPlayers.studentId, input.studentId),
          ),
        )
        .returning({
          score: gameRoomPlayers.score,
          correctCount: gameRoomPlayers.correctCount,
        })
        .get();

      return {
        status: 'ok',
        questionIndex: input.questionIndex,
        selectedOption: matchedOption,
        isCorrect,
        pointsEarned,
        correctOption,
        myScore: updatedPlayer?.score ?? pointsEarned,
        myCorrectCount: updatedPlayer?.correctCount ?? (isCorrect ? 1 : 0),
      };
    },
    { behavior: 'immediate' },
  );
}
