import { Schema, model, Types, InferSchemaType } from 'mongoose';
import { CASE_CATEGORIES, CASE_STATUSES, CLIENT_TYPES, DOCUMENT_FOLDERS, EVENT_TYPES, PRIORITIES, ROLES } from '../domain/constants';

const ref = (name: string, required = true) => ({ type: Schema.Types.ObjectId, ref: name, required });
const text = { type: String, default: '' };

const userSchema = new Schema({
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true, lowercase: true },
  passwordHash: { type: String, required: true, select: false },
  role: { type: String, enum: ROLES, default: 'assistant' },
  active: { type: Boolean, default: false },
  hourlyRateCents: { type: Number, default: 0, min: 0 },
  tokenVersion: { type: Number, default: 0 },
}, { timestamps: true });

const clientSchema = new Schema({
  name: { type: String, required: true, index: true },
  type: { type: String, enum: CLIENT_TYPES, required: true },
  email: text, phone: text, address: text, notes: text,
  createdBy: ref('User'),
}, { timestamps: true });

const contactSchema = new Schema({
  client: { ...ref('Client'), index: true },
  name: { type: String, required: true },
  relationship: text, email: text, phone: text,
}, { timestamps: true });

const historySchema = new Schema({
  field: String, from: String, to: String, reason: String,
  changedBy: ref('User'),
  changedAt: { type: Date, default: Date.now },
}, { _id: false });

const caseSchema = new Schema({
  caseNumber: { type: String, required: true, unique: true },
  title: { type: String, required: true },
  client: { ...ref('Client'), index: true },
  category: { type: String, enum: CASE_CATEGORIES, required: true },
  status: { type: String, enum: CASE_STATUSES, default: 'intake', index: true },
  priority: { type: String, enum: PRIORITIES, default: 'medium' },
  leadLawyer: { ...ref('User'), index: true },
  team: [{ type: Schema.Types.ObjectId, ref: 'User', index: true }],
  court: text, description: text,
  openedAt: { type: Date, default: Date.now },
  closedAt: { type: Date, default: null },
  history: [historySchema],
}, { timestamps: true, optimisticConcurrency: true });

const eventSchema = new Schema({
  case: { ...ref('Case'), index: true },
  type: { type: String, enum: EVENT_TYPES, required: true },
  title: { type: String, required: true },
  startsAt: { type: Date, required: true, index: true },
  endsAt: { type: Date, default: null },
  location: text,
  assignee: { ...ref('User', false), default: null },
  completed: { type: Boolean, default: false },
  createdBy: ref('User'),
}, { timestamps: true });

const documentSchema = new Schema({
  case: { ...ref('Case'), index: true },
  folder: { type: String, enum: DOCUMENT_FOLDERS, default: 'other' },
  originalName: { type: String, required: true },
  storedName: { type: String, required: true, select: false },
  mimeType: { type: String, required: true },
  size: { type: Number, required: true },
  description: text,
  uploadedBy: ref('User'),
}, { timestamps: true });

const noteSchema = new Schema({
  case: { ...ref('Case'), index: true },
  body: { type: String, required: true },
  author: ref('User'),
}, { timestamps: true });

const activitySchema = new Schema({
  case: { ...ref('Case'), index: true },
  actor: ref('User'),
  action: { type: String, required: true },
  summary: { type: String, required: true },
}, { timestamps: { createdAt: true, updatedAt: false } });

const timeSchema = new Schema({
  case: { ...ref('Case'), index: true },
  user: { ...ref('User'), index: true },
  date: { type: Date, required: true, index: true },
  minutes: { type: Number, required: true, min: 1, max: 1440 },
  description: { type: String, required: true },
  billable: { type: Boolean, default: true },
  rateCents: { type: Number, default: 0, min: 0 },
}, { timestamps: true });

const counterSchema = new Schema({ _id: String, seq: { type: Number, default: 0 } });

export const User = model('User', userSchema);
export const Client = model('Client', clientSchema);
export const Contact = model('Contact', contactSchema);
export const Case = model('Case', caseSchema);
export const CaseEvent = model('CaseEvent', eventSchema);
export const CaseDocument = model('CaseDocument', documentSchema);
export const Note = model('Note', noteSchema);
export const Activity = model('Activity', activitySchema);
export const TimeEntry = model('TimeEntry', timeSchema);
export const Counter = model('Counter', counterSchema);
export type UserDoc = InferSchemaType<typeof userSchema> & { _id: Types.ObjectId };
