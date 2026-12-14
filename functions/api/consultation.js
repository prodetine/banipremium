import { json } from '../_utils.js';
import { onRequestPost as sendToTelegram } from './telegram.js';

const siteOrigin = 'https://prodetine.github.io';
const allowedOrigins = new Set([siteOrigin, 'https://banizhochki.pages.dev', 'https://xn--80abnlbxbdtk0b.xn--p1ai', 'https://www.xn--80abnlbxbdtk0b.xn--p1ai']);
const maxBodyBytes = 12000;

export async function onRequest({ request, env }) {
  const origin = request.headers.get('Origin');
  if (origin && !allowedOrigins.has(origin)) {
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

  let data;
  try {
    const text = new TextDecoder().decode(body.subarray(0, length));
    if (text.length > 3000) return json({ error: 'Request too large' }, 413, headers);
    data = JSON.parse(text);
    if (!data || typeof data !== 'object' || Array.isArray(data)) {
      return json({ error: 'Invalid request' }, 400, headers);
    }
  } catch {
    return json({ error: 'Invalid request' }, 400, headers);
  }

  if (data.website) return json({ ok: true }, 200, headers);
  const name = String(data.name || '').trim().replace(/\s+/g, ' ');
  const phone = String(data.phone || '').replace(/[^\d+]/g, '');
  const digits = phone.replace(/\D/g, '');
  const elapsed = Number(data.elapsed);
  if (name.length < 2 || name.length > 80 || digits.length < 10 || digits.length > 15 ||
      data.consent !== true || !Number.isFinite(elapsed) || elapsed < 500) {
    return json({ error: 'Проверьте имя, телефон и согласие.' }, 400, headers);
  }

  const deadline = Date.parse(data.giftDeadline);
  const now = Date.now();
  const giftRequested = data.giftRequested === true && deadline > now && deadline <= now + 86400000;
  const relayRequest = new Request(request.url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${env.TELEGRAM_RELAY_KEY || ''}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ name, phone, quiz: data.quiz, consent: true, giftRequested })
  });
  const result = await sendToTelegram({ request: relayRequest, env });
  return new Response(result.body, { status: result.status, headers: { ...headers, 'Content-Type': 'application/json; charset=utf-8' } });
}
