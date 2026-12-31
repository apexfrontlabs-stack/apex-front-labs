export class AppError extends Error {
  constructor(statusCode, code, message, fieldErrors = undefined) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code;
    if (fieldErrors && Object.keys(fieldErrors).length > 0) {
      this.fieldErrors = fieldErrors;
    }
  }
}

export function badRequest(message, fieldErrors, code = 'VALIDATION_ERROR') {
  return new AppError(400, code, message, fieldErrors);
}

export function unauthorized(message = 'Authentication required.', code = 'UNAUTHORIZED') {
  return new AppError(401, code, message);
}

export function forbidden(message = 'You do not have permission to perform this action.', code = 'FORBIDDEN') {
  return new AppError(403, code, message);
}

export function notFound(message = 'Resource not found.', code = 'NOT_FOUND') {
  return new AppError(404, code, message);
}

export function conflict(message, fieldErrors, code = 'CONFLICT') {
  return new AppError(409, code, message, fieldErrors);
}

export function formatErrorResponse(code, message, fieldErrors) {
  const payload = { code, message };
  if (fieldErrors && Object.keys(fieldErrors).length > 0) {
    payload.fieldErrors = fieldErrors;
  }
  return { error: payload };
}

export function asyncHandler(fn) {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}
