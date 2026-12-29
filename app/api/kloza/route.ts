import { NextRequest } from 'next/server';
import { bad, forwardJson, messageFrom, proxyJson, readJson } from '../_lib/backend';
import { getAuth } from '../_lib/auth';

export async function POST(req: NextRequest) {
  const { me, refreshSetCookies } = await getAuth(req);
  if (!me) return bad('Sign in to use Kloza.', 401);
  const body = await readJson<Record<string, unknown>>(req);
  const message = String(body?.message || '').trim();
  if (!message) return bad('Ask a question first.');
  // Context is built server-side by the API from Postgres; client context/contextSummary is ignored.
  const payload = { message, history: Array.isArray(body?.history) ? body.history : undefined };
  const { res, data } = await proxyJson(req, '/api/kloza', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    return forwardJson(req, res, { error: messageFrom(data, 'Kloza could not answer right now.') }, res.status, refreshSetCookies);
  }
  return forwardJson(req, res, data, res.status, refreshSetCookies);
}
