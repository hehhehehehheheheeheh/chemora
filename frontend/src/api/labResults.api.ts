import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { LabSimulationId } from '@/data/labSimulations';
import { apiRequest } from './httpClient';

export type LabParameterValue = number | string | boolean;
export type LabParametersMap = Record<string, LabParameterValue>;

export interface StudentLabResultItem {
  id: string;
  simulation_id: LabSimulationId;
  prediction_text: string | null;
  parameters_json: LabParametersMap;
  observation_note: string | null;
  check_passed: boolean;
  created_at: string;
}

export interface StudentLabResultsResponse {
  items: StudentLabResultItem[];
  completed_simulation_ids: LabSimulationId[];
  total_saved?: number;
}

export interface SaveStudentLabResultPayload {
  simulation_id: LabSimulationId;
  prediction_text?: string | null;
  parameters_json: LabParametersMap;
  observation_note?: string | null;
  check_passed: boolean;
}

export interface DeleteStudentLabResultResponse {
  id: string;
  deleted: true;
}

export const studentLabResultsQueryKeys = {
  all: ['student', 'lab-results'] as const,
  list: (simulationId?: LabSimulationId) =>
    ['student', 'lab-results', simulationId ?? 'all'] as const,
};

export function fetchStudentLabResults(
  simulationId?: LabSimulationId,
): Promise<StudentLabResultsResponse> {
  const query = simulationId ? `?simulation_id=${encodeURIComponent(simulationId)}` : '';
  return apiRequest<StudentLabResultsResponse>(`/student/lab-results${query}`, {
    method: 'GET',
  });
}

export function saveStudentLabResult(
  payload: SaveStudentLabResultPayload,
): Promise<StudentLabResultItem> {
  return apiRequest<StudentLabResultItem>('/student/lab-results', {
    method: 'POST',
    body: payload,
  });
}

export function deleteStudentLabResult(id: string): Promise<DeleteStudentLabResultResponse> {
  return apiRequest<DeleteStudentLabResultResponse>(
    `/student/lab-results/${encodeURIComponent(id)}`,
    { method: 'DELETE' },
  );
}

export function useStudentLabResults(simulationId?: LabSimulationId) {
  return useQuery({
    queryKey: studentLabResultsQueryKeys.list(simulationId),
    queryFn: () => fetchStudentLabResults(simulationId),
    staleTime: 20_000,
  });
}

export function useSaveStudentLabResult() {
  const queryClient = useQueryClient();

  return useMutation<StudentLabResultItem, Error, SaveStudentLabResultPayload>({
    mutationFn: saveStudentLabResult,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: studentLabResultsQueryKeys.all });
      void queryClient.invalidateQueries({ queryKey: ['student', 'achievements'] });
    },
  });
}

export function useDeleteStudentLabResult() {
  const queryClient = useQueryClient();

  return useMutation<DeleteStudentLabResultResponse, Error, string>({
    mutationFn: deleteStudentLabResult,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: studentLabResultsQueryKeys.all });
      void queryClient.invalidateQueries({ queryKey: ['student', 'achievements'] });
    },
  });
}
