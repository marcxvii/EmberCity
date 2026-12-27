import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

const DIST_DIR = path.resolve('dist');
const WIDTH = Number(process.env.PERF_W || 2560);
const HEIGHT = Number(process.env.PERF_H || 1440);
const ANGLE = process.env.PERF_ANGLE || 'd3d11';
const LABEL = process.env.PERF_LABEL || 'baseline';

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
  '.svg': 'image/svg+xml',
};

function startServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
      const safePath = path.normalize(urlPath === '/' ? 'index.html' : urlPath.replace(/^\/+/, ''));
      const fullPath = path.join(DIST_DIR, safePath);
      if (!fullPath.startsWith(DIST_DIR) || !fs.existsSync(fullPath)) {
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

function summarize(times) {
  if (!times.length) return {};
  const sorted = [...times].sort((a, b) => a - b);
  const sum = times.reduce((a, b) => a + b, 0);
  const avg = sum / times.length;
  const p50 = sorted[Math.floor(sorted.length * 0.5)];
  const p95 = sorted[Math.floor(sorted.length * 0.95)];
  const p99 = sorted[Math.floor(sorted.length * 0.99)];
  const max = sorted[sorted.length - 1];
  const min = sorted[0];
  const worst1PctCount = Math.max(1, Math.ceil(sorted.length * 0.01));
  const worst1Pct = sorted.slice(sorted.length - worst1PctCount);
  const avgWorst1Pct = worst1Pct.reduce((a, b) => a + b, 0) / worst1Pct.length;
  const over20 = times.filter((t) => t > 20).length;
  const over33 = times.filter((t) => t > 33.33).length;
  const over50 = times.filter((t) => t > 50).length;
  return {
    frames: times.length,
    avgMs: +avg.toFixed(2),
    avgFps: +(1000 / avg).toFixed(1),
    onePctLowFps: +(1000 / avgWorst1Pct).toFixed(1),
    p50Ms: +p50.toFixed(2),
    p95Ms: +p95.toFixed(2),
    p99Ms: +p99.toFixed(2),
    minMs: +min.toFixed(2),
    maxMs: +max.toFixed(2),
    gt20ms: over20,
    gt33ms: over33,
    gt50ms: over50,
  };
}

async function waitFrames(page, n = 15) {
  await page.evaluate(
    (count) => new Promise((r) => {
      let i = 0;
      const step = () => (++i >= count ? r() : requestAnimationFrame(step));
      requestAnimationFrame(step);
    }),
    n,
  );
}

async function measurePhase(page, name, ms, actionFn) {
  const result = await page.evaluate(
    async ({ durationMs, mode }) => {
      const times = [];
      const longTasks = [];
      let obs;
      try {
        obs = new PerformanceObserver((list) => {
          for (const e of list.getEntries()) {
            longTasks.push(+e.duration.toFixed(1));
          }
        });
        obs.observe({ entryTypes: ['longtask'] });
      } catch {}

      const start = performance.now();
      let prev = start;
      let frameIdx = 0;
      const memSamples = [];

      const eng = window.__emberCity;
      let savedAngle = 0;
      if (mode === 'walk') {
        window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW' }));
      }
      if (mode === 'rotate_fast' || mode === 'rotate_sweep') {
        // Trigger drag-to-look mouse events so we go through REAL onMouseMove code path!
        const canvas = document.querySelector('canvas');
        if (canvas) {
          canvas.dispatchEvent(new MouseEvent('mousedown', { button: 0, clientX: 600, clientY: 400, bubbles: true }));
        }
      }

      await new Promise((resolve) => {
        const tick = (now) => {
          const dt = now - prev;
          prev = now;
          if (frameIdx > 1) times.push(dt);
          frameIdx++;

          if (mode === 'rotate_fast') {
            savedAngle += 45;
            window.dispatchEvent(new MouseEvent('mousemove', { clientX: 600 + Math.sin(frameIdx * 0.08) * 180 + frameIdx * 4, clientY: 400 + Math.sin(frameIdx * 0.05) * 40 }));
          } else if (mode === 'rotate_sweep') {
            // Sweep full 360+ degrees back and forth rapidly via drag
            window.dispatchEvent(new MouseEvent('mousemove', { clientX: 600 + frameIdx * 18, clientY: 400 + Math.sin(frameIdx * 0.07) * 60 }));
          }

          if (frameIdx % 25 === 0) {
            memSamples.push(eng.getMemoryInfo());
          }
          if (now - start >= durationMs) resolve();
          else requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      });

      if (mode === 'walk') {
        window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyW' }));
      }
      if (mode === 'rotate_fast' || mode === 'rotate_sweep') {
        window.dispatchEvent(new MouseEvent('mouseup', { button: 0 }));
      }
      try { obs?.disconnect(); } catch {}

      const memLast = eng.getMemoryInfo();
      return { times, longTasks, memLast, memSamplesCount: memSamples.length, maxLongTask: longTasks.length ? Math.max(...longTasks) : 0 };
    },
    { durationMs: ms, mode: actionFn },
  );
  const stats = summarize(result.times);
  console.log(`[${LABEL}] ${name} | fps=${stats.avgFps} 1%low=${stats.onePctLowFps} avg=${stats.avgMs}ms p95=${stats.p95Ms}ms p99=${stats.p99Ms}ms max=${stats.maxMs}ms >33ms=${stats.gt33ms}/${stats.frames} longTasks=${result.longTasks.length}(max ${result.maxLongTask}ms) | draw=${result.memLast.drawCalls} tris=${result.memLast.triangles} geo=${result.memLast.geometries} tex=${result.memLast.textures} heap=${result.memLast.jsHeapMB}MB`);
  return { name, ...stats, longTasks: result.longTasks, mem: result.memLast };
}

async function run() {
  const { server, port } = await startServer();
  const browser = await chromium.launch({
    channel: 'chrome',
    headless: true,
    args: [
      '--use-gl=angle',
      `--use-angle=${ANGLE}`,
      '--enable-unsafe-webgpu',
      '--enable-features=Vulkan,UnsafeWebGPU',
      '--ignore-gpu-blocklist',
      '--no-sandbox',
      '--disable-gpu-sandbox',
    ],
  });

  const page = await browser.newPage({ viewport: { width: WIDTH, height: HEIGHT }, deviceScaleFactor: 1 });
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(e.message));

  await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => Boolean(window.__emberCity), { timeout: 60000 });

  const gpuInfo = await page.evaluate(async () => {
    const backend = window.__emberCity.backend;
    let adapterInfo = null;
    if (navigator.gpu) {
      const a = await navigator.gpu.requestAdapter({ powerPreference: 'high-performance' });
      if (a) {
        const i = a.info || {};
        adapterInfo = { vendor: i.vendor, architecture: i.architecture, device: i.device, description: i.description };
      }
    }
    return { backend, adapterInfo, dpr: window.devicePixelRatio, w: window.innerWidth, h: window.innerHeight };
  });
  console.log(`=== PERF RUN [${LABEL}] ${WIDTH}x${HEIGHT} angle=${ANGLE} ===`);
  console.log('GPU:', JSON.stringify(gpuInfo));

  // Start new game and skip intro to reach interactive apartment
  await page.getByRole('button', { name: '开始新游戏' }).click();
  await waitFrames(page, 6);
  await page.evaluate(() => window.__emberCity.skipIntro());
  await waitFrames(page, 30);

  const results = [];
  // 1. Apartment
  results.push(await measurePhase(page, 'apt_idle', 2500, 'idle'));
  results.push(await measurePhase(page, 'apt_rotate_sweep', 3000, 'rotate_sweep'));
  results.push(await measurePhase(page, 'apt_walk', 2500, 'walk'));

  // 2. Switch to District (time switch hitch!)
  const tSwitchDist0 = Date.now();
  await page.evaluate(() => window.__emberCity.switchScene('district'));
  await page.waitForFunction(() => window.__emberCity.getScene() === 'district', { timeout: 90000 });
  const distSwitchMs = Date.now() - tSwitchDist0;
  console.log(`[${LABEL}] switch_to_district_ms=${distSwitchMs}`);
  await waitFrames(page, 30);

  results.push(await measurePhase(page, 'dist_idle_spawn', 2500, 'idle'));
  results.push(await measurePhase(page, 'dist_rotate_fast_spawn', 3500, 'rotate_sweep'));

  // Complex street center (main street facing ramen/cafe/cars/NPCs/skywalk)
  await page.evaluate(() => window.__emberCity.resumeWalkAt([0.0, 1.78, 22.0], [0.0, 2.2, -10.0]));
  await waitFrames(page, 25);
  results.push(await measurePhase(page, 'dist_idle_main_st', 2500, 'idle'));
  results.push(await measurePhase(page, 'dist_rotate_360_main_st', 4000, 'rotate_sweep'));
  results.push(await measurePhase(page, 'dist_walk_main_st', 3000, 'walk'));

  // Ramen / Workshop / Cafe dense spot
  await page.evaluate(() => window.__emberCity.resumeWalkAt([-4.2, 1.78, 12.0], [-14.0, 1.8, 8.0]));
  await waitFrames(page, 20);
  results.push(await measurePhase(page, 'dist_rotate_shops', 3500, 'rotate_sweep'));

  // 3. Switch to Cathedral
  const tSwitchCath0 = Date.now();
  await page.evaluate(() => window.__emberCity.switchScene('cathedral'));
  await page.waitForFunction(() => window.__emberCity.getScene() === 'cathedral', { timeout: 90000 });
  const cathSwitchMs = Date.now() - tSwitchCath0;
  console.log(`[${LABEL}] switch_to_cathedral_ms=${cathSwitchMs}`);
  await waitFrames(page, 25);

  results.push(await measurePhase(page, 'cath_idle_plaza', 2000, 'idle'));
  await page.evaluate(() => window.__emberCity.resumeWalkAt([0.0, 2.8, 4.0], [0.0, 12.0, -40.0]));
  await waitFrames(page, 20);
  results.push(await measurePhase(page, 'cath_rotate_nave', 3500, 'rotate_sweep'));

  const outPath = path.resolve(`tests/perf_${LABEL}.json`);
  fs.writeFileSync(outPath, JSON.stringify({ label: LABEL, width: WIDTH, height: HEIGHT, angle: ANGLE, gpuInfo, distSwitchMs, cathSwitchMs, results, errors }, null, 2));
  console.log(`CONSOLE_ERRORS=${errors.length} SAVED=${outPath}`);
  if (errors.length) errors.slice(0, 10).forEach((e) => console.log('  ERR:', e));

  await browser.close();
  server.close();
}

run().catch((e) => { console.error(e); process.exit(1); });
