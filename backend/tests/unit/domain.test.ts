import test from 'node:test';
import assert from 'node:assert/strict';
import { assertTransition, assertWritable, diffCase, formatCaseNumber } from '../../src/domain/caseRules';
import { AppError, toErrorResponse } from '../../src/domain/errors';
import { sanitizeFilename, validateUpload } from '../../src/domain/files';
import { can, canAccessCase, canManageCase, canModifyOwned, caseScope } from '../../src/domain/permissions';
import { allOf, enumParam, idParam, paginated, parsePagination, searchFilter } from '../../src/domain/query';
import { entryAmountCents, summarizeTime, workload } from '../../src/domain/reporting';
import { assertEventTimes, assertNotFutureDate, caseSchema, caseUpdateSchema, registerSchema, timeSchema } from '../../src/domain/schemas';
import { createRateLimiter, hashPassword, readCookie, verifyPassword } from '../../src/domain/security';
import { validate } from '../../src/domain/validation';
import * as seed from '../../src/seed/data';

const admin = { id: 'a'.repeat(24), role: 'administrator' as const };
const lawyer = { id: 'b'.repeat(24), role: 'lawyer' as const };
const assistant = { id: 'c'.repeat(24), role: 'assistant' as const };
const outsider = { id: 'd'.repeat(24), role: 'lawyer' as const };
const matter = { leadLawyer: lawyer.id, team: [{ _id: assistant.id }] };
const status = (code: number) => (e: unknown) => e instanceof AppError && e.status === code;

test('passwords are salted, verifiable and never stored in clear text', async () => {
  const a = await hashPassword('Correct-Horse-9');
  const b = await hashPassword('Correct-Horse-9');
  assert.notEqual(a, b);
  assert.ok(!a.includes('Correct-Horse-9'));
  assert.equal(await verifyPassword('Correct-Horse-9', a), true);
  assert.equal(await verifyPassword('wrong', a), false);
  assert.equal(await verifyPassword('x', 'garbage'), false);
});

test('cookie parsing and rate limiting', () => {
  assert.equal(readCookie('a=1; casetrack_token=ab%3D', 'casetrack_token'), 'ab=');
  assert.equal(readCookie('x=%E0%A4%A', 'x'), undefined);
  assert.equal(readCookie(undefined, 'x'), undefined);
  let now = 0;
  const limiter = createRateLimiter(2, 100, () => now);
  assert.deepEqual([limiter.allow('k'), limiter.allow('k'), limiter.allow('k')], [true, true, false]);
  now = 101;
  assert.equal(limiter.allow('k'), true);
});

test('role permissions', () => {
  assert.equal(can(admin, 'user:manage'), true);
  assert.equal(can(lawyer, 'user:manage'), false);
  assert.equal(can(lawyer, 'case:create'), true);
  assert.equal(can(assistant, 'case:create'), false);
  assert.equal(can(assistant, 'client:write'), true);
  assert.equal(can(lawyer, 'client:delete'), false);
});

test('case access is limited to members and administrators', () => {
  for (const who of [admin, lawyer, assistant]) assert.equal(canAccessCase(who, matter), true);
  assert.equal(canAccessCase(outsider, matter), false);
  assert.equal(canManageCase(lawyer, matter), true);
  assert.equal(canManageCase(assistant, matter), false);
  assert.equal(canManageCase(outsider, matter), false);
  assert.deepEqual(caseScope(admin), {});
  assert.deepEqual(caseScope(assistant), { $or: [{ leadLawyer: assistant.id }, { team: assistant.id }] });
});

test('record ownership', () => {
  assert.equal(canModifyOwned(assistant, assistant.id, matter), true);
  assert.equal(canModifyOwned(assistant, lawyer.id, matter), false);
  assert.equal(canModifyOwned(lawyer, assistant.id, matter), true);
  assert.equal(canModifyOwned(outsider, outsider.id, matter), false);
});

test('case status transitions and read-only states', () => {
  assert.doesNotThrow(() => assertTransition('intake', 'open', 'lawyer'));
  assert.throws(() => assertTransition('intake', 'archived', 'administrator'), status(400));
  assert.throws(() => assertTransition('archived', 'closed', 'lawyer'), status(400));
  assert.doesNotThrow(() => assertTransition('archived', 'closed', 'administrator'));
  assert.throws(() => assertWritable('archived'), status(400));
  assert.throws(() => assertWritable('closed', 'work'), status(400));
  assert.doesNotThrow(() => assertWritable('closed'));
});

test('case history diff and numbering', () => {
  const changes = diffCase({ status: 'open', priority: 'low', team: ['b', 'a'] }, { status: 'closed', priority: 'low', team: ['a', 'b'] });
  assert.deepEqual(changes, [{ field: 'status', from: 'open', to: 'closed' }]);
  assert.equal(formatCaseNumber(2026, 7), 'CT-2026-0007');
});

test('validation trims, whitelists and reports field errors', () => {
  const out = validate(registerSchema, { name: '  Jo Lee ', email: 'JO@X.example', password: 'LongEnough12', role: 'administrator', active: true });
  assert.deepEqual(out, { name: 'Jo Lee', email: 'jo@x.example', password: 'LongEnough12' });
  assert.throws(() => validate(registerSchema, { name: 'J', email: 'bad', password: 'short' }),
    (e: unknown) => e instanceof AppError && Object.keys(e.details!).sort().join() === 'email,name,password');
  assert.throws(() => validate(registerSchema, null), status(400));
});

