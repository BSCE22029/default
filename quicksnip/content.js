// Watches text boxes and expands "<shortcut><space>" into the saved snippet.
(function () {
  var snippets = [];
  var isPro = false;
  var busy = false;

  function load() {
    chrome.storage.local.get(['snippets', 'license'], function (d) {
      snippets = Array.isArray(d.snippets) ? d.snippets : [];
      isPro = !!(d.license && d.license.valid);
    });
  }
  load();
  chrome.storage.onChanged.addListener(load);

  function isTextInput(el) {
    if (!el) return false;
    if (el.tagName === 'TEXTAREA') return true;
    if (el.tagName === 'INPUT') {
      var t = (el.getAttribute('type') || 'text').toLowerCase();
      return t === 'text' || t === 'search' || t === 'url' || t === 'tel';
    }
    return false;
  }

  function fire(el) {
    el.dispatchEvent(new Event('input', { bubbles: true }));
  }

  function expandInInput(el) {
    var pos = el.selectionStart;
    if (pos == null || pos !== el.selectionEnd) return;
    var before = el.value.slice(0, pos);
    var hit = window.QS.findTrigger(before, snippets, isPro);
    if (!hit) return;
    var text = window.QS.expandText(hit.snippet.text);
    el.setRangeText(text, pos - hit.length, pos, 'end');
    fire(el);
  }

  function expandInEditable() {
    var sel = window.getSelection();
    if (!sel || !sel.rangeCount || !sel.isCollapsed) return;
    var node = sel.anchorNode;
    if (!node || node.nodeType !== 3) return;
    var offset = sel.anchorOffset;
    var before = node.data.slice(0, offset);
    var hit = window.QS.findTrigger(before, snippets, isPro);
    if (!hit) return;
    var range = document.createRange();
    range.setStart(node, offset - hit.length);
    range.setEnd(node, offset);
    sel.removeAllRanges();
    sel.addRange(range);
    var lines = window.QS.expandText(hit.snippet.text).split('\n');
    for (var i = 0; i < lines.length; i++) {
      if (i > 0) document.execCommand('insertLineBreak');
      if (lines[i]) document.execCommand('insertText', false, lines[i]);
    }
  }

  document.addEventListener('input', function (e) {
    if (busy || !snippets.length) return;
    if (e.inputType !== 'insertText' || !e.data || !/[ \u00a0]$/.test(e.data)) return;
    var t = e.target;
    // Run on the next tick: editing commands cannot be nested inside the browser's own typing command.
    setTimeout(function () {
      busy = true;
      try {
        if (isTextInput(t)) expandInInput(t);
        else if (t && t.isContentEditable) expandInEditable();
      } finally {
        busy = false;
      }
    }, 0);
  }, true);
})();
