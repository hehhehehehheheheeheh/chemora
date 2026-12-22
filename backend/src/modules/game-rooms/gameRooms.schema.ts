import { z } from 'zod';

export const roomIdParamSchema = z.object({
  id: z.string().trim().min(1, 'Mã định danh phòng không hợp lệ.').max(100),
});

export const gameRoomModeSchema = z.enum(['speed_race', 'knowledge_duel'], {
  message: 'Chế độ chơi phải là speed_race hoặc knowledge_duel.',
});

export const createRoomBodySchema = z.object({
  title: z
    .string()
    .trim()
    .min(2, 'Tên phòng chơi cần ít nhất 2 ký tự.')
    .max(180, 'Tên phòng chơi tối đa 180 ký tự.'),
  source_exam_id: z
    .string()
    .trim()
    .min(1, 'Vui lòng chọn đề luyện tập làm nguồn câu hỏi.')
    .max(100),
  mode: gameRoomModeSchema,
  question_time_seconds: z.coerce
    .number()
    .int('Thời gian mỗi câu phải là số nguyên.')
    .min(10, 'Thời gian mỗi câu tối thiểu 10 giây.')
    .max(90, 'Thời gian mỗi câu tối đa 90 giây.')
    .default(20),
});

export const joinRoomBodySchema = z.object({
  join_code: z
    .string()
    .trim()
    .min(4, 'Mã tham gia phòng không hợp lệ.')
    .max(16, 'Mã tham gia phòng không hợp lệ.')
    .transform((value) => value.toUpperCase()),
});

export const submitRoomAnswerBodySchema = z.object({
  question_index: z
    .number()
    .int('Chỉ số câu hỏi không hợp lệ.')
    .min(0, 'Chỉ số câu hỏi không hợp lệ.')
    .max(100, 'Chỉ số câu hỏi không hợp lệ.'),
  option_id: z
    .string()
    .trim()
    .min(1, 'Vui lòng chọn một đáp án.')
    .max(32, 'Đáp án không hợp lệ.'),
});

export type RoomIdParam = z.infer<typeof roomIdParamSchema>;
export type CreateRoomBody = z.infer<typeof createRoomBodySchema>;
export type JoinRoomBody = z.infer<typeof joinRoomBodySchema>;
export type SubmitRoomAnswerBody = z.infer<typeof submitRoomAnswerBodySchema>;
