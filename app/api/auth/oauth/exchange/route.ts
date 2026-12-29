import { NextRequest } from 'next/server';
import { bad, forwardJson, messageFrom, proxyJson, readJson } from '../../../_lib/backend';
import { meFromData } from '../../../_lib/auth';

export async function POST(req: NextRequest) {
  const body = await readJson<{ code?: string }>(req);
  const code = String(body?.code || '').trim();
  if (!code) return bad('OAuth sign-in code is required.');

  const { res, data } = await proxyJson(req, '/api/auth/oauth/exchange', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ code }),
  }, { allowRefresh: false });

  if (!res.ok) {
    return forwardJson(req, res, { error: messageFrom(data, 'OAuth sign-in failed. Please try again.') }, res.status);
  }

  const me = meFromData(data);
  return forwardJson(req, res, { name: me?.name || '', email: me?.email || '' }, res.status);
}
