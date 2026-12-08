export type Role = 'administrator' | 'lawyer' | 'assistant';
export type User = { id: string; name: string; email: string; role: Role; active: boolean; hourlyRateCents: number };
export type Staff = { id: string; name: string; role: Role };
export type Page<T> = { items: T[]; total: number; page: number; pages: number };
export type Ref = { _id: string; name: string; role?: string };
export type CaseRef = { _id: string; caseNumber: string; title: string };
export type Client = { _id: string; name: string; type: string; email: string; phone: string; address: string; notes: string };
export type Contact = { _id: string; name: string; relationship: string; email: string; phone: string };
export type Case = {
  _id: string; caseNumber: string; title: string; status: string; priority: string; category: string;
  client: Client; leadLawyer: Ref; team: Ref[]; court: string; description: string; openedAt: string;
  history: { field: string; from: string; to: string; reason: string; changedBy?: Ref; changedAt: string }[];
};
export type CaseEvent = { _id: string; type: string; title: string; startsAt: string; endsAt: string | null; location: string; completed: boolean; case: CaseRef; assignee: Ref | null };
export type Doc = { _id: string; originalName: string; folder: string; size: number; description: string; createdAt: string; case: CaseRef; uploadedBy: Ref };
export type Note = { _id: string; body: string; createdAt: string; author: Ref };
export type Activity = { _id: string; summary: string; createdAt: string; actor: Ref };
export type TimeEntry = { _id: string; date: string; minutes: number; billable: boolean; amountCents: number; description: string; case: CaseRef; user: Ref };
export type TimeSummary = { totalMinutes: number; billableMinutes: number; amountCents: number };

export class ApiError extends Error {
  constructor(message: string, public status: number, public details: Record<string, string> = {}) { super(message); }
}

export async function api<T = unknown>(path: string, options: { method?: string; body?: unknown } = {}): Promise<T> {
  const { method = 'GET', body } = options;
  const isForm = typeof FormData !== 'undefined' && body instanceof FormData;
  let res: Response;
  try {
    res = await fetch(`/api${path}`, {
      method, credentials: 'same-origin',
      headers: { 'X-Requested-With': 'casetrack', ...(body && !isForm ? { 'Content-Type': 'application/json' } : {}) },
      body: isForm ? (body as FormData) : body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError('Cannot reach the server. Check your connection and try again.', 0);
  }
  if (res.status === 204) return undefined as T;
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(data?.error ?? `Request failed (${res.status})`, res.status, data?.details);
  return data as T;
}
