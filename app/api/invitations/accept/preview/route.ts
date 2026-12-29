import { NextRequest } from 'next/server';
import { bad, forwardJson, messageFrom, proxyJson } from '../../../_lib/backend';

export async function GET(req: NextRequest) {
  const token = String(req.nextUrl.searchParams.get('token') || '').trim();
  if (!/^[a-f0-9]{64}$/i.test(token)) {
    return bad('Invitation is invalid or expired', 404);
  }

  const { res, data } = await proxyJson(
    req,
    `/api/invitations/accept/preview?token=${encodeURIComponent(token)}`,
    { method: 'GET' },
    { allowRefresh: false },
  );

  if (!res.ok) {
    return forwardJson(req, res, { error: messageFrom(data, 'Invitation is invalid or expired') }, res.status);
  }

  return forwardJson(req, res, data, 200);
}
