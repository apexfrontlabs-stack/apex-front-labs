export class ApiError extends Error {
  constructor(message, { code = 'UNKNOWN_ERROR', status = 500, fieldErrors = null } = {}) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
    this.status = status;
    this.fieldErrors = fieldErrors;
  }
}

export function normalizeError(err) {
  if (err instanceof ApiError) return err;
  if (err?.name === 'QuotaExceededError') {
    return new ApiError(
      'Browser storage is full. Remove unused items or reset store data to continue.',
      { code: 'STORAGE_FULL', status: 507 }
    );
  }
  return new ApiError(err?.message || 'An unexpected error occurred. Please try again.', {
    code: 'UNKNOWN_ERROR',
    status: err?.status || 500,
  });
}
