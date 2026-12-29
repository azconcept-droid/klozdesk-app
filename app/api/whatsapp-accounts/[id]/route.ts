import { NextRequest } from 'next/server';
import { moduleProxy } from '../../_lib/module-proxy';

export async function GET(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  return moduleProxy(req, await ctx.params, { backendPath: '/api/whatsapp/accounts/:id', methods: ['GET'] });
}

export async function PATCH(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  return moduleProxy(req, await ctx.params, { backendPath: '/api/whatsapp/accounts/:id', methods: ['PATCH'] });
}

export async function DELETE(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  return moduleProxy(req, await ctx.params, { backendPath: '/api/whatsapp/accounts/:id', methods: ['DELETE'] });
}
