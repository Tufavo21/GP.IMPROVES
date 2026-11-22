import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import MERCH from '../content/merch.json';
import { MaskWords } from './Reveal.jsx';
import Sticker from './Sticker.jsx';

const VasoCanvas = lazy(() => import('./VasoCanvas.jsx'));

// Imagen del producto o placeholder elegante ([FALTA IMAGEN] / Próximamente). Nada se genera.
function Ph({ img, alt, proximamente }) {
  if (img) return <img src={img} alt={alt || ''} loading="lazy" />;
  return <span className="m-falta"><span className="g-logo" aria-hidden="true" />{proximamente ? 'Próximamente' : '[FALTA IMAGEN]'}</span>;
}

// Detalle: imagen grande o, para el vaso, el vaso 3D interactivo.
function Detalle({ m, onClose }) {
  const closeRef = useRef(null);
  useEffect(() => {
    const prev = document.activeElement;
    document.body.style.overflow = 'hidden'; closeRef.current?.focus();
    const k = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', k);
    return () => { document.body.style.overflow = ''; window.removeEventListener('keydown', k); prev?.focus?.(); };
  }, [onClose]);
  return (
    <motion.div className="m-modal" role="dialog" aria-modal="true" aria-labelledby="m-title" onClick={onClose}
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
      <motion.div className="m-sheet" onClick={(e) => e.stopPropagation()}
        initial={{ y: 60, scale: 0.96 }} animate={{ y: 0, scale: 1 }} exit={{ y: 40, scale: 0.97 }}
        transition={{ type: 'spring', stiffness: 260, damping: 26 }}>
        <button ref={closeRef} className="m-close" onClick={onClose} aria-label="Cerrar">✕</button>
        <div className={`m-big ${m.tipo === 'vaso3d' ? 'is-3d' : ''}`}>
          {m.tipo === 'vaso3d' ? <Suspense fallback={null}><VasoCanvas /></Suspense> : <Ph img={m.img} alt={m.alt} proximamente={m.proximamente} />}
        </div>
        <div className="m-info">
          <h3 id="m-title" className="display">{m.nombre}</h3>
          <p>{m.txt}</p>
          {m.tipo === 'vaso3d' && <p className="m-tip">Arrastra para girarlo.</p>}
        </div>
      </motion.div>
    </motion.div>
  );
}

// Tarjeta oficial. Las pegatinas son UNA tarjeta con pestañas V1 / V2.
function Tarjeta({ m, i, onOpen }) {
  const [v, setV] = useState(0);
  const ver = m.versiones?.[v];
  const img = ver ? ver.img : m.img;
  const datos = ver ? { ...m, nombre: `${m.nombre} · ${ver.nombre}`, img: ver.img, alt: ver.alt, proximamente: ver.proximamente } : m;
  return (
    <motion.li initial={{ y: 50, opacity: 0 }} whileInView={{ y: 0, opacity: 1 }} viewport={{ once: true, amount: 0.25 }}
      transition={{ type: 'spring', stiffness: 130, damping: 20, delay: (i % 4) * 0.06 }}>
      <motion.article className="m-card" whileHover={{ y: -8, rotate: i % 2 ? 1.2 : -1.2 }} transition={{ type: 'spring', stiffness: 300, damping: 20 }}>
        {m.versiones && (
          <div className="m-tabs" role="tablist" aria-label={`Versiones de ${m.nombre}`}>
            {m.versiones.map((x, k) => (
              <button key={x.id} role="tab" aria-selected={k === v} className={k === v ? 'on' : ''} onClick={() => setV(k)}>{x.nombre}{x.proximamente ? ' · pronto' : ''}</button>
            ))}
          </div>
        )}
        <span className="m-ph" role={m.versiones ? 'tabpanel' : undefined}><Ph img={img} alt={ver?.alt || m.alt} proximamente={ver?.proximamente} /></span>
        <h3 className="m-name display">{m.nombre}</h3>
        <p className="m-txt">{m.txt}</p>
        <button className="m-more" onClick={() => onOpen(datos)} aria-haspopup="dialog">{m.tipo === 'vaso3d' ? 'Girar en 3D →' : 'Ver de cerca →'}</button>
      </motion.article>
    </motion.li>
  );
}

export default function Merch() {
  const [open, setOpen] = useState(null);
  const close = useCallback(() => setOpen(null), []);
  return (
    <section id="merch" className="sec sky" data-logo="sky" aria-labelledby="t-mer">
      <Sticker style={{ left: '4%', bottom: '6%' }} rotate={-11} />
      <div className="wrap">
        <p className="kicker">Merchandising</p>
        <h2 id="t-mer" className="display big"><MaskWords text="Ponte la peña encima" /></h2>
        <p className="lead">Edición limitada. Como nosotros.</p>
        <h3 className="m-group">Oficial</h3>
        <ul className="merch">
          {MERCH.oficial.map((m, i) => <Tarjeta key={m.id} m={m} i={i} onOpen={setOpen} />)}
        </ul>
        <h3 className="m-group">Próximamente</h3>
        <ul className="merch merch-pronto">
          {MERCH.proximamente.map((m) => (
            <li key={m.id}>
              <article className="m-card is-pronto" aria-disabled="true">
                <span className="m-ph"><span className="m-falta"><span className="g-logo" aria-hidden="true" />Próximamente</span></span>
                <h3 className="m-name display">{m.nombre}</h3>
              </article>
            </li>
          ))}
        </ul>
      </div>
      <AnimatePresence>{open && <Detalle m={open} onClose={close} />}</AnimatePresence>
    </section>
  );
}
