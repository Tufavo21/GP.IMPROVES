import { motion, useReducedMotion } from 'motion/react';
import { COMUNICADOS } from '../content/comunicados.js';
import { MaskWords } from './Reveal.jsx';
import Hoja from './Hoja.jsx';
import CreaComunicado from './CreaComunicado.jsx';

// Cada comunicado: etiqueta "Comunicado · fecha" y la hoja con el formato oficial de la peña.
function Entrada({ c, i, onOpen }) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      className="com"
      initial={reduce ? false : { y: 60, opacity: 0 }}
      whileInView={{ y: 0, opacity: 1 }}
      viewport={{ once: true, amount: 0.15 }}
      transition={{ type: 'spring', stiffness: 120, damping: 20 }}
    >
      <div className="com-label">
        <p>Comunicado · {c.fecha}</p>
        <button className="btn btn-sm" onClick={() => onOpen(i)}><span>Leer en historias</span></button>
      </div>
      <Hoja c={c} />
    </motion.div>
  );
}

export default function Comunicados({ onOpen }) {
  return (
    <section id="comunicados" className="sec white" data-logo="white" aria-labelledby="t-com">
      <div className="wrap">
        <p className="kicker">Tablón</p>
        <h2 id="t-com" className="display big"><MaskWords text="Comunicados oficiales" /></h2>
        <p className="lead">Lo último, arriba. Leer es obligatorio; obedecer, muy recomendable.</p>
        <div className="coms">{COMUNICADOS.map((c, i) => <Entrada key={c.id} c={c} i={i} onOpen={onOpen} />)}</div>
        <CreaComunicado />
      </div>
    </section>
  );
}
