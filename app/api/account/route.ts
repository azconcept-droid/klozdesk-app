import { NextRequest } from 'next/server';
import { bad, json, proxyJson, readJson, messageFrom, forwardJson, appendSetCookies } from '../_lib/backend';
import { getAuth } from '../_lib/auth';

const DEFAULT_PREFS = { notifications: { approvals: true, followups: true, agentErrors: true } };

function normalizePrefs(value: unknown): Record<string, unknown> {
  const raw = value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {};
  const rawNotifications = raw.notifications && typeof raw.notifications === 'object' && !Array.isArray(raw.notifications)
    ? raw.notifications as Record<string, unknown>
    : {};
  return {
    ...DEFAULT_PREFS,
    ...raw,
    notifications: {
      ...DEFAULT_PREFS.notifications,
      ...rawNotifications,
    },
  };
}

function localAccount(me: NonNullable<Awaited<ReturnType<typeof getAuth>>['me']>) {
  return {
    name: me.name, email: me.email, preferences: normalizePrefs(me.preferences),
    session: { id: 'current' },
    closure: { revision: 0, ownedWorkspace: { id: me.organizationId || me.id, name: me.organizationName || `${me.name} workspace` } },
    jobTitle: me.jobTitle,
    branch: me.branch,
    phone: me.phone,
    avatar: me.avatar,
  };
}

export async function GET(req: NextRequest) {
  const { me, refreshSetCookies } = await getAuth(req);
  if (!me) return bad('Sign in to access your account.', 401);
  // The API owns the canonical account payload (role, real closure revision,
  // preferences, session hash). Fall back to the session projection only if
  // that endpoint is unreachable so settings still render.
  const { res, data, refreshSetCookies: refreshed } = await proxyJson(req, '/api/account', { method: 'GET' });
  const out = res.ok && data && typeof data === 'object'
    ? json(data)
    : json(localAccount(me));
  appendSetCookies([...refreshSetCookies, ...refreshed], out, req);
  return out;
}

export async function POST(req: NextRequest) {
  const { me, refreshSetCookies } = await getAuth(req);
  if (!me) return bad('Sign in to access your account.', 401);
  const body = await readJson<Record<string, unknown>>(req);
  const action = body?.action;
  if (action === 'profile') {
    const name = String(body?.name || '').trim();
    const [firstName, ...rest] = name.split(/\s+/);
    const payload: Record<string, string> = { firstName: firstName || name, lastName: rest.join(' ') || 'User' };
    // Add profile fields if present (A5: jobTitle, branch, phone, avatar)
    if (body?.jobTitle !== undefined) payload.jobTitle = String(body.jobTitle);
    if (body?.branch !== undefined) payload.branch = String(body.branch);
    if (body?.phone !== undefined) payload.phone = String(body.phone);
    if (body?.avatar !== undefined) payload.avatar = String(body.avatar);
    const { res, data } = await proxyJson(req, '/api/users/me', { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify(payload) });
    if (!res.ok) return forwardJson(req, res, { error: messageFrom(data, 'Could not update profile on backend yet.') }, res.status, refreshSetCookies);
    const out = json({ ok: true }); appendSetCookies(refreshSetCookies, out, req); return out;
  }
  if (action === 'preferences') {
    const preferences = body?.preferences;
    if (!preferences || typeof preferences !== 'object' || Array.isArray(preferences)) return bad('Preferences payload is required.');
    const { res, data } = await proxyJson(req, '/api/users/me', { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ preferences }) });
    if (!res.ok) return forwardJson(req, res, { error: messageFrom(data, 'Could not update preferences.') }, res.status, refreshSetCookies);
    const prefSource = data && typeof data === 'object' && !Array.isArray(data) && 'preferences' in (data as Record<string, unknown>)
      ? (data as Record<string, unknown>).preferences
      : preferences;
    const out = json({ ok: true, preferences: normalizePrefs(prefSource) });
    appendSetCookies(refreshSetCookies, out, req); return out;
  }
  if (action === 'password' || action === 'signOutOthers' || action === 'deleteAccount') {
    // Forward only the fields the API DTO accepts (whitelist forbids extras).
    const payload: Record<string, unknown> = { action };
    if (body?.currentPassword !== undefined) payload.currentPassword = body.currentPassword;
    if (body?.newPassword !== undefined) payload.newPassword = body.newPassword;
    if (body?.password !== undefined) payload.password = body.password;
    if (body?.confirmation !== undefined) payload.confirmation = body.confirmation;
    if (body?.deleteOwnedWorkspace !== undefined) payload.deleteOwnedWorkspace = body.deleteOwnedWorkspace;
    const { res, data } = await proxyJson(req, '/api/account', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      return forwardJson(req, res, { error: messageFrom(data, 'Could not complete the account action.') }, res.status, refreshSetCookies);
    }
    // Delete-account clears auth cookies on the API response; forward them.
    return forwardJson(req, res, data, res.status, refreshSetCookies);
  }
  return bad('Unsupported account action.', 400);
}
