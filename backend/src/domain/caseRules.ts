import type { CaseStatus, Role } from './constants';
import { badRequest } from './errors';

export const TRANSITIONS: Record<CaseStatus, CaseStatus[]> = {
  intake: ['open', 'closed'],
  open: ['on_hold', 'closed'],
  on_hold: ['open', 'closed'],
  closed: ['open', 'archived'],
  archived: ['closed'],
};

export function assertTransition(from: CaseStatus, to: CaseStatus, role: Role) {
  if (!TRANSITIONS[from].includes(to)) throw badRequest(`Cannot change case status from "${from}" to "${to}"`);
  if (from === 'archived' && role !== 'administrator') throw badRequest('Only an administrator can restore an archived case');
}

/** Archived cases are read-only; closed cases accept notes and documents but no new work items. */
export function assertWritable(status: CaseStatus, kind: 'record' | 'work' = 'record') {
  if (status === 'archived') throw badRequest('This case is archived and read-only');
  if (status === 'closed' && kind === 'work') throw badRequest('Reopen this case before scheduling events or logging time');
}

export const formatCaseNumber = (year: number, seq: number) => `CT-${year}-${String(seq).padStart(4, '0')}`;

export type HistoryChange = { field: string; from: string; to: string };

export function diffCase(before: Record<string, unknown>, updates: Record<string, unknown>): HistoryChange[] {
  const show = (v: unknown): string => (Array.isArray(v) ? v.map(String).sort().join(',') : v == null ? '' : String((v as { _id?: unknown })._id ?? v));
  return ['title', 'status', 'priority', 'category', 'leadLawyer', 'team', 'court', 'description']
    .filter((f) => f in updates && show(before[f]) !== show(updates[f]))
    .map((f) => ({ field: f, from: show(before[f]).slice(0, 200), to: show(updates[f]).slice(0, 200) }));
}
