import { NextRequest } from 'next/server';
import { bad, json, proxyJson, readJson, messageFrom, forwardJson, appendSetCookies } from '../_lib/backend';
import { getAuth } from '../_lib/auth';
import { EMPTY_WORKSPACE } from '../_lib/store';

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

// Backend roles are upper-case; SPA roles are lower-case snake_case. Never coerce unknown roles.
const BACKEND_TO_SPA_ROLE: Record<string, string> = {
  OWNER: 'owner',
  MANAGER: 'manager',
  FINANCE: 'finance',
  SALES_REP: 'sales_rep',
  FIELD_REP: 'field_rep',
  TECH_LEAD: 'tech_lead',
  ADMIN: 'admin',
};

function mapRole(role: string | undefined): string | undefined {
  if (!role) return undefined;
  return BACKEND_TO_SPA_ROLE[String(role).toUpperCase()];
}

function mapTeam(members: unknown) {
  if (!Array.isArray(members)) return undefined;
  return members.map((member) => {
    const src = asRecord(member);
    const mapped = mapRole(typeof src.role === 'string' ? src.role : undefined);
    return { ...src, ...(mapped ? { role: mapped } : {}) };
  });
}

function serverUser(ws: Record<string, unknown>, me: { id: string; name: string; email: string; role?: string }) {
  const src = asRecord(ws.user);
  const id = String(src.id || me.id);
  const name = String(src.name || me.name);
  const email = String(src.email || me.email);
  const mapped = mapRole(typeof src.role === 'string' ? src.role : me.role);
  return { id, name, email, ...(mapped ? { role: mapped } : {}) };
}

export async function GET(req: NextRequest) {
  const { me, refreshSetCookies } = await getAuth(req);
  if (!me) return bad('Sign in to access your workspace.', 401);

  const { res, data } = await proxyJson(req, '/api/workspace', { method: 'GET' });
  if (!res.ok) {
    return forwardJson(req, res, { error: messageFrom(data, 'Could not load workspace.') }, res.status, refreshSetCookies);
  }

  const ws = asRecord(data);
  const wsData = asRecord(ws.data);
  const team = mapTeam(ws.team);
  const out = json({
    ...EMPTY_WORKSPACE,
    ...wsData,
    revision: Number(ws.revision || 0),
    workspaceId: String(ws.workspaceId || me.organizationId || me.id),
    workspaceName: String(ws.name || me.organizationName || `${me.name} workspace`),
    user: serverUser(ws, me),
    ...(team ? { team } : {}),
  });
  appendSetCookies(refreshSetCookies, out, req);
  return out;
}

export async function PUT(req: NextRequest) {
  const { me, refreshSetCookies } = await getAuth(req);
  if (!me) return bad('Sign in to access your workspace.', 401);
  const body = await readJson<Record<string, unknown>>(req);
  if (!body || typeof body !== 'object') return bad('Invalid request.');
  const revision = Number(body.revision);
  if (!Number.isInteger(revision) || revision < 0) return bad('Invalid workspace data. Download your unsaved copy before reloading.');

  const data = body.data && typeof body.data === 'object' && !Array.isArray(body.data) ? body.data : {};
  const { res, data: result } = await proxyJson(req, '/api/workspace', {
    method: 'PUT',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ revision, data }),
  });
  if (!res.ok) {
    const err = asRecord(result);
    return forwardJson(req, res, {
      error: messageFrom(result, 'Could not save workspace.'),
      ...(typeof err.code === 'string' ? { code: err.code } : {}),
      ...(typeof err.reasonCode === 'string' ? { reasonCode: err.reasonCode } : {}),
    }, res.status, refreshSetCookies);
  }

  const saved = asRecord(result);
  if (saved.conflict) {
    const out = json({
      error: 'This workspace changed in another session. Refresh to see the latest version.',
      code: 'conflict',
      revision: Number(saved.revision || 0),
      workspaceName: String(saved.name || me.organizationName || `${me.name} workspace`),
      data: { ...EMPTY_WORKSPACE, ...asRecord(saved.data) },
    }, 409);
    appendSetCookies(refreshSetCookies, out, req);
    return out;
  }

  // SPA expects reviewHistory back from save; otherwise client state clears it.
  const savedData = asRecord(saved.data);
  const clientData = asRecord(data);
  const reviewHistory = Array.isArray(savedData.reviewHistory)
    ? savedData.reviewHistory
    : Array.isArray(clientData.reviewHistory) ? clientData.reviewHistory : [];
  const outcomeKeys = ['sendState', 'outcome', 'code', 'reasonCode', 'message'] as const;
  const outcome: Record<string, unknown> = {};
  for (const key of outcomeKeys) {
    if (typeof saved[key] === 'string') outcome[key] = saved[key];
  }
  const out = json({ revision: Number(saved.revision || 0), ok: true, reviewHistory, ...outcome });
  appendSetCookies(refreshSetCookies, out, req);
  return out;
}
