// The church's forms, by the key the CMS keeps each one under
// (dashboard.hopejc.org/forms, GET /api/public/forms). The apps read the same
// list, so a form moving or going public in Shepherd needs no deploy here.
//
// The list is baked in at build (scripts/gen-forms.mjs) and fetched again on
// load. BUILT_IN covers a key the CMS does not list; a key with neither
// renders nothing.
import { useEffect, useRef, useState } from 'react';
import FORMS_BUILT from './generated/forms.json';
import { EMBED_SILENT_MS, EMBED_START, canFrameHere, readEmbedMessage, shepherdEmbedUrl } from './form-embed.js';

const CMS_ORIGIN = (import.meta.env && import.meta.env.VITE_CMS_ORIGIN) || 'https://media.hopejc.org';

const sh = (slug) => `https://shepherd.hopejc.org/forms/${slug}`;
const BUILT_IN = {
  'connect-card': sh('connect-card'),
  contact: sh('contact'),
  prayer: sh('prayer-request'),
  benevolence: sh('benevolence-request-form-2'),
  'event-request': sh('building-request'),
  'worship-tech': sh('worship-tech-team'),
  linked56: sh('linked-56'),
  students: sh('students'),
  kids: sh('hope-kids'),
  'first-impressions': sh('first-impressions'),
  fellowship: sh('fellowship'),
  'discover-hope': sh('discover-hope-participation-form'),
};

const toMap = (doc) => {
  const m = {};
  for (const f of (doc && Array.isArray(doc.forms) ? doc.forms : [])) if (f && f.key && f.url) m[f.key] = f.url;
  return m;
};

const BUILT = toMap(FORMS_BUILT);
// One fetch per page load, shared by every form on the page.
let livePromise = null;
function loadLive() {
  if (!livePromise) {
    livePromise = fetch(`${CMS_ORIGIN}/api/public/forms`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => (d && Array.isArray(d.forms) ? toMap(d) : null))
      .catch(() => null);
  }
  return livePromise;
}

/** The address to open for a form now, or null when it has none. */
export function useFormUrl(key) {
  const [map, setMap] = useState(BUILT);
  useEffect(() => {
    let cancelled = false;
    loadLive().then((m) => { if (!cancelled && m) setMap(m); });
    return () => { cancelled = true; };
  }, []);
  // A list fetched from the CMS is the whole truth: a key it leaves out is a
  // form with no address yet. Only before any list arrives does BUILT_IN fill in.
  const fromCms = Object.keys(map).length > 0;
  return map[key] || (fromCms ? null : BUILT_IN[key]) || null;
}

/** Church Center forms are framed as they are; a Shepherd form is framed
    through its /embed page (form-embed.js). */
export function isChurchCenter(url) {
  try {
    const h = new URL(url).hostname.toLowerCase().replace(/\.$/, '');
    return h === 'churchcenter.com' || h.endsWith('.churchcenter.com');
  } catch { return false; }
}

/** A form in the page: Church Center's in a frame; a Shepherd form in a frame
    on hopejc.org (the only site Shepherd lets frame it), else, and before the
    page's script runs, as a card with a button that opens it. */
export function FormEmbed({ formKey, title, blurb, cta }) {
  const url = useFormUrl(formKey);
  const embedUrl = url ? shepherdEmbedUrl(url) : null;
  // Decided after load, so the built page (and a browser without scripts)
  // keeps the card, and localhost and previews never show a refused frame.
  const [framed, setFramed] = useState(false);
  useEffect(() => {
    setFramed(!!embedUrl && canFrameHere(window.location.hostname));
  }, [embedUrl]);
  if (!url) return null;
  if (isChurchCenter(url)) {
    return (
      <div className="connect-embed-wrap">
        <iframe
          src={`${url}?open_in_church_center_modal=false`}
          title={title}
          className="connect-embed"
          loading="lazy"
          allow="clipboard-write"
        />
      </div>
    );
  }
  const card = (
    <div className="form-link-card">
      <h3>{title}</h3>
      {blurb && <p>{blurb}</p>}
      <a className="btn btn-primary btn-lg" href={url} target="_blank" rel="noopener noreferrer">{cta}</a>
    </div>
  );
  if (framed) return <ShepherdFrame src={embedUrl} url={url} title={title} fallback={card} />;
  return card;
}

/** A Shepherd form's embed page, sized by the height it reports. On "sent" it
    says thanks above the form's own thank-you and scrolls that into view.
    With no height in EMBED_SILENT_MS, and nobody typing in it, it gives way to
    the card (`fallback`), so a refused or blank frame is never an empty box.
    Reads nothing else from the frame. */
function ShepherdFrame({ src, url, title, fallback }) {
  const frameRef = useRef(null);
  const wrapRef = useRef(null);
  const [height, setHeight] = useState(EMBED_START);
  const [sent, setSent] = useState(false);
  const [silent, setSilent] = useState(false);
  useEffect(() => {
    let timer = setTimeout(() => {
      timer = null;
      if (document.activeElement !== frameRef.current) setSilent(true);
    }, EMBED_SILENT_MS);
    const onMessage = (event) => {
      const m = readEmbedMessage(event, frameRef.current && frameRef.current.contentWindow);
      if (!m) return;
      if (timer) { clearTimeout(timer); timer = null; }
      if (m.type === 'height') setHeight(m.height);
      else setSent(true);
    };
    window.addEventListener('message', onMessage);
    return () => {
      window.removeEventListener('message', onMessage);
      if (timer) clearTimeout(timer);
    };
  }, []);
  // Like Shepherd's own snippet: after a long form the thank-you is at the top.
  useEffect(() => {
    if (!sent || !wrapRef.current) return;
    const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    wrapRef.current.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
  }, [sent]);
  if (silent) return fallback;
  return (
    <div className="connect-embed-wrap form-embed-wrap" ref={wrapRef}>
      {sent && <p className="form-embed-thanks" role="status">Thank you. Your form was sent.</p>}
      {/* No sandbox, like Shepherd's own snippet: one would silently break a new tab, confirm box, redirect or payment, and would not guard what people type. */}
      <iframe
        ref={frameRef}
        src={src}
        title={title}
        className="form-embed-frame"
        style={{ height: `${height}px` }}
      />
      <p className="connect-embed-fallback">
        Trouble with the form? <a href={url} target="_blank" rel="noopener noreferrer">Open it in a new tab</a>.
      </p>
    </div>
  );
}

/** A link to a form, in a new tab, or nothing when the form has no address. */
export function FormLink({ formKey, children, ...rest }) {
  const url = useFormUrl(formKey);
  if (!url) return null;
  return <a href={url} target="_blank" rel="noopener noreferrer" {...rest}>{children}</a>;
}

/** Opens a form in a new tab, for buttons that are not links. */
export function openForm(url) {
  if (url) window.open(url, '_blank', 'noopener');
}
