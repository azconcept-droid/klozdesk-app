import { NextRequest } from 'next/server';
import { bad, json, appendSetCookies } from '../../_lib/backend';
import { getAuth } from '../../_lib/auth';
export async function GET(req: NextRequest) {
  const { me, refreshSetCookies } = await getAuth(req);
  if (!me) return json({ signedIn: false, threads: [] });
  const out = json({ signedIn: true, threads: [], _placeholder: true });
  appendSetCookies(refreshSetCookies, out, req); return out;
}
export async function POST(req: NextRequest) {
  const { me, refreshSetCookies } = await getAuth(req);
  if (!me) return bad('Sign in to start a support conversation.', 401);
  const out = bad('Support threads are not connected to this backend yet.', 501);
  appendSetCookies(refreshSetCookies, out, req); return out;
}
