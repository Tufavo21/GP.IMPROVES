// Piezas comerciales de la web: titular con el antes/después, precio, preguntas, equipo, reserva de demo y botón de WhatsApp.
import { useEffect, useRef, useState } from 'react';
import { useT } from '../i18n/index.jsx';
import { Btn, Field, Plate, Reveal, StateChip } from '../components/ui.jsx';
import { reducedMotion, scrollToId } from '../lib/hooks.js';
import { BOOKING, MAPS_URL, WHATSAPP, waLink } from '../data/contact.js';
import { getBookingInfo, getBookingSlots, sendBooking } from '../data/booking.js';

const PhoneIcon = () => <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.6 3.5 9 3l1.7 4.2-1.6 1.2a11 11 0 0 0 5.5 5.5l1.2-1.6L20.2 14l-.5 2.4a2.5 2.5 0 0 1-2.5 2C10.1 18.4 5.6 13.9 4.6 6A2.5 2.5 0 0 1 6.6 3.5Z" /></svg>;

// ---------- Titular + el antes y el después ----------
function PhoneDuel() {
  const { t } = useT();
  const msgs = t('landing.pain.msgs');
  const [n, setN] = useState(reducedMotion ? 23 : 1); // llamadas «de hoy»: un ejemplo, no una cifra de nadie
  useEffect(() => {
    if (reducedMotion) return undefined;
    const id = setInterval(() => setN((x) => (x >= 23 ? 1 : x + 1)), 950);
    return () => clearInterval(id);
  }, []);
  const shown = [n, n - 1, n - 2].filter((i) => i >= 1).map((i) => ({ i, text: msgs[(i - 1) % msgs.length] }));
  return (
    <div className="duel" role="img" aria-label={t('landing.pain.alt')}>
      <figure className="duel-col">
        <div className="dphone" data-ring={!reducedMotion}>
          <i className="dphone-notch" />
          <div className="dphone-screen">
            <div className="dphone-top"><span>{t('landing.pain.before.title')}</span><b className="dcount">{n}</b></div>
            <ul className="bubbles">{shown.map((m, idx) => <li key={m.i} style={{ opacity: 1 - idx * 0.3 }}><PhoneIcon /><span>{m.text}</span></li>)}</ul>
          </div>
        </div>
        <figcaption><strong>{t('landing.pain.before.label')}</strong><span>{t('landing.pain.before.note')}</span></figcaption>
      </figure>
      <figure className="duel-col">
        <div className="dphone dphone--calm">
          <i className="dphone-notch" />
          <div className="dphone-screen">
            <div className="dphone-top"><span>{t('landing.pain.after.title')}</span><b className="dcount dcount--ok">0</b></div>
            <div className="calm-card">
              <Plate value="1234BCD" />
              <StateChip state="in_repair" />
              <p>{t('landing.pain.after.says')}</p>
            </div>
            <p className="calm-quiet"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5 10 17.5 19 7" /></svg>{t('landing.pain.after.quiet')}</p>
          </div>
        </div>
        <figcaption><strong>{t('landing.pain.after.label')}</strong><span>{t('landing.pain.after.note')}</span></figcaption>
      </figure>
    </div>
  );
}

export function PainHero() {
  const { t } = useT();
  return (
    <section className="pain" data-tone="light" aria-labelledby="pain-title">
      <div className="wrap pain-grid">
        <div className="pain-copy">
          <span className="demo-tag" style={{ justifySelf: 'start' }}>{t('landing.pain.tag')}</span>
          <Reveal as="h1" id="pain-title" className="h-display" lines={t('landing.pain.title')} />
          <p className="lead">{t('landing.pain.lead')}</p>
          <div className="hero-cta">
            <Btn onClick={() => scrollToId('contact')}>{t('landing.pain.cta')}</Btn>
            <Btn to="/panel" variant="ghost">{t('landing.hero.cta')}</Btn>
          </div>
          <p className="hint">{t('landing.pain.trial')}</p>
        </div>
        <PhoneDuel />
      </div>
    </section>
  );
}

