import { randomUUID } from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import mongoose from 'mongoose';
import { loadEnv } from '../config/env';
import { hashPassword, PASSWORD_PATTERN } from '../domain/security';
import { Activity, Case, CaseDocument, CaseEvent, Client, Contact, Counter, Note, TimeEntry, User } from '../models';
import { nextCaseNumber } from '../services/cases';
import * as data from './data';

const DAY = 86_400_000;

async function main() {
  const env = loadEnv();
  const password = process.env.SEED_PASSWORD ?? '';
  if (!PASSWORD_PATTERN.test(password)) throw new Error('Set SEED_PASSWORD (10+ characters with upper case, lower case and a number)');
  await mongoose.connect(env.mongoUri);
  if ((await User.estimatedDocumentCount()) > 0 && !process.argv.includes('--reset')) {
    console.log('Database already has users. Run with --reset to wipe and reseed.');
    return;
  }
  const models: any[] = [User, Client, Contact, Case, CaseEvent, CaseDocument, Note, Activity, TimeEntry, Counter];
  await Promise.all(models.map((m) => m.deleteMany({})));
  await Promise.all(models.map((m) => m.syncIndexes()));

  const passwordHash = await hashPassword(password);
  const u: Record<string, any> = {};
  for (const { key, ...user } of data.users) u[key] = await User.create({ ...user, passwordHash, active: true });

  const cl: Record<string, any> = {};
  for (const { key, ...client } of data.clients) cl[key] = await Client.create({ ...client, createdBy: u.admin._id });
  for (const c of data.contacts) await Contact.create({ ...c, client: cl[c.client]._id });

  const cs: Record<string, any> = {};
  for (const { key, client, lead, team, ...c } of data.cases) {
    cs[key] = await Case.create({
      ...c, caseNumber: await nextCaseNumber(), client: cl[client]._id, leadLawyer: u[lead]._id,
      team: (team as readonly string[]).map((t) => u[t]._id), description: `Fictional demonstration matter: ${c.title}.`,
      closedAt: c.status === 'closed' ? new Date() : null,
      history: [{ field: 'status', from: '', to: c.status, reason: 'Seeded demo case', changedBy: u.admin._id }],
    });
    await Activity.create({ case: cs[key]._id, actor: u.admin._id, action: 'case.created', summary: `Created case ${cs[key].caseNumber}` });
  }

  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  for (const { dayOffset, hour, assignee, ...e } of data.events) {
    await CaseEvent.create({ ...e, case: cs[e.case]._id, startsAt: new Date(today.getTime() + dayOffset * DAY + hour * 3_600_000), assignee: u[assignee]._id, createdBy: u[assignee]._id });
  }
  for (const n of data.notes) await Note.create({ case: cs[n.case]._id, author: u[n.author]._id, body: n.body });
  for (const { daysAgo, user, ...t } of data.timeEntries) {
    await TimeEntry.create({ ...t, case: cs[t.case]._id, user: u[user]._id, date: new Date(today.getTime() - daysAgo * DAY), rateCents: u[user].hourlyRateCents });
  }
  await fs.mkdir(env.uploadDir, { recursive: true });
  for (const d of data.documents) {
    const storedName = `${randomUUID()}.txt`;
    await fs.writeFile(path.join(env.uploadDir, storedName), d.body);
    await CaseDocument.create({ case: cs[d.case]._id, folder: d.folder, originalName: d.name, storedName, mimeType: 'text/plain', size: Buffer.byteLength(d.body), uploadedBy: u[d.user]._id });
  }
  console.log(`Seeded ${data.users.length} users, ${data.clients.length} clients, ${data.cases.length} cases.`);
  console.log(`Sign in with ${data.users[0].email} and your SEED_PASSWORD.`);
}

main().catch((err) => { console.error(err.message); process.exitCode = 1; }).finally(() => mongoose.disconnect());
