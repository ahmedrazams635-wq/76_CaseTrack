import { forbidden, notFound, badRequest } from '../domain/errors';
import { Actor, canAccessCase, caseScope } from '../domain/permissions';
import { Activity, Case, Counter, User } from '../models';
import { formatCaseNumber } from '../domain/caseRules';

/** Loads a case and enforces membership. Non-members get 404 so case ids are not disclosed. */
export async function loadCase(actor: Actor, id: unknown) {
  const found = await Case.findById(id);
  if (!found || !canAccessCase(actor, found)) throw notFound('Case');
  return found;
}

export async function visibleCaseIds(actor: Actor) {
  return Case.find(caseScope(actor)).distinct('_id');
}

export function logActivity(caseId: unknown, actor: Actor, action: string, summary: string) {
  return Activity.create({ case: caseId, actor: actor.id, action, summary: summary.slice(0, 300) });
}

export async function nextCaseNumber(year = new Date().getFullYear()) {
  const counter = await Counter.findByIdAndUpdate(`case-${year}`, { $inc: { seq: 1 } }, { new: true, upsert: true });
  return formatCaseNumber(year, counter!.seq);
}

export async function assertAssignment(lead: string | undefined, team: string[] | undefined) {
  if (lead && !(await User.exists({ _id: lead, role: 'lawyer', active: true }))) {
    throw badRequest('Validation failed', { leadLawyer: 'must be an active lawyer' });
  }
  if (team?.length) {
    const count = await User.countDocuments({ _id: { $in: team }, active: true, role: { $in: ['lawyer', 'assistant'] } });
    if (count !== team.length) throw badRequest('Validation failed', { team: 'must contain only active lawyers or assistants' });
  }
}

export function assertCanCreateFor(actor: Actor, lead: string, team: string[]) {
  if (actor.role === 'lawyer' && lead !== actor.id && !team.includes(actor.id)) {
    throw forbidden('Lawyers can only create cases they are assigned to');
  }
}
