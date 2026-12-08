export const label = (v: string) => v.replace(/[._]/g, ' ').replace(/^\w/, (c) => c.toUpperCase());
export const dateTime = (v: string) => new Date(v).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
/** Date-only values are stored at UTC midnight, so format them in UTC. */
export const dateOnly = (v: string) => new Date(v).toLocaleDateString(undefined, { dateStyle: 'medium', timeZone: 'UTC' });
export const money = (cents: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(cents / 100);
export const hours = (minutes: number) => `${(minutes / 60).toFixed(1)} h`;
export const fileSize = (n: number) => (n < 1024 ? `${n} B` : n < 1048576 ? `${(n / 1024).toFixed(1)} KB` : `${(n / 1048576).toFixed(1)} MB`);

/** ISO timestamp to the local value expected by <input type="datetime-local">. */
export function toLocalInput(iso: string | null | undefined) {
  if (!iso) return '';
  const d = new Date(iso);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

export function queryString(params: Record<string, string | number | undefined>) {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== '') q.set(k, String(v));
  const s = q.toString();
  return s ? `?${s}` : '';
}
