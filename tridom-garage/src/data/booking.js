// Llamadas a la API pública de citas de tridom-taller (sin cookies ni claves). Cualquier fallo devuelve un objeto, nunca lanza.
import { BOOKING } from './contact.js';

const base = () => `${BOOKING.api}/public/booking/${encodeURIComponent(BOOKING.id)}`;

export async function getBookingInfo() {
  try {
    const r = await fetch(base());
    const d = await r.json().catch(() => null);
    return d?.ok ? d : { ok: false };
  } catch { return { ok: false, offline: true }; }
}

// { days: [{ date, slots: [{ time, free }] }], slotMinutes, lastDay }
export async function getBookingSlots() {
  try {
    const r = await fetch(`${base()}/slots?days=31`);
    const d = await r.json().catch(() => null);
    return d?.ok ? d : { ok: false };
  } catch { return { ok: false, offline: true }; }
}

export async function sendBooking(body) {
  try {
    const r = await fetch(base(), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const d = await r.json().catch(() => ({}));
    return { status: r.status, ...d };
  } catch { return { offline: true }; }
}
