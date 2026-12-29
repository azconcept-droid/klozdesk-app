import { NextRequest } from 'next/server';
import { bad, forwardJson, messageFrom, proxyJson, readJson } from '../_lib/backend';
import { getSetCookies, cookiesToHeader, meFromData, getMe } from '../_lib/auth';

export async function POST(req: NextRequest) {
  const body = await readJson<{ email?: string; password?: string }>(req);
  const email = String(body?.email || '').trim().toLowerCase();
  const password = String(body?.password || '');
  if (!email || !password) return bad('Email and password are required.');
  const { res, data } = await proxyJson(req, '/api/auth/login', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email, password }),
  }, { allowRefresh: false });
  if (!res.ok) return forwardJson(req, res, { error: messageFrom(data, 'Email or password is incorrect.') }, res.status);
  const cookies = getSetCookies(res);
  const me = meFromData(data) || await getMe(req, { extraCookie: cookiesToHeader(cookies), allowRefresh: false });
  return forwardJson(req, res, { name: me?.name || email, email: me?.email || email }, 200);
}
