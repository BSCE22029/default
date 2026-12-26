import assert from 'assert';import puppeteer from 'puppeteer-core';import fs from 'fs';import path from 'path';
const CH=process.env.CHROME||'C:/Program Files/Google/Chrome/Application/chrome.exe';
const md=fs.readFileSync(path.join(import.meta.dirname,'..','md.js'),'utf8');
const html=`<html><head><title>My Post</title></head><body><nav>MENU NAV</nav><header><h1>Big <em>Title</em></h1></header>
<main><article><p>Hello <strong>bold</strong> and <a href="/x">a link</a> with <code>code()</code>.</p>
<ul><li>one<ul><li>nested</li></ul></li><li>two</li></ul><ol><li>first</li><li>second</li></ol>
<pre><code class="language-js">const a = 1;\nif (a) {\n  go();\n}</code></pre>
<blockquote>quoted words</blockquote><img src="/p.png" alt="a chart"><img src="/deco.png">
<table><tr><th>Name</th><th>Qty</th></tr><tr><td>Apple | red</td><td>3</td></tr></table>
<div hidden>HIDDEN TEXT</div><div style="display:none">ALSO HIDDEN</div><div aria-hidden="true">ARIA HIDDEN</div>
<script>var leak='SCRIPT LEAK'</script><style>.a{}</style><button>CLICK BUTTON</button><form><input></form>
<p>${'Long filler text to make the article long enough to be picked as main content. '.repeat(8)}</p></article></main><footer>FOOTER JUNK</footer></body></html>`;
const b=await puppeteer.launch({executablePath:CH,headless:true,args:['--no-sandbox']});
const p=await b.newPage();await p.setContent(html);await p.addScriptTag({content:md});
const r=await p.evaluate(()=>window.__pageMD.run('page',true));
assert.ok(r.ok);const m=r.markdown;
const has=s=>assert.ok(m.includes(s),'missing: '+s+'\n'+m);const no=s=>assert.ok(!m.includes(s),'leaked: '+s);
has('# My Post');has('Source: about:blank');has('**bold**');has('`code()`');has('[a link](/x)');
has('- one\n  - nested');has('- two');has('1. first');has('2. second');
has('```js\nconst a = 1;\nif (a) {\n  go();\n}\n```');has('> quoted words');has('![a chart]');no('deco.png');
has('| Name | Qty |');has('| --- | --- |');has('| Apple \\| red | 3 |');
['MENU NAV','FOOTER JUNK','HIDDEN TEXT','ALSO HIDDEN','ARIA HIDDEN','SCRIPT LEAK','CLICK BUTTON'].forEach(no);
// selection mode
await p.evaluate(()=>{const s=getSelection();s.removeAllRanges();const rg=document.createRange();rg.selectNodeContents(document.querySelector('blockquote'));s.addRange(rg);});
const s=await p.evaluate(()=>window.__pageMD.run('selection',false));
assert.ok(s.ok);assert.strictEqual(s.markdown.trim(),'quoted words');
await p.evaluate(()=>getSelection().removeAllRanges());
const e=await p.evaluate(()=>window.__pageMD.run('selection',false));assert.strictEqual(e.ok,false);
// empty page
await p.setContent('<html><body></body></html>');await p.addScriptTag({content:md});
assert.strictEqual((await p.evaluate(()=>window.__pageMD.run('page',false))).ok,false);
await b.close();console.log('pagemd unit tests passed');
