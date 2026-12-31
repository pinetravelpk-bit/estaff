import type { Metadata } from 'next';
import Link from 'next/link';
import { AuthForm } from '@/components/auth-form';
import { Notice } from '@/components/page-parts';

export const metadata: Metadata = {
  title: 'Log in',
  alternates: { canonical: '/login' },
  robots: { index: false, follow: true },
};

export default function LoginPage() {
  return (
    <div className="container page">
      <div className="auth">
        <div className="calc-panel">
          <h1>Log in</h1>
          <p style={{ color: 'var(--muted)', marginBottom: 18 }}>Accounts will let you post listings, save across devices and manage projects.</p>
          <div style={{ marginBottom: 18 }}>
            <Notice warn>
              <strong>Accounts are not available yet.</strong> This build has no sign-in system, so this form cannot log you in or register you. You can still use every calculator and <Link href="/saved" style={{ textDecoration: 'underline', fontWeight: 600 }}>save pages on this device</Link>.
            </Notice>
          </div>
          <AuthForm mode='login' />
          <p className="alt">New to Spruce.pk? <Link href="/register">Create an account</Link></p>
        </div>
      </div>
    </div>
  );
}
