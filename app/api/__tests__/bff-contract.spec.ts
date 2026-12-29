/// <reference types="node" />
/// <reference types="jest" />
import type { NextRequest } from 'next/server';
import { GET as teamGet, POST as teamPost } from '../team/route';
import { GET as accountGet, POST as accountPost } from '../account/route';
import { GET as workspaceGet, PUT as workspacePut } from '../workspace/route';
import { GET as settingsGet, POST as settingsPost } from '../settings/route';
import { GET as billingGet, POST as billingPost } from '../billing/route';
import { GET as auditGet } from '../audit/route';
import { GET as exportGet } from '../export/route';
import { GET as personalExportGet } from '../personal-export/route';
import { POST as loginPost } from '../login/route';
import { POST as signupPost } from '../signup/route';
import { POST as passwordResetPost } from '../password-reset/route';
import { POST as oauthExchangePost } from '../auth/oauth/exchange/route';
import { POST as inviteAcceptPost } from '../invitations/accept/route';
import { POST as suggestPost } from '../suggest/route';
import { POST as klozaPost } from '../kloza/route';

type FetchCall = { url: string; method: string; body?: unknown; headers?: HeadersInit };

const ME = {
  user: {
    id: 'user-1',
    email: 'ada@example.com',
    firstName: 'Ada',
    lastName: 'Lovelace',
    role: 'FINANCE',
    organizationId: 'org-1',
    jobTitle: 'Finance Lead',
    branch: 'Lagos',
    phone: '+234 800 000 0000',
    avatar: 'https://example.com/avatar.png',
  },
  organization: { id: 'org-1', name: 'Acme' },
};

function makeRequest(body?: unknown): NextRequest {
  const headers = new Headers();
  if (body !== undefined) headers.set('content-type', 'application/json');
  return {
    headers,
    url: 'http://localhost:3000/api/team',
    nextUrl: new URL('http://localhost:3000/api/team'),
    json: async () => body,
  } as unknown as NextRequest;
}

function jsonResponse(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'content-type': 'application/json',
      'set-cookie': 'klozdesk_access=token; Path=/; HttpOnly',
    },
  });
}

function installFetch(handler: (call: FetchCall) => unknown) {
  const calls: FetchCall[] = [];
  global.fetch = jest.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    let body: unknown;
    if (init?.body) {
      try { body = JSON.parse(String(init.body)); } catch { body = String(init.body); }
    }
    const call: FetchCall = { url, method: (init?.method || 'GET').toUpperCase(), body, headers: init?.headers };
    calls.push(call);
    const out = handler(call);
    if (out instanceof Response) return out;
    if (out && typeof out === 'object' && '__status' in (out as object)) {
      const { __status, ...data } = out as Record<string, unknown>;
      return jsonResponse(data, Number(__status));
    }
    return jsonResponse(out);
  }) as unknown as typeof fetch;
  return calls;
}

const ACCOUNT = {
  name: 'Ada Lovelace',
  email: 'ada@example.com',
  role: 'FINANCE',
  preferences: { notifications: { approvals: true, followups: true, agentErrors: true } },
  session: { id: 'session-1' },
  closure: { revision: 3, ownedWorkspace: { id: 'org-1', name: 'Acme' } },
  jobTitle: 'Finance Lead',
  branch: 'Lagos',
  phone: '+234 800 000 0000',
  avatar: 'https://example.com/avatar.png',
};

beforeEach(() => {
  installFetch((call) => {
    if (call.url.endsWith('/api/auth/me')) return ME;
    if (call.url.endsWith('/api/account')) return ACCOUNT;
    return {};
  });
});

