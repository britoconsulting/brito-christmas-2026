// Quick look: node scripts/stills.mjs Landscape 6.5 9 12   → out/stills/*.jpg plus a contact sheet
import {bundle} from '@remotion/bundler';
import {openBrowser, renderStill, selectComposition} from '@remotion/renderer';
import {execFileSync} from 'node:child_process';
import {mkdirSync} from 'node:fs';
import path from 'node:path';

const [id, ...times] = process.argv.slice(2);
const browserExecutable = process.env.CHROME || undefined;
const chromiumOptions = {gl: 'swangle'};
const serveUrl = await bundle({entryPoint: path.resolve('src/index.ts')});
const puppeteerInstance = await openBrowser('chrome', {browserExecutable, chromiumOptions});
const composition = await selectComposition({serveUrl, id, puppeteerInstance, chromiumOptions});
mkdirSync('out/stills', {recursive: true});
const files = [];
for (const s of times) {
  const output = `out/stills/${id}-${s}.jpg`;
  const t0 = Date.now();
  await renderStill({composition, serveUrl, output, frame: Math.round(Number(s) * 30), imageFormat: 'jpeg', jpegQuality: 88, puppeteerInstance, chromiumOptions, timeoutInMilliseconds: 120000,
    onBrowserLog: (l) => (l.type === 'error' || /THREE/.test(l.text)) && console.log(l.text.slice(0, 1500))});
  console.log(s, Date.now() - t0, 'ms');
  files.push('-i', output);
}
await puppeteerInstance.close({silent: true});
const n = times.length;
const cols = id === 'Portrait' ? Math.min(n, 5) : Math.min(n, 2);
const w = id === 'Portrait' ? 380 : 960;
const h = id === 'Portrait' ? 676 : 540;
const f = times.map((_, i) => `[${i}]scale=${w}:${h}[s${i}]`).join(';');
const layout = times.map((_, i) => `${(i % cols) * w}_${Math.floor(i / cols) * h}`).join('|');
if (n > 1) execFileSync('ffmpeg', ['-v', 'error', '-y', ...files, '-filter_complex', `${f};${times.map((_, i) => `[s${i}]`).join('')}xstack=inputs=${n}:layout=${layout}:fill=black`, `out/stills/${id}-sheet.jpg`]);
