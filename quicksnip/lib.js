// Pure helpers, shared by the content script, the popup and the tests.
(function (root) {
  var FREE_LIMIT = 10;

  // Replace variables like {date}, {time}, {day}, {month}, {year} in a template.
  function expandText(template, now) {
    now = now || new Date();
    var pad = function (n) { return (n < 10 ? '0' : '') + n; };
    var days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    var months = ['January', 'February', 'March', 'April', 'May', 'June', 'July',
                  'August', 'September', 'October', 'November', 'December'];
    var vars = {
      date: now.getFullYear() + '-' + pad(now.getMonth() + 1) + '-' + pad(now.getDate()),
      time: pad(now.getHours()) + ':' + pad(now.getMinutes()),
      day: days[now.getDay()],
      month: months[now.getMonth()],
      year: String(now.getFullYear())
    };
    return String(template).replace(/\{(date|time|day|month|year)\}/g, function (_, k) { return vars[k]; });
  }

  // Which snippet (if any) did the user just finish typing?
  // `before` is the text before the caret. A trigger is "<shortcut><space>" that starts
  // the text or follows whitespace. `isPro` unlocks every snippet; free users get the first FREE_LIMIT.
  function findTrigger(before, snippets, isPro) {
    if (!before || !/[ \u00a0]$/.test(before)) return null;
    var allowed = isPro ? snippets : snippets.slice(0, FREE_LIMIT);
    var sorted = allowed.slice().sort(function (a, b) { return b.shortcut.length - a.shortcut.length; });
    for (var i = 0; i < sorted.length; i++) {
      var s = sorted[i];
      if (!s.shortcut || s.shortcut.length < 2) continue;
      var tail = s.shortcut + before.slice(-1);
      if (before.length >= tail.length && before.slice(-tail.length) === tail) {
        var prev = before.length > tail.length ? before.charAt(before.length - tail.length - 1) : '';
        if (prev === '' || /\s/.test(prev)) return { snippet: s, length: tail.length };
      }
    }
    return null;
  }

  function validShortcut(sc) {
    return typeof sc === 'string' && /^[^\s]{2,30}$/.test(sc);
  }

  var api = { FREE_LIMIT: FREE_LIMIT, expandText: expandText, findTrigger: findTrigger, validShortcut: validShortcut };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.QS = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
