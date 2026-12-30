export type FieldErrors = Record<string, string[]>;

export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly fieldErrors?: FieldErrors;
  public readonly retryAfterSeconds?: number;

  constructor(
    statusCode: number,
    code: string,
    message: string,
    options?: { fieldErrors?: FieldErrors; retryAfterSeconds?: number },
  ) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code;
    this.fieldErrors = options?.fieldErrors;
    this.retryAfterSeconds = options?.retryAfterSeconds;
  }
}

export function errorPayload(error: AppError): {
  code: string;
  message: string;
  fieldErrors?: FieldErrors;
} {
  const payload: { code: string; message: string; fieldErrors?: FieldErrors } = {
    code: error.code,
    message: error.message,
  };
  if (error.fieldErrors && Object.keys(error.fieldErrors).length > 0) {
    payload.fieldErrors = error.fieldErrors;
  }
  return payload;
}
