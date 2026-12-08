import type { Role } from './constants';

export type Actor = { id: string; role: Role };
export type CaseMembers = { leadLawyer: unknown; team: unknown[] };

export type Action =
  | 'user:manage'
  | 'client:write' | 'client:delete'
  | 'case:create' | 'case:delete';

const MATRIX: Record<Action, Role[]> = {
  'user:manage': ['administrator'],
  'client:write': ['administrator', 'lawyer', 'assistant'],
  'client:delete': ['administrator'],
  'case:create': ['administrator', 'lawyer'],
  'case:delete': ['administrator'],
};

export const can = (actor: Actor, action: Action) => MATRIX[action].includes(actor.role);

/** Accepts an ObjectId, a string, or a populated document. */
export function refId(ref: unknown): string {
  if (!ref) return '';
  const r = ref as { _id?: unknown };
  return String(r._id ?? ref);
}

export const isLead = (actor: Actor, c: CaseMembers) => refId(c.leadLawyer) === actor.id;
export const isMember = (actor: Actor, c: CaseMembers) => isLead(actor, c) || c.team.some((m) => refId(m) === actor.id);

/** View a case and contribute to it (notes, events, documents, time). */
export const canAccessCase = (actor: Actor, c: CaseMembers) => actor.role === 'administrator' || isMember(actor, c);

/** Change case details, status, priority and assignment. */
export const canManageCase = (actor: Actor, c: CaseMembers) =>
  actor.role === 'administrator' || (actor.role === 'lawyer' && isMember(actor, c));

/** Edit or delete a record a user authored (notes, documents, time entries, events). */
export const canModifyOwned = (actor: Actor, ownerRef: unknown, c: CaseMembers) =>
  actor.role === 'administrator' || (canAccessCase(actor, c) && (refId(ownerRef) === actor.id || (actor.role === 'lawyer' && isLead(actor, c))));

/** Mongo filter limiting cases to the ones the actor may see. */
export function caseScope(actor: Actor): Record<string, unknown> {
  return actor.role === 'administrator' ? {} : { $or: [{ leadLawyer: actor.id }, { team: actor.id }] };
}
