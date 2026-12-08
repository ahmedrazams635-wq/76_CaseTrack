import type { Client, Contact } from '../lib/api';
import { CLIENT_TYPES } from '../lib/options';
import type { Field } from './ui';

export const clientFields = (c?: Client): Field[] => [
  { name: 'name', label: 'Name', required: true, initial: c?.name },
  { name: 'type', label: 'Type', type: 'select', options: CLIENT_TYPES, required: true, initial: c?.type },
  { name: 'email', label: 'Email', type: 'email', initial: c?.email },
  { name: 'phone', label: 'Phone', initial: c?.phone },
  { name: 'address', label: 'Address', initial: c?.address },
  { name: 'notes', label: 'Notes', type: 'textarea', initial: c?.notes },
];
export const contactFields = (c?: Contact): Field[] => [
  { name: 'name', label: 'Name', required: true, initial: c?.name },
  { name: 'relationship', label: 'Relationship', initial: c?.relationship },
  { name: 'email', label: 'Email', type: 'email', initial: c?.email },
  { name: 'phone', label: 'Phone', initial: c?.phone },
];