describe('BFF team contract', () => {
  it('maps backend roles without silent coercion and exposes the real inbox', async () => {
    installFetch((call) => {
      if (call.url.endsWith('/api/auth/me')) return ME;
      if (call.url.endsWith('/api/users')) {
        return [
          { id: 'user-2', email: 'manager@example.com', firstName: 'Grace', lastName: 'Hopper', role: 'MANAGER' },
          { id: 'user-3', email: 'admin@example.com', firstName: 'Platform', lastName: 'Admin', role: 'ADMIN' },
          { id: 'user-4', email: 'finance@example.com', firstName: 'Fin', lastName: 'Ops', role: 'FINANCE' },
          { id: 'user-5', email: 'sales@example.com', firstName: 'Sam', lastName: 'Sales', role: 'SALES_REP' },
        ];
      }
      if (call.url.endsWith('/api/invitations/inbox')) {
        return [{ id: 'inv-1', email: 'ada@example.com', role: 'FIELD_REP', organizationName: 'Shared Org', expiresAt: '2026-12-30T00:00:00.000Z' }];
      }
      if (call.url.endsWith('/api/invitations')) {
        return [{ id: 'inv-2', email: 'rep@example.com', role: 'TECH_LEAD', status: 'PENDING' }];
      }
      return {};
    });

    const res = await teamGet(makeRequest());
    const body = await res.json();

    expect(body.role).toBe('finance');
    expect(body.members.map((m: { role: string }) => m.role)).toEqual(['manager', 'admin', 'finance', 'sales_rep']);
    expect(body.invitations[0].role).toBe('tech_lead');
    expect(body.inbox).toEqual([expect.objectContaining({
      id: 'inv-1',
      role: 'field_rep',
      workspace_name: 'Shared Org',
    })]);
  });

  it('returns the backend truthful email delivery report for batch invites', async () => {
    installFetch((call) => {
      if (call.url.endsWith('/api/auth/me')) return ME;
      if (call.url.endsWith('/api/invitations')) {
        const email = (call.body as { email?: string })?.email;
        if (email === 'bad@example.com') {
          return {
            id: 'inv-bad',
            emailDelivery: {
              configured: true,
              sentCount: 0,
              failedCount: 1,
              failedEmails: ['bad@example.com'],
              error: 'invalid recipient',
            },
          };
        }
        return { id: 'inv-ok', emailDelivery: { configured: true, sentCount: 1, failedCount: 0 } };
      }
      return {};
    });

    const res = await teamPost(makeRequest({
      action: 'invite_batch',
      emails: ['ok@example.com', 'bad@example.com'],
      role: 'finance',
    }));
    const body = await res.json();

    expect(body.invited).toBe(2);
    expect(body.emailDelivery).toEqual({
      configured: true,
      sentCount: 1,
      failedCount: 1,
      failedEmails: ['bad@example.com'],
      error: 'invalid recipient',
    });
  });

  it('rejects platform admin and unknown workspace invite roles', async () => {
    const calls = installFetch((call) => {
      if (call.url.endsWith('/api/auth/me')) return ME;
      return {};
    });

    const adminRes = await teamPost(makeRequest({ action: 'invite', email: 'admin@example.com', role: 'admin' }));
    const unknownRes = await teamPost(makeRequest({ action: 'invite', email: 'rep@example.com', role: 'superuser' }));

    expect(adminRes.status).toBe(400);
    expect(unknownRes.status).toBe(400);
    expect(calls.some((c) => c.url.endsWith('/api/invitations') && c.method === 'POST')).toBe(false);
  });

  it('accepts the legacy rep role as a read-only alias and forwards SALES_REP', async () => {
    const calls = installFetch((call) => {
      if (call.url.endsWith('/api/auth/me')) return ME;
      if (call.url.endsWith('/api/invitations')) return { id: 'inv-3', emailDelivery: { configured: false, sentCount: 0, failedCount: 0 } };
      return {};
    });

    const res = await teamPost(makeRequest({ action: 'invite', email: 'sales@example.com', role: 'rep' }));

    expect(res.status).toBe(200);
    const inviteCall = calls.find((c) => c.url.endsWith('/api/invitations') && c.method === 'POST');
    expect(inviteCall?.body).toEqual({ email: 'sales@example.com', role: 'SALES_REP' });
  });

  it('proxies code acceptance to the public accept endpoint with a token', async () => {
    const calls = installFetch((call) => {
      if (call.url.endsWith('/api/auth/me')) return ME;
      if (call.url.endsWith('/api/invitations/accept')) {
        return { accessToken: 'new-token', refreshToken: 'new-refresh' };
      }
      return {};
    });
    const code = 'a'.repeat(64);

    const res = await teamPost(makeRequest({ action: 'accept', code }));
    const body = await res.json();

    expect(body).toEqual({ ok: true, action: 'accept' });
    const acceptCall = calls.find((c) => c.url.endsWith('/api/invitations/accept'));
    expect(acceptCall?.method).toBe('POST');
    expect(acceptCall?.body).toEqual({ token: code });
    expect(calls.some((c) => c.method === 'DELETE')).toBe(false);
  });

  it('routes inbox responses to the account-bound endpoints', async () => {
    const calls = installFetch((call) => {
      if (call.url.endsWith('/api/auth/me')) return ME;
      if (call.url.includes('/api/invitations/inbox/')) return { id: 'inv-1' };
      return {};
    });

    await teamPost(makeRequest({ action: 'accept_inbox', invitationId: 'inv-1' }));
    await teamPost(makeRequest({ action: 'decline_inbox', invitationId: 'inv-1' }));

    expect(calls.some((c) => c.url.endsWith('/api/invitations/inbox/inv-1/accept') && c.method === 'POST')).toBe(true);
    expect(calls.some((c) => c.url.endsWith('/api/invitations/inbox/inv-1/decline') && c.method === 'POST')).toBe(true);
  });
});

