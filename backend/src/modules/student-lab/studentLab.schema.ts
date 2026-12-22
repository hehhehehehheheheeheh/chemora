import { z } from 'zod';
import type { LabSimulationId } from '../../db/schema.js';

export const LAB_SIMULATION_IDS = [
  'ph_scale',
  'indicator_colors',
  'neutralization',
  'atomic_structure',
  'chemical_bonding',
  'reaction_rate',
] as const satisfies readonly LabSimulationId[];

export const labSimulationIdSchema = z.enum(LAB_SIMULATION_IDS, {
  errorMap: () => ({
    message:
      'Mã thí nghiệm không hợp lệ. Chỉ chấp nhận ph_scale, indicator_colors, neutralization, atomic_structure, chemical_bonding hoặc reaction_rate.',
  }),
});

const FORBIDDEN_PARAM_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

const labParameterValueSchema = z.union([
  z
    .number()
    .refine((value) => Number.isFinite(value), 'Giá trị số trong parameters_json phải hữu hạn.')
    .refine(
      (value) => value >= -1e6 && value <= 1e6,
      'Giá trị số trong parameters_json phải nằm trong khoảng -1.000.000 đến 1.000.000.',
    ),
  z.string().max(120, 'Giá trị chuỗi trong parameters_json tối đa 120 ký tự.'),
  z.boolean(),
]);

export const labParametersSchema = z
  .record(
    z
      .string()
      .min(1, 'Tên khóa tham số không được để trống.')
      .max(40, 'Tên khóa tham số tối đa 40 ký tự.')
      .refine((key) => !FORBIDDEN_PARAM_KEYS.has(key), 'Tên khóa tham số không hợp lệ.'),
    labParameterValueSchema,
  )
  .refine(
    (record) => Object.keys(record).length <= 15,
    'parameters_json chỉ được chứa tối đa 15 tham số.',
  );

function optionalNullableTrimmedText(maxLen: number, fieldLabel: string) {
  return z
    .string()
    .trim()
    .max(maxLen, `${fieldLabel} tối đa ${maxLen} ký tự.`)
    .nullish()
    .transform((value) => (value && value.length > 0 ? value : null));
}

export const listLabResultsQuerySchema = z.object({
  simulation_id: labSimulationIdSchema.optional(),
});

export const createLabResultBodySchema = z.object({
  simulation_id: labSimulationIdSchema,
  prediction_text: optionalNullableTrimmedText(500, 'Dự đoán thí nghiệm'),
  observation_note: optionalNullableTrimmedText(1000, 'Ghi chú quan sát'),
  check_passed: z.boolean().optional().default(false),
  parameters_json: labParametersSchema,
});

export const deleteLabResultParamsSchema = z.object({
  id: z
    .string()
    .trim()
    .min(1, 'Mã kết quả thí nghiệm không được để trống.')
    .max(120, 'Mã kết quả thí nghiệm không hợp lệ.'),
});

export type ListLabResultsQuery = z.infer<typeof listLabResultsQuerySchema>;
export type CreateLabResultBody = z.infer<typeof createLabResultBodySchema>;
export type DeleteLabResultParams = z.infer<typeof deleteLabResultParamsSchema>;
