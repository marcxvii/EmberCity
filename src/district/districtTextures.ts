import * as THREE from 'three/webgpu';

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!];
}

function finalize(c: HTMLCanvasElement, repeatX = 1, repeatY = 1): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = repeatX > 1 ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  t.wrapT = repeatY > 1 ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  t.repeat.set(repeatX, repeatY);
  t.anisotropy = 8;
  return t;
}

/** Crisp poetic cyber-storefront & vertical blade sign textures. */
export function createDistrictSignTexture(
  label: string,
  sub: string,
  accentHex: string,
  bgHex: string,
  vertical = false,
): THREE.CanvasTexture {
  const w = vertical ? 256 : 768;
  const h = vertical ? 768 : 224;
  const [c, ctx] = makeCanvas(w, h);

  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, bgHex);
  bg.addColorStop(1, '#0b1120');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = accentHex;
  ctx.lineWidth = vertical ? 8 : 7;
  ctx.shadowColor = accentHex;
  ctx.shadowBlur = 14;
  ctx.strokeRect(14, 14, w - 28, h - 28);
  ctx.shadowBlur = 0;

  ctx.strokeStyle = 'rgba(255,255,255,0.18)';
  ctx.lineWidth = 2;
  ctx.strokeRect(24, 24, w - 48, h - 48);

  ctx.fillStyle = accentHex;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = accentHex;
  ctx.shadowBlur = 10;

  if (vertical) {
    const chars = [...label];
    ctx.font = `700 ${Math.min(116, Math.floor(540 / Math.max(2, chars.length)))}px "Microsoft YaHei", "PingFang SC", sans-serif`;
    const top = 84;
    const bottom = h - 130;
    const step = (bottom - top) / Math.max(1, chars.length);
    chars.forEach((ch, idx) => {
      ctx.fillText(ch, w * 0.5, top + step * (idx + 0.5));
    });
    ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(240, 236, 228, 0.72)';
    ctx.font = '600 22px system-ui, sans-serif';
    ctx.fillText(sub, w * 0.5, h - 62);
  } else {
    ctx.font = '700 84px "Microsoft YaHei", "PingFang SC", sans-serif';
    ctx.fillText(label, w * 0.5, h * 0.42);
    ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(240, 236, 228, 0.78)';
    ctx.font = '500 28px system-ui, sans-serif';
    ctx.fillText(sub, w * 0.5, h * 0.76);
  }
  return finalize(c);
}

/** Tasteful futuristic animated billboard graphic (inspired by Ref 2). */
export function createBillboardTexture(variant: 'tide' | 'resort'): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 640);
  const g = ctx.createLinearGradient(0, 0, 0, 640);
  if (variant === 'tide') {
    g.addColorStop(0, '#0f2344');
    g.addColorStop(0.55, '#1d446e');
    g.addColorStop(1, '#102138');
  } else {
    g.addColorStop(0, '#2a1d3d');
    g.addColorStop(0.55, '#4c3862');
    g.addColorStop(1, '#1d1e38');
  }
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 640);

  ctx.fillStyle = variant === 'tide' ? 'rgba(130, 220, 226, 0.24)' : 'rgba(248, 198, 140, 0.28)';
  ctx.beginPath();
  ctx.arc(256, 250, 148, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = variant === 'tide' ? '#7fe8e2' : '#ffd29a';
  ctx.beginPath();
  ctx.arc(256, 250, 92, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(14, 24, 46, 0.85)';
  ctx.beginPath();
  ctx.moveTo(0, 380);
  ctx.lineTo(130, 320);
  ctx.lineTo(256, 250);
  ctx.lineTo(382, 320);
  ctx.lineTo(512, 380);
  ctx.lineTo(512, 640);
  ctx.lineTo(0, 640);
  ctx.closePath();
  ctx.fill();

  ctx.textAlign = 'center';
  ctx.fillStyle = '#f5f0e6';
  ctx.font = '700 44px system-ui, sans-serif';
  ctx.fillText(variant === 'tide' ? 'TIDE HARBOR' : 'EMBER SKYLINE', 256, 480);
  ctx.fillStyle = variant === 'tide' ? '#7fe8e2' : '#f4ba7a';
  ctx.font = '500 28px "Microsoft YaHei", sans-serif';
  ctx.fillText(variant === 'tide' ? '潮 汐 湾 · 24H' : '星 烬 之 城', 256, 535);
  ctx.strokeStyle = variant === 'tide' ? 'rgba(127,232,226,0.55)' : 'rgba(255,204,142,0.55)';
  ctx.lineWidth = 5;
  ctx.strokeRect(18, 18, 476, 604);
  return finalize(c);
}

/** Intricate Astronomical Clock Dial for Sunken Plaza Monument (Ref 6 hero!). */
export function createAstrolabeClockTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  const cx = 256, cy = 256;
  const bg = ctx.createRadialGradient(cx, cy, 18, cx, cy, 245);
  bg.addColorStop(0, '#2a3c62');
  bg.addColorStop(0.55, '#13203b');
  bg.addColorStop(1, '#091122');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 512);

  // Outer brass zodiac rings
  ctx.strokeStyle = '#dfba72';
  ctx.lineWidth = 10;
  ctx.beginPath(); ctx.arc(cx, cy, 232, 0, Math.PI * 2); ctx.stroke();
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(cx, cy, 198, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(cx, cy, 146, 0, Math.PI * 2); ctx.stroke();

  // Golden radial sun rays
  ctx.strokeStyle = 'rgba(244, 200, 118, 0.42)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * 52, cy + Math.sin(a) * 52);
    ctx.lineTo(cx + Math.cos(a) * (i % 2 === 0 ? 196 : 146), cy + Math.sin(a) * (i % 2 === 0 ? 196 : 146));
    ctx.stroke();
  }

  // Roman numerals around dial
  const romans = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
  ctx.fillStyle = '#fae0a8';
  ctx.font = '600 28px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  romans.forEach((r, i) => {
    const a = (i / 12) * Math.PI * 2 - Math.PI * 0.5;
    ctx.fillText(r, cx + Math.cos(a) * 172, cy + Math.sin(a) * 172);
  });

  // Glowing golden inner sun hub & offset lunar ring
  ctx.strokeStyle = '#6fe0dc';
  ctx.lineWidth = 5;
  ctx.beginPath(); ctx.arc(cx - 22, cy + 28, 72, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#ffe2a6';
  ctx.beginPath(); ctx.arc(cx, cy, 24, 0, Math.PI * 2); ctx.fill();

  // Ornate clock hands (~00:42 poetic night time matching Penthouse!)
  ctx.strokeStyle = '#f8d488';
  ctx.lineCap = 'round';
  ctx.lineWidth = 10;
  ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + 26, cy - 102); ctx.stroke();
  ctx.lineWidth = 6;
  ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx - 108, cy + 72); ctx.stroke();
  return finalize(c);
}

