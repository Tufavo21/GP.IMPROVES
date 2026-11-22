// Utilidades compartidas por los endpoints del Worker.
export function corsFor(req, env) {
  const origin = req.headers.get('Origin') || '';
  const allowed = String(env.ALLOWED_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean);
  if (!allowed.includes(origin)) return null;
  return { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Max-Age': '86400', Vary: 'Origin' };
}

export const clean = (s, n) => String(s ?? '').replace(/[\u0000-\u001F\u007F<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, n);

// Límites: 5/min por IP (binding RL_MIN) y 30/día por IP + tope global diario (KV RL_KV, aproximado:
// KV no tiene incremento atómico). CORS no es autenticación: cualquiera puede llamar al Worker.
export async function limitado(env, ip, prefijo = 'd') {
  if (env.RL_MIN) { const { success } = await env.RL_MIN.limit({ key: `${prefijo}:${ip}` }); if (!success) return 'rate'; }
  if (!env.RL_KV) return null;
  const day = new Date().toISOString().slice(0, 10);
  const ipKey = `${prefijo}:${day}:${ip}`, allKey = `${prefijo}g:${day}`;
  const [n, g] = await Promise.all([env.RL_KV.get(ipKey), env.RL_KV.get(allKey)]).then((v) => v.map((x) => Number(x || 0)));
  if (n >= 30 || g >= Number(env.GLOBAL_DAILY_MAX || 500)) return 'rate_day';
  await Promise.all([
    env.RL_KV.put(ipKey, String(n + 1), { expirationTtl: 60 * 60 * 26 }),
    env.RL_KV.put(allKey, String(g + 1), { expirationTtl: 60 * 60 * 26 }),
  ]);
  return null;
}

// Lee como mucho `max` bytes del cuerpo aunque falte o mienta Content-Length.
export async function readLimited(req, max) {
  if (!req.body) return new Uint8Array(0);
  const reader = req.body.getReader(); const chunks = []; let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > max) { await reader.cancel(); throw new Error('size'); }
    chunks.push(value);
  }
  const buf = new Uint8Array(size); let off = 0;
  for (const c of chunks) { buf.set(c, off); off += c.byteLength; }
  return buf;
}
