import { NextRequest } from 'next/server';
import { bad, forwardJson, messageFrom, proxyJson, readJson } from '../_lib/backend';
import { getSetCookies, cookiesToHeader, meFromData, getMe, splitName } from '../_lib/auth';

export async function POST(req: NextRequest) {
  const body = await readJson<{ name?: string; email?: string; password?: string }>(req);
  const name = String(body?.name || '').trim();
  const email = String(body?.email || '').trim().toLowerCase();
  const password = String(body?.password || '');
  if (!email || !password) return bad('Email and password are required.');
  const { firstName, lastName } = splitName(name || email);
  // Backend requires organizationName; use firstName as requested.
  const payload = { email, password, firstName, lastName, organizationName: firstName };
  const { res, data } = await proxyJson(req, '/api/auth/register', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(payload),
  }, { allowRefresh: false });
  if (!res.ok) return forwardJson(req, res, { error: messageFrom(data, 'Could not create account.') }, res.status);
  const cookies = getSetCookies(res);
  const me = meFromData(data) || await getMe(req, { extraCookie: cookiesToHeader(cookies), allowRefresh: false });
  return forwardJson(req, res, { name: me?.name || name || email, email: me?.email || email }, 200);
}
