import { Router } from 'express';
import { CLIENT_TYPES } from '../domain/constants';
import { conflict, notFound } from '../domain/errors';
import { caseScope } from '../domain/permissions';
import { allOf, enumParam, paginated, parsePagination, searchFilter } from '../domain/query';
import { clientSchema, contactSchema } from '../domain/schemas';
import { validate } from '../domain/validation';
import { actorOf, allow } from '../middleware/auth';
import { checkId, wrap } from '../middleware/http';
import { Case, Client, Contact } from '../models';

async function requireClient(id: string) {
  const client = await Client.findById(checkId(id));
  if (!client) throw notFound('Client');
  return client;
}

export function clientRoutes() {
  const router = Router();

  router.get('/', wrap(async (req, res) => {
    const { page, limit, skip } = parsePagination(req.query);
    const type = enumParam(req.query, 'type', CLIENT_TYPES);
    const filter = allOf(type ? { type } : null, searchFilter(req.query.search, ['name', 'email', 'phone']));
    const [items, total] = await Promise.all([Client.find(filter).sort('name').skip(skip).limit(limit).lean(), Client.countDocuments(filter)]);
    res.json(paginated(items, total, page, limit));
  }));

  router.post('/', allow('client:write'), wrap(async (req, res) => {
    res.status(201).json(await Client.create({ ...validate(clientSchema, req.body), createdBy: actorOf(req).id }));
  }));

  router.get('/:id', wrap(async (req, res) => {
    const client = await requireClient(req.params.id);
    const [contacts, cases] = await Promise.all([
      Contact.find({ client: client._id }).sort('name').lean(),
      Case.find(allOf({ client: client._id }, caseScope(actorOf(req)))).select('caseNumber title status priority').sort('-createdAt').lean(),
    ]);
    res.json({ client, contacts, cases });
  }));

  router.patch('/:id', allow('client:write'), wrap(async (req, res) => {
    const client = await requireClient(req.params.id);
    client.set(validate(clientSchema, req.body, { partial: true }));
    res.json(await client.save());
  }));

  router.delete('/:id', allow('client:delete'), wrap(async (req, res) => {
    const client = await requireClient(req.params.id);
    if (await Case.exists({ client: client._id })) throw conflict('This client has cases and cannot be deleted');
    await Contact.deleteMany({ client: client._id });
    await client.deleteOne();
    res.status(204).end();
  }));

  router.post('/:id/contacts', allow('client:write'), wrap(async (req, res) => {
    const client = await requireClient(req.params.id);
    res.status(201).json(await Contact.create({ ...validate(contactSchema, req.body), client: client._id }));
  }));

  router.patch('/:id/contacts/:contactId', allow('client:write'), wrap(async (req, res) => {
    const contact = await Contact.findOneAndUpdate(
      { _id: checkId(req.params.contactId), client: checkId(req.params.id) },
      validate(contactSchema, req.body, { partial: true }), { new: true });
    if (!contact) throw notFound('Contact');
    res.json(contact);
  }));

  router.delete('/:id/contacts/:contactId', allow('client:write'), wrap(async (req, res) => {
    const result = await Contact.deleteOne({ _id: checkId(req.params.contactId), client: checkId(req.params.id) });
    if (!result.deletedCount) throw notFound('Contact');
    res.status(204).end();
  }));

  return router;
}
