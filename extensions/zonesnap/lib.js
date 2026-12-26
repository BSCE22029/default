(function (root) {
  // Minutes east of UTC for `zone` at instant `t` (ms).
  function offsetMin(zone, t) {
    var dtf = new Intl.DateTimeFormat('en-US', { timeZone: zone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' });
    var p = {};
    dtf.formatToParts(new Date(t)).forEach(function (x) { p[x.type] = +x.value; });
    var asUTC = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
    return Math.round((asUTC - Math.floor(t / 1000) * 1000) / 60000);
  }

  // Instant (ms) for a wall-clock time in `zone`. Handles DST by re-checking the offset.
  function toInstant(y, mo, d, h, mi, zone) {
    var guess = Date.UTC(y, mo - 1, d, h, mi);
    var off = offsetMin(zone, guess);
    var t = guess - off * 60000;
    var off2 = offsetMin(zone, t);
    if (off2 !== off) t = guess - off2 * 60000;
    return t;
  }

  // "3pm", "3:30 PM", "15:30", "0930", "noon" -> {h, m} or null
  function parseTime(str) {
    var s = String(str || '').trim().toLowerCase().replace(/\./g, '');
    if (s === 'noon') return { h: 12, m: 0 };
    if (s === 'midnight') return { h: 0, m: 0 };
    var m = s.match(/^(\d{1,2})(?::?(\d{2}))?\s*(am|pm)?$/);
    if (!m) return null;
    var h = +m[1], mi = m[2] ? +m[2] : 0, ap = m[3];
    if (mi > 59) return null;
    if (ap) { if (h < 1 || h > 12) return null; if (ap === 'pm' && h < 12) h += 12; if (ap === 'am' && h === 12) h = 0; }
    else if (h > 23) return null;
    return { h: h, m: mi };
  }

  function offsetLabel(min) {
    var sign = min < 0 ? '-' : '+', a = Math.abs(min), h = Math.floor(a / 60), mm = a % 60;
    return 'UTC' + sign + h + (mm ? ':' + (mm < 10 ? '0' : '') + mm : '');
  }

  function dayNumber(y, mo, d) { return Math.round(Date.UTC(y, mo - 1, d) / 864e5); }

  // y/mo/d/h/mi are the wall-clock time in `from`; returns one row per target zone.
  function convert(y, mo, d, h, mi, from, zones) {
    var t = toInstant(y, mo, d, h, mi, from);
    return zones.map(function (zone) {
      var off = offsetMin(zone, t);
      var local = new Date(t + off * 60000); // read with UTC getters
      var ly = local.getUTCFullYear(), lm = local.getUTCMonth() + 1, ld = local.getUTCDate();
      var hh = local.getUTCHours(), mm = local.getUTCMinutes();
      var h12 = hh % 12 === 0 ? 12 : hh % 12;
      return {
        zone: zone,
        time: h12 + ':' + (mm < 10 ? '0' : '') + mm + ' ' + (hh < 12 ? 'AM' : 'PM'),
        time24: (hh < 10 ? '0' : '') + hh + ':' + (mm < 10 ? '0' : '') + mm,
        dayDiff: dayNumber(ly, lm, ld) - dayNumber(y, mo, d),
        date: ly + '-' + (lm < 10 ? '0' : '') + lm + '-' + (ld < 10 ? '0' : '') + ld,
        offset: offsetLabel(off),
        offsetMin: off
      };
    });
  }

  function cityName(zone) { return zone.split('/').pop().replace(/_/g, ' '); }

  var api = { offsetMin: offsetMin, toInstant: toInstant, parseTime: parseTime, convert: convert, cityName: cityName, offsetLabel: offsetLabel };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.ZS = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
