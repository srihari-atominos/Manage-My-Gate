const E2E = require('./constants');

process.env.EXPO_PUBLIC_API_URL = E2E.apiUrl;
process.env.EXPO_PUBLIC_SOCKET_URL = E2E.socketUrl;
// The per-platform addresses win over the shared one, so point those here too.
process.env.EXPO_PUBLIC_IOS_SOCKET_URL = E2E.socketUrl;
process.env.EXPO_PUBLIC_ANDROID_SOCKET_URL = E2E.socketUrl;

// jest-expo installs Expo's native `fetch`, which has no implementation in Node: every request would
// fail before leaving the process. Put a real one back before the app (axios) captures it.
const undici = require('undici');
const { Buffer } = require('buffer');
const http = require('http');

/**
 * undici's streamed reply bodies never finish inside Jest's VM once they are compressed or larger than
 * a few tens of KB, so requests go through Node's http and the whole reply is buffered first.
 */
const bufferedFetch = async (input, init) => {
  const request = new undici.Request(input, init);
  const hasBody = !['GET', 'HEAD'].includes(request.method) && request.body;
  const body = hasBody ? Buffer.from(await request.arrayBuffer()) : null;
  const headers = { ...Object.fromEntries(request.headers), 'accept-encoding': 'identity' };
  if (body) headers['content-length'] = String(body.length);

  return new Promise((settle, fail) => {
    // A reply that lands after the test file ended would run app code in a torn-down environment and
    // crash the whole run, so it is dropped.
    const resolve = (value) => { if (!globalThis.__e2eFinished) settle(value); };
    const reject = (error) => { if (!globalThis.__e2eFinished) fail(error); };
    const req = http.request(request.url, { method: request.method, headers, agent: false }, (res) => {
      const chunks = [];
      res.on('data', (chunk) => chunks.push(chunk));
      res.on('error', reject);
      res.on('end', () => {
        const replyHeaders = new undici.Headers();
        for (let i = 0; i < res.rawHeaders.length; i += 2) replyHeaders.append(res.rawHeaders[i], res.rawHeaders[i + 1]);
        const noBody = [204, 205, 304].includes(res.statusCode);
        resolve(new undici.Response(noBody ? null : Buffer.concat(chunks), { status: res.statusCode, statusText: res.statusMessage, headers: replyHeaders }));
      });
    });
    const abort = () => req.destroy(request.signal.reason || new Error('Aborted'));
    if (request.signal?.aborted) abort();
    else request.signal?.addEventListener('abort', abort, { once: true });
    req.on('error', (error) => reject(request.signal?.aborted ? request.signal.reason || error : new TypeError('fetch failed', { cause: error })));
    req.end(body || undefined);
  });
};
const network = { fetch: bufferedFetch, Headers: undici.Headers, Request: undici.Request, Response: undici.Response };
for (const [name, value] of Object.entries(network)) {
  Object.defineProperty(globalThis, name, { value, configurable: true, writable: true, enumerable: true });
}
