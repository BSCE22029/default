(function () {
  var $ = function (id) { return document.getElementById(id); };
  var st = FG.withDefaults(null);
  function save() { return chrome.storage.local.set({ fg: st }); }
  function say(t) { $('msg').textContent = t; }

  function render() {
    var now = Date.now();
    if (st.session && st.session.endsAt <= now) { st = FG.advance(st, now).st; }
    var s = st.session;
    $('clock').textContent = FG.fmt(s ? s.endsAt - now : st.focusMin * 60000);
    $('phase').textContent = s ? (s.phase === 'focus' ? 'Focus - stay on task' : 'Break - step away') : 'Ready';
    $('go').textContent = s ? 'Stop session' : 'Start focus session';
    $('go').className = s ? 'on' : '';
    var box = $('sites'); box.innerHTML = '';
    st.sites.forEach(function (x) {
      var c = document.createElement('span'); c.className = 'chip'; c.appendChild(document.createTextNode(x));
      var b = document.createElement('button'); b.textContent = '\u00d7'; b.dataset.site = x; b.setAttribute('aria-label', 'Remove ' + x); c.appendChild(b); box.appendChild(c);
    });
    if (!st.sites.length) { var e = document.createElement('span'); e.style.color = '#889'; e.textContent = 'No sites yet.'; box.appendChild(e); }
    var d = st.stats[FG.dayKey(now)] || { sessions: 0, focusMin: 0, blocked: 0 };
    $('s1').textContent = d.sessions; $('s2').textContent = d.focusMin; $('s3').textContent = d.blocked;
  }
  function field() { // do not clobber a field the user is typing in
    if (document.activeElement !== $('fm')) $('fm').value = st.focusMin;
    if (document.activeElement !== $('bm')) $('bm').value = st.breakMin;
    $('mode').value = st.mode;
  }

  $('go').onclick = function () {
    if (st.session) st.session = null; else FG.startSession(st, Date.now());
    save().then(function () { render(); });
  };
  $('mode').onchange = function () { st.mode = this.value; save(); };
  $('fm').onchange = function () { st.focusMin = FG.withDefaults({ focusMin: this.value }).focusMin; this.value = st.focusMin; save(); render(); };
  $('bm').onchange = function () { st.breakMin = FG.withDefaults({ breakMin: this.value }).breakMin; this.value = st.breakMin; save(); };
  function addSite() {
    var n = FG.normalizeSite($('site').value);
    if (!n) { say('Enter a site like example.com'); return; }
    if (st.sites.indexOf(n) >= 0) { say(n + ' is already on the list.'); return; }
    st.sites.push(n); $('site').value = ''; say(''); save().then(render);
  }
  $('add').onclick = addSite;
  $('site').onkeydown = function (e) { if (e.key === 'Enter') addSite(); };
  $('pop').onclick = function () {
    FG.POPULAR.forEach(function (x) { if (st.sites.indexOf(x) < 0) st.sites.push(x); });
    save().then(render);
  };
  $('sites').onclick = function (e) {
    var b = e.target.closest('button'); if (!b) return;
    st.sites = st.sites.filter(function (x) { return x !== b.dataset.site; }); save().then(render);
  };

  chrome.storage.local.get('fg', function (r) { st = FG.withDefaults(r.fg); field(); render(); });
  chrome.storage.onChanged.addListener(function (ch) { if (ch.fg) { st = FG.withDefaults(ch.fg.newValue); field(); render(); } });
  setInterval(render, 1000);
})();
