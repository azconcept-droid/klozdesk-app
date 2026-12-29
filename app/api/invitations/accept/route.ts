import { NextRequest } from 'next/server';
import { bad, forwardJson, messageFrom, proxyJson, readJson } from '../../_lib/backend';
import { meFromData } from '../../_lib/auth';
import { normalizeWhatsAppPhone } from '../../../../src/lib/klozdesk-whatsapp';

export async function POST(req: NextRequest) {
  const body = await readJson<{
    token?: string;
    firstName?: string;
    lastName?: string;
    password?: string;
    whatsappNumber?: string;
  }>(req);

  const token = String(body?.token || '').trim();
  const firstName = String(body?.firstName || '').trim();
  const lastName = String(body?.lastName || '').trim();
  const password = String(body?.password || '');
  const whatsappNumberRaw = body?.whatsappNumber === undefined || body?.whatsappNumber === null
    ? undefined
    : String(body.whatsappNumber);
  const whatsappNumber = whatsappNumberRaw === undefined ? undefined : normalizeWhatsAppPhone(whatsappNumberRaw);

  if (!/^[a-f0-9]{64}$/i.test(token)) {
    return bad('Invitation is invalid or expired', 404);
  }
  if (!firstName || !lastName) {
    return bad('Enter your first and last name.');
  }
  if (whatsappNumberRaw === undefined || !whatsappNumber) {
    return bad('Enter a valid WhatsApp number.');
  }
  if (password.length < 8) {
    return bad('Password must be at least 8 characters.');
  }

  const { res, data } = await proxyJson(
    req,
    '/api/invitations/accept',
    {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        token,
        firstName,
        lastName,
        password,
        ...(whatsappNumber ? { whatsappNumber } : {}),
      }),
    },
    { allowRefresh: false },
  );

  if (!res.ok) {
    return forwardJson(req, res, { error: messageFrom(data, 'Invitation could not be accepted.') }, res.status);
  }

  const me = meFromData(data);
  return forwardJson(
    req,
    res,
    { ok: true, name: me?.name || `${firstName} ${lastName}`.trim(), email: me?.email || '' },
    200,
  );
}
