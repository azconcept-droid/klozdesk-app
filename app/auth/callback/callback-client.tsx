'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';

const PROVIDER_LABELS: Record<string, string> = {
  google: 'Google Workspace',
  microsoft: 'Microsoft 365',
};

export function OAuthCallbackClient({
  code,
  provider,
  error,
}: {
  code: string;
  provider: string;
  error: string;
}) {
  const [failed, setFailed] = useState(Boolean(error) || !code);
  const [message, setMessage] = useState(() => {
    if (error) return 'Sign-in was cancelled or could not be completed. Please try again.';
    if (!code) return 'The sign-in response was missing its code. Please try again.';
    return '';
  });
  const started = useRef(false);
  const providerLabel = PROVIDER_LABELS[provider] || 'provider';

  useEffect(() => {
    if (started.current || error || !code) return;
    started.current = true;

    async function exchange() {
      try {
        const res = await fetch('/api/auth/oauth/exchange', {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ code }),
        });
        const data = await res.json().catch(() => ({})) as { error?: string };
        if (!res.ok) throw new Error(data.error || 'OAuth sign-in failed. Please try again.');
        window.location.replace('/today');
      } catch (err) {
        setFailed(true);
        setMessage(err instanceof Error ? err.message : 'OAuth sign-in failed. Please try again.');
      }
    }

    void exchange();
  }, [code, error]);

  return (
    <main className="oauth-callback">
      <section className="oauth-card" aria-live="polite">
        <span className="oauth-brand">Klozdesk</span>
        {failed ? (
          <>
            <h1>Couldn&apos;t finish sign-in</h1>
            <p>{message}</p>
            <Link className="btn" href="/login">Back to sign in</Link>
          </>
        ) : (
          <>
            <span className="oauth-spinner" aria-hidden="true" />
            <h1>Signing you in</h1>
            <p>Connecting your {providerLabel} account to your Klozdesk workspace.</p>
          </>
        )}
      </section>
    </main>
  );
}
