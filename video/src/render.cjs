(async () => {
const { chromium } = require('playwright');
const { spawn } = require('child_process');
const fs = require('fs');
const [mode, ...args] = process.argv.slice(2);
const URL = 'file://' + process.cwd() + '/index.html';
async function openPage(browser) {
  const page = await browser.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
  const errs = [];
  page.on('pageerror', e => errs.push(String(e)));
  page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await page.goto(URL);
  await page.evaluate(() => window.READY);
  if (errs.length) { console.error('PAGE ERRORS', errs); process.exit(1); }
  return page;
}
const browser = await chromium.launch();
if (mode === 'stills') {
  const page = await openPage(browser);
  fs.mkdirSync('stills', { recursive: true });
  for (const t of args) {
    await page.evaluate(t => window.seek(t), +t);
    await page.screenshot({ path: `stills/t${(+t).toFixed(2).padStart(6, '0')}.png` });
  }
} else if (mode === 'sfx') {
  const page = await openPage(browser);
  const data = await page.evaluate(() => ({ sfx: window.SFX, duration: window.DURATION }));
  fs.writeFileSync('sfx_cues.json', JSON.stringify(data, null, 1));
  console.log(data.sfx.length, 'cues');
} else if (mode === 'video') {
  const FPS = 30, workers = +(args[0] || 4);
  const page0 = await openPage(browser);
  const dur = await page0.evaluate(() => window.DURATION); await page0.close();
  const N = Math.round(dur * FPS), per = Math.ceil(N / workers);
  fs.mkdirSync('segs', { recursive: true });
  const t0 = Date.now();
  await Promise.all(Array.from({ length: workers }, async (_, w) => {
    const a = w * per, b = Math.min(N, a + per); if (a >= b) return;
    if (process.env.ONLY && !process.env.ONLY.split(',').includes(String(w))) return;
    const page = await openPage(browser);
    const ff = spawn('ffmpeg', ['-y', '-v', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'png', '-i', '-',
      '-c:v', 'libx264', '-preset', 'medium', '-crf', '15', '-pix_fmt', 'yuv420p', '-threads', '1', `segs/seg${w}.mp4`], { stdio: ['pipe', 'inherit', 'inherit'] });
    for (let f = a; f < b; f++) {
      await page.evaluate(t => window.seek(t), f / FPS);
      const buf = await page.screenshot({ type: 'png' });
      if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r));
      if (w === 0 && f % 60 === 0) console.log(`frame ${f}/${b} ${((Date.now() - t0) / 1000).toFixed(0)}s`);
    }
    ff.stdin.end(); await new Promise(r => ff.on('close', r));
  }));
  fs.writeFileSync('segs/list.txt', Array.from({ length: workers }, (_, w) => `file 'seg${w}.mp4'`).join('\n'));
  console.log('done', ((Date.now() - t0) / 1000).toFixed(0), 's');
}
await browser.close();
})();
