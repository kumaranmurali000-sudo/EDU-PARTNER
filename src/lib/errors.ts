import type { Response } from 'express';
import { ZodError } from 'zod';

export type ErrorCode =
  | 'VALIDATION_ERROR'
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'CONFLICT'
  | 'EXPIRED'
  | 'RATE_LIMITED'
  | 'SERVICE_UNAVAILABLE'
  | 'INTERNAL_ERROR';

export function sendError(
  res: Response,
  status: number,
  code: ErrorCode,
  message: string,
  details?: unknown,
) {
  return res.status(status).json({
    error: {
      code,
      message,
      ...(details !== undefined ? { details } : {}),
    },
  });
}

export function handleRouteError(res: Response, err: unknown, fallbackMessage: string) {
  if (err instanceof ZodError) {
    return sendError(res, 400, 'VALIDATION_ERROR', 'Please check the submitted fields.', err.flatten());
  }
  console.error(fallbackMessage, err);
  return sendError(res, 500, 'INTERNAL_ERROR', fallbackMessage);
}

export function parsePagination(query: Record<string, unknown>, defaultLimit = 20, maxLimit = 100) {
  const rawPage = Number(query['page'] ?? 1);
  const rawLimit = Number(query['limit'] ?? defaultLimit);
  const page = Number.isFinite(rawPage) && rawPage >= 1 ? Math.floor(rawPage) : 1;
  const limit = Number.isFinite(rawLimit) && rawLimit >= 1 ? Math.min(Math.floor(rawLimit), maxLimit) : defaultLimit;
  return { page, limit, offset: (page - 1) * limit };
}
