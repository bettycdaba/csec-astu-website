import { z } from 'zod';
import { AppError } from '../utils/errors.js';

const lifecycleSchema = z.object({
  version: z.number().int().positive().max(2147483647),
});

export function expectedVersion(body: unknown): number {
  const result = lifecycleSchema.safeParse(body);
  if (!result.success) {
    throw new AppError(
      400,
      'VALIDATION_ERROR',
      'A valid content version is required.',
      {
        fieldErrors: {
          version: [
            'Supply the positive integer version of the reviewed item.',
          ],
        },
      },
    );
  }
  return result.data.version;
}

function staleContent(): AppError {
  return new AppError(
    409,
    'STALE_CONTENT',
    'This item changed after you opened it. Reload the latest version before trying again.',
  );
}

export function checkVersion(current: number, expected: number): void {
  if (current !== expected) throw staleContent();
}

// Only attach this handler to a conditional write after confirming the record exists.
export function conditionalWriteFailure(error: unknown): never {
  if (
    error &&
    typeof error === 'object' &&
    'code' in error &&
    error.code === 'P2025'
  ) {
    throw staleContent();
  }
  throw error;
}
