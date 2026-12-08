'use client';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { clientFields, contactFields } from '../../../../components/clientFields';
import { useUser } from '../../../../components/session';
import { Badge, ConfirmButton, FormButton, Loadable, PageHeader, Table, useApi } from '../../../../components/ui';
import { api, Case, Client, Contact } from '../../../../lib/api';

export default function ClientDetail() {
  const { id } = useParams<{ id: string }>();
  const user = useUser();
  const router = useRouter();
  const state = useApi<{ client: Client; contacts: Contact[]; cases: Case[] }>(`/clients/${id}`);
  const d = state.data;
  const send = async (url: string, method: string, body?: object) => { await api(url, { method, body }); await state.reload(); };
  return (<Loadable {...state} hasData={!!d}>{d && <>
    <PageHeader title={d.client.name}>
      <FormButton text="Edit client" fields={clientFields(d.client)} onSubmit={(v) => send(`/clients/${id}`, 'PATCH', v)} />
      {user.role === 'administrator' && <ConfirmButton message="Delete this client?" action={() => api(`/clients/${id}`, { method: 'DELETE' }).then(() => router.replace('/clients'))} />}
    </PageHeader>
    <section className="card"><dl className="details">
      <dt>Type</dt><dd><Badge value={d.client.type} /></dd><dt>Email</dt><dd>{d.client.email || '—'}</dd><dt>Phone</dt><dd>{d.client.phone || '—'}</dd>
      <dt>Address</dt><dd>{d.client.address || '—'}</dd><dt>Notes</dt><dd className="pre">{d.client.notes || '—'}</dd>
    </dl></section>
    <section className="card"><div className="toolbar"><h2>Contacts</h2><FormButton primary text="Add contact" fields={contactFields()} onSubmit={(v) => send(`/clients/${id}/contacts`, 'POST', v)} /></div>
      <Table empty="No contacts yet." head={['Name', 'Relationship', 'Email', 'Phone', 'Actions']}
        rows={d.contacts.map((c) => ({ key: c._id, cells: [c.name, c.relationship || '—', c.email || '—', c.phone || '—',
          <div key="a" className="actions"><FormButton text="Edit" title="Edit contact" fields={contactFields(c)} onSubmit={(v) => send(`/clients/${id}/contacts/${c._id}`, 'PATCH', v)} />
            <ConfirmButton message={`Remove ${c.name}?`} action={() => send(`/clients/${id}/contacts/${c._id}`, 'DELETE')} /></div>] }))} />
    </section>
    <section className="card"><h2>Cases</h2>
      <Table empty="No cases visible to you for this client." head={['Number', 'Title', 'Status', 'Priority']}
        rows={d.cases.map((c) => ({ key: c._id, cells: [c.caseNumber, <Link key="l" href={`/cases/${c._id}`}>{c.title}</Link>, <Badge key="s" value={c.status} />, <Badge key="p" value={c.priority} />] }))} />
    </section>
  </>}</Loadable>);
}
