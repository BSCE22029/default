// Real-browser tests for PickColor, TabStash and FocusGuard.   usage: node smoke2.mjs [chrome|edge]
import puppeteer from 'puppeteer-core';
import http from 'http';
import fs from 'fs';
import os from 'os';
import path from 'path';

const EXES = { chrome: 'C:/Program Files/Google/Chrome/Application/chrome.exe', edge: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe' };
const which = process.argv[2] || 'chrome';
let pass = 0, fail = 0;
const ok = (c, n, x = '') => { c ? pass++ : fail++; console.log(`${c ? 'PASS' : 'FAIL'}  [${which}] ${n}${c ? '' : '  ' + x}`); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const srv = http.createServer((q, r) => { r.setHeader('content-type', 'text/html'); r.end(`<title>Page ${q.url}</title><h1>${q.url}</h1>`); });
await new Promise((r) => srv.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${srv.address().port}`;

const ud = fs.mkdtempSync(path.join(os.tmpdir(), 'ext2-'));
const b = await puppeteer.launch({ executablePath: EXES[which], headless: true, userDataDir: ud, pipe: true, enableExtensions: true, args: ['--no-sandbox', '--no-first-run'] });
const open = async (name) => {
  const e = await b.installExtension(path.resolve(import.meta.dirname, name));
  const p = await b.newPage();
  const errs = [];
  p.on('pageerror', (x) => errs.push(x.message));
  p.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
  await p.goto(`chrome-extension://${e.id}/popup.html`);
  await sleep(500);
  return { p, errs, id: e.id };
};

// ---- PickColor ----
{
  const { p, errs } = await open('pickcolor');
  ok((await p.$eval('#swhex', (e) => e.textContent)) === '#7C3AED', 'PickColor starts with a default color');
  await p.type('#manual', '#1a73e8');
  await p.keyboard.press('Tab');
  await sleep(200);
  ok((await p.$eval('#f-hex', (e) => e.textContent)).includes('#1A73E8'), 'typing a hex updates the HEX format');
  ok((await p.$eval('#f-rgb', (e) => e.textContent)).includes('rgb(26, 115, 232)'), 'RGB format is correct');
  ok((await p.$$('#shades button')).length === 9, '9 shades are generated');
  ok((await p.$eval('#ratio', (e) => e.textContent)) === '4.50:1' || /^\d\.\d\d:1$/.test(await p.$eval('#ratio', (e) => e.textContent)), 'contrast ratio shown', await p.$eval('#ratio', (e) => e.textContent));
  await p.click('#bgb');
  ok((await p.$eval('#tags', (e) => e.textContent)).includes('AA text'), 'WCAG tags shown');
  await p.$eval('#manual', (e) => { e.value = ''; });
  await p.type('#manual', 'hsl(0, 100%, 50%)');
  await p.keyboard.press('Tab');
  await sleep(200);
  ok((await p.$eval('#swhex', (e) => e.textContent)) === '#FF0000', 'hsl() input is understood');
  await p.$eval('#manual', (e) => { e.value = ''; });
  await p.type('#manual', 'banana');
  await sleep(200);
  ok((await p.$eval('#msg', (e) => e.textContent)).includes('not understood'), 'bad input shows a message');
  ok((await p.$$('#hist button')).length === 2, 'history holds the two valid colors', String((await p.$$('#hist button')).length));
  await p.reload(); await sleep(500);
  ok((await p.$$('#hist button')).length === 2 && (await p.$eval('#swhex', (e) => e.textContent)) === '#FF0000', 'history and color persist');
  await p.click('#hist button:last-child'); await sleep(150);
  ok((await p.$eval('#swhex', (e) => e.textContent)) === '#1A73E8', 'clicking history restores a color');
  ok(!errs.length, 'PickColor popup has no console errors', errs.join('|'));
  await p.close();
}

// ---- TabStash ----
{
  const { p, errs } = await open('tabstash');
  const mk = async (u) => { const t = await b.newPage(); await t.goto(base + u); return t; };
  const a = await mk('/a'), a2 = await mk('/a#frag'), c = await mk('/c?utm_source=x'), c2 = await mk('/c');
  await p.bringToFront();
  await p.click('#dups'); await sleep(700);
  ok((await p.$eval('#msg', (e) => e.textContent)).includes('Closed 2 duplicate'), 'duplicates are detected and closed', await p.$eval('#msg', (e) => e.textContent));
  const urls = (await b.pages()).map((x) => x.url()).filter((u) => u.startsWith(base));
  ok(urls.length === 2, 'two unique tabs remain after closing duplicates', urls.join(','));
  await p.bringToFront();
  await p.click('#stash'); await sleep(900);
  ok((await p.$eval('#msg', (e) => e.textContent)).includes('Stashed 2 tabs'), 'stash reports 2 tabs', await p.$eval('#msg', (e) => e.textContent));
  ok((await b.pages()).filter((x) => x.url().startsWith(base)).length === 0, 'stashed tabs were closed');
  ok((await p.$$('.it')).length === 2, 'stash list shows both tabs');
  await p.type('#q', 'nomatch'); await sleep(200);
  ok((await p.$$('.it')).length === 0, 'search filters the list');
  await p.$eval('#q', (e) => { e.value = ''; e.dispatchEvent(new Event('input')); });
  await p.reload(); await sleep(500);
  ok((await p.$$('.it')).length === 2, 'stash persists after reopening the popup');
  const before = (await b.pages()).length;
  await p.click('.sh button[data-act=restore]'); await sleep(1200);
  const restored = (await b.pages()).filter((x) => x.url().startsWith(base));
  ok(restored.length === 2, 'restore all reopens both tabs', String(restored.length));
  ok((await p.$$('.st')).length === 0, 'restored stash is removed from the list');
  ok(!errs.length, 'TabStash popup has no console errors', errs.join('|'));
  for (const x of await b.pages()) if (x.url().startsWith(base)) await x.close();
  await p.close();
}

// ---- FocusGuard ----
{
  const { p, errs } = await open('focusguard');
  ok((await p.$eval('#clock', (e) => e.textContent)) === '25:00', 'FocusGuard shows the 25 minute default');
  await p.type('#site', 'https://www.example.com/page'); await p.keyboard.press('Enter'); await sleep(300);
  ok((await p.$eval('#sites', (e) => e.textContent)).includes('example.com') && !(await p.$eval('#sites', (e) => e.textContent)).includes('www'), 'site is normalised and added');
  await p.type('#site', 'nonsense'); await p.keyboard.press('Enter'); await sleep(150);
  ok((await p.$eval('#msg', (e) => e.textContent)).includes('like example.com'), 'invalid site is rejected');
  // not blocking before a session starts
  const t = await b.newPage(); await t.goto('http://example.com/', { waitUntil: 'domcontentloaded' }).catch(() => {});
  ok(!t.url().startsWith('chrome-extension://'), 'site is NOT blocked before a focus session starts', t.url());
  await p.bringToFront();
  await p.click('#go'); await sleep(1200);
  ok((await p.$eval('#go', (e) => e.textContent)) === 'Stop session', 'session starts');
  await t.goto('http://example.com/', { waitUntil: 'domcontentloaded' }).catch(() => {});
  await sleep(500);
  ok(t.url().includes('/blocked.html?site=example.com'), 'site is redirected to the block page during focus', t.url());
  ok((await t.$eval('#site', (e) => e.textContent)) === 'example.com', 'block page names the site');
  await sleep(1500);
  ok(/^\d+:\d\d$/.test(await t.$eval('#t', (e) => e.textContent)), 'block page shows the time left');
  await t.goto('http://sub.example.com/x', { waitUntil: 'domcontentloaded' }).catch(() => {});
  ok(t.url().includes('/blocked.html'), 'subdomains are blocked too', t.url());
  await t.goto(base + '/ok', { waitUntil: 'domcontentloaded' });
  ok(t.url() === base + '/ok', 'other sites are not blocked', t.url());
  await p.bringToFront(); await sleep(300);
  ok(+(await p.$eval('#s3', (e) => e.textContent)) >= 2, 'blocked visits are counted', await p.$eval('#s3', (e) => e.textContent));
  await p.click('#go'); await sleep(1200);
  await t.goto('http://example.com/', { waitUntil: 'domcontentloaded' }).catch(() => {});
  ok(!t.url().includes('/blocked.html'), 'stopping the session unblocks the site', t.url());
  // always mode
  await p.bringToFront();
  await p.select('#mode', 'always'); await sleep(1200);
  await t.goto('http://example.com/', { waitUntil: 'domcontentloaded' }).catch(() => {});
  ok(t.url().includes('/blocked.html'), '"Always" mode blocks without a session', t.url());
  await p.bringToFront();
  await p.select('#mode', 'off'); await sleep(1200);
  await t.goto('http://example.com/', { waitUntil: 'domcontentloaded' }).catch(() => {});
  ok(!t.url().includes('/blocked.html'), '"Never" mode lets everything through', t.url());
  // remove site
  await p.bringToFront();
  await p.click('#sites .chip button'); await sleep(300);
  ok(!(await p.$eval('#sites', (e) => e.textContent)).includes('example.com'), 'removing a site works');
  ok(!errs.length, 'FocusGuard popup has no console errors', errs.join('|'));
  await t.close(); await p.close();
}

await b.close(); srv.close();
console.log(`\n${which}: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
