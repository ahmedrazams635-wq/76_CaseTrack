import { label } from './format';
const opts = (values: string[]) => values.map((value) => ({ value, label: label(value) }));
export const STATUSES = opts(['intake', 'open', 'on_hold', 'closed', 'archived']);
export const PRIORITIES = opts(['low', 'medium', 'high', 'urgent']);
export const CATEGORIES = opts(['civil', 'corporate', 'criminal', 'employment', 'family', 'immigration', 'intellectual_property', 'property']);
export const CLIENT_TYPES = opts(['individual', 'organization']);
export const EVENT_TYPES = opts(['hearing', 'appointment', 'deadline']);
export const FOLDERS = opts(['pleadings', 'evidence', 'correspondence', 'contracts', 'court_orders', 'other']);
export const ROLES = opts(['administrator', 'lawyer', 'assistant']);
/** Mirrors the API's transition table so only legal moves are offered. */
export const NEXT_STATUS: Record<string, string[]> = { intake: ['open', 'closed'], open: ['on_hold', 'closed'], on_hold: ['open', 'closed'], closed: ['open', 'archived'], archived: ['closed'] };
