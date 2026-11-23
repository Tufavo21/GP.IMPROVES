import { useRef } from 'react';
import { motion, useAnimationControls, useReducedMotion } from 'motion/react';
import { ESLOGAN, FIRMA, PAGINA, CREADO, tramos } from '../content/comunicados.js';

// Sello oficial de La Jarana (PNG real, tinta azul). No se recolorea ni se redibuja:
// solo se gira un poco y se estampa con mix-blend-mode: multiply.
// Entrada "golpe de sello": grande y desenfocado → baja de golpe con un pequeño rebote. Una sola vez.
export function Sello({ onLanded, className = 'sello' }) {
  const reduce = useReducedMotion();
  return (
    <motion.img
      className={className} src="/img/sello.webp" alt="Sello oficial de La Jarana" width="600" height="600" draggable="false"
      initial={reduce ? false : { scale: 2.6, opacity: 0, filter: 'blur(10px)', rotate: -18 }}
      whileInView={{ scale: 1, opacity: 0.95, filter: 'blur(0px)', rotate: -8 }}
      viewport={{ once: true, amount: 0.7 }}
      transition={{ scale: { type: 'spring', stiffness: 700, damping: 19, mass: 0.9 }, rotate: { type: 'spring', stiffness: 700, damping: 22 }, opacity: { duration: 0.12 }, filter: { duration: 0.16 } }}
      onAnimationComplete={onLanded}
    />
  );
}

const Rico = ({ texto, negrita }) => tramos(texto, negrita).map((x, i) => (x.b ? <b key={i}><i>{x.t}</i></b> : <span key={i}>{x.t}</span>));

// Texto que se puede editar tocándolo (solo en los comunicados generados). Al salir se guarda como
// texto plano; la key cambia con el texto para que React no choque con lo que edita el navegador.
function Txt({ as: Tag = 'span', texto, negrita, editable, onEdit, label, className }) {
  if (!editable) return <Tag className={className}><Rico texto={texto} negrita={negrita} /></Tag>;
  return (
    <Tag key={texto} className={`${className || ''} editable`} contentEditable="plaintext-only" suppressContentEditableWarning
      role="textbox" aria-label={label} spellCheck={false}
      onBlur={(e) => { const t = e.currentTarget.innerText.replace(/\s+/g, ' ').trim(); if (t !== texto) onEdit(t); }}
      onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); e.currentTarget.blur(); } }}>
      <Rico texto={texto} negrita={negrita} />
    </Tag>
  );
}

// Hoja oficial: misma plantilla para los comunicados publicados y para los generados.
// En los generados (generado=true) el pie es FIJO y no editable: sello pequeño, "MAKE RUBIELOS GREAT AGAIN"
// en Mencken y "Comunicado creado por La Jarana".
export default function Hoja({ c, generado = false, editable = false, onEdit = () => {} }) {
  const shake = useAnimationControls();
  const reduce = useReducedMotion();
  const done = useRef(false);
  // Al aterrizar el sello, el papel vibra muy poco (una vez).
  const landed = () => {
    if (done.current || reduce) return;
    done.current = true;
    shake.start({ x: [0, -3, 3, -2, 1, 0], y: [0, 1.5, -1, 0.5, 0], transition: { duration: 0.22, ease: 'easeOut' } });
  };
  const ultimo = c.puntos.length - 1;
  const cap = c.titular.charAt(0);
  const ed = (path) => (v) => onEdit(path, v);
  return (
    <motion.article className={`hoja ${generado ? 'is-gen' : ''}`} animate={shake} lang="es" aria-label={`Comunicado de ${c.emisor || 'La Jarana'}${c.fecha ? ` del ${c.fecha}` : ''}`}>
      <header className="hoja-head">
        <span className="hoja-logo" role="img" aria-label="Logo de La Jarana" />
        <Txt as="p" texto={c.emisor || 'La Jarana'} editable={editable} onEdit={ed(['emisor'])} label="Emisor" />
        <p>Rubielos de Mora</p>
      </header>
      {editable ? (
        <Txt as="p" className="hoja-tit hoja-tit-ed" texto={c.titular} editable onEdit={ed(['titular'])} label="Apertura" />
      ) : (
        <p className="hoja-tit"><span className="sr">{c.titular}</span><span aria-hidden="true"><span className="hoja-cap">{cap}</span>{c.titular.slice(1)}</span></p>
      )}
      <ol className="hoja-puntos">
        {c.puntos.map((p, i) => (
          <li key={i}>
            {!generado && i === ultimo && <Sello onLanded={landed} />}
            <Txt texto={p.texto} negrita={p.negrita} editable={editable} onEdit={ed(['puntos', i, 'texto'])} label={`Punto ${i + 1}`} />
            {p.subpuntos?.length > 0 && (
              <ol className="hoja-sub">{p.subpuntos.map((s, j) => <li key={j}><Txt texto={s.texto} negrita={s.negrita} editable={editable} onEdit={ed(['puntos', i, 'subpuntos', j, 'texto'])} label={`Subpunto ${i + 1}.${j + 1}`} /></li>)}</ol>
            )}
            {p.destacado && <p className="hoja-dest"><b><i>{p.destacado}</i></b></p>}
          </li>
        ))}
      </ol>
      {!generado && c.puntos.length === 0 && <div className="hoja-sello-solo"><Sello onLanded={landed} /></div>}
      {generado && c.cierre && <Txt as="p" className="hoja-cierre" texto={c.cierre} editable={editable} onEdit={ed(['cierre'])} label="Cierre" />}
      {generado ? (
        <footer className="hoja-pie-gen" contentEditable={false} aria-label="Pie oficial">
          <Sello onLanded={landed} className="sello sello-gen" />
          <p className="hoja-eslogan">{ESLOGAN.toUpperCase()}</p>
          <p className="hoja-creado">{CREADO}</p>
        </footer>
      ) : (
        <footer className="hoja-pie"><span>{ESLOGAN}</span><span>{PAGINA}</span><span>{FIRMA}</span></footer>
      )}
    </motion.article>
  );
}
