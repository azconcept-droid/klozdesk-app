import { NextRequest } from 'next/server';
import { bad, proxyJson, messageFrom, forwardJson } from '../_lib/backend';
import { getAuth } from '../_lib/auth';
export async function GET(req: NextRequest) {
  const { me, refreshSetCookies } = await getAuth(req);
  if (!me) return bad('Sign in to access your workspace.', 401);
  const { res, data } = await proxyJson(req, '/api/export', { method: 'GET' });
  if (!res.ok) {
    return forwardJson(req, res, { error: messageFrom(data, 'Could not export the workspace.') }, res.status, refreshSetCookies);
  }
  return forwardJson(req, res, data, res.status, refreshSetCookies);
}
