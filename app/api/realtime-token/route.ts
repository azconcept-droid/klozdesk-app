import { NextRequest } from 'next/server';
import { appendSetCookies, bad, forwardJson, messageFrom, proxyJson } from '../_lib/backend';
import { getAuth } from '../_lib/auth';

export async function GET(req: NextRequest) {
  const { me, refreshSetCookies } = await getAuth(req);
  if (!me) {
    const out = bad('Sign in to access realtime updates.', 401);
    appendSetCookies(refreshSetCookies, out, req);
    return out;
  }
  // Workspace scope is derived from the authenticated API session; the SPA workspaceId query is ignored.
  const { res, data } = await proxyJson(req, '/api/realtime-token', { method: 'GET' });
  if (!res.ok) {
    return forwardJson(req, res, { error: messageFrom(data, 'Could not issue a realtime token.') }, res.status, refreshSetCookies);
  }
  return forwardJson(req, res, data, res.status, refreshSetCookies);
}

export async function POST(req: NextRequest) { return GET(req); }