describe('BFF invitation accept contract', () => {
  it('forwards a normalized WhatsApp number with the public accept payload', async () => {
    const calls = installFetch((call) => {
      if (call.url.endsWith('/api/invitations/accept')) {
        return { user: { id: 'u2', email: 'jane@acme.com', firstName: 'Jane', lastName: 'Doe' } };
      }
      return {};
    });
    const token = 'b'.repeat(64);

    const res = await inviteAcceptPost(makeRequest({
      token,
      firstName: 'Jane',
      lastName: 'Doe',
      password: 'Str0ng!Passw0rd#2026',
      whatsappNumber: '+234 (0) 803-123-4567',
    }));
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body).toEqual({ ok: true, name: 'Jane Doe', email: 'jane@acme.com' });
    const acceptCall = calls.find((c) => c.url.endsWith('/api/invitations/accept'));
    expect(acceptCall?.body).toEqual({
      token,
      firstName: 'Jane',
      lastName: 'Doe',
      password: 'Str0ng!Passw0rd#2026',
      whatsappNumber: '2348031234567',
    });
  });

  it('rejects a missing or invalid WhatsApp number before proxying', async () => {
    const calls = installFetch(() => ({}));
    const base = {
      token: 'c'.repeat(64),
      firstName: 'Jane',
      lastName: 'Doe',
      password: 'Str0ng!Passw0rd#2026',
    };

    const missing = await inviteAcceptPost(makeRequest(base));
    const invalid = await inviteAcceptPost(makeRequest({ ...base, whatsappNumber: '123' }));

    expect(missing.status).toBe(400);
    expect(invalid.status).toBe(400);
    expect(calls).toHaveLength(0);
  });
});

