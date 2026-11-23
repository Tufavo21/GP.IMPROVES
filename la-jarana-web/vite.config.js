import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

// Cabeceras de seguridad (Regla 8). En producción las sirve vercel.json / public/_headers;
// aquí se replican en `vite preview` (CSP completa) y en dev (sin CSP: rompería el HMR).
// Orígenes externos permitidos, y por qué:
//  · tiles.openfreemap.org → estilo, teselas vectoriales, sprites y fuentes del mapa (sin clave)
//  · s3.amazonaws.com → teselas de relieve "terrarium" (AWS Open Data, sin clave)
//  · *.workers.dev → Worker propio que genera los comunicados (la clave de Gemini vive solo allí)
const CSP = [
  "default-src 'self'",
  "script-src 'self' https://challenges.cloudflare.com",
  "style-src 'self' 'unsafe-inline'", // Motion y MapLibre escriben estilos inline
  "img-src 'self' data: blob: https://tiles.openfreemap.org https://s3.amazonaws.com https://*.workers.dev",
  "font-src 'self'",
  "connect-src 'self' https://tiles.openfreemap.org https://s3.amazonaws.com https://*.workers.dev https://challenges.cloudflare.com",
  "worker-src 'self' blob:", // MapLibre usa web workers en blob:
  "child-src blob:; frame-src https://challenges.cloudflare.com",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
  "frame-ancestors 'none'",
].join('; ');

const SECURITY = {
  'X-Frame-Options': 'DENY',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Strict-Transport-Security': 'max-age=63072000; includeSubDomains; preload',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=()',
};

const headers = (full) => (_req, res, next) => {
  for (const [k, v] of Object.entries(SECURITY)) res.setHeader(k, v);
  if (full) res.setHeader('Content-Security-Policy', CSP);
  next();
};

// Canonical y JSON-LD: el dominio aún no existe → solo se emite canonical/og:url si hay SITE_URL.
const seo = () => ({
  name: 'jarana-seo',
  transformIndexHtml() {
    const site = (process.env.SITE_URL || '').replace(/\/$/, '');
    const tags = [];
    if (site) {
      tags.push({ tag: 'link', attrs: { rel: 'canonical', href: site + '/' }, injectTo: 'head' });
      tags.push({ tag: 'meta', attrs: { property: 'og:url', content: site + '/' }, injectTo: 'head' });
    }
    // Previsualización al compartir: logo + sello oficial (public/og-image.jpg, 1200×630).
    const og = (site || '') + '/og-image.jpg';
    tags.push({ tag: 'meta', attrs: { property: 'og:image', content: og }, injectTo: 'head' });
    tags.push({ tag: 'meta', attrs: { property: 'og:image:width', content: '1200' }, injectTo: 'head' });
    tags.push({ tag: 'meta', attrs: { property: 'og:image:height', content: '630' }, injectTo: 'head' });
    tags.push({ tag: 'meta', attrs: { property: 'og:image:alt', content: 'Logo de La Jarana y su sello oficial' }, injectTo: 'head' });
    tags.push({ tag: 'meta', attrs: { name: 'twitter:card', content: 'summary_large_image' }, injectTo: 'head' });
    tags.push({ tag: 'meta', attrs: { name: 'twitter:image', content: og }, injectTo: 'head' });
    const ld = {
      '@context': 'https://schema.org',
      '@type': 'Organization',
      name: 'La Jarana',
      slogan: 'Make Rubielos Great Again',
      description: 'Peña de Rubielos de Mora (Teruel).',
      sameAs: ['https://www.instagram.com/_lajarana/'],
      address: { '@type': 'PostalAddress', addressLocality: 'Rubielos de Mora', addressRegion: 'Teruel', addressCountry: 'ES' },
      ...(site ? { url: site + '/' } : {}),
    };
    tags.push({ tag: 'script', attrs: { type: 'application/ld+json' }, children: JSON.stringify(ld), injectTo: 'head' });
    return tags;
  },
});

const sec = () => ({
  name: 'jarana-headers',
  configureServer(s) { s.middlewares.use(headers(false)); },
  configurePreviewServer(s) { s.middlewares.use(headers(true)); },
});

// Comunicados publicados: solo los marcados con "publicar": true, tanto en src/content/comunicados.json
// (formato de la web) como en el archivo de comunicados reales (la-jarana-assets/comunicados/comunicados.json).
// Se filtra en el build: los no publicados no llegan al JS de la web.
const COM_WEB = fileURLToPath(new URL('./src/content/comunicados.json', import.meta.url));
const COM_REAL = fileURLToPath(new URL('./la-jarana-assets/comunicados/comunicados.json', import.meta.url));
const desdeReal = (c) => ({
  id: c.id, fecha: String(c.fecha || ''), motivo: String(c.motivo || ''), emisor: String(c.emisor || 'La Jarana'), titular: c.apertura,
  puntos: (c.puntos || []).map((p) => {
    const negrita = [];
    const texto = String(p).replace(/\*\*([^*]+)\*\*/g, (_, m) => { negrita.push(m.trim()); return m; });
    return { texto, negrita };
  }),
});
const comunicados = () => ({
  name: 'jarana-comunicados',
  resolveId: (id) => (id === 'virtual:comunicados' ? '\0virtual:comunicados' : null),
  load(id) {
    if (id !== '\0virtual:comunicados') return null;
    this.addWatchFile(COM_WEB); this.addWatchFile(COM_REAL);
    const web = JSON.parse(readFileSync(COM_WEB, 'utf8')).filter((c) => c.publicar === true);
    const ids = new Set(web.map((c) => c.id));
    const real = existsSync(COM_REAL) ? (JSON.parse(readFileSync(COM_REAL, 'utf8')).comunicados || []) : [];
    const extra = real.filter((c) => c.publicar === true && !ids.has(c.id)).reverse().map(desdeReal);
    return `export default ${JSON.stringify([...web, ...extra])};`;
  },
});

export { CSP };

export default defineConfig({
  plugins: [react(), seo(), sec(), comunicados()],
  server: { port: 5210, strictPort: true },
  build: { target: 'es2022', chunkSizeWarningLimit: 1100 },
});
