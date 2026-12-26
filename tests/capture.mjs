import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

const DIST_DIR = 'E:/01_游戏娱乐/Three/ember-city/dist';
const OUT_DIR = 'E:/01_游戏娱乐/Three/ember-city/tests/screenshots';
const WIDTH = Number(process.env.CAPTURE_W || 1600);
const HEIGHT = Number(process.env.CAPTURE_H || 900);

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.glb': 'model/gltf-binary',
  '.gltf': 'model/gltf+json',
  '.bin': 'application/octet-stream',
  '.hdr': 'application/octet-stream',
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

async function waitFrames(page, n = 12) {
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

  // Wait for GPU shaders & textures to stabilize
  await waitFrames(page, 24);

  // Measure WebGPU adapter + live FPS
  const gpuInfo = await page.evaluate(async () => {
    const adapter = navigator.gpu ? await navigator.gpu.requestAdapter({ powerPreference: 'high-performance' }) : null;
    const info = adapter?.info || {};
    return {
      backend: window.__emberCity.backend,
      vendor: info.vendor || 'unknown',
      arch: info.architecture || 'unknown',
      stats: window.__emberCity.getStats(),
    };
  });
  console.log('GPU INFO:', JSON.stringify(gpuInfo));

  // Click Enter button cleanly if visible
  const enterBtn = page.getByRole('button', { name: '进入公寓' });
  if (await enterBtn.count()) {
    await enterBtn.click();
    await waitFrames(page, 8);
  }

  // Capture all preset views (or filtered list)
  const filter = process.env.CAPTURE_ONLY ? process.env.CAPTURE_ONLY.split(',') : null;
  const prefix = process.env.CAPTURE_PREFIX || '';
  const presets = (await page.evaluate(() => window.__emberCity.presets.map((p) => p.id))).filter(
    (id) => !filter || filter.includes(id),
  );
  for (const id of presets) {
    await page.evaluate((pid) => window.__emberCity.setPreset(pid), id);
    await waitFrames(page, 24);
    const outPath = path.join(OUT_DIR, `${prefix}${id}.png`);
    await page.screenshot({ path: outPath });
    const stats = await page.evaluate(() => window.__emberCity.getStats());
    console.log(`[CAPTURED] ${prefix}${id}.png (${WIDTH}x${HEIGHT}) fps=${stats.fps}`);
  }

  // Print console errors if any
  console.log(`CONSOLE_ERRORS=${consoleErrors.length}`);
  if (consoleErrors.length) consoleErrors.slice(0, 20).forEach((e) => console.log('  ERR:', e));

  await browser.close();
  server.close();
}

run().catch((e) => {
  console.error(e);
  process.exit(1);
});
