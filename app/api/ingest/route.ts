import { NextRequest } from 'next/server';
import { bad, forwardJson, messageFrom, proxyJson, readJson } from '../_lib/backend';
import { getAuth } from '../_lib/auth';

export async function GET(req: NextRequest) {
  const { me, refreshSetCookies } = await getAuth(req);
  if (!me) return bad('Sign in to access intake.', 401);
  const { res, data } = await proxyJson(req, '/api/ingest', { method: 'GET' });
  if (!res.ok) {
    return forwardJson(req, res, { error: messageFrom(data, 'Could not load intake events.') }, res.status, refreshSetCookies);
  }
  return forwardJson(req, res, data, res.status, refreshSetCookies);
}

export async function POST(req: NextRequest) {
  const { me, refreshSetCookies } = await getAuth(req);
  if (!me) return bad('Sign in to access intake.', 401);
  const body = await readJson<Record<string, unknown>>(req);
  const { res, data } = await proxyJson(req, '/api/ingest', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body ?? {}),
  });
  if (!res.ok) {
    return forwardJson(req, res, { error: messageFrom(data, 'Could not complete intake action.') }, res.status, refreshSetCookies);
  }
  return forwardJson(req, res, data, res.status, refreshSetCookies);
}
