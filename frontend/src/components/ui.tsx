'use client';
import { FormEvent, ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import { api, ApiError } from '../lib/api';
import { label } from '../lib/format';

/** Loads a GET endpoint; stale responses are ignored. Pass null to skip. */
export function useApi<T>(path: string | null) {
  const [state, setState] = useState<{ data?: T; error?: string; loading: boolean }>({ loading: !!path });
  const latest = useRef(0);
  const reload = useCallback(async () => {
    const id = ++latest.current;
    if (!path) return;
    setState((s) => ({ ...s, loading: true, error: undefined }));
    try {
      const data = await api<T>(path);
      if (id === latest.current) setState({ data, loading: false });
    } catch (e) {
      if (id === latest.current) setState({ error: (e as Error).message, loading: false });
    }
  }, [path]);
  useEffect(() => { reload(); }, [reload]);
  return { ...state, reload };
}

export const Badge = ({ value }: { value: string }) => <span className={`badge badge-${value}`}>{label(value)}</span>;
export const ErrorBox = ({ message }: { message?: string }) => (message ? <div className="error" role="alert">{message}</div> : null);
export const Empty = ({ children }: { children: ReactNode }) => <p className="empty">{children}</p>;

export function Loadable({ loading, error, hasData, children }: { loading: boolean; error?: string; hasData: boolean; children: ReactNode }) {
  return (<>
    <ErrorBox message={error} />
    {loading && !hasData ? <p className="empty">Loading…</p> : null}
    {hasData ? children : null}
  </>);
}

export function PageHeader({ title, children }: { title: string; children?: ReactNode }) {
  return <header className="page-header"><h1>{title}</h1><div className="actions">{children}</div></header>;
}

export function Table({ head, rows, empty }: { head: string[]; rows: { key: string; cells: ReactNode[] }[]; empty: string }) {
  if (!rows.length) return <Empty>{empty}</Empty>;
  return (
    <div className="table-wrap"><table>
      <thead><tr>{head.map((h, i) => <th key={i}>{h}</th>)}</tr></thead>
      <tbody>{rows.map((r) => <tr key={r.key}>{r.cells.map((c, i) => <td key={i} data-label={head[i]}>{c}</td>)}</tr>)}</tbody>
    </table></div>
  );
}

export function Pagination({ page, pages, total, onPage }: { page: number; pages: number; total: number; onPage: (p: number) => void }) {
  return (
    <nav className="pagination" aria-label="Pagination">
      <span>{total} result{total === 1 ? '' : 's'} · page {page} of {pages}</span>
      <button className="btn" disabled={page <= 1} onClick={() => onPage(page - 1)}>Previous</button>
      <button className="btn" disabled={page >= pages} onClick={() => onPage(page + 1)}>Next</button>
    </nav>
  );
}

/** Search and filter state; changing any filter returns to page 1. */
export function useFilters(initial: Record<string, string> = {}) {
  const [filters, setFilters] = useState(initial);
  const [page, setPage] = useState(1);
  const set = (name: string, value: string) => { setFilters((f) => ({ ...f, [name]: value })); setPage(1); };
  return { filters, set, page, setPage };
}

export function SearchBox({ onSearch, placeholder }: { onSearch: (v: string) => void; placeholder: string }) {
  const [value, setValue] = useState('');
  return (
    <form className="search" onSubmit={(e) => { e.preventDefault(); onSearch(value); }}>
      <input aria-label={placeholder} placeholder={placeholder} value={value} onChange={(e) => setValue(e.target.value)} />
      <button className="btn">Search</button>
    </form>
  );
}

export function Select({ name, value, options, onChange, blank = 'all' }: { blank?: string; name: string; value: string; options: { value: string; label: string }[]; onChange: (v: string) => void }) {
  return (
    <select aria-label={name} value={value} onChange={(e) => onChange(e.target.value)}>
      <option value="">{name}: {blank}</option>
      {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
    </select>
  );
}

export type Field = {
  name: string; label: string;
  type?: 'text' | 'email' | 'password' | 'number' | 'date' | 'datetime-local' | 'textarea' | 'select' | 'checkbox' | 'multi' | 'file';
  options?: { value: string; label: string }[]; required?: boolean; initial?: unknown; step?: string; accept?: string;
};
export type Values = Record<string, any>;

const initialValues = (fields: Field[]) => Object.fromEntries(fields.map((f) => [f.name, f.initial ?? (f.type === 'multi' ? [] : f.type === 'checkbox' ? false : '')]));

export function Form({ fields, onSubmit, submitLabel, onCancel }: { fields: Field[]; onSubmit: (v: Values) => Promise<void>; submitLabel: string; onCancel?: () => void }) {
  const [values, setValues] = useState<Values>(() => initialValues(fields));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const set = (name: string, v: unknown) => setValues((s) => ({ ...s, [name]: v }));

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true); setError(undefined); setErrors({});
    try { await onSubmit(values); }
    catch (err) { setError((err as Error).message); if (err instanceof ApiError) setErrors(err.details); }
    finally { setBusy(false); }
  }

  return (
    <form onSubmit={submit} className="form">
      <ErrorBox message={error} />
      {fields.map((f) => {
        const common = { id: f.name, name: f.name, required: f.required };
        let control: ReactNode;
        if (f.type === 'textarea') control = <textarea {...common} rows={4} value={values[f.name]} onChange={(e) => set(f.name, e.target.value)} />;
        else if (f.type === 'select') control = (
          <select {...common} value={values[f.name]} onChange={(e) => set(f.name, e.target.value)}>
            <option value="">Select…</option>
            {f.options?.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>);
        else if (f.type === 'checkbox') control = <input id={f.name} type="checkbox" checked={values[f.name]} onChange={(e) => set(f.name, e.target.checked)} />;
        else if (f.type === 'multi') control = (
          <div className="multi">{f.options?.map((o) => (
            <label key={o.value}><input type="checkbox" checked={values[f.name].includes(o.value)}
              onChange={(e) => set(f.name, e.target.checked ? [...values[f.name], o.value] : values[f.name].filter((x: string) => x !== o.value))} /> {o.label}</label>))}
          </div>);
        else if (f.type === 'file') control = <input {...common} type="file" accept={f.accept} onChange={(e) => set(f.name, e.target.files?.[0] ?? '')} />;
        else control = <input {...common} type={f.type ?? 'text'} step={f.step} value={values[f.name]} onChange={(e) => set(f.name, e.target.value)} />;
        return (
          <div key={f.name} className={`field field-${f.type ?? 'text'}`}>
            <label htmlFor={f.name}>{f.label}{f.required ? ' *' : ''}</label>
            {control}
            {errors[f.name] ? <small className="field-error">{f.label} {errors[f.name]}</small> : null}
          </div>);
      })}
      <div className="actions">
        <button className="btn primary" disabled={busy}>{busy ? 'Saving…' : submitLabel}</button>
        {onCancel ? <button type="button" className="btn" onClick={onCancel}>Cancel</button> : null}
      </div>
    </form>
  );
}

export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div className="backdrop">
      <div className="modal" role="dialog" aria-modal="true" aria-label={title}>
        <h2>{title}</h2>{children}
      </div>
    </div>
  );
}

export function FormButton({ text, title, fields, onSubmit, primary }: { text: string; title?: string; fields: Field[]; onSubmit: (v: Values) => Promise<void>; primary?: boolean }) {
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  return (<>
    <button className={`btn ${primary ? 'primary' : ''}`} onClick={() => setOpen(true)}>{text}</button>
    {open ? <Modal title={title ?? text} onClose={close}><Form fields={fields} submitLabel="Save" onCancel={close} onSubmit={async (v) => { await onSubmit(v); close(); }} /></Modal> : null}
  </>);
}

export function ConfirmButton({ text = 'Delete', message, action }: { text?: string; message: string; action: () => Promise<unknown> }) {
  const [busy, setBusy] = useState(false);
  return (
    <button className="btn danger" disabled={busy} onClick={async () => {
      if (!window.confirm(message)) return;
      setBusy(true);
      try { await action(); } catch (e) { window.alert((e as Error).message); } finally { setBusy(false); }
    }}>{text}</button>
  );
}
