import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { apiMiddleware } from './server/api.js';
import { headersMiddleware } from './server/security.js';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { extname, join } from 'node:path';

// Vista previa al compartir el enlace (WhatsApp, redes): og:image necesita dirección absoluta y sale de SITE_URL al compilar.
// Además, si hay API de reservas (VITE_BOOKING_API), se añade su origen al connect-src de dist/_headers.
const envOf = () => ({ ...loadEnv('production', process.cwd(), ''), ...process.env });
const salesHead = () => ({
  name: 'tridom-sales-head',
  transformIndexHtml(html) {
    const site = (envOf().SITE_URL || 'https://demo-sistema-garaje.suligonserv.workers.dev').replace(/\/$/, ''); // FALTA: dominio definitivo (SITE_URL)
    const img = `${site}/og-image.png`;
    return html.replace('</head>', `    <meta property="og:image" content="${img}" />
    <meta name="twitter:image" content="${img}" />
  </head>`);
  },
  closeBundle() {
    const api = envOf().VITE_BOOKING_API;
    if (!api) return;
    const f = join(import.meta.dirname, 'dist', '_headers');
    try { const origin = new URL(api).origin; writeFileSync(f, readFileSync(f, 'utf8').replace("connect-src 'self'", `connect-src 'self' ${origin}`)); } catch { /* sin _headers: nada que ajustar */ }
  },
});

// Como en server/index.js: un fichero con extensión que no existe es 404, no la carcasa de la app.
const missingFile = (req, res, next) => {
  let path;
  try { path = decodeURIComponent(req.url.split('?')[0]); } catch { res.statusCode = 400; res.end(); return; }
  if (!path.startsWith('/api/') && extname(path) && !existsSync(join(import.meta.dirname, 'dist', path))) { res.statusCode = 404; res.end('No encontrado'); return; }
  next();
};

// La API de demo (server/api.js) se monta también en dev y en preview, así el panel y la consulta
// pasan siempre por servidor. La CSP completa solo va con el build (en dev rompería el HMR).
const demoApi = () => ({
  name: 'tridom-garage-api',
  configureServer(server) { server.middlewares.use(headersMiddleware({ full: false })); server.middlewares.use(apiMiddleware); },
  configurePreviewServer(server) { server.middlewares.use(headersMiddleware({ full: true })); server.middlewares.use(missingFile); server.middlewares.use(apiMiddleware); },
});

export default defineConfig({
  plugins: [react(), demoApi(), salesHead()],
  server: { port: 5200, strictPort: true },
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 1100, // three va entero en el chunk diferido de la escena
  },
});
