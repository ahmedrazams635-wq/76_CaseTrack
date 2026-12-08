'use client';
import Link from 'next/link';
import { api, CaseEvent, CaseRef, Doc, Page, Staff, TimeEntry, TimeSummary } from '../lib/api';
import { dateOnly, dateTime, fileSize, hours, money, queryString, toLocalInput } from '../lib/format';
import { EVENT_TYPES, FOLDERS } from '../lib/options';
import { useUser } from './session';
import { Badge, ConfirmButton, Field, FormButton, Loadable, Pagination, SearchBox, Select, Table, useApi, useFilters, Values } from './ui';

/** Case picker options for forms shown outside a single case. */
export function useCaseOptions(enabled: boolean) {
  const { data } = useApi<Page<CaseRef>>(enabled ? '/cases?limit=100&sort=updated' : null);
  return (data?.items ?? []).map((c) => ({ value: c._id, label: `${c.caseNumber} · ${c.title}` }));
}

const caseField = (caseId: string | undefined, options: { value: string; label: string }[]): Field[] =>
  caseId ? [] : [{ name: 'case', label: 'Case', type: 'select', options, required: true }];

export function eventFields(caseId: string | undefined, cases: { value: string; label: string }[], staff: Staff[], e?: CaseEvent): Field[] {
  return [
    ...(e ? [] : caseField(caseId, cases)),
    { name: 'type', label: 'Type', type: 'select', options: EVENT_TYPES, required: true, initial: e?.type },
    { name: 'title', label: 'Title', required: true, initial: e?.title },
    { name: 'startsAt', label: 'Starts / due', type: 'datetime-local', required: true, initial: toLocalInput(e?.startsAt) },
    { name: 'endsAt', label: 'Ends', type: 'datetime-local', initial: toLocalInput(e?.endsAt) },
    { name: 'location', label: 'Location', initial: e?.location },
    { name: 'assignee', label: 'Assignee (case member)', type: 'select', options: staff.map((s) => ({ value: s.id, label: s.name })), initial: e?.assignee?._id },
  ];
}
export const eventBody = (v: Values) => ({ ...v, startsAt: new Date(v.startsAt).toISOString(), endsAt: v.endsAt ? new Date(v.endsAt).toISOString() : null, assignee: v.assignee || null });

export function EventTable({ items, reload, showCase }: { items: CaseEvent[]; reload: () => void; showCase?: boolean }) {
  const staff = useApi<{ items: Staff[] }>('/users/staff').data?.items ?? [];
  return (
    <Table empty="No events found." head={['When', 'Type', 'Title', showCase ? 'Case' : 'Location', 'Assignee', 'Actions']}
      rows={items.map((e) => ({ key: e._id, cells: [
        dateTime(e.startsAt), <Badge key="t" value={e.type} />,
        <span key="n" className={e.completed ? 'done' : ''}>{e.title}</span>,
        showCase ? <Link key="c" href={`/cases/${e.case._id}`}>{e.case.caseNumber}</Link> : e.location || '—',
        e.assignee?.name ?? '—',
        <div key="a" className="actions">
          <button className="btn" onClick={() => api(`/events/${e._id}`, { method: 'PATCH', body: { completed: !e.completed } }).then(reload).catch((x) => window.alert(x.message))}>{e.completed ? 'Reopen' : 'Complete'}</button>
          <FormButton text="Edit" title="Edit event" fields={eventFields(undefined, [], staff, e)} onSubmit={async (v) => { await api(`/events/${e._id}`, { method: 'PATCH', body: eventBody(v) }); reload(); }} />
          <ConfirmButton message={`Delete "${e.title}"?`} action={() => api(`/events/${e._id}`, { method: 'DELETE' }).then(reload)} />
        </div>,
      ] }))} />
  );
}

export function EventsPanel({ caseId }: { caseId: string }) {
  const f = useFilters();
  const events = useApi<Page<CaseEvent>>(`/events${queryString({ case: caseId, page: f.page, ...f.filters })}`);
  const staff = useApi<{ items: Staff[] }>('/users/staff').data?.items ?? [];
  return (<>
    <div className="toolbar">
      <Select name="Type" value={f.filters.type ?? ''} options={EVENT_TYPES} onChange={(v) => f.set('type', v)} />
      <FormButton primary text="Schedule event" fields={eventFields(caseId, [], staff)} onSubmit={async (v) => { await api('/events', { method: 'POST', body: { ...eventBody(v), case: caseId } }); events.reload(); }} />
    </div>
    <Loadable {...events} hasData={!!events.data}>{events.data && <><EventTable items={events.data.items} reload={events.reload} /><Pagination {...events.data} onPage={f.setPage} /></>}</Loadable>
  </>);
}

