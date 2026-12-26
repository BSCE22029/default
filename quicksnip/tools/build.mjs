// Builds store-ready zips: dist/quicksnip-chrome.zip, -edge.zip, -firefox.zip
import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';

const root = path.resolve(import.meta.dirname, '..');
const dist = path.join(root, 'dist');
const FILES = ['lib.js', 'content.js', 'config.js', 'popup.html', 'popup.css', 'popup.js', 'icons'];
const base = JSON.parse(fs.readFileSync(path.join(root, 'manifest.json'), 'utf8'));

const targets = {
  chrome: (m) => m,
  edge: (m) => m, // Edge runs Chrome MV3 extensions unchanged
  firefox: (m) => ({
    ...m,
    name: 'QuickSnip - Text Expander',
    browser_specific_settings: {
      gecko: {
        id: 'quicksnip@atronm.com',
        strict_min_version: '142.0',
        data_collection_permissions: { required: ['none'] }
      }
    }
  })
};

fs.rmSync(dist, { recursive: true, force: true });
for (const [name, tf] of Object.entries(targets)) {
  const dir = path.join(dist, name);
  fs.mkdirSync(dir, { recursive: true });
  for (const f of FILES) fs.cpSync(path.join(root, f), path.join(dir, f), { recursive: true });
  fs.writeFileSync(path.join(dir, 'manifest.json'), JSON.stringify(tf(structuredClone(base)), null, 2));
  const zip = path.join(dist, `quicksnip-${name}.zip`);
  execFileSync('powershell', ['-NoProfile', '-Command',
    `Compress-Archive -Path '${dir}\\*' -DestinationPath '${zip}' -Force`]);
  console.log(name, fs.statSync(zip).size, 'bytes');
}
