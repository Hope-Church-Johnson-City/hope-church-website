// The church's forms, by the key the CMS keeps each one under
// (dashboard.hopejc.org/forms, GET /api/public/forms). The apps read the same
// list, so a form moving or going public in Shepherd needs no deploy here.
//
// The list is baked in at build (scripts/gen-forms.mjs) and fetched again on
// load. BUILT_IN covers a key the CMS does not list; a key with neither
// renders nothing.
import { useEffect, useState } from 'react';
import FORMS_BUILT from './generated/forms.json';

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

/** Church Center forms can be shown inside the page; Shepherd's cannot
    (it refuses to be framed), so those open as a link. */
export function isChurchCenter(url) {
  try {
    const h = new URL(url).hostname.toLowerCase().replace(/\.$/, '');
    return h === 'churchcenter.com' || h.endsWith('.churchcenter.com');
  } catch { return false; }
}

/** A form in the page: Church Center's in a frame, anything else as a card
    with a button that opens it. */
export function FormEmbed({ formKey, title, blurb, cta }) {
  const url = useFormUrl(formKey);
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
  return (
    <div className="form-link-card">
      <h3>{title}</h3>
      {blurb && <p>{blurb}</p>}
      <a className="btn btn-primary btn-lg" href={url} target="_blank" rel="noopener noreferrer">{cta}</a>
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
