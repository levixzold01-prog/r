const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
  await p.goto('file://' + process.cwd() + '/index.html'); await p.evaluate(() => window.READY);
  for (const [t, name] of [[2.45, 'capa-gancho'], [55.6, 'capa-marca']]) {
    await p.evaluate(t => { window.seek(t); document.getElementById('cap').style.visibility = 'hidden'; }, t);
    await p.screenshot({ path: name + '.png' });
  }
  await b.close();
})();
