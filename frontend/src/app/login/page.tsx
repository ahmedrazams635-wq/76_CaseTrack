'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Form } from '../../components/ui';
import { api } from '../../lib/api';

export default function Login() {
  const router = useRouter();
  return (
    <main className="auth"><div className="card">
      <h1>CaseTrack</h1><p>Sign in to your practice workspace.</p>
      <Form submitLabel="Sign in" fields={[{ name: 'email', label: 'Email', type: 'email', required: true }, { name: 'password', label: 'Password', type: 'password', required: true }]}
        onSubmit={async (v) => { await api('/auth/login', { method: 'POST', body: v }); router.replace('/dashboard'); }} />
      <p>No account? <Link href="/register">Request access</Link></p>
    </div></main>
  );
}