// ---------- Precio ----------
export function Pricing() {
  const { t } = useT();
  return (
    <section className="section" id="pricing" data-tone="light">
      <div className="wrap">
        <div className="sec-head">
          <Reveal className="h-section" lines={t('landing.pricing.title')} />
          <p className="lead">{t('landing.pricing.lead')}</p>
        </div>
        <ul className="price-grid">
          {t('landing.pricing.items').map(([title, text, big]) => (
            <li key={title}><span className="price-big">{big}</span><h3>{title}</h3><p>{text}</p></li>
          ))}
        </ul>
        <div className="price-cta">
          <Btn onClick={() => scrollToId('contact')}>{t('landing.pricing.cta')}</Btn>
          <p className="hint">{t('landing.pricing.note')}</p>
        </div>
      </div>
    </section>
  );
}

// ---------- Preguntas frecuentes ----------
export function Faq() {
  const { t } = useT();
  return (
    <section className="section section--paper" id="faq" data-tone="paper">
      <div className="wrap faq-wrap">
        <div className="sec-head"><Reveal className="h-section" lines={t('landing.faq.title')} /></div>
        <div className="faq">
          {t('landing.faq.items').map(([q, a], i) => (
            <details key={q} open={i === 0}>
              <summary>{q}</summary>
              <p>{a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

// ---------- Quiénes somos ----------
export function Team() {
  const { t } = useT();
  const [photo, setPhoto] = useState(true); // sin /equipo.jpg se enseña la tarjeta ilustrada
  return (
    <section className="section" id="team" data-tone="light">
      <div className="wrap team">
        <a className="team-photo" href={MAPS_URL} target="_blank" rel="noreferrer noopener" aria-label={t('landing.team.map')}>
          {photo
            ? <img src="/equipo.jpg" alt={t('landing.team.alt')} loading="lazy" width="640" height="480" onError={() => setPhoto(false)} />
            : (
              <div className="team-card" role="img" aria-label={t('landing.team.alt')}>
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s7-5.6 7-11a7 7 0 1 0-14 0c0 5.4 7 11 7 11Z" /><circle cx="12" cy="10" r="2.6" /></svg>
                <strong>{t('landing.team.tag')}</strong>
              </div>
            )}
        </a>
        <div className="team-copy">
          <Reveal className="h-section" lines={t('landing.team.title')} />
          <p className="lead">{t('landing.team.text')}</p>
          <p><a className="btn btn--ghost" href={MAPS_URL} target="_blank" rel="noreferrer noopener">{t('landing.team.map')}</a></p>
        </div>
      </div>
    </section>
  );
}

// ---------- Reserva de demo ----------
const WD_LOCALE = { es: 'es-ES', en: 'en-GB' };

function SlotPicker({ data, value, onChange, error }) {
  const { t, lang } = useT();
  const loc = WD_LOCALE[lang] || 'es-ES';
  const [day, setDay] = useState(value?.date || null);
  const cur = data.days.find((d) => d.date === day);
  const open = data.days.some((d) => d.slots.some((s) => s.free > 0));
  const part = (list) => (
    <div className="slots" role="group">
      {list.map((s) => <button key={s.time} type="button" className="slot" aria-pressed={value?.date === day && value?.time === s.time} disabled={s.free === 0} onClick={() => onChange({ date: day, time: s.time })}>{s.time}</button>)}
    </div>
  );
  return (
    <fieldset className="picker" aria-describedby={error ? 'slot-e' : undefined}>
      <legend>{t('landing.book.pickTitle')}</legend>
      {!open && <p className="notice">{t('landing.book.pickNone')}</p>}
      <div className="daystrip" role="group" aria-label={t('landing.book.pickTitle')}>
        {data.days.map((d) => {
          const free = d.slots.some((s) => s.free > 0);
          const dt = new Date(`${d.date}T12:00:00`);
          return (
            <button key={d.date} type="button" className="dayb" aria-pressed={day === d.date} disabled={!free} onClick={() => { setDay(d.date); if (value?.date !== d.date) onChange(null); }}>
              <span>{dt.toLocaleDateString(loc, { weekday: 'short' })}</span><strong>{dt.getDate()}</strong><span>{dt.toLocaleDateString(loc, { month: 'short' })}</span>
            </button>
          );
        })}
      </div>
      {cur && (
        <div className="slotarea">
          <p className="hint">{new Date(`${cur.date}T12:00:00`).toLocaleDateString(loc, { weekday: 'long', day: 'numeric', month: 'long' })} · {t('landing.book.slotsOf', { min: data.slotMinutes })}</p>
          {cur.slots.some((s) => s.time < '14:00') && part(cur.slots.filter((s) => s.time < '14:00'))}
          {cur.slots.some((s) => s.time >= '14:00') && <><p className="part">{t('landing.book.afternoon')}</p>{part(cur.slots.filter((s) => s.time >= '14:00'))}</>}
        </div>
      )}
      {error && <p className="err" id="slot-e" role="alert">{t(`errors.${error}`)}</p>}
    </fieldset>
  );
}

const when = (slot, lang) => `${new Date(`${slot.date}T12:00:00`).toLocaleDateString(WD_LOCALE[lang] || 'es-ES', { weekday: 'long', day: 'numeric', month: 'long' })} · ${slot.time}`;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE = /^[+\d\s().-]{6,24}$/;

export function BookDemo({ fallback }) {
  const { t, lang } = useT();
  const enabled = !!(BOOKING.api && BOOKING.id);
  const [info, setInfo] = useState(enabled ? undefined : null); // undefined: cargando · null: no disponible
  const [slots, setSlots] = useState(null);
  const [slot, setSlot] = useState(null);
  const [v, setV] = useState({ name: '', shop: '', phone: '', email: '', consent: false, website: '' });
  const [errors, setErrors] = useState({});
  const [status, setStatus] = useState(null);
  const [done, setDone] = useState(null);
  const opened = useRef(Date.now());
  const form = useRef(null);
  const set = (k) => (e) => { setV((s) => ({ ...s, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value })); if (errors[k]) setErrors((x) => ({ ...x, [k]: undefined })); };

  useEffect(() => { if (enabled) getBookingInfo().then((r) => setInfo(r.ok ? r : null)); }, [enabled]);
  const loadSlots = () => getBookingSlots().then((r) => setSlots(r.days ? r : { failed: true }));
  useEffect(() => { if (info?.slotsOn) loadSlots(); }, [info]);

  if (info === null) return fallback; // sin API de reservas: el formulario de contacto de siempre

  const submit = async (e) => {
    e.preventDefault(); setStatus(null);
    const er = {};
    if (v.name.trim().length < 2) er.name = 'required';
    if (v.shop.trim().length < 2) er.shop = 'required';
    if (!PHONE.test(v.phone.trim())) er.phone = 'phone_format';
    if (v.email.trim() && !EMAIL.test(v.email.trim())) er.email = 'email_format'; // el correo es opcional
    if (info.slotsOn && !slot) er.slot = 'slot_required';
    if (!v.consent) er.consent = 'required';
    setErrors(er);
    if (Object.keys(er).length) { requestAnimationFrame(() => form.current?.querySelector('[aria-invalid="true"]')?.focus()); return; }
    setStatus('sending');
    const r = await sendBooking({ mode: 'demo', name: v.name, shop: v.shop, phone: v.phone, email: v.email, consent: true, website: v.website, elapsed: Date.now() - opened.current, ...(info.slotsOn ? { slot } : {}) });
    if (r.offline) { setStatus('network'); return; }
    if (r.status === 201) { setDone({ email: v.email.trim(), slot: info.slotsOn ? slot : null }); setStatus(null); return; }
    if (r.status === 409 && r.error === 'slot_taken') { setSlot(null); loadSlots(); setErrors({ slot: 'slot_taken' }); setStatus(null); return; }
    if (r.status === 422 && r.errors) { setErrors(Object.fromEntries(Object.entries(r.errors).map(([k, c]) => [k, ['required', 'phone_format', 'email_format'].includes(c) ? c : 'invalid']))); setStatus(null); return; }
    setStatus(r.status === 429 ? 'rate_limited' : 'generic');
  };

  const again = () => { setDone(null); setSlot(null); setV({ name: '', shop: '', phone: '', email: '', consent: false, website: '' }); loadSlots(); opened.current = Date.now(); };

  return (
    <section className="section section--paper" id="contact" data-tone="paper">
      <div className="wrap split">
        <div className="sec-head">
          <Reveal className="h-section" lines={t('landing.book.title')} />
          <p className="lead">{t('landing.book.lead')}</p>
          <p className="hint">{t('landing.pain.trial')}</p>
          {WHATSAPP && <p><a className="btn btn--ghost" href={waLink(t('landing.book.waText'))} target="_blank" rel="noreferrer noopener">{t('landing.book.wa')}</a></p>}
        </div>
        {done ? (
          <div className="form book-ok" role="status">
            <h3>{t('landing.book.okTitle')}</h3>
            <p className="notice notice--ok">{!done.slot ? t('landing.book.okNoSlot') : done.email ? t('landing.book.ok', { email: done.email, when: when(done.slot, lang) }) : t('landing.book.okNoMail', { when: when(done.slot, lang) })}</p>
            <Btn variant="ghost" onClick={again}>{t('landing.book.again')}</Btn>
          </div>
        ) : (
          <form className="form" onSubmit={submit} noValidate ref={form}>
            <div className="form-row">
              <Field label={t('landing.book.name')} error={errors.name}>{(a) => <input className="input" autoComplete="name" value={v.name} onChange={set('name')} maxLength={80} {...a} />}</Field>
              <Field label={t('landing.book.shop')} error={errors.shop}>{(a) => <input className="input" autoComplete="organization" value={v.shop} onChange={set('shop')} maxLength={80} {...a} />}</Field>
            </div>
            <div className="form-row">
              <Field label={t('landing.book.phone')} error={errors.phone}>{(a) => <input className="input" type="tel" inputMode="tel" autoComplete="tel" value={v.phone} onChange={set('phone')} maxLength={24} {...a} />}</Field>
              <Field label={t('landing.book.email')} optional error={errors.email}>{(a) => <input className="input" type="email" inputMode="email" autoComplete="email" value={v.email} onChange={set('email')} maxLength={254} {...a} />}</Field>
            </div>

            {info?.slotsOn && (
              <>
                {!slots ? <p className="hint" role="status">{t('landing.book.loading')}</p>
                  : slots.failed ? <p className="notice notice--error">{t('landing.book.failed')}</p>
                  : <SlotPicker data={slots} value={slot} onChange={(s) => { setSlot(s); if (errors.slot) setErrors((x) => ({ ...x, slot: undefined })); }} error={errors.slot} />}
                {slot && <p className="notice notice--ok pick">{t('landing.book.pickChosen', { when: when(slot, lang) })}</p>}
              </>
            )}

            <div className="hp" aria-hidden="true"><label>Website<input tabIndex={-1} autoComplete="off" value={v.website} onChange={set('website')} /></label></div>
            <div className="field">
              <label className="check"><input type="checkbox" checked={v.consent} onChange={set('consent')} aria-invalid={errors.consent ? 'true' : undefined} /><span>{t('landing.book.consent')} <a href="/privacidad">{t('landing.footer.legal')}</a></span></label>
              {errors.consent && <p className="err" role="alert">{t('errors.required')}</p>}
            </div>
            <Btn type="submit" disabled={status === 'sending'}>{status === 'sending' ? t('landing.book.sending') : t('landing.book.submit')}</Btn>
            <div aria-live="polite">{status && status !== 'sending' && <p className="notice notice--error">{t(`errors.${status}`)}</p>}</div>
          </form>
        )}
      </div>
    </section>
  );
}

// ---------- Botón fijo de WhatsApp ----------
export function WhatsAppFab() {
  const { t } = useT();
  if (!WHATSAPP) return null; // FALTA el número: ver src/data/contact.js
  return (
    <a className="wa-fab" href={waLink(t('landing.book.waText'))} target="_blank" rel="noreferrer noopener" aria-label={t('landing.book.waLabel')}>
      <svg viewBox="0 0 32 32" aria-hidden="true"><path d="M16 3a13 13 0 0 0-11.1 19.7L3 29l6.5-1.8A13 13 0 1 0 16 3Zm0 2.4a10.6 10.6 0 1 1-5.4 19.7l-.4-.2-3.8 1 1-3.7-.3-.4A10.6 10.6 0 0 1 16 5.4Zm-4 5.3c-.3 0-.7.1-1 .5-.4.4-1.3 1.2-1.3 3s1.3 3.4 1.5 3.7c.2.3 2.6 4.1 6.4 5.6 3.2 1.2 3.8 1 4.5.9.7-.1 2.2-.9 2.5-1.8.3-.9.3-1.6.2-1.8-.1-.2-.4-.3-.8-.5l-2.4-1.1c-.3-.1-.6-.2-.8.2l-1.1 1.4c-.2.2-.4.3-.8.1-1.2-.6-2.5-1.3-3.6-2.9-.3-.5.3-.5.8-1.6.1-.2 0-.4 0-.5l-1.1-2.6c-.3-.7-.6-.6-.8-.6Z" /></svg>
      <span>WhatsApp</span>
    </a>
  );
}

// ---------- Póster del 3D: sale al instante y es lo que se ve si la escena no arranca ----------
const S = 24;
const iso = (x, y, z = 0) => [300 + (x - y) * S * 0.866, 150 + (x + y) * S * 0.5 - z * S];
const pts = (list) => list.map(([x, y, z]) => iso(x, y, z).map((n) => n.toFixed(1)).join(',')).join(' ');
function IsoCar({ x, y, accent = false }) {
  const w = 3.4; const l = 1.7; const h = 0.95;
  return (
    <g strokeLinejoin="round" strokeWidth="1.5" stroke="var(--blue-900)">
      <polygon points={pts([[x + w, y, 0], [x + w, y + l, 0], [x + w, y + l, h], [x + w, y, h]])} fill={accent ? '#bcd0f7' : '#dfe8f8'} />
      <polygon points={pts([[x, y + l, 0], [x + w, y + l, 0], [x + w, y + l, h], [x, y + l, h]])} fill={accent ? '#d2e0fb' : '#eef3fc'} />
      <polygon points={pts([[x, y, h], [x + w, y, h], [x + w, y + l, h], [x, y + l, h]])} fill={accent ? 'var(--blue-500)' : '#fff'} />
      <polygon points={pts([[x + 0.9, y + 0.25, h + 0.01], [x + 2.5, y + 0.25, h + 0.01], [x + 2.5, y + l - 0.25, h + 0.01], [x + 0.9, y + l - 0.25, h + 0.01]])} fill={accent ? '#fff' : 'var(--blue-100)'} stroke="none" />
    </g>
  );
}
export function HeroPoster({ retry, retryLabel, caption }) {
  const grid = [];
  for (let i = 0; i <= 12; i += 1) grid.push(<polyline key={`a${i}`} points={pts([[i, 0, 0], [i, 9, 0]])} />, <polyline key={`b${i}`} points={pts([[0, i * 0.75, 0], [12, i * 0.75, 0]])} />);
  return (
    <div className="poster">
      <svg viewBox="0 0 600 380" role="img" aria-label={caption} preserveAspectRatio="xMidYMid meet">
        <polygon points={pts([[0, 0, 0], [0, 0, 3], [12, 0, 3], [12, 0, 0]])} fill="#fff" stroke="var(--blue-900)" strokeWidth="1.5" />
        <polygon points={pts([[0, 0, 0], [0, 0, 3], [0, 9, 3], [0, 9, 0]])} fill="var(--blue-100)" stroke="var(--blue-900)" strokeWidth="1.5" />
        <polygon points={pts([[0, 0, 0], [12, 0, 0], [12, 9, 0], [0, 9, 0]])} fill="#fff" stroke="var(--blue-900)" strokeWidth="1.5" />
        <g stroke="var(--grid)" strokeWidth="1" fill="none">{grid}</g>
        <IsoCar x={1} y={1.1} />
        <IsoCar x={1} y={4.2} accent />
        <IsoCar x={7} y={1.1} />
        <IsoCar x={7} y={6} />
        <polygon className="poster-pulse" points={pts([[0.6, 3.8, 0], [4.8, 3.8, 0], [4.8, 6.2, 0], [0.6, 6.2, 0]])} fill="none" stroke="var(--blue-500)" strokeWidth="2" strokeDasharray="6 5" />
      </svg>
      <p className="hint poster-cap">{caption}</p>
      {retry && <Btn variant="ghost sm" onClick={retry}>{retryLabel}</Btn>}
    </div>
  );
}
