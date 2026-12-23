// node scripts/render.mjs  → out/Landscape-master.mp4 and out/Portrait-master.mp4
// Software GL runs on one thread per browser, so each film is split into chunks that render in
// separate processes, then get joined and scored. Set CHROME to use a preinstalled Chromium.
import {bundle} from '@remotion/bundler';
import {renderMedia, selectComposition} from '@remotion/renderer';
import {execFileSync, spawn} from 'node:child_process';
import {mkdirSync, writeFileSync} from 'node:fs';
import path from 'node:path';

const CHUNKS = Number(process.env.CHUNKS || 2);
const chromiumOptions = {gl: 'swangle'}; // use 'angle' on a machine with a GPU
const browserExecutable = process.env.CHROME || undefined;
const [mode, serveUrlArg, id, chunk] = process.argv.slice(2);

if (mode === 'chunk') {
  const composition = await selectComposition({serveUrl: serveUrlArg, id, browserExecutable, chromiumOptions});
  const size = composition.durationInFrames / CHUNKS;
  const from = Math.round(size * Number(chunk));
  const to = Math.round(size * (Number(chunk) + 1)) - 1;
  const t0 = Date.now();
  let last = 0;
  await renderMedia({
    composition, serveUrl: serveUrlArg, browserExecutable, chromiumOptions, frameRange: [from, to], muted: true,
    codec: 'h264', crf: 14, x264Preset: 'fast', imageFormat: 'jpeg', jpegQuality: 95, pixelFormat: 'yuv420p',
    concurrency: 2, timeoutInMilliseconds: 180000, outputLocation: `out/${id}-${chunk}.mp4`,
    onProgress: ({renderedFrames: n}) => {
      if (n - last >= 60) { last = n; console.log(id, chunk, `${n}/${to - from + 1}`, `${Math.round((Date.now() - t0) / 1000)}s`); }
    },
  });
} else {
  mkdirSync('out', {recursive: true});
  const serveUrl = await bundle({entryPoint: path.resolve('src/index.ts')});
  const ids = ['Landscape', 'Portrait'];
  const run = (i, c) =>
    new Promise((ok, fail) => spawn(process.execPath, [process.argv[1], 'chunk', serveUrl, i, String(c)], {stdio: 'inherit'}).on('exit', (code) => (code ? fail(new Error(`${i} ${c} failed`)) : ok())));
  await Promise.all(ids.flatMap((i) => Array.from({length: CHUNKS}, (_, c) => run(i, c))));
  for (const i of ids) {
    writeFileSync(`out/${i}.txt`, Array.from({length: CHUNKS}, (_, c) => `file '${i}-${c}.mp4'`).join('\n'));
    execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'concat', '-i', `out/${i}.txt`, '-i', 'public/score.wav', '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '256k', `out/${i}-master.mp4`]);
    console.log(i, 'master done');
  }
}
