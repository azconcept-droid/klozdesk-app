/// <reference types="node" />
/// <reference types="jest" />
import type { NextRequest } from 'next/server';
import { GET as dashboardGet } from '../dashboard/route';
import { GET as realtimeGet } from '../realtime-token/route';
import { GET as customersGet } from '../customers/route';
import { GET as customerGet, PATCH as customerPatch } from '../customers/[id]/route';
import { GET as conversationsGet } from '../conversations/route';
import { GET as messagesGet } from '../conversations/[id]/messages/route';
import { GET as tasksGet, POST as tasksPost } from '../tasks/route';
import { DELETE as reminderDelete } from '../reminders/[id]/route';
import { GET as accountsGet } from '../whatsapp-accounts/route';
import { GET as auditGet } from '../audit/route';
import { GET as orgGet, PATCH as orgPatch } from '../organizations/[id]/route';

type FetchCall = { url: string; method: string; headers: Headers; body?: unknown };

const ME = {
  user: {
    id: 'user-1',
    email: 'ada@example.com',
    firstName: 'Ada',
    lastName: 'Lovelace',
    role: 'OWNER',
    organizationId: 'org-1',
  },
  organization: { id: 'org-1', name: 'Acme' },
};

function makeRequest(opts: { url?: string; method?: string; body?: unknown; cookie?: string } = {}): NextRequest {
  const url = opts.url || 'http://localhost:3000/api/dashboard';
  const headers = new Headers();
  if (opts.body !== undefined) headers.set('content-type', 'application/json');
  if (opts.cookie) headers.set('cookie', opts.cookie);
  return {
    headers,
    method: opts.method || 'GET',
    url,
    nextUrl: new URL(url),
    json: async () => opts.body,
  } as unknown as NextRequest;
}

function jsonResponse(data: unknown, status = 200, extraHeaders: Record<string, string> = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'content-type': 'application/json',
      'set-cookie': 'klozdesk_access=token; Path=/; HttpOnly',
      ...extraHeaders,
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
    const call: FetchCall = {
      url,
      method: (init?.method || 'GET').toUpperCase(),
      headers: new Headers(init?.headers || {}),
      body,
    };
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

beforeEach(() => {
  installFetch((call) => {
    if (call.url.endsWith('/api/auth/me')) return ME;
    return {};
  });
});

describe('BFF dashboard and B7 feature gate', () => {
  it('proxies API dashboard metrics and the honest conversations/tasks UI gate', async () => {
    const calls = installFetch((call) => {
      if (call.url.endsWith('/api/auth/me')) return ME;
      if (call.url.endsWith('/api/dashboard')) {
        return {
          workspaceId: 'org-1',
          revision: 4,
          financialScope: 'full',
          features: { conversationsTasksUi: 'not_enabled' },
          metrics: { realDeals: 2, fieldsToReview: 1, openNextActions: 1, approvedDealValue: { formatted: '₦12,000,000' } },
        };
      }
      return {};
    });
    const res = await dashboardGet(makeRequest({ url: 'http://localhost:3000/api/dashboard?workspaceId=spoofed' }));
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.features.conversationsTasksUi).toBe('not_enabled');
    expect(body.metrics.realDeals).toBe(2);
    expect(calls.some((c) => c.url.endsWith('/api/dashboard'))).toBe(true);
  });

  it('requires authentication and forwards 401 refresh cookies', async () => {
    const calls = installFetch(() => ({ __status: 401, message: 'Unauthorized' }));
    const res = await dashboardGet(makeRequest({ cookie: 'klozdesk_refresh=abc; klozdesk_csrf=csrf' }));
    expect(res.status).toBe(401);
    expect(calls.some((c) => c.url.endsWith('/api/auth/refresh'))).toBe(true);
  });
});

describe('BFF realtime token', () => {
  it('returns the API-issued tenant token with no 503 placeholder and ignores client workspaceId', async () => {
    const calls = installFetch((call) => {
      if (call.url.endsWith('/api/auth/me')) return ME;
      if (call.url.endsWith('/api/realtime-token')) {
        return { url: 'https://api.example.com', apikey: 'signed-token', topic: 'org-1', token: 'signed-token' };
      }
      return {};
    });
    const res = await realtimeGet(makeRequest({ url: 'http://localhost:3000/api/realtime-token?workspaceId=other-org' }));
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body).toEqual({ url: 'https://api.example.com', apikey: 'signed-token', topic: 'org-1', token: 'signed-token' });
    expect(calls.find((c) => c.url.includes('/api/realtime-token'))?.url).toBe('http://localhost:3001/api/realtime-token');
  });

  it('denies unauthenticated callers', async () => {
    installFetch(() => ({ __status: 401, message: 'Unauthorized' }));
    const res = await realtimeGet(makeRequest());
    expect(res.status).toBe(401);
  });
});

