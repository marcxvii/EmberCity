import { chromium } from 'playwright';

const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: [
    '--use-gl=angle',
    '--use-angle=vulkan',
    '--enable-features=Vulkan,UnsafeWebGPU',
    '--enable-unsafe-webgpu',
    '--ignore-gpu-blocklist',
    '--disable-gpu-sandbox',
    '--no-sandbox',
  ],
});

const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.setContent('<html><body><canvas id="c"></canvas></body></html>');
const info = await page.evaluate(async () => {
  if (!navigator.gpu) return { ok: false, reason: 'navigator.gpu missing' };
  const adapter = await navigator.gpu.requestAdapter({ powerPreference: 'high-performance' });
  if (!adapter) return { ok: false, reason: 'adapter null' };
  const info = adapter.info || (adapter.requestAdapterInfo ? await adapter.requestAdapterInfo() : {});
  const device = await adapter.requestDevice();
  return {
    ok: true,
    vendor: info.vendor,
    architecture: info.architecture,
    device: info.device,
    description: info.description,
    isFallbackAdapter: adapter.isFallbackAdapter,
    limitsMaxTex: device.limits.maxTextureDimension2D,
  };
});
console.log('WEBGPU CHECK (vulkan):', JSON.stringify(info, null, 2));
await browser.close();
