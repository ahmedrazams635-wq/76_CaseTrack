'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { ReactNode, useEffect, useState } from 'react';
import { api, ApiError, User } from '../lib/api';
import { label } from '../lib/format';
import { SessionContext } from './session';
import { ErrorBox } from './ui';

const NAV = [['/dashboard', 'Dashboard'], ['/cases', 'Cases'], ['/clients', 'Clients'], ['/calendar', 'Calendar'], ['/documents', 'Documents'], ['/time', 'Time']];

export function Shell({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [error, setError] = useState<string>();
  const [menu, setMenu] = useState(false);
  const router = useRouter();
  const path = usePathname();

  // Re-checked on every navigation so an expired session returns to the login page.
  useEffect(() => {
    setMenu(false);
    api<{ user: User }>('/auth/me').then((r) => { setUser(r.user); setError(undefined); })
      .catch((e: ApiError) => { if (e.status === 401) router.replace('/login'); else setError(e.message); });
  }, [path, router]);

  if (!user) return <main className="content">{error ? <ErrorBox message={error} /> : <p className="empty">Loading…</p>}</main>;
  const links = user.role === 'administrator' ? [...NAV, ['/users', 'Users']] : NAV;

  async function logout() {
    await api('/auth/logout', { method: 'POST' }).catch(() => undefined);
    router.replace('/login');
  }

  return (
    <SessionContext.Provider value={user}>
      <div className="shell">
        <aside className={`sidebar ${menu ? 'open' : ''}`}>
          <div className="brand">CaseTrack<button className="menu-toggle" aria-expanded={menu} onClick={() => setMenu(!menu)}>Menu</button></div>
          <nav>{links.map(([href, text]) => <Link key={href} href={href} className={path.startsWith(href) ? 'active' : ''}>{text}</Link>)}</nav>
          <div className="me"><strong>{user.name}</strong><span>{label(user.role)}</span><button className="btn" onClick={logout}>Sign out</button></div>
        </aside>
        <main className="content">{children}</main>
      </div>
    </SessionContext.Provider>
  );
}
