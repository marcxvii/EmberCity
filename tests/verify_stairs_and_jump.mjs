import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

const DIST_DIR = 'E:/01_游戏娱乐/Three/ember-city/dist';
const OUT_DIR = 'E:/01_游戏娱乐/Three/ember-city/tests/screenshots';
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.glb': 'model/gltf-binary',
  '.gltf': 'model/gltf+json',
  '.bin': 'application/octet-stream',
  '.hdr': 'application/octet-stream',
  '.ogg': 'audio/ogg',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.wasm': 'application/wasm',
};

function startServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
      const safePath = path.normalize(urlPath === '/' ? 'index.html' : urlPath.replace(/^\/+/, ''));
      const fullPath = path.join(DIST_DIR, safePath);
      if (!fullPath.startsWith(path.normalize(DIST_DIR)) || !fs.existsSync(fullPath)) {
        res.writeHead(404); res.end('Not found'); return;
      }
      const ext = path.extname(fullPath).toLowerCase();
      res.writeHead(200, {
        'Content-Type': MIME[ext] || 'application/octet-stream',
        'Cross-Origin-Opener-Policy': 'same-origin',
        'Cross-Origin-Embedder-Policy': 'require-corp',
      });
      fs.createReadStream(fullPath).pipe(res);
    });
    server.listen(0, '127.0.0.1', () => resolve({ server, port: server.address().port }));
  });
}

async function waitFrames(page, n = 10) {
  await page.evaluate((count) => new Promise((resolve) => {
    let i = 0;
    const step = () => (++i >= count ? resolve() : requestAnimationFrame(step));
    requestAnimationFrame(step);
  }), n);
}

async function run() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const { server, port } = await startServer();
  const browser = await chromium.launch({
    channel: 'chrome',
    headless: true,
    args: ['--use-gl=angle', '--use-angle=d3d11', '--enable-unsafe-webgpu', '--ignore-gpu-blocklist', '--no-sandbox', '--disable-gpu-sandbox'],
  });
  const errors = [];
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(e.message));

  await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => Boolean(window.__emberCity), { timeout: 60000 });
  await waitFrames(page, 16);
  const enterBtn = page.getByRole('button', { name: '进入公寓' });
  if (await enterBtn.count()) { await enterBtn.click(); await waitFrames(page, 8); }

  // 1. Test Jump inside Apartment!
  const aptStart = await page.evaluate(() => window.__emberCity.getStats().playerPos);
  await page.keyboard.press('Space');
  let aptPeakY = aptStart[1];
  for (let i = 0; i < 45; i++) {
    await waitFrames(page, 2);
    const p = await page.evaluate(() => window.__emberCity.getStats().playerPos);
    if (p[1] > aptPeakY) aptPeakY = p[1];
  }
  const aptEnd = await page.evaluate(() => window.__emberCity.getStats().playerPos);
  console.log(`APT_JUMP: startY=${aptStart[1].toFixed(3)} peakY=${aptPeakY.toFixed(3)} endY=${aptEnd[1].toFixed(3)} delta=${(aptPeakY - aptStart[1]).toFixed(3)}`);

  // 2. Switch to Cathedral and test Grand Entrance Steps visually + physically!
  await page.evaluate(() => window.__emberCity.switchScene('cathedral'));
  await page.waitForFunction(() => window.__emberCity.getScene() === 'cathedral', { timeout: 90000 });
  await waitFrames(page, 20);

  await page.evaluate(() => window.__emberCity.resumeWalkAt([0, 1.65, 33.5], [0, 3.0, -10.0]));
  await waitFrames(page, 14);
  await page.screenshot({ path: path.join(OUT_DIR, 'verify_steps_clean.png') });

  // Walk straight up ALL 7 Grand Entrance Steps into the Nave!
  await page.keyboard.down('ShiftLeft');
  await page.keyboard.down('KeyW');
  const trace = [];
  for (let i = 0; i < 16; i++) {
    await waitFrames(page, 12);
    const p = await page.evaluate(() => window.__emberCity.getStats().playerPos);
    trace.push([+p[1].toFixed(2), +p[2].toFixed(2)]);
  }
  await page.keyboard.up('KeyW');
  await page.keyboard.up('ShiftLeft');
  console.log('GRAND_STEPS_TRACE (Y,Z):', JSON.stringify(trace));
  await page.screenshot({ path: path.join(OUT_DIR, 'verify_after_steps.png') });

  // 3. Test Jump inside Cathedral!
  const cStart = await page.evaluate(() => window.__emberCity.getStats().playerPos);
  await page.keyboard.press('Space');
  let cPeakY = cStart[1];
  for (let i = 0; i < 55; i++) {
    await waitFrames(page, 2);
    const p = await page.evaluate(() => window.__emberCity.getStats().playerPos);
    if (p[1] > cPeakY) cPeakY = p[1];
  }
  const cEnd = await page.evaluate(() => window.__emberCity.getStats().playerPos);
  console.log(`CATH_JUMP: startY=${cStart[1].toFixed(3)} peakY=${cPeakY.toFixed(3)} endY=${cEnd[1].toFixed(3)} delta=${(cPeakY - cStart[1]).toFixed(3)}`);

  // 4. Test Sanctuary Twin Stairs!
  await page.evaluate(() => window.__emberCity.resumeWalkAt([4.6, 3.05, -39.5], [4.6, 4.4, -52.0]));
  await waitFrames(page, 8);
  await page.keyboard.down('ShiftLeft');
  await page.keyboard.down('KeyW');
  const sTrace = [];
  for (let i = 0; i < 12; i++) {
    await waitFrames(page, 10);
    const p = await page.evaluate(() => window.__emberCity.getStats().playerPos);
    sTrace.push([+p[1].toFixed(2), +p[2].toFixed(2)]);
  }
  await page.keyboard.up('KeyW');
  await page.keyboard.up('ShiftLeft');
  console.log('SANCTUARY_STAIRS_TRACE (Y,Z):', JSON.stringify(sTrace));

  console.log(`CONSOLE_ERRORS=${errors.length}`);
  if (errors.length) errors.forEach((e) => console.log('ERR:', e));
  await browser.close();
  server.close();
}

run().catch((e) => { console.error(e); process.exit(1); });
