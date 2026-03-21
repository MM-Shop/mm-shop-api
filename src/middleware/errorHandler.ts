import { type Request, type Response, type NextFunction } from 'express';
import {
  NotFoundError,
  UniqueIntegrityConstraintViolationError,
  ForeignKeyIntegrityConstraintViolationError,
} from 'slonik';

interface AppError extends Error {
  statusCode?: number;
  details?: unknown;
}

export function errorHandler(err: AppError, _req: Request, res: Response, _next: NextFunction) {
  if (err instanceof NotFoundError) {
    res.status(404).json({ error: 'Resource not found' });
    return;
  }

  if (err instanceof UniqueIntegrityConstraintViolationError) {
    res.status(409).json({
      error: 'Resource already exists',
      details: err.constraint,
    });
    return;
  }

  if (err instanceof ForeignKeyIntegrityConstraintViolationError) {
    res.status(400).json({
      error: 'Referenced resource does not exist or cannot be removed due to existing references',
      details: err.constraint,
    });
    return;
  }

  const statusCode = err.statusCode ?? 500;
  const message = statusCode === 500 ? 'Internal server error' : err.message;

  if (statusCode === 500) {
    console.error('Unhandled error:', err);
  }

  res.status(statusCode).json({
    error: message,
    ...(err.details ? { details: err.details } : {}),
  });
}
