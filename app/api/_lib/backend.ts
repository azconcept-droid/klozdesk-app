import { NextRequest, NextResponse } from 'next/server';

export const API_BASE = (process.env.API_BASE_URL || process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:3001').replace(/\/$/, '');

export function json(data: unknown, status = 200, headers: HeadersInit = {}) {
  return NextResponse.json(data, { status, headers: { 'Cache-Control': 'no-store', ...headers } });
}

export function bad(message: string, status = 400, extra: Record<string, unknown> = {}) {
  return json({ error: message, ...extra }, status);
}

export async function readJson<T = unknown>(req: NextRequest): Promise<T | null> {
  try { return await req.json() as T; } catch { return null; }
}

export function cookieValue(cookieHeader: string | null, name: string) {
  if (!cookieHeader) return '';
  const m = cookieHeader.match(new RegExp('(?:^|;\\s*)' + name.replace(/[.*+?^${}()|[\\]\\]/g, '\\$&') + '=([^;]+)'));
  return m ? decodeURIComponent(m[1]) : '';
}

export function mergeCookieHeader(original: string | null, setCookies: string[]) {
  const jar = new Map<string, string>();
  for (const part of (original || '').split(';')) {
    const i = part.indexOf('=');
    if (i > 0) jar.set(part.slice(0, i).trim(), part.slice(i + 1).trim());
  }
  for (const sc of setCookies) {
    const first = sc.split(';')[0];
    const i = first.indexOf('=');
    if (i > 0) jar.set(first.slice(0, i).trim(), first.slice(i + 1).trim());
  }
  return [...jar.entries()].map(([k, v]) => `${k}=${v}`).join('; ');
}

export function getSetCookies(res: Response) {
  const anyH = res.headers as Headers & { getSetCookie?: () => string[] };
  if (typeof anyH.getSetCookie === 'function') return anyH.getSetCookie();
  const single = res.headers.get('set-cookie');
  return single ? [single] : [];
}

function rewriteSetCookie(value: string, req: NextRequest) {
  const secureReq = req.nextUrl.protocol === 'https:';
  let out = value.replace(/;\s*Domain=[^;]*/ig, '');
  // For local HTTP dev browsers reject SameSite=None without Secure.
  if (!secureReq) {
    out = out.replace(/;\s*Secure/ig, '');
    out = out.replace(/;\s*SameSite=None/ig, '; SameSite=Lax');
  }
  if (!/;\s*Path=/i.test(out)) out += '; Path=/';
  return out;
}

export function copySetCookies(from: Response, to: NextResponse, req: NextRequest) {
  const cookies = getSetCookies(from);
  for (const c of cookies) to.headers.append('set-cookie', rewriteSetCookie(c, req));
}

export function appendSetCookies(cookies: string[], to: NextResponse, req: NextRequest) {
  for (const c of cookies) to.headers.append('set-cookie', rewriteSetCookie(c, req));
}

function buildHeaders(req: NextRequest, init: RequestInit, cookieOverride?: string | null) {
  const headers = new Headers(init.headers || {});
  const cookie = cookieOverride !== undefined ? cookieOverride : req.headers.get('cookie');
  if (cookie) headers.set('cookie', cookie);
  const ct = req.headers.get('content-type');
  if (ct && !headers.has('content-type')) headers.set('content-type', ct);
  const accept = req.headers.get('accept');
  if (accept && !headers.has('accept')) headers.set('accept', accept);
  const method = String(init.method || req.method || 'GET').toUpperCase();
  const unsafe = !['GET', 'HEAD', 'OPTIONS'].includes(method);
  const csrf = headers.get('x-csrf-token') || req.headers.get('x-csrf-token') || (unsafe ? cookieValue(cookie, 'klozdesk_csrf') : '');
  if (csrf && !headers.has('x-csrf-token')) headers.set('x-csrf-token', csrf);
  return headers;
}

export async function proxy(req: NextRequest, path: string, init: RequestInit = {}, cookieOverride?: string | null) {
  const url = `${API_BASE}${path}`;
  const headers = buildHeaders(req, init, cookieOverride);
  return fetch(url, { ...init, headers, redirect: 'manual' });
}

async function refreshSession(cookie: string | null) {
  if (!cookie || (!cookieValue(cookie, 'klozdesk_refresh') && !cookieValue(cookie, 'refresh_token'))) return null;
  const csrf = cookieValue(cookie, 'klozdesk_csrf');
  const headers: Record<string, string> = { 'content-type': 'application/json', cookie };
  if (csrf) headers['x-csrf-token'] = csrf;
  const res = await fetch(`${API_BASE}/api/auth/refresh`, { method: 'POST', headers, body: JSON.stringify({}), redirect: 'manual' });
  if (!res.ok) return null;
  const setCookies = getSetCookies(res);
  if (!setCookies.length) return null;
  return { res, setCookies, cookie: mergeCookieHeader(cookie, setCookies) };
}

export async function proxyJson(req: NextRequest, path: string, init: RequestInit = {}, opts: { allowRefresh?: boolean; cookie?: string | null } = {}) {
  const activeCookie = opts.cookie !== undefined ? opts.cookie : req.headers.get('cookie');
  let res = await proxy(req, path, init, opts.cookie);
  let refreshSetCookies: string[] = [];
  const allowRefresh = opts.allowRefresh !== false;
  if (res.status === 401 && allowRefresh && !path.startsWith('/api/auth/refresh') && !path.startsWith('/api/auth/login') && !path.startsWith('/api/auth/register')) {
    const refreshed = await refreshSession(activeCookie);
    if (refreshed) {
      refreshSetCookies = refreshed.setCookies;
      res = await proxy(req, path, init, refreshed.cookie);
    }
  }
  const text = await res.text();
  let data: unknown = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = text; }
  return { res, data, text, refreshSetCookies };
}

export function forwardJson(req: NextRequest, res: Response, data: unknown, status = res.status, extraSetCookies: string[] = []) {
  const out = NextResponse.json(data, { status, headers: { 'Cache-Control': 'no-store' } });
  copySetCookies(res, out, req);
  appendSetCookies(extraSetCookies, out, req);
  return out;
}

export function messageFrom(data: unknown, fallback: string) {
  if (data && typeof data === 'object') {
    const m = (data as { message?: unknown; error?: unknown }).message ?? (data as { error?: unknown }).error;
    if (typeof m === 'string') return m;
    if (Array.isArray(m)) return m.filter(x => typeof x === 'string').join(', ') || fallback;
  }
  if (typeof data === 'string' && data) return data;
  return fallback;
}
