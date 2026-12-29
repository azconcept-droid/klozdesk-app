import { NextRequest } from 'next/server';
import { appendSetCookies, bad, forwardJson, messageFrom, proxyJson } from '../_lib/backend';
import { getAuth } from '../_lib/auth';

export async function GET(req: NextRequest) {
  const { me, refreshSetCookies } = await getAuth(req);
  if (!me) {
    const out = bad('Sign in to access your dashboard.', 401);
    appendSetCookies(refreshSetCookies, out, req);
    return out;
  }

  const { res, data } = await proxyJson(req, '/api/dashboard', { method: 'GET' });
  if (!res.ok) {
    return forwardJson(req, res, { error: messageFrom(data, 'Could not load dashboard.') }, res.status, refreshSetCookies);
  }
  return forwardJson(req, res, data, res.status, refreshSetCookies);
}
