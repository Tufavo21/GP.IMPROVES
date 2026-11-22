// Dibuja el comunicado en un canvas para descargarlo (story 1080×1920 o A4 a 150 ppp 1240×1754)
// con la MISMA plantilla que la hoja de la web: logo y "La Jarana / Rubielos de Mora", titular en
// mayúsculas negrita con capital de 3 líneas, puntos y subpuntos numerados con negrita cursiva,
// sello oficial abajo a la derecha (multiply, girado) y pie a tres columnas.
// Si el texto no cabe, reduce la letra hasta que cabe: nada se sale del marco.
import { ESLOGAN, FIRMA, PAGINA, PROPORCIONADO, tramos } from '../content/comunicados.js';

export const FORMATOS = { story: { w: 1080, h: 1920, nombre: 'story' }, a4: { w: 1240, h: 1754, nombre: 'a4' } };
const INK = '#111111', SKY = '#74ace5';
const SERIF = 'Georgia, "Iowan Old Style", "Palatino Linotype", "Book Antiqua", "Noto Serif", "Times New Roman", serif';
const SANS = '"Inter Variable", Inter, system-ui, sans-serif';
const STAMP_DEG = -8;

const load = (src) => new Promise((ok, ko) => { const i = new Image(); i.onload = () => ok(i); i.onerror = ko; i.src = src; });
const fSerif = (px, b) => `${b ? 'italic 700 ' : '400 '}${px}px ${SERIF}`;

// Palabras a partir de los tramos (normal / negrita cursiva). Una palabra puede tener varias
// partes con estilos distintos sin espacio entre ellas ("Dios" en negrita + "." normal).
function palabras(texto, negrita) {
  const out = []; let cur = null;
  for (const r of tramos(texto, negrita)) {
    for (const piece of r.t.split(/(\s+)/)) {
      if (!piece) continue;
      if (/^\s+$/.test(piece)) { cur = null; continue; }
      if (!cur) { cur = { parts: [] }; out.push(cur); }
      cur.parts.push({ t: piece, b: r.b });
    }
  }
  return out;
}
const anchoPal = (g, word, font) => word.parts.reduce((a, p) => { g.font = font(p.b); return a + g.measureText(p.t).width; }, 0);

// Corta en líneas: anchoEn(nLinea) da el ancho disponible de cada línea. Palabras más largas
// que la línea se trocean por caracteres (así nunca se salen del marco).
function enLineas(g, words, anchoEn, font) {
  const out = []; let line = [], w = 0;
  g.font = font(false); const sp = g.measureText(' ').width;
  const flush = () => { out.push(line); line = []; w = 0; };
  for (const word of words) {
    let ww = anchoPal(g, word, font);
    if (line.length && w + sp + ww > anchoEn(out.length)) flush();
    if (ww > anchoEn(out.length)) { // palabra imposible: se parte por caracteres
      const b = word.parts[0].b; g.font = font(b);
      let chunk = '';
      for (const ch of word.parts.map((p) => p.t).join('')) {
        if (chunk && g.measureText(chunk + ch).width > anchoEn(out.length)) { line.push({ parts: [{ t: chunk, b }] }); flush(); chunk = ch; } else chunk += ch;
      }
      word.parts = [{ t: chunk, b }]; ww = g.measureText(chunk).width;
    }
    w += (line.length ? sp : 0) + ww;
    line.push(word);
  }
  if (line.length) flush();
  return out;
}

const anchoLinea = (g, line, font) => { g.font = font(false); const sp = g.measureText(' ').width; return line.reduce((a, p) => a + anchoPal(g, p, font), 0) + sp * (line.length - 1); };
function pintaLinea(g, line, x, y, font, put, ancho = 0) {
  g.font = font(false); const sp = g.measureText(' ').width;
  const extra = ancho && line.length > 1 ? Math.max(0, (ancho - anchoLinea(g, line, font)) / (line.length - 1)) : 0; // justificado
  for (const word of line) {
    for (const p of word.parts) { g.font = font(p.b); put(p.t, x, y); x += g.measureText(p.t).width; }
    x += sp + extra;
  }
}

