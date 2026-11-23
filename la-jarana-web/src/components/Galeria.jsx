import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import MandaFoto from './MandaFoto.jsx';
import { MaskWords } from './Reveal.jsx';
import { GALERIA } from '../content/site.js';

// Fotos por categoría: se detectan solas en src/assets/galeria/<categoria>/ (tardeos, fiestas, pajar).
const found = import.meta.glob('../assets/galeria/*/*.{jpg,jpeg,png,webp,avif}', { eager: true, query: '?url', import: 'default' });
const byCat = {};
Object.keys(found).sort().forEach((k) => { const c = k.split('/').at(-2); (byCat[c] ||= []).push(found[k]); });
const MIN = 4;

// Fotos aprobadas que manda la gente (Worker + R2). Solo salen las aprobadas.
const API = (import.meta.env.VITE_COMUNICADO_API || '').replace(/\/$/, '');
const API_OK = /^https:\/\/[\w.-]+\.workers\.dev$/.test(API);
const CAT = { tardeo: 'tardeos', fiestas: 'fiestas', pajar: 'pajar', otro: 'otro' };
function useAprobadas() {
  const [f, setF] = useState({});
  useEffect(() => {
    if (!API_OK) return;
    fetch(`${API}/galeria`).then((r) => (r.ok ? r.json() : null)).then((j) => {
      const out = {};
      for (const x of j?.fotos || []) { const c = CAT[x.evento]; if (c && typeof x.url === 'string' && x.url.startsWith(`${API}/img/galeria/`)) (out[c] ||= []).push(x.url); }
      setF(out);
    }).catch(() => {});
  }, []);
  return f;
}

function Grupo({ g, gi, extra = [] }) {
  const fotos = [...(byCat[g.id] ?? []), ...extra];
  const items = Array.from({ length: Math.max(MIN, fotos.length) }, (_, i) => fotos[i] ?? null);
  return (
    <section className="g-cat" aria-labelledby={`g-${g.id}`}>
      <header className="g-head">
        <span className="g-num" aria-hidden="true">{String(gi + 1).padStart(2, '0')}</span>
        <h3 id={`g-${g.id}`} className="display">{g.titulo}</h3>
        <p>{g.txt}</p>
      </header>
      <ul className="g-row">
        {items.map((src, i) => (
          <motion.li key={i} className={`g-item h${(i + gi) % 3}`}
            initial={{ y: 40, opacity: 0 }} whileInView={{ y: 0, opacity: 1 }} viewport={{ once: true, amount: 0.25 }}
            transition={{ type: 'spring', stiffness: 140, damping: 20, delay: i * 0.06 }}>
            {src ? <img src={src} alt={`${g.titulo}: foto de La Jarana`} loading="lazy" />
              : <><span className="g-logo" aria-hidden="true" /><span className="g-falta">[FALTA FOTO]</span></>}
          </motion.li>
        ))}
      </ul>
    </section>
  );
}

export default function Galeria() {
  const aprobadas = useAprobadas();
  const grupos = aprobadas.otro?.length ? [...GALERIA, { id: 'otro', titulo: 'Y otras pruebas', txt: 'Lo que nos habéis mandado.' }] : GALERIA;
  return (
    <section id="galeria" className="sec white" data-logo="white" aria-labelledby="t-gal">
      <div className="wrap">
        <p className="kicker">Galería</p>
        <h2 id="t-gal" className="display big"><MaskWords text="Pruebas gráficas" /></h2>
        <p className="lead">Por si alguien pensaba que exagerábamos.</p>
        <MandaFoto />
        {grupos.map((g, gi) => <Grupo key={g.id} g={g} gi={gi} extra={aprobadas[g.id] || []} />)}
      </div>
    </section>
  );
}
