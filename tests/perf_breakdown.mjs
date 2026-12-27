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

// Quickly compare apartment & district at 2560x1440 with vulkan backend vs d3d11, and log texture counts in district
async function run() {
  const { server, port } = await startServer();
  const browser = await chromium.launch({
    channel: 'chrome',
    headless: true,
    args: ['--use-gl=angle', '--use-angle=vulkan', '--enable-features=Vulkan,UnsafeWebGPU', '--enable-unsafe-webgpu', '--ignore-gpu-blocklist', '--no-sandbox', '--disable-gpu-sandbox'],
  });
  const page = await browser.newPage({ viewport: { width: 2560, height: 1440 }, deviceScaleFactor: 1 });
  await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => Boolean(window.__emberCity), { timeout: 60000 });
  const info = await page.evaluate(async () => {
    const a = await navigator.gpu.requestAdapter({ powerPreference: 'high-performance' });
    return { backend: window.__emberCity.backend, info: a?.info ? { v: a.info.vendor, arch: a.info.architecture } : null };
  });
  await page.getByRole('button', { name: '开始新游戏' }).click();
  await page.evaluate(() => window.__emberCity.skipIntro());
  const sample = (n = 60) => page.evaluate((cnt) => new Promise((r) => {
    const ts = []; let prev = performance.now(); let i = 0;
    const step = (now) => { if (i > 3) ts.push(now - prev); prev = now; if (++i >= cnt) { const s = [...ts].sort((a,b)=>a-b); r({ avg: +(ts.reduce((a,b)=>a+b,0)/ts.length).toFixed(2), max: +s[s.length-1].toFixed(2), mem: window.__emberCity.getMemoryInfo() }); } else requestAnimationFrame(step); };
    requestAnimationFrame(step);
  }), n);
  console.log('VULKAN:', JSON.stringify(info));
  console.log('apt_idle:', JSON.stringify(await sample(70)));
  await page.evaluate(() => window.__emberCity.switchScene('district'));
  await page.waitForFunction(() => window.__emberCity.getScene() === 'district', { timeout: 90000 });
  console.log('dist_idle:', JSON.stringify(await sample(70)));
  await browser.close();
  server.close();
}
run().catch((e) => { console.error(e); process.exit(1); });