// Pinta (o mide, con dry) el cuerpo desde y0. em = tamaño base de letra. Devuelve { y, sello }.
function cuerpo(g, c, { x0, inner, y0, em, dry, selloSize }) {
  const put = (t, x, y) => { if (!dry) g.fillText(t, x, y); };
  g.fillStyle = INK; g.textBaseline = 'alphabetic';
  let y = y0;
  // Titular: capital "L" de 3 líneas + resto justificado en negrita mayúsculas.
  const tf = (_b) => `800 ${em * 1.07}px ${SANS}`, tlh = em * 1.07 * 1.26;
  const cap = c.titular.charAt(0);
  // Capital: su altura de letra ocupa justo las 3 primeras líneas del titular.
  const capH = tlh * 2 + em * 1.07 * 0.74;
  g.font = `900 100px ${SANS}`;
  const asc100 = g.measureText(cap).actualBoundingBoxAscent || 73;
  const capF = `900 ${(100 * capH) / asc100}px ${SANS}`;
  g.font = capF;
  const capW = g.measureText(cap).width + em * 0.3;
  const tl = enLineas(g, palabras(c.titular.slice(1), []), (n) => (n < 3 ? inner - capW : inner), tf);
  const capTop = y + tlh * 0.24;
  if (!dry) { g.font = capF; put(cap, x0, capTop + capH); }
  tl.forEach((line, i) => {
    const xs = i < 3 ? x0 + capW : x0, w = i < 3 ? inner - capW : inner;
    y += tlh;
    pintaLinea(g, line, xs, y - tlh * 0.22, tf, put, i < tl.length - 1 ? w : 0);
  });
  y = Math.max(y, capTop + capH) + em * 1.7;

  // Puntos
  const lh = em * 1.42, ind = em * 2.45;
  const pf = (b) => fSerif(em, b);
  let sello = null;
  c.puntos.forEach((p, i) => {
    const ultimo = i === c.puntos.length - 1;
    const yStart = y;
    if (ultimo) sello = { x: x0 + inner - selloSize + em * 0.2, y: yStart + em * 0.3, s: selloSize };
    // ancho de línea según si esa línea cae junto al sello
    const anchoBase = (indent) => (n, yTop) => {
      const full = inner - indent;
      if (!sello) return full;
      const top = yTop + n * lh, bot = top + lh;
      return bot > sello.y && top < sello.y + sello.s ? full - selloSize - em * 0.5 : full;
    };
    g.font = pf(false); put(`${i + 1}.`, x0, y + lh * 0.78);
    const lines = enLineas(g, palabras(p.texto, p.negrita), (n) => anchoBase(ind)(n, y), pf);
    lines.forEach((l) => { pintaLinea(g, l, x0 + ind, y + lh * 0.78, pf, put); y += lh; });
    (p.subpuntos || []).forEach((s, j) => {
      g.font = pf(false); put(`${j + 1}.`, x0 + ind, y + lh * 0.78);
      const sl = enLineas(g, palabras(s.texto, s.negrita), (n) => anchoBase(ind * 2)(n, y), pf);
      sl.forEach((l) => { pintaLinea(g, l, x0 + ind * 2, y + lh * 0.78, pf, put); y += lh; });
    });
    if (p.destacado) {
      y += em * 0.85;
      const df = (_b) => fSerif(em * 1.32, true), dlh = em * 1.32 * 1.3;
      const yd = y, dw = (n) => anchoBase(ind)(0, yd + n * dlh);
      const dl = enLineas(g, palabras(p.destacado, []), dw, df);
      dl.forEach((l, n) => { const w = dw(n); const lw = anchoLinea(g, l, df); pintaLinea(g, l, x0 + ind + (w - lw) / 2, y + dlh * 0.78, df, put); y += dlh; });
    }
    if (ultimo) y = Math.max(y, sello.y + sello.s);
    else y += em * 1.15;
  });
  // sin puntos: el sello va igualmente abajo a la derecha
  if (!sello) { sello = { x: x0 + inner - selloSize, y, s: selloSize }; y += selloSize; }
  return { y, sello };
}

