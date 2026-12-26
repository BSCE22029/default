// Renders icons/16,48,128.png for the new extensions from inline SVG using headless Chrome.
import puppeteer from 'puppeteer-core';
import fs from 'fs';
import path from 'path';
const root = path.resolve(import.meta.dirname, '..');
const svgs = {
  pickcolor: (g) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#8b5cf6"/><stop offset="1" stop-color="#6d28d9"/></linearGradient></defs><rect width="128" height="128" rx="28" fill="url(#g)"/><circle cx="64" cy="64" r="34" fill="none" stroke="#fff" stroke-width="12"/><path d="M64 30 A34 34 0 0 1 98 64" stroke="#fde047" stroke-width="12" fill="none"/><path d="M98 64 A34 34 0 0 1 64 98" stroke="#34d399" stroke-width="12" fill="none"/><path d="M64 98 A34 34 0 0 1 30 64" stroke="#f472b6" stroke-width="12" fill="none"/><circle cx="64" cy="64" r="10" fill="#fff"/></svg>`,
  tabstash: () => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#3b82f6"/><stop offset="1" stop-color="#1d4ed8"/></linearGradient></defs><rect width="128" height="128" rx="28" fill="url(#g)"/><rect x="26" y="28" width="76" height="20" rx="7" fill="#fff" opacity=".55"/><rect x="26" y="54" width="76" height="20" rx="7" fill="#fff" opacity=".8"/><rect x="26" y="80" width="76" height="20" rx="7" fill="#fff"/></svg>`,
  focusguard: () => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fb923c"/><stop offset="1" stop-color="#c2410c"/></linearGradient></defs><rect width="128" height="128" rx="28" fill="url(#g)"/><circle cx="64" cy="64" r="38" fill="none" stroke="#fff" stroke-width="10"/><circle cx="64" cy="64" r="20" fill="none" stroke="#fff" stroke-width="10" opacity=".8"/><circle cx="64" cy="64" r="7" fill="#fff"/></svg>`
};
const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--no-sandbox'] });
const p = await b.newPage();
for (const [name, mk] of Object.entries(svgs)) {
  const dir = path.join(root, name, 'icons'); fs.mkdirSync(dir, { recursive: true });
  for (const size of [16, 48, 128]) {
    await p.setViewport({ width: size, height: size, deviceScaleFactor: 1 });
    await p.setContent(`<style>html,body{margin:0;background:transparent}svg{width:${size}px;height:${size}px;display:block}</style>${mk()}`);
    await p.screenshot({ path: path.join(dir, `${size}.png`), omitBackground: true });
  }
  console.log('icons', name);
}
await b.close();
