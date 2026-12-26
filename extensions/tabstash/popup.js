(function () {
  var $ = function (id) { return document.getElementById(id); };
  var st = { stashes: [], closeAfter: true };
  var ownPrefix = chrome.runtime.getURL('');

  function save() { chrome.storage.local.set({ tsh: st }); }
  function say(t, bad) { var m = $('msg'); m.textContent = t; m.className = 'msg' + (bad ? ' bad' : ''); }
  function when(ts) { return new Date(ts).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }); }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }

  function render() {
    var total = st.stashes.reduce(function (n, s) { return n + s.items.length; }, 0);
    $('count').textContent = total ? total + ' saved tabs' : '';
    var list = $('list'); list.innerHTML = '';
    var shown = TSH.search(st.stashes, $('q').value);
    if (!shown.length) { list.appendChild(el('div', 'empty', st.stashes.length ? 'No saved tabs match.' : 'Nothing stashed yet. Click "Stash this window" to save your open tabs.')); return; }
    shown.forEach(function (s) {
      var box = el('div', 'st'), head = el('div', 'sh');
      head.appendChild(el('b', '', when(s.at) + '  -  ' + s.items.length + ' tab' + (s.items.length === 1 ? '' : 's')));
      var r = el('button', '', 'Restore all'); r.dataset.act = 'restore'; r.dataset.id = s.id;
      var d = el('button', 'del', 'Delete'); d.dataset.act = 'delete'; d.dataset.id = s.id;
      head.appendChild(r); head.appendChild(d); box.appendChild(head);
      s.items.forEach(function (i) {
        var row = el('div', 'it'), a = el('a', '', i.title); a.href = i.url; a.title = i.url; a.dataset.id = s.id; a.dataset.url = i.url;
        row.appendChild(a); row.appendChild(el('small', '', TSH.host(i.url))); box.appendChild(row);
      });
      list.appendChild(box);
    });
  }

  function winTabs() {
    return chrome.tabs.query({ currentWindow: true }).then(function (tabs) {
      return tabs.filter(function (t) { return !(t.url || '').startsWith(ownPrefix); });
    });
  }

  $('stash').onclick = function () {
    winTabs().then(function (tabs) {
      var cand = tabs.filter(function (t) { return !t.pinned; });
      var s = TSH.makeStash(cand, Date.now());
      if (!s.items.length) { say('No regular web pages to stash in this window.', true); return; }
      st.stashes.unshift(s); save();
      var ids = cand.filter(function (t) { return TSH.stashable(t.url); }).map(function (t) { return t.id; });
      var p = $('closeAfter').checked && ids.length ? chrome.tabs.remove(ids) : Promise.resolve();
      return p.then(function () { say('Stashed ' + s.items.length + ' tab' + (s.items.length === 1 ? '' : 's') + '.'); render(); });
    });
  };
  $('dups').onclick = function () {
    winTabs().then(function (tabs) {
      var ids = TSH.findDuplicates(tabs);
      if (!ids.length) { say('No duplicate tabs found.'); return; }
      return chrome.tabs.remove(ids).then(function () { say('Closed ' + ids.length + ' duplicate tab' + (ids.length === 1 ? '' : 's') + '.'); });
    });
  };
  $('closeAfter').onchange = function () { st.closeAfter = this.checked; save(); };
  $('q').oninput = render;
  $('md').onclick = function () {
    if (!st.stashes.length) { say('Nothing to copy yet.', true); return; }
    navigator.clipboard.writeText(TSH.toMarkdown(st.stashes)).then(function () { say('Copied as Markdown.'); }, function () { say('Copy blocked by the browser.', true); });
  };
  $('clear').onclick = function () {
    if (!st.stashes.length) return;
    if (!confirm('Delete all saved tabs? This cannot be undone.')) return;
    st.stashes = []; save(); render(); say('All stashes deleted.');
  };
  $('list').addEventListener('click', function (e) {
    var a = e.target.closest('a');
    if (a) { e.preventDefault(); chrome.tabs.create({ url: a.dataset.url, active: false }); return; }
    var b = e.target.closest('button'); if (!b) return;
    var idx = st.stashes.findIndex(function (s) { return s.id === b.dataset.id; }); if (idx < 0) return;
    if (b.dataset.act === 'delete') { st.stashes.splice(idx, 1); save(); render(); }
    else if (b.dataset.act === 'restore') {
      var urls = st.stashes[idx].items.map(function (i) { return i.url; });
      st.stashes.splice(idx, 1); save();
      chrome.windows.create({ url: urls }).then(function () { render(); });
    }
  });

  chrome.storage.local.get('tsh', function (r) {
    var s = r && r.tsh;
    if (s && Array.isArray(s.stashes)) st = { stashes: s.stashes, closeAfter: s.closeAfter !== false };
    $('closeAfter').checked = st.closeAfter;
    render();
  });
})();