/** Hand-dyed indigo Ramen Pavilion cloth noren banner with subtle linen weave & muted vermilion crest. */
export function createRamenNorenTexture(glyph: string): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  const bg = ctx.createLinearGradient(0, 0, 0, 256);
  bg.addColorStop(0, '#18243c');
  bg.addColorStop(1, '#10192c');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 256, 256);
  // Subtle organic woven linen fibers
  ctx.fillStyle = 'rgba(255,244,218,0.032)';
  for (let y = 0; y < 256; y += 4) ctx.fillRect(0, y, 256, 1.5);
  ctx.fillStyle = 'rgba(0,0,0,0.14)';
  for (let x = 0; x < 256; x += 9) ctx.fillRect(x, 0, 2, 256);
  // Top rod seam hem & subtle worn ink halo
  ctx.fillStyle = 'rgba(8,12,24,0.45)';
  ctx.fillRect(0, 0, 256, 22);
  ctx.strokeStyle = 'rgba(232, 214, 182, 0.42)';
  ctx.lineWidth = 4;
  ctx.strokeRect(20, 26, 216, 206);
  ctx.strokeStyle = 'rgba(186, 82, 68, 0.72)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(128, 132, 76, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#efe0c6';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '700 108px "Microsoft YaHei", serif';
  ctx.fillText(glyph, 128, 134);
  return finalize(c);
}

/** Crisp diagnostic screen graphic for Repair Station ("余烬工坊")! */
export function createRepairDiagnosticTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 320);
  ctx.fillStyle = '#0c1c28';
  ctx.fillRect(0, 0, 512, 320);
  ctx.strokeStyle = '#38d4cd';
  ctx.lineWidth = 4;
  ctx.strokeRect(10, 10, 492, 300);

  // Subtle grid
  ctx.strokeStyle = 'rgba(56, 212, 205, 0.14)';
  ctx.lineWidth = 1;
  for (let x = 32; x < 512; x += 32) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 320); ctx.stroke(); }
  for (let y = 32; y < 320; y += 32) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(512, y); ctx.stroke(); }

  ctx.fillStyle = '#6feae4';
  ctx.font = '600 20px monospace';
  ctx.fillText('TIDE GRID // NODE 03 DIAGNOSTICS', 28, 46);
  ctx.fillStyle = '#f4be74';
  ctx.font = '500 15px monospace';
  ctx.fillText('STREET LAMP VOLTAGE : 219.4V [OK]', 28, 84);
  ctx.fillText('NEON RELAY SOUTH    :  98.2% [STABLE]', 28, 110);
  ctx.fillText('CATHEDRAL BELL SYNC :  ACTIVE', 28, 136);

  // Waveform / circuit bars
  for (let i = 0; i < 24; i++) {
    const h = 24 + Math.sin(i * 0.6) * 18 + (i % 3) * 14;
    ctx.fillStyle = i > 18 ? '#f29e5a' : '#4ce0da';
    ctx.fillRect(32 + i * 19, 278 - h, 11, h);
  }
  return finalize(c);
}

