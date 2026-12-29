import { NextRequest } from 'next/server';
import { bad, json, proxyJson, readJson, messageFrom, forwardJson, appendSetCookies } from '../_lib/backend';
import { getAuth } from '../_lib/auth';

// Explicit backend -> SPA role map. ADMIN is platform-level only and is not a
// selectable workspace role; there is deliberately no implicit fallback here.
const BACKEND_TO_SPA_ROLE: Record<string, string> = {
  OWNER: 'owner',
  MANAGER: 'manager',
  FINANCE: 'finance',
  FIELD_REP: 'field_rep',
  TECH_LEAD: 'tech_lead',
  SALES_REP: 'sales_rep',
  ADMIN: 'admin',
};

// Explicit SPA -> backend role map for workspace invites.
const SPA_TO_BACKEND_ROLE: Record<string, string> = {
  owner: 'OWNER',
  manager: 'MANAGER',
  finance: 'FINANCE',
  field_rep: 'FIELD_REP',
  tech_lead: 'TECH_LEAD',
  sales_rep: 'SALES_REP',
  rep: 'SALES_REP', // legacy alias from previously saved state; never emitted
};

function mapRole(role: string | undefined) {
  const key = String(role || '').toUpperCase();
  const mapped = BACKEND_TO_SPA_ROLE[key];
  if (!mapped) throw new Error(`Unsupported backend role: ${String(role)}`);
  return mapped;
}

function toBackendRole(role: string | undefined) {
  const key = String(role || '').toLowerCase();
  const mapped = SPA_TO_BACKEND_ROLE[key];
  // ADMIN is intentionally absent: it must never be assigned via workspace invite.
  if (!mapped) return '';
  return mapped;
}

export async function GET(req: NextRequest) {
  const { me, refreshSetCookies } = await getAuth(req);
  if (!me) return bad('Sign in to access your workspace.', 401);
  const [usersRes, invRes, inboxRes] = await Promise.all([
    proxyJson(req, '/api/users', { method: 'GET' }),
    proxyJson(req, '/api/invitations', { method: 'GET' }),
    proxyJson(req, '/api/invitations/inbox', { method: 'GET' }),
  ]);
  const asArr = (v: unknown): Record<string, unknown>[] => {
    if (Array.isArray(v)) return v as Record<string, unknown>[];
    const o = v && typeof v === 'object' ? v as Record<string, unknown> : {};
    if (Array.isArray(o.items)) return o.items as Record<string, unknown>[];
    if (Array.isArray(o.data)) return o.data as Record<string, unknown>[];
    return [];
  };
  const users = asArr(usersRes.data);
  const invitations = asArr(invRes.data);
  const inbox = asArr(inboxRes.data).map((inv) => ({
    id: String(inv.id || ''),
    email: String(inv.email || ''),
    role: mapRole(String(inv.role || '')),
    workspace_id: String(inv.organizationId || ''),
    workspace_name: String(inv.organizationName || 'Klozdesk workspace'),
    expires_at: String(inv.expiresAt || ''),
  }));
  const members = users.filter((u) => String(u.id) !== me.id).map((u) => ({
    user_id: String(u.id || ''),
    name: [u.firstName, u.lastName].filter(Boolean).join(' ') || String(u.email || ''),
    email: String(u.email || ''),
    role: mapRole(String(u.role || '')),
  }));
  const pending = invitations.filter((i) => String(i.status || '').toLowerCase() === 'pending').map((i) => ({
    id: String(i.id || ''),
    email: String(i.email || ''),
    role: mapRole(String(i.role || '')),
    expires_at: String(i.expiresAt || i.expires_at || new Date(Date.now() + 7 * 86400000).toISOString()),
  }));
  const workspaceId = me.organizationId || me.id;
  const out = json({
    workspaceId, role: mapRole(me.role),
    workspaces: [{ workspace_id: workspaceId, name: me.organizationName || `${me.name} workspace`, role: mapRole(me.role) }],
    members, invitations: pending, inbox,
  });
  appendSetCookies(refreshSetCookies, out, req); return out;
}

