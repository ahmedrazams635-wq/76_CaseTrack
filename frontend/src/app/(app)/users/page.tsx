'use client';
import { useUser } from '../../../components/session';
import { Badge, Empty, Field, FormButton, Loadable, PageHeader, Pagination, SearchBox, Select, Table, useApi, useFilters, Values } from '../../../components/ui';
import { api, Page, User } from '../../../lib/api';
import { money, queryString } from '../../../lib/format';
import { ROLES } from '../../../lib/options';

const fields = (u?: User): Field[] => [
  { name: 'name', label: 'Full name', required: true, initial: u?.name },
  ...(u ? [] : [{ name: 'email', label: 'Email', type: 'email' as const, required: true }, { name: 'password', label: 'Temporary password', type: 'password' as const, required: true }]),
  { name: 'role', label: 'Role', type: 'select', options: ROLES, required: true, initial: u?.role },
  { name: 'rate', label: 'Hourly rate (USD)', type: 'number', step: '0.01', initial: u ? u.hourlyRateCents / 100 : 0 },
  ...(u ? [{ name: 'active', label: 'Active', type: 'checkbox' as const, initial: u.active }] : []),
];
const body = ({ rate, ...v }: Values) => ({ ...v, hourlyRateCents: Math.round(Number(rate || 0) * 100) });

export default function UsersPage() {
  const me = useUser();
  const f = useFilters();
  const users = useApi<Page<User>>(me.role === 'administrator' ? `/users${queryString({ page: f.page, ...f.filters })}` : null);
  if (me.role !== 'administrator') return <Empty>Only administrators can manage users.</Empty>;
  return (<>
    <PageHeader title="Users"><FormButton primary text="New user" fields={fields()} onSubmit={async (v) => { await api('/users', { method: 'POST', body: body(v) }); users.reload(); }} /></PageHeader>
    <div className="toolbar"><SearchBox placeholder="Search name or email" onSearch={(v) => f.set('search', v)} /><Select name="Role" value={f.filters.role ?? ''} options={ROLES} onChange={(v) => f.set('role', v)} /></div>
    <Loadable {...users} hasData={!!users.data}>{users.data && <>
      <Table empty="No users found." head={['Name', 'Email', 'Role', 'Rate', 'Status', 'Actions']}
        rows={users.data.items.map((u) => ({ key: u.id, cells: [u.name, u.email, <Badge key="r" value={u.role} />, money(u.hourlyRateCents), <Badge key="s" value={u.active ? 'active' : 'inactive'} />,
          <FormButton key="e" text="Edit" title="Edit user" fields={fields(u)} onSubmit={async (v) => { await api(`/users/${u.id}`, { method: 'PATCH', body: body(v) }); users.reload(); }} />] }))} />
      <Pagination {...users.data} onPage={f.setPage} />
    </>}</Loadable>
  </>);
}
