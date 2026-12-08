import { badRequest } from './errors';

export type Rule =
  | { type: 'string'; required?: boolean; min?: number; max?: number; pattern?: RegExp; message?: string }
  | { type: 'email'; required?: boolean }
  | { type: 'enum'; values: readonly string[]; required?: boolean }
  | { type: 'int'; required?: boolean; min?: number; max?: number }
  | { type: 'boolean'; required?: boolean }
  | { type: 'date'; required?: boolean; nullable?: boolean }
  | { type: 'id'; required?: boolean; nullable?: boolean }
  | { type: 'idList'; required?: boolean };

export type Schema = Record<string, Rule>;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const isObjectId = (v: unknown): v is string => typeof v === 'string' && /^[a-f0-9]{24}$/i.test(v);

function check(rule: Rule, value: unknown): { value?: unknown; error?: string } {
  switch (rule.type) {
    case 'string': {
      if (typeof value !== 'string') return { error: 'must be text' };
      const s = value.trim();
      const min = rule.min ?? (rule.required ? 1 : 0);
      if (s.length < min) return { error: min <= 1 ? 'is required' : `must be at least ${min} characters` };
      if (s.length > (rule.max ?? 500)) return { error: `must be at most ${rule.max ?? 500} characters` };
      if (rule.pattern && !rule.pattern.test(s)) return { error: rule.message ?? 'has an invalid format' };
      return { value: s };
    }
    case 'email':
      return typeof value === 'string' && value.length <= 200 && EMAIL.test(value.trim())
        ? { value: value.trim().toLowerCase() } : { error: 'must be a valid email address' };
    case 'enum':
      return typeof value === 'string' && rule.values.includes(value) ? { value } : { error: `must be one of: ${rule.values.join(', ')}` };
    case 'int': {
      const n = typeof value === 'string' && value.trim() !== '' ? Number(value) : value;
      if (typeof n !== 'number' || !Number.isInteger(n)) return { error: 'must be a whole number' };
      if (rule.min !== undefined && n < rule.min) return { error: `must be at least ${rule.min}` };
      if (rule.max !== undefined && n > rule.max) return { error: `must be at most ${rule.max}` };
      return { value: n };
    }
    case 'boolean':
      return typeof value === 'boolean' ? { value } : { error: 'must be true or false' };
    case 'date': {
      if (rule.nullable && (value === null || value === '')) return { value: null };
      const d = typeof value === 'string' && /^\d{4}-\d{2}-\d{2}/.test(value) ? new Date(value) : null;
      // Reject rollover dates such as 2026-02-31.
      if (!d || Number.isNaN(d.getTime()) || new Date((value as string).slice(0, 10)).toISOString().slice(0, 10) !== (value as string).slice(0, 10)) {
        return { error: 'must be a valid date' };
      }
      return { value: d };
    }
    case 'id':
      if (rule.nullable && (value === null || value === '')) return { value: null };
      return isObjectId(value) ? { value } : { error: 'must be a valid identifier' };
    case 'idList':
      return Array.isArray(value) && value.length <= 50 && value.every(isObjectId)
        ? { value: [...new Set(value)] } : { error: 'must be a list of identifiers' };
  }
}

/**
 * Validates and whitelists a request body. Unknown fields are dropped, which blocks mass assignment.
 * With `partial` set (PATCH requests) only supplied fields are checked.
 */
export function validate<T = Record<string, any>>(schema: Schema, input: unknown, opts: { partial?: boolean } = {}): T {
  if (typeof input !== 'object' || input === null || Array.isArray(input)) throw badRequest('Request body must be an object');
  const body = input as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  const errors: Record<string, string> = {};
  for (const [key, rule] of Object.entries(schema)) {
    const raw = body[key];
    if (raw === undefined) {
      if (rule.required && !opts.partial) errors[key] = 'is required';
      continue;
    }
    const result = check(rule, raw);
    if (result.error) errors[key] = result.error;
    else out[key] = result.value;
  }
  if (Object.keys(errors).length) throw badRequest('Validation failed', errors);
  if (opts.partial && Object.keys(out).length === 0) throw badRequest('No valid fields to update');
  return out as T;
}
