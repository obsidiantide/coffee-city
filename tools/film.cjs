// node tools/film.cjs <out.mp4> [url] [part/parts] — e.g. 2/3 renders the second third, so parts can run side by side; steps the page's clock and encodes JPEG frames once
const { chromium } = require('playwright');
const { spawn } = require('child_process');
const [out = 'walkthrough.mp4', url = 'http://localhost:4317/', part = '1/1'] = process.argv.slice(2), [nth, parts] = part.split('/').map(Number);
const FPS = 24, ease = (x) => x * x * (3 - 2 * x), lerp = (a, b, k) => a + (b - a) * k;
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 1512, height: 945 } });
  await p.goto(url + '?capture'); await p.waitForSelector('html[data-ready]');
  const { STEP, total } = await p.evaluate(() => window.__step);
  const ff = spawn('ffmpeg', ['-loglevel', 'error', '-y', '-f', 'image2pipe', '-framerate', FPS, '-i', '-', '-vf', 'pad=1512:946:0:0', '-c:v', 'libx264', '-crf', '23', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', out], { stdio: ['pipe', 'inherit', 'inherit'] });
  const all = 42 * FPS, first = Math.round(all * (nth - 1) / parts), last = nth === parts ? Infinity : Math.round(all * nth / parts);
  let frame = 0, at = 0, drink = null;
  async function run(seconds, to, opts = () => ({})) {
    const from = at, n = Math.round(seconds * FPS);
    for (let i = 1; i <= n; i++, frame++) {
      const k = i / n, unit = lerp(from, to, k), o = opts(k); drink = o.drink ?? drink;
      if (frame < first || frame >= last) continue;
      if (frame === first && drink && !o.drink) Object.assign(o, { drink, done: true });
      await p.evaluate(([pr, t, o]) => window.__seek(pr, t, o), [unit / total, frame / FPS, o]);
      const jpg = await p.screenshot({ type: 'jpeg', quality: 88 });
      if (!ff.stdin.write(jpg)) await new Promise((r) => ff.stdin.once('drain', r));
    }
    at = to;
  }
  const S = (i, t) => i * STEP + t;
  await run(2, .4); await run(6, S(1, .4)); await run(3, S(1, 2.3)); await run(4.5, S(2, .4)); await run(3, S(2, 2.3)); await run(4, S(3, .8));
  await run(3.5, S(3, 1.6), (k) => (k < .02 ? { drink: 'lemonade' } : {}));
  await run(4.5, S(4, .2)); await run(5, S(4, 2.5)); await run(4, S(5, .5)); await run(2.5, total);
  ff.stdin.end(); await new Promise((r) => ff.on('close', r)); await b.close();
  console.log('frames', frame);
})();
