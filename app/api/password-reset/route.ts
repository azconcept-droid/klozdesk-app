import { NextRequest } from 'next/server';
import { bad, forwardJson, messageFrom, proxyJson, readJson } from '../_lib/backend';

export async function POST(req: NextRequest) {
  const body = await readJson<{ email?: string }>(req);
  const email = String(body?.email || '').trim().toLowerCase();
  if (!email) return bad('Email is required.');
  const { res, data } = await proxyJson(req, '/api/auth/password-reset', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email }),
  }, { allowRefresh: false });
  if (!res.ok) return forwardJson(req, res, { error: messageFrom(data, 'Could not send reset link.') }, res.status);
  // Keep the response generic so the client cannot probe which emails have accounts.
  return forwardJson(req, res, { ok: true }, res.status);
}