describe('BFF workspace contract', () => {
  it('reads workspace JSON from the Postgres-backed API', async () => {
    installFetch((call) => {
      if (call.url.endsWith('/api/auth/me')) return ME;
      if (call.url.endsWith('/api/workspace')) {
        return {
          workspaceId: 'org-1',
          name: 'Acme',
          revision: 4,
          data: { workspaceDeals: [{ id: 'deal-1' }] },
        };
      }
      return {};
    });

    const res = await workspaceGet(makeRequest());
    const body = await res.json();

    expect(body.revision).toBe(4);
    expect(body.workspaceId).toBe('org-1');
    expect(body.workspaceName).toBe('Acme');
    expect(body.workspaceDeals).toEqual([{ id: 'deal-1' }]);
  });

  it('writes workspace JSON through the API with revision checking', async () => {
    const calls = installFetch((call) => {
      if (call.url.endsWith('/api/auth/me')) return ME;
      if (call.url.endsWith('/api/workspace')) return { revision: 5, ok: true };
      return {};
    });

    const res = await workspacePut(makeRequest({ revision: 4, data: { workspaceDeals: [] } }));
    const body = await res.json();

    expect(body).toEqual({ revision: 5, ok: true, reviewHistory: [] });
    const write = calls.find((c) => c.url.endsWith('/api/workspace') && c.method === 'PUT');
    expect(write?.body).toEqual({ revision: 4, data: { workspaceDeals: [] } });
  });

  it('uses server-built user/team and never exposes erpWebhook to unauthorized roles', async () => {
    installFetch((call) => {
      if (call.url.endsWith('/api/auth/me')) return ME;
      if (call.url.endsWith('/api/workspace')) {
        return {
          workspaceId: 'org-1',
          name: 'Acme',
          revision: 4,
          data: { workspaceDeals: [{ id: 'deal-1' }], user: { id: 'spoofed' } },
          user: { id: 'user-1', name: 'Ada Lovelace', email: 'ada@example.com', role: 'FINANCE' },
          team: [{ id: 'user-1', name: 'Ada Lovelace', email: 'ada@example.com', role: 'FINANCE' }],
        };
      }
      return {};
    });

    const res = await workspaceGet(makeRequest());
    const body = await res.json();

    expect(body.user).toEqual({ id: 'user-1', name: 'Ada Lovelace', email: 'ada@example.com', role: 'finance' });
    expect(body.team).toHaveLength(1);
    expect(body.erpWebhook).toBeUndefined();
  });

  it('returns conflict details with latest ERP-stripped data on stale save', async () => {
    installFetch((call) => {
      if (call.url.endsWith('/api/auth/me')) return ME;
      if (call.url.endsWith('/api/workspace')) {
        return { revision: 6, name: 'Acme', conflict: true, data: { workspaceDeals: [{ id: 'latest' }] } };
      }
      return {};
    });

    const res = await workspacePut(makeRequest({ revision: 4, data: { workspaceDeals: [] } }));
    const body = await res.json();

    expect(res.status).toBe(409);
    expect(body.code).toBe('conflict');
    expect(body.revision).toBe(6);
    expect(body.data.workspaceDeals).toEqual([{ id: 'latest' }]);
  });

  it('returns reviewHistory from the saved workspace so client does not clear it', async () => {
    const history = [{ id: 'h1', dealId: 'd1', field: 'stage', decision: 'approved', actor: 'Ada' }];
    installFetch((call) => {
      if (call.url.endsWith('/api/auth/me')) return ME;
      if (call.url.endsWith('/api/workspace')) return { revision: 5, ok: true, data: { reviewHistory: history } };
      return {};
    });

    const res = await workspacePut(makeRequest({ revision: 4, data: { reviewHistory: history } }));
    const body = await res.json();

    expect(body.reviewHistory).toEqual(history);
  });

  it('maps server-built team roles to SPA roles and forwards outcome keys on save', async () => {
    const calls = installFetch((call) => {
      if (call.url.endsWith('/api/auth/me')) return ME;
      if (call.url.endsWith('/api/workspace') && call.method === 'GET') {
        return {
          workspaceId: 'org-1',
          name: 'Acme',
          revision: 4,
          data: { workspaceDeals: [] },
          user: { id: 'user-1', name: 'Ada Lovelace', email: 'ada@example.com', role: 'FINANCE' },
          team: [
            { id: 'user-1', name: 'Ada Lovelace', email: 'ada@example.com', role: 'FINANCE' },
            { id: 'user-2', name: 'Field Rep', email: 'field@example.com', role: 'FIELD_REP' },
          ],
        };
      }
      if (call.url.endsWith('/api/workspace') && call.method === 'PUT') {
        return { revision: 5, ok: true, data: { reviewHistory: [] }, sendState: 'QUEUED', message: 'Queued for delivery' };
      }
      return {};
    });

    const got = await workspaceGet(makeRequest());
    const gotBody = await got.json();
    expect(gotBody.user.role).toBe('finance');
    expect(gotBody.team.map((m: { role: string }) => m.role)).toEqual(['finance', 'field_rep']);

    const saved = await workspacePut(makeRequest({ revision: 4, data: { reviewHistory: [] } }));
    const savedBody = await saved.json();
    expect(savedBody).toEqual({
      revision: 5,
      ok: true,
      reviewHistory: [],
      sendState: 'QUEUED',
      message: 'Queued for delivery',
    });
    expect(calls.some((c) => c.url.endsWith('/api/workspace') && c.method === 'PUT')).toBe(true);
  });

  it('surfaces server-side domain rule rejections with their typed error', async () => {
    installFetch((call) => {
      if (call.url.endsWith('/api/auth/me')) return ME;
      if (call.url.endsWith('/api/workspace')) {
        return { __status: 403, statusCode: 403, error: 'Forbidden', message: 'Only Finance or the workspace owner can verify customer payments.', code: 'DOMAIN_RULE' };
      }
      return {};
    });

    const res = await workspacePut(makeRequest({ revision: 4, data: { workspaceDeals: [] } }));
    const body = await res.json();

    expect(res.status).toBe(403);
    expect(body.error).toMatch(/Only Finance or the workspace owner/);
    expect(body.code).toBe('DOMAIN_RULE');
  });
});

