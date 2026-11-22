import { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { SITE } from '../content/site.js';

// "¿Sales en alguna foto?": el navegador convierte (HEIC→JPEG cuando el navegador sabe decodificarlo),
// reduce a 2560 px y RE-CODIFICA la imagen en un canvas, lo que elimina todo el EXIF (GPS incluido).
// El Worker vuelve a comprobar tipo real, tamaño, Turnstile y límites, y la guarda como PENDIENTE.
const API = (import.meta.env.VITE_COMUNICADO_API || '').replace(/\/$/, '');
const API_OK = /^https:\/\/[\w.-]+\.workers\.dev$/.test(API);
const SITEKEY = import.meta.env.VITE_TURNSTILE_SITEKEY || '';
const MAX_FOTOS = 5, MAX_BYTES = 15 * 1024 * 1024, MAX_LADO = 2560;
const EVENTOS = [['tardeo', 'Tardeo'], ['fiestas', 'Fiestas patronales'], ['pajar', 'El pajar'], ['otro', 'Otro']];

export async function preparaFoto(file) {
  let bmp;
  try { bmp = await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch { throw new Error(`No se puede leer «${file.name}» en este navegador (si es HEIC, en el iPhone elige «Más compatible» o compártela como JPG).`); }
  const k = Math.min(1, MAX_LADO / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height); bmp.close?.();
  const blob = await new Promise((ok) => c.toBlob(ok, 'image/jpeg', 0.86));
  if (!blob) throw new Error(`No se pudo preparar «${file.name}».`);
  return new File([blob], file.name.replace(/\.\w+$/, '') + '.jpg', { type: 'image/jpeg' });
}

function useTurnstile(activo, ref) {
  const [token, setToken] = useState('');
  useEffect(() => {
    if (!activo || !SITEKEY || !ref.current) return;
    let id; const pinta = () => { id = window.turnstile.render(ref.current, { sitekey: SITEKEY, callback: setToken, 'expired-callback': () => setToken(''), language: 'es' }); };
    if (window.turnstile) pinta();
    else {
      const s = document.createElement('script'); s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'; s.async = true; s.onload = pinta; document.head.appendChild(s);
    }
    return () => { if (id !== undefined) window.turnstile?.remove(id); };
  }, [activo, ref]);
  return token;
}

export default function MandaFoto() {
  const [open, setOpen] = useState(false);
  const [files, setFiles] = useState([]);
  const [estado, setEstado] = useState({ s: 'idle', msg: '' });
  const ts = useRef(null);
  const token = useTurnstile(open && API_OK, ts);
  const closeRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    document.body.style.overflow = 'hidden'; closeRef.current?.focus();
    const k = (e) => { if (e.key === 'Escape') setOpen(false); };
    window.addEventListener('keydown', k);
    return () => { document.body.style.overflow = ''; window.removeEventListener('keydown', k); };
  }, [open]);

  const elige = (e) => {
    const fs = [...(e.target.files || [])];
    if (fs.length > MAX_FOTOS) { setEstado({ s: 'err', msg: `Máximo ${MAX_FOTOS} fotos por envío.` }); e.target.value = ''; setFiles([]); return; }
    const grande = fs.find((f) => f.size > MAX_BYTES);
    if (grande) { setEstado({ s: 'err', msg: `«${grande.name}» pesa más de 15 MB.` }); e.target.value = ''; setFiles([]); return; }
    setEstado({ s: 'idle', msg: '' }); setFiles(fs);
  };

  const envia = async (e) => {
    e.preventDefault();
    const fd0 = new FormData(e.currentTarget);
    if (!files.length) return setEstado({ s: 'err', msg: 'Elige al menos una foto.' });
    if (fd0.get('autoriza') !== 'si') return setEstado({ s: 'err', msg: 'Tienes que marcar la autorización.' });
    if (!API_OK) return setEstado({ s: 'err', msg: 'La subida aún no está activada. Mientras, mándala por Instagram.' });
    if (SITEKEY && !token) return setEstado({ s: 'err', msg: 'Espera a la comprobación anti-bots.' });
    setEstado({ s: 'sending', msg: 'Preparando fotos (quitando datos de ubicación)…' });
    try {
      const fd = new FormData();
      for (const f of files) fd.append('fotos', await preparaFoto(f));
      for (const k of ['nombre', 'evento', 'autoriza', 'web']) fd.append(k, String(fd0.get(k) || ''));
      fd.append('cf-turnstile-response', token);
      setEstado({ s: 'sending', msg: 'Subiendo…' });
      const r = await fetch(`${API}/fotos`, { method: 'POST', body: fd });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error === 'rate' || j.error === 'rate_day' ? 'Demasiados envíos seguidos. Prueba más tarde.' : 'No se pudo subir. Prueba otra vez o mándala por Instagram.');
      setEstado({ s: 'ok', msg: `¡Recibida${files.length > 1 ? 's' : ''}! La revisamos y, si la aprobamos, sale en la galería.` });
      setFiles([]); e.currentTarget?.reset?.();
    } catch (err) { setEstado({ s: 'err', msg: err.message }); }
  };

  return (
    <>
      <div className="foto-cta"><button className="btn btn-lg" onClick={() => setOpen(true)} aria-haspopup="dialog"><span>¿Sales en alguna foto de La Jarana? Súbela</span></button></div>
      {open && (
        <div className="foto-modal" role="dialog" aria-modal="true" aria-labelledby="foto-t" onClick={() => setOpen(false)}>
          <motion.form className="foto-sheet" onSubmit={envia} onClick={(e) => e.stopPropagation()} noValidate
            initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ type: 'spring', stiffness: 260, damping: 26 }}>
            <button type="button" ref={closeRef} className="archivo-x foto-x" onClick={() => setOpen(false)} aria-label="Cerrar">✕</button>
            <h3 id="foto-t" className="display">Manda tu foto</h3>
            <p>Nada se publica sin que lo aprobemos. Antes de subirla le quitamos los datos de ubicación.</p>
            <label htmlFor="f-fotos">Fotos <small>(hasta 5, máx. 15 MB cada una)</small></label>
            <label className="file" htmlFor="f-fotos">
              <input id="f-fotos" type="file" accept="image/*" multiple onChange={elige} />
              <span>{files.length ? `${files.length} foto${files.length > 1 ? 's' : ''} elegida${files.length > 1 ? 's' : ''}` : 'Elegir de la fototeca o de Archivos'}</span>
            </label>
            <label htmlFor="f-nombre">Nombre o mote <small>(opcional)</small></label>
            <input id="f-nombre" name="nombre" type="text" maxLength={40} autoComplete="off" />
            <label htmlFor="f-evento">Evento</label>
            <select id="f-evento" name="evento" defaultValue="tardeo">{EVENTOS.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select>
            <label className="check"><input type="checkbox" name="autoriza" value="si" required /> <span>Autorizo a La Jarana a publicar esta foto y confirmo que las personas que salen están de acuerdo.</span></label>
            <input className="hp" name="web" type="text" tabIndex={-1} autoComplete="off" aria-hidden="true" />
            {API_OK && SITEKEY && <div ref={ts} className="ts" />}
            <button className="btn btn-lg" type="submit" disabled={estado.s === 'sending'}><span>{estado.s === 'sending' ? 'Enviando…' : 'Enviar foto'}</span></button>
            <p className={`f-msg ${estado.s}`} role="status" aria-live="polite">{estado.msg}</p>
            {!API_OK && <p className="doc-note">¿Prisa? <a href={SITE.instagramUrl} target="_blank" rel="noopener noreferrer">Mándala por Instagram {SITE.instagram}</a>.</p>}
          </motion.form>
        </div>
      )}
    </>
  );
}
