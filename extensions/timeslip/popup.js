(function () {
  var $ = function (id) { return document.getElementById(id); };
  var st = { entries: [], running: null, rates: {} };
  var tick = null;

  function save() { chrome.storage.local.set({ entries: st.entries, running: st.running, rates: st.rates }); }
  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 5); }
  function esc(s) { var d = document.createElement('div'); d.textContent = s; return d.innerHTML; }

  function render() {
    var now = Date.now();
    var run = st.running;
    $('toggle').textContent = run ? 'Stop timer' : 'Start timer';
    $('toggle').className = run ? 'on' : '';
    $('project').disabled = !!run; $('rate').disabled = !!run;
    if (run) { $('project').value = run.project; $('rate').value = run.rate || ''; }
    $('clock').textContent = TS.fmtDur(run ? now - run.start : 0);
    var day = TS.summarize(st.entries, run, TS.startOfDay(now), Infinity, now);
    var wk = TS.summarize(st.entries, run, TS.startOfWeek(now), Infinity, now);
    $('today').textContent = TS.fmtDur(day.totalMs);
    $('week').textContent = TS.fmtDur(wk.totalMs);
    $('earn').textContent = '$' + TS.money(wk.totalMoney);
    var names = Object.keys(wk.byProject).sort(function (a, b) { return wk.byProject[b].ms - wk.byProject[a].ms; });
    $('byp').innerHTML = names.length
      ? '<table>' + names.map(function (n) {
          var b = wk.byProject[n];
          return '<tr><td>' + esc(n) + '</td><td>' + TS.fmtDur(b.ms) + '</td><td>$' + TS.money(b.money) + '</td></tr>';
        }).join('') + '</table>'
      : '<span style="color:#889">Nothing tracked this week.</span>';
    var recent = st.entries.slice().sort(function (a, b) { return b.start - a.start; }).slice(0, 30);
    $('list').innerHTML = recent.length
      ? '<table>' + recent.map(function (e) {
          return '<tr><td>' + TS.dateStr(e.start) + '</td><td>' + esc(e.project) + '</td><td>' + TS.fmtDur(e.end - e.start) +
            '</td><td><button class="x" data-id="' + e.id + '" title="Delete">x</button></td></tr>';
        }).join('') + '</table>'
      : '<span style="color:#889">No entries yet.</span>';
    var dl = document.getElementById('plist');
    dl.innerHTML = Object.keys(st.rates).map(function (n) { return '<option value="' + esc(n) + '">'; }).join('');
  }

  $('toggle').onclick = function () {
    var now = Date.now();
    if (st.running) {
      st.entries.push({ id: uid(), project: st.running.project, start: st.running.start, end: now, rate: st.running.rate });
      st.running = null;
      $('msg').textContent = '';
    } else {
      var p = $('project').value.trim();
      if (!p) { $('msg').textContent = 'Enter a project name first.'; return; }
      var rate = parseFloat($('rate').value);
      if (isNaN(rate) || rate < 0) rate = 0;
      st.rates[p] = rate;
      st.running = { project: p, start: now, rate: rate };
      $('msg').textContent = '';
    }
    save(); render();
  };
  $('project').addEventListener('input', function () {
    var r = st.rates[$('project').value.trim()];
    if (r !== undefined && !st.running) $('rate').value = r || '';
  });
  $('list').addEventListener('click', function (e) {
    var id = e.target && e.target.getAttribute && e.target.getAttribute('data-id');
    if (!id) return;
    st.entries = st.entries.filter(function (x) { return x.id !== id; });
    save(); render();
  });
  $('csv').onclick = function () {
    if (!st.entries.length) { $('msg').textContent = 'No finished entries to export.'; return; }
    var a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['\ufeff' + TS.toCSV(st.entries)], { type: 'text/csv' }));
    a.download = 'timeslip-' + TS.dateStr(Date.now()) + '.csv'; a.click();
  };
  $('clear').onclick = function () {
    if (!st.entries.length) return;
    if (!confirm('Delete all finished entries? Export a CSV first if you need them.')) return;
    st.entries = []; save(); render();
  };

  chrome.storage.local.get(['entries', 'running', 'rates'], function (d) {
    st.entries = Array.isArray(d.entries) ? d.entries : [];
    st.running = d.running || null;
    st.rates = d.rates || {};
    render();
    tick = setInterval(function () { if (st.running) render(); }, 1000);
  });
})();
