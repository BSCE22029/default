(function (root) {
  var TRACKING = /^(utm_|fbclid$|gclid$|mc_eid$|igshid$|ref$)/i;
  function canon(url) {
    try {
      var u = new URL(url);
      u.hash = '';
      var keep = [];
      u.searchParams.forEach(function (v, k) { if (!TRACKING.test(k)) keep.push([k, v]); });
      u.search = '';
      keep.forEach(function (p) { u.searchParams.append(p[0], p[1]); });
      var path = u.pathname.replace(/\/+$/, '') || '/';
      return u.protocol + '//' + u.host.toLowerCase() + path + u.search;
    } catch (e) { return url; }
  }
  function stashable(url) { return /^https?:\/\//i.test(url || ''); }
  // tabs: [{id,url,title,active,pinned}]. Returns ids of tabs that duplicate an earlier (or the active) one.
  function findDuplicates(tabs) {
    var seen = {}, dups = [];
    var ordered = tabs.slice().sort(function (a, b) { return (b.active ? 1 : 0) - (a.active ? 1 : 0); });
    ordered.forEach(function (t) {
      if (!stashable(t.url)) return;
      var k = canon(t.url);
      if (seen[k]) { if (!t.pinned) dups.push(t.id); else seen[k] = true; } else seen[k] = true;
    });
    return dups;
  }
  function makeStash(tabs, now) {
    var items = tabs.filter(function (t) { return stashable(t.url); }).map(function (t) { return { url: t.url, title: (t.title || t.url).slice(0, 200) }; });
    var seen = {};
    items = items.filter(function (i) { var k = canon(i.url); if (seen[k]) return false; seen[k] = 1; return true; });
    return { id: 's' + now.toString(36) + Math.random().toString(36).slice(2, 6), at: now, items: items };
  }
  function search(stashes, q) {
    q = (q || '').trim().toLowerCase();
    if (!q) return stashes;
    return stashes.map(function (s) {
      var items = s.items.filter(function (i) { return (i.title + ' ' + i.url).toLowerCase().indexOf(q) !== -1; });
      return items.length ? { id: s.id, at: s.at, items: items, filtered: true } : null;
    }).filter(Boolean);
  }
  function toMarkdown(stashes) {
    return stashes.map(function (s) {
      return '## ' + new Date(s.at).toLocaleString() + ' (' + s.items.length + (s.items.length === 1 ? ' tab)' : ' tabs)') + '\n\n' +
        s.items.map(function (i) { return '- [' + i.title.replace(/[\[\]]/g, '') + '](' + i.url + ')'; }).join('\n');
    }).join('\n\n');
  }
  function host(url) { try { return new URL(url).hostname.replace(/^www\./, ''); } catch (e) { return ''; } }
  var api = { canon: canon, stashable: stashable, findDuplicates: findDuplicates, makeStash: makeStash, search: search, toMarkdown: toMarkdown, host: host };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.TSH = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
