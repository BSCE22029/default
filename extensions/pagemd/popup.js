(function () {
  var $ = function (id) { return document.getElementById(id); };
  function say(t, err) { $('st').textContent = t; $('st').className = err ? 'err' : ''; }

  function getMarkdown(mode) {
    return chrome.tabs.query({ active: true, currentWindow: true }).then(function (tabs) {
      var tab = tabs[0];
      if (!tab || !/^https?:|^file:/.test(tab.url || '')) throw new Error('This page cannot be read (browser pages are blocked).');
      return chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['md.js'] }).then(function () {
        return chrome.scripting.executeScript({
          target: { tabId: tab.id },
          func: function (m, s) { return window.__pageMD.run(m, s); },
          args: [mode, $('src').checked]
        });
      });
    }).then(function (res) {
      var r = res && res[0] && res[0].result;
      if (!r) throw new Error('Could not read this page.');
      if (!r.ok) throw new Error(r.error);
      return r;
    });
  }

  function info(md) { return md.length.toLocaleString() + ' characters, about ' + Math.ceil(md.length / 4).toLocaleString() + ' tokens'; }

  function copy(mode) {
    say('Working...');
    getMarkdown(mode).then(function (r) {
      return navigator.clipboard.writeText(r.markdown).then(function () {
        say('Copied. ' + info(r.markdown));
        $('out').style.display = 'block'; $('out').value = r.markdown.slice(0, 2000);
      });
    }).catch(function (e) { say(e.message, true); });
  }

  $('page').onclick = function () { copy('page'); };
  $('sel').onclick = function () { copy('selection'); };
  $('dl').onclick = function () {
    getMarkdown('page').then(function (r) {
      var name = (r.title || 'page').replace(/[^\w\- ]+/g, '').trim().slice(0, 60).replace(/\s+/g, '-') || 'page';
      var a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([r.markdown], { type: 'text/markdown' }));
      a.download = name + '.md'; a.click();
      say('Saved ' + name + '.md. ' + info(r.markdown));
    }).catch(function (e) { say(e.message, true); });
  };
})();
