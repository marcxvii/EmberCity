import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

const DIST_DIR = path.resolve('dist');
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json', '.glb': 'model/gltf-binary', '.gltf': 'model/gltf+json', '.bin': 'application/octet-stream',
  '.hdr': 'application/octet-stream', '.ogg': 'audio/ogg', '.png': 'image/png', '.jpg': 'image/jpeg', '.wasm': 'application/wasm',
};
function startServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
      const fullPath = path.join(DIST_DIR, path.normalize(urlPath === '/' ? 'index.html' : urlPath.replace(/^\/+/, '')));
      if (!fullPath.startsWith(DIST_DIR) || !fs.existsSync(fullPath)) { res.writeHead(404); res.end(); return; }
      res.writeHead(200, { 'Content-Type': MIME[path.extname(fullPath).toLowerCase()] || 'application/octet-stream', 'Cross-Origin-Opener-Policy': 'same-origin', 'Cross-Origin-Embedder-Policy': 'require-corp' });
      fs.createReadStream(fullPath).pipe(res);
    });
    server.listen(0, '127.0.0.1', () => resolve({ server, port: server.address().port }));
  });
}

async function run() {
  const { server, port } = await startServer();
  const browser = await chromium.launch({
    channel: 'chrome',
    headless: true,
    args: ['--use-gl=angle', '--use-angle=d3d11', '--enable-unsafe-webgpu', '--ignore-gpu-blocklist', '--no-sandbox', '--disable-gpu-sandbox'],
  });
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
  await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => Boolean(window.__emberCity), { timeout: 60000 });
  await page.getByRole('button', { name: '开始新游戏' }).click();

  const report = await page.evaluate(async () => {
    const eng = window.__emberCity;
    const canvas = document.querySelector('canvas');
    const getRot = () => { const s = eng.getStats(); return { yaw: +s.yaw.toFixed(5), pitch: +s.pitch.toFixed(5) }; };

    // 1. Mouse move during intro should produce ZERO camera change
    const r0 = getRot();
    canvas.dispatchEvent(new MouseEvent('mousedown', { button: 0, clientX: 500, clientY: 360, bubbles: true }));
    window.dispatchEvent(new MouseEvent('mousemove', { clientX: 680, clientY: 300 }));
    window.dispatchEvent(new MouseEvent('mouseup', { button: 0 }));
    const rIntro = getRot();

    // Skip intro to enter active play
    eng.skipIntro();
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    const rStart = getRot();

    // 2. Open Terminal -> mouse drag inside should produce ZERO yaw/pitch drift
    eng.openTerminal(true);
    canvas.dispatchEvent(new MouseEvent('mousedown', { button: 0, clientX: 500, clientY: 360, bubbles: true }));
    window.dispatchEvent(new MouseEvent('mousemove', { clientX: 720, clientY: 250 }));
    window.dispatchEvent(new MouseEvent('mouseup', { button: 0 }));
    eng.openTerminal(false);
    const rAfterTerminal = getRot();

    // 3. Open Map (M) -> drag map should produce ZERO yaw/pitch drift
    eng.toggleMap(true);
    canvas.dispatchEvent(new MouseEvent('mousedown', { button: 0, clientX: 500, clientY: 360, bubbles: true }));
    window.dispatchEvent(new MouseEvent('mousemove', { clientX: 800, clientY: 180 }));
    window.dispatchEvent(new MouseEvent('mouseup', { button: 0 }));
    eng.toggleMap(false);
    const rAfterMap = getRot();

    // 4. Normal smooth drag-to-look (dx=+50 -> yaw decreases cleanly by ~0.15 rad)
    canvas.dispatchEvent(new MouseEvent('mousedown', { button: 0, clientX: 500, clientY: 360, bubbles: true }));
    window.dispatchEvent(new MouseEvent('mousemove', { clientX: 550, clientY: 360 }));
    const rDragNormal = getRot();
    // 5. Sudden huge drag jump (+350px in 1 event) must be rejected!
    window.dispatchEvent(new MouseEvent('mousemove', { clientX: 900, clientY: 360 }));
    const rDragSpike = getRot();
    window.dispatchEvent(new MouseEvent('mouseup', { button: 0 }));
    // 6. Blur clears drag even without mouseup
    canvas.dispatchEvent(new MouseEvent('mousedown', { button: 0, clientX: 500, clientY: 360, bubbles: true }));
    window.dispatchEvent(new Event('blur'));
    window.dispatchEvent(new MouseEvent('mousemove', { clientX: 560, clientY: 360 }));
    const rAfterBlur = getRot();

    // 7. PointerLock warmup + spike rejection test
    const origProp = Object.getOwnPropertyDescriptor(Document.prototype, 'pointerLockElement');
    Object.defineProperty(document, 'pointerLockElement', { get: () => canvas, configurable: true });
    document.dispatchEvent(new Event('pointerlockchange'));
    const rBeforeLock = getRot();
    // 4 warmup events (even huge 300px ones) must be ignored
    for (let i = 0; i < 4; i++) {
      window.dispatchEvent(new MouseEvent('mousemove', { movementX: 300, movementY: -200 }));
    }
    const rAfterWarmup = getRot();
    await new Promise((r) => setTimeout(r, 180));
    // Sudden mid-game 320px Chromium warp spike must be ignored!
    window.dispatchEvent(new MouseEvent('mousemove', { movementX: 320, movementY: -250 }));
    const rAfterLockSpike = getRot();
    // Normal smooth PointerLock turn (20px) must rotate cleanly!
    window.dispatchEvent(new MouseEvent('mousemove', { movementX: 20, movementY: 0 }));
    const rAfterLockNormal = getRot();
    if (origProp) Object.defineProperty(document, 'pointerLockElement', origProp);
    document.dispatchEvent(new Event('pointerlockchange'));

    // 8. Check idle stability for 400ms (zero autonomous drift!)
    await new Promise((r) => setTimeout(r, 400));
    const rIdleEnd = getRot();

    return {
      introNoDrift: r0.yaw === rIntro.yaw && r0.pitch === rIntro.pitch,
      terminalNoDrift: rStart.yaw === rAfterTerminal.yaw && rStart.pitch === rAfterTerminal.pitch,
      mapNoDrift: rStart.yaw === rAfterMap.yaw && rStart.pitch === rAfterMap.pitch,
      dragNormalDeltaYaw: +(rDragNormal.yaw - rStart.yaw).toFixed(4),
      dragSpikeBlocked: rDragSpike.yaw === rDragNormal.yaw,
      blurStopsDrag: rAfterBlur.yaw === rDragSpike.yaw,
      lockWarmupBlocked: rAfterWarmup.yaw === rBeforeLock.yaw && rAfterWarmup.pitch === rBeforeLock.pitch,
      lockSpikeBlocked: rAfterLockSpike.yaw === rAfterWarmup.yaw && rAfterLockSpike.pitch === rAfterWarmup.pitch,
      lockNormalDeltaYaw: +(rAfterLockNormal.yaw - rAfterLockSpike.yaw).toFixed(4),
      idleZeroDrift: rIdleEnd.yaw === rAfterLockNormal.yaw && rIdleEnd.pitch === rAfterLockNormal.pitch,
    };
  });

  console.log('CAMERA_INPUT_CHECK:', JSON.stringify(report, null, 2));
  const ok = report.introNoDrift && report.terminalNoDrift && report.mapNoDrift && report.dragSpikeBlocked && report.blurStopsDrag && report.lockWarmupBlocked && report.lockSpikeBlocked && report.idleZeroDrift && report.dragNormalDeltaYaw < -0.1 && report.lockNormalDeltaYaw < -0.02;
  console.log(`ALL_PASSED=${ok}`);
  await browser.close();
  server.close();
  if (!ok) process.exit(1);
}
run().catch((e) => { console.error(e); process.exit(1); });
