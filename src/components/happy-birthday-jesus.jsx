/* /happybirthdayjesus — Hope Kids' "Happy Birthday, Jesus!" cake contest
   (December 2026).

   The intro is pre-rendered; everything that changes (the phase, the cakes)
   is read in the browser from the CMS, media.hopejc.org/api/public/cake-contest,
   which also takes the entries and the votes (hope-church-automation
   docs/cms/CAKE-CONTEST.md). Families and kids' names come from the public, so
   they are only ever rendered as React text, never as HTML. */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { PageHeader } from './shared.jsx';

const CMS_ORIGIN = (import.meta.env && import.meta.env.VITE_CMS_ORIGIN) || 'https://media.hopejc.org';
const API = `${CMS_ORIGIN}/api/public/cake-contest`;
const EVENT_PATH = '/events/happy-birthday-jesus-2026-11-29';
const MAX_SIDE = 1600;
const VOTED_KEY = 'hbj-voted-2026';

/* ---------- helpers ---------- */

// The same rule as the CMS: an email, or a 10-digit US phone (a leading 1 is fine).
function contactOk(raw) {
  const s = String(raw || '').trim();
  if (!s) return false;
  if (s.includes('@')) return /^[^\s@<>"',;]+@[^\s@<>"',;]+\.[a-z]{2,}$/i.test(s);
  if (!/^[\d\s().+\-]+$/.test(s)) return false;
  let d = s.replace(/\D/g, '');
  if (d.length === 11 && d[0] === '1') d = d.slice(1);
  return d.length === 10;
}

function shuffle(list) {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

async function readJson(res) {
  try { return await res.json(); } catch { return {}; }
}

// Decode the chosen photo and redraw it at most 1600px on its long side as a
// JPEG. A phone photo goes from several MB to a few hundred KB, and a HEIC the
// browser cannot read fails here, before anything is sent.
async function shrinkPhoto(file) {
  let source = null;
  let w = 0;
  let h = 0;
  let cleanup = () => {};
  if (typeof createImageBitmap === 'function') {
    try {
      source = await createImageBitmap(file, { imageOrientation: 'from-image' });
      w = source.width; h = source.height;
      cleanup = () => source.close && source.close();
    } catch { source = null; }
  }
  if (!source) {
    const url = URL.createObjectURL(file);
    try {
      source = await new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = () => reject(new Error('decode'));
        img.src = url;
      });
      w = source.naturalWidth; h = source.naturalHeight;
    } catch {
      URL.revokeObjectURL(url);
      throw new Error('unreadable');
    }
    cleanup = () => URL.revokeObjectURL(url);
  }
  if (!w || !h) { cleanup(); throw new Error('unreadable'); }
  const scale = Math.min(1, MAX_SIDE / Math.max(w, h));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(w * scale);
  canvas.height = Math.round(h * scale);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff'; // a transparent PNG gets white, not black
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
  cleanup();
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.85));
  if (!blob) throw new Error('unreadable');
  return blob;
}

/* ---------- submit ---------- */

