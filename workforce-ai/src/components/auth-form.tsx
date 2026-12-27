'use client';

import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { api } from '@/lib/api-client';
import { useAction } from '@/lib/use-action';
import { Button, Field, Input, Notice } from './ui';

type Props =
  | { mode: 'login' }
  | { mode: 'register' }
  | { mode: 'invite'; token: string; email: string; organization: string; role: string; hasAccount: boolean };

export function AuthForm(props: Props) {
  const { run, error, pending } = useAction();
  const [values, setValues] = useState({ name: '', organization: '', email: props.mode === 'invite' ? props.email : '', password: '' });
  const set = (key: keyof typeof values) => (event: { target: { value: string } }) => setValues((current) => ({ ...current, [key]: event.target.value }));

  async function submit(event: FormEvent) {
    event.preventDefault();
    const done = await run('submit', async () => {
      if (props.mode === 'login') await api('POST', '/auth/login', { email: values.email, password: values.password });
      else if (props.mode === 'register') await api('POST', '/auth/register', values);
      else await api('POST', `/invitations/accept/${props.token}`, { name: values.name || undefined, password: values.password });
      return true;
    });
    // A full navigation makes the server render the dashboard with the new session cookie.
    if (done) window.location.assign('/app');
  }

  const needsName = props.mode === 'register' || (props.mode === 'invite' && !props.hasAccount);
  const newPassword = props.mode === 'register' || (props.mode === 'invite' && !props.hasAccount);

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      {error && <Notice tone="danger" title={error} />}
      {needsName && (
        <Field label="Your name">
          <Input value={values.name} onChange={set('name')} autoComplete="name" required maxLength={120} />
        </Field>
      )}
      {props.mode === 'register' && (
        <Field label="Organization name" hint="The business this workspace is for. You can change it later.">
          <Input value={values.organization} onChange={set('organization')} autoComplete="organization" required maxLength={120} />
        </Field>
      )}
      <Field label="Email">
        <Input type="email" value={values.email} onChange={set('email')} autoComplete="email" required disabled={props.mode === 'invite'} inputMode="email" />
      </Field>
      <Field
        label="Password"
        hint={newPassword ? 'At least 10 characters.' : props.mode === 'invite' ? 'You already have an account. Enter its password to join.' : undefined}
      >
        <Input type="password" value={values.password} onChange={set('password')} autoComplete={newPassword ? 'new-password' : 'current-password'} required minLength={newPassword ? 10 : 1} />
      </Field>
      <Button type="submit" size="lg" className="w-full" busy={pending === 'submit'}>
        {props.mode === 'login' ? 'Sign in' : props.mode === 'register' ? 'Create workspace' : `Join ${props.organization}`}
      </Button>
      {props.mode === 'login' && (
        <p className="text-center text-sm text-muted">
          New here? <Link href="/register" className="font-medium text-brand hover:underline">Create a workspace</Link>
        </p>
      )}
      {props.mode === 'register' && (
        <p className="text-center text-sm text-muted">
          Already have an account? <Link href="/login" className="font-medium text-brand hover:underline">Sign in</Link>
        </p>
      )}
    </form>
  );
}