describe('BFF allowlisted module proxies', () => {
  it('targets only allowlisted backend paths, methods and query keys', async () => {
    const calls = installFetch((call) => {
      if (call.url.endsWith('/api/auth/me')) return ME;
      if (call.url.includes('/api/customers')) return { items: [{ id: 'c1' }], meta: { page: 1 } };
      if (call.url.includes('/api/conversations')) return { items: [], meta: { page: 1 } };
      if (call.url.includes('/api/tasks')) return { items: [], total: 0 };
      if (call.url.includes('/api/whatsapp/accounts')) return [{ id: 'wa-1' }];
      if (call.url.includes('/api/audit')) return { items: [], meta: { page: 1 } };
      if (call.url.includes('/api/organizations')) return { id: 'org-1', name: 'Acme' };
      return {};
    });

    expect((await customersGet(makeRequest({ url: 'http://localhost:3000/api/customers?page=2&limit=10&evil=http://elsewhere' }))).status).toBe(200);
    expect((await customerGet(makeRequest(), { params: Promise.resolve({ id: 'c1' }) })).status).toBe(200);
    expect((await customerPatch(makeRequest({ method: 'PATCH', body: { name: 'Ada' } }), { params: Promise.resolve({ id: 'c1' }) })).status).toBe(200);
    expect((await conversationsGet(makeRequest({ url: 'http://localhost:3000/api/conversations?status=open&secret=1' }))).status).toBe(200);
    expect((await messagesGet(makeRequest({ url: 'http://localhost:3000/api/conversations/conv-1/messages?page=1' }), { params: Promise.resolve({ id: 'conv-1' }) })).status).toBe(200);
    expect((await tasksGet(makeRequest({ url: 'http://localhost:3000/api/tasks?status=PENDING' }))).status).toBe(200);
    expect((await tasksPost(makeRequest({ method: 'POST', body: { title: 'Follow up' } }))).status).toBe(200);
    expect((await reminderDelete(makeRequest({ method: 'DELETE' }), { params: Promise.resolve({ id: 'rem-1' }) })).status).toBe(200);
    expect((await accountsGet(makeRequest())).status).toBe(200);
    expect((await auditGet(makeRequest({ url: 'http://localhost:3000/api/audit?action=WORKSPACE_SAVE' }))).status).toBe(200);
    expect((await orgGet(makeRequest(), { params: Promise.resolve({ id: 'org-1' }) })).status).toBe(200);
    expect((await orgPatch(makeRequest({ method: 'PATCH', body: { name: 'Acme Ltd' } }), { params: Promise.resolve({ id: 'org-1' }) })).status).toBe(200);

    const backendCalls = calls.filter((c) => !c.url.endsWith('/api/auth/me'));
    expect(backendCalls.map((c) => `${c.method} ${c.url}`)).toEqual([
      'GET http://localhost:3001/api/customers?page=2&limit=10',
      'GET http://localhost:3001/api/customers/c1',
      'PATCH http://localhost:3001/api/customers/c1',
      'GET http://localhost:3001/api/conversations?status=open',
      'GET http://localhost:3001/api/conversations/conv-1/messages?page=1',
      'GET http://localhost:3001/api/tasks?status=PENDING',
      'POST http://localhost:3001/api/tasks',
      'DELETE http://localhost:3001/api/reminders/rem-1',
      'GET http://localhost:3001/api/whatsapp/accounts',
      'GET http://localhost:3001/api/audit?action=WORKSPACE_SAVE',
      'GET http://localhost:3001/api/organizations/org-1',
      'PATCH http://localhost:3001/api/organizations/org-1',
    ]);
    const patch = backendCalls.find((c) => c.method === 'PATCH' && c.url.endsWith('/api/customers/c1'));
    expect(patch?.body).toEqual({ name: 'Ada' });
  });

  it('forwards auth cookies and CSRF on unsafe methods', async () => {
    const calls = installFetch((call) => {
      if (call.url.endsWith('/api/auth/me')) return ME;
      if (call.url.endsWith('/api/tasks')) return { id: 't1' };
      return {};
    });
    const cookie = 'klozdesk_access=access-token; klozdesk_csrf=csrf-token';
    const res = await tasksPost(makeRequest({ method: 'POST', body: { title: 'Follow up' }, cookie }));
    expect(res.status).toBe(200);
    const post = calls.find((c) => c.method === 'POST' && c.url.endsWith('/api/tasks'));
    expect(post?.headers.get('cookie')).toContain('klozdesk_access=access-token');
    expect(post?.headers.get('x-csrf-token')).toBe('csrf-token');
    expect(post?.body).toEqual({ title: 'Follow up' });
  });

  it('refuses invalid resource IDs, disallowed methods and unauthenticated callers; never acts as an open proxy', async () => {
    const calls = installFetch(() => ({ __status: 403, message: 'Forbidden' }));

    const badId = await customerGet(makeRequest(), { params: Promise.resolve({ id: '../auth/me' }) });
    expect(badId.status).toBe(400);
    const wrongMethod = await customersGet(makeRequest({ method: 'DELETE' }));
    expect(wrongMethod.status).toBe(405);

    installFetch(() => ({ __status: 401, message: 'Unauthorized' }));
    const unauth = await auditGet(makeRequest());
    expect(unauth.status).toBe(401);
    expect(calls.some((c) => c.url.includes('evil'))).toBe(false);
  });

  it('forwards backend error status and message without leaking raw stack traces', async () => {
    installFetch((call) => {
      if (call.url.endsWith('/api/auth/me')) return ME;
      if (call.url.endsWith('/api/audit')) return { __status: 403, message: 'Only owners and managers can read audit logs.' };
      return {};
    });
    const res = await auditGet(makeRequest());
    const body = await res.json();
    expect(res.status).toBe(403);
    expect(body).toEqual({ error: 'Only owners and managers can read audit logs.' });
  });
});
