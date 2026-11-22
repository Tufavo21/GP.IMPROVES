// Calendario de citas: horario de apertura del taller, huecos de N minutos y cuántos coches caben en cada hueco.
// Las horas se leen y se muestran en la hora del taller (TIMEZONE); solo el mínimo de antelación se compara en UTC.
import { TIMEZONE } from './config.js';
import { getSettings, workshopDb } from './db.js';
import { localDay } from './report.js';

const DAY_MS = 86_400_000;
const WORK = [['08:30', '13:30'], ['15:30', '19:00']];
export const SCHEDULE_DEFAULTS = {
  slotsOn: true, slotMinutes: 15, slotCapacity: 1, maxDaysAhead: 30, minLeadMinutes: 60,
  schedule: { 1: WORK, 2: WORK, 3: WORK, 4: WORK, 5: WORK, 6: [], 7: [] }, // lunes = 1 … domingo = 7
  closedDates: [],
};

export function scheduleCfg(settings = {}) {
  const c = { ...SCHEDULE_DEFAULTS };
  for (const k of Object.keys(SCHEDULE_DEFAULTS)) if (settings[k] !== undefined) c[k] = settings[k];
  c.schedule = { ...SCHEDULE_DEFAULTS.schedule, ...(settings.schedule || {}) };
  return c;
}

const noon = (d) => Date.parse(`${d}T12:00:00Z`);
export const addDays = (d, n) => new Date(noon(d) + n * DAY_MS).toISOString().slice(0, 10);
export const isoWeekday = (d) => { const w = new Date(noon(d)).getUTCDay(); return w === 0 ? 7 : w; };
const toMin = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));
const hhmm = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;

// Una hora «de pared» del taller (día + HH:MM) a instante UTC, respetando el horario de verano.
export function zonedToUtc(day, time) {
  const [y, m, d] = day.split('-').map(Number); const [h, mi] = time.split(':').map(Number);
  const fmt = new Intl.DateTimeFormat('en-US', { timeZone: TIMEZONE, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' });
  const offset = (t) => { const p = Object.fromEntries(fmt.formatToParts(new Date(t)).map((x) => [x.type, x.value])); return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - t; };
  const guess = Date.UTC(y, m - 1, d, h, mi);
  return guess - offset(guess - offset(guess));
}

// Horas de entrada que ofrece el taller ese día (sin mirar si están ocupadas).
export function slotsForDay(cfg, day) {
  if (cfg.closedDates.includes(day)) return [];
  const out = [];
  for (const [a, b] of cfg.schedule[isoWeekday(day)] || []) {
    for (let t = toMin(a); t + cfg.slotMinutes <= toMin(b); t += cfg.slotMinutes) out.push(hhmm(t));
  }
  return out;
}

const taken = (db, from, to) => {
  const m = new Map();
  for (const r of db.prepare("SELECT slot_day AS d, slot_time AS t, COUNT(*) AS c FROM appointments WHERE slot_day BETWEEN ? AND ? AND status IN ('requested','arrived') GROUP BY slot_day, slot_time").all(from, to)) m.set(`${r.d} ${r.t}`, r.c);
  return m;
};

// Huecos reservables de los próximos días, con cuántas plazas libres quedan en cada uno.
export function availability(wid, from, days, now = Date.now()) {
  const db = workshopDb(wid);
  const cfg = scheduleCfg(getSettings(db));
  const today = localDay(new Date(now).toISOString());
  const last = addDays(today, cfg.maxDaysAhead);
  const start = from && /^\d{4}-\d{2}-\d{2}$/.test(from) && from > today ? from : today;
  const n = Math.min(Math.max(Number(days) || 14, 1), 31);
  const end = addDays(start, n - 1) < last ? addDays(start, n - 1) : last;
  const busy = taken(db, start, end);
  const out = [];
  for (let day = start; day <= end; day = addDays(day, 1)) {
    const slots = slotsForDay(cfg, day)
      .filter((t) => zonedToUtc(day, t) >= now + cfg.minLeadMinutes * 60_000)
      .map((t) => ({ time: t, free: Math.max(0, cfg.slotCapacity - (busy.get(`${day} ${t}`) || 0)) }));
    out.push({ date: day, weekday: isoWeekday(day), slots });
  }
  return { today, slotMinutes: cfg.slotMinutes, capacity: cfg.slotCapacity, lastDay: last, days: out };
}

// Comprueba un hueco elegido por el cliente. `excludeId` es la propia cita cuando la está corrigiendo.
export function checkSlot(wid, slot, now = Date.now(), excludeId = null) {
  if (!slot || typeof slot.date !== 'string' || typeof slot.time !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(slot.date) || !/^\d{2}:\d{2}$/.test(slot.time)) return { error: 'slot_invalid' };
  const db = workshopDb(wid);
  const cfg = scheduleCfg(getSettings(db));
  const today = localDay(new Date(now).toISOString());
  if (slot.date < today || slot.date > addDays(today, cfg.maxDaysAhead)) return { error: 'slot_invalid' };
  if (!slotsForDay(cfg, slot.date).includes(slot.time)) return { error: 'slot_invalid' };
  if (zonedToUtc(slot.date, slot.time) < now + cfg.minLeadMinutes * 60_000) return { error: 'slot_invalid' };
  const used = db.prepare("SELECT COUNT(*) AS c FROM appointments WHERE slot_day = ? AND slot_time = ? AND status IN ('requested','arrived') AND id != ?").get(slot.date, slot.time, excludeId || '').c;
  if (used >= cfg.slotCapacity) return { error: 'slot_taken' };
  return { ok: true };
}
