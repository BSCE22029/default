// Loads each extension into a real browser and drives its popup.
// usage: node smoke.mjs [chrome|edge]
import puppeteer from 'puppeteer-core';
import fs from 'fs';
import os from 'os';
import path from 'path';

const EXES = {
  chrome: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  edge: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
};
const which = process.argv[2] || 'chrome';
let pass = 0, fail = 0;
const ok = (c, n, x = '') => { c ? pass++ : fail++; console.log(`${c ? 'PASS' : 'FAIL'}  [${which}] ${n}${c ? '' : '  ' + x}`); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const ud = fs.mkdtempSync(path.join(os.tmpdir(), 'ext-'));
const b = await puppeteer.launch({ executablePath: EXES[which], headless: true, userDataDir: ud, pipe: true, enableExtensions: true, args: ['--no-sandbox', '--no-first-run'] });

const open = async (name) => {
  const e = await b.installExtension(path.resolve(import.meta.dirname, name));
  const p = await b.newPage();
  const errs = [];
  p.on('pageerror', (x) => errs.push(x.message));
  p.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
  await p.goto(`chrome-extension://${e.id}/popup.html`);
  await sleep(400);
  return { p, errs, id: e.id };
};

// ---- PageMD ----
{
  const { p, errs } = await open('pagemd');
  ok(!!(await p.$('#page')) && !!(await p.$('#sel')) && !!(await p.$('#dl')), 'PageMD popup renders its buttons');
  await p.click('#page');
  await sleep(500);
  ok((await p.$eval('#st', (e) => e.textContent)).length > 0, 'PageMD shows a clear message when the tab cannot be read');
  ok(!errs.length, 'PageMD popup has no console errors', errs.join('|'));
  await p.close();
}

// ---- TimeSlip ----
{
  const { p, errs } = await open('timeslip');
  await p.click('#toggle');
  ok((await p.$eval('#msg', (e) => e.textContent)).includes('project name'), 'TimeSlip refuses to start without a project');
  await p.type('#project', 'Acme site');
  await p.type('#rate', '40');
  await p.click('#toggle');
  await sleep(2200);
  ok((await p.$eval('#toggle', (e) => e.textContent)) === 'Stop timer', 'TimeSlip timer starts');
  const clk = await p.$eval('#clock', (e) => e.textContent);
  ok(/^0:00:0[1-9]$/.test(clk), 'TimeSlip clock is ticking', clk);
  ok(await p.$eval('#project', (e) => e.disabled), 'project locked while running');
  await p.reload();
  await sleep(500);
  ok((await p.$eval('#toggle', (e) => e.textContent)) === 'Stop timer' && (await p.$eval('#project', (e) => e.value)) === 'Acme site', 'running timer survives closing and reopening the popup');
  await p.click('#toggle');
  await sleep(300);
  ok((await p.$$('#list tr')).length === 1, 'stopping creates one entry');
  ok((await p.$eval('#byp', (e) => e.textContent)).includes('Acme site'), 'weekly breakdown lists the project');
  ok((await p.$eval('#today', (e) => e.textContent)) !== '0:00:00', 'today total updated');
  await p.$eval('#project', (e) => { e.value = ''; });
  await p.type('#project', 'Acme site');
  ok((await p.$eval('#rate', (e) => e.value)) === '40', 'hourly rate is remembered per project');
  await p.click('#list .x');
  await sleep(300);
  ok((await p.$$('#list tr')).length === 0, 'deleting an entry works');
  ok(!errs.length, 'TimeSlip popup has no console errors', errs.join('|'));
  await p.close();
}

// ---- ZoneSnap ----
{
  const { p, errs } = await open('zonesnap');
  ok((await p.$$('#res tr')).length === 5, 'ZoneSnap shows the 5 default zones');
  await p.$eval('#from', (e) => { e.value = 'America/New_York'; e.dispatchEvent(new Event('input')); });
  await p.$eval('#date', (e) => { e.value = '2026-12-26'; e.dispatchEvent(new Event('input')); });
  await p.$eval('#time', (e) => { e.value = ''; });
  await p.type('#time', '3pm');
  await sleep(250);
  const txt = await p.$eval('#res', (e) => e.textContent);
  ok(txt.includes('London') && txt.includes('8:00 PM'), '3pm New York shows 8:00 PM in London', txt);
  ok(txt.includes('Los Angeles') && txt.includes('12:00 PM'), 'and 12:00 PM in Los Angeles');
  await p.$eval('#time', (e) => { e.value = ''; });
  await p.type('#time', 'nonsense');
  await sleep(200);
  ok((await p.$eval('#msg', (e) => e.textContent)).includes('not understood'), 'bad time shows a helpful message');
  await p.$eval('#time', (e) => { e.value = ''; });
  await p.type('#time', '11pm');
  await sleep(200);
  ok((await p.$eval('#res', (e) => e.textContent)).includes('next day'), 'day change is flagged');
  await p.select('#add', 'Asia/Karachi');
  await p.click('#addb');
  await sleep(200);
  ok((await p.$$('#res tr')).length === 6, 'adding a zone works');
  await p.reload();
  await sleep(500);
  ok((await p.$$('#res tr')).length === 6 && (await p.$eval('#from', (e) => e.value)) === 'America/New_York', 'zones and source zone persist');
  await p.click('#res .x');
  await sleep(200);
  ok((await p.$$('#res tr')).length === 5, 'removing a zone works');
  ok(!errs.length, 'ZoneSnap popup has no console errors', errs.join('|'));
  await p.close();
}

await b.close();
console.log(`\n${which}: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
