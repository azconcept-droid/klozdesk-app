import fs from 'node:fs/promises';
import path from 'node:path';

export async function spaResponse() {
  const html = await fs.readFile(path.join(process.cwd(), 'public', 'app', 'index.html'), 'utf8');
  return new Response(html, {
    status: 200,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}