function EntryForm() {
  const [fields, setFields] = useState({ family: '', kids: '', cake: '', contact: '', website: '' });
  const [photo, setPhoto] = useState(null); // { blob, url }
  const [photoError, setPhotoError] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const fileRef = useRef(null);

  useEffect(() => () => { if (photo) URL.revokeObjectURL(photo.url); }, [photo]);

  const set = (k) => (e) => setFields((f) => ({ ...f, [k]: e.target.value }));

  const onPhoto = async (e) => {
    const file = e.target.files && e.target.files[0];
    setPhotoError('');
    setPhoto(null);
    if (!file) return;
    try {
      const blob = await shrinkPhoto(file);
      setPhoto({ blob, url: URL.createObjectURL(blob) });
    } catch {
      setPhotoError('We couldn’t open that photo. Please choose a JPG, or take a screenshot of the photo and choose that.');
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!fields.family.trim() || !fields.kids.trim()) { setError('Please add your family name and your kid’s name.'); return; }
    if (!contactOk(fields.contact)) { setError('Please enter a 10-digit phone number or an email address.'); return; }
    if (!photo) { setError('Please add a photo of your cake.'); return; }
    const fd = new FormData();
    fd.append('family', fields.family.trim());
    fd.append('kids', fields.kids.trim());
    fd.append('cake', fields.cake.trim());
    fd.append('contact', fields.contact.trim());
    fd.append('website', fields.website);
    fd.append('photo', photo.blob, 'cake.jpg');
    setBusy(true);
    try {
      const res = await fetch(`${API}/entries`, { method: 'POST', body: fd });
      const body = await readJson(res);
      if (!res.ok || !body.ok) throw new Error(body.error || 'Something went wrong. Please try again.');
      setDone(true);
    } catch (err) {
      setError(err.message === 'Failed to fetch' ? 'We couldn’t reach the server. Please check your connection and try again.' : err.message);
    } finally {
      setBusy(false);
    }
  };

  const again = () => {
    setFields((f) => ({ family: f.family, kids: '', cake: '', contact: f.contact, website: '' }));
    setPhoto(null);
    setDone(false);
    if (fileRef.current) fileRef.current.value = '';
  };

  if (done) {
    return (
      <div className="hbj-card hbj-status" role="status">
        <h2>Thank you!</h2>
        <p>Your cake is in. Voting opens Sunday, Dec 13, right here on this page.</p>
        <button type="button" className="btn btn-secondary btn-md" onClick={again}>Send another cake</button>
      </div>
    );
  }

  return (
    <form className="hbj-card hbj-form" onSubmit={onSubmit} noValidate>
      <h2>Send your cake</h2>
      <p className="hbj-deadline">Photos are due by Wednesday, Dec 9, at 11:59pm.</p>

      <label className="hbj-field">
        <span>Family name</span>
        <input type="text" maxLength={80} autoComplete="family-name" value={fields.family} onChange={set('family')} placeholder="The Smith Family" required />
      </label>
      <label className="hbj-field">
        <span>Kid name(s)</span>
        <input type="text" maxLength={120} value={fields.kids} onChange={set('kids')} placeholder="Ava and Leo" required />
      </label>
      <label className="hbj-field">
        <span>Cake name <em>(optional)</em></span>
        <input type="text" maxLength={80} value={fields.cake} onChange={set('cake')} placeholder="Star of Bethlehem" />
      </label>
      <label className="hbj-field">
        <span>Phone or email</span>
        <input type="text" inputMode="email" autoComplete="email" maxLength={254} value={fields.contact} onChange={set('contact')} required />
        <small>Only used to reach you.</small>
      </label>

      <div className="hbj-field">
        <span>Photo of your cake</span>
        <label className="hbj-photo-pick">
          <input ref={fileRef} type="file" accept="image/*" onChange={onPhoto} />
          {photo ? <img src={photo.url} alt="Your cake" /> : <span className="hbj-photo-empty">Choose a photo</span>}
        </label>
        {photo && <small>Tap the photo to choose a different one.</small>}
        {photoError && <p className="hbj-error" role="alert">{photoError}</p>}
      </div>

      {/* Left empty by people; a bot that fills it in is ignored. */}
      <div className="hbj-hp" aria-hidden="true">
        <label>Website<input type="text" tabIndex={-1} autoComplete="off" value={fields.website} onChange={set('website')} /></label>
      </div>

      {error && <p className="hbj-error" role="alert">{error}</p>}
      <button type="submit" className="btn btn-primary btn-lg hbj-submit" disabled={busy}>{busy ? 'Sending…' : 'Send my cake'}</button>
    </form>
  );
}

/* ---------- vote ---------- */

function Lightbox({ entry, selected, onChoose, onClose }) {
  const closeRef = useRef(null);
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    if (closeRef.current) closeRef.current.focus();
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = prev; };
  }, [onClose]);
  return (
    <div className="hbj-lightbox" role="dialog" aria-modal="true" aria-label={entry.family} onClick={onClose}>
      <div className="hbj-lightbox-in" onClick={(e) => e.stopPropagation()}>
        <img src={entry.photo} alt={`Cake by ${entry.family}`} />
        <div className="hbj-lightbox-bar">
          <div>
            <b>{entry.family}</b>
            <span>{entry.kids}</span>
            {entry.cake && <span>“{entry.cake}”</span>}
          </div>
          <div className="hbj-lightbox-acts">
            <button type="button" className="btn btn-primary btn-lg" onClick={() => { onChoose(entry.id); onClose(); }}>
              {selected ? 'Chosen' : 'Choose this cake'}
            </button>
            <button type="button" ref={closeRef} className="btn btn-secondary btn-md" onClick={onClose}>Close</button>
          </div>
        </div>
      </div>
    </div>
  );
}

