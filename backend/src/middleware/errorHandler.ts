import { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';

export class AppError extends Error {
  constructor(
    public statusCode: number,
    public code: string,
    message: string,
    public details?: unknown
  ) {
    super(message);
    this.name = 'AppError';
  }
}

export function errorHandler(err: unknown, req: Request, res: Response, _next: NextFunction) {
  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      error: {
        code: err.code,
        message: err.message,
        details: err.details,
        requestId: req.requestId,
      },
    });
    return;
  }

  if (err instanceof ZodError) {
    res.status(400).json({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Invalid request payload.',
        details: err.errors.map((e) => ({ field: e.path.join('.'), message: e.message })),
        requestId: req.requestId,
      },
    });
    return;
  }

  console.error(JSON.stringify({
    ts: new Date().toISOString(),
    level: 'error',
    requestId: req.requestId,
    path: req.path,
    error: err instanceof Error ? err.name : 'UnknownError',
  }));

  res.status(500).json({
    error: {
      code: 'INTERNAL_SERVER_ERROR',
      message: 'An unexpected server error occurred.',
      requestId: req.requestId,
    },
  });
}
