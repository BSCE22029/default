// Verifies the exact executeScript calls popup.js makes (files, then func with args) against a live page.
// activeTab cannot be granted without a toolbar click, so this uses a temp copy with host access.
import puppeteer from 'puppeteer-core';
import http from 'http';
import fs from 'fs';
import os from 'os';
import path from 'path';

const CH = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const src = path.resolve(import.meta.dirname, '..');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'pagemd-'));
for (const f of ['md.js', 'popup.html', 'popup.js']) fs.copyFileSync(path.join(src, f), path.join(tmp, f));
fs.cpSync(path.join(src, 'icons'), path.join(tmp, 'icons'), { recursive: true });
const m = JSON.parse(fs.readFileSync(path.join(src, 'manifest.json'), 'utf8'));
m.host_permissions = ['http://127.0.0.1/*'];
fs.writeFileSync(path.join(tmp, 'manifest.json'), JSON.stringify(m));

const page = '<html><head><title>Live Page</title></head><body><main><h2>Heading</h2><p>Some <b>bold</b> text ' + 'padding '.repeat(40) + '</p></main></body></html>';
const server = http.createServer((q, r) => { r.setHeader('content-type', 'text/html'); r.end(page); }).listen(0, '127.0.0.1');
await new Promise((r) => server.once('listening', r));
const url = `http://127.0.0.1:${server.address().port}/`;

const b = await puppeteer.launch({ executablePath: CH, headless: true, pipe: true, enableExtensions: true, args: ['--no-sandbox', '--no-first-run'] });
const ext = await b.installExtension(tmp);
const target = await b.newPage();
await target.goto(url);
const pop = await b.newPage();
await pop.goto(`chrome-extension://${ext.id}/popup.html`);
const out = await pop.evaluate(async (u) => {
  const [tab] = await chrome.tabs.query({ url: u + '*' });
  await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['md.js'] });
  const res = await chrome.scripting.executeScript({
    target: { tabId: tab.id },
    func: function (mode, s) { return window.__pageMD.run(mode, s); },
    args: ['page', true]
  });
  return res[0].result;
}, url);
let bad = 0;
const ok = (c, n) => { if (!c) bad++; console.log(`${c ? 'PASS' : 'FAIL'}  ${n}`); };
ok(out && out.ok, 'injection returns a result');
ok(out.markdown.includes('# Live Page') && out.markdown.includes('Source: ' + url), 'title and source line added');
ok(out.markdown.includes('## Heading') && out.markdown.includes('**bold**'), 'page content converted');
await b.close();
server.close();
process.exit(bad ? 1 : 0);
