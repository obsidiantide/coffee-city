// node tools/stills.cjs <outDir> [url] — stills of all six sections and transitions
const { chromium } = require('playwright');
const [out = 'shots', url = 'http://localhost:4317/site.html'] = process.argv.slice(2);
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 1512, height: 945 } });
  p.on('console', (m) => ['error', 'warning'].includes(m.type()) && console.log('console', m.text()));
  p.on('pageerror', (e) => console.log('pageerror', e.message));
  await p.goto(url + '?capture'); await p.waitForSelector('html[data-ready]', { timeout: 60000 });
  const { STEP, total } = await p.evaluate(() => window.__step);
  const at = (i, t) => (i * STEP + t) / total;
  const shots = [['1', at(0, .2)], ['2a', at(1, 1)], ['2b', at(1, 2.9)], ['3', at(2, 1.5)], ['4', at(3, 2.6)], ['4lemon', at(3, 2.6), { drink: 'lemonade', sweet: 1 }],
    ['5day', at(4, .9), { drink: 'coffee', sweet: 0 }], ['5night', at(4, 2.9)], ['6', at(5, 2.6)], ['wave', at(0, 3.45)], ['contour', at(1, 3.95)]];
  for (const [name, prog, opts] of shots) {
    await p.evaluate(([pr, o]) => window.__seek(pr, 3.2, o || {}), [prog, opts]);
    await p.screenshot({ path: `${out}/${name}.jpg`, type: 'jpeg', quality: 82 });
  }
  await b.close();
})();
