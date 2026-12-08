import fs from 'node:fs/promises';
import path from 'node:path';
import { Router } from 'express';
import type { Env } from '../config/env';
import { assertTransition, assertWritable, diffCase } from '../domain/caseRules';
import { CASE_CATEGORIES, CASE_STATUSES, CaseStatus, PRIORITIES } from '../domain/constants';
import { badRequest, forbidden, notFound } from '../domain/errors';
import { canManageCase, canModifyOwned, caseScope, refId } from '../domain/permissions';
import { allOf, enumParam, idParam, paginated, parsePagination, searchFilter } from '../domain/query';
import { caseSchema, caseUpdateSchema, noteSchema } from '../domain/schemas';
import { validate } from '../domain/validation';
import { actorOf, allow } from '../middleware/auth';
import { checkId, wrap } from '../middleware/http';
import { Activity, Case, CaseDocument, CaseEvent, Client, Note, TimeEntry, User } from '../models';
import { assertAssignment, assertCanCreateFor, loadCase, logActivity, nextCaseNumber } from '../services/cases';

const SORTS: Record<string, string> = { newest: '-createdAt', oldest: 'createdAt', title: 'title', updated: '-updatedAt' };

export function caseRoutes(env: Env) {
  const router = Router();

  router.get('/', wrap(async (req, res) => {
    const { page, limit, skip } = parsePagination(req.query);
    const q = req.query;
    const status = enumParam(q, 'status', CASE_STATUSES);
    const priority = enumParam(q, 'priority', PRIORITIES);
    const category = enumParam(q, 'category', CASE_CATEGORIES);
    const lawyer = idParam(q, 'lawyer');
    const client = idParam(q, 'client');
    const filter = allOf(
      caseScope(actorOf(req)),
      status ? { status } : null, priority ? { priority } : null, category ? { category } : null,
      lawyer ? { leadLawyer: lawyer } : null, client ? { client } : null,
      searchFilter(q.search, ['title', 'caseNumber', 'court']),
    );
    const [items, total] = await Promise.all([
      Case.find(filter).select('-history').populate('client', 'name').populate('leadLawyer', 'name')
        .sort(SORTS[String(q.sort)] ?? SORTS.newest).skip(skip).limit(limit).lean(),
      Case.countDocuments(filter),
    ]);
    res.json(paginated(items, total, page, limit));
  }));

  router.post('/', allow('case:create'), wrap(async (req, res) => {
    const actor = actorOf(req);
    const data = validate(caseSchema, req.body);
    data.team = (data.team ?? []).filter((id: string) => id !== data.leadLawyer);
    assertCanCreateFor(actor, data.leadLawyer, data.team);
    if (!(await Client.exists({ _id: data.client }))) throw badRequest('Validation failed', { client: 'does not exist' });
    await assertAssignment(data.leadLawyer, data.team);
    const created = await Case.create({
      ...data, caseNumber: await nextCaseNumber(),
      history: [{ field: 'status', from: '', to: 'intake', reason: 'Case created', changedBy: actor.id }],
    });
    await logActivity(created._id, actor, 'case.created', `Created case ${created.caseNumber}`);
    res.status(201).json(created);
  }));

  router.get('/:id', wrap(async (req, res) => {
    const actor = actorOf(req);
    const found = await loadCase(actor, checkId(req.params.id));
    const canManage = canManageCase(actor, found);
    await found.populate([
      { path: 'client', select: 'name type email phone' },
      { path: 'leadLawyer', select: 'name role' },
      { path: 'team', select: 'name role' },
      { path: 'history.changedBy', select: 'name' },
    ]);
    // History stores user ids for assignment changes; send names so the UI can show them.
    const users = await User.find().select('name').lean();
    const names = Object.fromEntries(users.map((u) => [String(u._id), u.name]));
    const json: any = found.toObject();
    for (const h of json.history) {
      if (h.field === 'leadLawyer' || h.field === 'team') {
        const show = (v: string) => v.split(',').filter(Boolean).map((id) => names[id] ?? id).join(', ');
        h.from = show(h.from); h.to = show(h.to);
      }
    }
    res.json({ case: json, canManage });
  }));

  router.patch('/:id', wrap(async (req, res) => {
    const actor = actorOf(req);
    const found = await loadCase(actor, checkId(req.params.id));
    if (!canManageCase(actor, found)) throw forbidden('Only an assigned lawyer or administrator can change this case');
    const { statusReason, ...data } = validate(caseUpdateSchema, req.body, { partial: true });
    const status = found.status as CaseStatus;
    if (status === 'archived' && !(data.status && Object.keys(data).length === 1)) assertWritable(status);
    if (data.status && data.status !== status) assertTransition(status, data.status, actor.role);
    const lead = data.leadLawyer ?? refId(found.leadLawyer);
    if (data.team || data.leadLawyer) {
      data.team = (data.team ?? found.team.map(refId)).filter((id: string) => id !== lead);
    }
    const newLead = data.leadLawyer && data.leadLawyer !== refId(found.leadLawyer) ? data.leadLawyer : undefined;
    const added = data.team?.filter((id: string) => !found.team.map(refId).includes(id));
    await assertAssignment(newLead, added);
    const changes = diffCase(found.toObject() as any, data);
    if (!changes.length) return res.json(found);
    found.set(data);
    if (data.status) found.closedAt = ['closed', 'archived'].includes(data.status) ? found.closedAt ?? new Date() : null;
    for (const c of changes) found.history.push({ ...c, reason: c.field === 'status' ? statusReason ?? '' : '', changedBy: actor.id } as any);
    await found.save();
    const statusChange = changes.find((c) => c.field === 'status');
    await logActivity(found._id, actor, statusChange ? 'case.status' : 'case.updated',
      statusChange ? `Status changed from ${statusChange.from} to ${statusChange.to}` : `Updated ${changes.map((c) => c.field).join(', ')}`);
    res.json(found);
  }));

  router.delete('/:id', allow('case:delete'), wrap(async (req, res) => {
    const found = await loadCase(actorOf(req), checkId(req.params.id));
    if (found.status !== 'intake' && found.status !== 'archived') throw badRequest('Only intake or archived cases can be deleted');
    const docs = await CaseDocument.find({ case: found._id }).select('+storedName').lean();
    await Promise.all([CaseEvent, CaseDocument, Note, Activity, TimeEntry].map((m: any) => m.deleteMany({ case: found._id })));
    await found.deleteOne();
    await Promise.all(docs.map((d) => fs.rm(path.join(env.uploadDir, d.storedName), { force: true })));
    res.status(204).end();
  }));

  router.get('/:id/activity', wrap(async (req, res) => {
    const found = await loadCase(actorOf(req), checkId(req.params.id));
    const { page, limit, skip } = parsePagination(req.query, 20);
    const filter = { case: found._id };
    const [items, total] = await Promise.all([
      Activity.find(filter).populate('actor', 'name').sort('-createdAt').skip(skip).limit(limit).lean(),
      Activity.countDocuments(filter),
    ]);
    res.json(paginated(items, total, page, limit));
  }));

  router.get('/:id/notes', wrap(async (req, res) => {
    const found = await loadCase(actorOf(req), checkId(req.params.id));
    const { page, limit, skip } = parsePagination(req.query, 20);
    const filter = allOf({ case: found._id }, searchFilter(req.query.search, ['body']));
    const [items, total] = await Promise.all([
      Note.find(filter).populate('author', 'name').sort('-createdAt').skip(skip).limit(limit).lean(),
      Note.countDocuments(filter),
    ]);
    res.json(paginated(items, total, page, limit));
  }));

  router.post('/:id/notes', wrap(async (req, res) => {
    const actor = actorOf(req);
    const found = await loadCase(actor, checkId(req.params.id));
    assertWritable(found.status as CaseStatus);
    const note = await Note.create({ ...validate(noteSchema, req.body), case: found._id, author: actor.id });
    await logActivity(found._id, actor, 'note.added', 'Added a case note');
    res.status(201).json(note);
  }));

  router.delete('/:id/notes/:noteId', wrap(async (req, res) => {
    const actor = actorOf(req);
    const found = await loadCase(actor, checkId(req.params.id));
    assertWritable(found.status as CaseStatus);
    const note = await Note.findOne({ _id: checkId(req.params.noteId), case: found._id });
    if (!note) throw notFound('Note');
    if (!canModifyOwned(actor, note.author, found)) throw forbidden();
    await note.deleteOne();
    await logActivity(found._id, actor, 'note.deleted', 'Deleted a case note');
    res.status(204).end();
  }));

  return router;
}
