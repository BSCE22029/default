(function (root) {
  var POPULAR = ['facebook.com', 'instagram.com', 'x.com', 'twitter.com', 'tiktok.com', 'reddit.com', 'youtube.com', 'netflix.com', 'twitch.tv', 'linkedin.com'];
  var DEFAULTS = { sites: [], mode: 'focus', focusMin: 25, breakMin: 5, session: null, stats: {} };

  function normalizeSite(input) {
    if (typeof input !== 'string') return null;
    var s = input.trim().toLowerCase();
    if (!s) return null;
    s = s.replace(/^[a-z][a-z0-9+.-]*:\/\//, '').split(/[\/?#]/)[0].replace(/:\d+$/, '').replace(/^www\./, '').replace(/\.$/, '');
    if (!/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(s)) return null;
    if (/(^|\.)-|-(\.|$)/.test(s)) return null;
    return s;
  }
  function clampInt(v, lo, hi, d) { v = parseInt(v, 10); return isNaN(v) ? d : Math.min(hi, Math.max(lo, v)); }
  function withDefaults(s) {
    s = s || {};
    var sites = Array.isArray(s.sites) ? s.sites.map(normalizeSite).filter(Boolean) : [];
    var seen = {}; sites = sites.filter(function (x) { if (seen[x]) return false; seen[x] = 1; return true; });
    return {
      sites: sites,
      mode: ['focus', 'always', 'off'].indexOf(s.mode) >= 0 ? s.mode : DEFAULTS.mode,
      focusMin: clampInt(s.focusMin, 1, 180, 25),
      breakMin: clampInt(s.breakMin, 1, 60, 5),
      session: s.session && (s.session.phase === 'focus' || s.session.phase === 'break') && typeof s.session.endsAt === 'number' ? s.session : null,
      stats: s.stats && typeof s.stats === 'object' ? s.stats : {}
    };
  }
  function isBlocking(st) {
    if (!st.sites.length) return false;
    if (st.mode === 'always') return true;
    if (st.mode === 'off') return false;
    return !!(st.session && st.session.phase === 'focus');
  }
  function dayKey(t) { var d = new Date(t); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function bump(st, now, field, by) {
    var k = dayKey(now), cur = st.stats[k] || { sessions: 0, focusMin: 0, blocked: 0 };
    cur[field] = (cur[field] || 0) + by;
    st.stats[k] = cur;
    // keep 60 days
    var keys = Object.keys(st.stats).sort();
    while (keys.length > 60) delete st.stats[keys.shift()];
    return st;
  }
  // Moves an expired session to its next phase. Returns {st, changed}.
  function advance(st, now) {
    if (!st.session || st.session.endsAt > now) return { st: st, changed: false };
    if (st.session.phase === 'focus') {
      bump(st, now, 'sessions', 1); bump(st, now, 'focusMin', st.focusMin);
      st.session = { phase: 'break', endsAt: now + st.breakMin * 60000 };
    } else {
      st.session = { phase: 'focus', endsAt: now + st.focusMin * 60000 };
    }
    return { st: st, changed: true };
  }
  function startSession(st, now) { st.session = { phase: 'focus', endsAt: now + st.focusMin * 60000 }; return st; }
  function fmt(ms) {
    var s = Math.max(0, Math.ceil(ms / 1000)), m = Math.floor(s / 60);
    return m + ':' + ('0' + (s % 60)).slice(-2);
  }
  function buildRules(sites, blockedUrl) {
    return sites.map(function (site, i) {
      return {
        id: i + 1, priority: 1,
        action: { type: 'redirect', redirect: { url: blockedUrl + '?site=' + encodeURIComponent(site) } },
        condition: { requestDomains: [site], resourceTypes: ['main_frame'] }
      };
    });
  }
  var api = { POPULAR: POPULAR, normalizeSite: normalizeSite, withDefaults: withDefaults, isBlocking: isBlocking, dayKey: dayKey, bump: bump, advance: advance, startSession: startSession, fmt: fmt, buildRules: buildRules };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.FG = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
