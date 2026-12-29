'use client';

import { useEffect, useRef, useState } from 'react';
import { useParams } from 'next/navigation';
import { getSupportThread, updateSupportThread, supportMailto, supportTranscript, type SupportMessage } from '../../lib/support';
import { API_BASE_URL } from '../../lib/api';

type Event = { type: 'delta'; text: string } | { type: 'done'; message: SupportMessage; status: string } | { type: 'error'; error: string };

export default function SupportThreadPage() {
  const params = useParams<{ threadId: string }>();
  const id = params.threadId;
  const [messages, setMessages] = useState<SupportMessage[]>([]);
  const [title, setTitle] = useState('Support issue');
  const [status, setStatus] = useState('open');
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const bottom = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const t = await getSupportThread(id);
        setMessages(t.messages || []); setTitle(t.title || 'Support issue'); setStatus(t.status || 'open');
      } catch (e) { setError(e instanceof Error ? e.message : 'Could not load conversation.'); }
    })();
  }, [id]);
  useEffect(() => { bottom.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages]);

  async function send() {
    const text = draft.trim();
    if (!text || busy || status === 'resolved') return;
    setError(''); setNotice(''); setDraft(''); setBusy(true);
    const userMsg: SupportMessage = { id: crypto.randomUUID(), role: 'user', parts: [{ type: 'text', text }] };
    const assistantId = crypto.randomUUID();
    setMessages((prev) => [...prev, userMsg]);
    let output = '';
    try {
      const res = await fetch(`${API_BASE_URL}/api/support/chat`, {
        method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, text }),
      });
      if (!res.ok || !res.body) {
        const data = await res.json().catch(() => ({}));
        throw new Error((data as { error?: string }).error || 'Support could not start.');
      }
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      const consume = (line: string) => {
        if (!line.trim()) return;
        const ev = JSON.parse(line) as Event;
        if (ev.type === 'delta') {
          output += ev.text;
          const partial: SupportMessage = { id: assistantId, role: 'assistant', parts: [{ type: 'text', text: output }] };
          setMessages((prev) => prev.some(m => m.id === assistantId) ? prev.map(m => m.id === assistantId ? partial : m) : [...prev, partial]);
        } else if (ev.type === 'done') {
          setStatus(ev.status);
          setMessages((prev) => prev.some(m => m.id === assistantId) ? prev.map(m => m.id === assistantId ? ev.message : m) : [...prev, ev.message]);
        } else if (ev.type === 'error') {
          throw new Error(ev.error);
        }
      };
      while (true) {
        const r = await reader.read();
        if (r.done) break;
        buffer += decoder.decode(r.value, { stream: true });
        const lines = buffer.split('\n'); buffer = lines.pop() ?? '';
        for (const line of lines) consume(line);
      }
      if (buffer) consume(buffer);
      setNotice('Conversation saved');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Support could not finish.');
      setDraft(text);
    } finally { setBusy(false); }
  }

  async function action(action: 'handoff' | 'resolve' | 'reopen' | 'delete') {
    setError('');
    try {
      await updateSupportThread(id, action);
      if (action === 'delete') { window.location.href = '/support'; return; }
      if (action === 'resolve') setStatus('resolved');
      if (action === 'reopen') setStatus('open');
      if (action === 'handoff') setStatus('handoff_draft');
      setNotice('Updated');
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not update issue.'); }
  }

  return (
    <div className="support-thread">
      <div className="support-thread-head">
        <div>
          <h1>{title}</h1>
          <p className="muted small">{status === 'resolved' ? 'Resolved' : status === 'handoff_draft' ? 'Human handoff prepared · not sent' : 'Klozdesk Support · AI assistant'}</p>
        </div>
        <div className="row">
          <button className="btn secondary" onClick={() => action(status === 'resolved' ? 'reopen' : 'resolve')} disabled={busy}>{status === 'resolved' ? 'Reopen' : 'Resolve'}</button>
          <button className="btn secondary" onClick={() => action('delete')} disabled={busy}>Delete</button>
        </div>
      </div>
      <div className="support-messages" aria-label="Support messages">
        {messages.length === 0 && <p className="muted">Tell us what happened, and what you were trying to do.</p>}
        {messages.map((m) => (
          <div key={m.id} className={`support-msg ${m.role}`}>
            <p className="muted small">{m.role === 'user' ? 'You' : 'Klozdesk Support · AI'}</p>
            <div className="support-msg-body">{m.parts.map((p, i) => p.type === 'text' ? <p key={i} style={{whiteSpace:'pre-wrap'}}>{p.text}</p> : p.type === 'tool-human_support' ? <p key={i} className="muted small">Human support handoff drafted: {p.input.reason}</p> : null)}</div>
          </div>
        ))}
        {busy && <p className="muted small">Looking into your issue…</p>}
        <div ref={bottom} />
      </div>
      <div className="support-compose">
        {error && <p className="error">{error}</p>}
        <div className="row" style={{justifyContent:'space-between'}}>
          <button className="btn secondary" onClick={() => action('handoff')} disabled={busy}>Ask a person</button>
          <span className="muted small">{notice || 'Saved to your account'}</span>
        </div>
        <textarea className="input" aria-label="Message support" placeholder="Tell us what’s happening. Leave out passwords and customer details." value={draft} onChange={(e) => setDraft(e.target.value)} maxLength={4000} disabled={busy || status === 'resolved'} />
        <div className="row" style={{justifyContent:'space-between'}}>
          <span className="muted small">{status === 'resolved' ? 'Reopen to continue' : 'AI can make mistakes. Never share credentials.'}</span>
          <button className="btn" onClick={send} disabled={busy || !draft.trim() || status === 'resolved'}>Send</button>
        </div>
        <details className="support-article"><summary>Email handoff draft</summary>
          <p className="muted small">Opening the draft does not send it.</p>
          <pre className="support-transcript">{supportTranscript(messages) || 'Describe your support issue here.'}</pre>
          <div className="row"><a className="btn" href={supportMailto(title, messages)}>Open email draft</a></div>
        </details>
      </div>
    </div>
  );
}
