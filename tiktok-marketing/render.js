// Renderiza scene.html quadro a quadro e gera o MP4 final.
// Uso: node render.js preview 1.5 10 20      -> PNGs de conferência em build/preview
//      node render.js full                    -> build/frames + video final
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const ROOT = __dirname;
const TL = JSON.parse(fs.readFileSync(path.join(ROOT, 'build/timeline.json'), 'utf8'));

async function openPage(browser) {
  const page = await browser.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
  await page.addInitScript(`window.TL=${JSON.stringify(TL)};`);
  await page.goto('file://' + path.join(ROOT, 'scene.html'));
  await page.waitForFunction('window.READY===true');
  await page.evaluate(() => document.fonts.ready);
  return page;
}

(async () => {
  const mode = process.argv[2] || 'preview';
  const browser = await chromium.launch();
  if (mode === 'preview') {
    const dir = path.join(ROOT, 'build/preview'); fs.mkdirSync(dir, { recursive: true });
    const page = await openPage(browser);
    for (const ts of process.argv.slice(3).map(Number)) {
      await page.evaluate(t => window.render(t), ts);
      await page.screenshot({ path: path.join(dir, `t${ts.toFixed(2)}.png`) });
    }
  } else {
    const dir = path.join(ROOT, 'build/frames'); fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
    const n = Math.ceil(TL.total * TL.fps), W = 4;
    let done = 0;
    await Promise.all([...Array(W).keys()].map(async w => {
      const page = await openPage(browser);
      // cada worker renderiza um bloco contínuo (o estado das legendas é cacheado)
      const a = Math.floor(n * w / W), b = Math.floor(n * (w + 1) / W);
      for (let f = a; f < b; f++) {
        await page.evaluate(t => window.render(t), f / TL.fps);
        await page.screenshot({ path: path.join(dir, `f${String(f).padStart(5, '0')}.jpg`), type: 'jpeg', quality: 92 });
        if (++done % 150 === 0) console.log(`${done}/${n}`);
      }
    }));
    await browser.close();
    const out = path.join(ROOT, 'marketing-digital-sem-experiencia.mp4');
    execFileSync('ffmpeg', ['-y', '-v', 'error', '-framerate', String(TL.fps), '-i', path.join(dir, 'f%05d.jpg'),
      '-i', path.join(ROOT, 'build/mix.wav'), '-c:v', 'libx264', '-preset', 'slow', '-crf', '18', '-pix_fmt', 'yuv420p',
      '-profile:v', 'high', '-c:a', 'aac', '-b:a', '192k', '-ar', '44100', '-shortest', '-movflags', '+faststart', out], { stdio: 'inherit' });
    console.log('OK', out);
    return;
  }
  await browser.close();
})();
