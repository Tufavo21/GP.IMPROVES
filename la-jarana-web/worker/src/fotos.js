// "Manda tu foto": subida → R2 como PENDIENTE → aviso por correo → el moderador confirma → galería.
// NADA se publica sin aprobación. Bindings/variables (wrangler.toml):
//   FOTOS (R2), RL_KV + RL_MIN (límites; sin ellos la subida se cierra), NOTIFY_EMAIL, MAIL_FROM,
//   MAILER (send_email), PUBLIC_URL, ACCESS_TEAM + ACCESS_AUD (Cloudflare Access para /admin).
// Secretos (los pone Gonzalo con `npx wrangler secret put …`): TURNSTILE_SECRET, MOD_SECRET.
import { corsFor, clean, limitado, readLimited } from './util.js';

const EVENTOS = { tardeo: 'Tardeo', fiestas: 'Fiestas patronales', pajar: 'El pajar', otro: 'Otro' };
// El navegador ya reduce cada foto a ≤2560 px en JPEG (≈1-3 MB): el servidor acepta como mucho 6 MB por foto.
const MAX_FOTOS = 5, MAX_BYTES = 6 * 1024 * 1024, MAX_BODY = MAX_FOTOS * MAX_BYTES + 32 * 1024;
const SIETE_DIAS = 7 * 24 * 3600 * 1000;
const UUID = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';
const RE_ID = new RegExp(`^${UUID}$`);
const RE_PEND = new RegExp(`^pendientes/${UUID}$`);
const RE_GAL = new RegExp(`^galeria/(tardeo|fiestas|pajar|otro)/${UUID}$`);

