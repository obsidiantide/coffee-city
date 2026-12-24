// node tools/smooth.cjs <url> [ms between notches] — steady mouse wheel in a real browser; how even is the motion?
// WebGL draws are skipped so a machine without a graphics card still ticks at full rate.
const { chromium } = require('playwright');
const [url = 'http://localhost:4317/', gap = '250'] = process.argv.slice(2);
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 1512, height: 945 } });
  await p.addInitScript(() => { for (const k of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) WebGL2RenderingContext.prototype[k] = () => {};
    const ext = WebGL2RenderingContext.prototype.getExtension; WebGL2RenderingContext.prototype.getExtension = function (n) { return n === 'WEBGL_multi_draw' ? { multiDrawElementsWEBGL() {}, multiDrawArraysWEBGL() {} } : ext.call(this, n); }; });
  await p.goto(url + '?fps'); await p.waitForSelector('html[data-ready]:not(.loading)', { timeout: 40000 });
  await p.evaluate(() => { window.__probe = []; const max = document.documentElement.scrollHeight - innerHeight;
    (function f(t) { window.__probe.push([t, window.__log ? window.__log.at(-1)[1] : scrollY / max * 28.6]); requestAnimationFrame(f); })(performance.now()); });
  await p.mouse.move(400, 880);
  const t0 = Date.now(); let n = 0; while (Date.now() - t0 < 14000) { p.mouse.wheel(0, 100); n++; await p.waitForTimeout(+gap); }
  const log = await p.evaluate(() => window.__probe); const v = [];
  for (let i = 1; i < log.length; i++) { const dt = log[i][0] - log[i - 1][0]; if (dt > 0) v.push([log[i][0], (log[i][1] - log[i - 1][1]) / dt * 1000, dt, log[i][1]]); }
  const inHold = v.filter((x) => x[0] > v[0][0] + 1500 && x[3] > 5.2); // after the start
  const s = inHold.map((x) => x[1]).sort((a, c) => a - c), q = (k) => s[Math.floor(k * (s.length - 1))], avg = s.reduce((a, c) => a + c) / s.length;
  console.log(url, `gap ${gap}ms`, 'frames', v.length, 'median frame ms', v.map((x) => x[2]).sort((a, c) => a - c)[v.length >> 1].toFixed(1), '| speed: average', avg.toFixed(2), 'p5', q(.05).toFixed(2), 'p95', q(.95).toFixed(2), '| near-stopped frames', Math.round(100 * s.filter((x) => x < avg * .25).length / s.length) + '%');
  await b.close();
})();
