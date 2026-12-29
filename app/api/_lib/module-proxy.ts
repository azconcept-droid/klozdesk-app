import { NextRequest, NextResponse } from 'next/server';
import { bad, forwardJson, mergeCookieHeader, messageFrom, proxyJson, readJson } from './backend';
import { getAuth } from './auth';

const MAX_BODY_BYTES = 256 * 1024;
const DEFAULT_METHODS = ['GET', 'POST', 'PATCH', 'DELETE'] as const;
const ID_PATTERN = /^[A-Za-z0-9_-]{1,128}$/;

export type ModuleProxyOptions = {
  /** Fixed backend path, with `:name` placeholders filled only from validated route params. */
  backendPath: string;
  methods?: readonly string[];
  /** Only these query keys are forwarded to the backend. */
  queryAllowlist?: readonly string[];
};

/**
 * Allowlisted same-origin BFF proxy for existing API modules.
 *
 * The target path is always server-defined; callers can only select an allowlisted
 * resource ID, method and query key. Auth cookies, CSRF token and 401 refresh are
 * forwarded by `proxyJson`; `forwardJson` copies backend and refresh Set-Cookie headers.
 */
export async function moduleProxy(
  req: NextRequest,
  params: Record<string, string>,
  options: ModuleProxyOptions,
): Promise<NextResponse> {
  const method = req.method.toUpperCase();
  const methods = options.methods ?? DEFAULT_METHODS;
  if (!methods.includes(method)) return bad(`Method ${method} is not allowed on this route.`, 405);

  let path = options.backendPath;
  for (const [key, value] of Object.entries(params)) {
    const id = String(value ?? '');
    if (!ID_PATTERN.test(id)) return bad('Invalid resource identifier.');
    path = path.replace(`:${key}`, encodeURIComponent(id));
  }
  if (path.includes(':')) return bad('Invalid proxy configuration.', 500);

  const { me, refreshSetCookies } = await getAuth(req);
  if (!me) return bad('Sign in to access this resource.', 401);

  const search = new URL(req.url).searchParams;
  const allowedQuery = options.queryAllowlist;
  const queryParts: string[] = [];
  for (const [key, value] of search.entries()) {
    if (allowedQuery && !allowedQuery.includes(key)) continue;
    if (value.length > 200) return bad('Invalid query parameter.');
    queryParts.push(`${encodeURIComponent(key)}=${encodeURIComponent(value)}`);
  }
  if (queryParts.length) path += `?${queryParts.join('&')}`;

  let body: string | undefined;
  if (!['GET', 'HEAD', 'OPTIONS'].includes(method)) {
    const parsed = await readJson(req);
    if (parsed !== null && parsed !== undefined) {
      body = JSON.stringify(parsed);
      if (typeof body === 'string' && Buffer.byteLength(body, 'utf8') > MAX_BODY_BYTES) {
        return bad('Request body too large.', 413);
      }
    }
  }

  // If getAuth rotated the session, forward the refreshed cookie instead of
  // reusing the stale request cookie (which would trigger a second, failing refresh).
  const cookie = refreshSetCookies.length
    ? mergeCookieHeader(req.headers.get('cookie'), refreshSetCookies)
    : undefined;
  const { res, data } = await proxyJson(req, path, {
    method,
    ...(body !== undefined ? { headers: { 'content-type': 'application/json' }, body } : {}),
  }, { cookie });
  if (!res.ok) {
    return forwardJson(
      req,
      res,
      { error: messageFrom(data, 'Request could not be completed.') },
      res.status,
      refreshSetCookies,
    );
  }
  return forwardJson(req, res, data, res.status, refreshSetCookies);
}