export function DocumentsPanel({ caseId }: { caseId?: string }) {
  const f = useFilters();
  const docs = useApi<Page<Doc>>(`/documents${queryString({ case: caseId, page: f.page, ...f.filters })}`);
  const cases = useCaseOptions(!caseId);
  const fields: Field[] = [
    ...caseField(caseId, cases),
    { name: 'folder', label: 'Folder', type: 'select', options: FOLDERS, required: true },
    { name: 'file', label: 'File (PDF, DOCX, XLSX, PNG, JPG, TXT; max 10 MB)', type: 'file', required: true, accept: '.pdf,.docx,.xlsx,.png,.jpg,.jpeg,.txt' },
    { name: 'description', label: 'Description' },
  ];
  async function upload(v: Values) {
    const form = new FormData();
    form.set('case', caseId ?? v.case); form.set('folder', v.folder); form.set('description', v.description); form.set('file', v.file);
    await api('/documents', { method: 'POST', body: form });
    docs.reload();
  }
  return (<>
    <div className="toolbar">
      <SearchBox placeholder="Search documents" onSearch={(v) => f.set('search', v)} />
      <Select name="Folder" value={f.filters.folder ?? ''} options={FOLDERS} onChange={(v) => f.set('folder', v)} />
      <FormButton primary text="Upload document" fields={fields} onSubmit={upload} />
    </div>
    <Loadable {...docs} hasData={!!docs.data}>{docs.data && <>
      <Table empty="No documents found." head={['File', 'Folder', caseId ? 'Description' : 'Case', 'Size', 'Uploaded', 'Actions']}
        rows={docs.data.items.map((d) => ({ key: d._id, cells: [
          <a key="f" href={`/api/documents/${d._id}/download`}>{d.originalName}</a>, <Badge key="b" value={d.folder} />,
          caseId ? d.description || '—' : <Link key="c" href={`/cases/${d.case._id}`}>{d.case.caseNumber}</Link>,
          fileSize(d.size), `${dateOnly(d.createdAt)} · ${d.uploadedBy?.name ?? ''}`,
          <ConfirmButton key="x" message={`Delete ${d.originalName}?`} action={() => api(`/documents/${d._id}`, { method: 'DELETE' }).then(docs.reload)} />,
        ] }))} />
      <Pagination {...docs.data} onPage={f.setPage} />
    </>}</Loadable>
  </>);
}

export function TimePanel({ caseId }: { caseId?: string }) {
  const user = useUser();
  const f = useFilters();
  const time = useApi<Page<TimeEntry> & { summary: TimeSummary }>(`/time-entries${queryString({ case: caseId, page: f.page, ...f.filters })}`);
  const cases = useCaseOptions(!caseId);
  const staff = useApi<{ items: Staff[] }>('/users/staff').data?.items ?? [];
  const fields = (e?: TimeEntry): Field[] => [
    ...(e ? [] : caseField(caseId, cases)),
    { name: 'date', label: 'Date', type: 'date', required: true, initial: e?.date.slice(0, 10) ?? new Date().toISOString().slice(0, 10) },
    { name: 'minutes', label: 'Minutes', type: 'number', required: true, initial: e?.minutes },
    { name: 'description', label: 'Description', required: true, initial: e?.description },
    { name: 'billable', label: 'Billable', type: 'checkbox', initial: e?.billable ?? true },
  ];
  const body = (v: Values) => ({ ...v, minutes: Number(v.minutes) });
  return (<>
    <div className="toolbar">
      <SearchBox placeholder="Search time entries" onSearch={(v) => f.set('search', v)} />
      <Select name="Billable" value={f.filters.billable ?? ''} options={[{ value: 'true', label: 'Billable' }, { value: 'false', label: 'Non-billable' }]} onChange={(v) => f.set('billable', v)} />
      {user.role !== 'assistant' && <Select name="Person" value={f.filters.user ?? ''} options={staff.map((s) => ({ value: s.id, label: s.name }))} onChange={(v) => f.set('user', v)} />}
      <label>From <input type="date" value={f.filters.from ?? ''} onChange={(e) => f.set('from', e.target.value)} /></label>
      <label>To <input type="date" value={f.filters.to ?? ''} onChange={(e) => f.set('to', e.target.value)} /></label>
      <FormButton primary text="Log time" fields={fields()} onSubmit={async (v) => { await api('/time-entries', { method: 'POST', body: { ...body(v), case: caseId ?? v.case } }); time.reload(); }} />
    </div>
    <Loadable {...time} hasData={!!time.data}>{time.data && <>
      <div className="stats">
        <div className="stat"><span>Total time</span><strong>{hours(time.data.summary.totalMinutes)}</strong></div>
        <div className="stat"><span>Billable time</span><strong>{hours(time.data.summary.billableMinutes)}</strong></div>
        <div className="stat"><span>Billable value</span><strong>{money(time.data.summary.amountCents)}</strong></div>
      </div>
      <Table empty="No time entries found." head={['Date', caseId ? 'Person' : 'Case · person', 'Description', 'Time', 'Value', 'Actions']}
        rows={time.data.items.map((e) => ({ key: e._id, cells: [
          dateOnly(e.date), caseId ? e.user.name : <span key="c"><Link href={`/cases/${e.case._id}`}>{e.case.caseNumber}</Link> · {e.user.name}</span>,
          e.description, hours(e.minutes), e.billable ? money(e.amountCents) : 'Non-billable',
          <div key="a" className="actions">
            <FormButton text="Edit" title="Edit time entry" fields={fields(e)} onSubmit={async (v) => { await api(`/time-entries/${e._id}`, { method: 'PATCH', body: body(v) }); time.reload(); }} />
            <ConfirmButton message="Delete this time entry?" action={() => api(`/time-entries/${e._id}`, { method: 'DELETE' }).then(time.reload)} />
          </div>,
        ] }))} />
      <Pagination {...time.data} onPage={f.setPage} />
    </>}</Loadable>
  </>);
}