/** Crisp Residence 1F Elevator Floor Indicator (`1F · 58F ↑`). */
export function createElevatorDisplayTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 160);
  ctx.fillStyle = '#121824';
  ctx.fillRect(0, 0, 512, 160);
  ctx.strokeStyle = '#d4a45e';
  ctx.lineWidth = 8;
  ctx.strokeRect(10, 10, 492, 140);
  ctx.fillStyle = '#ffd592';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '700 72px system-ui, sans-serif';
  ctx.fillText('01  ↑  58', 256, 82);
  return finalize(c);
}

/** Warm weathered alley poster / vending face texture. */
export function createAlleyPosterTexture(title: string, colorHex: string, bgHex: string): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 384);
  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 256, 384);
  ctx.fillStyle = colorHex;
  ctx.beginPath(); ctx.arc(128, 132, 68, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#141a28';
  ctx.beginPath(); ctx.arc(146, 118, 52, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = colorHex;
  ctx.lineWidth = 6;
  ctx.strokeRect(16, 16, 224, 352);
  ctx.fillStyle = '#f5eee0';
  ctx.textAlign = 'center';
  ctx.font = '700 32px "Microsoft YaHei", sans-serif';
  ctx.fillText(title, 128, 286);
  ctx.fillStyle = colorHex;
  ctx.font = '500 18px system-ui, sans-serif';
  ctx.fillText('EMBER CITY NIGHTS', 128, 326);
  return finalize(c);
}

/** Glowing Japanese/Cyber vending machine front displaying colorful drink cans! */
export function createVendingFaceTexture(warm = false): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 384);
  ctx.fillStyle = warm ? '#261e1a' : '#142230';
  ctx.fillRect(0, 0, 256, 384);
  const cols = warm ? ['#e8a458', '#d46048', '#f2d49a', '#86a46c'] : ['#58c8dc', '#e8788a', '#f2c86c', '#74b8f0'];
  for (let row = 0; row < 4; row++) {
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fillRect(16, 24 + row * 74, 224, 58);
    for (let col = 0; col < 5; col++) {
      ctx.fillStyle = cols[(row + col) % cols.length];
      ctx.fillRect(28 + col * 42, 34 + row * 74, 24, 36);
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.fillRect(28 + col * 42, 34 + row * 74, 6, 36);
    }
  }
  ctx.fillStyle = warm ? '#f2ba74' : '#64dad8';
  ctx.fillRect(30, 324, 196, 36);
  return finalize(c);
}

