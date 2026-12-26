(function () {
  var site = new URLSearchParams(location.search).get('site') || 'This site';
  document.getElementById('site').textContent = site;
  document.title = 'Blocked: ' + site;
  chrome.runtime.sendMessage({ t: 'blocked', site: site });
  document.getElementById('back').onclick = function () { if (history.length > 1) history.back(); else window.close(); };
  function tick() {
    chrome.storage.local.get('fg', function (r) {
      var st = FG.withDefaults(r.fg), t = document.getElementById('t'), l = document.getElementById('lbl');
      if (st.session && st.session.phase === 'focus') { t.textContent = FG.fmt(st.session.endsAt - Date.now()); l.textContent = 'left in this focus session'; }
      else if (st.mode === 'always') { t.textContent = ''; l.textContent = 'Blocking is set to always on.'; }
      else { t.textContent = ''; l.textContent = ''; }
    });
  }
  tick(); setInterval(tick, 1000);
})();
