'use client';

import Link from 'next/link';
import { FormEvent, useEffect, useState } from 'react';
import { normalizeWhatsAppPhone } from '../../../src/lib/klozdesk-whatsapp';

type Preview = {
  organizationName: string;
  email: string;
  role: string;
  expiresAt: string;
};

const ROLE_LABELS: Record<string, string> = {
  OWNER: 'Owner',
  MANAGER: 'Manager',
  ADMIN: 'Manager',
  FINANCE: 'Finance',
  SALES_REP: 'Sales rep',
  FIELD_REP: 'Field rep',
  TECH_LEAD: 'Tech lead',
};

function roleLabel(role: string) {
  return ROLE_LABELS[String(role || '').toUpperCase()] || 'team member';
}

function formatExpiry(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' });
}

export function InviteAcceptClient({ token }: { token: string }) {
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [preview, setPreview] = useState<Preview | null>(null);
  const [error, setError] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [whatsappNumber, setWhatsappNumber] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  useEffect(() => {
    if (!/^[a-f0-9]{64}$/i.test(token)) {
      setStatus('error');
      setError('This invitation link is incomplete or invalid. Ask your workspace owner to resend it.');
      return;
    }

    let cancelled = false;
    async function loadPreview() {
      try {
        const res = await fetch(`/api/invitations/accept/preview?token=${encodeURIComponent(token)}`, {
          credentials: 'include',
          cache: 'no-store',
        });
        const data = (await res.json().catch(() => ({}))) as Preview & { error?: string };
        if (cancelled) return;
        if (!res.ok) throw new Error(data.error || 'This invitation is invalid or has expired.');
        setPreview(data);
        setStatus('ready');
      } catch (err) {
        if (cancelled) return;
        setStatus('error');
        setError(err instanceof Error ? err.message : 'This invitation is invalid or has expired.');
      }
    }

    void loadPreview();
    return () => {
      cancelled = true;
    };
  }, [token]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    setFormError('');
    const normalizedWhatsappNumber = normalizeWhatsAppPhone(whatsappNumber);
    if (!normalizedWhatsappNumber) {
      setFormError('Enter a valid WhatsApp number.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch('/api/invitations/accept', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, firstName, lastName, password, whatsappNumber: normalizedWhatsappNumber }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(data.error || 'Invitation could not be accepted.');
      window.location.replace('/today');
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Invitation could not be accepted.');
      setSubmitting(false);
    }
  }

  const expires = preview ? formatExpiry(preview.expiresAt) : '';

  return (
    <main className="invite-accept">
      <section className="invite-card" aria-live="polite">
        <span className="oauth-brand">Klozdesk</span>

        {status === 'loading' ? (
          <>
            <span className="oauth-spinner" aria-hidden="true" />
            <h1>Checking your invitation</h1>
            <p>One moment while we confirm who invited you.</p>
          </>
        ) : null}

        {status === 'error' ? (
          <>
            <h1>Invitation unavailable</h1>
            <p>{error}</p>
            <Link className="btn" href="/login">Back to sign in</Link>
          </>
        ) : null}

        {status === 'ready' && preview ? (
          <>
            <h1>Join {preview.organizationName}</h1>
            <p>
              You were invited as <strong>{roleLabel(preview.role)}</strong> using{' '}
              <strong>{preview.email}</strong>. Create your account to accept.
            </p>
            {expires ? <p className="invite-expiry">This invitation expires on {expires}.</p> : null}

            <form className="invite-form" onSubmit={submit}>
              <div className="invite-name-row">
                <div className="invite-field">
                  <label htmlFor="invite-first-name">First name</label>
                  <input
                    id="invite-first-name"
                    className="input"
                    type="text"
                    value={firstName}
                    onChange={(event) => setFirstName(event.target.value)}
                    autoComplete="given-name"
                    maxLength={100}
                    required
                    disabled={submitting}
                  />
                </div>
                <div className="invite-field">
                  <label htmlFor="invite-last-name">Last name</label>
                  <input
                    id="invite-last-name"
                    className="input"
                    type="text"
                    value={lastName}
                    onChange={(event) => setLastName(event.target.value)}
                    autoComplete="family-name"
                    maxLength={100}
                    required
                    disabled={submitting}
                  />
                </div>
              </div>

              <div className="invite-field">
                <label htmlFor="invite-whatsapp">WhatsApp number</label>
                <input
                  id="invite-whatsapp"
                  className="input"
                  type="tel"
                  inputMode="tel"
                  value={whatsappNumber}
                  onChange={(event) => setWhatsappNumber(event.target.value)}
                  placeholder="+234 803 123 4567"
                  autoComplete="tel"
                  maxLength={32}
                  required
                  disabled={submitting}
                />
                <span className="invite-hint">
                  We use this number to match the WhatsApp messages you forward to your workspace.
                </span>
              </div>

              <div className="invite-field">
                <label htmlFor="invite-password">Password</label>
                <input
                  id="invite-password"
                  className="input"
                  type="password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  autoComplete="new-password"
                  minLength={8}
                  maxLength={128}
                  required
                  disabled={submitting}
                />
                <span className="invite-hint">
                  At least 8 characters, including upper and lowercase letters, a number and a symbol.
                </span>
              </div>

              {formError ? <p className="error" role="alert">{formError}</p> : null}

              <button className="btn invite-submit" type="submit" disabled={submitting}>
                {submitting ? 'Creating your account…' : 'Accept invitation'}
              </button>
            </form>

            <p className="invite-footer">
              Already have an account? <Link className="link" href="/login">Sign in instead</Link>
            </p>
          </>
        ) : null}
      </section>
    </main>
  );
}
