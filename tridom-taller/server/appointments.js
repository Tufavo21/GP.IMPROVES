// Citas que pide el cliente desde la web del taller (app aparte: tridom-citas). Aquí se guardan, con su día y hora, y se convierten en coche cuando llega.
import { randomUUID } from 'node:crypto';
import { getSettings, workshopDb } from './db.js';
import { queueAppointmentAlert, queueAppointmentMail } from './mail.js';
import { localDay } from './report.js';
import { checkSlot, scheduleCfg } from './schedule.js';
import { createVisit, visitById } from './visits.js';
import { cleanText, isEmail, maskEmail, normEmail, parseQuery } from '../shared/rules.js';

const iso = (ms) => new Date(ms).toISOString();
const fail = (error, status = 400, extra = {}) => ({ error, status, ...extra });
const DAY = 86_400_000;
export const MIN_FILL_MS = 1500; // un formulario relleno en menos de esto lo ha hecho un programa

// Reserva de una demo comercial (la web de Tridom usa este mismo sistema de huecos): sin matrícula, con taller y móvil obligatorio.
function validateDemo(input) {
  const errors = {};
  const name = cleanText(input.name, 80);
  if (name.length < 2) errors.name = 'required';
  const shop = cleanText(input.shop, 80);
  if (shop.length < 2) errors.shop = 'required';
  const email = cleanText(input.email, 254) ? normEmail(input.email) : ''; // el correo es opcional: sirve para la confirmación
  if (email && !isEmail(email)) errors.email = 'email_format';
  const phone = cleanText(input.phone, 24);
  if (!/^[+\d\s().-]{6,24}$/.test(phone)) errors.phone = 'phone_format';
  const cars = cleanText(input.cars, 40);
  const note = cleanText(input.problem, 300);
  if (input.consent !== true) errors.consent = 'required';
  if (Object.keys(errors).length) return { errors };
  const problem = `Taller: ${shop}${cars ? ` · ${cars}` : ''}${note ? ` · ${note}` : ''}`;
  return { data: { name, plate: 'DEMO', email, phone, problem, demo: true, shop } };
}

export function validateBooking(input) {
  if (input.mode === 'demo') return validateDemo(input);
  const errors = {};
  const name = cleanText(input.name, 80);
  if (name.length < 2) errors.name = 'required';
  const q = parseQuery(input.plate);
  if (q.kind !== 'plate') errors.plate = 'plate_format';
  const email = normEmail(input.email);
  if (!isEmail(email)) errors.email = 'email_format';
  const phone = cleanText(input.phone, 24);
  if (phone && !/^[+\d\s().-]{6,24}$/.test(phone)) errors.phone = 'phone_format';
  const problem = cleanText(input.problem, 600);
  if (problem.length < 5) errors.problem = 'problem_short';
  if (input.consent !== true) errors.consent = 'required';
  if (Object.keys(errors).length) return { errors };
  return { data: { name, plate: q.plate, email, phone, problem } };
}

// Entrada pública. Responde igual aunque descarte el envío de un programa, para no dar pistas.
export function submitBooking(wid, input, now = Date.now()) {
  if ((typeof input.website === 'string' && input.website.trim()) || !(Number(input.elapsed) >= MIN_FILL_MS)) return { ok: true, ignored: true };
  const v = validateBooking(input);
  const db = workshopDb(wid);
  const cfg = scheduleCfg(getSettings(db));
  const errors = { ...(v.errors || {}) };
  if (cfg.slotsOn && !input.slot) errors.slot = 'required';
  if (Object.keys(errors).length) return fail('validation', 422, { errors });
  const { name, plate, email, phone, problem, demo, shop } = v.data;
  const since = iso(now - DAY);
  // Una misma persona se reconoce por su correo (o por su móvil en las demos, donde el correo es opcional).
  const who = demo ? ['phone', phone] : ['email', email];
  if (db.prepare(`SELECT COUNT(*) AS c FROM appointments WHERE ${who[0]} = ? AND created_at > ?`).get(who[1], since).c >= 3) return fail('too_many', 429);
  if (db.prepare('SELECT COUNT(*) AS c FROM appointments WHERE created_at > ?').get(since).c >= 100) return fail('busy', 429);
  const same = db.prepare(`SELECT id FROM appointments WHERE status = 'requested' AND plate = ? AND ${who[0]} = ?`).get(plate, who[1]);
  let slot = null;
  if (cfg.slotsOn) {
    const c = checkSlot(wid, input.slot, now, same?.id);
    if (c.error) return fail(c.error, c.error === 'slot_taken' ? 409 : 422, c.error === 'slot_invalid' ? { errors: { slot: 'slot_invalid' } } : {});
    slot = { day: input.slot.date, time: input.slot.time };
  }
  const at = iso(now);
  if (same) { // la misma persona corrige su solicitud: se actualiza, no se duplica ni se vuelve a escribir
    db.prepare('UPDATE appointments SET name = ?, phone = ?, problem = ?, slot_day = ?, slot_time = ?, updated_at = ? WHERE id = ?').run(name, phone || null, problem, slot?.day || null, slot?.time || null, at, same.id);
    return { ok: true, duplicate: true };
  }
  const id = randomUUID();
  db.prepare('INSERT INTO appointments (id, name, plate, email, phone, problem, status, slot_day, slot_time, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
    .run(id, name, plate, email, phone || null, problem, 'requested', slot?.day || null, slot?.time || null, at, at);
  const info = { id, name, plate, email, phone, problem, demo, shop, slotDay: slot?.day, slotTime: slot?.time };
  if (email) queueAppointmentMail(wid, info, now); // confirmación al cliente
  queueAppointmentAlert(wid, info, now); // y aviso al dueño del taller
  return { ok: true };
}

// Agenda: primero las que tienen hora (por día y hora) y luego las que no.
export function listAppointments(wid, now = Date.now()) {
  const rows = workshopDb(wid).prepare("SELECT * FROM appointments WHERE status = 'requested' ORDER BY COALESCE(slot_day, '9999-12-31'), COALESCE(slot_time, '99:99'), created_at").all();
  return {
    today: localDay(new Date(now).toISOString()),
    appointments: rows.map((a) => ({ id: a.id, name: a.name, plate: a.plate, email: maskEmail(a.email), phone: a.phone || '', problem: a.problem, slotDay: a.slot_day || null, slotTime: a.slot_time || null, createdAt: a.created_at })),
  };
}

// «Ha llegado»: la cita pasa a ser un coche en el taller (con su aviso de entrada) y el motivo viaja con él.
export function arriveAppointment(wid, session, id, now = Date.now()) {
  const db = workshopDb(wid);
  const a = db.prepare("SELECT * FROM appointments WHERE id = ? AND status = 'requested'").get(id);
  if (!a) return fail('not_found', 404);
  const r = createVisit(wid, session, { plate: a.plate, email: a.email }, now);
  if (r.error) return r;
  db.prepare('UPDATE visits SET problem = ?, customer_name = ?, phone = ? WHERE id = ?').run(a.problem, a.name, a.phone, r.visit.id);
  db.prepare("UPDATE appointments SET status = 'arrived', visit_id = ?, updated_at = ? WHERE id = ?").run(r.visit.id, iso(now), id);
  return { visit: visitById(wid, r.visit.id), eventId: r.eventId, appointmentId: id };
}

export function dismissAppointment(wid, id, now = Date.now()) {
  const done = workshopDb(wid).prepare("UPDATE appointments SET status = 'dismissed', updated_at = ? WHERE id = ? AND status = 'requested'").run(iso(now), id).changes;
  return done ? { dismissed: true } : fail('not_found', 404);
}
