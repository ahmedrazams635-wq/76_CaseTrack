export class AppError extends Error {
  constructor(public status: number, message: string, public details?: Record<string, string>) {
    super(message);
    this.name = 'AppError';
  }
}
export const badRequest = (msg: string, details?: Record<string, string>) => new AppError(400, msg, details);
export const unauthorized = (msg = 'Authentication required') => new AppError(401, msg);
export const forbidden = (msg = 'You do not have permission to perform this action') => new AppError(403, msg);
export const notFound = (what = 'Resource') => new AppError(404, `${what} not found`);
export const conflict = (msg: string) => new AppError(409, msg);

/** Maps any thrown value to a safe HTTP response body. Internal details never leak. */
export function toErrorResponse(err: unknown): { status: number; body: { error: string; details?: Record<string, string> } } {
  if (err instanceof AppError) return { status: err.status, body: { error: err.message, details: err.details } };
  const e = err as { name?: string; code?: unknown; type?: string; errors?: Record<string, { message: string }> };
  if (e?.name === 'ValidationError' && e.errors) {
    const details = Object.fromEntries(Object.entries(e.errors).map(([k, v]) => [k, v.message]));
    return { status: 400, body: { error: 'Validation failed', details } };
  }
  if (e?.name === 'CastError') return { status: 400, body: { error: 'Invalid identifier or value' } };
  if (e?.code === 11000) return { status: 409, body: { error: 'A record with that value already exists' } };
  if (e?.code === 'LIMIT_FILE_SIZE') return { status: 413, body: { error: 'File is too large' } };
  if (e?.name === 'MulterError') return { status: 400, body: { error: 'Invalid file upload' } };
  if (e?.type === 'entity.parse.failed') return { status: 400, body: { error: 'Malformed JSON body' } };
  if (e?.type === 'entity.too.large') return { status: 413, body: { error: 'Request body is too large' } };
  return { status: 500, body: { error: 'Something went wrong' } };
}