function VoteBoard({ entries }) {
  const cakes = useMemo(() => shuffle(entries), [entries]);
  const [selected, setSelected] = useState(null);
  const [open, setOpen] = useState(null);
  const [contact, setContact] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null); // 'voted' | 'already'
  const closeLightbox = useCallback(() => setOpen(null), []);
  // The vote card shrinks to a small pill while the cakes are scrolled, so the
  // photos aren't hidden behind it. It is open when one of these holds:
  //   userOpen: on first load, or after the pill is tapped or a cake chosen,
  //             until the page is scrolled down a little;
  //   atEnd:    the space after the last cake is on screen (an observer, so
  //             the browser decides, not a sum with the window's height,
  //             which Safari changes as its toolbar shows and hides);
  //   focused:  the phone or email field has focus (the keyboard scrolls).
  // The card takes no room in the page (CSS), so folding it never moves the
  // page, and nothing it does can feed back into the next scroll.
  const [userOpen, setUserOpen] = useState(true);
  const [atEnd, setAtEnd] = useState(false);
  const [focused, setFocused] = useState(false);
  const compact = !(userOpen || atEnd || focused);
  const userOpenRef = useRef(true);
  const focusedRef = useRef(false);
  const anchorRef = useRef(0);
  const endRef = useRef(null);
  const expand = useCallback(() => {
    anchorRef.current = Math.max(0, window.scrollY);
    userOpenRef.current = true;
    setUserOpen(true);
  }, []);
  const choose = useCallback((id) => {
    setSelected(id);
    if (id) expand();
  }, [expand]);

  useEffect(() => {
    try { if (localStorage.getItem(VOTED_KEY)) setResult('voted'); } catch { /* private mode */ }
  }, []);

  const chosen = cakes.find((c) => c.id === selected) || null;

  // Scrolling down 40px from the highest point since the card was opened folds
  // it. Scrolling up never opens it. The position is clamped to the page, so
  // Safari's bounce past the top or bottom doesn't count as a scroll.
  useEffect(() => {
    let raf = 0;
    anchorRef.current = Math.max(0, window.scrollY);
    const check = () => {
      raf = 0;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const y = Math.min(Math.max(0, window.scrollY), Math.max(0, max));
      if (!userOpenRef.current || focusedRef.current) { anchorRef.current = y; return; }
      if (y < anchorRef.current) anchorRef.current = y;
      else if (y - anchorRef.current > 40) { userOpenRef.current = false; setUserOpen(false); }
    };
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(check); };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => { window.removeEventListener('scroll', onScroll); if (raf) cancelAnimationFrame(raf); };
  }, [cakes.length, result]);

  // The end of the list: the empty space under the last cakes, where the open
  // card sits without covering one. Counted as reached once its top is on
  // screen, and still when it has scrolled up past the top.
  useEffect(() => {
    const el = endRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return undefined;
    const io = new IntersectionObserver(([e]) => {
      setAtEnd(e.isIntersecting || e.boundingClientRect.top < 0);
    }, { rootMargin: '0px 0px -60px 0px' });
    io.observe(el);
    return () => io.disconnect();
  }, [cakes.length, result]);

  const vote = async (e) => {
    e.preventDefault();
    setError('');
    if (!chosen) { setError('Tap a cake to choose it first.'); return; }
    if (!contactOk(contact)) { setError('Please enter a 10-digit phone number or an email address.'); return; }
    setBusy(true);
    try {
      const res = await fetch(`${API}/votes`, {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ entryId: chosen.id, contact: contact.trim() }),
      });
      const body = await readJson(res);
      if (body.already) { setResult('already'); return; }
      if (!res.ok || !body.ok) throw new Error(body.error || 'Something went wrong. Please try again.');
      try { localStorage.setItem(VOTED_KEY, '1'); } catch { /* private mode */ }
      setResult('voted');
    } catch (err) {
      setError(err.message === 'Failed to fetch' ? 'We couldn’t reach the server. Please check your connection and try again.' : err.message);
    } finally {
      setBusy(false);
    }
  };

  if (result) {
    return (
      <div className="hbj-card hbj-status" role="status">
        <h2>{result === 'already' ? 'Already voted' : 'Thanks for voting!'}</h2>
        <p>{result === 'already' ? 'Looks like you’ve already voted. Thanks!' : 'Your vote is in.'} The winner will be announced Sunday, Dec 20.</p>
      </div>
    );
  }

  if (!cakes.length) {
    return <div className="hbj-card hbj-status"><p>The cakes will be here soon.</p></div>;
  }

  return (
    <>
      <p className="hbj-howto">Tap a cake to choose it, then vote at the bottom. Tap a photo to see it bigger. One vote per person.</p>
      <ul className="hbj-grid">
        {cakes.map((c) => {
          const isSel = c.id === selected;
          return (
            <li key={c.id} className={`hbj-cake${isSel ? ' is-selected' : ''}`}>
              <button type="button" className="hbj-cake-photo" onClick={() => setOpen(c)} aria-label={`See the cake by ${c.family} bigger`}>
                <img src={c.photo} alt="" loading="lazy" />
              </button>
              <button type="button" className="hbj-cake-pick" aria-pressed={isSel} onClick={() => choose(isSel ? null : c.id)}>
                <b>{c.family}</b>
                <span>{c.kids}</span>
                {c.cake && <span className="hbj-cake-name">“{c.cake}”</span>}
                <span className="hbj-cake-cta">{isSel ? 'Chosen' : 'Choose'}</span>
              </button>
            </li>
          );
        })}
      </ul>
      <div className="hbj-vote-end" ref={endRef} aria-hidden="true" />

      <form className={`hbj-votebar${chosen ? ' is-ready' : ''}${compact ? ' is-compact' : ''}`} onSubmit={vote} noValidate>
        <div className="hbj-votebar-in">
          <div className="hbj-votebar-pill" inert={compact ? undefined : ''}>
            <button type="button" onClick={expand} aria-label={chosen ? `Vote for ${chosen.family}` : 'Open the vote form'}>
              <span>Vote</span>
              {chosen && <b>{chosen.family}</b>}
            </button>
          </div>
          <div className="hbj-votebar-body" inert={compact ? '' : undefined}><div>
          <p className="hbj-votebar-choice">{chosen ? <>Your vote: <b>{chosen.family}</b></> : 'Choose a cake above.'}</p>
          <label className="hbj-field">
            <span>Phone or email</span>
            <input type="text" inputMode="email" autoComplete="email" maxLength={254} value={contact}
              onFocus={() => { focusedRef.current = true; setFocused(true); }}
              onBlur={() => { focusedRef.current = false; setFocused(false); anchorRef.current = Math.max(0, window.scrollY); }} onChange={(e) => setContact(e.target.value)} />
            <small>Used only to keep it to one vote per person.</small>
          </label>
          {error && <p className="hbj-error" role="alert">{error}</p>}
          <button type="submit" className="btn btn-primary btn-lg" disabled={busy}>{busy ? 'Voting…' : 'Vote'}</button>
          </div></div>
        </div>
      </form>

      {open && <Lightbox entry={open} selected={open.id === selected} onChoose={choose} onClose={closeLightbox} />}
    </>
  );
}

