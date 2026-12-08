import { Router } from 'express';
import { assertWritable } from '../domain/caseRules';
import { CaseStatus } from '../domain/constants';
import { forbidden, notFound } from '../domain/errors';
import { canModifyOwned } from '../domain/permissions';
import { allOf, dateParam, enumParam, idParam, paginated, parsePagination, searchFilter } from '../domain/query';
import { entryAmountCents, summarizeTime } from '../domain/reporting';
import { assertNotFutureDate, timeSchema } from '../domain/schemas';
import { validate } from '../domain/validation';
import { actorOf } from '../middleware/auth';
import { checkId, wrap } from '../middleware/http';
import { TimeEntry, User } from '../models';
import { loadCase, logActivity, visibleCaseIds } from '../services/cases';

export function timeRoutes() {
  const router = Router();

  router.get('/', wrap(async (req, res) => {
    const actor = actorOf(req);
    const q = req.query;
    const { page, limit, skip } = parsePagination(q);
    const caseId = idParam(q, 'case');
    const user = idParam(q, 'user');
    const billable = enumParam(q, 'billable', ['true', 'false']);
    const from = dateParam(q, 'from');
    const to = dateParam(q, 'to');
    const filter = allOf(
      { case: { $in: await visibleCaseIds(actor) } },
      // Assistants only see their own time; rates of colleagues stay private.
      actor.role === 'assistant' ? { user: actor.id } : null,
      caseId ? { case: caseId } : null, user ? { user } : null,
      billable ? { billable: billable === 'true' } : null,
      from || to ? { date: { ...(from ? { $gte: from } : {}), ...(to ? { $lte: to } : {}) } } : null,
      searchFilter(q.search, ['description']),
    );
    const [items, total, all] = await Promise.all([
      TimeEntry.find(filter).populate('case', 'caseNumber title').populate('user', 'name').sort('-date -createdAt').skip(skip).limit(limit).lean(),
      TimeEntry.countDocuments(filter),
      TimeEntry.find(filter).select('minutes billable rateCents').lean(),
    ]);
    res.json({ ...paginated(items.map((e) => ({ ...e, amountCents: entryAmountCents(e) })), total, page, limit), summary: summarizeTime(all) });
  }));

  router.post('/', wrap(async (req, res) => {
    const actor = actorOf(req);
    const data = validate(timeSchema, req.body);
    const found = await loadCase(actor, data.case);
    assertWritable(found.status as CaseStatus, 'work');
    assertNotFutureDate(data.date);
    const me = await User.findById(actor.id).lean();
    // The rate is captured at entry time so later rate changes do not rewrite history.
    const entry = await TimeEntry.create({ ...data, user: actor.id, rateCents: me!.hourlyRateCents });
    await logActivity(found._id, actor, 'time.logged', `Logged ${data.minutes} minutes: ${data.description}`);
    res.status(201).json(entry);
  }));

  async function loadEntry(req: any) {
    const actor = actorOf(req);
    const entry = await TimeEntry.findById(checkId(req.params.id));
    if (!entry) throw notFound('Time entry');
    const found = await loadCase(actor, entry.case);
    assertWritable(found.status as CaseStatus);
    if (!canModifyOwned(actor, entry.user, found)) throw forbidden();
    return { actor, entry, found };
  }

  router.patch('/:id', wrap(async (req, res) => {
    const { actor, entry, found } = await loadEntry(req);
    const { case: _ignored, ...data } = validate(timeSchema, req.body, { partial: true });
    if (data.date) assertNotFutureDate(data.date);
    entry.set(data);
    await entry.save();
    await logActivity(found._id, actor, 'time.updated', `Updated a time entry: ${entry.description}`);
    res.json(entry);
  }));

  router.delete('/:id', wrap(async (req, res) => {
    const { actor, entry, found } = await loadEntry(req);
    await entry.deleteOne();
    await logActivity(found._id, actor, 'time.deleted', `Deleted a time entry: ${entry.description}`);
    res.status(204).end();
  }));

  return router;
}
