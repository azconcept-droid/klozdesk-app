import { NextRequest } from 'next/server';
import { moduleProxy } from '../../_lib/module-proxy';

export async function GET(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  return moduleProxy(req, await ctx.params, { backendPath: '/api/audit/:id', methods: ['GET'] });
}