export async function dibujaComunicado(c, formato = 'story') {
  const { w, h } = FORMATOS[formato];
  await Promise.all([document.fonts?.load(`800 30px ${SANS}`), document.fonts?.load(`900 30px ${SANS}`)].filter(Boolean)).catch(() => {});
  const [logo, selloImg] = await Promise.all([load('/img/logo-linea.svg').catch(() => null), load('/img/sello.webp')]);
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const g = cv.getContext('2d');
  g.fillStyle = SKY; g.fillRect(0, 0, w, h);
  // Hoja de papel con sombra suave
  const m = Math.round(w * 0.05), px = m, py = m, pw = w - m * 2, ph = h - m * 2;
  g.save(); g.shadowColor = 'rgba(27,39,51,.28)'; g.shadowBlur = w * 0.03; g.shadowOffsetY = w * 0.01;
  g.fillStyle = '#fff'; g.fillRect(px, py, pw, ph); g.restore();
  const pad = Math.round(pw * 0.075), x0 = px + pad, inner = pw - pad * 2;

  // Pie fijo abajo (tres columnas + "Comunicado proporcionado por La Jarana")
  const base = pw / 720 * 17.5;
  const pieF = base * 0.78, pieY = py + ph - pad * 0.55;
  const propY = pieY, pieRowY = propY - pieF * 2.4;
  const limite = pieRowY - pieF * 2.2;

  const cabecera = (em, dry) => {
    let y = py + pad;
    const lh = em * 2.9 * (1369 / 1046);
    if (!dry && logo) {
      const lw = em * 2.9, off = document.createElement('canvas'); off.width = Math.ceil(lw * 2); off.height = Math.ceil(lh * 2);
      const og = off.getContext('2d'); og.drawImage(logo, 0, 0, off.width, off.height);
      og.globalCompositeOperation = 'source-in'; og.fillStyle = INK; og.fillRect(0, 0, off.width, off.height);
      g.drawImage(off, px + pw / 2 - lw / 2, y, lw, lh);
    }
    y += lh + em;
    g.fillStyle = INK; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.font = fSerif(em * 1.22, false);
    const tl = em * 1.22 * 1.32;
    if (!dry) { g.fillText('La Jarana', px + pw / 2, y + tl * 0.8); g.fillText('Rubielos de Mora', px + pw / 2, y + tl * 1.8); }
    g.textAlign = 'left';
    return y + tl * 2 + em * 1.7;
  };

  let k = 1, em, selloSize, res;
  for (;;) {
    em = base * k; selloSize = Math.min(inner * 0.25, em * 9.8);
    res = cuerpo(g, c, { x0, inner, y0: cabecera(em, true), em, dry: true, selloSize });
    if (res.y <= limite || k <= 0.4) break;
    k -= 0.03;
  }
  const y0 = cabecera(em, false);
  res = cuerpo(g, c, { x0, inner, y0, em, dry: false, selloSize });
  // Sello oficial: girado y estampado (multiply), sin recolorear.
  const s = res.sello;
  g.save(); g.globalCompositeOperation = 'multiply'; g.globalAlpha = 0.95;
  g.translate(s.x + s.s / 2, s.y + s.s / 2); g.rotate((STAMP_DEG * Math.PI) / 180);
  g.drawImage(selloImg, -s.s / 2, -s.s / 2, s.s, s.s); g.restore();

  // Pie
  g.fillStyle = INK; g.textBaseline = 'alphabetic'; g.font = fSerif(pieF, false);
  const col = inner / 3;
  g.textAlign = 'left'; g.fillText(ESLOGAN, x0, pieRowY, col - pieF);
  g.textAlign = 'center'; g.fillText(PAGINA, x0 + inner / 2, pieRowY, col - pieF);
  g.textAlign = 'right'; g.fillText(FIRMA, x0 + inner, pieRowY, col - pieF);
  g.fillStyle = 'rgba(17,17,17,.15)'; g.fillRect(x0, pieRowY + pieF * 0.9, inner, Math.max(1, pieF * 0.06));
  g.fillStyle = INK; g.textAlign = 'center'; g.font = `600 ${pieF * 0.92}px ${SANS}`;
  g.fillText(PROPORCIONADO, x0 + inner / 2, propY, inner);
  g.textAlign = 'left';
  return cv;
}

// Devuelve true si la descarga arrancó; false si el navegador no pudo generar la imagen.
export async function descargaComunicado(c, formato) {
  try {
    const cv = await dibujaComunicado(c, formato);
    const blob = await new Promise((ok) => cv.toBlob(ok, 'image/png'));
    if (!blob) return false;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = `comunicado-la-jarana-${FORMATOS[formato].nombre}.png`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    return true;
  } catch { return false; }
}
