// Generador de respaldo (sin IA): se usa si el Worker no está configurado, falla o limita.
// Misma estructura que devuelve la IA: { emisor, titular, puntos[{ texto, negritas[], subpuntos[] }], cierre }.

export const ESTILOS = [
  { id: 'solemne', nombre: 'Solemne institucional' },
  { id: 'boe', nombre: 'Notarial tipo BOE' },
  { id: 'gamberro', nombre: 'Gamberro de peña' },
  { id: 'epico', nombre: 'Épico «Make Rubielos Great Again»' },
];
export const EXTENSIONES = [
  { id: 'simple', nombre: 'Muy simple', min: 2, max: 2 },
  { id: 'medio', nombre: 'Medio', min: 3, max: 4 },
  { id: 'largo', nombre: 'Largo', min: 5, max: 6, subpuntos: true },
];

// Preguntas de respaldo (si la IA no está disponible).
export const PREGUNTAS_LOCAL = [
  { pregunta: '¿A quién se señala?', opciones: ['A una peña rival', 'A la Comisión de Fiestas', 'Al Ayuntamiento', 'A nadie en concreto'] },
  { pregunta: '¿Qué se exige o se anuncia?', opciones: ['Una disculpa pública', 'Que se devuelva lo sustraído', 'Una ronda para todos', 'Nada: solo informar'] },
  { pregunta: '¿Se convoca algo?', opciones: ['Sí, en el pajar (D.M)', 'Sí, en la plaza', 'Una reunión de urgencia', 'No'] },
];

const APERTURA = {
  solemne: (E) => `${E}, EN SU INCANSABLE AFÁN DE HACER RUBIELOS GRANDE OTRA VEZ, VIENE A DISPONER, PARA CUANTOS AQUELLOS INTERESE, LO SIGUIENTE:`,
  boe: (E) => `${E}, EN EL LEGÍTIMO DERECHO QUE SE HA OTORGADO A SÍ MISMA DE DISPONER CUANTO LE CONVENGA, RESUELVE:`,
  gamberro: (E) => `${E}, GRUPO INDEPENDIENTE Y SOBERANO, VIENE A PUBLICAR Y PUBLICA EL SIGUIENTE COMUNICADO, ABIERTO A TODO AQUEL, EN EL QUE EXPRESA:`,
  epico: (E) => `${E}, EN SU INCANSABLE AFÁN DE HACER RUBIELOS GRANDE OTRA VEZ, PROCLAMA ANTE LA HISTORIA LO SIGUIENTE:`,
};
const CIERRE = ['Rogamos acepten la expresión de nuestros más distinguidos sentimientos.', 'Sinceramente suyos.', 'Lo que se comunica para general conocimiento y efectos oportunos.'];

const RELLENO = {
  solemne: ['Que se insta a la ciudadanía a mantener la calma y a confiar en el criterio de esta peña.', 'Que la presente disposición entra en vigor en el momento de su lectura.', 'Que se dará cuenta de los avances por los cauces oficiales (D.M).'],
  boe: ['Que quedan derogadas cuantas disposiciones de igual o inferior rango se opongan a lo aquí dispuesto.', 'Que contra la presente resolución no cabe recurso alguno, salvo invitar a una ronda.', 'Que se habilita el pajar como registro general a efectos de lo dispuesto.'],
  gamberro: ['Que el que se queje, que traiga hielo.', 'Que esto se va a comentar en el pueblo durante semanas, y lo sabemos.', 'Que nos vemos donde siempre, a la hora de siempre, más o menos.'],
  epico: ['Que la historia recordará este día de Gúdar a Javalambre.', 'Que Rubielos no se rinde, y esta peña menos.', 'Que Make Rubielos Great Again no es un lema: es un plan.'],
};

const pick = (a) => a[Math.floor(Math.random() * a.length)];
const shuffle = (a) => a.map((x) => [Math.random(), x]).sort((p, q) => p[0] - q[0]).map((x) => x[1]);
const limpia = (t, n) => String(t || '').replace(/[\u0000-\u001F\u007F<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
const sinPunto = (t) => t.replace(/[.\s]+$/, '');
const minus = (t) => (t ? t.charAt(0).toLowerCase() + t.slice(1) : t);

export function limpiaTema(t) { return limpia(t, 600); }

export function generaLocal({ hecho, emisor, respuestas = [], estilo = 'solemne', extension = 'medio' }) {
  const E = limpia(emisor, 60) || 'La Jarana';
  const H = sinPunto(limpia(hecho, 600)) || 'los hechos acontecidos';
  const ext = EXTENSIONES.find((x) => x.id === extension) || EXTENSIONES[1];
  const n = ext.min + Math.floor(Math.random() * (ext.max - ext.min + 1));
  const r = (k) => sinPunto(limpia(respuestas[k]?.respuesta, 140));
  const [acusa, exige, convoca] = [r(0), r(1), r(2)];

  const puntos = [{ texto: `Que ${E} ha tenido conocimiento de que ${minus(H)}.`, negritas: [] }];
  if (acusa && !/nadie/i.test(acusa)) puntos.push({ texto: `Que señala como presuntos responsables ${/^a /i.test(acusa) ? minus(acusa) : `a ${minus(acusa)}`}, a quienes concede el beneficio de la duda, pero poco.`, negritas: [minus(acusa.replace(/^a /i, ''))] });
  if (exige && !/^nada/i.test(exige)) puntos.push({ texto: `Que exige, con carácter inmediato y sin posibilidad de prórroga, ${minus(exige)}.`, negritas: ['exige'] });
  if (convoca && !/^no$/i.test(convoca)) puntos.push({ texto: `Que convoca (D.M): ${convoca}.`, negritas: ['convoca'] });
  for (const f of shuffle(RELLENO[estilo] || RELLENO.solemne)) { if (puntos.length >= n) break; puntos.push({ texto: f, negritas: [] }); }
  const out = puntos.slice(0, n).map((p) => ({ ...p, subpuntos: [] }));
  if (ext.subpuntos && out.length > 1) {
    out[1].subpuntos = [
      { texto: 'A modo enunciativo y no limitativo.', negritas: [] },
      { texto: 'Sin perjuicio de las acciones que esta peña considere oportunas.', negritas: [] },
    ];
  }
  return { emisor: E, titular: (APERTURA[estilo] || APERTURA.solemne)(E.toUpperCase()), puntos: out, cierre: pick(CIERRE), origen: 'plantillas' };
}
