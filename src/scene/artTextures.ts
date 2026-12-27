import * as THREE from 'three/webgpu';

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function finalizeTexture(canvas: HTMLCanvasElement, repeatX = 1, repeatY = 1): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = repeatX > 1 ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  tex.wrapT = repeatY > 1 ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 8;
  return tex;
}

/** Journey/ABZU-inspired framed desert beacon artwork (warm amber & pale gold). */
export function createArtworkDesertBeacon(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 640);
  const sky = ctx.createLinearGradient(0, 0, 0, 640);
  sky.addColorStop(0, '#f3ca8c');
  sky.addColorStop(0.55, '#e89d58');
  sky.addColorStop(1, '#b65b3d');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 512, 640);

  // Soft glowing solar ring
  ctx.fillStyle = 'rgba(255, 245, 214, 0.92)';
  ctx.beginPath();
  ctx.arc(256, 210, 68, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 240, 200, 0.45)';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(256, 210, 86, 0, Math.PI * 2);
  ctx.stroke();

  // Vertical beacon shaft
  const shaft = ctx.createLinearGradient(246, 0, 266, 0);
  shaft.addColorStop(0, 'rgba(255,248,225,0)');
  shaft.addColorStop(0.5, 'rgba(255,248,225,0.65)');
  shaft.addColorStop(1, 'rgba(255,248,225,0)');
  ctx.fillStyle = shaft;
  ctx.fillRect(236, 0, 40, 320);

  // Distant sacred peak silhouette
  ctx.fillStyle = '#c8774b';
  ctx.beginPath();
  ctx.moveTo(40, 460);
  ctx.lineTo(232, 232);
  ctx.lineTo(256, 248);
  ctx.lineTo(280, 232);
  ctx.lineTo(472, 460);
  ctx.closePath();
  ctx.fill();

  // Mid sweeping dunes
  ctx.fillStyle = '#994833';
  ctx.beginPath();
  ctx.moveTo(0, 430);
  ctx.bezierCurveTo(160, 390, 340, 510, 512, 445);
  ctx.lineTo(512, 640);
  ctx.lineTo(0, 640);
  ctx.closePath();
  ctx.fill();

  // Foreground dark warm dune & tiny lonely traveler cloak
  ctx.fillStyle = '#5e2c26';
  ctx.beginPath();
  ctx.moveTo(0, 520);
  ctx.bezierCurveTo(190, 480, 330, 560, 512, 505);
  ctx.lineTo(512, 640);
  ctx.lineTo(0, 640);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#2d181a';
  ctx.beginPath();
  ctx.moveTo(250, 484);
  ctx.lineTo(262, 484);
  ctx.lineTo(270, 518);
  ctx.lineTo(242, 518);
  ctx.closePath();
  ctx.fill();

  // Subtle cream matte border
  ctx.strokeStyle = '#efe6d8';
  ctx.lineWidth = 28;
  ctx.strokeRect(14, 14, 484, 612);
  return finalizeTexture(c);
}

