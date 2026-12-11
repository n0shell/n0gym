// Captures authentic screenshots + screen recordings of the live N0GYM app.
// Usage: node scripts/capture.js [baseUrl]
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const buildSeed = require('./seed-data');
const BASE = process.argv[2] || 'https://n0gym.n0shell.es/';
const OUT = path.join(__dirname, '..', 'assets', 'screenshots');
const VID = path.join(__dirname, '..', 'assets', 'recordings');
fs.mkdirSync(OUT, { recursive: true }); fs.mkdirSync(VID, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function seed(page) {
  await page.goto(BASE, { waitUntil: 'networkidle' });
  await page.evaluate(() => localStorage.setItem('n0gym.lang', 'es'));
  const data = buildSeed(Date.now());
  await page.waitForFunction(() => window.Forge && Forge.db && Forge.db.replaceAll);
  await page.evaluate(d => Forge.db.replaceAll(d), data);
  await page.reload({ waitUntil: 'networkidle' });
  await sleep(800);
}
async function go(page, hash, wait = 700) {
  await page.evaluate(h => { location.hash = h; }, hash);
  await sleep(wait);
}

(async () => {
  const browser = await chromium.launch();
  // ---- Phone screenshots
  const phone = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, locale: 'es-ES', isMobile: true, hasTouch: true });
  let p = await phone.newPage();
  await seed(p);
  const shots = [['home', '#/'], ['routines', '#/routines'], ['routine', '#/routine/r-push'], ['exercises', '#/exercises'],
    ['exercise-bench', '#/exercise/ex-bench'], ['exercise-squat', '#/exercise/ex-squat'], ['history', '#/history'],
    ['history-detail', '#/history/s-27'], ['plates', '#/plates'], ['settings', '#/settings']];
  for (const [name, h] of shots) {
    await go(p, h, 900);
    await p.screenshot({ path: `${OUT}/phone-${name}.png` });
    // full-page capture with the fixed bottom nav hidden (capture-time CSS only; app untouched) — the
    // compositor re-adds the real nav from the viewport capture, so it never appears twice.
    const st = await p.addStyleTag({ content: '.nav{visibility:hidden!important}' });
    await p.screenshot({ path: `${OUT}/phone-${name}-full.png`, fullPage: true });
    await st.evaluate(e => e.remove());
  }
  // start a workout from today's suggestion
  await go(p, '#/');
  const btn = p.locator('button, a').filter({ hasText: /Empezar|Entrenar|Iniciar|Comenzar/i }).first();
  if (await btn.count()) { await btn.click(); await sleep(1000); await p.screenshot({ path: `${OUT}/phone-workout.png` }); await p.screenshot({ path: `${OUT}/phone-workout-full.png`, fullPage: true }); }
  await phone.close();

  // ---- Desktop screenshots
  const desk = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2, locale: 'es-ES' });
  p = await desk.newPage();
  await seed(p);
  for (const [name, h] of [['home', '#/'], ['exercise-bench', '#/exercise/ex-bench'], ['history', '#/history'], ['routines', '#/routines']]) {
    await go(p, h, 900); await p.screenshot({ path: `${OUT}/desktop-${name}.png` });
  }
  await desk.close();

  // ---- Phone screen recording (real navigation)
  const rec = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, locale: 'es-ES', isMobile: true, hasTouch: true,
    recordVideo: { dir: VID, size: { width: 390, height: 844 } } });
  p = await rec.newPage();
  await seed(p);
  const flow = [['#/', 1800], ['#/routines', 1600], ['#/routine/r-push', 1800], ['#/', 1200], ['#/exercise/ex-bench', 2200], ['#/history', 1600], ['#/history/s-27', 1600], ['#/plates', 1800]];
  for (const [h, w] of flow) { await go(p, h, 300); await p.mouse.wheel(0, 300); await sleep(w / 2); await p.mouse.wheel(0, -300); await sleep(w / 2); }
  const v = p.video(); await rec.close();
  fs.renameSync(await v.path(), path.join(VID, 'phone-walkthrough.webm'));
  await browser.close();
  console.log('done');
})();
