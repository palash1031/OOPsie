// Earth's ground station. It runs as a service worker so the game needs no
// backend: requests to /uplink show up in the Network panel like a real API.
// The ground station only accepts JSON messages with an id.
//
// It also serves the station's files: your saved edits if you have any (the game
// puts them in Cache Storage), otherwise the originals. And it reports the
// station's traffic to the page, for the game's own Network panel.
const EDITS_CACHE = 'oopsie-edits';
const STATUS_TEXT = { 200: 'OK', 400: 'Bad Request', 404: 'Not Found', 415: 'Unsupported Media Type', 422: 'Unprocessable Content' };
const received = [];

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));
self.addEventListener('message', (event) => {
  if (event.data === 'claim') event.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname === '/uplink' && event.request.method === 'POST') {
    event.respondWith(traced(event, handleUplink));
  } else if (url.pathname === '/uplink/log') {
    // The game's own hidden checks read this; it isn't station traffic.
    event.respondWith(reply(200, { received }));
  } else if (url.pathname.startsWith('/station/') && event.request.method === 'GET') {
    event.respondWith(traced(event, serveStationFile));
  }
});

/** Answers a request and reports it (request, response, timing) to the page that made it. */
async function traced(event, handler) {
  const request = event.request;
  const startedAt = Date.now();
  const t0 = performance.now();
  const requestBody = request.method === 'GET' ? null : await request.clone().text().catch(() => null);
  const response = await handler(request);
  const duration = Math.round(performance.now() - t0);
  // Copy the body now: once the page reads the response, it can't be cloned.
  const copy = response.clone();
  event.waitUntil(
    (async () => {
      const client = event.clientId ? await self.clients.get(event.clientId) : null;
      if (!client) return;
      const responseBody = await copy.text().catch(() => '');
      client.postMessage({
        type: 'oopsie:network',
        entry: {
          method: request.method,
          url: request.url,
          path: new URL(request.url).pathname,
          status: response.status,
          statusText: response.statusText || STATUS_TEXT[response.status] || '',
          type: request.destination === 'script' ? 'script' : request.destination === 'style' ? 'stylesheet' : 'fetch',
          requestHeaders: [...request.headers],
          requestBody,
          responseHeaders: [...response.headers],
          responseBody,
          startedAt,
          duration,
        },
      });
    })(),
  );
  return response;
}

async function serveStationFile(request) {
  const edited = await caches.match(request, { cacheName: EDITS_CACHE, ignoreSearch: true });
  return edited || fetch(request);
}

async function handleUplink(request) {
  const type = (request.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
  if (type !== 'application/json') {
    return reply(415, { error: 'Unsupported Media Type', expected: 'application/json', got: type || null });
  }
  let body;
  try {
    body = await request.json();
  } catch {
    return reply(400, { error: 'Body is not valid JSON' });
  }
  if (!body || typeof body !== 'object' || typeof body.id !== 'string') {
    return reply(422, { error: 'Message needs a string id' });
  }
  received.push({ id: body.id, at: Date.now() });
  if (received.length > 500) received.shift();
  return reply(200, { ack: body.id });
}

function reply(status, body) {
  return new Response(JSON.stringify(body), {
    status,
    statusText: STATUS_TEXT[status] || '',
    headers: { 'Content-Type': 'application/json', 'X-Ground-Station': 'Earth' },
  });
}
