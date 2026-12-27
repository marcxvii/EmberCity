import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

const DIST_DIR = path.resolve('dist');
const OUT_DIR = path.resolve('tests/screenshots/phase5');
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
  '.ogg': 'audio/ogg',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.wasm': 'application/wasm',
  '.svg': 'application/svg+xml',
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

async function waitFrames(page, n = 16) {
  await page.evaluate(
    (cnt) => new Promise((r) => {
      let i = 0;
      const step = () => (++i >= cnt ? r() : requestAnimationFrame(step));
      requestAnimationFrame(step);
    }),
    n,
  );
}

async function snap(page, name, frames = 18) {
  await waitFrames(page, frames);
  await page.screenshot({ path: path.join(OUT_DIR, name) });
  const st = await page.evaluate(() => window.__emberCity.getStats());
  const mem = await page.evaluate(() => window.__emberCity.getMemoryInfo());
  console.log(`[SNAP] ${name} scene=${st.activeScene} fps=${st.fps} draw=${mem.drawCalls} tris=${mem.triangles} credits=${st.credits}`);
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

  const errors = [];
  const page = await browser.newPage({ viewport: { width: WIDTH, height: HEIGHT }, deviceScaleFactor: 1 });
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('response', (r) => { if (r.status() >= 400) errors.push(`HTTP ${r.status()} ${r.url()}`); });
  page.on('pageerror', (e) => errors.push(e.message));

  // Verify v1 -> v2 save migration first!
  await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: 'domcontentloaded' });
  await page.evaluate(() => {
    localStorage.setItem('ember_city_save_v1', JSON.stringify({
      version: 1,
      savedAt: new Date().toISOString(),
      playTimeSec: 120,
      phase: 'playing',
      activeScene: 'apartment',
      playerPos: [0, 1.62, 1.0],
      playerYaw: 0.1,
      credits: 150,
      activeQuestId: 'q1_first_light',
      questStatus: { q1_first_light: 'active' },
      questStep: { q1_first_light: 1 },
      flags: { terminalChecked: true },
    }));
  });
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => Boolean(window.__emberCity), { timeout: 60000 });
  const migrated = await page.evaluate(() => window.__emberCity.getSave());
  console.log(`MIGRATION_V1_TO_V2: version=${migrated.version} credits=${migrated.credits} discovered=${JSON.stringify(migrated.discoveredScenes)}`);

  // Clear save and start clean New Game walkthrough
  await page.evaluate(() => { localStorage.clear(); });
  await waitFrames(page, 14);
  await snap(page, 'p5_01_title.png', 20);

  await page.getByRole('button', { name: '开始新游戏' }).click();
  await waitFrames(page, 10);
  await page.evaluate(() => window.__emberCity.skipIntro());
  await snap(page, 'p5_02_apt_desk_radar.png', 20);

  // Open terminal -> should land cleanly on MESSAGES tab with Kai's unread note!
  await page.evaluate(() => window.__emberCity.openTerminal(true));
  await snap(page, 'p5_03_terminal_messages.png', 14);
  await page.evaluate(() => window.__emberCity.openTerminal(false));

  // Verify M key opens full map!
  await page.keyboard.press('KeyM');
  await snap(page, 'p5_04_map_apt.png', 14);
  await page.keyboard.press('KeyM');

  // Switch to Tide District
  await page.evaluate(() => window.__emberCity.switchScene('district'));
  await page.waitForFunction(() => window.__emberCity.getScene() === 'district', { timeout: 90000 });
  await waitFrames(page, 28);

  // Verify spawn hero view + circular GTA minimap + overhead markers
  await page.evaluate(() => window.__emberCity.resumeWalkAt([0.0, 1.92, 54.0], [0.0, 5.2, -50.0]));
  await snap(page, 'p5_05_dist_spawn_radar.png', 22);

  // Open M World Map in District & place custom waypoint pin!
  await page.evaluate(() => {
    window.__emberCity.setCustomPin({ scene: 'district', x: -17.55, z: 5.0, label: '微光咖啡馆' });
    window.__emberCity.toggleMap(true);
  });
  await snap(page, 'p5_06_map_district_pin.png', 14);
  await page.evaluate(() => window.__emberCity.toggleMap(false));

  // Ramen stall close-up (check Master Lin face/banner/curb!)
  await page.evaluate(() => window.__emberCity.setCamera([-4.6, 1.90, 16.5], [-8.8, 1.56, 16.3], 54));
  await snap(page, 'p5_07_ramen_stall.png', 18);

  // Fix ramen breaker + open Master Lin upgraded DialogueBox!
  await page.evaluate(() => {
    window.__emberCity.triggerEvent('ramen_breaker_fixed');
    window.__emberCity.openDistrictDialogue('master_lin');
  });
  await page.waitForTimeout(850);
  await snap(page, 'p5_08_dialogue_lin.png', 14);
  await page.evaluate(() => window.__emberCity.openDistrictDialogue(null));

  // Workshop hero shot + Kai dialogue (check upgraded workshop props, bench cladding, satchel!)
  await page.evaluate(() => {
    window.__emberCity.setCamera([14.2, 1.72, 24.8], [18.9, 1.48, 24.4], 56);
    window.__emberCity.openDistrictDialogue('mechanic_kai');
  });
  await page.waitForTimeout(850);
  await snap(page, 'p5_09_workshop_kai.png', 16);
  await page.evaluate(() => {
    window.__emberCity.triggerEvent('q1_pickup_module');
    window.__emberCity.openDistrictDialogue(null);
  });

  // First-person carrying view heading toward Nora along Main St with minimap GPS line!
  await page.evaluate(() => window.__emberCity.resumeWalkAt([-2.2, 1.78, 14.0], [-14.0, 1.7, 5.0]));
  await snap(page, 'p5_10_carrying_street.png', 16);

  // Ember Cafe interior (indigo-terracotta rug, brick wall art, filled shelves, cassette deck, Nora!)
  await page.evaluate(() => window.__emberCity.setCamera([-12.4, 1.62, 10.6], [-15.8, 1.38, 3.8], 58));
  await snap(page, 'p5_11_cafe_nora.png', 18);

  // Deliver to Nora + Q2 + Q3 Nora tape playback reveal!
  await page.evaluate(() => {
    window.__emberCity.triggerEvent('q1_deliver_nora');
    window.__emberCity.triggerEvent('q2_pickup_soup');
    window.__emberCity.triggerEvent('street_lamps_restored');
    window.__emberCity.triggerEvent('q2_deliver_soup');
    window.__emberCity.openDistrictDialogue('barista_nora');
  });
  await page.waitForTimeout(850);
  await snap(page, 'p5_12_dialogue_nora_tape.png', 14);
  await page.evaluate(() => {
    window.__emberCity.triggerEvent('q3_heard_nora');
    window.__emberCity.openDistrictDialogue(null);
  });

  // Skywalk Climax moment looking cleanly over railing straight North toward Cathedral responding pulse!
  await page.evaluate(() => {
    window.__emberCity.resumeWalkAt([0.0, 8.75, -18.2], [0.0, 16.5, -138.0]);
    window.__emberCity.triggerEvent('skywalk_capsule');
    window.__emberCity.dismissCard();
  });
  await page.waitForTimeout(2350);
  await snap(page, 'p5_13_skywalk_climax.png', 20);

  // Enter Cathedral -> inspect restyled indigo-slate Sister Serene + grounded handrail stanchions!
  await page.evaluate(() => window.__emberCity.switchScene('cathedral'));
  await page.waitForFunction(() => window.__emberCity.getScene() === 'cathedral', { timeout: 90000 });
  await waitFrames(page, 24);
  await page.evaluate(() => window.__emberCity.setCamera([0.8, 2.55, -34.8], [2.85, 2.15, -39.6], 46));
  await snap(page, 'p5_14_cathedral_serene.png', 18);
  await page.evaluate(() => window.__emberCity.setCamera([0.0, 3.6, 12.0], [0.0, 8.5, -52.0], 56));
  await snap(page, 'p5_15_cathedral_nave.png', 18);

  // Enter Substation 03 -> check Poly Haven industrial PBR textures, props & drone radar cones on minimap!
  await page.evaluate(() => window.__emberCity.switchScene('substation'));
  await page.waitForFunction(() => window.__emberCity.getScene() === 'substation', { timeout: 60000 });
  await waitFrames(page, 22);
  await page.evaluate(() => window.__emberCity.resumeWalkAt([0.0, 1.9, 4.2], [0.0, 1.4, -22.0]));
  await snap(page, 'p5_16_substation_radar.png', 18);

  // Check v2 save/load persistence across reload
  const saveBefore = await page.evaluate(() => window.__emberCity.getSave());
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => Boolean(window.__emberCity), { timeout: 60000 });
  await page.getByRole('button', { name: '继续游戏' }).click();
  await waitFrames(page, 20);
  const saveAfter = await page.evaluate(() => window.__emberCity.getSave());
  console.log(`SAVE_V2_PERSIST: ok=${saveAfter.version === 2 && saveAfter.flags.skywalkCapsuleFound === true && saveAfter.discoveredScenes.includes('substation')} version=${saveAfter.version} discovered=${JSON.stringify(saveAfter.discoveredScenes)}`);
  console.log(`RADAR_CHECK: ${JSON.stringify(await page.evaluate(() => { const r = window.__emberCity.getRadar(); return { scene: r.scene, npcs: r.npcs.length, drones: r.drones.length, hasPin: Boolean(r.customPin) }; }))}`);
  console.log(`CONSOLE_ERRORS=${errors.length}`);
  if (errors.length) errors.slice(0, 20).forEach((e) => console.log('  ERR:', e));

  await browser.close();
  server.close();
}

run().catch((e) => { console.error(e); process.exit(1); });
