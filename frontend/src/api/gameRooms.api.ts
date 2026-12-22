import { apiRequest } from './httpClient';

export type GameRoomMode = 'speed_race' | 'knowledge_duel';
export type GameRoomStatus = 'waiting' | 'playing' | 'finished';

export interface RoomSourceExam {
  id: string;
  title: string;
  grade_id: number;
  mcq_count: number;
}

export interface RoomQuestionOption {
  id: string;
  text_md: string;
}

export interface RoomQuestion {
  index: number;
  id: string;
  prompt_md: string;
  image_url?: string;
  options: RoomQuestionOption[];
  correct_option?: string;
}

export interface HostGameRoomSummary {
  id: string;
  join_code: string;
  title: string;
  mode: GameRoomMode;
  status: GameRoomStatus;
  source_exam_id: string | null;
  question_time_seconds: number;
  total_questions: number;
  current_question_index: number;
  player_count: number;
  started_at: string | null;
  finished_at: string | null;
  created_at: string;
}

export interface HostGameRoomPlayer {
  rank: number;
  student_id: string;
  display_name: string;
  score: number;
  correct_count: number;
  joined_at: string;
}

export interface HostGameRoomState {
  id: string;
  join_code: string;
  title: string;
  mode: GameRoomMode;
  status: GameRoomStatus;
  source_exam_id: string | null;
  question_time_seconds: number;
  current_question_index: number;
  total_questions: number;
  question_started_at: string | null;
  question_deadline_at: string | null;
  started_at: string | null;
  finished_at: string | null;
  created_at: string;
  server_now: string;
  answered_count: number;
  current_question: RoomQuestion | null;
  players: HostGameRoomPlayer[];
}

export interface CreateGameRoomPayload {
  title: string;
  source_exam_id: string;
  mode: GameRoomMode;
  question_time_seconds: number;
}

export interface StudentJoinedRoomSummary {
  id: string;
  title: string;
  mode: GameRoomMode;
  status: GameRoomStatus;
  question_time_seconds: number;
  total_questions: number;
  current_question_index: number;
  player_count: number;
  my_score: number;
  my_correct_count: number;
  joined_at: string;
  started_at: string | null;
  finished_at: string | null;
}

export interface JoinGameRoomResponse {
  room_id: string;
  status: GameRoomStatus;
  title: string;
  mode: GameRoomMode;
}

export interface StudentRoomAnswer {
  question_index: number;
  selected_option: string;
  is_correct: boolean;
  points_earned: number;
  correct_option: string | null;
  answered_at: string;
}

export interface StudentLeaderboardEntry {
  rank: number;
  display_name: string;
  score: number;
  correct_count: number;
  is_me: boolean;
}

export interface StudentGameRoomState {
  id: string;
  title: string;
  mode: GameRoomMode;
  status: GameRoomStatus;
  question_time_seconds: number;
  current_question_index: number;
  total_questions: number;
  question_started_at: string | null;
  question_deadline_at: string | null;
  started_at: string | null;
  finished_at: string | null;
  server_now: string;
  current_question: RoomQuestion | null;
  my_answer: StudentRoomAnswer | null;
  round_correct_option: string | null;
  my_score: number;
  my_correct_count: number;
  my_rank: number;
  leaderboard: StudentLeaderboardEntry[];
}

export interface SubmitRoomAnswerPayload {
  question_index: number;
  option_id: string;
}

export interface SubmitRoomAnswerResponse {
  question_index: number;
  selected_option: string;
  is_correct: boolean;
  points_earned: number;
  correct_option: string | null;
  my_score: number;
  my_correct_count: number;
}

// ---------- Host Admin API ----------

export function fetchAdminRoomSources(): Promise<RoomSourceExam[]> {
  return apiRequest<RoomSourceExam[]>('/admin/rooms/sources', { authScope: 'admin' });
}

export function fetchAdminRooms(): Promise<HostGameRoomSummary[]> {
  return apiRequest<HostGameRoomSummary[]>('/admin/rooms', { authScope: 'admin' });
}

export function createAdminRoom(payload: CreateGameRoomPayload): Promise<HostGameRoomSummary> {
  return apiRequest<HostGameRoomSummary>('/admin/rooms', {
    method: 'POST',
    body: payload,
    authScope: 'admin',
  });
}

export function fetchAdminRoomState(roomId: string): Promise<HostGameRoomState> {
  return apiRequest<HostGameRoomState>(`/admin/rooms/${encodeURIComponent(roomId)}`, {
    authScope: 'admin',
  });
}

export function startAdminRoom(roomId: string): Promise<HostGameRoomState> {
  return apiRequest<HostGameRoomState>(`/admin/rooms/${encodeURIComponent(roomId)}/start`, {
    method: 'POST',
    authScope: 'admin',
  });
}

export function advanceAdminRoom(roomId: string): Promise<HostGameRoomState> {
  return apiRequest<HostGameRoomState>(`/admin/rooms/${encodeURIComponent(roomId)}/next`, {
    method: 'POST',
    authScope: 'admin',
  });
}

export function finishAdminRoom(roomId: string): Promise<HostGameRoomState> {
  return apiRequest<HostGameRoomState>(`/admin/rooms/${encodeURIComponent(roomId)}/finish`, {
    method: 'POST',
    authScope: 'admin',
  });
}

// ---------- Student API ----------

export function fetchStudentRooms(): Promise<StudentJoinedRoomSummary[]> {
  return apiRequest<StudentJoinedRoomSummary[]>('/student/rooms', { authScope: 'student' });
}

export function joinStudentRoom(joinCode: string): Promise<JoinGameRoomResponse> {
  return apiRequest<JoinGameRoomResponse>('/student/rooms/join', {
    method: 'POST',
    body: { join_code: joinCode },
    authScope: 'student',
  });
}

export function fetchStudentRoomState(roomId: string): Promise<StudentGameRoomState> {
  return apiRequest<StudentGameRoomState>(`/student/rooms/${encodeURIComponent(roomId)}`, {
    authScope: 'student',
  });
}

export function submitStudentRoomAnswer(
  roomId: string,
  payload: SubmitRoomAnswerPayload,
): Promise<SubmitRoomAnswerResponse> {
  return apiRequest<SubmitRoomAnswerResponse>(
    `/student/rooms/${encodeURIComponent(roomId)}/answers`,
    {
      method: 'POST',
      body: payload,
      authScope: 'student',
    },
  );
}
