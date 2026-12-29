import { NextRequest } from 'next/server';
import { bad, forwardJson, messageFrom, proxyJson, readJson } from '../_lib/backend';
import { getAuth } from '../_lib/auth';

export async function POST(req: NextRequest) {
  const { me, refreshSetCookies } = await getAuth(req);
  if (!me) return bad('Sign in to test ERP webhooks.', 401);
  const body = await readJson<Record<string, unknown>>(req);
  if (!body || typeof body !== 'object') return bad('Invalid request.');
  const { res, data } = await proxyJson(req, '/api/erp-webhook-test', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    return forwardJson(req, res, data ?? { error: messageFrom(data, 'Could not send test webhook.') }, res.status, refreshSetCookies);
  }
  return forwardJson(req, res, data, res.status, refreshSetCookies);
}
