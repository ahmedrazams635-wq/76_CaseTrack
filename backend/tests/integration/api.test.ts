/**
 * End-to-end API tests. Need installed dependencies and a disposable MongoDB:
 *   TEST_MONGODB_URI=mongodb://localhost:27017/casetrack_test npm run test:integration
 * Skipped when TEST_MONGODB_URI is not set. The target database is dropped.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';

const uri = process.env.TEST_MONGODB_URI;

test('API workflow', { skip: uri ? false : 'TEST_MONGODB_URI not set' }, async (t) => {
  const mongoose = (await import('mongoose')).default;
  const { createApp } = await import('../../src/app');
  const { User } = await import('../../src/models');
  const { hashPassword } = await import('../../src/domain/security');

  await mongoose.connect(uri!);
  await mongoose.connection.dropDatabase();
  await Promise.all(Object.values(mongoose.models).map((m) => m.syncIndexes()));
  const env = { port: 0, mongoUri: uri!, jwtSecret: 'test-secret-'.repeat(4), jwtExpiresInSeconds: 600, corsOrigin: 'http://localhost:3000', cookieSecure: false, uploadDir: os.tmpdir() + '/casetrack-test', maxUploadBytes: 1024 * 1024 };
  const server = createApp(env).listen(0);
  t.after(async () => { server.close(); await mongoose.connection.dropDatabase(); await mongoose.disconnect(); });
  const base = `http://127.0.0.1:${(server.address() as { port: number }).port}/api`;

  async function call(method: string, url: string, token?: string, body?: unknown) {
    const form = body instanceof FormData;
    const res = await fetch(base + url, {
      method,
      headers: { 'X-Requested-With': 'casetrack', ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(body && !form ? { 'Content-Type': 'application/json' } : {}) },
      body: form ? body : body ? JSON.stringify(body) : undefined,
    });
    const text = await res.text();
    let data: any = text;
    try { data = JSON.parse(text); } catch { /* file download */ }
    return { status: res.status, data };
  }

  const password = 'Integration-Pass-1';
  const passwordHash = await hashPassword(password);
  const make = (name: string, role: string) => User.create({ name, email: `${name}@t.example`, role, passwordHash, active: true, hourlyRateCents: 12000 });
  await make('admin', 'administrator');
  const lawyer = await make('lawyer', 'lawyer');
  await make('other', 'lawyer');
  const login = async (name: string) => (await call('POST', '/auth/login', undefined, { email: `${name}@t.example`, password })).data.token as string;
  const [adminT, lawyerT, otherT] = [await login('admin'), await login('lawyer'), await login('other')];

  await t.test('registration creates an inactive assistant', async () => {
    const r = await call('POST', '/auth/register', undefined, { name: 'New Person', email: 'new@t.example', password, role: 'administrator' });
    assert.equal(r.status, 201);
    assert.equal((await call('POST', '/auth/login', undefined, { email: 'new@t.example', password })).status, 403);
    assert.equal((await User.findOne({ email: 'new@t.example' }))!.role, 'assistant');
  });

  await t.test('authentication and roles are enforced', async () => {
    assert.equal((await call('GET', '/cases')).status, 401);
    assert.equal((await call('GET', '/users', lawyerT)).status, 403);
  });

  const client = (await call('POST', '/clients', lawyerT, { name: 'Test Client', type: 'individual' })).data;
  const matter = (await call('POST', '/cases', lawyerT, { title: 'Test matter', client: client._id, category: 'civil', priority: 'high', leadLawyer: String(lawyer._id) })).data;

  await t.test('cases are scoped to members', async () => {
    assert.match(matter.caseNumber, /^CT-\d{4}-0001$/);
    assert.equal((await call('GET', `/cases/${matter._id}`, otherT)).status, 404);
    assert.equal((await call('GET', '/cases?search=Test', otherT)).data.total, 0);
    assert.equal((await call('GET', '/cases?search=Test', adminT)).data.total, 1);
  });

  await t.test('status history, time totals and documents', async () => {
    assert.equal((await call('PATCH', `/cases/${matter._id}`, lawyerT, { status: 'archived' })).status, 400);
    assert.equal((await call('PATCH', `/cases/${matter._id}`, lawyerT, { status: 'open', statusReason: 'Engaged' })).status, 200);
    assert.equal((await call('GET', `/cases/${matter._id}`, lawyerT)).data.case.history.length, 2);
    await call('POST', '/time-entries', lawyerT, { case: matter._id, date: new Date().toISOString().slice(0, 10), minutes: 30, description: 'Research' });
    assert.equal((await call('GET', '/time-entries', lawyerT)).data.summary.amountCents, 6000);
    const form = new FormData();
    form.set('case', matter._id); form.set('folder', 'evidence');
    form.set('file', new Blob(['hello'], { type: 'text/plain' }), 'note.txt');
    const up = await call('POST', '/documents', lawyerT, form);
    assert.equal(up.status, 201);
    assert.equal(up.data.storedName, undefined);
    assert.equal((await call('GET', `/documents/${up.data._id}/download`, otherT)).status, 404);
    assert.equal((await call('GET', `/documents/${up.data._id}/download`, lawyerT)).data, 'hello');
  });

  await t.test('logout revokes the token', async () => {
    assert.equal((await call('POST', '/auth/logout', otherT)).status, 204);
    assert.equal((await call('GET', '/cases', otherT)).status, 401);
  });
});
