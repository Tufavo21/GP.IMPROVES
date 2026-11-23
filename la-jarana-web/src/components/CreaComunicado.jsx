import { useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { ESTILOS, EXTENSIONES, PREGUNTAS_LOCAL, generaLocal, limpiaTema } from '../content/plantillas.js';
import { descargaComunicado } from '../lib/comunicadoCanvas.js';
import { fechaHoy } from '../content/comunicados.js';
import Hoja from './Hoja.jsx';

// Worker de Cloudflare (Gemini con la clave como secreto). Se configura en build:
// VITE_COMUNICADO_API=https://<tu-worker>.workers.dev   (rutas /preguntas y /redactar)
const API = (import.meta.env.VITE_COMUNICADO_API || '').replace(/\/$/, '');
const API_OK = /^https:\/\/[\w.-]+\.workers\.dev$/.test(API);

async function llama(ruta, datos) {
  if (!API_OK) throw new Error('sin api');
  const ctrl = new AbortController(); const t = setTimeout(() => ctrl.abort(), 25000);
  try {
    const r = await fetch(`${API}${ruta}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(datos), signal: ctrl.signal });
    if (!r.ok) throw new Error(String(r.status));
    return await r.json();
  } finally { clearTimeout(t); }
}

// Normaliza la respuesta de la IA a la estructura de la hoja (y desconfía de todo).
const s = (x, n) => String(x ?? '').replace(/\s+/g, ' ').trim().slice(0, n);
function aHoja(o, ext) {
  const max = (EXTENSIONES.find((e) => e.id === ext) || EXTENSIONES[1]).max;
  const neg = (a, t) => (Array.isArray(a) ? a.map((x) => s(x, 80)).filter((x) => x && t.includes(x)) : []);
  const puntos = (Array.isArray(o?.puntos) ? o.puntos : []).slice(0, max).map((p) => {
    const texto = s(p?.texto, 320);
    return { texto, negrita: neg(p?.negritas || p?.negrita, texto), subpuntos: (Array.isArray(p?.subpuntos) ? p.subpuntos : []).slice(0, 6).map((q) => { const t = s(q?.texto, 200); return { texto: t, negrita: neg(q?.negritas || q?.negrita, t) }; }).filter((q) => q.texto), destacado: '' };
  }).filter((p) => p.texto);
  if (puntos.length < 2 || !s(o?.titular, 300)) throw new Error('vacío');
  return { emisor: s(o.emisor, 60) || 'La Jarana', titular: s(o.titular, 300), puntos, cierre: s(o.cierre, 160) };
}

function Pasos({ paso }) {
  return (
    <ol className="crea-pasos" aria-label="Pasos">
      {['¿Qué ha pasado?', 'Detalles', 'Estilo'].map((t, i) => <li key={t} className={i + 1 === paso ? 'on' : i + 1 < paso ? 'hecho' : ''} aria-current={i + 1 === paso ? 'step' : undefined}><b>{i + 1}</b> {t}</li>)}
    </ol>
  );
}

export default function CreaComunicado() {
  const reduce = useReducedMotion();
  const [paso, setPaso] = useState(1);
  const [hecho, setHecho] = useState('');
  const [emisor, setEmisor] = useState('La Jarana');
  const [preguntas, setPreguntas] = useState([]);
  const [resp, setResp] = useState({});
  const [estilo, setEstilo] = useState('solemne');
  const [extension, setExtension] = useState('medio');
  const [res, setRes] = useState(null);
  const [busy, setBusy] = useState(false);
  const [n, setN] = useState(0);
  const [aviso, setAviso] = useState('');

  const datosBase = () => ({ hecho: limpiaTema(hecho), emisor: s(emisor, 60) || 'La Jarana' });
  const respuestas = () => preguntas.map((p, i) => ({ pregunta: p.pregunta, respuesta: s(resp[i], 140) })).filter((r) => r.respuesta);

  const aPaso2 = async (e) => {
    e.preventDefault();
    if (limpiaTema(hecho).length < 3) { setAviso('Cuéntanos qué ha pasado (aunque sea poco).'); return; }
    setAviso(''); setBusy(true);
    let ps = PREGUNTAS_LOCAL;
    try {
      const j = await llama('/preguntas', datosBase());
      const v = (Array.isArray(j?.preguntas) ? j.preguntas : []).slice(0, 3).map((p) => ({ pregunta: s(p?.pregunta, 120), opciones: (Array.isArray(p?.opciones) ? p.opciones : []).map((x) => s(x, 50)).filter(Boolean).slice(0, 4) })).filter((p) => p.pregunta && p.opciones.length >= 2);
      if (v.length >= 2) ps = v;
    } catch { /* plantillas locales */ }
    setPreguntas(ps); setResp({}); setBusy(false); setPaso(2);
  };

  const redacta = async () => {
    setBusy(true); setAviso('');
    const datos = { ...datosBase(), respuestas: respuestas(), estilo, extension };
    let c, origen = 'ia';
    try { c = aHoja(await llama('/redactar', datos), extension); } catch { c = generaLocal(datos); origen = 'plantillas'; }
    setRes({ ...c, fecha: fechaHoy(), origen });
    setN((x) => x + 1); setBusy(false);
  };

  // Edición en la propia hoja: path = ['puntos', i, 'texto'] etc.
  const edita = (path, v) => setRes((r) => {
    const c = structuredClone(r); let o = c;
    for (let i = 0; i < path.length - 1; i++) o = o[path[i]];
    o[path.at(-1)] = v.slice(0, path[0] === 'titular' ? 300 : path[0] === 'emisor' ? 60 : 320);
    return c;
  });

  const baja = async (f) => { setAviso(''); if (!(await descargaComunicado(res, f))) setAviso('No se pudo generar la imagen en este navegador. Prueba con otro o haz captura.'); };

  return (
    <div className="crea" id="crea">
      <div className="crea-form">
        <h3 className="display">Crea tu propio comunicado</h3>
        <p>En coña, pero con voz muy profesional. Sobre Rubielos y lo que pase en Rubielos.</p>
        <Pasos paso={paso} />

        {paso === 1 && (
          <form onSubmit={aPaso2} className="crea-step">
            <label htmlFor="c-hecho">¿Qué ha pasado? <small>({hecho.length}/600)</small></label>
            <textarea id="c-hecho" rows={5} maxLength={600} value={hecho} onChange={(e) => setHecho(e.target.value)} placeholder="p. ej. A la Peña del Castañazo le han robado el cubo de la basura y sospechan de los de enfrente…" />
            <label htmlFor="c-emisor">¿Quién lo firma? <small>(peña, la Comisión…)</small></label>
            <input id="c-emisor" type="text" maxLength={60} value={emisor} onChange={(e) => setEmisor(e.target.value)} autoComplete="off" />
            <button className="btn btn-lg" type="submit" disabled={busy}><span>{busy ? 'Pensando preguntas…' : 'Siguiente'}</span></button>
          </form>
        )}

        {paso === 2 && (
          <div className="crea-step">
            {preguntas.map((p, i) => (
              <fieldset key={i} className="preg">
                <legend>{p.pregunta}</legend>
                <div className="chips">
                  {p.opciones.map((o) => (
                    <button type="button" key={o} className={`chip-op ${resp[i] === o ? 'on' : ''}`} aria-pressed={resp[i] === o} onClick={() => setResp((r) => ({ ...r, [i]: r[i] === o ? '' : o }))}>{o}</button>
                  ))}
                </div>
                <input type="text" maxLength={140} placeholder="…o escríbelo tú" aria-label={`${p.pregunta} (respuesta libre)`} value={p.opciones.includes(resp[i]) ? '' : resp[i] || ''} onChange={(e) => setResp((r) => ({ ...r, [i]: e.target.value }))} />
              </fieldset>
            ))}
            <div className="crea-nav">
              <button type="button" className="btn" onClick={() => setPaso(1)}><span>‹ Atrás</span></button>
              <button type="button" className="btn btn-lg" onClick={() => setPaso(3)}><span>Siguiente</span></button>
            </div>
          </div>
        )}

        {paso === 3 && (
          <div className="crea-step">
            <fieldset>
              <legend>Tono</legend>
              <div className="chips">{ESTILOS.map((x) => <button type="button" key={x.id} className={`chip-op ${estilo === x.id ? 'on' : ''}`} aria-pressed={estilo === x.id} onClick={() => setEstilo(x.id)}>{x.nombre}</button>)}</div>
            </fieldset>
            <fieldset>
              <legend>Extensión</legend>
              <div className="chips">{EXTENSIONES.map((x) => <button type="button" key={x.id} className={`chip-op ${extension === x.id ? 'on' : ''}`} aria-pressed={extension === x.id} onClick={() => setExtension(x.id)}>{x.nombre}</button>)}</div>
            </fieldset>
            <div className="crea-nav">
              <button type="button" className="btn" onClick={() => setPaso(2)}><span>‹ Atrás</span></button>
              <button type="button" className="btn btn-lg" onClick={redacta} disabled={busy}><span>{busy ? 'Redactando…' : 'Redactar comunicado'}</span></button>
            </div>
          </div>
        )}
        {aviso && <p className="doc-note" role="alert">{aviso}</p>}
      </div>

      <div className="crea-out" aria-live="polite">
        <AnimatePresence mode="wait">
          {res ? (
            <motion.div key={n} initial={reduce ? false : { y: 30, opacity: 0, rotate: -1.5 }} animate={{ y: 0, opacity: 1, rotate: 0 }} exit={{ opacity: 0 }}
              transition={{ type: 'spring', stiffness: 200, damping: 22 }}>
              <p className="com-label"><span>Comunicado · {res.fecha}</span><span className="crea-tip">Toca el texto para editarlo</span></p>
              <Hoja c={res} generado editable onEdit={edita} />
              <div className="doc-actions">
                <button className="btn" onClick={redacta} disabled={busy}><span>{busy ? 'Redactando…' : 'Otra versión'}</span></button>
                <button className="btn" onClick={() => baja('story')}><span>Descargar story</span></button>
                <button className="btn" onClick={() => baja('a4')}><span>Descargar A4</span></button>
              </div>
              {res.origen === 'plantillas' && API_OK && <p className="doc-note">El redactor con IA está descansando; esto sale de nuestras plantillas oficiales.</p>}
            </motion.div>
          ) : (
            <motion.div key="vacio" className="doc-empty" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
              <p className="display">Aquí saldrá tu comunicado.</p><p>Con sello y todo.</p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
