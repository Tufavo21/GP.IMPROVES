import { lazy, Suspense, useRef, useState } from 'react';
import { motion, useMotionValueEvent, useReducedMotion, useScroll, useTransform } from 'motion/react';
import ShatterLogo from './ShatterLogo.jsx';
import { MaskWords } from './Reveal.jsx';
import { SITE, HERO } from '../content/site.js';
import Contador from './Contador.jsx';

const VasoCanvas = lazy(() => import('./VasoCanvas.jsx'));
const BUBBLES = [[8, 22, 70, 0.5], [18, 70, 30, 0.9], [30, 12, 46, 0.7], [62, 80, 90, 0.4], [74, 18, 38, 1.1], [86, 64, 64, 0.6], [92, 30, 26, 1.3], [48, 90, 34, 0.8]];

// Hero anclado (sticky, 100svh): un solo vaso 3D que se llena con el scroll (chorro, porcentaje
// y espuma que rebosa al 100%). Al llegar al 100% el pin se suelta y entra la siguiente sección.
// El scroll solo llama a setFill(); la rotación sigue siendo del módulo 3D (giro + arrastre).
// Con prefers-reduced-motion: vaso ya lleno y sin anclaje.
export default function Hero() {
  const ref = useRef(null);
  const vaso = useRef(null);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end end'] });
  // Llega al 100% justo antes de soltar el pin: la siguiente sección entra sin hueco.
  const fill = useTransform(scrollYProgress, [0.02, 0.96], [0, 1], { clamp: true });
  useMotionValueEvent(fill, 'change', (p) => vaso.current?.setFill(reduce ? 1 : p));
  const onReady = (v) => { vaso.current = v; v?.setFill(reduce ? 1 : fill.get()); };
  return (
    <section id="inicio" ref={ref} className={`hero ${reduce ? 'is-static' : ''}`} data-logo="sky" aria-label="Inicio">
      <div className="hero-stage">
        {BUBBLES.map(([l, t, s, d], i) => <Bubble key={i} p={fill} l={l} t={t} s={s} d={d} />)}
        <div className="hero-grid">
          <div className="hero-logo"><ShatterLogo /></div>
          <div className="hero-copy">
            <p className="kicker">{HERO.kicker}</p>
            <h1 className="display"><MaskWords text={SITE.eslogan} delay={0.9} /></h1>
            <p className="lead">{HERO.lead}</p>
            <Contador />
          </div>
          <div className="hero-vaso">
            <div className="hero-vaso-box">
              <Suspense fallback={null}><VasoCanvas onReady={onReady} label="Vaso oficial de La Jarana en 3D: se llena de cerveza al hacer scroll. Arrástralo para girarlo." /></Suspense>
            </div>
            <Lectura fill={fill} reduce={reduce} />
          </div>
        </div>
      </div>
    </section>
  );
}

// Porcentaje + mensaje. Va aparte para que el resto del hero no se repinte en cada punto.
function Lectura({ fill, reduce }) {
  const [pct, setPct] = useState(reduce ? 100 : Math.round(fill.get() * 100));
  useMotionValueEvent(fill, 'change', (p) => { const n = Math.round(p * 100); setPct((o) => (o === n ? o : n)); });
  const v = reduce ? 100 : pct;
  const msg = v >= 100 ? 'Rebosando. Como nosotros.' : v > 60 ? 'Casi. No pares ahora.' : v > 0 ? 'Sirviendo…' : 'Haz scroll para servirte una';
  return (
    <div className="hero-pour">
      <p className="display hero-pct" aria-hidden="true">{v}<small>%</small></p>
      <div className="hero-pour-txt">
        <p className="hero-msg">{msg}</p>
        <p className="hero-sub" aria-hidden="true">{v >= 100 ? 'Sigue bajando' : 'Arrastra el vaso para girarlo'}</p>
      </div>
    </div>
  );
}

function Bubble({ p, l, t, s, d }) {
  const y = useTransform(p, [0, 1], [0, -320 * d]);
  return <motion.i className="bubble" aria-hidden="true" style={{ left: `${l}%`, top: `${t}%`, width: s, height: s, y }} />;
}
