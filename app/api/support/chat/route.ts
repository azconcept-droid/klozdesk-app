import { NextRequest } from 'next/server';
import { bad, appendSetCookies } from '../../_lib/backend';
import { getAuth } from '../../_lib/auth';
export async function POST(req: NextRequest) {
  const { me, refreshSetCookies } = await getAuth(req);
  if (!me) return bad('Sign in to use support.', 401);
  const out = bad('Support chat is not connected to this backend yet. Use the email handoff.', 501);
  appendSetCookies(refreshSetCookies, out, req); return out;
}
