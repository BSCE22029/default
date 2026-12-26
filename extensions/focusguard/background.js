if (typeof importScripts === 'function') importScripts('lib.js');

var queue = Promise.resolve();
function locked(fn) { queue = queue.then(fn, fn); return queue; }

function load() { return chrome.storage.local.get('fg').then(function (r) { return FG.withDefaults(r.fg); }); }
function store(st) { return chrome.storage.local.set({ fg: st }); }

function syncRules(st) {
  return chrome.declarativeNetRequest.getDynamicRules().then(function (old) {
    var add = FG.isBlocking(st) ? FG.buildRules(st.sites, chrome.runtime.getURL('blocked.html')) : [];
    return chrome.declarativeNetRequest.updateDynamicRules({ removeRuleIds: old.map(function (r) { return r.id; }), addRules: add });
  });
}
function syncBadge(st, now) {
  var s = st.session, text = '', color = '#ea580c';
  if (s) {
    text = String(Math.max(1, Math.ceil((s.endsAt - now) / 60000)));
    color = s.phase === 'focus' ? '#ea580c' : '#16a34a';
  } else if (st.mode === 'always' && st.sites.length) { text = 'ON'; }
  return chrome.action.setBadgeText({ text: text }).then(function () { return chrome.action.setBadgeBackgroundColor({ color: color }); });
}
function syncAlarms(st) {
  return chrome.alarms.clearAll().then(function () {
    if (st.session) {
      chrome.alarms.create('fg-end', { when: st.session.endsAt });
      chrome.alarms.create('fg-tick', { periodInMinutes: 1 });
    }
  });
}
function refresh() {
  return locked(function () {
    return load().then(function (st) {
      var now = Date.now(), changed = false;
      var r = FG.advance(st, now); st = r.st; changed = r.changed;
      return (changed ? store(st) : Promise.resolve())
        .then(function () { return syncRules(st); })
        .then(function () { return syncBadge(st, now); })
        .then(function () { return changed ? syncAlarms(st) : null; });
    });
  });
}
// Full resync, used when settings change from the popup.
function resync() {
  return locked(function () {
    return load().then(function (st) {
      var now = Date.now();
      var r = FG.advance(st, now); st = r.st;
      return (r.changed ? store(st) : Promise.resolve()).then(function () { return syncRules(st); }).then(function () { return syncBadge(st, now); }).then(function () { return syncAlarms(st); });
    });
  });
}

chrome.storage.onChanged.addListener(function (ch, area) { if (area === 'local' && ch.fg) resync(); });
chrome.alarms.onAlarm.addListener(function () { refresh(); });
chrome.runtime.onStartup.addListener(function () { resync(); });
chrome.runtime.onInstalled.addListener(function () { resync(); });
chrome.runtime.onMessage.addListener(function (msg) {
  if (msg && msg.t === 'blocked') locked(function () { return load().then(function (st) { FG.bump(st, Date.now(), 'blocked', 1); return store(st); }); });
});
