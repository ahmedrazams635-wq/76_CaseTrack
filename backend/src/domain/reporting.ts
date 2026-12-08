import { ACTIVE_STATUSES, CaseStatus, PRIORITIES, Priority } from './constants';
import { refId } from './permissions';

export type TimeLike = { minutes: number; billable: boolean; rateCents: number };

export const entryAmountCents = (e: TimeLike) => (e.billable ? Math.round((e.minutes * e.rateCents) / 60) : 0);

export function summarizeTime(entries: TimeLike[]) {
  return entries.reduce(
    (s, e) => ({
      totalMinutes: s.totalMinutes + e.minutes,
      billableMinutes: s.billableMinutes + (e.billable ? e.minutes : 0),
      amountCents: s.amountCents + entryAmountCents(e),
    }),
    { totalMinutes: 0, billableMinutes: 0, amountCents: 0 },
  );
}

export type CaseLike = { status: CaseStatus; priority: Priority; leadLawyer: unknown; team: unknown[] };
export type Person = { id: string; name: string; role: string };

export function countBy<T>(items: T[], key: (item: T) => string) {
  const out: Record<string, number> = {};
  for (const item of items) out[key(item)] = (out[key(item)] ?? 0) + 1;
  return out;
}

/** Active-case load per staff member, busiest first. */
export function workload(cases: CaseLike[], people: Person[]) {
  const active = cases.filter((c) => ACTIVE_STATUSES.includes(c.status));
  return people
    .map((p) => {
      const mine = active.filter((c) => refId(c.leadLawyer) === p.id || c.team.some((m) => refId(m) === p.id));
      return {
        ...p,
        activeCases: mine.length,
        leading: mine.filter((c) => refId(c.leadLawyer) === p.id).length,
        highPriority: mine.filter((c) => PRIORITIES.indexOf(c.priority) >= 2).length,
      };
    })
    .sort((a, b) => b.activeCases - a.activeCases || a.name.localeCompare(b.name));
}