describe('BFF settings contract', () => {
  it('loads workspace settings from the Postgres-backed API', async () => {
    installFetch((call) => {
      if (call.url.endsWith('/api/auth/me')) return ME;
      if (call.url.endsWith('/api/workspace')) {
        return { revision: 7, name: 'Acme', data: { settings: { agents: { intake: true, extract: false } } } };
      }
      return {};
    });

    const res = await settingsGet(makeRequest());
    const body = await res.json();

    expect(body.settings).toEqual({ agents: { intake: true, extract: false } });
    expect(body.settingsRevision).toBe(7);
    expect(body.name).toBe('Acme');
  });

  it('saves settings through the workspace API with revision checking', async () => {
    const calls = installFetch((call) => {
      if (call.url.endsWith('/api/auth/me')) return ME;
      if (call.url.endsWith('/api/workspace') && call.method === 'GET') {
        return { revision: 7, name: 'Acme', data: { workspaceDeals: [{ id: 'd1' }], settings: { agents: { extract: true } } } };
      }
      if (call.url.endsWith('/api/workspace') && call.method === 'PUT') {
        return { revision: 8, name: 'Acme', data: { settings: { agents: { extract: false } } } };
      }
      return {};
    });

    const res = await settingsPost(makeRequest({ action: 'save', revision: 7, settings: { agents: { extract: false } } }));
    const body = await res.json();

    expect(body).toEqual({ settings: { agents: { extract: false } }, settingsRevision: 8, name: 'Acme' });
    const put = calls.find((c) => c.url.endsWith('/api/workspace') && c.method === 'PUT');
    expect(put?.body).toEqual({
      revision: 7,
      data: { workspaceDeals: [{ id: 'd1' }], settings: { agents: { extract: false } } },
    });
  });
});

describe('BFF AI contract', () => {
  it('never forwards client-supplied context to Kloza', async () => {
    const calls = installFetch((call) => {
      if (call.url.endsWith('/api/auth/me')) return ME;
      if (call.url.endsWith('/api/kloza')) {
        return { reply: "I don't have enough workspace context to answer that yet.", grounded: false };
      }
      return {};
    });

    const res = await klozaPost(makeRequest({
      message: 'What is my top deal?',
      contextSummary: 'client fabricated context',
      context: { spoofed: true },
    }));
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.grounded).toBe(false);
    expect(String(body.reply)).toMatch(/don't have enough workspace context/i);
    const call = calls.find((c) => c.url.endsWith('/api/kloza'));
    expect(call?.body).toEqual({ message: 'What is my top deal?' });
  });

  it('blocks suggestions when extract agent is paused', async () => {
    installFetch((call) => {
      if (call.url.endsWith('/api/auth/me')) return ME;
      if (call.url.endsWith('/api/workspace')) {
        return { workspaceId: 'org-1', name: 'Acme', revision: 1, data: { settings: { agents: { extract: false } } } };
      }
      if (call.url.endsWith('/api/suggest')) return { suggestions: [] };
      return {};
    });

    const res = await suggestPost(makeRequest({ text: 'Customer said NGN 1,000,000' }));
    const body = await res.json();

    expect(res.status).toBe(409);
    expect(String(body.error)).toMatch(/paused/i);
  });
});

describe('BFF account contract', () => {
  it('forwards all profile fields to the self-service endpoint', async () => {
    const calls = installFetch((call) => {
      if (call.url.endsWith('/api/auth/me')) return ME;
      if (call.url.endsWith('/api/users/me')) return { ok: true };
      return {};
    });

    const res = await accountPost(makeRequest({
      action: 'profile',
      name: 'Ada Lovelace',
      jobTitle: 'CFO',
      branch: 'Lagos',
      phone: '+234 800 000 0001',
      avatar: 'https://example.com/avatar-2.png',
    }));
    const body = await res.json();

    expect(body).toEqual({ ok: true });
    const patch = calls.find((c) => c.url.endsWith('/api/users/me'));
    expect(patch?.method).toBe('PATCH');
    expect(patch?.body).toEqual({
      firstName: 'Ada',
      lastName: 'Lovelace',
      jobTitle: 'CFO',
      branch: 'Lagos',
      phone: '+234 800 000 0001',
      avatar: 'https://example.com/avatar-2.png',
    });
  });

  it('exposes persisted profile fields on account GET', async () => {
    const res = await accountGet(makeRequest());
    const body = await res.json();

    expect(body).toEqual(expect.objectContaining({
      jobTitle: 'Finance Lead',
      branch: 'Lagos',
      phone: '+234 800 000 0000',
      avatar: 'https://example.com/avatar.png',
    }));
  });

  it('persists preferences through the users/me endpoint', async () => {
    const calls = installFetch((call) => {
      if (call.url.endsWith('/api/auth/me')) return { ...ME, user: { ...ME.user, preferences: { notifications: { approvals: false, followups: true, agentErrors: true } } } };
      if (call.url.endsWith('/api/users/me')) return { ok: true, preferences: (call.body as { preferences?: unknown } | undefined)?.preferences };
      return {};
    });

    const res = await accountPost(makeRequest({ action: 'preferences', preferences: { notifications: { approvals: false, followups: true, agentErrors: false } } }));
    const body = await res.json();

    expect(body.ok).toBe(true);
    expect(body.preferences.notifications.approvals).toBe(false);
    const patch = calls.find((c) => c.url.endsWith('/api/users/me'));
    expect(patch?.method).toBe('PATCH');
    const patchBody = patch?.body as { preferences?: { notifications?: { agentErrors?: boolean } } } | undefined;
    expect(patchBody?.preferences?.notifications?.agentErrors).toBe(false);
  });
});

