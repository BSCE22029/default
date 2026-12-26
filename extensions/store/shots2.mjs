// Store screenshots for PickColor, TabStash, FocusGuard: real popup, seeded sample data, framed at 1280x800.
import puppeteer from 'puppeteer-core';
import fs from 'fs';
import os from 'os';
import path from 'path';
const root = path.resolve(import.meta.dirname, '..');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const now = Date.now(), H = 3600e3;
const defs = {
  pickcolor: { w: 340, title: 'Pick any color on your screen', sub: 'Copy HEX, RGB or HSL in one click. Shades and WCAG contrast checking built in.',
    seed: { pc: { cur: '#1A73E8', hist: ['#1A73E8', '#F59E0B', '#10B981', '#EF4444', '#7C3AED', '#0F172A', '#F472B6', '#14B8A6', '#FDE047', '#64748B', '#FB923C', '#22D3EE'] } } },
  tabstash: { w: 380, title: 'Save your tabs. Free your memory.', sub: 'Stash every open tab in one click, restore them any time, and close duplicates.',
    seed: { tsh: { closeAfter: true, stashes: [
      { id: 's1', at: now - 2 * H, items: [['Standing desk buying guide - Wirecutter', 'https://www.nytimes.com/wirecutter/reviews/best-standing-desk/'], ['React docs - useEffect', 'https://react.dev/reference/react/useEffect'], ['Flights to Lisbon - Google Flights', 'https://www.google.com/travel/flights'], ['Invoice template - Notion', 'https://www.notion.so/templates/invoice']] },
      { id: 's2', at: now - 26 * H, items: [['Tailwind CSS cheat sheet', 'https://nerdcave.com/tailwind-cheat-sheet'], ['MDN: Intl.DateTimeFormat', 'https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/DateTimeFormat'], ['Best ramen in Austin', 'https://www.eater.com/maps/best-ramen-austin']] },
      { id: 's3', at: now - 50 * H, items: [['Quarterly planning doc', 'https://docs.google.com/document/d/1'], ['Figma - Landing page v3', 'https://www.figma.com/file/abc']] }
    ].map((s) => ({ ...s, items: s.items.map(([title, url]) => ({ title, url })) })) } } },
  focusguard: { w: 340, title: 'Block distractions. Get deep work done.', sub: 'Pomodoro focus sessions that block the sites you choose, with a calm block page.',
    seed: () => ({ fg: { sites: ['facebook.com', 'instagram.com', 'x.com', 'reddit.com', 'youtube.com', 'tiktok.com', 'netflix.com'], mode: 'focus', focusMin: 25, breakMin: 5, session: { phase: 'focus', endsAt: Date.now() + 18 * 60e3 + 42e3 }, stats: { [new Date().toISOString().slice(0, 10)]: { sessions: 3, focusMin: 75, blocked: 11 } } } }) }
};
const ud = fs.mkdtempSync(path.join(os.tmpdir(), 'shots2-'));
const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, userDataDir: ud, pipe: true, enableExtensions: true, args: ['--no-sandbox'] });
const frame = await b.newPage();
await frame.setViewport({ width: 1280, height: 800 });
for (const [name, d] of Object.entries(defs)) {
  const e = await b.installExtension(path.join(root, name));
  const p = await b.newPage();
  await p.setViewport({ width: d.w, height: 700, deviceScaleFactor: 2 });
  await p.goto(`chrome-extension://${e.id}/popup.html`);
  const seed = typeof d.seed === 'function' ? d.seed() : d.seed;
  await p.evaluate((s) => chrome.storage.local.set(s), seed);
  await p.reload(); await sleep(600);
  const h = await p.evaluate(() => document.body.scrollHeight);
  await p.setViewport({ width: d.w, height: h, deviceScaleFactor: 2 });
  await sleep(200);
  const shot = (await p.screenshot({ clip: { x: 0, y: 0, width: d.w, height: h } })).toString('base64');
  const scale = Math.min(1.15, 640 / h);
  await frame.setContent(`<style>*{margin:0}html{background:linear-gradient(135deg,#f4f7fb,#fbf6ff)}.w{width:1280px;height:800px;display:flex;align-items:center;justify-content:center;gap:70px;font-family:system-ui}.t{width:430px;font:700 40px/1.2 system-ui;color:#1f2a44}.t small{display:block;margin-top:16px;font:400 19px/1.5 system-ui;color:#556}.c{background:#fff;box-shadow:0 20px 60px rgba(40,50,90,.25);border-radius:14px;overflow:hidden;line-height:0}.c img{width:${d.w * scale}px;display:block}</style><div class="w"><div class="t">${d.title}<small>${d.sub}</small></div><div class="c"><img src="data:image/png;base64,${shot}"></div></div>`);
  await sleep(150);
  await frame.screenshot({ path: path.join(import.meta.dirname, `${name}-screenshot.png`) });
  await p.close();
  console.log('shot', name, h);
}
await b.close();
