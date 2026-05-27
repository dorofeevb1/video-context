/**
 * Cross-boundary error contract.
 *
 * Use-cases throw `AppError`; the messaging layer maps it onto the wire shape
 * `{ ok: false, error: { code, message, cause? } }`. Popup never inspects
 * raw strings — it switches on `ErrorCode`.
 */

export type ErrorCode =
  | 'NO_TRANSCRIPT'
  | 'PROVIDER_FAILED'
  | 'TIMEOUT'
  | 'RATE_LIMITED'
  | 'BAD_INPUT'
  | 'INTERNAL';

export class AppError extends Error {
  constructor(
    public readonly code: ErrorCode,
    message: string,
    public readonly cause?: unknown,
  ) {
    super(message);
    this.name = 'AppError';
  }
}

export function isAppError(value: unknown): value is AppError {
  return value instanceof AppError;
}
