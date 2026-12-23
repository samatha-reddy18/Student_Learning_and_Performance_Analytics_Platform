import { Request, Response, NextFunction } from 'express';
import { ZodError } from 'zod';

export function errorHandler(
  err: any,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  if (err instanceof ZodError) {
    res.status(400).json({
      error: 'Validation failed',
      details: err.errors.map((e) => ({ field: e.path.join('.'), message: e.message })),
    });
    return;
  }

  if (err?.code === '23505') {
    res.status(409).json({
      error: 'A record with the same unique identifier already exists.',
    });
    return;
  }

  if (err?.code === '23503') {
    res.status(400).json({
      error: 'Referenced record does not exist or cannot be removed.',
    });
    return;
  }

  if (err?.name === 'MulterError') {
    res.status(400).json({ error: `File upload error: ${err.message}` });
    return;
  }

  const status = Number(err?.status || 500);
  if (status >= 500) {
    console.error('[API Error]', err);
  }
  res.status(status).json({
    error: err?.message || 'Internal server error',
  });
}

export function asyncHandler(
  fn: (req: Request, res: Response, next: NextFunction) => Promise<any>
) {
  return (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}
