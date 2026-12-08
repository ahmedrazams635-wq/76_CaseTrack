'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { caseFields } from '../../../components/caseFields';
import { useUser } from '../../../components/session';
import { Badge, FormButton, Loadable, PageHeader, Pagination, SearchBox, Select, Table, useApi, useFilters } from '../../../components/ui';
import { api, Case, Client, Page, Staff } from '../../../lib/api';
import { label, queryString } from '../../../lib/format';
import { CATEGORIES, PRIORITIES, STATUSES } from '../../../lib/options';

export default function CasesPage() {
  const user = useUser();
  const router = useRouter();
  const f = useFilters();
  const cases = useApi<Page<Case>>(`/cases${queryString({ page: f.page, ...f.filters })}`);
  const staff = useApi<{ items: Staff[] }>('/users/staff').data?.items ?? [];
  const canCreate = user.role !== 'assistant';
  const clients = useApi<Page<Client>>(canCreate ? '/clients?limit=100' : null).data?.items.map((c) => ({ value: c._id, label: c.name })) ?? [];
  const filter = (name: string, key: string, options: { value: string; label: string }[]) => <Select name={name} value={f.filters[key] ?? ''} options={options} onChange={(v) => f.set(key, v)} />;
  return (<>
    <PageHeader title="Cases">
      {canCreate && <FormButton primary text="New case" fields={caseFields(staff, clients)} onSubmit={async (v) => { const c = await api<Case>('/cases', { method: 'POST', body: v }); router.push(`/cases/${c._id}`); }} />}
    </PageHeader>
    <div className="toolbar">
      <SearchBox placeholder="Search title, number or court" onSearch={(v) => f.set('search', v)} />
      {filter('Status', 'status', STATUSES)}{filter('Priority', 'priority', PRIORITIES)}{filter('Category', 'category', CATEGORIES)}
      {filter('Lawyer', 'lawyer', staff.filter((s) => s.role === 'lawyer').map((s) => ({ value: s.id, label: s.name })))}
      <Select name="Sort" blank="newest" value={f.filters.sort ?? ''} options={[{ value: 'oldest', label: 'Oldest' }, { value: 'title', label: 'Title' }, { value: 'updated', label: 'Recently updated' }]} onChange={(v) => f.set('sort', v)} />
    </div>
    <Loadable {...cases} hasData={!!cases.data}>{cases.data && <>
      <Table empty="No cases match your filters." head={['Number', 'Title', 'Client', 'Category', 'Status', 'Priority', 'Lead']}
        rows={cases.data.items.map((c) => ({ key: c._id, cells: [c.caseNumber, <Link key="t" href={`/cases/${c._id}`}>{c.title}</Link>, c.client?.name, label(c.category), <Badge key="s" value={c.status} />, <Badge key="p" value={c.priority} />, c.leadLawyer?.name] }))} />
      <Pagination {...cases.data} onPage={f.setPage} />
    </>}</Loadable>
  </>);
}
