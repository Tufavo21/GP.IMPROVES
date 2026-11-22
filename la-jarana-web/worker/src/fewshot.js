// Few-shot del generador: guía de estilo + 4-5 comunicados reales de La Jarana elegidos por afinidad al tema.
// Fuente única: la-jarana-assets/comunicados/comunicados.json (personas anonimizadas como [PERSONA]).
// Import JSON sin atributos: lo empaqueta esbuild (Wrangler) en cualquier versión.
import CORPUS from '../../la-jarana-assets/comunicados/comunicados.json';

const STOP = new Set('para como esta este estos estas pero porque cuando donde desde hasta sobre entre todo todos todas tiene tienen hace hacer ser sera muy mas menos que del los las una unos unas con sin por cada lo la el de en y a al se su sus nos nuestra nuestro jarana rubielos'.split(' '));
const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
const tokens = (s) => new Set(norm(s).split(/[^a-z0-9]+/).filter((w) => w.length >= 4 && !STOP.has(w)));

const DOCS = (CORPUS.comunicados || []).map((c, i) => {
  const texto = [c.apertura, ...(c.puntos || []), c.cierre].filter(Boolean).join('\n');
  return { i, c, tok: tokens(`${c.id} ${c.formato || ''} ${texto} ${c.nota || ''}`) };
});

// Elige ejemplos: los que más palabras comparten con el tema; si hay pocos, completa primero con los
// oficiales más recientes y, si aún faltan, con cualquier otro formato.
export function ejemplos(tema, n = 5, min = 4) {
  const t = tokens(tema);
  const elegidos = DOCS.map((d) => {
    let s = 0;
    for (const w of t) { if (d.tok.has(w)) s += 2; else if ([...d.tok].some((x) => x.startsWith(w.slice(0, 5)))) s += 1; }
    return { d, s };
  }).filter((x) => x.s > 0).sort((a, b) => b.s - a.s).slice(0, n).map((x) => x.d);
  const usados = new Set(elegidos.map((d) => d.i));
  const resto = [...DOCS].reverse().filter((d) => !usados.has(d.i));
  const oficial = (d) => (d.c.formato || 'oficial') === 'oficial';
  const relleno = [...resto.filter(oficial), ...resto.filter((d) => !oficial(d))];
  while (elegidos.length < min && relleno.length) elegidos.push(relleno.shift());
  return elegidos.map((d) => d.c);
}

const recorta = (s, n) => { const t = String(s ?? ''); return t.length > n ? `${t.slice(0, n)}…` : t; };

// Texto de referencia para el prompt, con topes para que no crezca sin límite aunque crezca el corpus.
export function contexto(tema) {
  const guia = recorta(JSON.stringify(CORPUS.guia_estilo || {}), 3000);
  const ej = ejemplos(tema).map((c, k) => [
    `### Ejemplo ${k + 1} (${recorta(c.fecha || 's/f', 40)})`,
    recorta(c.apertura, 300),
    ...(c.puntos || []).slice(0, 6).map((p, j) => `${j + 1}. ${recorta(p, 420)}`),
    recorta(c.cierre, 200),
  ].join('\n')).join('\n\n');
  return recorta(`GUÍA DE ESTILO (JSON):\n${guia}\n\nCOMUNICADOS REALES DE REFERENCIA:\n${ej}`, 12000);
}
