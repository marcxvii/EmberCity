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

async function waitFrames(page, n = 18) {
  await page.evaluate(
    (count) => new Promise((r) => { let i = 0; const f = () => (++i >= count ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); }),
    n,
  );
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
  page.on('response', (r) => { if (r.status() >= 400) errors.push(`HTTP ${r.status()} ${r.url()}`); });

  await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => Boolean(window.__emberCity), { timeout: 60000 });
  await waitFrames(page, 16);
  const enterBtn = page.getByRole('button', { name: '进入公寓' });
  if (await enterBtn.count()) { await enterBtn.click(); await waitFrames(page, 8); }

  await page.evaluate(() => window.__emberCity.switchScene('district'));
  await page.waitForFunction(() => window.__emberCity.getScene() === 'district', { timeout: 90000 });
  await waitFrames(page, 30);

  // === 1. CLOSE-UP AUDIT OF ALL 4 USER-REPORTED BUG SPOTS + NEW PROPS ===
  const shots = [
    // Exact Bug #1 spot: Vending machines + StarTide Mart interior + trash cans + south wall!
    ['audit_01_vending_mart.png', [-4.6, 1.72, 33.8], [-11.5, 1.65, 31.2], 54],
    // Exact Bug #2 spot: 汐影巷 alley entrance (NO floating boards, vending facing alley, crates, pipes!)
    ['audit_02_alley_mouth.png', [-14.2, 1.80, 23.2], [-24.5, 2.25, 15.0], 56],
    // Exact Bug #3 spot: Ember Cafe chairs & patrons facing table over cups/croissants/table lamp!
    ['audit_03_cafe_patrons.png', [-14.2, 1.56, 9.6], [-11.2, 1.18, 9.6], 52],
    // Reverse angle inside StarTide Mart stocked aisles & rear drink chiller wall!
    ['audit_04_mart_interior.png', [-6.4, 1.80, 35.8], [-16.0, 1.65, 34.0], 56],
    // Ramen Stall + slatted bottle crates + umbrella walker check!
    ['audit_05_ramen_detail.png', [-4.6, 1.72, 19.6], [-8.6, 1.52, 16.0], 52],
    // Repair Bay with tool pegboard, scooter, diagnostic monitor, Poly Haven crates!
    ['audit_06_repair_detail.png', [10.8, 1.72, 26.8], [20.5, 1.58, 24.4], 56],
    // Main Street hero shot with upgraded cars, lighting, brick side cladding!
    ['audit_07_main_street.png', [0.0, 2.35, 57.5], [0.0, 6.4, -48.0], 56],
    // West Alley deep interior looking south past vending machine & posters!
    ['audit_08_alley_deep.png', [-25.0, 1.85, 2.0], [-23.2, 2.0, 24.0], 56],
    // East Quiet Lane parked sculpted sedan & kei van close-up!
    ['audit_09_vehicles.png', [14.0, 1.62, 46.8], [22.0, 1.0, 42.6], 52],
  ];

  for (const [name, pos, target, fov] of shots) {
    await page.evaluate(([p, t, f]) => window.__emberCity.setCamera(p, t, f), [pos, target, fov]);
    await waitFrames(page, 22);
    await page.screenshot({ path: path.join(OUT_DIR, name) });
    const stats = await page.evaluate(() => window.__emberCity.getStats());
    console.log(`[AUDIT] ${name} fps=${stats.fps}`);
  }

  // === 2. AUTOMATED FLOOR-SEAM & ANTI-VOID WALK TEST ACROSS ALL ALLEY / STALL / PLAZA ZONES ===
  const testPoints = [
    ['ramen_niche', -12.0, 1.78, 16.0],
    ['alley_mouth_s', -14.0, 1.78, 42.5],
    ['alley_mouth_mid', -14.0, 1.78, 23.5],
    ['alley_west_edge', -29.2, 1.78, 20.0],
    ['alley_north', -25.0, 1.78, -18.0],
    ['alley_south', -25.0, 1.78, 52.0],
    ['cafe_inside', -13.0, 1.78, 5.0],
    ['repair_inside', 14.0, 1.78, 24.5],
    ['east_lane_far', 38.0, 1.78, 42.0],
    ['pocket_plaza', 14.0, 1.78, -4.0],
    ['sunken_plaza', -8.0, 0.4, -40.0],
  ];
  const floorResults = [];
  for (const [label, x, y, z] of testPoints) {
    await page.evaluate(([px, py, pz]) => window.__emberCity.resumeWalkAt([px, py, pz], [px, py, pz - 4]), [x, y, z]);
    await waitFrames(page, 18); // let gravity settle completely!
    const pos = await page.evaluate(() => window.__emberCity.getStats().playerPos);
    floorResults.push({ label, endY: +pos[1].toFixed(2), ok: pos[1] > (label === 'sunken_plaza' ? -0.2 : 1.0) });
  }
  console.log('FLOOR_SWEEP:', JSON.stringify(floorResults));
  const fell = floorResults.filter((r) => !r.ok);
  console.log(`FLOOR_FAILURES=${fell.length}`);
  console.log(`CONSOLE_ERRORS=${errors.length}`);
  if (errors.length) console.log(errors.slice(0, 15));

  await browser.close();
  server.close();
}

run().catch((e) => { console.error(e); process.exit(1); });
