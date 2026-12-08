'use client';
import Link from 'next/link';
import { useState } from 'react';
import { eventBody, eventFields, EventTable, useCaseOptions } from '../../../components/panels';
import { FormButton, Loadable, PageHeader, Pagination, SearchBox, Select, useApi, useFilters } from '../../../components/ui';
import { api, CaseEvent, Page, Staff } from '../../../lib/api';
import { dayKey, groupByDay, monthGrid } from '../../../lib/calendar';
import { queryString } from '../../../lib/format';
import { EVENT_TYPES } from '../../../lib/options';

export default function CalendarPage() {
  const [view, setView] = useState<'month' | 'list'>('month');
  const [cursor, setCursor] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const f = useFilters();
  const days = monthGrid(cursor.getFullYear(), cursor.getMonth());
  const end = new Date(days[41].getFullYear(), days[41].getMonth(), days[41].getDate() + 1);
  const query = view === 'month'
    ? { from: days[0].toISOString(), to: end.toISOString(), limit: 100, type: f.filters.type }
    : { page: f.page, ...f.filters };
  const events = useApi<Page<CaseEvent>>(`/events${queryString(query)}`);
  const cases = useCaseOptions(true);
  const staff = useApi<{ items: Staff[] }>('/users/staff').data?.items ?? [];
  const byDay = groupByDay(events.data?.items ?? []);
  const move = (n: number) => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() + n, 1));
  return (<>
    <PageHeader title="Calendar">
      <button className="btn" onClick={() => { setView(view === 'month' ? 'list' : 'month'); f.setPage(1); }}>{view === 'month' ? 'List view' : 'Month view'}</button>
      <FormButton primary text="Schedule event" fields={eventFields(undefined, cases, staff)} onSubmit={async (v) => { await api('/events', { method: 'POST', body: eventBody(v) }); events.reload(); }} />
    </PageHeader>
    <div className="toolbar">
      {view === 'month' ? <><button className="btn" onClick={() => move(-1)}>‹ Previous</button><strong>{cursor.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}</strong><button className="btn" onClick={() => move(1)}>Next ›</button></>
        : <><SearchBox placeholder="Search events" onSearch={(v) => f.set('search', v)} /><Select name="State" value={f.filters.state ?? ''} options={[{ value: 'pending', label: 'Pending' }, { value: 'completed', label: 'Completed' }]} onChange={(v) => f.set('state', v)} /></>}
      <Select name="Type" value={f.filters.type ?? ''} options={EVENT_TYPES} onChange={(v) => f.set('type', v)} />
    </div>
    <Loadable {...events} hasData={!!events.data}>{events.data && (view === 'month' ? <>
      {events.data.total > events.data.items.length && <p className="error">Showing the first {events.data.items.length} of {events.data.total} events. Use list view to see them all.</p>}
      <div className="calendar">
        {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => <div key={d} className="weekday">{d}</div>)}
        {days.map((d) => { const items = byDay.get(dayKey(d)) ?? []; return (
          <div key={dayKey(d)} className={`day ${d.getMonth() !== cursor.getMonth() ? 'outside' : ''} ${dayKey(d) === dayKey(new Date()) ? 'today' : ''} ${items.length ? '' : 'blank'}`}>
            <span>{d.getDate()}<span className="mobile-month"> {d.toLocaleDateString(undefined, { month: 'short' })}</span></span>
            {items.map((e) => <Link key={e._id} href={`/cases/${e.case._id}`} className={`chip badge-${e.type} ${e.completed ? 'done' : ''}`} title={e.case.title}>{new Date(e.startsAt).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })} {e.title}</Link>)}
          </div>); })}
      </div>
    </> : <><EventTable items={events.data.items} reload={events.reload} showCase /><Pagination {...events.data} onPage={f.setPage} /></>)}</Loadable>
  </>);
}
