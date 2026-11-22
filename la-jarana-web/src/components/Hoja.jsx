import { useRef } from 'react';
import { motion, useAnimationControls, useReducedMotion } from 'motion/react';
import { ESLOGAN, FIRMA, PAGINA, PROPORCIONADO, tramos } from '../content/comunicados.js';

// Sello oficial de La Jarana (PNG real, tinta azul). No se recolorea ni se redibuja:
// solo se gira un poco y se estampa con mix-blend-mode: multiply.
// Entrada "golpe de sello": grande y desenfocado → baja de golpe con un pequeño rebote. Una sola vez.
export function Sello({ onLanded }) {
  const reduce = useReducedMotion();
  return (
    <motion.img
      className="sello" src="/img/sello.webp" alt="Sello oficial de La Jarana" width="600" height="600" draggable="false"
      initial={reduce ? false : { scale: 2.6, opacity: 0, filter: 'blur(10px)', rotate: -18 }}
      whileInView={{ scale: 1, opacity: 0.95, filter: 'blur(0px)', rotate: -8 }}
      viewport={{ once: true, amount: 0.7 }}
      transition={{ scale: { type: 'spring', stiffness: 700, damping: 19, mass: 0.9 }, rotate: { type: 'spring', stiffness: 700, damping: 22 }, opacity: { duration: 0.12 }, filter: { duration: 0.16 } }}
      onAnimationComplete={onLanded}
    />
  );
}

const Rico = ({ texto, negrita }) => tramos(texto, negrita).map((x, i) => (x.b ? <b key={i}><i>{x.t}</i></b> : <span key={i}>{x.t}</span>));

// Hoja oficial: misma plantilla para los comunicados publicados y para los generados.
export default function Hoja({ c, proporcionado = false }) {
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
  return (
    <motion.article className="hoja" animate={shake} lang="es" aria-label={`Comunicado de La Jarana del ${c.fecha}`}>
      <header className="hoja-head">
        <span className="hoja-logo" role="img" aria-label="Logo de La Jarana" />
        <p>La Jarana</p>
        <p>Rubielos de Mora</p>
      </header>
      <p className="hoja-tit"><span className="sr">{c.titular}</span><span aria-hidden="true"><span className="hoja-cap">{cap}</span>{c.titular.slice(1)}</span></p>
      <ol className="hoja-puntos">
        {c.puntos.map((p, i) => (
          <li key={i}>
            {i === ultimo && <Sello onLanded={landed} />}
            <Rico texto={p.texto} negrita={p.negrita} />
            {p.subpuntos?.length > 0 && (
              <ol className="hoja-sub">{p.subpuntos.map((s, j) => <li key={j}><Rico texto={s.texto} negrita={s.negrita} /></li>)}</ol>
            )}
            {p.destacado && <p className="hoja-dest"><b><i>{p.destacado}</i></b></p>}
          </li>
        ))}
      </ol>
      {c.puntos.length === 0 && <div className="hoja-sello-solo"><Sello onLanded={landed} /></div>}
      <footer className="hoja-pie">
        <span>{ESLOGAN}</span><span>{PAGINA}</span><span>{FIRMA}</span>
        {proporcionado && <span className="hoja-prop">{PROPORCIONADO}</span>}
      </footer>
    </motion.article>
  );
}
