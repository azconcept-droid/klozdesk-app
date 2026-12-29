import { NextRequest } from 'next/server';
import { bad, forwardJson, messageFrom, proxyJson, readJson } from '../_lib/backend';
import { meFromData } from '../_lib/auth';

export async function POST(req: NextRequest) {
  const body = await readJson<{ token?: string; password?: string }>(req);
  const token = String(body?.token || '');
  const password = String(body?.password || '');
  if (!token || !password) return bad('This reset link is invalid or has expired. Request a new one.');
  const { res, data } = await proxyJson(req, '/api/auth/password-update', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ token, password }),
  }, { allowRefresh: false });
  if (!res.ok) return forwardJson(req, res, { error: messageFrom(data, 'Could not update password.') }, res.status);
  const me = meFromData(data);
  return forwardJson(req, res, { name: me?.name || '', email: me?.email || '' }, res.status);
}
