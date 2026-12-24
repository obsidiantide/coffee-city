// node tools/check.cjs [url] — real scrolling and clicks, in a small window so it also runs without a graphics card
const { chromium } = require('playwright');
const base = process.argv[2] || 'http://localhost:4317/';
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const errors = [];
  const p = await b.newPage({ viewport: { width: 640, height: 400 } });
  p.on('pageerror', (e) => errors.push(e.message)); p.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  p.on('requestfailed', (r) => errors.push('failed ' + r.url())); p.on('response', (r) => r.status() >= 400 && errors.push(r.status() + ' ' + r.url()));
  await p.goto(base + '?fps'); await p.waitForSelector('html[data-ready]:not(.loading)');
  const current = () => p.evaluate(() => [...document.querySelectorAll('nav button')].findIndex((x) => x.hasAttribute('aria-current')) + 1);
  const meter = () => p.evaluate(() => document.getElementById('fps')?.textContent);
  await p.waitForTimeout(3000); console.log('start', await meter());
  for (let i = 1; i <= 6; i++) { const n = i % 6; await p.click(`nav button[data-go="${n}"]`); await p.waitForTimeout(3500); console.log('nav', n + 1, '->', await current(), '|', await meter()); }
  await p.click('nav button[data-go="3"]'); await p.waitForTimeout(3000);
  await p.click('[data-drink="lemonade"]'); await p.check('#sweet'); await p.click('#sugar'); await p.click('#sugar'); await p.waitForTimeout(2000);
  console.log('order', decodeURIComponent(await p.getAttribute('#order', 'href')));
  await p.mouse.click(420, 330); await p.waitForTimeout(600); await p.screenshot({ path: '/tmp/burst.jpg', type: 'jpeg' });
  const y0 = await p.evaluate(() => scrollY); await p.mouse.wheel(0, 100); await p.waitForTimeout(100); const y1 = await p.evaluate(() => scrollY); await p.waitForTimeout(2500);
  console.log('one wheel notch', y0, y1, await p.evaluate(() => scrollY));
  await p.evaluate(() => window.scrollTo(0, 0)); await p.waitForTimeout(500);
  await p.mouse.move(420, 130); await p.mouse.down(); await p.mouse.move(300, 150, { steps: 6 }); await p.waitForTimeout(700); await p.screenshot({ path: '/tmp/drag.jpg', type: 'jpeg' }); await p.mouse.up();
  await p.mouse.wheel(0, 99999); await p.waitForTimeout(14000); console.log('wheel to end ->', await current());
  await p.setViewportSize({ width: 700, height: 330 }); await p.waitForTimeout(1500); await p.screenshot({ path: '/tmp/resized.jpg', type: 'jpeg' });
  await p.goto(base + 'site.html'); await p.waitForTimeout(2500); console.log('old link ->', p.url());
  console.log('errors', errors);
  await b.close();
})();
