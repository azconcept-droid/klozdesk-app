import { NextRequest } from 'next/server';
import { bad, forwardJson, messageFrom, proxyJson, readJson } from '../_lib/backend';
import { getAuth } from '../_lib/auth';

const MAX_BYTES = 3.2 * 1024 * 1024;

export async function POST(req: NextRequest) {
  const { me, refreshSetCookies } = await getAuth(req);
  if (!me) return bad('Sign in to use transcription.', 401);
  const body = await readJson<Record<string, unknown>>(req);
  const audioBase64 = String(body?.audioBase64 || '').trim();
  if (!audioBase64) return bad('Audio data is required.');
  // rough size check (base64)
  const approxBytes = Math.floor((audioBase64.length * 3) / 4);
  if (approxBytes > MAX_BYTES) return bad('Audio exceeds the 3.2 MB limit.', 413);

  const payload = {
    audioBase64,
    mimeType: typeof body?.mimeType === 'string' ? body.mimeType : 'audio/webm',
    fileName: typeof body?.fileName === 'string' ? body.fileName : 'audio.webm',
  };
  const { res, data } = await proxyJson(req, '/api/transcribe', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    return forwardJson(req, res, { error: messageFrom(data, 'Transcription failed.') }, res.status, refreshSetCookies);
  }
  return forwardJson(req, res, data, res.status, refreshSetCookies);
}
