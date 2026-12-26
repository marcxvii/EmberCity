import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

const DIST_DIR = 'E:/01_游戏娱乐/Three/ember-city/dist';
const OUT_DIR = 'E:/01_游戏娱乐/Three/ember-city/tests/screenshots';
const WIDTH = Number(process.env.CAPTURE_W || 1600);
const HEIGHT = Number(process.env.CAPTURE_H || 900);
const PREFIX = process.env.CAPTURE_PREFIX || '';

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
  '.mp3': 'audio/mpeg',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.wasm': 'application/wasm',
  '.svg': 'image/svg+xml',
};

function startServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
      const safePath = path.normalize(urlPath === '/' ? 'index.html' : urlPath.replace(/^\/+/, ''));
      const fullPath = path.join(DIST_DIR, safePath);
      if (!fullPath.startsWith(path.normalize(DIST_DIR)) || !fs.existsSync(fullPath)) {
        res.writeHead(404);
        res.end('Not found');
        return;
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

async function waitFrames(page, n = 18) {
  await page.evaluate(
    (count) =>
      new Promise((resolve) => {
        let i = 0;
        const step = () => (++i >= count ? resolve() : requestAnimationFrame(step));
        requestAnimationFrame(step);
      }),
    n,
  );
}

async function run() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const { server, port } = await startServer();
  const browser = await chromium.launch({
    channel: 'chrome',
    headless: true,
    args: [
      '--use-gl=angle',
      '--use-angle=d3d11',
      '--enable-unsafe-webgpu',
      '--ignore-gpu-blocklist',
      '--no-sandbox',
      '--disable-gpu-sandbox',
    ],
  });

  const consoleErrors = [];
  const page = await browser.newPage({ viewport: { width: WIDTH, height: HEIGHT } });
  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  });
  page.on('response', (res) => {
    if (res.status() >= 400) consoleErrors.push(`HTTP ${res.status()} ${res.url()}`);
  });
  page.on('pageerror', (err) => consoleErrors.push(err.message));

  await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => Boolean(window.__emberCity), { timeout: 60000 });
  await waitFrames(page, 20);

  const gpuInfo = await page.evaluate(async () => {
    const adapter = navigator.gpu ? await navigator.gpu.requestAdapter({ powerPreference: 'high-performance' }) : null;
    const info = adapter?.info || {};
    return { backend: window.__emberCity.backend, vendor: info.vendor || 'unknown', arch: info.architecture || 'unknown' };
  });
  console.log('GPU INFO:', JSON.stringify(gpuInfo));

  // Click Enter button
  const enterBtn = page.getByRole('button', { name: '进入公寓' });
  if (await enterBtn.count()) {
    await enterBtn.click();
    await waitFrames(page, 10);
  }

  // 1. Apartment regression check (new matching distant Cathedral silhouette!)
  for (const id of ['06_window_cathedral']) {
    await page.evaluate((pid) => window.__emberCity.setPreset(pid), id);
    await waitFrames(page, 20);
    await page.screenshot({ path: path.join(OUT_DIR, `${PREFIX}reg_${id}.png`) });
    console.log(`[REG] reg_${id}.png`);
  }

  // 2. Switch seamlessly into Cathedral of Sacred Light!
  await page.evaluate(() => window.__emberCity.switchScene('cathedral'));
  await page.waitForFunction(() => window.__emberCity.getScene() === 'cathedral', { timeout: 90000 });
  await waitFrames(page, 36);

  // Test real WASD walking forward on the plaza (collision + movement delta check!)
  const posBefore = await page.evaluate(() => window.__emberCity.getStats().playerPos);
  await page.keyboard.down('KeyW');
  await waitFrames(page, 25);
  await page.keyboard.up('KeyW');
  const posAfter = await page.evaluate(() => window.__emberCity.getStats().playerPos);
  console.log(`WALK_TEST: start=${JSON.stringify(posBefore.map((n) => +n.toFixed(2)))} end=${JSON.stringify(posAfter.map((n) => +n.toFixed(2)))}`);

  // Capture all Cathedral acceptance presets
  const filter = process.env.CAPTURE_ONLY ? process.env.CAPTURE_ONLY.split(',') : null;
  const presets = (await page.evaluate(() => window.__emberCity.cathedralPresets.map((p) => p.id))).filter(
    (id) => !filter || filter.includes(id),
  );
  for (const id of presets) {
    await page.evaluate((pid) => window.__emberCity.setCathedralPreset(pid), id);
    await waitFrames(page, 24);
    const outPath = path.join(OUT_DIR, `${PREFIX}${id}.png`);
    await page.screenshot({ path: outPath });
    const stats = await page.evaluate(() => window.__emberCity.getStats());
    console.log(`[CAPTURED] ${PREFIX}${id}.png (${WIDTH}x${HEIGHT}) fps=${stats.fps}`);
  }

  // Capture interactive Sister Serene dialogue state + light candle check!
  if (!filter || filter.includes('c12_dialogue_ui')) {
    await page.evaluate(() => {
      window.__emberCity.setCathedralPreset('c10_npcs_praying');
      window.__emberCity.openDialogue(0);
    });
    await waitFrames(page, 18);
    await page.screenshot({ path: path.join(OUT_DIR, `${PREFIX}c12_dialogue_ui.png`) });
    console.log(`[CAPTURED] ${PREFIX}c12_dialogue_ui.png`);
  }

  // Test lighting a candle programmatically near candle alcove
  await page.evaluate(() => {
    window.__emberCity.openDialogue(null);
    window.__emberCity.setCathedralPreset('c11_candle_alcove');
  });
  await waitFrames(page, 6);
  const litResult = await page.evaluate(() => window.__emberCity.lightCandle());
  console.log('CANDLE_LIGHT_TEST:', litResult);

  // Test switching back to Apartment cleanly
  await page.evaluate(() => window.__emberCity.switchScene('apartment'));
  await waitFrames(page, 12);
  console.log('SWITCH_BACK_SCENE:', await page.evaluate(() => window.__emberCity.getScene()));

  console.log(`CONSOLE_ERRORS=${consoleErrors.length}`);
  if (consoleErrors.length) consoleErrors.slice(0, 25).forEach((e) => console.log('  ERR:', e));

  await browser.close();
  server.close();
}

run().catch((e) => {
  console.error(e);
  process.exit(1);
});
