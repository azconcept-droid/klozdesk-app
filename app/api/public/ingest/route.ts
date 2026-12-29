import { NextRequest } from 'next/server';
import { bad, forwardJson, messageFrom, proxyJson } from '../../_lib/backend';

const MAX_BYTES = 24 * 1024;

export async function POST(req: NextRequest) {
  const auth = req.headers.get('authorization') || '';
  if (!/^Bearer\s+.+/i.test(auth)) return bad('Missing Bearer intake key.', 401);
  const raw = await req.text().catch(() => '');
  if (Buffer.byteLength(raw || '', 'utf8') > MAX_BYTES) return bad('Intake payload is too large.', 413);
  let body: unknown = null;
  try { body = raw ? JSON.parse(raw) : null; } catch { body = null; }
  if (!body || typeof body !== 'object' || Array.isArray(body)) return bad('Invalid intake payload.');
  const rec = body as Record<string, unknown>;
  const consent = rec.consent === true || rec.consentAccepted === true;
  if (!consent) return bad('Capture consent is required.', 400);

  const { res, data } = await proxyJson(req, '/api/public/ingest', {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: auth },
    body: JSON.stringify(body),
  }, { allowRefresh: false, cookie: null });
  if (!res.ok) {
    return forwardJson(req, res, { error: messageFrom(data, 'Could not accept intake event.') }, res.status);
  }
  return forwardJson(req, res, data, res.status);
}
