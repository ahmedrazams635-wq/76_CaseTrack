'use client';
import Link from 'next/link';
import { useUser } from '../../../components/session';
import { Badge, Empty, Loadable, PageHeader, Table, useApi } from '../../../components/ui';
import type { CaseEvent } from '../../../lib/api';
import { dateTime, hours, label, money } from '../../../lib/format';

type Dashboard = {
  activeCases: number; totalCases: number; urgentCases: number; byStatus: Record<string, number>; byCategory: Record<string, number>;
  upcoming: CaseEvent[]; overdue: CaseEvent[]; myMonth: { billableMinutes: number; amountCents: number };
  workload: { id: string; name: string; role: string; activeCases: number; leading: number; highPriority: number }[];
};

const EventList = ({ items, empty }: { items: CaseEvent[]; empty: string }) => items.length ? (
  <ul className="list">{items.map((e) => <li key={e._id}><Badge value={e.type} /><div><Link href={`/cases/${e.case._id}`}>{e.title}</Link><small>{e.case.caseNumber} · {dateTime(e.startsAt)}</small></div></li>)}</ul>
) : <Empty>{empty}</Empty>;

function Bars({ data }: { data: Record<string, number> }) {
  const max = Math.max(1, ...Object.values(data));
  if (!Object.keys(data).length) return <Empty>No cases yet.</Empty>;
  return <ul className="bars">{Object.entries(data).sort((a, b) => b[1] - a[1]).map(([k, v]) => <li key={k}><span>{label(k)}</span><i><b style={{ width: `${(v / max) * 100}%` }} /></i><em>{v}</em></li>)}</ul>;
}

export default function DashboardPage() {
  const user = useUser();
  const state = useApi<Dashboard>('/dashboard');
  const d = state.data;
  return (<>
    <PageHeader title={`Welcome, ${user.name.split(' ')[0]}`} />
    <Loadable {...state} hasData={!!d}>{d && <>
      <div className="stats">
        <div className="stat"><span>Active cases</span><strong>{d.activeCases}</strong><small>{d.totalCases} total</small></div>
        <div className="stat"><span>Urgent</span><strong>{d.urgentCases}</strong></div>
        <div className="stat"><span>Overdue deadlines</span><strong className={d.overdue.length ? 'alert' : ''}>{d.overdue.length}{d.overdue.length === 10 ? '+' : ''}</strong></div>
        <div className="stat"><span>My billable this month</span><strong>{hours(d.myMonth.billableMinutes)}</strong><small>{money(d.myMonth.amountCents)}</small></div>
      </div>
      <div className="grid">
        <section className="card"><h2>Next 14 days</h2><EventList items={d.upcoming} empty="Nothing scheduled." /></section>
        <section className="card"><h2>Overdue deadlines</h2><EventList items={d.overdue} empty="No overdue deadlines." /></section>
        <section className="card"><h2>Cases by status</h2><Bars data={d.byStatus} /></section>
        <section className="card"><h2>Active cases by category</h2><Bars data={d.byCategory} /></section>
      </div>
      <section className="card"><h2>{user.role === 'administrator' ? 'Team workload' : 'My workload'}</h2>
        <Table empty="No staff." head={['Name', 'Role', 'Active cases', 'Leading', 'High / urgent']}
          rows={d.workload.map((w) => ({ key: w.id, cells: [w.name, label(w.role), w.activeCases, w.leading, w.highPriority] }))} />
      </section>
    </>}</Loadable>
  </>);
}
