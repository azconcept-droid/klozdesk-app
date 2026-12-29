import { NextRequest } from 'next/server';
import { bad } from '../../../_lib/backend';
import { getMe } from '../../../_lib/auth';

export async function GET(req: NextRequest, _ctx: { params: Promise<{ id: string }> }) {
  void _ctx;
  const me = await getMe(req);
  if (!me) return bad('Sign in to read your support conversation.', 401);
  return bad('Support threads are not connected to this backend yet.', 501);
}
