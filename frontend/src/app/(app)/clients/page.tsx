'use client';
import Link from 'next/link';
import { clientFields } from '../../../components/clientFields';
import { Badge, FormButton, Loadable, PageHeader, Pagination, SearchBox, Select, Table, useApi, useFilters } from '../../../components/ui';
import { api, Client, Page } from '../../../lib/api';
import { queryString } from '../../../lib/format';
import { CLIENT_TYPES } from '../../../lib/options';

export default function ClientsPage() {
  const f = useFilters();
  const clients = useApi<Page<Client>>(`/clients${queryString({ page: f.page, ...f.filters })}`);
  return (<>
    <PageHeader title="Clients"><FormButton primary text="New client" fields={clientFields()} onSubmit={async (v) => { await api('/clients', { method: 'POST', body: v }); clients.reload(); }} /></PageHeader>
    <div className="toolbar">
      <SearchBox placeholder="Search name, email or phone" onSearch={(v) => f.set('search', v)} />
      <Select name="Type" value={f.filters.type ?? ''} options={CLIENT_TYPES} onChange={(v) => f.set('type', v)} />
    </div>
    <Loadable {...clients} hasData={!!clients.data}>{clients.data && <>
      <Table empty="No clients found." head={['Name', 'Type', 'Email', 'Phone']}
        rows={clients.data.items.map((c) => ({ key: c._id, cells: [<Link key="n" href={`/clients/${c._id}`}>{c.name}</Link>, <Badge key="t" value={c.type} />, c.email || '—', c.phone || '—'] }))} />
      <Pagination {...clients.data} onPage={f.setPage} />
    </>}</Loadable>
  </>);
}
