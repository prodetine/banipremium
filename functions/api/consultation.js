import { json } from '../_utils.js';

const siteOrigin = 'https://prodetine.github.io';
const pagesOrigin = 'https://banizhochki.pages.dev';
const upstream = 'https://functions.yandexcloud.net/d4e7krvllu4d6glh521n';
const maxBodyBytes = 12000;

export async function onRequest({ request }) {
  const origin = request.headers.get('Origin');
  if (origin && origin !== siteOrigin && origin !== pagesOrigin) {
    return json({ error: 'Forbidden' }, 403);
  }
  const headers = {
    'Access-Control-Allow-Origin': origin || siteOrigin,
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Cache-Control': 'no-store',
    Vary: 'Origin'
  };

  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers });
  if (request.method !== 'POST') return json({ error: 'Method not allowed' }, 405, headers);
  if (request.headers.get('Content-Type')?.split(';')[0].trim() !== 'application/json') {
    return json({ error: 'Unsupported media type' }, 415, headers);
  }
  if (!request.body) return json({ error: 'Invalid request' }, 400, headers);

  const reader = request.body.getReader();
  const body = new Uint8Array(maxBodyBytes);
  let length = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (length + value.length > maxBodyBytes) {
        await reader.cancel();
        return json({ error: 'Request too large' }, 413, headers);
      }
      body.set(value, length);
      length += value.length;
    }
  } catch {
    return json({ error: 'Invalid request' }, 400, headers);
  }

  try {
    const response = await fetch(upstream, {
      method: 'POST',
      headers: { Origin: siteOrigin, 'Content-Type': 'application/json' },
      body: body.subarray(0, length),
      redirect: 'error',
      signal: AbortSignal.timeout(20500)
    });
    const data = await response.json();
    return json(data, response.status, headers);
  } catch {
    return json({ error: 'Не удалось подтвердить отправку' }, 502, headers);
  }
}
