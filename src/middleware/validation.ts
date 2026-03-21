import { type Request, type Response, type NextFunction } from 'express';
import { type ZodType, type ZodError } from 'zod';

interface ValidationError {
  statusCode: number;
  message: string;
  details: unknown;
}

export function validate(schema: ZodType) {
  return (req: Request, _res: Response, next: NextFunction) => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      const error: ValidationError & Error = Object.assign(new Error('Validation failed'), {
        statusCode: 400,
        details: formatZodError(result.error),
      });
      next(error);
      return;
    }
    req.body = result.data;
    next();
  };
}

function formatZodError(error: ZodError): Array<{ path: string; message: string }> {
  return error.issues.map((issue) => ({
    path: issue.path.join('.'),
    message: issue.message,
  }));
}