test('validation rejects operator injection and bad types', () => {
  assert.throws(() => validate(caseSchema, { title: { $ne: null }, client: 'abc' }), status(400));
  assert.throws(() => validate(timeSchema, { case: 'a'.repeat(24), date: '2026-02-31', minutes: 30, description: 'abc' }), status(400));
  assert.throws(() => validate(timeSchema, { case: 'a'.repeat(24), date: '2026-02-01', minutes: 0, description: 'abc' }), status(400));
});

test('partial updates keep only supplied fields and cannot move a case to another client', () => {
  assert.deepEqual(validate(caseUpdateSchema, { priority: 'high', client: 'a'.repeat(24) }, { partial: true }), { priority: 'high' });
  assert.throws(() => validate(caseUpdateSchema, {}, { partial: true }), status(400));
});

test('date rules', () => {
  assert.throws(() => assertEventTimes(new Date('2026-01-02'), new Date('2026-01-01')), status(400));
  assert.doesNotThrow(() => assertEventTimes(new Date('2026-01-02'), null));
  assert.throws(() => assertNotFutureDate(new Date('2030-01-01'), new Date('2026-01-01')), status(400));
});

test('pagination and search filters', () => {
  assert.deepEqual(parsePagination({ page: '3', limit: '500' }), { page: 3, limit: 100, skip: 200 });
  assert.deepEqual(parsePagination({ page: '-1', limit: 'x' }), { page: 1, limit: 10, skip: 0 });
  assert.equal(paginated([], 21, 1, 10).pages, 3);
  const f = searchFilter('a.*(', ['title']) as { $or: { title: RegExp }[] };
  assert.equal(f.$or[0].title.test('xa.*(y'), true);
  assert.equal(f.$or[0].title.test('abc'), false);
  assert.equal(searchFilter({ $gt: '' }, ['title']), null);
  assert.throws(() => enumParam({ status: ['open'] }, 'status', ['open']), status(400));
  assert.throws(() => idParam({ case: { $ne: 1 } }, 'case'), status(400));
});

test('search cannot override the access scope', () => {
  const combined = allOf(caseScope(assistant), searchFilter('x', ['title'])) as { $and: unknown[] };
  assert.equal(combined.$and.length, 2);
  assert.deepEqual(allOf({}, null), {});
});

test('file validation checks name, type, size and signature', () => {
  const pdf = { originalname: '../../etc/brief.pdf', mimetype: 'application/pdf', buffer: Buffer.from('%PDF-1.7 demo') };
  assert.equal(validateUpload(pdf, 1000).name, 'brief.pdf');
  assert.throws(() => validateUpload({ ...pdf, originalname: 'run.exe' }, 1000), status(400));
  assert.throws(() => validateUpload({ ...pdf, mimetype: 'text/html' }, 1000), status(400));
  assert.throws(() => validateUpload({ ...pdf, buffer: Buffer.from('<html>') }, 1000), status(400));
  assert.throws(() => validateUpload(pdf, 3), status(400));
  assert.throws(() => validateUpload({ originalname: 'a.txt', mimetype: 'text/plain', buffer: Buffer.from([65, 0]) }, 10), status(400));
  assert.equal(sanitizeFilename('C:\\tmp\\..hidden"<>.txt'), 'hidden.txt');
});

test('billable totals and workload', () => {
  const entries = [{ minutes: 90, billable: true, rateCents: 20000 }, { minutes: 30, billable: false, rateCents: 20000 }];
  assert.equal(entryAmountCents(entries[0]), 30000);
  assert.deepEqual(summarizeTime(entries), { totalMinutes: 120, billableMinutes: 90, amountCents: 30000 });
  const load = workload(
    [{ status: 'open', priority: 'urgent', leadLawyer: 'l', team: ['s'] }, { status: 'closed', priority: 'high', leadLawyer: 'l', team: [] }],
    [{ id: 's', name: 'S', role: 'assistant' }, { id: 'l', name: 'L', role: 'lawyer' }]);
  assert.deepEqual(load.map((p) => [p.id, p.activeCases, p.leading, p.highPriority]), [['l', 1, 1, 1], ['s', 1, 0, 1]]);
});

test('errors are mapped without leaking internals', () => {
  assert.equal(toErrorResponse({ code: 11000 }).status, 409);
  assert.equal(toErrorResponse({ name: 'CastError' }).status, 400);
  assert.equal(toErrorResponse({ code: 'LIMIT_FILE_SIZE' }).status, 413);
  assert.deepEqual(toErrorResponse(new Error('db password is x')), { status: 500, body: { error: 'Something went wrong' } });
});

test('seed data is internally consistent and fictional', () => {
  const users = new Map<string, string>(seed.users.map((u) => [u.key, u.role]));
  const clients = new Set<string>(seed.clients.map((c) => c.key));
  const cases = new Map<string, (typeof seed.cases)[number]>(seed.cases.map((c) => [c.key, c]));
  for (const c of seed.cases) {
    assert.ok(clients.has(c.client));
    assert.equal(users.get(c.lead), 'lawyer');
    for (const t of c.team) assert.ok(users.has(t));
  }
  for (const item of [...seed.events, ...seed.notes, ...seed.timeEntries, ...seed.documents]) assert.ok(cases.has(item.case));
  for (const e of seed.events) {
    const c = cases.get(e.case)!;
    assert.ok([c.lead, ...c.team].includes(e.assignee as never), `${e.title} assignee must be on the case`);
  }
  for (const x of [...seed.users, ...seed.clients, ...seed.contacts]) assert.match(x.email, /\.example$/);
});
