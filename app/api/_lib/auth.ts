import { NextRequest } from 'next/server';
import { proxyJson } from './backend';

export type Me = {
  id: string;
  email: string;
  name: string;
  organizationId?: string;
  organizationName?: string;
  role?: string;
  jobTitle?: string;
  branch?: string;
  phone?: string;
  avatar?: string;
  preferences?: Record<string, unknown>;
  raw: unknown;
};

export function asObj(v: unknown): Record<string, unknown> { return v && typeof v === 'object' ? v as Record<string, unknown> : {}; }

function pickName(data: unknown) {
  const d = asObj(data);
  const u = asObj(d.user ?? d);
  const first = String(u.firstName || u.first_name || '');
  const last = String(u.lastName || u.last_name || '');
  const name = [first, last].filter(Boolean).join(' ').trim() || String(u.name || u.email || 'Klozdesk user');
  return name;
}

export function getSetCookies(res: Response) {
  const anyH = res.headers as Headers & { getSetCookie?: () => string[] };
  if (typeof anyH.getSetCookie === 'function') return anyH.getSetCookie();
  const single = res.headers.get('set-cookie');
  return single ? [single] : [];
}

export function cookiesToHeader(setCookies: string[]) {
  return setCookies.map(c => c.split(';')[0]).filter(Boolean).join('; ');
}

export function meFromData(data: unknown): Me | null {
  if (!data || typeof data !== 'object') return null;
  const d = asObj(data);
  const u = asObj(d.user ?? d);
  const org = asObj(d.organization ?? u.organization);
  const id = String(u.id || u.userId || '');
  if (!id) return null;
  return {
    id,
    email: String(u.email || ''),
    name: pickName(d),
    organizationId: String(org.id || u.organizationId || '') || undefined,
    organizationName: String(org.name || '') || undefined,
    role: String(u.role || '') || undefined,
    jobTitle: typeof u.jobTitle === 'string' && u.jobTitle ? u.jobTitle : undefined,
    branch: typeof u.branch === 'string' && u.branch ? u.branch : undefined,
    phone: typeof u.phone === 'string' && u.phone ? u.phone : undefined,
    avatar: typeof u.avatar === 'string' && u.avatar ? u.avatar : undefined,
    preferences: u.preferences && typeof u.preferences === 'object' && !Array.isArray(u.preferences) ? u.preferences as Record<string, unknown> : undefined,
    raw: data,
  };
}

export async function getAuth(req: NextRequest, opts: { extraCookie?: string; allowRefresh?: boolean } = {}): Promise<{ me: Me | null; refreshSetCookies: string[] }> {
  const headers: Record<string, string> = {};
  const cookie = opts.extraCookie !== undefined ? opts.extraCookie : (req.headers.get('cookie') || '');
  if (cookie) headers.cookie = cookie;
  const { res, data, refreshSetCookies } = await proxyJson(req, '/api/auth/me', { method: 'GET', headers }, { allowRefresh: opts.allowRefresh ?? true, cookie });
  if (!res.ok) return { me: null, refreshSetCookies };
  return { me: meFromData(data), refreshSetCookies };
}

export async function getMe(req: NextRequest, opts: { extraCookie?: string; allowRefresh?: boolean } = {}): Promise<Me | null> {
  const { me } = await getAuth(req, opts);
  return me;
}

export function splitName(name: string) {
  const clean = (name || '').trim();
  if (!clean) return { firstName: 'Klozdesk', lastName: 'User' };
  const parts = clean.split(/\s+/);
  if (parts.length === 1) return { firstName: parts[0], lastName: 'User' };
  return { firstName: parts[0], lastName: parts.slice(1).join(' ') };
}
