// Preferencias de pantalla del dispositivo: botones extra grandes (guantes), alto contraste (sol) y vibración al pulsar.
// Se guardan en el propio móvil o tablet: cada dispositivo del taller puede tener la suya.
import { useSyncExternalStore } from 'react';

const KEY = 'tt_prefs_v1';
const DEFAULTS = { big: false, contrast: false, haptics: true };
const read = () => { try { return { ...DEFAULTS, ...(JSON.parse(localStorage.getItem(KEY) || '{}') || {}) }; } catch { return { ...DEFAULTS }; } };

let prefs = read();
const subs = new Set();
const subscribe = (f) => { subs.add(f); return () => subs.delete(f); };
export const usePrefs = () => useSyncExternalStore(subscribe, () => prefs);
export const getPrefs = () => prefs;

export function applyPrefs() {
  const root = document.documentElement;
  root.dataset.big = String(!!prefs.big);
  root.dataset.contrast = String(!!prefs.contrast);
}
export function setPref(key, value) {
  prefs = { ...prefs, [key]: value };
  try { localStorage.setItem(KEY, JSON.stringify(prefs)); } catch { /* sin almacenamiento: vale solo para esta sesión */ }
  applyPrefs();
  subs.forEach((f) => f());
  if (key === 'haptics' && value) haptic(30);
}

// Un toque de vibración. Android lo hace con la API de vibración; en iPhone, Safari no la tiene, así que se usa el
// «interruptor» nativo de iOS (el mismo que da el toque háptico del sistema), que solo suena si se llama dentro de un gesto del usuario.
let tick = null;
export function haptic(ms = 18) {
  if (!prefs.haptics) return;
  try { if (navigator.vibrate && navigator.vibrate(ms)) return; } catch { /* sin vibración */ }
  try {
    if (!tick) {
      tick = document.createElement('label');
      tick.setAttribute('aria-hidden', 'true');
      tick.style.cssText = 'position:fixed;left:-9999px;top:0;width:1px;height:1px;opacity:0;pointer-events:none';
      const box = document.createElement('input');
      box.type = 'checkbox'; box.setAttribute('switch', ''); box.tabIndex = -1;
      tick.appendChild(box); document.body.appendChild(tick);
    }
    tick.click();
  } catch { /* sin háptica */ }
}

// Un toque en cualquier botón de la app hace vibrar (con el gesto del usuario todavía activo).
export function startHaptics() {
  document.addEventListener('click', (e) => {
    const el = e.target instanceof Element ? e.target.closest('button, a.btn, [role="tab"], label.check') : null;
    if (el && !el.closest('[aria-hidden="true"]')) haptic();
  }, true);
}
