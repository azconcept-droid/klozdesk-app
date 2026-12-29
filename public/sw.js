// Klozdesk root-scope Service Worker: handles Android PWA Web Share Target (POST /share-target)
// for forwarded WhatsApp voice notes & messages. Strictly never caches /api/* responses.
const SHARE_CACHE = 'klozdesk-share-target-v1';
const MAX_SHARED_FILE_BYTES = 3.2 * 1024 * 1024;

self.addEventListener('install', (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

async function handleShareTarget(request) {
  try {
    const formData = await request.formData();
    const title = String(formData.get('title') || '').slice(0, 500);
    const text = String(formData.get('text') || '').slice(0, 20000);
    const url = String(formData.get('url') || '').slice(0, 2000);

    const files = formData.getAll('media');
    const firstFile = files.find((item) => item && typeof item === 'object' && typeof item.arrayBuffer === 'function') || null;

    const cache = await caches.open(SHARE_CACHE);
    await cache.delete('/_share/file');

    let fileName = '';
    let fileType = '';
    let fileTooLarge = false;

    if (firstFile) {
      fileName = String(firstFile.name || 'whatsapp-share').slice(0, 200);
      fileType = String(firstFile.type || '').slice(0, 120);
      if (typeof firstFile.size === 'number' && firstFile.size > MAX_SHARED_FILE_BYTES) {
        fileTooLarge = true;
      } else {
        const bytes = await firstFile.arrayBuffer();
        if (bytes.byteLength > MAX_SHARED_FILE_BYTES) {
          fileTooLarge = true;
        } else if (bytes.byteLength > 0) {
          await cache.put(
            '/_share/file',
            new Response(bytes, {
              headers: {
                'Content-Type': fileType || 'application/octet-stream',
                'X-Share-File-Name': encodeURIComponent(fileName),
              },
            }),
          );
        }
      }
    }

    const meta = {
      title,
      text,
      url,
      fileName,
      fileType,
      fileTooLarge,
      savedAt: Date.now(),
    };
    await cache.put(
      '/_share/meta',
      new Response(JSON.stringify(meta), {
        headers: { 'Content-Type': 'application/json' },
      }),
    );
  } catch {
    // Still redirect into Capture so the user sees the app rather than an error page.
  }

  return Response.redirect('/capture?share-target=1', 303);
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  const reqUrl = new URL(req.url);
  if (reqUrl.origin !== self.location.origin) return;
  if (reqUrl.pathname.startsWith('/api/')) return;

  if (req.method === 'POST' && (reqUrl.pathname === '/share-target' || reqUrl.pathname === '/capture')) {
    event.respondWith(handleShareTarget(req));
  }
});
