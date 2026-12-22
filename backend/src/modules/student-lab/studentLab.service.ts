import type { LabSimulationId } from '../../db/schema.js';
import { AppError } from '../../utils/errors.js';
import {
  deleteOwnedStudentLabResultRow,
  insertStudentLabResultRow,
  listDistinctCompletedSimulationIds,
  listStudentLabResultRows,
  type StudentLabResultRow,
} from './studentLab.repository.js';
import { LAB_SIMULATION_IDS, type CreateLabResultBody } from './studentLab.schema.js';

export interface StudentLabResultDto {
  id: string;
  simulation_id: LabSimulationId;
  prediction_text: string | null;
  parameters_json: Record<string, number | string | boolean>;
  observation_note: string | null;
  check_passed: boolean;
  created_at: string;
}

function toLabResultDto(row: StudentLabResultRow): StudentLabResultDto {
  return {
    id: row.id,
    simulation_id: row.simulationId,
    prediction_text: row.predictionText,
    parameters_json: row.parametersJson,
    observation_note: row.observationNote,
    check_passed: row.checkPassed,
    created_at: row.createdAt.toISOString(),
  };
}

export async function listStudentLabResults(
  studentId: string,
  simulationId?: LabSimulationId,
): Promise<{
  items: StudentLabResultDto[];
  completed_simulation_ids: LabSimulationId[];
}> {
  const [rows, distinctSimIds] = await Promise.all([
    listStudentLabResultRows(studentId, simulationId, 50),
    listDistinctCompletedSimulationIds(studentId),
  ]);

  const completedSet = new Set<LabSimulationId>(distinctSimIds);
  const completedSimulationIds = LAB_SIMULATION_IDS.filter((id) => completedSet.has(id));

  return {
    items: rows.map(toLabResultDto),
    completed_simulation_ids: completedSimulationIds,
  };
}

export async function createStudentLabResult(
  studentId: string,
  body: CreateLabResultBody,
): Promise<StudentLabResultDto> {
  const row = await insertStudentLabResultRow({
    studentId,
    simulationId: body.simulation_id,
    predictionText: body.prediction_text,
    parametersJson: body.parameters_json,
    observationNote: body.observation_note,
    checkPassed: body.check_passed,
  });

  return toLabResultDto(row);
}

export async function deleteStudentLabResult(
  studentId: string,
  id: string,
): Promise<{ id: string; deleted: true }> {
  const removed = await deleteOwnedStudentLabResultRow(studentId, id);
  if (!removed) {
    throw new AppError(404, 'NOT_FOUND', 'Không tìm thấy kết quả thí nghiệm.');
  }

  return { id, deleted: true };
}