/** ABZU-inspired indigo underwater sanctuary columns print. */
export function createArtworkIndigoTemple(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 384);
  const bg = ctx.createLinearGradient(0, 0, 0, 384);
  bg.addColorStop(0, '#0a1936');
  bg.addColorStop(0.5, '#193b68');
  bg.addColorStop(1, '#091428');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 384);

  // Diagonal luminous shafts
  for (let i = 0; i < 4; i++) {
    const x = 90 + i * 110;
    const g = ctx.createLinearGradient(x, 0, x + 28, 0);
    g.addColorStop(0, 'rgba(130, 198, 232, 0)');
    g.addColorStop(0.5, 'rgba(145, 210, 238, 0.28)');
    g.addColorStop(1, 'rgba(130, 198, 232, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(x - 10, 0);
    ctx.lineTo(x + 38, 0);
    ctx.lineTo(x + 18, 384);
    ctx.lineTo(x - 32, 384);
    ctx.closePath();
    ctx.fill();
  }

  // Stylized colonnade arches
  ctx.fillStyle = '#112545';
  for (let i = 0; i < 6; i++) {
    const cx = 46 + i * 84;
    ctx.fillRect(cx - 10, 110, 20, 274);
  }
  ctx.fillRect(0, 96, 512, 18);

  // Glowing horizon water band
  ctx.fillStyle = 'rgba(165, 224, 240, 0.16)';
  ctx.fillRect(0, 290, 512, 3);
  ctx.fillStyle = 'rgba(245, 198, 128, 0.85)';
  ctx.beginPath();
  ctx.arc(256, 208, 14, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#efe6d8';
  ctx.lineWidth = 24;
  ctx.strokeRect(12, 12, 488, 360);
  return finalizeTexture(c);
}

/** Cozy dusk mountain / moon minimalist print for the bedroom wall. */
export function createArtworkMoonrise(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(640, 420);
  const bg = ctx.createLinearGradient(0, 0, 0, 420);
  bg.addColorStop(0, '#233252');
  bg.addColorStop(0.55, '#596b8c');
  bg.addColorStop(1, '#c8916b');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 640, 420);

  // Warm harvest moon
  ctx.fillStyle = '#f8e3b8';
  ctx.beginPath();
  ctx.arc(410, 138, 48, 0, Math.PI * 2);
  ctx.fill();

  // Layered misty peaks
  const layers: Array<[string, number[]]> = [
    ['#475472', [0, 280, 140, 195, 290, 250, 460, 185, 640, 245]],
    ['#303a54', [0, 315, 175, 238, 340, 295, 510, 225, 640, 295]],
    ['#1e2538', [0, 355, 220, 302, 410, 340, 560, 288, 640, 342]],
  ];
  for (const [col, pts] of layers) {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(0, 420);
    for (let i = 0; i < pts.length; i += 2) {
      ctx.lineTo(pts[i], pts[i + 1]);
    }
    ctx.lineTo(640, 420);
    ctx.closePath();
    ctx.fill();
  }
  ctx.strokeStyle = '#ece2d3';
  ctx.lineWidth = 22;
  ctx.strokeRect(11, 11, 618, 398);
  return finalizeTexture(c);
}

