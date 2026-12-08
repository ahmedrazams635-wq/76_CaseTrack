import type { Case, Staff } from '../lib/api';
import { CATEGORIES, PRIORITIES } from '../lib/options';
import type { Field } from './ui';

export function caseFields(staff: Staff[], clients: { value: string; label: string }[], c?: Case): Field[] {
  const lawyers = staff.filter((s) => s.role === 'lawyer').map((s) => ({ value: s.id, label: s.name }));
  const team = staff.filter((s) => s.role !== 'administrator').map((s) => ({ value: s.id, label: s.name }));
  return [
    { name: 'title', label: 'Title', required: true, initial: c?.title },
    ...(c ? [] : [{ name: 'client', label: 'Client', type: 'select' as const, options: clients, required: true }]),
    { name: 'category', label: 'Category', type: 'select', options: CATEGORIES, required: true, initial: c?.category },
    { name: 'priority', label: 'Priority', type: 'select', options: PRIORITIES, required: true, initial: c?.priority ?? 'medium' },
    { name: 'leadLawyer', label: 'Lead lawyer', type: 'select', options: lawyers, required: true, initial: c?.leadLawyer?._id },
    { name: 'team', label: 'Team', type: 'multi', options: team, initial: c?.team.map((t) => t._id) },
    { name: 'court', label: 'Court / forum', initial: c?.court },
    { name: 'description', label: 'Description', type: 'textarea', initial: c?.description },
  ];
}
