import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { COMUNICADOS } from '../content/comunicados.js';
import { MaskWords } from './Reveal.jsx';
import Hoja from './Hoja.jsx';
import CreaComunicado from './CreaComunicado.jsx';

const ULTIMOS = COMUNICADOS.slice(0, 3); // el más reciente primero

// Carrusel de los 3 últimos: de uno en uno, con flechas ‹ ›, puntos, swipe (scroll-snap) y teclado ←/→.
function Carrusel({ onOpen }) {
  const track = useRef(null);
  const [i, setI] = useState(0);
  const n = ULTIMOS.length;
  const ir = useCallback((k) => {
    const el = track.current; if (!el) return;
    const j = Math.max(0, Math.min(n - 1, k));
    el.scrollTo({ left: j * el.clientWidth, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    setI(j);
  }, [n]);
  const onScroll = () => { const el = track.current; if (el) setI(Math.round(el.scrollLeft / Math.max(1, el.clientWidth))); };
  const onKey = (e) => { if (e.key === 'ArrowRight') { e.preventDefault(); ir(i + 1); } if (e.key === 'ArrowLeft') { e.preventDefault(); ir(i - 1); } };
  if (!n) return null;
  return (
    <div className="carru" role="region" aria-roledescription="carrusel" aria-label="Últimos comunicados" tabIndex={0} onKeyDown={onKey}>
      <div className="carru-track" ref={track} onScroll={onScroll}>
        {ULTIMOS.map((c, k) => (
          <div className="carru-slide" key={c.id} role="group" aria-roledescription="diapositiva" aria-label={`${k + 1} de ${n}: ${c.motivo || c.fecha}`} aria-hidden={k !== i}>
            <div className="com">
              <div className="com-label">
                <p>Comunicado · {c.fecha}</p>
                <button className="btn btn-sm" tabIndex={k === i ? 0 : -1} onClick={() => onOpen(k)}><span>Leer en historias</span></button>
              </div>
              <Hoja c={c} />
            </div>
          </div>
        ))}
      </div>
      {n > 1 && (
        <div className="carru-nav">
          <button className="carru-arrow" onClick={() => ir(i - 1)} disabled={i === 0} aria-label="Comunicado anterior">‹</button>
          <div className="carru-dots">
            {ULTIMOS.map((c, k) => (
              <button key={c.id} className={k === i ? 'on' : ''} onClick={() => ir(k)} aria-label={`Ir al comunicado ${k + 1}`} aria-current={k === i ? 'true' : undefined}>{k + 1}</button>
            ))}
          </div>
          <button className="carru-arrow" onClick={() => ir(i + 1)} disabled={i === n - 1} aria-label="Comunicado siguiente">›</button>
        </div>
      )}
    </div>
  );
}

// Archivo completo: lista (fecha + motivo) y, al tocar una fila, el comunicado con su plantilla y su sello.
function Archivo({ onClose }) {
  const [sel, setSel] = useState(null);
  const closeRef = useRef(null);
  useEffect(() => {
    const prev = document.activeElement;
    document.body.style.overflow = 'hidden'; closeRef.current?.focus();
    const k = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', k);
    return () => { document.body.style.overflow = ''; window.removeEventListener('keydown', k); prev?.focus?.(); };
  }, [onClose]);
  const c = sel !== null ? COMUNICADOS[sel] : null;
  return (
    <motion.div className="archivo" role="dialog" aria-modal="true" aria-labelledby="arch-t"
      initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 20 }} transition={{ type: 'spring', stiffness: 260, damping: 28 }}>
      <div className="archivo-bar">
        {c ? <button className="btn btn-sm" onClick={() => setSel(null)}><span>‹ Todos</span></button> : <h3 id="arch-t" className="display">Todos los comunicados</h3>}
        <button ref={closeRef} className="archivo-x" onClick={onClose} aria-label="Cerrar archivo">✕</button>
      </div>
      <div className="archivo-body">
        {c ? (
          <div className="com" key={c.id}>
            <div className="com-label"><p>Comunicado · {c.fecha}</p></div>
            <Hoja c={c} />
          </div>
        ) : (
          <ul className="archivo-list">
            {COMUNICADOS.map((x, k) => (
              <li key={x.id}>
                <button onClick={() => setSel(k)}>
                  <span className="arch-fecha">{x.fecha}</span>
                  <b className="arch-motivo">{x.motivo || 'Comunicado oficial'}</b>
                  <span className="arch-go" aria-hidden="true">›</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </motion.div>
  );
}

export default function Comunicados({ onOpen }) {
  const [archivo, setArchivo] = useState(false);
  const cerrar = useCallback(() => setArchivo(false), []);
  return (
    <section id="comunicados" className="sec white" data-logo="white" aria-labelledby="t-com">
      <div className="wrap">
        <p className="kicker">Tablón</p>
        <h2 id="t-com" className="display big"><MaskWords text="Comunicados oficiales" /></h2>
        <p className="lead">Lo último, arriba. Leer es obligatorio; obedecer, muy recomendable.</p>
        <Carrusel onOpen={onOpen} />
        {COMUNICADOS.length > 0 && (
          <div className="carru-all"><button className="btn btn-lg" onClick={() => setArchivo(true)}><span>Ver todos los comunicados ({COMUNICADOS.length})</span></button></div>
        )}
        <CreaComunicado />
      </div>
      <AnimatePresence>{archivo && <Archivo onClose={cerrar} />}</AnimatePresence>
    </section>
  );
}
