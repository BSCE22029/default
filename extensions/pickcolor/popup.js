(function () {
  var $ = function (id) { return document.getElementById(id); };
  var cur = { r: 124, g: 58, b: 237 };
  var hist = [];
  var bg = { r: 255, g: 255, b: 255 };

  function save() { chrome.storage.local.set({ pc: { hist: hist, cur: PC.toHex(cur) } }); }
  function flash(t, bad) { var m = $('msg'); m.style.color = bad ? '#b42318' : '#166534'; m.textContent = t; clearTimeout(flash.t); flash.t = setTimeout(function () { m.textContent = ''; }, 1800); }
  function copy(text) {
    var done = function () { flash('Copied ' + text); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, function () { flash('Copy blocked by the browser', true); });
    else flash('Copy not available here', true);
  }
  function chip(hex) {
    var b = document.createElement('button');
    b.style.background = hex; b.title = hex; b.setAttribute('aria-label', hex); b.dataset.hex = hex;
    return b;
  }
  function render() {
    var f = PC.formats(cur), hex = f.hex;
    $('sw').style.background = hex; $('sw').style.color = PC.textOn(cur);
    $('swhex').textContent = hex;
    ['hex', 'rgb', 'hsl'].forEach(function (k) {
      $('f-' + k).textContent = '';
      var a = document.createElement('b'); a.textContent = f[k]; var s = document.createElement('span'); s.textContent = 'copy';
      $('f-' + k).appendChild(a); $('f-' + k).appendChild(s);
    });
    $('native').value = hex.toLowerCase();
    var sh = $('shades'); sh.textContent = '';
    PC.shades(cur).forEach(function (c) { sh.appendChild(chip(PC.toHex(c))); });
    var ratio = PC.contrast(cur, bg), w = PC.wcag(ratio);
    $('ratio').textContent = ratio.toFixed(2) + ':1';
    $('preview').style.background = PC.toHex(bg); $('preview').style.color = hex;
    var tags = $('tags'); tags.textContent = '';
    [['AA text', w.aaNormal], ['AA large', w.aaLarge], ['AAA text', w.aaaNormal], ['AAA large', w.aaaLarge]].forEach(function (x) {
      var t = document.createElement('span'); t.className = 'tag ' + (x[1] ? 'ok' : 'no'); t.textContent = x[0] + (x[1] ? ' pass' : ' fail'); tags.appendChild(t);
    });
    var h = $('hist'); h.textContent = '';
    hist.forEach(function (x) { h.appendChild(chip(x)); });
  }
  function setColor(c, remember) {
    cur = c;
    if (remember) hist = PC.pushHistory(hist, PC.toHex(c), 24);
    save(); render();
  }

  document.addEventListener('click', function (e) {
    var t = e.target.closest('button'); if (!t) return;
    if (t.dataset.f) copy(PC.formats(cur)[t.dataset.f]);
    else if (t.dataset.hex) { if (t.parentNode.id === 'hist') setColor(PC.parseColor(t.dataset.hex), false); else copy(t.dataset.hex); }
  });
  $('pick').onclick = function () {
    if (!window.EyeDropper) { flash('The eyedropper needs Chrome or Edge. Use the color box below instead.', true); return; }
    $('pick').disabled = true;
    new EyeDropper().open().then(function (r) {
      var c = PC.parseColor(r.sRGBHex); if (c) { setColor(c, true); copy(PC.toHex(c)); }
    }).catch(function () { /* cancelled with Esc */ }).then(function () { $('pick').disabled = false; });
  };
  $('native').oninput = function () { setColor(PC.parseColor(this.value), false); };
  // Only commit to history when the user is done (Enter / leaving the field / closing the color dialog).
  $('native').onchange = function () { setColor(PC.parseColor(this.value), true); };
  $('manual').onchange = function () { var c = PC.parseColor(this.value); if (c) setColor(c, true); };
  $('manual').oninput = function () {
    var c = PC.parseColor(this.value);
    if (c) { setColor(c, false); $('msg').textContent = ''; }
    else if (this.value.trim()) { $('msg').style.color = '#b42318'; $('msg').textContent = 'Color not understood'; }
  };
  $('bg').oninput = function () { bg = PC.parseColor(this.value); render(); };
  $('bgw').onclick = function () { bg = { r: 255, g: 255, b: 255 }; $('bg').value = '#ffffff'; render(); };
  $('bgb').onclick = function () { bg = { r: 0, g: 0, b: 0 }; $('bg').value = '#000000'; render(); };
  $('clr').onclick = function () { hist = []; save(); render(); };

  if (!window.EyeDropper) $('pick').textContent = 'Eyedropper not supported in this browser';
  chrome.storage.local.get('pc', function (r) {
    var s = r && r.pc;
    if (s) { hist = Array.isArray(s.hist) ? s.hist.filter(function (x) { return PC.parseColor(x); }) : []; cur = PC.parseColor(s.cur) || cur; }
    render();
  });
})();
