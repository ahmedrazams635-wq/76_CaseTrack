import { Router } from 'express';
import { assertWritable } from '../domain/caseRules';
import { CaseStatus, EVENT_TYPES } from '../domain/constants';
import { badRequest, forbidden, notFound } from '../domain/errors';
import { canAccessCase, canModifyOwned, refId } from '../domain/permissions';
import { allOf, dateParam, enumParam, idParam, paginated, parsePagination, searchFilter } from '../domain/query';
import { assertEventTimes, eventSchema } from '../domain/schemas';
import { validate } from '../domain/validation';
import { actorOf } from '../middleware/auth';
import { checkId, wrap } from '../middleware/http';
import { CaseEvent, User } from '../models';
import { loadCase, logActivity, visibleCaseIds } from '../services/cases';

async function assertAssignee(assignee: string | null | undefined, found: any) {
  if (!assignee) return;
  const user = await User.findOne({ _id: assignee, active: true }).lean();
  if (!user || !canAccessCase({ id: String(user._id), role: user.role as any }, found)) {
    throw badRequest('Validation failed', { assignee: 'must be an active member of the case' });
  }
}

export function eventRoutes() {
  const router = Router();

  router.get('/', wrap(async (req, res) => {
    const actor = actorOf(req);
    const q = req.query;
    // Calendar views request a date window and may need more rows than a table page.
    const { page, limit, skip } = parsePagination(q, 20);
    const type = enumParam(q, 'type', EVENT_TYPES);
    const caseId = idParam(q, 'case');
    const from = dateParam(q, 'from');
    const to = dateParam(q, 'to');
    const state = enumParam(q, 'state', ['pending', 'completed']);
    const filter = allOf(
      { case: { $in: await visibleCaseIds(actor) } },
      caseId ? { case: caseId } : null,
      type ? { type } : null,
      state ? { completed: state === 'completed' } : null,
      from || to ? { startsAt: { ...(from ? { $gte: from } : {}), ...(to ? { $lt: to } : {}) } } : null,
      searchFilter(q.search, ['title', 'location']),
    );
    const [items, total] = await Promise.all([
      CaseEvent.find(filter).populate('case', 'caseNumber title').populate('assignee', 'name').sort('startsAt').skip(skip).limit(limit).lean(),
      CaseEvent.countDocuments(filter),
    ]);
    res.json(paginated(items, total, page, limit));
  }));

  router.post('/', wrap(async (req, res) => {
    const actor = actorOf(req);
    const data = validate(eventSchema, req.body);
    const found = await loadCase(actor, data.case);
    assertWritable(found.status as CaseStatus, 'work');
    assertEventTimes(data.startsAt, data.endsAt);
    await assertAssignee(data.assignee, found);
    const event = await CaseEvent.create({ ...data, createdBy: actor.id });
    await logActivity(found._id, actor, 'event.created', `Scheduled ${data.type}: ${data.title}`);
    res.status(201).json(event);
  }));

  async function loadEvent(req: any) {
    const actor = actorOf(req);
    const event = await CaseEvent.findById(checkId(req.params.id));
    if (!event) throw notFound('Event');
    const found = await loadCase(actor, event.case);
    assertWritable(found.status as CaseStatus);
    return { actor, event, found };
  }

  router.patch('/:id', wrap(async (req, res) => {
    const { actor, event, found } = await loadEvent(req);
    const { case: _ignored, ...data } = validate(eventSchema, req.body, { partial: true });
    // Any case member may tick an item off; editing details needs ownership.
    const onlyCompletion = Object.keys(data).every((k) => k === 'completed');
    if (!onlyCompletion && !canModifyOwned(actor, event.createdBy, found)) throw forbidden();
    assertEventTimes(data.startsAt ?? event.startsAt, data.endsAt === undefined ? event.endsAt : data.endsAt);
    if (data.assignee && data.assignee !== refId(event.assignee)) await assertAssignee(data.assignee, found);
    event.set(data);
    await event.save();
    await logActivity(found._id, actor, 'event.updated',
      onlyCompletion ? `${data.completed ? 'Completed' : 'Reopened'} ${event.type}: ${event.title}` : `Updated ${event.type}: ${event.title}`);
    res.json(event);
  }));

  router.delete('/:id', wrap(async (req, res) => {
    const { actor, event, found } = await loadEvent(req);
    if (!canModifyOwned(actor, event.createdBy, found)) throw forbidden();
    await event.deleteOne();
    await logActivity(found._id, actor, 'event.deleted', `Removed ${event.type}: ${event.title}`);
    res.status(204).end();
  }));

  return router;
}
