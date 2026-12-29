import { NextRequest } from 'next/server';
import { bad, json, proxyJson, readJson, messageFrom, forwardJson, appendSetCookies } from '../_lib/backend';
import { getAuth } from '../_lib/auth';

const DEFAULT_SETTINGS = { agents: { intake: true, extract: true, followup: true, outreach: true }, retentionDays: 0 };

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

async function loadWorkspace(req: NextRequest) {
  return proxyJson(req, '/api/workspace', { method: 'GET' });
}

export async function GET(req: NextRequest) {
  const { me, refreshSetCookies } = await getAuth(req);
  if (!me) return bad('Sign in to access your workspace.', 401);
  const { res, data } = await loadWorkspace(req);
  if (!res.ok) {
    return forwardJson(req, res, { error: messageFrom(data, 'Could not load workspace settings.') }, res.status, refreshSetCookies);
  }
  const ws = asRecord(data);
  const wsData = asRecord(ws.data);
  const out = json({
    settings: wsData.settings || DEFAULT_SETTINGS,
    settingsRevision: Number(ws.revision || 0),
    name: String(ws.name || me.organizationName || `${me.name} workspace`),
  });
  appendSetCookies(refreshSetCookies, out, req);
  return out;
}

export async function POST(req: NextRequest) {
  const { me, refreshSetCookies } = await getAuth(req);
  if (!me) return bad('Sign in to access your workspace.', 401);
  const body = await readJson<Record<string, unknown>>(req);
  if (!body || typeof body !== 'object') return bad('Invalid request.');

  if (body.action === 'cleanup') {
    // Cleanup retention is a workspace setting; read it before asking the API
    // to purge handled intake/ERP/agent records for this tenant.
    const { res: readRes, data: currentData } = await loadWorkspace(req);
    let retentionDays: number | undefined;
    if (readRes.ok) {
      const wsData = asRecord(asRecord(currentData).data);
      const days = Number(asRecord(wsData.settings).retentionDays || 0);
      if (Number.isFinite(days) && days > 0) retentionDays = days;
    }
    const payload = retentionDays ? { retentionDays } : {};
    const { res, data } = await proxyJson(req, '/api/settings/cleanup', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      return forwardJson(req, res, { error: messageFrom(data, 'Could not run cleanup.') }, res.status, refreshSetCookies);
    }
    return forwardJson(req, res, data, res.status, refreshSetCookies);
  }
  if (body.action === 'deleteRecords') {
    const payload = {
      confirmation: body.confirmation,
      password: body.password,
      revision: body.revision,
    };
    const { res, data } = await proxyJson(req, '/api/settings/delete-records', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      return forwardJson(req, res, { error: messageFrom(data, 'Could not delete records.') }, res.status, refreshSetCookies);
    }
    return forwardJson(req, res, data, res.status, refreshSetCookies);
  }
  if (body.action !== 'save') return bad('Unsupported settings action.', 400);

  const { res: readRes, data: currentData } = await loadWorkspace(req);
  if (!readRes.ok) {
    return forwardJson(req, readRes, { error: messageFrom(currentData, 'Could not load workspace settings.') }, readRes.status, refreshSetCookies);
  }
  const current = asRecord(currentData);
  const currentWsData = asRecord(current.data);
  const nextData = {
    ...currentWsData,
    settings: body.settings || currentWsData.settings || DEFAULT_SETTINGS,
  };
  const revision = Number(body.revision ?? current.revision ?? 0);

  const { res, data } = await proxyJson(req, '/api/workspace', {
    method: 'PUT',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ revision, data: nextData }),
  });
  if (!res.ok) {
    return forwardJson(req, res, { error: messageFrom(data, 'Could not save workspace settings.') }, res.status, refreshSetCookies);
  }
  const saved = asRecord(data);
  if (saved.conflict) {
    const out = json({ error: 'Settings changed in another session. Refresh and try again.', revision: Number(saved.revision || 0) }, 409);
    appendSetCookies(refreshSetCookies, out, req);
    return out;
  }
  const out = json({
    settings: asRecord(saved.data).settings || DEFAULT_SETTINGS,
    settingsRevision: Number(saved.revision || 0),
    name: String(saved.name || me.organizationName || `${me.name} workspace`),
  });
  appendSetCookies(refreshSetCookies, out, req);
  return out;
}
