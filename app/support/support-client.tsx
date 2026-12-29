'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { createSupportThread, getSupportHub, type SupportThreadSummary } from '../lib/support';
import { API_BASE_URL } from '../lib/api';

export function SupportLayoutClient({ children }: { children: React.ReactNode }) {
  const [threads, setThreads] = useState<SupportThreadSummary[]>([]);
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [expanded, setExpanded] = useState(false);
  const pathname = usePathname();
  const router = useRouter();

  async function load() {
    try {
      const data = await getSupportHub();
      setSignedIn(data.signedIn);
      setThreads(data.threads || []);
    } catch {
      setSignedIn(false);
    }
  }
  useEffect(() => { void load(); }, [pathname]);

  async function newIssue() {
    if (busy) return;
    setBusy(true); setError('');
    try {
      const t = await createSupportThread();
      setExpanded(false);
      router.push(`/support/${t.id}`);
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not start support.'); }
    finally { setBusy(false); }
  }

  return (
    <div className="kd-support">
      <header className="kd-support-top">
        <div className="kd-support-brand">
          <a className="kd-support-back" href="/today" aria-label="Back to workspace">←</a>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/app/assets/klozdesk-icon-brand.png" alt="" width={28} height={28} />
          <span>Klozdesk <span className="muted">Support</span></span>
        </div>
        <span className="muted small">AI help · human handoff</span>
      </header>
      {signedIn === false ? (
        <main className="kd-support-empty">
          <h1>Sign in for support</h1>
          <p className="muted">Your conversations are private to your account.</p>
          <a className="btn" href="/today">Sign in to Klozdesk</a>
          <p className="small"><a className="link" href="mailto:support@klozdesk.com">support@klozdesk.com</a></p>
          <p className="small muted">Backend: {API_BASE_URL}</p>
        </main>
      ) : (
        <div className="kd-support-body">
          <aside className="kd-support-aside">
            <div className="kd-support-aside-head">
              <button className="btn" onClick={newIssue} disabled={busy}>{busy ? 'Creating…' : 'New support issue'}</button>
              <button className="btn secondary kd-support-toggle" onClick={() => setExpanded(!expanded)} aria-expanded={expanded}>History</button>
            </div>
            {error && <p className="error">{error}</p>}
            <nav className={`kd-support-nav ${expanded ? 'open' : ''}`} aria-label="Support conversations">
              <Link className="kd-support-link" href="/support" onClick={() => setExpanded(false)}>Help centre</Link>
              <p className="muted small" style={{padding:'8px 10px'}}>Your issues</p>
              {threads.length === 0 && <p className="muted small" style={{padding:'8px 10px'}}>No conversations yet</p>}
              {threads.map((t) => (
                <Link key={t.id} className={`kd-support-link ${pathname?.endsWith(t.id) ? 'active' : ''}`} href={`/support/${t.id}`} onClick={() => setExpanded(false)}>
                  <span className="kd-support-link-title">{t.title}</span>
                  <span className="muted small">{t.status === 'resolved' ? 'Resolved' : t.status === 'handoff_draft' ? 'Human handoff draft' : 'Open'}</span>
                </Link>
              ))}
            </nav>
          </aside>
          <main className="kd-support-main">{children}</main>
        </div>
      )}
    </div>
  );
}
