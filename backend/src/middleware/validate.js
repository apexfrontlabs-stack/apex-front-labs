import { badRequest } from '../utils/errors.js';

function zodIssuesToFieldErrors(issues) {
  const fieldErrors = {};
  for (const issue of issues) {
    const key = issue.path.join('.') || 'body';
    if (!fieldErrors[key]) {
      fieldErrors[key] = issue.message;
    }
  }
  return fieldErrors;
}

export function validateBody(schema) {
  return (req, _res, next) => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      return next(
        badRequest(
          'Please check the submitted fields and try again.',
          zodIssuesToFieldErrors(result.error.issues),
          'VALIDATION_ERROR'
        )
      );
    }
    req.body = result.data;
    return next();
  };
}

export function validateParams(schema) {
  return (req, _res, next) => {
    const result = schema.safeParse(req.params);
    if (!result.success) {
      return next(
        badRequest(
          'Invalid route parameters.',
          zodIssuesToFieldErrors(result.error.issues),
          'VALIDATION_ERROR'
        )
      );
    }
    req.params = result.data;
    return next();
  };
}

export function validateQuery(schema) {
  return (req, _res, next) => {
    const result = schema.safeParse(req.query);
    if (!result.success) {
      return next(
        badRequest(
          'Invalid query parameters.',
          zodIssuesToFieldErrors(result.error.issues),
          'VALIDATION_ERROR'
        )
      );
    }
    req.query = result.data;
    return next();
  };
}
