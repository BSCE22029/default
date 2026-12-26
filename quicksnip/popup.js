(function () {
  var $ = function (id) { return document.getElementById(id); };
  var state = { snippets: [], license: null, editing: null };

  var STARTERS = [
    { shortcut: ';hi', text: 'Hi,\n\nThanks for reaching out. I will get back to you shortly.' },
    { shortcut: ';thanks', text: 'Thank you for your time today. Happy to answer any questions.\n\nBest regards' },
    { shortcut: ';followup', text: 'Hi, just following up on my message from {day}. Is this still something you are looking at? Happy to keep it short and work around your schedule.' },
    { shortcut: ';proposal', text: 'Hi,\n\nI read your brief carefully. Here is how I would approach it:\n\n1. \n2. \n3. \n\nI can start {day}. Would you like a short call first?\n\nBest regards' },
    { shortcut: ';sig', text: 'Best regards,\nYour Name\nyourwebsite.com' }
  ];

  function isPro() { return !!(state.license && state.license.valid); }
  function save(cb) { chrome.storage.local.set({ snippets: state.snippets, license: state.license }, cb || function () {}); }
  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
  function say(el, text, ok) { el.textContent = text; el.className = 'msg' + (ok ? ' ok' : ''); }

  function render() {
    var pro = isPro();
    $('plan').textContent = pro ? 'Pro' : 'Free';
    $('plan').className = 'plan' + (pro ? ' pro' : '');
    $('upsell').hidden = pro;
    $('proOn').hidden = !pro;
    $('price').textContent = QS_CONFIG.PRICE_LABEL;
    $('buy').href = QS_CONFIG.BUY_URL;
    $('count').textContent = pro
      ? state.snippets.length + ' snippets'
      : state.snippets.length + ' of ' + QS.FREE_LIMIT + ' free snippets used';
    var ul = $('list');
    ul.innerHTML = '';
    if (!state.snippets.length) {
      var li = document.createElement('li');
      li.className = 'empty';
      li.textContent = 'No snippets yet. Add one above.';
      ul.appendChild(li);
    }
    state.snippets.forEach(function (s, i) {
      var li = document.createElement('li');
      var locked = !pro && i >= QS.FREE_LIMIT;
      if (locked) li.className = 'locked';
      var sc = document.createElement('span'); sc.className = 'sc'; sc.textContent = s.shortcut;
      var tx = document.createElement('span'); tx.className = 'tx'; tx.textContent = s.text;
      tx.title = locked ? 'Locked on the free plan' : 'Click to edit';
      tx.style.cursor = 'pointer';
      tx.onclick = function () { edit(s); };
      var del = document.createElement('button'); del.textContent = 'Delete'; del.onclick = function () { remove(s.id); };
      li.appendChild(sc); li.appendChild(tx); li.appendChild(del);
      ul.appendChild(li);
    });
    $('export').disabled = !pro;
    $('import').disabled = !pro;
  }

  function edit(s) {
    state.editing = s.id;
    $('shortcut').value = s.shortcut;
    $('text').value = s.text;
    $('cancel').hidden = false;
    $('save').textContent = 'Update snippet';
    $('shortcut').focus();
  }
  function resetForm() {
    state.editing = null;
    $('shortcut').value = ''; $('text').value = '';
    $('cancel').hidden = true; $('save').textContent = 'Save snippet';
  }
  function remove(id) {
    state.snippets = state.snippets.filter(function (s) { return s.id !== id; });
    save(render);
  }

  $('save').onclick = function () {
    var sc = $('shortcut').value.trim();
    var tx = $('text').value;
    var msg = $('msg');
    if (!QS.validShortcut(sc)) return say(msg, 'Shortcut: 2-30 characters, no spaces (e.g. ;hello).');
    if (!tx.trim()) return say(msg, 'Add the text to insert.');
    var dup = state.snippets.some(function (s) { return s.shortcut === sc && s.id !== state.editing; });
    if (dup) return say(msg, 'That shortcut already exists.');
    if (state.editing) {
      state.snippets = state.snippets.map(function (s) { return s.id === state.editing ? { id: s.id, shortcut: sc, text: tx } : s; });
    } else {
      if (!isPro() && state.snippets.length >= QS.FREE_LIMIT) return say(msg, 'Free plan allows ' + QS.FREE_LIMIT + ' snippets. Upgrade for unlimited.');
      state.snippets.push({ id: uid(), shortcut: sc, text: tx });
    }
    say(msg, 'Saved.', true);
    resetForm();
    save(render);
  };
  $('cancel').onclick = function () { resetForm(); say($('msg'), ''); };

  $('export').onclick = function () {
    if (!isPro()) return;
    var blob = new Blob([JSON.stringify(state.snippets, null, 2)], { type: 'application/json' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = 'quicksnip-snippets.json'; a.click();
  };
  $('import').onclick = function () { if (isPro()) $('file').click(); };
  $('file').onchange = function (e) {
    var f = e.target.files[0];
    if (!f) return;
    var r = new FileReader();
    r.onload = function () {
      try {
        var arr = JSON.parse(r.result);
        if (!Array.isArray(arr)) throw new Error('not a list');
        var have = {};
        state.snippets.forEach(function (s) { have[s.shortcut] = true; });
        var added = 0;
        arr.forEach(function (s) {
          if (s && QS.validShortcut(s.shortcut) && typeof s.text === 'string' && !have[s.shortcut]) {
            state.snippets.push({ id: uid(), shortcut: s.shortcut, text: s.text });
            have[s.shortcut] = true; added++;
          }
        });
        save(render);
        say($('msg'), 'Imported ' + added + ' snippets.', true);
      } catch (err) { say($('msg'), 'Could not read that file.'); }
    };
    r.readAsText(f);
    e.target.value = '';
  };

  // ---- licensing (Gumroad public license verification) ----
  function verify(key) {
    if (QS_CONFIG.GUMROAD_PRODUCT_ID.indexOf('REPLACE') === 0) {
      return Promise.reject(new Error('Licensing is not set up in this build yet.'));
    }
    var body = new URLSearchParams({
      product_id: QS_CONFIG.GUMROAD_PRODUCT_ID,
      license_key: key,
      increment_uses_count: 'false'
    });
    // Firefox treats host permissions as opt-in; Chrome/Edge already have it, so this resolves at once there.
    var origins = ['https://api.gumroad.com/*'];
    var ensure = (chrome.permissions && chrome.permissions.contains)
      ? new Promise(function (res) {
          chrome.permissions.contains({ origins: origins }, function (has) {
            if (has) return res(true);
            chrome.permissions.request({ origins: origins }, function (ok) { res(!!ok); });
          });
        })
      : Promise.resolve(true);
    return ensure.then(function (ok) {
      if (!ok) throw new Error('Permission to reach the license server was declined.');
      return fetch('https://api.gumroad.com/v2/licenses/verify', { method: 'POST', body: body });
    })
      .then(function (r) { return r.json(); })
      .then(function (j) {
        var p = j && j.purchase;
        var ok = !!(j && j.success && p && !p.refunded && !p.chargebacked &&
                    !p.subscription_cancelled_at && !p.subscription_failed_at);
        return ok;
      });
  }

  $('activate').onclick = function () {
    var key = $('key').value.trim();
    var m = $('proMsg');
    if (!key) return say(m, 'Paste your license key first.');
    say(m, 'Checking...', true);
    verify(key).then(function (ok) {
      if (!ok) return say(m, 'That key is not valid.');
      state.license = { key: key, valid: true, checkedAt: Date.now() };
      save(render);
      say(m, '');
    }).catch(function (e) { say(m, e.message || 'Could not reach the license server. Try again.'); });
  };
  $('deactivate').onclick = function (e) {
    e.preventDefault();
    state.license = null;
    save(render);
  };

  // Re-check an active license weekly so refunded keys stop working.
  function recheck() {
    var l = state.license;
    if (!l || !l.valid || Date.now() - (l.checkedAt || 0) < 7 * 864e5) return;
    verify(l.key).then(function (ok) {
      state.license = ok ? { key: l.key, valid: true, checkedAt: Date.now() } : null;
      save(render);
    }).catch(function () {});
  }

  chrome.storage.local.get(['snippets', 'license', 'seeded'], function (d) {
    state.snippets = Array.isArray(d.snippets) ? d.snippets : [];
    state.license = d.license || null;
    if (!d.seeded && !state.snippets.length) {
      state.snippets = STARTERS.map(function (s) { return { id: uid(), shortcut: s.shortcut, text: s.text }; });
      chrome.storage.local.set({ seeded: true });
      save();
    }
    render();
    recheck();
  });
})();
