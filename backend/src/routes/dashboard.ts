import { Router } from 'express';
import { ACTIVE_STATUSES, CaseStatus } from '../domain/constants';
import { caseScope } from '../domain/permissions';
import { countBy, summarizeTime, workload } from '../domain/reporting';
import { actorOf } from '../middleware/auth';
import { wrap } from '../middleware/http';
import { Case, CaseEvent, TimeEntry, User } from '../models';

export function dashboardRoutes() {
  const router = Router();

  router.get('/', wrap(async (req, res) => {
    const actor = actorOf(req);
    const cases = await Case.find(caseScope(actor)).select('status priority category leadLawyer team').lean();
    const active = cases.filter((c) => ACTIVE_STATUSES.includes(c.status as CaseStatus));
    const activeIds = active.map((c) => c._id);
    const now = new Date();
    const horizon = new Date(now.getTime() + 14 * 86_400_000);
    const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
    const pending = { case: { $in: activeIds }, completed: false };
    const [upcoming, overdue, time, staff] = await Promise.all([
      CaseEvent.find({ ...pending, startsAt: { $gte: now, $lt: horizon } }).populate('case', 'caseNumber title').sort('startsAt').limit(10).lean(),
      CaseEvent.find({ ...pending, type: 'deadline', startsAt: { $lt: now } }).populate('case', 'caseNumber title').sort('startsAt').limit(10).lean(),
      TimeEntry.find({ user: actor.id, date: { $gte: monthStart } }).select('minutes billable rateCents').lean(),
      User.find({ active: true, role: { $in: ['lawyer', 'assistant'] }, ...(actor.role === 'administrator' ? {} : { _id: actor.id }) }).select('name role').lean(),
    ]);
    res.json({
      activeCases: active.length,
      totalCases: cases.length,
      urgentCases: active.filter((c) => c.priority === 'urgent').length,
      byStatus: countBy(cases, (c) => c.status!),
      byCategory: countBy(active, (c) => c.category),
      upcoming,
      overdue,
      myMonth: summarizeTime(time),
      workload: workload(cases as any, staff.map((u) => ({ id: String(u._id), name: u.name, role: u.role! }))),
    });
  }));

  return router;
}