/** Woven indigo-terracotta / oatmeal geometric rug texture (rich commercial warmth, ZERO flat grey slab!). */
export function createRugTexture(variant: 'living' | 'bedroom' | 'cafe' = 'living'): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = variant === 'cafe' ? '#262b3f' : variant === 'living' ? '#c2b29c' : '#a89682';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle multi-tone woven linen threads
  for (let y = 0; y < 512; y += 3) {
    ctx.fillStyle = variant === 'cafe'
      ? (y % 6 === 0 ? 'rgba(18,20,34,0.28)' : 'rgba(210,180,140,0.06)')
      : (y % 6 === 0 ? 'rgba(92,74,56,0.10)' : 'rgba(255,248,236,0.10)');
    ctx.fillRect(0, y, 512, 1.5);
  }
  for (let x = 0; x < 512; x += 4) {
    ctx.fillStyle = variant === 'cafe'
      ? (x % 8 === 0 ? 'rgba(10,14,24,0.18)' : 'rgba(140,165,195,0.06)')
      : (x % 8 === 0 ? 'rgba(84,65,48,0.07)' : 'rgba(255,250,240,0.07)');
    ctx.fillRect(x, 0, 1.5, 512);
  }

  // Minimalist border frame
  ctx.strokeStyle = variant === 'cafe'
    ? 'rgba(196, 128, 88, 0.65)'
    : variant === 'living'
      ? 'rgba(138, 72, 48, 0.56)'
      : 'rgba(65, 98, 92, 0.48)';
  ctx.lineWidth = variant === 'cafe' ? 12 : 6;
  ctx.strokeRect(24, 24, 464, 464);
  ctx.strokeStyle = variant === 'cafe' ? 'rgba(232, 206, 166, 0.35)' : 'rgba(235, 224, 206, 0.55)';
  ctx.lineWidth = 3;
  ctx.strokeRect(48, 48, 416, 416);

  if (variant === 'cafe') {
    // Rich mid-century coffeehouse diamond medallion motif
    ctx.strokeStyle = 'rgba(218, 168, 114, 0.36)';
    ctx.lineWidth = 4;
    for (let i = -1; i <= 1; i++) {
      const cy = 256 + i * 116;
      ctx.beginPath();
      ctx.moveTo(256, cy - 42);
      ctx.lineTo(368, cy);
      ctx.lineTo(256, cy + 42);
      ctx.lineTo(144, cy);
      ctx.closePath();
      ctx.stroke();
      ctx.fillStyle = 'rgba(182, 98, 72, 0.24)';
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(236, 202, 148, 0.42)';
    ctx.beginPath();
    ctx.arc(256, 256, 18, 0, Math.PI * 2);
    ctx.fill();
  } else if (variant === 'living') {
    ctx.strokeStyle = 'rgba(72, 62, 52, 0.44)';
    ctx.lineWidth = 4;
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.moveTo(256 + i * 74, 88);
      ctx.lineTo(256 + i * 74 + 40, 256);
      ctx.lineTo(256 + i * 74, 424);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(182, 92, 60, 0.26)';
    ctx.beginPath();
    ctx.arc(256, 256, 62, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.strokeStyle = 'rgba(235, 224, 206, 0.55)';
    ctx.lineWidth = 5;
    for (let y = 110; y <= 400; y += 72) {
      ctx.beginPath();
      ctx.moveTo(78, y);
      ctx.lineTo(434, y);
      ctx.stroke();
    }
  }
  return finalizeTexture(c);
}

/** Stylized curved ultrawide monitor UI display (warm ambient night mode). */
export function createMonitorTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(1024, 384);
  const bg = ctx.createLinearGradient(0, 0, 1024, 384);
  bg.addColorStop(0, '#0e172a');
  bg.addColorStop(0.5, '#132038');
  bg.addColorStop(1, '#1a243d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1024, 384);

  // Subtle ambient wallpaper mountain on right panel
  ctx.fillStyle = 'rgba(244, 178, 102, 0.16)';
  ctx.beginPath();
  ctx.arc(760, 130, 56, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(24, 36, 64, 0.85)';
  ctx.fillRect(36, 36, 460, 312);
  ctx.fillRect(520, 36, 468, 198);
  ctx.fillRect(520, 252, 468, 96);

  // Stylized warm syntax / architectural blueprint lines (left pane)
  const palette = ['#e6b67a', '#8ab8df', '#d97a66', '#84bfb5', '#a9b5cc'];
  for (let i = 0; i < 16; i++) {
    const indent = (i % 4 === 1 || i % 4 === 2) ? 26 : 0;
    ctx.fillStyle = palette[i % palette.length];
    ctx.globalAlpha = 0.72;
    ctx.fillRect(62 + indent, 64 + i * 17, 70 + ((i * 67) % 260), 6);
  }
  ctx.globalAlpha = 1;

  // Stylized clock / weather card (top right)
  ctx.fillStyle = '#f2d9b8';
  ctx.font = '600 44px system-ui, sans-serif';
  ctx.fillText('00:42', 556, 118);
  ctx.fillStyle = '#99b8dc';
  ctx.font = '400 18px system-ui, sans-serif';
  ctx.fillText('EMBER CITY · FLOOR 58 · RAIN', 556, 152);

  // Audio waveform visualizer bars (bottom right)
  for (let i = 0; i < 42; i++) {
    const h = 14 + Math.sin(i * 0.48) * 16 + Math.cos(i * 0.9) * 14 + 18;
    ctx.fillStyle = i % 3 === 0 ? '#f0a960' : '#6c9dd1';
    ctx.fillRect(546 + i * 10, 326 - h, 5, h);
  }
  ctx.strokeStyle = 'rgba(255,212,158,0.18)';
  ctx.lineWidth = 2;
  ctx.strokeRect(36, 36, 460, 312);
  ctx.strokeRect(520, 36, 468, 198);
  return finalizeTexture(c);
}

/** Restrained architectural neon sky-sign textures (minimalist glyphs, never garish!). */
export function createSkySignTexture(label: string, accentHex: string, vertical = true): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(vertical ? 192 : 512, vertical ? 512 : 160);
  ctx.fillStyle = 'rgba(10, 18, 36, 0.92)';
  ctx.fillRect(0, 0, c.width, c.height);

  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 6;
  ctx.strokeRect(10, 10, c.width - 20, c.height - 20);

  ctx.fillStyle = accentHex;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (vertical) {
    ctx.font = '600 58px "Microsoft YaHei", sans-serif';
    const chars = [...label];
    const step = (c.height - 100) / Math.max(1, chars.length);
    chars.forEach((ch, idx) => {
      ctx.fillText(ch, c.width * 0.5, 58 + step * (idx + 0.5));
    });
  } else {
    ctx.font = '600 52px system-ui, sans-serif';
    ctx.fillText(label, c.width * 0.5, c.height * 0.52);
  }
  return finalizeTexture(c);
}

/** Subtle radial soft glow sprite texture for distant city beacons & candle halo. */
export function createSoftGlowTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(128, 128);
  const g = ctx.createRadialGradient(64, 64, 2, 64, 64, 62);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.28, 'rgba(255,235,205,0.65)');
  g.addColorStop(0.65, 'rgba(180,210,255,0.16)');
  g.addColorStop(1, 'rgba(120,160,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return finalizeTexture(c);
}
