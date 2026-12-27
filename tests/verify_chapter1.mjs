import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

const DIST_DIR = 'E:/01_游戏娱乐/Three/ember-city/dist';
const OUT_DIR = 'E:/01_游戏娱乐/Three/ember-city/tests/screenshots/ch1';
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

async function snap(page, name) {
  await waitFrames(page, 22);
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
  const page = await browser.newPage({ viewport: { width: WIDTH, height: HEIGHT } });
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('response', (r) => { if (r.status() >= 400) errors.push(`HTTP ${r.status()} ${r.url()}`); });
  page.on('pageerror', (e) => errors.push(e.message));

  await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => Boolean(window.__emberCity), { timeout: 60000 });
  await waitFrames(page, 18);

  // 1. Title screen
  await snap(page, 'ch1_01_title.png');

  // 2. Start New Game -> skip intro -> 58F Penthouse looking at desk terminal
  await page.getByRole('button', { name: '开始新游戏' }).click();
  await waitFrames(page, 14);
  await page.evaluate(() => window.__emberCity.skipIntro());
  await snap(page, 'ch1_02_intro_terminal.png');

  // 3. Open EmberLink Terminal (auto completes check_terminal!)
  await page.evaluate(() => window.__emberCity.openTerminal(true));
  await snap(page, 'ch1_03_emberlink.png');
  await page.evaluate(() => window.__emberCity.openTerminal(false));

  // 4. Enter Tide District & inspect commercial-grade Rocketbox NPCs!
  await page.evaluate(() => window.__emberCity.switchScene('district'));
  await page.waitForFunction(() => window.__emberCity.getScene() === 'district', { timeout: 90000 });
  await waitFrames(page, 38);

  // Ramen stall close-up (Master Lin + helper + seated patrons!)
  await page.evaluate(() => window.__emberCity.setCamera([-4.7, 1.92, 16.5], [-8.8, 1.48, 16.4], 54));
  await snap(page, 'ch1_04_npc_ramen.png');

  // Cafe interior side-angle verification (ZERO chair backrest / table clipping!)
  await page.evaluate(() => window.__emberCity.setCamera([-14.4, 1.48, 9.6], [-11.5, 0.95, 9.6], 54));
  await snap(page, 'ch1_05_npc_cafe_side.png');
  await page.evaluate(() => window.__emberCity.setCamera([-12.4, 1.62, 11.4], [-15.8, 1.32, 4.6], 58));
  await snap(page, 'ch1_05_npc_cafe.png');

  // Upgraded Dialogue Box showcase with Kai!
  await page.evaluate(() => {
    window.__emberCity.setCamera([14.4, 1.65, 24.5], [18.4, 1.48, 24.2], 52);
    window.__emberCity.openDistrictDialogue('mechanic_kai');
  });
  await page.waitForTimeout(800);
  await snap(page, 'ch1_06b_dialogue_kai.png');
  await page.evaluate(() => window.__emberCity.openDistrictDialogue(null));

  // Repair workshop (Kai + apprentice!)
  await page.evaluate(() => window.__emberCity.setCamera([14.4, 1.65, 24.5], [18.4, 1.45, 24.2], 52));
  await snap(page, 'ch1_06_npc_workshop.png');

  // Main street hero + pedestrians + cars
  await page.evaluate(() => window.__emberCity.setDistrictPreset('d01_main_street_hero'));
  await snap(page, 'ch1_07_main_street.png');

  // 5. Walk through Q1 pickup + carried parcel + Ramen breaker + delivery + shop upgrades!
  await page.evaluate(() => {
    window.__emberCity.resumeWalkAt([15.2, 1.78, 24.5], [18.4, 1.5, 24.5]);
    window.__emberCity.triggerEvent('q1_pickup_module');
  });
  await snap(page, 'ch1_08_carrying_parcel.png');

  await page.evaluate(() => {
    window.__emberCity.triggerEvent('ramen_breaker_fixed');
    window.__emberCity.triggerEvent('q1_deliver_nora');
    window.__emberCity.buyUpgrade('string_lights');
    window.__emberCity.buyUpgrade('paper_lantern');
  });
  const afterQ1 = await page.evaluate(() => window.__emberCity.getSave());
  console.log('AFTER_Q1:', JSON.stringify({ credits: afterQ1.credits, q1: afterQ1.questStatus.q1_first_light, q2: afterQ1.questStatus.q2_warm_ticket, upgrades: afterQ1.upgrades }));

  // Progress Q2 & Q3
  await page.evaluate(() => {
    window.__emberCity.triggerEvent('q2_pickup_soup');
    window.__emberCity.triggerEvent('q2_deliver_soup');
    window.__emberCity.triggerEvent('street_lamps_restored');
    window.__emberCity.triggerEvent('q3_heard_nora');
    window.__emberCity.triggerEvent('skywalk_capsule');
    window.__emberCity.triggerEvent('collect_harbor_vinyl');
    window.__emberCity.triggerEvent('collect_wishing_bottle');
    window.__emberCity.dismissCard();
  });
  await waitFrames(page, 6);

  // Cathedral Sister Serene close-up & pew seated patrons!
  await page.evaluate(() => window.__emberCity.switchScene('cathedral'));
  await page.waitForFunction(() => window.__emberCity.getScene() === 'cathedral', { timeout: 90000 });
  await waitFrames(page, 30);
  await page.evaluate(() => {
    window.__emberCity.setCamera([0.8, 2.55, -34.8], [2.85, 2.15, -39.6], 46);
  });
  await snap(page, 'ch1_09_npc_cathedral.png');
  await page.evaluate(() => {
    window.__emberCity.setCamera([-2.3, 2.65, -0.6], [-4.55, 2.30, 2.12], 50);
  });
  await snap(page, 'ch1_09b_npc_pews.png');

  await page.evaluate(() => window.__emberCity.triggerEvent('q3_meet_serene'));

  // 6. Enter NEW Substation 03 blackout danger zone!
  await page.evaluate(() => window.__emberCity.switchScene('substation'));
  await page.waitForFunction(() => window.__emberCity.getScene() === 'substation', { timeout: 60000 });
  await page.evaluate(() => window.__emberCity.setCamera([0.0, 2.1, 4.2], [0.0, 1.4, -22.0], 58));
  await snap(page, 'ch1_10_substation.png');

  // Collect relics + Resonator Core!
  await page.evaluate(() => {
    window.__emberCity.triggerEvent('collect_harbor_camera');
    window.__emberCity.triggerEvent('collect_amber_crystal');
    window.__emberCity.triggerEvent('substation_core');
    window.__emberCity.dismissCard();
  });
  await page.evaluate(() => window.__emberCity.resumeWalkAt([-2.5, 1.68, -22.0], [0.0, 1.6, 4.0]));
  await snap(page, 'ch1_11_substation_core.png');

  // Exit back to district -> give core -> relight city!
  await page.evaluate(() => window.__emberCity.switchScene('district'));
  await page.waitForFunction(() => window.__emberCity.getScene() === 'district', { timeout: 60000 });
  await page.evaluate(() => {
    window.__emberCity.triggerEvent('q5_give_core');
    window.__emberCity.triggerEvent('city_relit');
    window.__emberCity.setDistrictPreset('d01_main_street_hero');
  });
  await snap(page, 'ch1_12_city_relit.png');

  // 7. Cathedral Chapter 1 Climax!
  await page.evaluate(() => window.__emberCity.switchScene('cathedral'));
  await page.waitForFunction(() => window.__emberCity.getScene() === 'cathedral', { timeout: 60000 });
  await page.evaluate(() => {
    window.__emberCity.triggerEvent('cathedral_climax');
  });
  await page.waitForTimeout(3200);
  await waitFrames(page, 24);
  await page.evaluate(() => window.__emberCity.setCamera([0.0, 4.8, 10.0], [0.0, 15.0, -48.0], 58));
  await snap(page, 'ch1_13_cathedral_climax.png');

  // 8. Return to 58F Penthouse (ALL upgrades + relics + restored Cathedral aurora!)
  await page.evaluate(() => window.__emberCity.switchScene('apartment'));
  await page.waitForFunction(() => window.__emberCity.getScene() === 'apartment', { timeout: 60000 });
  await page.evaluate(() => window.__emberCity.setPreset('01_entrance'));
  await snap(page, 'ch1_14_apartment_grown.png');

  // 9. Trigger Ending Epilogue card!
  await page.evaluate(() => window.__emberCity.triggerEvent('chapter1_ending'));
  await snap(page, 'ch1_15_ending.png');

  // 10. Verify Save/Load Browser Reload Persistence!
  const beforeReload = await page.evaluate(() => window.__emberCity.getSave());
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => Boolean(window.__emberCity), { timeout: 60000 });
  await page.getByRole('button', { name: '继续游戏' }).click();
  await waitFrames(page, 18);
  const afterReload = await page.evaluate(() => window.__emberCity.getSave());
  const persisted =
    afterReload.credits === beforeReload.credits &&
    afterReload.upgrades.length === beforeReload.upgrades.length &&
    afterReload.collectibles.length === beforeReload.collectibles.length &&
    afterReload.flags.chapter1Done === true;
  console.log(`SAVE_PERSIST_OK=${persisted} credits=${afterReload.credits} upgrades=${afterReload.upgrades.length} cols=${afterReload.collectibles.length}`);

  console.log(`CONSOLE_ERRORS=${errors.length}`);
  if (errors.length) errors.slice(0, 20).forEach((e) => console.log('  ERR:', e));

  await browser.close();
  server.close();
}

run().catch((e) => { console.error(e); process.exit(1); });
