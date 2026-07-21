// Cloudflare Worker - Key Generator API

const KEYS_KV = 'alvin_ff_keys'; // KV namespace

addEventListener('fetch', event => {
  event.respondWith(handleRequest(event.request));
});

async function handleRequest(request) {
  const url = new URL(request.url);
  const path = url.pathname;

  // CORS headers
  const headers = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Content-Type': 'application/json'
  };

  if (request.method === 'OPTIONS') {
    return new Response(null, { headers, status: 200 });
  }

  try {
    // POST /api/generate
    if (path === '/api/generate' && request.method === 'POST') {
      const key = generateKey();
      const expiry = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();

      await ALVIN_FF_KEYS.put(key, JSON.stringify({
        created_at: new Date().toISOString(),
        expiry: expiry,
        used: false,
        device_id: null
      }));

      return new Response(JSON.stringify({
        success: true,
        key: key,
        expiry: expiry,
        duration: '24h'
      }), { headers, status: 200 });
    }

    // POST /api/check
    if (path === '/api/check' && request.method === 'POST') {
      const body = await request.json();
      const key = body.key?.toUpperCase();
      const device_id = body.device_id || '';

      const data = await ALVIN_FF_KEYS.get(key);
      if (!data) {
        return new Response(JSON.stringify({
          valid: false,
          message: 'Key tidak ditemukan!',
          code: 404
        }), { headers, status: 404 });
      }

      const keyData = JSON.parse(data);
      const now = new Date();
      const expiry = new Date(keyData.expiry);

      if (now > expiry) {
        return new Response(JSON.stringify({
          valid: false,
          message: 'Key sudah expired!',
          code: 403
        }), { headers, status: 403 });
      }

      if (keyData.used && keyData.device_id !== device_id) {
        return new Response(JSON.stringify({
          valid: false,
          message: 'Key sudah dipakai di device lain!',
          code: 403
        }), { headers, status: 403 });
      }

      // Mark as used
      keyData.used = true;
      keyData.device_id = device_id;
      keyData.activated_at = new Date().toISOString();
      await ALVIN_FF_KEYS.put(key, JSON.stringify(keyData));

      return new Response(JSON.stringify({
        valid: true,
        status: 'Active',
        expiry: keyData.expiry,
        duration: keyData.duration
      }), { headers, status: 200 });
    }

    // GET /api/status/:key
    const statusMatch = path.match(/^\/api\/status\/(.+)$/);
    if (statusMatch && request.method === 'GET') {
      const key = statusMatch[1].toUpperCase();
      const data = await ALVIN_FF_KEYS.get(key);

      if (!data) {
        return new Response(JSON.stringify({
          exists: false,
          message: 'Key not found'
        }), { headers, status: 404 });
      }

      const keyData = JSON.parse(data);
      const isExpired = new Date() > new Date(keyData.expiry);

      return new Response(JSON.stringify({
        exists: true,
        key: key,
        expiry: keyData.expiry,
        is_expired: isExpired,
        used: keyData.used
      }), { headers, status: 200 });
    }

    return new Response(JSON.stringify({ error: 'Not found' }), {
      headers,
      status: 404
    });

  } catch (e) {
    return new Response(JSON.stringify({
      error: e.message
    }), { headers, status: 500 });
  }
}

function generateKey() {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  let key = '';
  for (let i = 0; i < 15; i++) {
    key += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return `${key.slice(0,5)}-${key.slice(5,10)}-${key.slice(10,15)}`;
}
