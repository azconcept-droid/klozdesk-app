import { NextRequest, NextResponse } from 'next/server';
import { API_BASE } from '../../_lib/backend';

async function forward(req: NextRequest, method: string, body?: string) {
  const headers = new Headers();
  for (const name of ['content-type', 'accept', 'x-hub-signature-256', 'x-hub-signature']) {
    const value = req.headers.get(name);
    if (value) headers.set(name, value);
  }
  const res = await fetch(`${API_BASE}/api/webhooks/whatsapp${req.nextUrl.search}`, {
    method,
    headers,
    body,
    redirect: 'manual',
  });
  const text = await res.text();
  return new NextResponse(text, {
    status: res.status,
    headers: {
      'content-type': res.headers.get('content-type') || 'application/json',
      'cache-control': 'no-store',
    },
  });
}

export async function GET(req: NextRequest) {
  return forward(req, 'GET');
}

export async function POST(req: NextRequest) {
  return forward(req, 'POST', await req.text());
}
