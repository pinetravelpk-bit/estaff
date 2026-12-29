'use client';
import { useId, useState } from 'react';
import { TriangleAlert } from 'lucide-react';

/**
 * Sign-in / registration form for a build with no account system. Submitting never claims
 * success: it clears the fields and states that accounts are not connected.
 */
export function AuthForm({ mode }: { mode: 'login' | 'register' }) {
  const uid = useId();
  const [tried, setTried] = useState(false);
  return (
    <form
      className="form"
      onSubmit={(e) => {
        e.preventDefault();
        e.currentTarget.reset();
        setTried(true);
      }}
    >
      {mode === 'register' && (
        <div className="field">
          <label htmlFor={`${uid}-n`}>Full name</label>
          <input id={`${uid}-n`} type="text" autoComplete="name" required maxLength={120} />
        </div>
      )}
      <div className="field">
        <label htmlFor={`${uid}-e`}>Email or mobile number</label>
        <input id={`${uid}-e`} type="text" autoComplete="username" required maxLength={160} />
      </div>
      <div className="field">
        <label htmlFor={`${uid}-p`}>Password</label>
        <input id={`${uid}-p`} type="password" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} required minLength={8} maxLength={128} />
      </div>
      <button type="submit" className="btn btn-primary btn-block">{mode === 'login' ? 'Log in' : 'Create account'}</button>
      <div role="status" aria-live="polite">
        {tried && (
          <div className="notice warn">
            <TriangleAlert size={20} aria-hidden="true" />
            <div>
              <strong>{mode === 'login' ? 'You are not logged in.' : 'No account was created.'}</strong> Accounts are not connected in this build. What you typed was cleared and was not sent or stored anywhere.
            </div>
          </div>
        )}
      </div>
    </form>
  );
}
