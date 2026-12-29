import { NextRequest } from 'next/server';
import { bad } from '../../../../_lib/backend';
import { getMe } from '../../../../_lib/auth';

export async function POST(req: NextRequest, _ctx: { params: Promise<{ id: string }> }) {
  void _ctx;
  const me = await getMe(req);
  if (!me) return bad('Sign in to manage support.', 401);
  return bad('Support thread actions are not connected to this backend yet.', 501);
}