/* ---------- page ---------- */

export function HappyBirthdayJesusPage() {
  const [state, setState] = useState(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let live = true;
    fetch(API)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((d) => { if (live) setState(d); })
      .catch(() => { if (live) setFailed(true); });
    return () => { live = false; };
  }, []);

  let body;
  if (failed) {
    // The CMS side may not be deployed yet, or may be briefly down. Until the
    // photo deadline, fall back to the event page's original way to enter.
    body = Date.now() <= Date.parse('2026-12-09T23:59:59-05:00')
      ? (
        <div className="hbj-card hbj-status">
          <h2>Send us your cake</h2>
          <p>
            Email a photo of your cake to <a href="mailto:atipton@hopejc.org">atipton@hopejc.org</a> with
            your family name and your kid’s name by Wednesday, Dec 9.
          </p>
        </div>
      )
      : <div className="hbj-card hbj-status"><p>We couldn’t load the contest just now. Please refresh the page in a minute.</p></div>;
  } else if (!state) {
    body = <div className="hbj-card hbj-status"><p>Loading…</p></div>;
  } else if (state.phase === 'submit') {
    body = <EntryForm />;
  } else if (state.phase === 'between') {
    body = <div className="hbj-card hbj-status"><h2>Thanks for your cakes!</h2><p>Voting opens Sunday, Dec 13.</p></div>;
  } else if (state.phase === 'vote') {
    body = <VoteBoard entries={state.entries || []} />;
  } else {
    body = <div className="hbj-card hbj-status"><p>Voting is closed. The winner will be announced Sunday, Dec 20.</p></div>;
  }

  return (
    <>
      <PageHeader eyebrow="Hope Kids" title="Happy Birthday, Jesus!" lead="A cake decorating contest for Hope Kids families." />
      <section className="hbj-section">
        <div className="container hbj-wrap">
          <div className="hbj-intro">
            <p>
              Families took home a gift bag on November 29. Bake and decorate a birthday cake for Jesus,
              then send us a photo here by Wednesday, Dec 9.
            </p>
            <p>
              The church votes for a favorite from Sunday, Dec 13, and we’ll announce the winner in the
              service on Sunday, Dec 20. <a href={EVENT_PATH}>Event details</a>
            </p>
          </div>
          {body}
        </div>
      </section>
    </>
  );
}

export default HappyBirthdayJesusPage;