describe('BFF account actions contract', () => {
  it('proxies password changes with only whitelisted fields', async () => {
    const calls = installFetch((call) => {
      if (call.url.endsWith('/api/auth/me')) return ME;
      if (call.url.endsWith('/api/account') && call.method === 'POST') return { ok: true, sessionsRevoked: 2 };
      return {};
    });

    const res = await accountPost(makeRequest({
      action: 'password',
      currentPassword: 'old-secret',
      password: 'new-secret-123',
      revision: 99,
      workspaceId: 'org-1',
    }));
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body).toEqual({ ok: true, sessionsRevoked: 2 });
    const post = calls.find((c) => c.url.endsWith('/api/account') && c.method === 'POST');
    expect(post?.body).toEqual({ action: 'password', currentPassword: 'old-secret', password: 'new-secret-123' });
  });

  it('proxies sign out other sessions to the account endpoint', async () => {
    const calls = installFetch((call) => {
      if (call.url.endsWith('/api/auth/me')) return ME;
      if (call.url.endsWith('/api/account') && call.method === 'POST') return { ok: true, revokedCount: 3 };
      return {};
    });

    const res = await accountPost(makeRequest({ action: 'signOutOthers', workspaceId: 'org-1' }));
    const body = await res.json();

    expect(body).toEqual({ ok: true, revokedCount: 3 });
    const post = calls.find((c) => c.url.endsWith('/api/account') && c.method === 'POST');
    expect(post?.body).toEqual({ action: 'signOutOthers' });
  });

  it('forwards auth cookie clearing on account deletion', async () => {
    installFetch((call) => {
      if (call.url.endsWith('/api/auth/me')) return ME;
      if (call.url.endsWith('/api/account') && call.method === 'POST') return { ok: true, offboarded: true, workspaceClosed: false, sessionsRevoked: 1 };
      return {};
    });

    const res = await accountPost(makeRequest({
      action: 'deleteAccount',
      confirmation: 'DELETE MY ACCOUNT',
      password: 'secret',
      deleteOwnedWorkspace: false,
      revision: 3,
    }));
    const body = await res.json();

    expect(body.offboarded).toBe(true);
    expect(res.headers.get('set-cookie')).toContain('klozdesk_access');
  });
});

describe('BFF data export contract', () => {
  it('proxies the tenant workspace export from the API', async () => {
    const calls = installFetch((call) => {
      if (call.url.endsWith('/api/auth/me')) return ME;
      if (call.url.endsWith('/api/export')) return { scope: 'workspace', revision: 4, workspaceData: { workspaceDeals: [] } };
      return {};
    });

    const res = await exportGet(makeRequest());
    const body = await res.json();

    expect(body.scope).toBe('workspace');
    expect(body.revision).toBe(4);
    expect(calls.some((c) => c.url.endsWith('/api/export'))).toBe(true);
  });

  it('proxies the personal export from the API', async () => {
    installFetch((call) => {
      if (call.url.endsWith('/api/auth/me')) return ME;
      if (call.url.endsWith('/api/personal-export')) return { scope: 'personal', user: { id: 'user-1' } };
      return {};
    });

    const res = await personalExportGet(makeRequest());
    const body = await res.json();

    expect(body.scope).toBe('personal');
    expect(body.user.id).toBe('user-1');
  });
});

