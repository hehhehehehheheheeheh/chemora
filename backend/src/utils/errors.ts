export type ErrorCode =
  | 'VALIDATION_ERROR'
  | 'INSUFFICIENT_QUESTIONS'
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'CONFLICT'
  | 'ATTEMPT_ALREADY_SUBMITTED'
  | 'ACTIVE_ATTEMPT_IN_PROGRESS'
  | 'RATE_LIMITED'
  | 'R2_NOT_CONFIGURED'
  | 'INTERNAL_ERROR';

export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: ErrorCode;
  public readonly details: unknown[];

  constructor(statusCode: number, code: ErrorCode, message: string, details: unknown[] = []) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}
