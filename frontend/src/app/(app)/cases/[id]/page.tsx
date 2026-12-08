'use client';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useState } from 'react';
import { caseFields } from '../../../../components/caseFields';
import { DocumentsPanel, EventsPanel, TimePanel } from '../../../../components/panels';
import { useUser } from '../../../../components/session';
import { Badge, ConfirmButton, Empty, Form, FormButton, Loadable, PageHeader, Pagination, Table, useApi } from '../../../../components/ui';
import { Activity, api, Case, Note, Page, Staff } from '../../../../lib/api';
import { dateTime, label } from '../../../../lib/format';
import { NEXT_STATUS } from '../../../../lib/options';

const TABS = ['overview', 'events', 'documents', 'notes', 'activity', 'time'] as const;

function Notes({ caseId }: { caseId: string }) {
  const [page, setPage] = useState(1);
  const notes = useApi<Page<Note>>(`/cases/${caseId}/notes?page=${page}`);
  const [formKey, setFormKey] = useState(0);
  return (<>
    <section className="card"><Form key={formKey} submitLabel="Add note" fields={[{ name: 'body', label: 'New note', type: 'textarea', required: true }]}
      onSubmit={async (v) => { await api(`/cases/${caseId}/notes`, { method: 'POST', body: v }); setFormKey((k) => k + 1); setPage(1); notes.reload(); }} /></section>
    <Loadable {...notes} hasData={!!notes.data}>{notes.data && <>
      {notes.data.items.length ? notes.data.items.map((n) => (
        <article className="card note" key={n._id}><p>{n.body}</p><footer><small>{n.author?.name} · {dateTime(n.createdAt)}</small>
          <ConfirmButton message="Delete this note?" action={() => api(`/cases/${caseId}/notes/${n._id}`, { method: 'DELETE' }).then(notes.reload)} /></footer></article>
      )) : <Empty>No notes yet.</Empty>}
      <Pagination {...notes.data} onPage={setPage} />
    </>}</Loadable>
  </>);
}

function Timeline({ caseId }: { caseId: string }) {
  const [page, setPage] = useState(1);
  const activity = useApi<Page<Activity>>(`/cases/${caseId}/activity?page=${page}`);
  return (<Loadable {...activity} hasData={!!activity.data}>{activity.data && <section className="card">
    {activity.data.items.length ? <ol className="timeline">{activity.data.items.map((a) => <li key={a._id}><strong>{a.summary}</strong><small>{a.actor?.name} · {dateTime(a.createdAt)}</small></li>)}</ol> : <Empty>No activity yet.</Empty>}
    <Pagination {...activity.data} onPage={setPage} />
  </section>}</Loadable>);
}

export default function CaseDetail() {
  const { id } = useParams<{ id: string }>();
  const user = useUser();
  const router = useRouter();
  const [tab, setTab] = useState<(typeof TABS)[number]>('overview');
  const state = useApi<{ case: Case; canManage: boolean }>(`/cases/${id}`);
  const staff = useApi<{ items: Staff[] }>('/users/staff').data?.items ?? [];
  const c = state.data?.case;
  const update = async (body: object) => { await api(`/cases/${id}`, { method: 'PATCH', body }); await state.reload(); };
  const nextStatuses = c ? NEXT_STATUS[c.status].filter(() => c.status !== 'archived' || user.role === 'administrator') : [];
  return (<Loadable {...state} hasData={!!c}>{c && <>
    <PageHeader title={c.title}>
      {state.data!.canManage && <>
        {c.status !== 'archived' && <FormButton text="Edit case" fields={caseFields(staff, [], c)} onSubmit={update} />}
        {nextStatuses.length > 0 && <FormButton primary text="Change status" fields={[
          { name: 'status', label: 'New status', type: 'select', required: true, options: nextStatuses.map((s) => ({ value: s, label: label(s) })) },
          { name: 'statusReason', label: 'Reason' }]} onSubmit={update} />}
      </>}
      {user.role === 'administrator' && ['intake', 'archived'].includes(c.status) && <ConfirmButton message="Permanently delete this case and all its records?" action={() => api(`/cases/${id}`, { method: 'DELETE' }).then(() => router.replace('/cases'))} />}
    </PageHeader>
    <p className="meta">{c.caseNumber} <Badge value={c.status} /> <Badge value={c.priority} /></p>
    <div className="tabs" role="tablist">{TABS.map((t) => <button key={t} role="tab" aria-selected={tab === t} className={tab === t ? 'active' : ''} onClick={() => setTab(t)}>{label(t)}</button>)}</div>
    {tab === 'overview' && <>
      <section className="card"><dl className="details">
        <dt>Client</dt><dd><Link href={`/clients/${c.client?._id}`}>{c.client?.name}</Link></dd>
        <dt>Category</dt><dd>{label(c.category)}</dd>
        <dt>Lead lawyer</dt><dd>{c.leadLawyer?.name}</dd>
        <dt>Team</dt><dd>{c.team.map((t) => t.name).join(', ') || '—'}</dd>
        <dt>Court / forum</dt><dd>{c.court || '—'}</dd>
        <dt>Opened</dt><dd>{dateTime(c.openedAt)}</dd>
        <dt>Description</dt><dd className="pre">{c.description || '—'}</dd>
      </dl></section>
      <section className="card"><h2>Change history</h2>
        <Table empty="No changes recorded." head={['When', 'Field', 'From', 'To', 'Reason', 'By']}
          rows={[...c.history].reverse().map((h, i) => ({ key: String(i), cells: [dateTime(h.changedAt), label(h.field), h.from || '—', h.to || '—', h.reason || '—', h.changedBy?.name ?? '—'] }))} />
      </section>
    </>}
    {tab === 'events' && <EventsPanel caseId={id} />}
    {tab === 'documents' && <DocumentsPanel caseId={id} />}
    {tab === 'notes' && <Notes caseId={id} />}
    {tab === 'activity' && <Timeline caseId={id} />}
    {tab === 'time' && <TimePanel caseId={id} />}
  </>}</Loadable>);
}
