import { badRequest } from './errors';
import { isObjectId } from './validation';

type Query = Record<string, unknown>;

export function parsePagination(query: Query, defaultLimit = 10) {
  const toInt = (v: unknown, d: number) => {
    const n = Number(v);
    return Number.isInteger(n) && n > 0 ? n : d;
  };
  const page = Math.min(toInt(query.page, 1), 100000);
  const limit = Math.min(toInt(query.limit, defaultLimit), 100);
  return { page, limit, skip: (page - 1) * limit };
}

export function paginated<T>(items: T[], total: number, page: number, limit: number) {
  return { items, total, page, limit, pages: Math.max(1, Math.ceil(total / limit)) };
}

export const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Case-insensitive literal search across fields. Non-string input (e.g. query operators) is ignored. */
export function searchFilter(term: unknown, fields: string[]): Query | null {
  if (typeof term !== 'string' || !term.trim()) return null;
  const rx = new RegExp(escapeRegex(term.trim().slice(0, 100)), 'i');
  return { $or: fields.map((f) => ({ [f]: rx })) };
}

export function enumParam(query: Query, name: string, values: readonly string[]): string | undefined {
  const v = query[name];
  if (v === undefined || v === '') return undefined;
  if (typeof v !== 'string' || !values.includes(v)) throw badRequest(`Invalid ${name} filter`);
  return v;
}

export function idParam(query: Query, name: string): string | undefined {
  const v = query[name];
  if (v === undefined || v === '') return undefined;
  if (!isObjectId(v)) throw badRequest(`Invalid ${name} filter`);
  return v;
}

export function dateParam(query: Query, name: string): Date | undefined {
  const v = query[name];
  if (v === undefined || v === '') return undefined;
  const d = new Date(String(v));
  if (typeof v !== 'string' || Number.isNaN(d.getTime())) throw badRequest(`Invalid ${name} date`);
  return d;
}

/** Combines filters with $and so that search clauses can never overwrite access-scope clauses. */
export function allOf(...filters: (Query | null | undefined)[]): Query {
  const used = filters.filter((f): f is Query => !!f && Object.keys(f).length > 0);
  return used.length ? { $and: used } : {};
}