export async function POST(req: NextRequest) {
  const { me, refreshSetCookies } = await getAuth(req);
  if (!me) return bad('Sign in to access your workspace.', 401);
  const body = await readJson<Record<string, unknown>>(req);
  const action = body?.action;
  if (action === 'invite' || action === 'invite_batch') {
    const emails: string[] = action === 'invite_batch' ? ((Array.isArray(body?.emails) ? body.emails : []) as string[]) : [String(body?.email || '')];
    const role = toBackendRole(String(body?.role || ''));
    if (!role) return bad('Unsupported workspace role.', 400);
    const results: unknown[] = [];
    const deliveries: { configured: boolean; sentCount: number; failedCount: number; note?: string; failedEmails?: string[]; error?: string }[] = [];
    for (const email of emails.filter(Boolean)) {
      const { res, data } = await proxyJson(req, '/api/invitations', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email, role }) });
      if (!res.ok) return forwardJson(req, res, { error: messageFrom(data, `Could not invite ${email}.`) }, res.status, refreshSetCookies);
      results.push(data);
      const ed = (data as Record<string, unknown> | undefined)?.emailDelivery;
      if (ed && typeof ed === 'object') {
        deliveries.push(ed as { configured: boolean; sentCount: number; failedCount: number; note?: string; failedEmails?: string[]; error?: string });
      }
    }
    const configured = deliveries.length > 0 && deliveries.every((d) => d.configured);
    const sentCount = deliveries.reduce((s, d) => s + d.sentCount, 0);
    const failedCount = deliveries.reduce((s, d) => s + d.failedCount, 0);
    const failedEmails = deliveries.flatMap((d) => d.failedEmails || []);
    const error = deliveries.find((d) => d.error)?.error;
    const out = json({
      ok: true,
      invited: results.length,
      emailDelivery: {
        configured,
        sentCount,
        failedCount,
        ...(failedEmails.length ? { failedEmails } : {}),
        ...(error ? { error } : {}),
      },
    });
    appendSetCookies(refreshSetCookies, out, req); return out;
  }
  if (action === 'revoke') {
    const { res, data } = await proxyJson(req, `/api/invitations/${encodeURIComponent(String(body?.invitationId || ''))}`, { method: 'DELETE' });
    if (!res.ok) return forwardJson(req, res, { error: messageFrom(data, 'Could not revoke invitation.') }, res.status, refreshSetCookies);
    const out = json({ ok: true }); appendSetCookies(refreshSetCookies, out, req); return out;
  }
  if (action === 'remove') {
    const { res, data } = await proxyJson(req, `/api/users/${encodeURIComponent(String(body?.userId || ''))}`, { method: 'DELETE' });
    if (!res.ok) return forwardJson(req, res, { error: messageFrom(data, 'Could not remove member.') }, res.status, refreshSetCookies);
    const out = json({ ok: true }); appendSetCookies(refreshSetCookies, out, req); return out;
  }
  if (action === 'accept') {
    const code = String(body?.code || '');
    if (!/^[a-f0-9]{64}$/i.test(code)) return bad('Invalid invitation code.', 400);
    const { res, data } = await proxyJson(req, '/api/invitations/accept', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ token: code }),
    }, { allowRefresh: false });
    if (!res.ok) return forwardJson(req, res, { error: messageFrom(data, 'Invitation unavailable. Check the code, account email, or ask the owner for a new invitation.') }, res.status, refreshSetCookies);
    return forwardJson(req, res, { ok: true, action }, res.status, refreshSetCookies);
  }
  if (action === 'accept_inbox' || action === 'decline_inbox') {
    const id = String(body?.invitationId || '');
    if (!id) return bad('Invalid invitation.', 400);
    const suffix = action === 'accept_inbox' ? 'accept' : 'decline';
    const { res, data } = await proxyJson(req, `/api/invitations/inbox/${encodeURIComponent(id)}/${suffix}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: '{}',
    });
    if (!res.ok) return forwardJson(req, res, { error: messageFrom(data, 'Invitation unavailable or you do not have permission.') }, res.status, refreshSetCookies);
    return forwardJson(req, res, { ok: true, action }, res.status, refreshSetCookies);
  }
  return bad('Unsupported team action.', 400);
}
