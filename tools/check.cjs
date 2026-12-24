// node tools/check.cjs [baseUrl] — real scrolling and clicks, in the demo frame and on the site
const { chromium } = require('playwright');
const base = process.argv[2] || 'http://localhost:4317/';
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const errors = [];
  const open = async (path, viewport) => { const p = await b.newPage({ viewport }); p.on('pageerror', (e) => errors.push(e.message));
    p.on('console', (m) => m.type() === 'error' && errors.push(m.text())); p.on('requestfailed', (r) => errors.push('failed ' + r.url()));
    p.on('response', (r) => r.status() >= 400 && errors.push(r.status() + ' ' + r.url())); await p.goto(base + path); return p; };
  const p = await open('site.html', { width: 1512, height: 945 });
  await p.waitForSelector('html[data-ready]');
  const current = () => p.evaluate(() => [...document.querySelectorAll('nav button')].findIndex((x) => x.hasAttribute('aria-current')));
  for (let i = 1; i <= 6; i++) { const n = i % 6; await p.click(`nav button[data-go="${n}"]`); await p.waitForTimeout(3500); console.log('nav', n + 1, '->', current && (await current()) + 1); }
  await p.click('nav button[data-go="3"]'); await p.waitForTimeout(3500);
  await p.click('[data-drink="lemonade"]'); await p.check('#sweet'); await p.waitForTimeout(2200);
  console.log('order', decodeURIComponent(await p.getAttribute('#order', 'href')));
  await p.mouse.move(900, 450); await p.mouse.down(); await p.mouse.move(1150, 450, { steps: 8 }); await p.mouse.up(); await p.waitForTimeout(1200);
  await p.screenshot({ path: '/tmp/drag.jpg', type: 'jpeg' });
  await p.mouse.wheel(0, 99999); await p.waitForTimeout(3000); console.log('after wheel to end ->', (await current()) + 1);
  console.log('links', await p.$$eval('a[href]', (a) => [...new Set(a.map((x) => x.getAttribute('href')))]));
  const d = await open('index.html', { width: 1280, height: 720 });
  await d.waitForTimeout(5000);
  console.log('demo box', await d.evaluate(() => { const r = document.getElementById('box').getBoundingClientRect(); return [r.x, r.y, r.width, r.height].map(Math.round); }));
  await d.screenshot({ path: '/tmp/demo.jpg', type: 'jpeg' });
  console.log('errors', errors);
  await b.close();
})();
