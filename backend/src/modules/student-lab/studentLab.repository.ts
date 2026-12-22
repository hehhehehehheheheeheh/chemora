import { and, desc, eq } from 'drizzle-orm';
import { db } from '../../db/index.js';
import { studentLabResults, type LabSimulationId } from '../../db/schema.js';

export interface StudentLabResultRow {
  id: string;
  studentId: string;
  simulationId: LabSimulationId;
  predictionText: string | null;
  parametersJson: Record<string, number | string | boolean>;
  observationNote: string | null;
  checkPassed: boolean;
  createdAt: Date;
}

export async function listStudentLabResultRows(
  studentId: string,
  simulationId?: LabSimulationId,
  limit = 50,
): Promise<StudentLabResultRow[]> {
  const condition = simulationId
    ? and(
        eq(studentLabResults.studentId, studentId),
        eq(studentLabResults.simulationId, simulationId),
      )
    : eq(studentLabResults.studentId, studentId);

  return db
    .select({
      id: studentLabResults.id,
      studentId: studentLabResults.studentId,
      simulationId: studentLabResults.simulationId,
      predictionText: studentLabResults.predictionText,
      parametersJson: studentLabResults.parametersJson,
      observationNote: studentLabResults.observationNote,
      checkPassed: studentLabResults.checkPassed,
      createdAt: studentLabResults.createdAt,
    })
    .from(studentLabResults)
    .where(condition)
    .orderBy(desc(studentLabResults.createdAt))
    .limit(limit);
}

export async function listDistinctCompletedSimulationIds(
  studentId: string,
): Promise<LabSimulationId[]> {
  const rows = await db
    .selectDistinct({
      simulationId: studentLabResults.simulationId,
    })
    .from(studentLabResults)
    .where(eq(studentLabResults.studentId, studentId));

  return rows.map((row) => row.simulationId);
}

export async function insertStudentLabResultRow(input: {
  studentId: string;
  simulationId: LabSimulationId;
  predictionText: string | null;
  parametersJson: Record<string, number | string | boolean>;
  observationNote: string | null;
  checkPassed: boolean;
}): Promise<StudentLabResultRow> {
  const [inserted] = await db
    .insert(studentLabResults)
    .values({
      studentId: input.studentId,
      simulationId: input.simulationId,
      predictionText: input.predictionText,
      parametersJson: input.parametersJson,
      observationNote: input.observationNote,
      checkPassed: input.checkPassed,
      createdAt: new Date(),
    })
    .returning({
      id: studentLabResults.id,
      studentId: studentLabResults.studentId,
      simulationId: studentLabResults.simulationId,
      predictionText: studentLabResults.predictionText,
      parametersJson: studentLabResults.parametersJson,
      observationNote: studentLabResults.observationNote,
      checkPassed: studentLabResults.checkPassed,
      createdAt: studentLabResults.createdAt,
    });

  return inserted!;
}

export async function deleteOwnedStudentLabResultRow(
  studentId: string,
  id: string,
): Promise<boolean> {
  const deleted = await db
    .delete(studentLabResults)
    .where(and(eq(studentLabResults.id, id), eq(studentLabResults.studentId, studentId)))
    .returning({ id: studentLabResults.id });

  return deleted.length > 0;
}
