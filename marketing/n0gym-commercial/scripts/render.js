// Frame-accurate renderer: drives scenes/index.html in headless Chromium, captures every frame and pipes it to FFmpeg.
// Usage: node scripts/render.js <cut> <w> <h> <out.mp4|stills> [fps] [t0] [t1] [--times=1,2,3]
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path'), { spawn } = require('child_process');
const ROOT = path.join(__dirname, '..');
const [cut = 'main', w = '1920', h = '1080', out = 'renders/test.mp4', fps = '30', a, b] = process.argv.slice(2).filter(x => !x.startsWith('--'));
const timesArg = (process.argv.find(x => x.startsWith('--times=')) || '').slice(8);
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.png': 'image/png', '.svg': 'image/svg+xml', '.json': 'application/json' };

const server = http.createServer((req, res) => {
  const p = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]));
  if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(res);
});

(async () => {
  await new Promise(r => server.listen(0, r));
  const port = server.address().port;
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: 1 });
  page.on('pageerror', e => console.error('PAGE ERROR', e.message));
  page.on('console', m => { if (m.type() === 'error') console.error('console:', m.text()); });
  await page.goto(`http://localhost:${port}/scenes/index.html?cut=${cut}&w=${w}&h=${h}`);
  await page.waitForFunction(() => window.READY === true, null, { timeout: 120000 });
  const dur = await page.evaluate(() => window.CUT_DURATION);
  const F = +fps;
  if (out === 'stills') {
    const times = timesArg.split(',').map(Number);
    fs.mkdirSync(path.join(ROOT, 'renders/stills'), { recursive: true });
    for (const t of times) {
      await page.evaluate(t => window.renderFrame(t), t);
      const f = path.join(ROOT, `renders/stills/${cut}-${w}x${h}-${t.toFixed(2)}.png`);
      await page.screenshot({ path: f }); console.log(f);
    }
  } else {
    const t0 = a ? +a : 0, t1 = b ? +b : dur;
    const n = Math.round((t1 - t0) * F);
    const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(F), '-c:v', 'mjpeg', '-i', '-',
      '-c:v', 'libx264', '-preset', 'slow', '-crf', '16', '-pix_fmt', 'yuv420p', '-r', String(F), '-movflags', '+faststart', path.join(ROOT, out)], { stdio: ['pipe', 'inherit', 'inherit'] });
    const start = Date.now();
    for (let i = 0; i < n; i++) {
      const t = t0 + i / F;
      await page.evaluate(t => window.renderFrame(t), t);
      const buf = await page.screenshot({ type: 'jpeg', quality: 95 });
      if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r));
      if (i % 60 === 0) console.log(`${cut} ${w}x${h} frame ${i}/${n}  ${((Date.now() - start) / 1000).toFixed(0)}s`);
    }
    ff.stdin.end(); await new Promise(r => ff.on('close', r));
  }
  await browser.close(); server.close();
})();