const json = (b, s, h = {}) => new Response(JSON.stringify(b), { status: s, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...h } });
const html = (body, s = 200) => new Response(`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>La Jarana · fotos</title><style>body{font:16px/1.5 system-ui;margin:24px;max-width:960px;color:#1b2733}img{max-width:100%;border-radius:8px}.g{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:16px}.c{border:1px solid #ccd;padding:10px;border-radius:10px}button{min-height:44px;padding:0 14px;margin:4px 4px 0 0}</style>${body}`, { status: s, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'Content-Security-Policy': "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'", 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', 'X-Frame-Options': 'DENY' } });
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// ---------- Saneado de JPEG ----------
// Solo se aceptan JPEG (el navegador siempre re-codifica a JPEG). Se recorren TODOS los segmentos con un
// parser estricto y se conservan solo los necesarios para pintar la imagen: SOFn, DHT, DQT, DRI, SOS…,
// APP0 (JFIF), APP2 (perfil de color ICC) y APP14 (Adobe). Fuera APP1 (EXIF/XMP con GPS), APP3-13, APP15
// y comentarios (COM). Si algo no cuadra, se rechaza la foto.
const esJpeg = (b) => b.length > 4 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;
export function limpiaJpeg(b) {
  if (!esJpeg(b)) return null;
  const out = [b.subarray(0, 2)]; let i = 2;
  for (;;) {
    if (i + 4 > b.length || b[i] !== 0xff) return null;
    let m = b[i + 1];
    while (m === 0xff && i + 2 < b.length) { i++; m = b[i + 1]; } // relleno 0xFF permitido
    if (m === 0xda) { out.push(b.subarray(i)); break; } // SOS: a partir de aquí, datos de imagen
    if (m === 0xd9) return null; // EOI antes de la imagen
    const len = (b[i + 2] << 8) | b[i + 3];
    if (len < 2 || i + 2 + len > b.length) return null;
    const app = m >= 0xe0 && m <= 0xef;
    const quitar = (app && m !== 0xe0 && m !== 0xe2 && m !== 0xee) || m === 0xfe;
    if (!quitar) out.push(b.subarray(i, i + 2 + len));
    i += 2 + len;
  }
  const total = out.reduce((a, x) => a + x.length, 0); const r = new Uint8Array(total); let o = 0;
  for (const x of out) { r.set(x, o); o += x.length; }
  return r;
}

// ---------- Tokens firmados (HMAC) de un solo uso ----------
const b64u = (buf) => { let s = ''; for (const c of new Uint8Array(buf)) s += String.fromCharCode(c); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const unb64u = (s) => Uint8Array.from(atob(String(s).replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
async function clave(env) { return crypto.subtle.importKey('raw', new TextEncoder().encode(env.MOD_SECRET), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']); }
async function firma(env, datos) {
  const p = b64u(new TextEncoder().encode(JSON.stringify(datos)));
  const s = await crypto.subtle.sign('HMAC', await clave(env), new TextEncoder().encode(p));
  return `${p}.${b64u(s)}`;
}
async function verifica(env, token) {
  try {
    const [p, s] = String(token || '').split('.');
    if (!p || !s || !env.MOD_SECRET || String(env.MOD_SECRET).length < 24) return null;
    if (!(await crypto.subtle.verify('HMAC', await clave(env), unb64u(s), new TextEncoder().encode(p)))) return null;
    const d = JSON.parse(new TextDecoder().decode(unb64u(p)));
    return d && RE_ID.test(d.id) && typeof d.n === 'string' && d.exp > Date.now() ? d : null;
  } catch { return null; }
}
// Un token solo se puede CONSUMIR una vez (nonce en KV). Ver la miniatura no lo consume.
async function consume(env, d) {
  const k = `nonce:${d.n}`;
  if (await env.RL_KV.get(k)) return false;
  await env.RL_KV.put(k, '1', { expirationTtl: 8 * 24 * 3600 });
  return true;
}

// ---------- Cloudflare Access (JWT RS256) para /admin ----------
let certs = null, certsAt = 0;
async function accesoOk(req, env) {
  const jwt = req.headers.get('Cf-Access-Jwt-Assertion');
  if (!jwt || !env.ACCESS_TEAM || !env.ACCESS_AUD) return false;
  try {
    const [h, p, s] = jwt.split('.');
    const head = JSON.parse(new TextDecoder().decode(unb64u(h)));
    const pay = JSON.parse(new TextDecoder().decode(unb64u(p)));
    const ahora = Date.now() / 1000;
    const iss = `https://${env.ACCESS_TEAM}.cloudflareaccess.com`;
    if (head.alg !== 'RS256' || pay.iss !== iss) return false;
    if (!(Array.isArray(pay.aud) ? pay.aud : [pay.aud]).includes(env.ACCESS_AUD)) return false;
    if (!(pay.exp > ahora) || (pay.nbf && pay.nbf > ahora + 60) || (pay.iat && pay.iat > ahora + 60)) return false;
    if (!certs || Date.now() - certsAt > 3600e3) { certs = (await (await fetch(`${iss}/cdn-cgi/access/certs`)).json()).keys; certsAt = Date.now(); }
    const jwk = certs.find((k) => k.kid === head.kid);
    if (!jwk) return false;
    const key = await crypto.subtle.importKey('jwk', jwk, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
    return await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, unb64u(s), new TextEncoder().encode(`${h}.${p}`));
  } catch { return false; }
}
// POST del panel: mismo origen y petición del propio sitio (cubre formularios de otros sitios).
const mismoSitio = (req, url) => req.headers.get('Origin') === url.origin && (req.headers.get('Sec-Fetch-Site') || 'same-origin') === 'same-origin';

// ---------- Turnstile ----------
async function turnstileOk(env, token, ip) {
  if (!env.TURNSTILE_SECRET) return false;
  const fd = new FormData(); fd.append('secret', env.TURNSTILE_SECRET); fd.append('response', String(token || '').slice(0, 2048)); fd.append('remoteip', ip);
  const r = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body: fd }).catch(() => null);
  return !!(r && (await r.json().catch(() => ({}))).success);
}

// ---------- Correo de aviso (Cloudflare Email Routing, binding send_email "MAILER") ----------
// Los enlaces llevan a una página de CONFIRMACIÓN (GET no cambia nada), así los antivirus y las
// previsualizaciones del correo no pueden aprobar ni rechazar nada por su cuenta.
async function avisa(env, fotos) {
  if (!env.MAILER || !env.NOTIFY_EMAIL || !env.MAIL_FROM || !env.PUBLIC_URL) return;
  const { EmailMessage } = await import('cloudflare:email');
  const base = String(env.PUBLIC_URL).replace(/\/$/, '');
  const filas = await Promise.all(fotos.map(async (f) => {
    const exp = Date.now() + SIETE_DIAS;
    const [ver, decidir] = await Promise.all([firma(env, { id: f.id, a: 'ver', n: crypto.randomUUID(), exp }), firma(env, { id: f.id, a: 'decidir', n: crypto.randomUUID(), exp })]);
    return `<tr><td><img src="${base}/moderar/ver?t=${ver}" width="220" alt=""></td><td>${esc(EVENTOS[f.evento])}<br>${esc(f.nombre || 'Anónimo')}<br><a href="${base}/moderar?t=${decidir}">Revisar: aprobar o rechazar</a></td></tr>`;
  }));
  const cuerpo = `<p>Han llegado ${fotos.length} foto(s) nuevas para La Jarana. Están pendientes: no salen en la web hasta que las apruebes. El enlace caduca en 7 días y solo sirve una vez.</p><table cellpadding="8">${filas.join('')}</table>`;
  const raw = [
    `From: La Jarana <${env.MAIL_FROM}>`, `To: ${env.NOTIFY_EMAIL}`, 'Subject: Nueva foto para La Jarana (pendiente)',
    `Message-ID: <${crypto.randomUUID()}@${String(env.MAIL_FROM).split('@')[1]}>`, `Date: ${new Date().toUTCString()}`,
    'MIME-Version: 1.0', 'Content-Type: text/html; charset=utf-8', '', cuerpo,
  ].join('\r\n');
  await env.MAILER.send(new EmailMessage(env.MAIL_FROM, env.NOTIFY_EMAIL, raw)).catch(() => {});
}

async function sirve(env, key) {
  const o = await env.FOTOS.get(key);
  if (!o) return new Response('No encontrada', { status: 404 });
  return new Response(o.body, { headers: { 'Content-Type': 'image/jpeg', 'Cache-Control': key.startsWith('galeria/') ? 'public, max-age=86400' : 'no-store', 'X-Content-Type-Options': 'nosniff', 'Content-Disposition': 'inline' } });
}

async function decide(env, id, accion) {
  const pend = `pendientes/${id}`;
  const o = await env.FOTOS.get(pend);
  if (!o) return false; // ya decidida
  if (accion === 'aprobar') {
    const ev = Object.hasOwn(EVENTOS, o.customMetadata?.evento) ? o.customMetadata.evento : 'otro';
    await env.FOTOS.put(`galeria/${ev}/${id}`, await o.arrayBuffer(), { httpMetadata: { contentType: 'image/jpeg' }, customMetadata: { ...o.customMetadata, estado: 'aprobada' } });
  }
  await env.FOTOS.delete(pend);
  return true;
}

const RUTAS = new Set(['/fotos', '/galeria', '/moderar', '/moderar/ver', '/admin', '/admin/img']);

export async function rutasFotos(req, env, url) {
  const p = url.pathname;
  if (!RUTAS.has(p) && !p.startsWith('/img/galeria/')) return null;
  if (!env.FOTOS) return json({ error: 'no_config' }, 503);

  // Enlace del correo. GET: solo muestra la foto y los botones. POST (mismo sitio): decide y consume el token.
  if (p === '/moderar/ver') {
    const d = await verifica(env, url.searchParams.get('t'));
    return d && d.a === 'ver' ? sirve(env, `pendientes/${d.id}`) : html('<p>Enlace no válido o caducado.</p>', 403);
  }
  if (p === '/moderar') {
    if (!env.RL_KV) return html('<p>Moderación no configurada (falta RL_KV).</p>', 503);
    if (req.method === 'GET') {
      const t = url.searchParams.get('t');
      const d = await verifica(env, t);
      if (!d || d.a !== 'decidir') return html('<p>Enlace no válido o caducado.</p>', 403);
      const o = await env.FOTOS.head(`pendientes/${d.id}`);
      if (!o) return html('<p>Esta foto ya estaba decidida.</p>');
      const ver = await firma(env, { id: d.id, a: 'ver', n: crypto.randomUUID(), exp: Date.now() + 3600e3 });
      const boton = (acc, txt) => `<form method="post" style="display:inline"><input type="hidden" name="t" value="${esc(t)}"><input type="hidden" name="accion" value="${acc}"><button>${txt}</button></form>`;
      return html(`<h1>¿Publicar esta foto?</h1><p>${esc(EVENTOS[o.customMetadata?.evento] || '')} · ${esc(o.customMetadata?.nombre || 'Anónimo')}</p><img src="/moderar/ver?t=${esc(ver)}" alt=""><p>${boton('aprobar', '✅ Aprobar')}${boton('rechazar', '❌ Rechazar')}</p>`);
    }
    if (req.method === 'POST') {
      if (!mismoSitio(req, url)) return html('<p>Origen no válido.</p>', 403);
      const fd = await new Response(await readLimited(req, 4096).catch(() => new Uint8Array(0)), { headers: { 'Content-Type': req.headers.get('Content-Type') || '' } }).formData().catch(() => null);
      const d = fd && (await verifica(env, fd.get('t')));
      const acc = fd?.get('accion');
      if (!d || d.a !== 'decidir' || (acc !== 'aprobar' && acc !== 'rechazar')) return html('<p>Enlace no válido o caducado.</p>', 403);
      if (!(await consume(env, d))) return html('<p>Este enlace ya se usó.</p>', 409);
      const hecho = await decide(env, d.id, acc);
      return html(hecho ? `<p>Foto ${acc === 'aprobar' ? 'aprobada: ya sale en la galería' : 'rechazada y borrada'}.</p>` : '<p>Esta foto ya estaba decidida.</p>');
    }
    return html('', 405);
  }

  // Panel /admin: SOLO detrás de Cloudflare Access (además se valida el JWT aquí).
  if (p === '/admin' || p === '/admin/img') {
    if (!(await accesoOk(req, env))) return html('<p>Acceso restringido.</p>', 403);
    if (p === '/admin/img') { const k = url.searchParams.get('k') || ''; return RE_PEND.test(k) || RE_GAL.test(k) ? sirve(env, k) : html('', 400); }
    if (req.method === 'POST') {
      if (!mismoSitio(req, url)) return html('<p>Origen no válido.</p>', 403);
      const fd = await new Response(await readLimited(req, 4096).catch(() => new Uint8Array(0)), { headers: { 'Content-Type': req.headers.get('Content-Type') || '' } }).formData().catch(() => null);
      const id = String(fd?.get('id') || ''), acc = String(fd?.get('accion') || ''), k = String(fd?.get('k') || '');
      if (RE_ID.test(id) && (acc === 'aprobar' || acc === 'rechazar')) await decide(env, id, acc);
      if (acc === 'borrar' && RE_GAL.test(k)) await env.FOTOS.delete(k);
      return Response.redirect(`${url.origin}/admin`, 303);
    }
    if (req.method !== 'GET') return html('', 405);
    const [pend, gal] = await Promise.all([env.FOTOS.list({ prefix: 'pendientes/', include: ['customMetadata'] }), env.FOTOS.list({ prefix: 'galeria/', include: ['customMetadata'] })]);
    const card = (o, botones) => `<div class="c"><img src="/admin/img?k=${encodeURIComponent(o.key)}" alt=""><p>${esc(EVENTOS[o.customMetadata?.evento] || '')} · ${esc(o.customMetadata?.nombre || 'Anónimo')}</p>${botones}</div>`;
    const form = (campos, txt) => `<form method="post" style="display:inline">${campos}<button>${txt}</button></form>`;
    const pendientes = pend.objects.filter((o) => RE_PEND.test(o.key));
    const publicadas = gal.objects.filter((o) => RE_GAL.test(o.key));
    return html(`<h1>Fotos de La Jarana</h1><h2>Pendientes (${pendientes.length})</h2><div class="g">${pendientes.map((o) => { const id = o.key.split('/')[1]; return card(o, form(`<input type="hidden" name="id" value="${esc(id)}"><input type="hidden" name="accion" value="aprobar">`, 'Aprobar') + form(`<input type="hidden" name="id" value="${esc(id)}"><input type="hidden" name="accion" value="rechazar">`, 'Rechazar')); }).join('')}</div><h2>Publicadas (${publicadas.length})</h2><div class="g">${publicadas.map((o) => card(o, form(`<input type="hidden" name="k" value="${esc(o.key)}"><input type="hidden" name="accion" value="borrar">`, 'Borrar'))).join('')}</div>`);
  }

  // Imágenes aprobadas (solo galeria/<evento>/<uuid>).
  if (p.startsWith('/img/galeria/')) {
    const k = p.slice(5);
    return RE_GAL.test(k) ? sirve(env, k) : new Response('No', { status: 400 });
  }

  const cors = corsFor(req, env);
  if (!cors) return new Response('Forbidden', { status: 403 });
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });

  // Listado público de la galería (solo aprobadas).
  if (p === '/galeria' && req.method === 'GET') {
    const l = await env.FOTOS.list({ prefix: 'galeria/' });
    return json({ fotos: l.objects.filter((o) => RE_GAL.test(o.key)).map((o) => ({ evento: o.key.split('/')[1], url: `${url.origin}/img/${o.key}` })) }, 200, { ...cors, 'Cache-Control': 'public, max-age=60' });
  }

  // Subida.
  if (p === '/fotos' && req.method === 'POST') {
    // Sin límites configurados, la subida se cierra (fallo cerrado).
    if (!env.RL_MIN || !env.RL_KV) return json({ error: 'no_config' }, 503, cors);
    const ip = req.headers.get('CF-Connecting-IP') || 'anon';
    const lim = await limitado(env, ip, 'f');
    if (lim) return json({ error: lim }, 429, cors);
    if (!(req.headers.get('Content-Type') || '').startsWith('multipart/form-data')) return json({ error: 'formato' }, 415, cors);
    if (Number(req.headers.get('Content-Length') || 0) > MAX_BODY) return json({ error: 'size' }, 413, cors);
    let fd;
    try {
      const bytes = await readLimited(req, MAX_BODY);
      fd = await new Response(bytes, { headers: { 'Content-Type': req.headers.get('Content-Type') } }).formData();
    } catch { return json({ error: 'size' }, 413, cors); }
    if (clean(fd.get('web'), 50)) return json({ ok: true }, 200, cors); // honeypot
    if (fd.get('autoriza') !== 'si') return json({ error: 'autoriza' }, 400, cors);
    if (!(await turnstileOk(env, fd.get('cf-turnstile-response'), ip))) return json({ error: 'turnstile' }, 403, cors);
    const evento = Object.hasOwn(EVENTOS, fd.get('evento')) ? fd.get('evento') : null;
    if (!evento) return json({ error: 'evento' }, 400, cors);
    const nombre = clean(fd.get('nombre'), 40);
    const files = fd.getAll('fotos').filter((f) => f && typeof f === 'object');
    if (!files.length || files.length > MAX_FOTOS) return json({ error: 'numero' }, 400, cors);
    // Primero se validan y limpian TODAS; solo si todas valen se guardan (y si falla un put, se deshace).
    const limpias = [];
    for (const f of files) {
      if (f.size > MAX_BYTES) return json({ error: 'size' }, 413, cors);
      const b = limpiaJpeg(new Uint8Array(await f.arrayBuffer()));
      if (!b) return json({ error: 'tipo' }, 415, cors);
      limpias.push(b);
    }
    const guardadas = [];
    try {
      for (const b of limpias) {
        const id = crypto.randomUUID();
        await env.FOTOS.put(`pendientes/${id}`, b, { httpMetadata: { contentType: 'image/jpeg' }, customMetadata: { evento, nombre, fecha: new Date().toISOString(), estado: 'pendiente' } });
        guardadas.push({ id, evento, nombre });
      }
    } catch {
      await Promise.all(guardadas.map((g) => env.FOTOS.delete(`pendientes/${g.id}`).catch(() => {})));
      return json({ error: 'almacen' }, 500, cors);
    }
    await avisa(env, guardadas);
    return json({ ok: true, pendientes: guardadas.length }, 200, cors);
  }
  return json({ error: 'not_found' }, 404, cors);
}
