import { NextRequest, NextResponse } from 'next/server';
import { copySetCookies, proxyJson, readJson } from '../_lib/backend';

function clearCookies(out: NextResponse, req: NextRequest) {
  const secure = req.nextUrl.protocol === 'https:';
  const attrs = `Path=/; HttpOnly; SameSite=${secure ? 'None' : 'Lax'}${secure ? '; Secure' : ''}; Max-Age=0`;
  for (const name of ['klozdesk_access', 'klozdesk_refresh', 'klozdesk_csrf', 'kd_access', 'kd_refresh', 'access_token', 'refresh_token', 'klozdesk', 'session']) {
    out.headers.append('set-cookie', `${name}=; ${attrs}`);
  }
}

export async function POST(req: NextRequest) {
  const body = await readJson<{ refreshToken?: string }>(req);
  // Best effort: forward to backend logout; clear local cookies regardless.
  const { res } = await proxyJson(req, '/api/auth/logout', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body?.refreshToken ? { refreshToken: body.refreshToken } : {}),
  }, { allowRefresh: false }).catch(() => ({ res: new Response(null, { status: 204 }) as Response }));
  const out = NextResponse.json({ ok: true }, { status: 200, headers: { 'Cache-Control': 'no-store' } });
  copySetCookies(res, out, req);
  clearCookies(out, req);
  return out;
}
