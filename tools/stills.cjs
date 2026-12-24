// node tools/stills.cjs <outDir> [url] — stills of all six sections and transitions
const { chromium } = require('playwright');
const [out = 'shots', url = 'http://localhost:4317/'] = process.argv.slice(2);
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 1512, height: 945 } });
  p.on('console', (m) => ['error', 'warning'].includes(m.type()) && console.log('console', m.text()));
  p.on('pageerror', (e) => console.log('pageerror', e.message));
  await p.goto(url + '?capture'); await p.waitForSelector('html[data-ready]', { timeout: 60000 });
  const { STEP, HOLD, total } = await p.evaluate(() => window.__step);
  let last = 0; const only = process.argv[4]?.split(',');
  const shots = [['0', .1], ['0b', HOLD], ['0c', 3.4], ['0d', 4.2], ['0e', 4.7], ['1a', STEP + .5], ['1b', STEP + 2.3], ['1c', STEP + 3.5], ['2a', 2 * STEP + .5], ['2b', 2 * STEP + 2.2], ['2c', 14.1],
    ['3a', 3 * STEP + 1.5], ['3lemon', 3 * STEP + 1.7, { drink: 'lemonade', done: 1 }], ['3c', 19.2, { drink: 'coffee', done: 1 }], ['4a', 4 * STEP + .2], ['4b', 4 * STEP + 1.4], ['4c', 4 * STEP + 2.4], ['5a', 24.8], ['5b', total - .4]];
  for (const [name, t, opts] of shots) {
    if (only && !only.includes(name)) continue;
    await p.evaluate(([pr, o]) => window.__seek(pr, 7.2, o || {}), [t / total, opts]); last = t / total;
    await p.screenshot({ path: `${out}/${name}.jpg`, type: 'jpeg', quality: 82 });
  }
  // a second frame at the same place: the shadow map is ready by then, so this is the usual cost
  await p.evaluate((x) => window.__seek(x, 7.25), last); console.log(JSON.stringify(await p.evaluate(() => window.__world.info())));
  await b.close();
})();
