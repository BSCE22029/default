// End-to-end tests: loads the built extension into a real browser, drives the popup and types with a real keyboard.
// usage: node e2e.mjs <chrome|edge> <path-to-browser-exe> <path-to-extension-dir>
import puppeteer from 'puppeteer-core';
import http from 'http';
import fs from 'fs';
import os from 'os';
import path from 'path';

const [, , label, exe, extDir] = process.argv;
const PAGE = fs.readFileSync(path.join(import.meta.dirname, 'e2e-page.html'), 'utf8');
const server = http.createServer((q, r) => { r.setHeader('content-type', 'text/html'); r.end(PAGE); }).listen(0, '127.0.0.1');
await new Promise(r => server.once('listening', r));
const siteUrl = `http://127.0.0.1:${server.address().port}/`;

const userData = fs.mkdtempSync(path.join(os.tmpdir(), 'qs-e2e-'));
const browser = await puppeteer.launch({
  executablePath: exe, headless: true, userDataDir: userData, pipe: true, enableExtensions: true,
  args: ['--no-first-run', '--no-sandbox']
});

let pass = 0, fail = 0;
const ok = (c, name, extra = '') => { c ? pass++ : fail++; console.log(`${c ? 'PASS' : 'FAIL'}  ${name}${c ? '' : '  ' + extra}`); };

let extId = null;
try { const ext = await browser.installExtension(extDir); extId = ext.id; } catch (e) { console.log('install error:', e.message); }
ok(!!extId, `${label}: extension loaded`, 'id not found');
if (!extId) { await browser.close(); server.close(); process.exit(1); }

const popupUrl = `chrome-extension://${extId}/popup.html`;
const openPopup = async (mock) => {
  const p = await browser.newPage();
  if (mock) {
    await p.setRequestInterception(true);
    p.on('request', req => {
      if (req.url().startsWith('https://api.gumroad.com/')) {
        req.respond({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(mock.body) });
      } else req.continue();
    });
  }
  await p.goto(popupUrl);
  await p.waitForSelector('#list li');
  return p;
};
const listCount = (p) => p.$$eval('#list li:not(.empty)', els => els.length);
const addSnippet = async (p, sc, tx) => {
  await p.$eval('#shortcut', e => e.value = '');
  await p.type('#shortcut', sc);
  await p.$eval('#text', e => e.value = '');
  await p.type('#text', tx);
  await p.click('#save');
  await new Promise(r => setTimeout(r, 150));
};
const msg = (p) => p.$eval('#msg', e => e.textContent);
const typeIn = async (selector, text) => {
  const pg = await browser.newPage();
  await pg.goto(siteUrl);
  await pg.click(selector);
  await pg.keyboard.type(text, { delay: 8 });
  await new Promise(r => setTimeout(r, 250));
  const v = await pg.$eval(selector, e => e.value !== undefined && e.tagName !== 'DIV' ? e.value : e.innerText);
  await pg.close();
  return v;
};

// ---------- popup basics ----------
let p = await openPopup();
ok(await listCount(p) === 5, 'popup seeds 5 starter snippets', `got ${await listCount(p)}`);
ok((await p.$eval('#plan', e => e.textContent)) === 'Free', 'starts on Free plan');
await addSnippet(p, ';zz', 'Hello from {year}');
ok(await listCount(p) === 6, 'adding a snippet via the UI works');
await addSnippet(p, ';zz', 'dup');
ok((await msg(p)).includes('already exists'), 'duplicate shortcut is rejected');
await addSnippet(p, 'a', 'bad');
ok((await msg(p)).includes('2-30'), 'too-short shortcut is rejected');
await addSnippet(p, ';empty', '   ');
ok((await msg(p)).includes('Add the text'), 'empty text is rejected');

// ---------- real typing in real page ----------
const yr = String(new Date().getFullYear());
ok(await typeIn('#inp', 'a ;zz ') === `a Hello from ${yr}`, 'expands in <input> with real keystrokes + {year}');
ok(await typeIn('#ta', ';zz ') === `Hello from ${yr}`, 'expands in <textarea>');
ok(await typeIn('#ce', 'x ;zz ') === `x Hello from ${yr}`, 'expands in contenteditable');
ok((await typeIn('#ta', ';zz')) === ';zz', 'no expansion without the trailing space');
ok((await typeIn('#ta', 'a;zz ')) === 'a;zz ', 'no expansion inside a word');
const ml = await typeIn('#ce', ';sig ');
ok(ml.includes('Best regards,') && ml.includes('\n'), 'multi-line snippet keeps line breaks in rich text', JSON.stringify(ml));
ok((await typeIn('#pw', ';zz ')) === ';zz ', 'password field is never expanded');

