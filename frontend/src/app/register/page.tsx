'use client';
import Link from 'next/link';
import { useState } from 'react';
import { Form } from '../../components/ui';
import { api } from '../../lib/api';

export default function Register() {
  const [message, setMessage] = useState<string>();
  return (
    <main className="auth"><div className="card">
      <h1>Request access</h1>
      {message ? <p className="success" role="status">{message}</p> : (
        <Form submitLabel="Register" fields={[
          { name: 'name', label: 'Full name', required: true }, { name: 'email', label: 'Email', type: 'email', required: true },
          { name: 'password', label: 'Password (10+ chars, upper, lower, number)', type: 'password', required: true }]}
          onSubmit={async (v) => setMessage((await api<{ message: string }>('/auth/register', { method: 'POST', body: v })).message)} />
      )}
      <p><Link href="/login">Back to sign in</Link></p>
    </div></main>
  );
}
