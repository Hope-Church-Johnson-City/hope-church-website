// Framing a Shepherd form in the page (Shepherd 0.381's /forms/{slug}/embed).
// Plain functions, so they can be tested without React (FormEmbed in
// src/forms.jsx uses them).
//
// Shepherd lets only https://hopejc.org and https://www.hopejc.org frame that
// page, and sends the frame's height and, once, that the form was sent, as
// { type: 'shepherd-form-height', height } and { type: 'shepherd-form-submitted' }.
// A message counts only when it comes from Shepherd's origin AND from our own
// frame's window. Nothing else in it is read: no form answers ever reach us.

export const SHEPHERD_ORIGIN = 'https://shepherd.hopejc.org';
export const EMBED_HOSTS = ['hopejc.org', 'www.hopejc.org'];
/// Shepherd's own snippet starts its frame at 900px.
export const EMBED_START = 900;
export const EMBED_MIN = 200;
export const EMBED_MAX = 6000;
/// A frame that sends no height in this long (refused, broken or blank) and is
/// not being typed in gives way to the card with the button.
export const EMBED_SILENT_MS = 12000;

/** The embed address for a Shepherd form page, or null for any other address.
    Shepherd frames only lowercase slugs of letters, numbers and dashes, 1-60. */
export function shepherdEmbedUrl(url) {
  let u = null;
  try { u = new URL(String(url || '')); } catch { return null; }
  if (u.protocol !== 'https:' || u.port || u.username || u.password) return null;
  if (u.hostname.toLowerCase().replace(/\.$/, '') !== 'shepherd.hopejc.org') return null;
  const m = u.pathname.match(/^\/forms\/([a-z0-9-]{1,60})\/?$/);
  return m ? `${SHEPHERD_ORIGIN}/forms/${m[1]}/embed` : null;
}

/** Shepherd refuses the frame anywhere else (localhost, Vercel previews). */
export function canFrameHere(hostname) {
  return EMBED_HOSTS.includes(String(hostname || '').toLowerCase().replace(/\.$/, ''));
}

/** A reported height kept within sane bounds, or null when it is not a size. */
export function clampHeight(h) {
  if (typeof h !== 'number' || !Number.isFinite(h) || h <= 0) return null;
  return Math.min(EMBED_MAX, Math.max(EMBED_MIN, Math.ceil(h)));
}

/** What a message from the frame says ({ type: 'height', height } or
    { type: 'submitted' }), or null when it is not one to trust. */
export function readEmbedMessage(event, frameWindow) {
  if (!event || event.origin !== SHEPHERD_ORIGIN) return null;
  if (!frameWindow || event.source !== frameWindow) return null;
  const d = event.data;
  if (!d || typeof d !== 'object') return null;
  if (d.type === 'shepherd-form-height') {
    const height = clampHeight(d.height);
    return height ? { type: 'height', height } : null;
  }
  if (d.type === 'shepherd-form-submitted') return { type: 'submitted' };
  return null;
}
