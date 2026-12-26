// Builds dist/<ext>/{chrome,edge,firefox} folders and zips for every extension in this folder.
import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';

const root = import.meta.dirname;
const dist = path.join(root, 'dist');
const exts = { pagemd: 'PageMD', timeslip: 'TimeSlip', zonesnap: 'ZoneSnap', pickcolor: 'PickColor', tabstash: 'TabStash', focusguard: 'FocusGuard' };
// Firefox add-on names are limited to 45 characters.
const ffName = { pickcolor: 'PickColor - Eyedropper and Contrast Checker', tabstash: 'TabStash - Save Tabs, Close Duplicates', focusguard: 'FocusGuard - Site Blocker and Pomodoro' };
const skip = new Set(['test', 'node_modules']);

fs.mkdirSync(dist, { recursive: true });
for (const [dir, short] of Object.entries(exts)) {
  const src = path.join(root, dir);
  const base = JSON.parse(fs.readFileSync(path.join(src, 'manifest.json'), 'utf8'));
  const variants = {
    chrome: (m) => m,
    edge: (m) => m,
    firefox: (m) => ({
      ...m,
      name: ffName[dir] || (short + ' - ' + m.name.split(' - ')[1]).slice(0, 45),
      // Firefox MV3 uses background scripts instead of a service worker.
      ...(m.background ? { background: { scripts: ['lib.js', m.background.service_worker] } } : {}),
      browser_specific_settings: {
        gecko: { id: `${dir}@atronm.com`, strict_min_version: '142.0', data_collection_permissions: { required: ['none'] } }
      }
    })
  };
  for (const [name, tf] of Object.entries(variants)) {
    const out = path.join(dist, dir, name);
    fs.mkdirSync(out, { recursive: true });
    for (const f of fs.readdirSync(src)) {
      if (skip.has(f) || f === 'manifest.json') continue;
      fs.cpSync(path.join(src, f), path.join(out, f), { recursive: true });
    }
    fs.writeFileSync(path.join(out, 'manifest.json'), JSON.stringify(tf(structuredClone(base)), null, 2));
    const zip = path.join(dist, `${dir}-${name}.zip`);
    execFileSync('powershell', ['-NoProfile', '-Command', `Compress-Archive -Path '${out}\\*' -DestinationPath '${zip}' -Force`]);
    console.log(dir, name, fs.statSync(zip).size, 'bytes');
  }
}
