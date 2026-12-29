import { NextRequest } from 'next/server';
import { bad, forwardJson, mergeCookieHeader, messageFrom, proxyJson, readJson } from '../_lib/backend';
import { getAuth } from '../_lib/auth';

const COMMAND_KEYS = new Set(['action', 'revision', 'name', 'email', 'plan', 'cycle', 'method']);

export async function GET(req: NextRequest) {
  const { me, refreshSetCookies } = await getAuth(req);
  if (!me) return bad('Sign in to access billing.', 401);
  // Tenant always comes from the backend JWT; ignore any client workspaceId query.
  const cookie = refreshSetCookies.length
    ? mergeCookieHeader(req.headers.get('cookie'), refreshSetCookies)
    : undefined;
  const { res, data } = await proxyJson(req, '/api/billing', { method: 'GET' }, { cookie });
  if (!res.ok) {
    return forwardJson(req, res, { error: messageFrom(data, 'Billing could not be loaded.') }, res.status, refreshSetCookies);
  }
  return forwardJson(req, res, data, res.status, refreshSetCookies);
}

export async function POST(req: NextRequest) {
  const { me, refreshSetCookies } = await getAuth(req);
  if (!me) return bad('Sign in to access billing.', 401);
  const incoming = await readJson<Record<string, unknown>>(req);
  if (!incoming || typeof incoming !== 'object' || Array.isArray(incoming)) {
    return bad('Invalid billing command.');
  }
  // Allowlist command fields so client-supplied workspaceId can never select a tenant.
  const body: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(incoming)) {
    if (COMMAND_KEYS.has(key)) body[key] = value;
  }
  const cookie = refreshSetCookies.length
    ? mergeCookieHeader(req.headers.get('cookie'), refreshSetCookies)
    : undefined;
  const { res, data } = await proxyJson(req, '/api/billing', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  }, { cookie });
  if (!res.ok) {
    return forwardJson(req, res, { error: messageFrom(data, 'Billing could not be saved.') }, res.status, refreshSetCookies);
  }
  return forwardJson(req, res, data, res.status, refreshSetCookies);
}
