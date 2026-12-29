import { NextRequest } from 'next/server';
import { bad, forwardJson, messageFrom, proxyJson, readJson, appendSetCookies } from '../_lib/backend';
import { getAuth } from '../_lib/auth';

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

export async function POST(req: NextRequest) {
  const { me, refreshSetCookies } = await getAuth(req);
  if (!me) return bad('Sign in to use suggestions.', 401);
  const body = await readJson<Record<string, unknown>>(req);
  const text = String(body?.text || '').trim();
  if (!text) return bad('Write or paste the conversation first.');

  // Enforce extract pause flag (Day 2 E2 guardrail).
  const wsRes = await proxyJson(req, '/api/workspace', { method: 'GET' });
  if (wsRes.res.ok) {
    const ws = asRecord(wsRes.data);
    const data = asRecord(ws.data);
    const settings = asRecord(data.settings);
    const agents = asRecord(settings.agents);
    if (agents.extract === false) {
      const out = bad('Extraction is paused in workspace settings.', 409);
      appendSetCookies(refreshSetCookies, out, req);
      return out;
    }
  }

  const payload = {
    text,
    fields: Array.isArray(body?.fields) ? body.fields : undefined,
    currency: typeof body?.currency === 'string' ? body.currency : undefined,
  };
  const { res, data } = await proxyJson(req, '/api/suggest', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    return forwardJson(req, res, { error: messageFrom(data, 'Could not generate suggestions.') }, res.status, refreshSetCookies);
  }
  return forwardJson(req, res, data, res.status, refreshSetCookies);
}