/** Detailed weathered industrial pegboard for Repair Bay (realistic steel rack, pinned notes, wiring diagram). */
export function createToolPegboardTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(1024, 320);
  const bg = ctx.createLinearGradient(0, 0, 0, 320);
  bg.addColorStop(0, '#2a303a');
  bg.addColorStop(1, '#1d222a');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1024, 320);
  // Subtle oil stains & wear gradient
  const stain = ctx.createRadialGradient(260, 190, 20, 260, 190, 220);
  stain.addColorStop(0, 'rgba(10,10,12,0.34)');
  stain.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = stain;
  ctx.fillRect(0, 0, 1024, 320);

  // Pegboard perforation matrix
  ctx.fillStyle = 'rgba(0,0,0,0.52)';
  for (let y = 18; y < 306; y += 20) {
    for (let x = 18; x < 1006; x += 20) {
      ctx.beginPath(); ctx.arc(x, y, 2.0, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.strokeStyle = '#485260';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, 1014, 310);

  // Brushed-steel spanners & sockets (shaded metallic gradient!)
  for (let i = 0; i < 6; i++) {
    const x = 58 + i * 36;
    const h = 88 + i * 16;
    const mg = ctx.createLinearGradient(x, 0, x + 12, 0);
    mg.addColorStop(0, '#5c6674'); mg.addColorStop(0.45, '#b8c4d2'); mg.addColorStop(1, '#4c5460');
    ctx.fillStyle = mg;
    ctx.fillRect(x, 48, 10, h);
    ctx.beginPath(); ctx.arc(x + 5, 48, 11, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#202630';
    ctx.beginPath(); ctx.arc(x + 5, 43, 5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = mg;
    ctx.beginPath(); ctx.arc(x + 5, 48 + h, 8, 0, Math.PI * 2); ctx.fill();
  }
  // Socket rail bar
  ctx.fillStyle = '#464e5a';
  ctx.fillRect(54, 232, 210, 14);
  for (let s = 0; s < 8; s++) {
    ctx.fillStyle = '#9aa6b4';
    ctx.fillRect(62 + s * 24, 246, 14, 22 + (s % 3) * 4);
  }
  // Screwdrivers with wooden/rubberized grips
  const handles = ['#a85832', '#a85832', '#3a7874', '#3a7874', '#8e3e36'];
  handles.forEach((col, i) => {
    const x = 312 + i * 32;
    ctx.fillStyle = col;
    ctx.fillRect(x, 44, 14, 58);
    ctx.fillStyle = '#181c22';
    ctx.fillRect(x, 88, 14, 8);
    ctx.fillStyle = '#aeb8c6';
    ctx.fillRect(x + 5, 102, 4, 88);
  });
  // Pinned faded sticky notes & yellowed repair tickets (lived-in human feel!)
  const notes: Array<[number, number, string, string]> = [
    [520, 42, '#dfd4a8', '面摊闸箱 · 受潮'],
    [665, 36, '#d4c4ae', 'B-04 换线圈'],
    [820, 46, '#c4d2d6', '03:14 旧封签'],
  ];
  for (const [nx, ny, ncol, txt] of notes) {
    ctx.fillStyle = 'rgba(0,0,0,0.32)';
    ctx.fillRect(nx + 4, ny + 4, 128, 92);
    ctx.fillStyle = ncol;
    ctx.fillRect(nx, ny, 128, 92);
    ctx.fillStyle = '#9c3e32';
    ctx.beginPath(); ctx.arc(nx + 64, ny + 12, 4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#242220';
    ctx.font = '600 15px "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(txt, nx + 64, ny + 56);
  }
  ctx.textAlign = 'left';
  // Old harbor relay blueprint pinned bottom-right
  ctx.fillStyle = '#173046';
  ctx.fillRect(508, 178, 464, 114);
  ctx.strokeStyle = 'rgba(130,210,218,0.55)';
  ctx.lineWidth = 2;
  ctx.strokeRect(516, 186, 448, 98);
  ctx.strokeStyle = 'rgba(220,238,244,0.28)';
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(532, 232); ctx.lineTo(740, 232); ctx.lineTo(768, 206); ctx.lineTo(940, 206); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(532, 260); ctx.lineTo(680, 260); ctx.lineTo(712, 240); ctx.lineTo(940, 240); ctx.stroke();
  ctx.fillStyle = '#8fd8d6';
  ctx.font = '600 16px monospace';
  ctx.fillText('HARBOR RELAY // BLOCK 04 · 220V', 534, 214);
  ctx.fillStyle = 'rgba(244,198,136,0.8)';
  ctx.fillText('SUB-03 LOCKED -> NORTH SEAWALL', 534, 272);
  // Hand-drawn harbor schematic on left-mid
  ctx.fillStyle = '#d8cbb6';
  ctx.fillRect(306, 212, 168, 76);
  ctx.fillStyle = '#32302e';
  ctx.font = '600 14px "Microsoft YaHei", sans-serif';
  ctx.fillText('待送：林诺（咖啡馆）', 318, 242);
  ctx.fillStyle = '#8c3a2e';
  ctx.fillText('封签破损 · 先核对', 318, 268);
  return finalize(c);
}

/** Crisp Chiller Showcase Texture for StarTide Mart rear refrigerated drink wall! */
export function createMartChillerTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = '#dceaf4';
  ctx.fillRect(0, 0, 512, 512);
  const cols = ['#56c4dc', '#e8687a', '#f2ba54', '#58b478', '#7898e0', '#e8e2d4', '#d87a4a'];
  for (let row = 0; row < 5; row++) {
    const sy = 26 + row * 94;
    ctx.fillStyle = '#2c3a4c';
    ctx.fillRect(0, sy + 72, 512, 12);
    for (let col = 0; col < 10; col++) {
      ctx.fillStyle = cols[(row * 3 + col) % cols.length];
      const bx = 14 + col * 49;
      ctx.fillRect(bx, sy + 14, 34, 58);
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.fillRect(bx + 5, sy + 20, 7, 46);
    }
  }
  // Vertical glass door divider
  ctx.fillStyle = '#1d2632';
  ctx.fillRect(250, 0, 12, 512);
  ctx.strokeStyle = '#1d2632';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, 502, 502);
  return finalize(c);
}

/** Soft billowing radial steam puff sprite texture for Ramen Stall & manhole vents. */
export function createSteamSpriteTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(128, 128);
  const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
  g.addColorStop(0, 'rgba(255,248,236,0.52)');
  g.addColorStop(0.42, 'rgba(220,228,240,0.20)');
  g.addColorStop(1, 'rgba(180,200,230,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return finalize(c);
}
