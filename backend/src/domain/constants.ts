export const ROLES = ['administrator', 'lawyer', 'assistant'] as const;
export type Role = (typeof ROLES)[number];

export const CASE_STATUSES = ['intake', 'open', 'on_hold', 'closed', 'archived'] as const;
export type CaseStatus = (typeof CASE_STATUSES)[number];
export const ACTIVE_STATUSES: CaseStatus[] = ['intake', 'open', 'on_hold'];

export const PRIORITIES = ['low', 'medium', 'high', 'urgent'] as const;
export type Priority = (typeof PRIORITIES)[number];

export const CASE_CATEGORIES = ['civil', 'corporate', 'criminal', 'employment', 'family', 'immigration', 'intellectual_property', 'property'] as const;
export const CLIENT_TYPES = ['individual', 'organization'] as const;
export const EVENT_TYPES = ['hearing', 'appointment', 'deadline'] as const;
export const DOCUMENT_FOLDERS = ['pleadings', 'evidence', 'correspondence', 'contracts', 'court_orders', 'other'] as const;
