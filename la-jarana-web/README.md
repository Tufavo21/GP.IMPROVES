# La Jarana · web de la peña (Rubielos de Mora)

React + Vite + Motion + three + MapLibre. `npm run dev` (5210) · `npm run build` · `npm run preview` (4210, con CSP).
Build con `SITE_URL=https://tu-dominio npm run build` para emitir canonical, og:url y `url` del JSON-LD.

## Assets (la-jarana-assets.zip)
- Vaso 3D: `src/lib/vaso3d.js` = módulo entregado (con `setFill`). Cambios mínimos: bucle en el ticker de Motion, cursor de la web, dispose completo.
- Textura: `public/img/vaso-textura.webp` · Merch: `public/img/merch/` · Pajar: `public/img/pajar/` · Logo color: `public/img/logo-color.webp`.
- Tipografía: `src/assets/fonts/MenckenStd-HeadNarrow.otf`. **Revisa la licencia**: si es de Adobe Fonts, servirla desde tu web puede no estar permitido.

## Generador de comunicados (Cloudflare Worker + Gemini)
La web funciona sin nada de esto: si no hay Worker, usa las plantillas locales (`src/content/plantillas.js`).
Para activar la IA, desde `worker/` en tu terminal:
1. `npx wrangler login`
2. `npx wrangler secret put GEMINI_API_KEY` ← la clave la escribes tú ahí; no va en ningún archivo.
3. Edita `ALLOWED_ORIGINS` en `worker/wrangler.toml` con tu dominio real.
4. (Opcional, límite de 30/día) `npx wrangler kv namespace create RL_KV` y descomenta el bloque en `wrangler.toml`.
5. `npx wrangler deploy` → te da `https://la-jarana-comunicados.<tu-cuenta>.workers.dev`.
6. Build de la web con `VITE_COMUNICADO_API=<esa URL> npm run build`.
Modelo por defecto `gemini-2.5-flash` (cámbialo con la variable `GEMINI_MODEL` si Google lo retira).

## Generador con IA y "Manda tu foto" (Cloudflare Worker en `worker/`)
Rutas: `POST /preguntas`, `POST /redactar` (Gemini con guía de estilo + 4-5 comunicados reales como ejemplo),
`POST /fotos`, `GET /galeria`, `/img/galeria/…`, `/moderar` (enlace del correo → confirmar → POST) y `/admin`.
Sin Worker la web funciona igual: plantillas locales para el generador y aviso de Instagram para las fotos.

Pasos (en `worker/`, en tu terminal):
1. `npx wrangler login`
2. `npx wrangler r2 bucket create la-jarana-fotos`
3. `npx wrangler kv namespace create RL_KV` → pega el id en `wrangler.toml` (la subida de fotos NO funciona sin él).
4. Secretos: `npx wrangler secret put GEMINI_API_KEY`, `npx wrangler secret put TURNSTILE_SECRET`, `npx wrangler secret put MOD_SECRET` (cadena aleatoria larga, ≥24 caracteres).
5. En Cloudflare: Email Routing con `baguenita2@gmail.com` verificado y un remitente de tu dominio (`MAIL_FROM`); una aplicación de **Access** que proteja `/admin` (pon `ACCESS_TEAM` y `ACCESS_AUD`); un widget de **Turnstile**.
6. Rellena `PUBLIC_URL` y `ALLOWED_ORIGINS` en `wrangler.toml` y `npx wrangler deploy`.
7. Build de la web con `VITE_COMUNICADO_API=https://la-jarana.<cuenta>.workers.dev VITE_TURNSTILE_SITEKEY=<site key> npm run build`.

Fotos: el navegador las reduce a 2560 px y las re-codifica en JPEG (sin EXIF/GPS); el Worker solo acepta JPEG,
vuelve a quitar metadatos, las guarda como **pendientes** y avisa por correo. Nada sale en la galería sin aprobar.

## Mapa (modo GTA)
MapLibre + OpenFreeMap "liberty" (sin clave) + relieve terrarium de AWS Open Data. Pajar: 40.187750, -0.654778.
Los avisos de consola sobre iconos que faltan ("swimming_pool", "gate"…) vienen del estilo de OpenFreeMap, no de la web.

## Comunicados
Salen de `src/content/comunicados.json`: para publicar uno nuevo, añade una entrada AL PRINCIPIO del array (el más reciente arriba) con `fecha`, `titular`, `puntos` (`texto`, `negrita`, `subpuntos`, `destacado`). Las frases de `negrita` salen en negrita cursiva. El sello oficial (`public/img/sello.webp`, del PNG de `la-jarana-assets/sello/`) se estampa siempre abajo a la derecha.

## Pendiente (no inventado)
- Mockups de sudadera y peto (y pegatina V2) → `img` en `src/content/merch.json`.
- Fotos de ambiente → `src/assets/galeria/<tardeos|fiestas|pajar>/` (se detectan solas).
- Imagen estática del mapa para el fallback sin WebGL (ahora muestra la foto del interior del pajar).
- Año de fundación y dominio.
