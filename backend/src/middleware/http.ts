import type { NextFunction, Request, Response, RequestHandler } from 'express';
import { forbidden, toErrorResponse } from '../domain/errors';
import { isObjectId } from '../domain/validation';
import { notFound } from '../domain/errors';

export const wrap = (fn: (req: Request, res: Response) => Promise<unknown>): RequestHandler =>
  (req, res, next) => { fn(req, res).catch(next); };

/** CSRF defence for cookie auth: browsers cannot add custom headers cross-site without a CORS preflight. */
export function requireCsrfHeader(req: Request, _res: Response, next: NextFunction) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method) || req.headers.authorization) return next();
  if (req.headers['x-requested-with'] !== 'casetrack') return next(forbidden('Missing X-Requested-With header'));
  next();
}

export function checkId(value: string): string {
  if (!isObjectId(value)) throw notFound();
  return value;
}

export function errorHandler(err: unknown, _req: Request, res: Response, next: NextFunction) {
  if (res.headersSent) return next(err);
  const { status, body } = toErrorResponse(err);
  if (status === 500) console.error(err);
  res.status(status).json(body);
}
