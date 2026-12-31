/*
 * Game analytics SDK. Add to each game's HTML:
 *
 *   <script src="https://<your-analytics-worker>/sdk.js" defer></script>
 *   <script>
 *     window.addEventListener('load', function () {
 *       GameAnalytics.init({ gameId: 'steel-onslaught', version: '0.1.0' });
 *     });
 *   </script>
 *
 *   GameAnalytics.track('level_complete', { level_id: 'map_01', score: 1200 });
 *
 * One run or match (duration is measured; leaving early counts as 'quit'):
 *   GameAnalytics.start({ mode: 'bot', map: 'city' });
 *   GameAnalytics.end('win');   // win, lose, draw, finished, quit
 *
 * Collects no personal data. anon_id is a random ID in localStorage; session_id is per tab.
 */
(function () {
  'use strict';

  // data-endpoint is for games that host their own copy of this file (strict script-src).
  var ENDPOINT = (function () {
    var el = document.currentScript;
    if (el && el.dataset.endpoint) return el.dataset.endpoint;
    return el && el.src ? new URL('/collect', el.src).href : '/collect';
  })();

  // Local development and double-clicked files must not count as players.
  var LOCAL = location.protocol !== 'https:' || /^(localhost|127\.|\[::1\])/.test(location.hostname);

  var MAX_BATCH = 20;
  var FLUSH_MS = 5000;
  var queue = [];
  var timer = null;
  var cfg = null;
  var startedAt = Date.now();

  function uuid() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    return 'x' + Date.now().toString(36) + Math.random().toString(36).slice(2, 12);
  }

  function persistentId(name, key) {
    try {
      var storage = window[name]; // can throw when storage is blocked
      var id = storage.getItem(key);
      if (!id) {
        id = uuid();
        storage.setItem(key, id);
      }
      return id;
    } catch (e) {
      return uuid();
    }
  }

  var anonId = persistentId('localStorage', 'ga_anon');
  var sessionId = persistentId('sessionStorage', 'ga_session');

  function send(events, useBeacon) {
    if (!cfg || !events.length) return;
    var body = JSON.stringify({
      game_id: cfg.gameId,
      version: cfg.version,
      anon_id: anonId,
      session_id: sessionId,
      events: events,
    });
    // text/plain keeps the request "simple" (no CORS preflight), which sendBeacon needs.
    if (useBeacon && navigator.sendBeacon) {
      navigator.sendBeacon(ENDPOINT, new Blob([body], { type: 'text/plain' }));
    } else {
      fetch(ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain' },
        body: body,
        keepalive: true,
      }).catch(function () {});
    }
  }

  function flush(useBeacon) {
    if (timer) {
      clearTimeout(timer);
      timer = null;
    }
    var events = queue.splice(0, queue.length);
    while (events.length) send(events.splice(0, MAX_BATCH), useBeacon);
  }

  function track(event, props) {
    if (!cfg) return;
    queue.push({ event: String(event), ts: Date.now(), props: props || {} });
    if (queue.length >= MAX_BATCH) flush(false);
    else if (!timer) timer = setTimeout(function () { flush(false); }, FLUSH_MS);
  }

  var run = null;

  function start(props) {
    end('quit'); // a run that was never finished
    run = { at: Date.now(), props: props || {} };
    track('game_start', run.props);
  }

  // Does nothing when no run is active, so games can call it from every exit.
  function end(result) {
    if (!run) return;
    var props = { result: String(result), duration: Math.round((Date.now() - run.at) / 1000) };
    for (var key in run.props) props[key] = run.props[key];
    run = null;
    track('game_end', props);
  }

  function init(options) {
    if (cfg || LOCAL) return;
    cfg = {
      gameId: options.gameId,
      version: options.version || 'unknown',
      captureErrors: options.captureErrors !== false,
    };

    track('session_start', { path: location.pathname });

    window.addEventListener('pagehide', function () {
      end('quit');
      track('session_end', { duration: Math.round((Date.now() - startedAt) / 1000) });
      flush(true);
    });
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'hidden') flush(true);
    });

    if (cfg.captureErrors) {
      window.addEventListener('error', function (e) {
        track('error', {
          message: String(e.message || 'error').slice(0, 300),
          source: String(e.filename || '').split('/').pop().slice(0, 120),
          line: e.lineno || 0,
        });
      });
      window.addEventListener('unhandledrejection', function (e) {
        var reason = e.reason && (e.reason.message || String(e.reason));
        track('error', { message: String(reason || 'unhandled rejection').slice(0, 300) });
      });
    }
  }

  window.GameAnalytics = { init: init, track: track, start: start, end: end, flush: function () { flush(false); } };

  // Zero-inline-script setup (works under strict CSP):
  //   <script src=".../sdk.js" data-game="steel-onslaught" data-version="0.1.0" defer></script>
  var self = document.currentScript;
  if (self && self.dataset && self.dataset.game) {
    init({ gameId: self.dataset.game, version: self.dataset.version });
  }
})();
