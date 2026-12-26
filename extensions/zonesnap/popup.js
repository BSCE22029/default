(function () {
  var $ = function (id) { return document.getElementById(id); };
  var DEFAULTS = ['America/New_York', 'America/Chicago', 'America/Los_Angeles', 'Europe/London', 'Asia/Dubai'];
  var local = Intl.DateTimeFormat().resolvedOptions().timeZone;
  var zones = (Intl.supportedValuesOf ? Intl.supportedValuesOf('timeZone') : DEFAULTS.concat([local])).slice();
  if (zones.indexOf(local) < 0) zones.push(local);
  if (zones.indexOf('UTC') < 0) zones.unshift('UTC');
  var targets = DEFAULTS.slice();
  var last = null;

  function opts(sel, list, selected) {
    sel.innerHTML = list.map(function (z) {
      return '<option value="' + z + '"' + (z === selected ? ' selected' : '') + '>' + z.replace(/_/g, ' ') + '</option>';
    }).join('');
  }
  function today() {
    var d = new Date(), p = function (n) { return (n < 10 ? '0' : '') + n; };
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
  }
  function persist() { if (!$('from').value) return; chrome.storage.local.set({ targets: targets, from: $('from').value }); }

  function render() {
    if (!$('from').value) return; // settings still loading
    var t = ZS.parseTime($('time').value);
    var ds = ($('date').value || '').split('-').map(Number);
    $('msg').textContent = '';
    if (!t) { $('msg').textContent = 'Time not understood. Try 3pm, 3:30 pm or 15:30.'; $('res').innerHTML = ''; last = null; return; }
    if (ds.length !== 3 || ds.some(isNaN)) { $('msg').textContent = 'Pick a date.'; return; }
    var from = $('from').value;
    var rows = ZS.convert(ds[0], ds[1], ds[2], t.h, t.m, from, targets);
    last = { rows: rows, from: from, t: $('time').value.trim(), date: $('date').value };
    $('res').innerHTML = rows.map(function (r, i) {
      var tag = r.dayDiff === 0 ? '' : '<span class="tag' + (r.dayDiff > 0 ? '' : ' n') + '">' + (r.dayDiff > 0 ? 'next day' : 'previous day') + '</span>';
      return '<tr><td class="z">' + ZS.cityName(r.zone) + '<small>' + r.offset + '</small></td><td class="t">' + r.time + tag +
        '</td><td><button class="x" data-i="' + i + '" title="Remove">x</button></td></tr>';
    }).join('');
  }

  $('res').addEventListener('click', function (e) {
    var i = e.target && e.target.getAttribute && e.target.getAttribute('data-i');
    if (i === null || i === undefined) return;
    targets.splice(+i, 1); persist(); render();
  });
  $('addb').onclick = function () {
    var z = $('add').value;
    if (z && targets.indexOf(z) < 0) { targets.push(z); persist(); render(); }
  };
  ['time', 'date', 'from'].forEach(function (id) { $(id).addEventListener('input', function () { persist(); render(); }); });
  $('copy').onclick = function () {
    if (!last) return;
    var src = last.t + ' ' + ZS.cityName(last.from) + ' (' + last.date + ')';
    var lines = last.rows.map(function (r) {
      return ZS.cityName(r.zone) + ': ' + r.time + (r.dayDiff ? (r.dayDiff > 0 ? ' (next day)' : ' (previous day)') : '');
    });
    navigator.clipboard.writeText(src + '\n' + lines.join('\n')).then(function () {
      $('copy').textContent = 'Copied'; setTimeout(function () { $('copy').textContent = 'Copy summary'; }, 1200);
    });
  };

  $('date').value = today();
  opts($('add'), zones, 'America/Denver');
  chrome.storage.local.get(['targets', 'from'], function (d) {
    if (Array.isArray(d.targets) && d.targets.length) targets = d.targets.filter(function (z) { return zones.indexOf(z) >= 0; });
    opts($('from'), zones, zones.indexOf(d.from) >= 0 ? d.from : local);
    render();
  });
})();
