import { type Request, type Response, type NextFunction } from 'express';
import jwt from 'jsonwebtoken';

interface AuthError extends Error {
  statusCode: number;
}

function createAuthError(message: string): AuthError {
  const error = new Error(message) as AuthError;
  error.statusCode = 401;
  return error;
}

export interface AdminPayload {
  sub: string;
  role: 'admin';
}

declare global {
  namespace Express {
    interface Request {
      admin?: AdminPayload;
    }
  }
}

export function requireAdmin(req: Request, _res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) {
    next(createAuthError('Missing or invalid Authorization header'));
    return;
  }

  const token = header.slice(7);
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    next(new Error('JWT_SECRET environment variable is not configured'));
    return;
  }

  try {
    const payload = jwt.verify(token, secret) as AdminPayload;
    if (payload.role !== 'admin') {
      next(createAuthError('Insufficient permissions'));
      return;
    }
    req.admin = payload;
    next();
  } catch {
    next(createAuthError('Invalid or expired token'));
  }
}
