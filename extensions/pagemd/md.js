// HTML -> Markdown converter. Injected into the active tab on demand (activeTab), nothing is sent anywhere.
(function (root) {
  var SKIP = { SCRIPT: 1, STYLE: 1, NOSCRIPT: 1, SVG: 1, IFRAME: 1, NAV: 1, FOOTER: 1, ASIDE: 1, FORM: 1, BUTTON: 1, TEMPLATE: 1, SELECT: 1, CANVAS: 1, VIDEO: 1, AUDIO: 1 };

  function hidden(el) {
    if (el.hidden || el.getAttribute('aria-hidden') === 'true') return true;
    var st = el.getAttribute('style') || '';
    return /display\s*:\s*none/i.test(st);
  }

  function kids(node, ctx) {
    var out = '';
    for (var c = node.firstChild; c; c = c.nextSibling) out += walk(c, ctx);
    return out;
  }

  function block(s) { s = s.trim(); return s ? '\n\n' + s + '\n\n' : ''; }

  function walk(node, ctx) {
    if (node.nodeType === 3) {
      if (ctx.pre) return node.data;
      return node.data.replace(/\s+/g, ' ');
    }
    if (node.nodeType !== 1) return '';
    var tag = node.tagName.toUpperCase();
    if (SKIP[tag] && !(ctx.keepNav && (tag === 'NAV'))) return '';
    if (hidden(node)) return '';
    var inner;
    switch (tag) {
      case 'H1': case 'H2': case 'H3': case 'H4': case 'H5': case 'H6':
        return block(new Array(+tag.charAt(1) + 1).join('#') + ' ' + kids(node, ctx).replace(/\s+/g, ' ').trim());
      case 'P': case 'DIV': case 'SECTION': case 'ARTICLE': case 'MAIN': case 'HEADER': case 'FIGURE': case 'FIGCAPTION': case 'DETAILS': case 'SUMMARY':
        return block(kids(node, ctx));
      case 'BR': return '  \n';
      case 'HR': return '\n\n---\n\n';
      case 'STRONG': case 'B': inner = kids(node, ctx).trim(); return inner ? '**' + inner + '**' : '';
      case 'EM': case 'I': inner = kids(node, ctx).trim(); return inner ? '*' + inner + '*' : '';
      case 'DEL': case 'S': inner = kids(node, ctx).trim(); return inner ? '~~' + inner + '~~' : '';
      case 'CODE':
        if (ctx.pre) return node.textContent;
        inner = node.textContent;
        return inner ? '`' + inner.replace(/`/g, "'") + '`' : '';
      case 'PRE': {
        var code = node.querySelector('code');
        var lang = '';
        var m = ((code || node).className || '').match(/(?:language|lang)-([\w+#-]+)/);
        if (m) lang = m[1];
        return '\n\n```' + lang + '\n' + (node.textContent || '').replace(/\n+$/, '') + '\n```\n\n';
      }
      case 'A': {
        inner = kids(node, ctx).replace(/\s+/g, ' ').trim();
        var href = node.href || node.getAttribute('href') || '';
        if (!inner) return '';
        if (!href || /^javascript:/i.test(href) || href.charAt(0) === '#') return inner;
        return '[' + inner + '](' + href + ')';
      }
      case 'IMG': {
        var alt = (node.getAttribute('alt') || '').trim();
        return alt ? '![' + alt + '](' + (node.src || '') + ')' : '';
      }
      case 'BLOCKQUOTE':
        return block(kids(node, ctx).trim().split('\n').map(function (l) { return '> ' + l; }).join('\n'));
      case 'UL': case 'OL': {
        var items = [], n = 0;
        for (var c = node.firstElementChild; c; c = c.nextElementSibling) {
          if (c.tagName !== 'LI' || hidden(c)) continue;
          n++;
          var body = kids(c, ctx).trim().replace(/\n{2,}/g, '\n');
          var prefix = tag === 'OL' ? n + '. ' : '- ';
          var pad = new Array(prefix.length + 1).join(' ');
          items.push(prefix + body.split('\n').join('\n' + pad));
        }
        return block(items.join('\n'));
      }
      case 'TABLE': {
        var rows = [].slice.call(node.querySelectorAll('tr')).map(function (tr) {
          return [].slice.call(tr.children).filter(function (x) { return /^T[DH]$/.test(x.tagName); })
            .map(function (td) { return td.textContent.replace(/\s+/g, ' ').replace(/\|/g, '\\|').trim(); });
        }).filter(function (r) { return r.length; });
        if (!rows.length) return '';
        var w = Math.max.apply(null, rows.map(function (r) { return r.length; }));
        rows = rows.map(function (r) { while (r.length < w) r.push(''); return r; });
        var line = function (r) { return '| ' + r.join(' | ') + ' |'; };
        var sep = '| ' + rows[0].map(function () { return '---'; }).join(' | ') + ' |';
        return block([line(rows[0]), sep].concat(rows.slice(1).map(line)).join('\n'));
      }
      default:
        return kids(node, ctx);
    }
  }

  function tidy(s) {
    return s.replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').replace(/^\s+|\s+$/g, '') + '\n';
  }

  function toMarkdown(el) { return tidy(walk(el, {})); }

  function pickMain(doc) {
    var arts = doc.querySelectorAll('article');
    if (arts.length === 1 && arts[0].textContent.trim().length > 400) return arts[0];
    var main = doc.querySelector('main, [role=main]');
    if (main && main.textContent.trim().length > 200) return main;
    return doc.body;
  }

  // mode: 'page' | 'selection'
  function run(mode, withSource) {
    var doc = root.document, md, el;
    if (mode === 'selection') {
      var sel = root.getSelection();
      if (!sel || sel.isCollapsed || !sel.rangeCount) return { ok: false, error: 'Select some text on the page first.' };
      el = doc.createElement('div');
      for (var i = 0; i < sel.rangeCount; i++) el.appendChild(sel.getRangeAt(i).cloneContents());
      md = toMarkdown(el);
    } else {
      md = toMarkdown(pickMain(doc));
    }
    if (!md.trim()) return { ok: false, error: 'Nothing readable found on this page.' };
    if (withSource) {
      md = '# ' + (doc.title || 'Untitled').trim() + '\n\nSource: ' + root.location.href + '\n\n' + md;
    }
    return { ok: true, markdown: md, title: doc.title || '' };
  }

  var api = { toMarkdown: toMarkdown, run: run, pickMain: pickMain };
  root.__pageMD = api;
})(typeof window !== 'undefined' ? window : this);
