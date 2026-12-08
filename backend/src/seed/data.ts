/** Entirely fictional demo data. Email addresses use the reserved .example domain. */
export const users = [
  { key: 'admin', name: 'Amara Siddiqui', email: 'admin@casetrack.example', role: 'administrator', hourlyRateCents: 0 },
  { key: 'daniel', name: 'Daniel Okafor', email: 'daniel@casetrack.example', role: 'lawyer', hourlyRateCents: 22000 },
  { key: 'mei', name: 'Mei Tanaka', email: 'mei@casetrack.example', role: 'lawyer', hourlyRateCents: 25000 },
  { key: 'lucas', name: 'Lucas Ferreira', email: 'lucas@casetrack.example', role: 'assistant', hourlyRateCents: 8000 },
  { key: 'priya', name: 'Priya Nair', email: 'priya@casetrack.example', role: 'assistant', hourlyRateCents: 7500 },
] as const;

export const clients = [
  { key: 'harbor', name: 'Harbor Lantern Logistics (demo)', type: 'organization', email: 'legal@harborlantern.example', phone: '+1 555 0101', address: '14 Example Quay, Sampleton' },
  { key: 'juniper', name: 'Juniper Vale Bakery (demo)', type: 'organization', email: 'owner@junipervale.example', phone: '+1 555 0102', address: '2 Placeholder Street, Sampleton' },
  { key: 'rowan', name: 'Rowan Ashby (fictional)', type: 'individual', email: 'rowan@ashby.example', phone: '+1 555 0103', address: '88 Mockingbird Row, Testville' },
  { key: 'noor', name: 'Noor Castellan (fictional)', type: 'individual', email: 'noor@castellan.example', phone: '+1 555 0104', address: '5 Demo Gardens, Testville' },
  { key: 'bluefin', name: 'Bluefin Orchard Software (demo)', type: 'organization', email: 'counsel@bluefinorchard.example', phone: '+1 555 0105', address: '300 Fixture Avenue, Sampleton' },
] as const;

export const contacts = [
  { client: 'harbor', name: 'Elena Marsh', relationship: 'Operations Director', email: 'elena@harborlantern.example', phone: '+1 555 0111' },
  { client: 'juniper', name: 'Tobias Wren', relationship: 'Co-owner', email: 'tobias@junipervale.example', phone: '+1 555 0112' },
  { client: 'bluefin', name: 'Sana Idris', relationship: 'Head of Product', email: 'sana@bluefinorchard.example', phone: '+1 555 0113' },
  { client: 'rowan', name: 'Kit Ashby', relationship: 'Emergency contact', email: 'kit@ashby.example', phone: '+1 555 0114' },
] as const;

export const cases = [
  { key: 'c1', title: 'Cargo damage contract dispute', client: 'harbor', category: 'civil', status: 'open', priority: 'high', lead: 'daniel', team: ['lucas'], court: 'Sampleton District Court' },
  { key: 'c2', title: 'Commercial lease renewal', client: 'juniper', category: 'property', status: 'open', priority: 'medium', lead: 'mei', team: ['priya'], court: '' },
  { key: 'c3', title: 'Wrongful termination claim', client: 'rowan', category: 'employment', status: 'on_hold', priority: 'medium', lead: 'daniel', team: ['priya'], court: 'Testville Employment Tribunal' },
  { key: 'c4', title: 'Trademark registration opposition', client: 'bluefin', category: 'intellectual_property', status: 'open', priority: 'urgent', lead: 'mei', team: ['lucas', 'daniel'], court: 'Demo Trademark Office' },
  { key: 'c5', title: 'Residency permit application', client: 'noor', category: 'immigration', status: 'intake', priority: 'low', lead: 'mei', team: [], court: '' },
  { key: 'c6', title: 'Supplier agreement review', client: 'harbor', category: 'corporate', status: 'closed', priority: 'low', lead: 'daniel', team: ['lucas'], court: '' },
] as const;

/** dayOffset is relative to the day the seed runs so the dashboard always has upcoming items. */
export const events = [
  { case: 'c1', type: 'hearing', title: 'Preliminary hearing', dayOffset: 4, hour: 10, location: 'Courtroom 3', assignee: 'daniel' },
  { case: 'c1', type: 'deadline', title: 'File witness list', dayOffset: 2, hour: 17, location: '', assignee: 'lucas' },
  { case: 'c2', type: 'appointment', title: 'Lease terms meeting', dayOffset: 1, hour: 14, location: 'Meeting Room A', assignee: 'mei' },
  { case: 'c3', type: 'deadline', title: 'Submit disclosure bundle', dayOffset: -2, hour: 17, location: '', assignee: 'priya' },
  { case: 'c4', type: 'deadline', title: 'Opposition response due', dayOffset: 6, hour: 16, location: '', assignee: 'mei' },
  { case: 'c4', type: 'hearing', title: 'Oral hearing', dayOffset: 21, hour: 9, location: 'Hearing Room 1', assignee: 'mei' },
  { case: 'c5', type: 'appointment', title: 'Initial consultation', dayOffset: 8, hour: 11, location: 'Video call', assignee: 'mei' },
] as const;

export const notes = [
  { case: 'c1', author: 'daniel', body: 'Client supplied delivery receipts. Request the carrier inspection report.' },
  { case: 'c2', author: 'priya', body: 'Draft redline of renewal clause prepared for review.' },
  { case: 'c4', author: 'mei', body: 'Collect dated evidence of first commercial use of the mark.' },
] as const;

export const timeEntries = [
  { case: 'c1', user: 'daniel', daysAgo: 1, minutes: 90, billable: true, description: 'Reviewed carrier contract' },
  { case: 'c1', user: 'lucas', daysAgo: 2, minutes: 45, billable: true, description: 'Indexed delivery receipts' },
  { case: 'c2', user: 'mei', daysAgo: 0, minutes: 60, billable: true, description: 'Negotiation preparation' },
  { case: 'c3', user: 'priya', daysAgo: 3, minutes: 30, billable: false, description: 'Internal file tidy-up' },
  { case: 'c4', user: 'mei', daysAgo: 1, minutes: 150, billable: true, description: 'Drafted opposition response' },
] as const;

export const documents = [
  { case: 'c1', user: 'lucas', folder: 'evidence', name: 'delivery-receipt-summary.txt', body: 'FICTIONAL DEMO DOCUMENT\nSummary of delivery receipts.\n' },
  { case: 'c2', user: 'priya', folder: 'contracts', name: 'lease-renewal-draft.txt', body: 'FICTIONAL DEMO DOCUMENT\nDraft renewal terms.\n' },
] as const;