// ---------- free limit ----------
for (let i = 0; i < 4; i++) await addSnippet(p, `;f${i}`, `t${i}`);
ok(await listCount(p) === 10, 'reaches the 10 snippet free limit', `got ${await listCount(p)}`);
await addSnippet(p, ';over', 'blocked');
ok((await msg(p)).includes('Free plan allows 10'), '11th snippet is blocked on Free');
ok(await p.$eval('#export', e => e.disabled) && await p.$eval('#import', e => e.disabled), 'export/import disabled on Free');

// ---------- licensing ----------
await p.type('#key', 'ABC-123');
await p.click('#activate');
await new Promise(r => setTimeout(r, 300));
ok((await p.$eval('#proMsg', e => e.textContent)).includes('not set up'), 'unconfigured product ID shows a clear message');
await p.close();

p = await openPopup({ body: { success: true, purchase: { refunded: true } } });
await p.evaluate(() => { QS_CONFIG.GUMROAD_PRODUCT_ID = 'test_product'; });
await p.type('#key', 'REFUNDED-KEY');
await p.click('#activate');
await new Promise(r => setTimeout(r, 500));
ok((await p.$eval('#proMsg', e => e.textContent)).includes('not valid'), 'refunded license is rejected');
await p.close();

p = await openPopup({ body: { success: false, message: 'That license does not exist' } });
await p.evaluate(() => { QS_CONFIG.GUMROAD_PRODUCT_ID = 'test_product'; });
await p.type('#key', 'FAKE');
await p.click('#activate');
await new Promise(r => setTimeout(r, 500));
ok((await p.$eval('#proMsg', e => e.textContent)).includes('not valid'), 'unknown license is rejected');
await p.close();

p = await openPopup({ body: { success: true, purchase: { refunded: false, chargebacked: false } } });
await p.evaluate(() => { QS_CONFIG.GUMROAD_PRODUCT_ID = 'test_product'; });
await p.type('#key', 'GOOD-KEY');
await p.click('#activate');
await new Promise(r => setTimeout(r, 500));
ok((await p.$eval('#plan', e => e.textContent)) === 'Pro', 'valid license activates Pro');
ok(!(await p.$eval('#export', e => e.disabled)), 'export unlocked on Pro');
await addSnippet(p, ';eleven', 'Eleventh snippet');
ok(await listCount(p) === 11, '11th snippet allowed on Pro');
ok(await typeIn('#ta', ';eleven ') === 'Eleventh snippet', 'snippet beyond free limit expands on Pro');

// import
const tmp = path.join(userData, 'import.json');
fs.writeFileSync(tmp, JSON.stringify([{ shortcut: ';imp', text: 'Imported!' }, { shortcut: ';zz', text: 'dupe' }, { shortcut: 'x', text: 'bad' }]));
const fileInput = await p.$('#file');
await fileInput.uploadFile(tmp);
await new Promise(r => setTimeout(r, 400));
ok(await listCount(p) === 12, 'import adds valid new snippets only, skips dupes/invalid', `got ${await listCount(p)}`);
ok(await typeIn('#inp', ';imp ') === 'Imported!', 'imported snippet expands');

// persistence
await p.reload();
await p.waitForSelector('#list li');
ok(await listCount(p) === 12 && (await p.$eval('#plan', e => e.textContent)) === 'Pro', 'data and Pro status persist after reload');

// deactivate -> locked again
await p.click('#deactivate');
await new Promise(r => setTimeout(r, 300));
ok((await p.$eval('#plan', e => e.textContent)) === 'Free', 'removing the license returns to Free');
ok(await typeIn('#ta', ';eleven ') === ';eleven ', 'snippets past the free limit stop expanding after downgrade');
ok(await typeIn('#ta', ';zz ') === `Hello from ${yr}`, 'first 10 snippets still expand after downgrade');
await p.close();

// delete
p = await openPopup();
const before = await listCount(p);
await p.click('#list li button');
await new Promise(r => setTimeout(r, 200));
ok(await listCount(p) === before - 1, 'delete removes a snippet');
await p.close();

await browser.close();
server.close();
fs.rmSync(userData, { recursive: true, force: true });
console.log(`\n${label}: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
