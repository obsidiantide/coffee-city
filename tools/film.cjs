// node tools/film.cjs <out.mp4> [url] — steps the page's clock and encodes JPEG frames once
const { chromium } = require('playwright');
const { spawn } = require('child_process');
const [out = 'walkthrough.mp4', url = 'http://localhost:4317/site.html'] = process.argv.slice(2);
const FPS = 24, ease = (x) => x * x * (3 - 2 * x), lerp = (a, b, k) => a + (b - a) * k;
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 1512, height: 945 } });
  await p.goto(url + '?capture'); await p.waitForSelector('html[data-ready]');
  const { STEP, total } = await p.evaluate(() => window.__step);
  const ff = spawn('ffmpeg', ['-loglevel', 'error', '-y', '-f', 'image2pipe', '-framerate', FPS, '-i', '-', '-vf', 'pad=1512:946:0:0', '-c:v', 'libx264', '-crf', '23', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', out], { stdio: ['pipe', 'inherit', 'inherit'] });
  let frame = 0, at = 0;
  async function run(seconds, to, opts = () => ({})) {
    const from = at, n = Math.round(seconds * FPS);
    for (let i = 1; i <= n; i++, frame++) {
      const k = i / n, unit = lerp(from, to, k);
      await p.evaluate(([pr, t, o]) => window.__seek(pr, t, o), [unit / total, frame / FPS, opts(k)]);
      const jpg = await p.screenshot({ type: 'jpeg', quality: 88 });
      if (!ff.stdin.write(jpg)) await new Promise((r) => ff.stdin.once('drain', r));
    }
    at = to;
  }
  const S = (i, t) => i * STEP + t;
  await run(3, 0, (k) => ({ mouse: { x: lerp(-.7, .5, ease(k)), y: Math.sin(k * 6.28) * .35 + .1 } }));
  await run(1.5, 2.4, () => ({ mouse: { x: 0, y: 0 } }));
  await run(7, S(1, 3));
  await run(7, S(2, 3));
  await run(3.5, S(3, 1.9));
  await run(2, S(3, 2), (k) => ({ spin: ease(k) * Math.PI * 2 }));
  await run(2.5, S(3, 2.2), (k) => ({ spin: 0, drink: 'lemonade', fill: ease(Math.min(1, k * 1.5)) }));
  await run(1.8, S(3, 2.4), (k) => ({ drink: 'lemonade', fill: 1, sweet: ease(Math.min(1, k * 2)) }));
  await run(9, S(4, 3), () => ({ drink: 'coffee', sweet: 0 }));
  await run(5, S(5, 3));
  ff.stdin.end(); await new Promise((r) => ff.on('close', r)); await b.close();
  console.log('frames', frame);
})();