describe('BFF settings data-management contract', () => {
  it('runs cleanup with the workspace retention window and strips client extras', async () => {
    const calls = installFetch((call) => {
      if (call.url.endsWith('/api/auth/me')) return ME;
      if (call.url.endsWith('/api/workspace') && call.method === 'GET') {
        return { revision: 5, name: 'Acme', data: { settings: { retentionDays: 30 } } };
      }
      if (call.url.endsWith('/api/settings/cleanup')) return { result: 4, retentionDays: 30, dryRun: false };
      return {};
    });

    const res = await settingsPost(makeRequest({ action: 'cleanup', workspaceId: 'org-1', revision: 5 }));
    const body = await res.json();

    expect(body.result).toBe(4);
    const post = calls.find((c) => c.url.endsWith('/api/settings/cleanup'));
    expect(post?.body).toEqual({ retentionDays: 30 });
  });

  it('deletes records through the API with confirmation and password only', async () => {
    const calls = installFetch((call) => {
      if (call.url.endsWith('/api/auth/me')) return ME;
      if (call.url.endsWith('/api/settings/delete-records')) {
        return { ok: true, deleted: { intakeEvents: 1, erpDeliveries: 0, agentRuns: 0, workspaceRecordsCleared: true } };
      }
      return {};
    });

    const res = await settingsPost(makeRequest({
      action: 'deleteRecords',
      workspaceId: 'org-1',
      revision: 5,
      confirmation: 'DELETE',
      password: 'secret',
    }));
    const body = await res.json();

    expect(body.ok).toBe(true);
    expect(body.deleted.workspaceRecordsCleared).toBe(true);
    const post = calls.find((c) => c.url.endsWith('/api/settings/delete-records'));
    expect(post?.body).toEqual({ confirmation: 'DELETE', password: 'secret', revision: 5 });
  });
});

describe('BFF auth contract', () => {
  it('normalizes email, forwards password login and returns the signed-in identity', async () => {
    const calls = installFetch((call) => {
      if (call.url.endsWith('/api/auth/login')) {
        return {
          accessToken: 'access',
          refreshToken: 'refresh',
          user: { id: 'user-1', email: 'ada@example.com', firstName: 'Ada', lastName: 'Lovelace', organizationId: 'org-1' },
          organization: { id: 'org-1', name: 'Acme' },
        };
      }
      return {};
    });

    const res = await loginPost(makeRequest({ email: '  ADA@Example.com ', password: 'secret' }));
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body).toEqual({ name: 'Ada Lovelace', email: 'ada@example.com' });
    const call = calls.find((c) => c.url.endsWith('/api/auth/login'));
    expect(call?.body).toEqual({ email: 'ada@example.com', password: 'secret' });
  });

  it('rejects incomplete login before calling the backend', async () => {
    const calls = installFetch(() => ({}));
    const res = await loginPost(makeRequest({ email: 'ada@example.com' }));
    expect(res.status).toBe(400);
    expect(calls.length).toBe(0);
  });

  it('splits signup names and forwards a required organization name', async () => {
    const calls = installFetch((call) => {
      if (call.url.endsWith('/api/auth/register')) {
        return {
          accessToken: 'access',
          refreshToken: 'refresh',
          user: { id: 'user-1', email: 'ada@example.com', firstName: 'Ada', lastName: 'Lovelace', organizationId: 'org-1' },
          organization: { id: 'org-1', name: 'Ada' },
        };
      }
      return {};
    });

    const res = await signupPost(makeRequest({ name: 'Ada Lovelace', email: 'ADA@example.com', password: 'secret' }));
    const body = await res.json();

    expect(body.email).toBe('ada@example.com');
    const call = calls.find((c) => c.url.endsWith('/api/auth/register'));
    expect(call?.body).toEqual({
      email: 'ada@example.com',
      password: 'secret',
      firstName: 'Ada',
      lastName: 'Lovelace',
      organizationName: 'Ada',
    });
  });

  it('keeps password reset responses generic', async () => {
    installFetch((call) => {
      if (call.url.endsWith('/api/auth/password-reset')) {
        return { __status: 201, message: 'If an account exists, a reset link was sent.' };
      }
      return {};
    });

    const res = await passwordResetPost(makeRequest({ email: 'ada@example.com' }));
    const body = await res.json();

    expect(body).toEqual({ ok: true });
    expect(JSON.stringify(body)).not.toMatch(/exists|account/i);
  });

  it('exchanges a one-time OAuth code and returns the identity', async () => {
    const calls = installFetch((call) => {
      if (call.url.endsWith('/api/auth/oauth/exchange')) {
        return {
          user: { id: 'user-1', email: 'ada@example.com', firstName: 'Ada', lastName: 'Lovelace', organizationId: 'org-1' },
          organization: { id: 'org-1', name: 'Acme' },
        };
      }
      return {};
    });

    const res = await oauthExchangePost(makeRequest({ code: 'one-time-code' }));
    const body = await res.json();

    expect(body).toEqual({ name: 'Ada Lovelace', email: 'ada@example.com' });
    const call = calls.find((c) => c.url.endsWith('/api/auth/oauth/exchange'));
    expect(call?.body).toEqual({ code: 'one-time-code' });
  });
});

