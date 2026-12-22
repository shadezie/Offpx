/**
 * Build a side-by-side dev copy of the extension.
 *
 *   npm run dev      # writes ./dev/
 *
 * The published extension and an unpacked folder get different extension IDs,
 * so Chrome treats them as two unrelated extensions: both can be installed at
 * once, and they do not share storage. What they would share is a name, an
 * icon and a keyboard shortcut, which makes it impossible to tell which one
 * you just triggered. This copy renames itself, draws the mark's drawer in Ash
 * instead of Stray, and takes Alt+Shift+D so the published build keeps
 * Alt+Shift+I. Recolouring the drawer breaks the brand rules on purpose: it
 * marks a build that must never be mistaken for the real one.
 *
 * Nothing here touches the shipped manifest or the committed icons, so a dev
 * value can never leak into a store release. ./dev/ is gitignored; load it
 * with chrome://extensions -> Load unpacked.
 */
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(HERE, '..');
const OUT = path.join(ROOT, 'dev');

const STRAY = '#FF5436';
const DEV = '#A3A39C'; // Ash: the same mark, with its one colour taken away

fs.rmSync(OUT, { recursive: true, force: true });
fs.cpSync(path.join(ROOT, 'src'), path.join(OUT, 'src'), { recursive: true });

// ---- manifest ------------------------------------------------------------
const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'manifest.json'), 'utf8'));
manifest.name = 'Offpx-dev';
manifest.description = `LOCAL DEV BUILD. ${manifest.description}`;
manifest.action.default_title = 'Offpx-dev: inspect this page (Alt+Shift+D)';
manifest.commands._execute_action.suggested_key = { default: 'Alt+Shift+D', mac: 'Alt+Shift+D' };
manifest.commands._execute_action.description = 'Toggle Offpx-dev inspect mode';
fs.writeFileSync(path.join(OUT, 'manifest.json'), JSON.stringify(manifest, null, 2));

// ---- icons ---------------------------------------------------------------
// The shipped icons, pixel for pixel, with the drawer moved from Stray to Ash.
const browser = await chromium.launch({ headless: true, channel: 'chromium' });
const page = await browser.newPage();
for (const size of [16, 20, 24, 32, 48, 128]) {
  const file = path.join(OUT, `src/icons/icon-${size}.png`);
  const url = await page.evaluate(
    async ([src, from, to]) => {
      const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
      const [a, b] = [rgb(from), rgb(to)];
      const img = new Image();
      img.src = src;
      await img.decode();
      const canvas = Object.assign(document.createElement('canvas'), { width: img.width, height: img.height });
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0);
      const data = ctx.getImageData(0, 0, img.width, img.height);
      for (let i = 0; i < data.data.length; i += 4) {
        // How much of this pixel is Stray: the only colour here that is not grey.
        const part = Math.min(1, Math.max(0, (data.data[i] - data.data[i + 2] - 5) / (a[0] - a[2] - 5)));
        for (let c = 0; c < 3; c += 1) data.data[i + c] += part * (b[c] - a[c]);
      }
      ctx.putImageData(data, 0, 0);
      return canvas.toDataURL('image/png');
    },
    [`data:image/png;base64,${fs.readFileSync(file).toString('base64')}`, STRAY, DEV]
  );
  fs.writeFileSync(file, Buffer.from(url.split(',')[1], 'base64'));
}
await browser.close();

console.log(`dev/  ->  "${manifest.name}", Ash drawer, Alt+Shift+D`);
console.log('Load it once via chrome://extensions -> Load unpacked -> select dev/');
console.log('After that, re-run this and hit Reload on the card to pick up changes.');
