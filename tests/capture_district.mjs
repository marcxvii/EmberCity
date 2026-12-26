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
  '.svg': 'application/svg+xml',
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

async function waitFrames(page, n = 22) {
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

  // Enter Tide District!
  await page.evaluate(() => window.__emberCity.switchScene('district'));
  await page.waitForFunction(() => window.__emberCity.getScene() === 'district', { timeout: 90000 });
  await waitFrames(page, 42);

  // Test real WASD walking + jump physics on Tide Main St!
  await page.evaluate(() => window.__emberCity.resumeWalkAt([0.0, 1.78, 56.0], [0.0, 1.78, -20.0]));
  await waitFrames(page, 6);
  const posStart = await page.evaluate(() => window.__emberCity.getStats().playerPos);
  await page.keyboard.down('KeyW');
  await waitFrames(page, 24);
  await page.keyboard.up('KeyW');
  const posEnd = await page.evaluate(() => window.__emberCity.getStats().playerPos);
  console.log(`WALK_TEST: start=${JSON.stringify(posStart.map((n) => +n.toFixed(2)))} end=${JSON.stringify(posEnd.map((n) => +n.toFixed(2)))}`);

  // Jump test
  await page.evaluate(() => window.__emberCity.jump());
  await waitFrames(page, 8);
  const posAir = await page.evaluate(() => window.__emberCity.getStats().playerPos);
  await waitFrames(page, 24);
  console.log(`JUMP_TEST: peakY=${posAir[1].toFixed(2)}`);

  // Capture ALL 12 Tide District acceptance screenshots!
  const filter = process.env.CAPTURE_ONLY ? process.env.CAPTURE_ONLY.split(',') : null;
  const presets = (await page.evaluate(() => window.__emberCity.districtPresets.map((p) => p.id))).filter(
    (id) => !filter || filter.includes(id),
  );
  for (const id of presets) {
    await page.evaluate((pid) => window.__emberCity.setDistrictPreset(pid), id);
    await waitFrames(page, 26);
    const outPath = path.join(OUT_DIR, `${PREFIX}${id}.png`);
    await page.screenshot({ path: outPath });
    const stats = await page.evaluate(() => window.__emberCity.getStats());
    const mem = await page.evaluate(() => window.__emberCity.getMemoryInfo());
    console.log(`[CAPTURED] ${PREFIX}${id}.png (${WIDTH}x${HEIGHT}) fps=${stats.fps} draw=${mem.drawCalls} tris=${mem.triangles}`);
  }

  // Capture interactive Master Lin dialogue + purchase test!
  if (!filter || filter.includes('d13_dialogue_ramen')) {
    await page.evaluate(() => {
      window.__emberCity.setDistrictPreset('d03_ramen_stall');
      window.__emberCity.openDistrictDialogue('master_lin', 0);
    });
    await waitFrames(page, 18);
    await page.screenshot({ path: path.join(OUT_DIR, `${PREFIX}d13_dialogue_ramen.png`) });
    const beforeCred = await page.evaluate(() => window.__emberCity.getStats().credits);
    await page.evaluate(() => window.__emberCity.buyDistrictItem('潮汐浓汤拉面', 12));
    await waitFrames(page, 8);
    const afterCred = await page.evaluate(() => window.__emberCity.getStats().credits);
    console.log(`PURCHASE_TEST: credits ${beforeCred} -> ${afterCred}`);
    await page.evaluate(() => window.__emberCity.openDistrictDialogue(null));
  }

  // 10-Switch Stability & Memory Leak Check across Apartment <-> District <-> Cathedral!
  if (!process.env.SKIP_SWITCH_TEST) {
    const seq = ['cathedral', 'district', 'apartment', 'district', 'cathedral', 'district', 'apartment', 'cathedral', 'district', 'apartment'];
    const memSamples = [];
    for (let i = 0; i < seq.length; i++) {
      const target = seq[i];
      await page.evaluate((t) => window.__emberCity.switchScene(t), target);
      await page.waitForFunction((t) => window.__emberCity.getScene() === t, target, { timeout: 90000 });
      await waitFrames(page, 14);
      const mem = await page.evaluate(() => window.__emberCity.getMemoryInfo());
      memSamples.push({ step: i + 1, scene: target, ...mem });
    }
    console.log('SWITCH_TEST_10X:', JSON.stringify(memSamples));
  }

  console.log(`CONSOLE_ERRORS=${consoleErrors.length}`);
  if (consoleErrors.length) consoleErrors.slice(0, 25).forEach((e) => console.log('  ERR:', e));

  await browser.close();
  server.close();
}

run().catch((e) => {
  console.error(e);
  process.exit(1);
});