describe('BFF billing and audit contract', () => {
  const BILLING = {
    revision: 4,
    owner: true,
    contactName: 'Ada Lovelace',
    contactEmail: 'accounts@acme.com',
    usage: { seats: 2, deals: 3, aiDebriefs: 1, intake: 5 },
    subscription: {
      mode: 'demo',
      plan: 'starter',
      cycle: 'monthly',
      status: 'active',
      paymentMethod: 'demo_card',
      invoices: [{ id: '11111111-1111-4111-8111-111111111111', createdAt: '2026-12-26T00:00:00.000Z', plan: 'starter', cycle: 'monthly', amount: 45000, currency: 'NGN', kind: 'demo' }],
    },
  };

  it('proxies the real backend billing contract without a placeholder', async () => {
    const calls = installFetch((call) => {
      if (call.url.endsWith('/api/auth/me')) return ME;
      if (call.url.includes('/api/billing')) return BILLING;
      return {};
    });
    const res = await billingGet(makeRequest());
    const body = await res.json();
    expect(body).toEqual(BILLING);
    expect(body._placeholder).toBeUndefined();
    expect(calls.find((c) => c.url.includes('/api/billing'))?.method).toBe('GET');
  });

  it('forwards owner billing commands but strips client-supplied workspaceId', async () => {
    const calls = installFetch((call) => {
      if (call.url.endsWith('/api/auth/me')) return ME;
      if (call.url.includes('/api/billing')) return BILLING;
      return {};
    });
    const res = await billingPost(makeRequest({
      action: 'contact',
      name: 'SunGrid Power',
      email: 'accounts@sungrid.ng',
      revision: 3,
      workspaceId: 'other-org',
    }));
    expect(res.status).toBe(200);
    const call = calls.find((c) => c.url.includes('/api/billing') && c.method === 'POST');
    expect(call?.body).toEqual({ action: 'contact', name: 'SunGrid Power', email: 'accounts@sungrid.ng', revision: 3 });
  });

  it('surfaces backend billing errors and status codes', async () => {
    installFetch((call) => {
      if (call.url.endsWith('/api/auth/me')) return ME;
      if (call.url.includes('/api/billing')) return { __status: 409, message: 'Billing was updated elsewhere. Reload and retry.' };
      return {};
    });
    const res = await billingPost(makeRequest({ action: 'cancel', revision: 1 }));
    expect(res.status).toBe(409);
    expect((await res.json()).error).toMatch(/updated elsewhere/);
  });

  it('proxies allowlisted audit filters to the backend', async () => {
    const calls = installFetch((call) => {
      if (call.url.endsWith('/api/auth/me')) return ME;
      if (call.url.includes('/api/audit')) return { items: [{ id: 'a1', action: 'LOGIN' }], meta: { page: 1, limit: 50, total: 1, totalPages: 1 } };
      return {};
    });
    const url = 'http://localhost:3000/api/audit?page=2&limit=25&actorUserId=user-1&action=LOGIN&evil=1';
    const req = Object.assign(makeRequest(), { method: 'GET', url, nextUrl: new URL(url) });
    const res = await auditGet(req);
    expect(res.status).toBe(200);
    expect((await res.json()).items[0].action).toBe('LOGIN');
    const call = calls.find((c) => c.url.includes('/api/audit'));
    expect(call?.url).toContain('/api/audit?page=2&limit=25&actorUserId=user-1&action=LOGIN');
    expect(call?.url).not.toContain('evil');
  });

  it('forwards a rotated session cookie to the backend instead of refreshing twice', async () => {
    const calls = installFetch((call) => {
      const cookie = new Headers(call.headers).get('cookie') || '';
      const fresh = cookie.includes('klozdesk_access=new-access');
      if (call.url.endsWith('/api/auth/refresh')) {
        return new Response(JSON.stringify({ accessToken: 'new-access' }), {
          status: 201,
          headers: { 'set-cookie': 'klozdesk_access=new-access; Path=/; HttpOnly' },
        });
      }
      if (call.url.endsWith('/api/auth/me')) return fresh ? ME : { __status: 401, message: 'Unauthorized' };
      if (call.url.includes('/api/billing')) return fresh ? BILLING : { __status: 401, message: 'Unauthorized' };
      return {};
    });
    const req = Object.assign(makeRequest(), {
      method: 'GET',
      headers: new Headers({ cookie: 'klozdesk_refresh=old-refresh; klozdesk_csrf=csrf' }),
    });
    const res = await billingGet(req);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual(BILLING);
    expect(calls.filter((c) => c.url.endsWith('/api/auth/refresh'))).toHaveLength(1);
  });
});
