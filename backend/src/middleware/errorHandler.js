import multer from 'multer';
import { Prisma } from '@prisma/client';
import { AppError, formatErrorResponse } from '../utils/errors.js';
import { env } from '../config/env.js';

export function notFoundHandler(_req, res) {
  res.status(404).json(formatErrorResponse('NOT_FOUND', 'The requested endpoint does not exist.'));
}

export function errorHandler(err, _req, res, _next) {
  if (res.headersSent) {
    return;
  }

  if (err instanceof AppError) {
    res
      .status(err.statusCode)
      .json(formatErrorResponse(err.code, err.message, err.fieldErrors));
    return;
  }

  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    res
      .status(400)
      .json(formatErrorResponse('INVALID_JSON', 'Request body contains malformed JSON.'));
    return;
  }

  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      res
        .status(413)
        .json(formatErrorResponse('FILE_TOO_LARGE', 'Uploaded file exceeds the maximum allowed size.'));
      return;
    }
    res
      .status(400)
      .json(formatErrorResponse('UPLOAD_ERROR', 'File upload could not be processed.'));
    return;
  }

  if (err?.message === 'CORS_ORIGIN_DENIED') {
    res
      .status(403)
      .json(formatErrorResponse('CORS_FORBIDDEN', 'Cross-origin request denied.'));
    return;
  }

  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === 'P2002') {
      const target = Array.isArray(err.meta?.target) ? err.meta.target : [];
      const fieldErrors = {};
      for (const field of target) {
        fieldErrors[String(field)] = `${field} must be unique.`;
      }
      res
        .status(409)
        .json(
          formatErrorResponse(
            'CONFLICT',
            'A record with that unique value already exists.',
            Object.keys(fieldErrors).length > 0 ? fieldErrors : undefined
          )
        );
      return;
    }
    if (err.code === 'P2025') {
      res
        .status(404)
        .json(formatErrorResponse('NOT_FOUND', 'Requested record was not found.'));
      return;
    }
  }

  if (env.isDevelopment) {
    console.error('[Unhandled Error]', err?.message || err);
  } else {
    console.error('[Unhandled Error]', err?.name || 'Error');
  }

  res
    .status(500)
    .json(formatErrorResponse('INTERNAL_ERROR', 'An unexpected server error occurred.'));
}
