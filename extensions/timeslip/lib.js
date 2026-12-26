(function (root) {
  function fmtDur(ms) {
    var s = Math.max(0, Math.floor(ms / 1000));
    var h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
    var p = function (n) { return (n < 10 ? '0' : '') + n; };
    return h + ':' + p(m) + ':' + p(sec);
  }
  function hours(ms) { return ms / 3600000; }
  function money(n) { return (Math.round(n * 100) / 100).toFixed(2); }

  function startOfDay(t) { var d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); }
  // Monday as first day of week
  function startOfWeek(t) {
    var d = new Date(startOfDay(t));
    var dow = (d.getDay() + 6) % 7;
    d.setDate(d.getDate() - dow);
    return d.getTime();
  }

  // Sum finished entries (and the running one, if given) that overlap [from, to).
  function summarize(entries, running, from, to, now) {
    var all = entries.slice();
    if (running) all.push({ project: running.project, start: running.start, end: now, rate: running.rate });
    var byProject = {}, totalMs = 0, totalMoney = 0;
    all.forEach(function (e) {
      var s = Math.max(e.start, from), en = Math.min(e.end, to);
      if (en <= s) return;
      var ms = en - s;
      var b = byProject[e.project] || (byProject[e.project] = { ms: 0, money: 0 });
      b.ms += ms; b.money += hours(ms) * (e.rate || 0);
      totalMs += ms; totalMoney += hours(ms) * (e.rate || 0);
    });
    return { byProject: byProject, totalMs: totalMs, totalMoney: totalMoney };
  }

  function csvCell(v) {
    var s = String(v);
    // neutralise spreadsheet formulas
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
    return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function dateStr(t) { var d = new Date(t); return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); }
  function timeStr(t) { var d = new Date(t); return pad2(d.getHours()) + ':' + pad2(d.getMinutes()); }

  function toCSV(entries) {
    var rows = [['Date', 'Project', 'Start', 'End', 'Hours', 'Rate', 'Amount']];
    entries.slice().sort(function (a, b) { return a.start - b.start; }).forEach(function (e) {
      var h = hours(e.end - e.start);
      rows.push([dateStr(e.start), e.project, timeStr(e.start), timeStr(e.end), h.toFixed(2), money(e.rate || 0), money(h * (e.rate || 0))]);
    });
    return rows.map(function (r) { return r.map(csvCell).join(','); }).join('\r\n') + '\r\n';
  }

  var api = { fmtDur: fmtDur, hours: hours, money: money, startOfDay: startOfDay, startOfWeek: startOfWeek, summarize: summarize, toCSV: toCSV, dateStr: dateStr };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.TS = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
