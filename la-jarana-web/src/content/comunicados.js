// Comunicados oficiales: salen de comunicados.json. Para publicar uno nuevo basta con añadir una entrada con "publicar": true
// entrada AL PRINCIPIO del array (el más reciente arriba). Campos:
//   fecha      → "14 de septiembre" (se muestra como "Comunicado · fecha")
//   motivo     → frase corta para el archivo ("Horario de la piscina")
//   emisor     → quien firma la cabecera (por defecto "La Jarana")
//   titular    → primera frase, en MAYÚSCULAS (la primera letra sale como capital grande)
//   puntos[]   → { texto, negrita?: [frases], subpuntos?: [{ texto, negrita? }], destacado?: "línea centrada y grande" }
// "negrita" son frases EXACTAS del texto que salen en negrita cursiva.
// Solo los publicados ("publicar": true): los filtra el plugin jarana-comunicados de vite.config.js.
import DATA from 'virtual:comunicados';

export const FIRMA = 'CEO of Gúdar-Javalambre';
export const ESLOGAN = 'Make Rubielos Great Again';
export const PAGINA = '1 de 2';
export const PROPORCIONADO = 'Comunicado proporcionado por La Jarana';
export const CREADO = 'Comunicado creado por La Jarana';
export const FORMULA = 'LA JARANA, EN SU INCANSABLE AFÁN DE HACER RUBIELOS GRANDE OTRA VEZ, VIENE A DISPONER, PARA CUANTOS AQUELLOS INTERESE, LO SIGUIENTE:';

const norm = (p) => ({
  texto: String(p.texto || ''),
  negrita: Array.isArray(p.negrita) ? p.negrita.filter(Boolean) : [],
  subpuntos: Array.isArray(p.subpuntos) ? p.subpuntos.map(norm) : [],
  destacado: p.destacado ? String(p.destacado) : '',
});

// Diapositivas para el modo historias: titular, cada punto y cada subpunto.
const slidesDe = (c) => [
  c.titular,
  ...c.puntos.flatMap((p, i) => [
    `${i + 1}. ${p.texto}${p.destacado ? ` ${p.destacado}` : ''}`,
    ...p.subpuntos.map((s, j) => `${i + 1}.${j + 1}. ${s.texto}`),
  ]),
];

export const COMUNICADOS = DATA.map((c, i) => {
  const out = { id: c.id || `c${DATA.length - i}`, fecha: String(c.fecha || ''), motivo: String(c.motivo || ''), emisor: String(c.emisor || 'La Jarana'), titular: String(c.titular || FORMULA), puntos: (c.puntos || []).map(norm) };
  return { ...out, slides: slidesDe(out) };
});

// Trocea un texto en tramos normales y en negrita cursiva según las frases marcadas.
export function tramos(texto, negrita = []) {
  const frases = [...new Set(negrita)].filter((f) => f && texto.includes(f)).sort((a, b) => b.length - a.length);
  if (!frases.length) return [{ t: texto, b: false }];
  const re = new RegExp(`(${frases.map((f) => f.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`, 'g');
  return texto.split(re).filter(Boolean).map((t) => ({ t, b: frases.includes(t) }));
}

// Fecha de hoy al estilo de los comunicados ("21 de noviembre").
export const fechaHoy = () => new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'long', timeZone: 'Europe/Madrid' }).format(new Date());
