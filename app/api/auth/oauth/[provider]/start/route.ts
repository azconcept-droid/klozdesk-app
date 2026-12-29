import { NextRequest, NextResponse } from 'next/server';
import { API_BASE, bad } from '../../../../_lib/backend';

const SUPPORTED_PROVIDERS = new Set(['google', 'microsoft']);

export async function GET(req: NextRequest, ctx: { params: Promise<{ provider: string }> }) {
  const { provider } = await ctx.params;
  if (!SUPPORTED_PROVIDERS.has(provider)) return bad('Unsupported OAuth provider.', 400);

  const target = new URL(`${API_BASE}/api/auth/oauth/${provider}/start`);
  req.nextUrl.searchParams.forEach((value, key) => target.searchParams.set(key, value));

  return NextResponse.redirect(target);
}
