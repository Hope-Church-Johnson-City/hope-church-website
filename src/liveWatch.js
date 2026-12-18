/* Hope Church — counts who is watching the live player on the homepage.

   While the player is playing, this page tells the CMS so every 30 seconds,
   and the booth board shows the number beside YouTube's and Facebook's. Each
   page load makes up a random id: no cookie, nothing kept on the device, and
   the CMS holds the ids in memory only.

   Playing is what counts, read from YouTube's player API: a paused or ended
   player is not a viewer. If that script is blocked, an open, visible page
   counts instead. */

const BEAT_MS = 30e3;
const API_WAIT_MS = 10e3;
// YouTube reports split-second pauses on its own; only a real one counts.
const PAUSE_MS = 3e3;
const API_SRC = 'https://www.youtube.com/iframe_api';

// The player only answers its API when the address asks for it.
export function playerUrl(embedUrl) {
  try {
    const u = new URL(embedUrl);
    u.searchParams.set('enablejsapi', '1');
    u.searchParams.set('origin', window.location.origin);
    return u.toString();
  } catch {
    return embedUrl;
  }
}

function loadPlayerApi() {
  if (window.YT && window.YT.Player) return Promise.resolve(window.YT);
  return new Promise((resolve, reject) => {
    const before = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => { if (before) before(); resolve(window.YT); };
    if (!document.querySelector(`script[src="${API_SRC}"]`)) {
      const s = document.createElement('script');
      s.src = API_SRC;
      s.async = true;
      s.onerror = () => { s.remove(); reject(new Error('blocked')); };
      document.head.appendChild(s);
    }
    setTimeout(() => reject(new Error('timed out')), API_WAIT_MS);
  });
}

function randomId() {
  if (window.crypto && window.crypto.randomUUID) return window.crypto.randomUUID();
  return Array.from({ length: 4 }, () => Math.random().toString(36).slice(2, 10).padEnd(8, '0')).join('');
}

// Starts counting this page's player; returns a function that stops it.
export function countWatching(iframe, url) {
  const id = randomId();
  let on = false;
  let stopped = false;
  let timer = null;
  let pausing = null;
  let byVisibility = false;

  const send = (watching) => {
    // Plain text, so the browser sends it without asking first (no preflight).
    fetch(url, {
      method: 'POST', body: JSON.stringify({ id, on: watching }),
      headers: { 'content-type': 'text/plain' }, credentials: 'omit', keepalive: true,
    }).catch(() => {});
  };
  const set = (next) => {
    if (stopped || next === on) return;
    on = next;
    clearInterval(timer);
    send(on);
    if (on) timer = setInterval(() => send(true), BEAT_MS);
  };

  const onVisibility = () => { if (byVisibility) set(document.visibilityState === 'visible'); };
  // Leaving the page: say so now. Coming back to it (the back button) carries on.
  const onHide = () => { if (on) { clearInterval(timer); send(false); } };
  const onShow = (e) => { if (e.persisted && on) { on = false; set(true); } };
  document.addEventListener('visibilitychange', onVisibility);
  window.addEventListener('pagehide', onHide);
  window.addEventListener('pageshow', onShow);

  loadPlayerApi().then((YT) => {
    if (stopped) return;
    const { PLAYING, BUFFERING } = YT.PlayerState;
    const read = (state) => {
      clearTimeout(pausing);
      if (state === PLAYING) set(true);
      else if (state !== BUFFERING) pausing = setTimeout(() => set(false), PAUSE_MS);
    };
    new YT.Player(iframe, {
      events: {
        // It may have started before this was listening.
        onReady: (e) => read(e.target.getPlayerState()),
        onStateChange: (e) => read(e.data),
      },
    });
  }).catch(() => { byVisibility = true; onVisibility(); });

  return () => {
    clearTimeout(pausing);
    set(false);
    stopped = true;
    document.removeEventListener('visibilitychange', onVisibility);
    window.removeEventListener('pagehide', onHide);
    window.removeEventListener('pageshow', onShow);
  };
}
