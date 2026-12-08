import { CASE_CATEGORIES, CASE_STATUSES, CLIENT_TYPES, EVENT_TYPES, PRIORITIES, ROLES } from './constants';
import { badRequest } from './errors';
import { PASSWORD_MESSAGE, PASSWORD_PATTERN } from './security';
import type { Schema } from './validation';

const password = { type: 'string', required: true, min: 10, max: 128, pattern: PASSWORD_PATTERN, message: PASSWORD_MESSAGE } as const;

export const registerSchema: Schema = {
  name: { type: 'string', required: true, min: 2, max: 100 },
  email: { type: 'email', required: true },
  password,
};
export const loginSchema: Schema = {
  email: { type: 'email', required: true },
  password: { type: 'string', required: true, max: 128 },
};
export const userCreateSchema: Schema = {
  ...registerSchema,
  role: { type: 'enum', values: ROLES, required: true },
  hourlyRateCents: { type: 'int', min: 0, max: 10_000_000 },
};
export const userUpdateSchema: Schema = {
  name: { type: 'string', min: 2, max: 100 },
  role: { type: 'enum', values: ROLES },
  active: { type: 'boolean' },
  hourlyRateCents: { type: 'int', min: 0, max: 10_000_000 },
};
export const clientSchema: Schema = {
  name: { type: 'string', required: true, min: 2, max: 150 },
  type: { type: 'enum', values: CLIENT_TYPES, required: true },
  email: { type: 'string', max: 200, pattern: /^$|^[^\s@]+@[^\s@]+\.[^\s@]+$/, message: 'must be a valid email address' },
  phone: { type: 'string', max: 40 },
  address: { type: 'string', max: 300 },
  notes: { type: 'string', max: 2000 },
};
export const contactSchema: Schema = {
  name: { type: 'string', required: true, min: 2, max: 100 },
  relationship: { type: 'string', max: 100 },
  email: clientSchema.email,
  phone: { type: 'string', max: 40 },
};
export const caseSchema: Schema = {
  title: { type: 'string', required: true, min: 3, max: 200 },
  client: { type: 'id', required: true },
  category: { type: 'enum', values: CASE_CATEGORIES, required: true },
  priority: { type: 'enum', values: PRIORITIES, required: true },
  leadLawyer: { type: 'id', required: true },
  team: { type: 'idList' },
  court: { type: 'string', max: 200 },
  description: { type: 'string', max: 5000 },
};
export const caseUpdateSchema: Schema = {
  ...Object.fromEntries(Object.entries(caseSchema).filter(([k]) => k !== 'client')),
  status: { type: 'enum', values: CASE_STATUSES },
  statusReason: { type: 'string', max: 500 },
};
export const eventSchema: Schema = {
  case: { type: 'id', required: true },
  type: { type: 'enum', values: EVENT_TYPES, required: true },
  title: { type: 'string', required: true, min: 3, max: 200 },
  startsAt: { type: 'date', required: true },
  endsAt: { type: 'date', nullable: true },
  location: { type: 'string', max: 200 },
  assignee: { type: 'id', nullable: true },
  completed: { type: 'boolean' },
};
export const noteSchema: Schema = { body: { type: 'string', required: true, min: 1, max: 5000 } };
export const timeSchema: Schema = {
  case: { type: 'id', required: true },
  date: { type: 'date', required: true },
  minutes: { type: 'int', required: true, min: 1, max: 1440 },
  description: { type: 'string', required: true, min: 3, max: 500 },
  billable: { type: 'boolean' },
};

export function assertEventTimes(startsAt: Date, endsAt?: Date | null) {
  if (endsAt && endsAt.getTime() <= startsAt.getTime()) throw badRequest('Validation failed', { endsAt: 'must be after the start time' });
}

export function assertNotFutureDate(date: Date, now = new Date()) {
  // One day of slack covers users ahead of UTC.
  if (date.getTime() > now.getTime() + 86_400_000) throw badRequest('Validation failed', { date: 'cannot be in the future' });
}
