// Datos de contacto y de reservas de la web comercial. Todo sale de variables de entorno al compilar (ver README).
const env = import.meta.env;

// Reservas de demo: usan el mismo sistema de citas con huecos que `tridom-taller` ofrece a los talleres.
//   VITE_BOOKING_API = dirección de la API de tridom-taller (https://app.tudominio.es/api)
//   VITE_BOOKING_ID  = identificador del «taller» de Tridom donde se reciben las demos (se crea en la administración)
// En desarrollo, la API es la de tridom-taller en local. Sin estas variables, la web enseña el formulario de contacto de siempre.
export const BOOKING = {
  api: String(env.VITE_BOOKING_API || (env.DEV ? 'http://localhost:5300/api' : '')).replace(/\/$/, ''),
  id: String(env.VITE_BOOKING_ID || ''),
};

// FALTA: número de WhatsApp de Tridom, con prefijo y sin «+» ni espacios (VITE_WHATSAPP=34600000000). Sin él, el botón no aparece.
export const WHATSAPP = String(env.VITE_WHATSAPP || '').replace(/\D/g, '');

// «Hecho en Valencia» lleva a Google Maps, a la zona del Mercado de Colón.
export const MAPS_URL = 'https://www.google.com/maps/search/?api=1&query=Mercado+de+Col%C3%B3n+Valencia';

export const waLink = (text) => `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(text)}`;
