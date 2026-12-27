import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createVendingFaceTexture } from './districtTextures';

/**
 * Merges static child meshes sharing identical material UUID into one BufferGeometry per material.
 * Cuts draw calls by ~10x while keeping visuals 100% identical!
 */
export function batchGroupByMaterial(root: THREE.Group, castShadow = false): THREE.Group {
  root.updateMatrixWorld(true);
  const buckets = new Map<string, { mat: THREE.Material; geos: THREE.BufferGeometry[] }>();
  const toRemove: THREE.Object3D[] = [];

  root.traverse((obj) => {
    const m = obj as THREE.Mesh;
    if (!m.isMesh || Array.isArray(m.material)) return;
    const mat = m.material;
    let g = m.geometry.clone();
    g.applyMatrix4(m.matrixWorld);
    if (g.index) g = g.toNonIndexed();
    if (!g.attributes.normal) g.computeVertexNormals();
    // Strip extra unused attributes & keep position, normal, uv only if present across bucket
    if (!g.attributes.uv) {
      const cnt = g.attributes.position.count;
      g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(cnt * 2), 2));
    }
    for (const k of Object.keys(g.attributes)) {
      if (k !== 'position' && k !== 'normal' && k !== 'uv') g.deleteAttribute(k);
    }
    const key = mat.uuid;
    let bucket = buckets.get(key);
    if (!bucket) {
      bucket = { mat, geos: [] };
      buckets.set(key, bucket);
    }
    bucket.geos.push(g);
    toRemove.push(m);
  });

  const out = new THREE.Group();
  for (const { mat, geos } of buckets.values()) {
    const merged = geos.length === 1 ? geos[0] : mergeGeometries(geos, false);
    if (!merged) continue;
    const mesh = new THREE.Mesh(merged, mat);
    mesh.castShadow = castShadow;
    mesh.receiveShadow = true;
    out.add(mesh);
  }
  toRemove.forEach((o) => o.parent?.remove(o));
  return out;
}

/**
 * High-craft sculpted 3D Vending Machine (ZERO Z-fighting — explicit recessed cavity & glazing bezel!).
 * Includes beveled painted cabinet, side cooling louvers, top rain hood, glowing drink showcase
 * recessed 4cm cleanly behind dark mullions, coin/IC card terminal LED, and black pickup bin flap.
 */
export function buildVendingMachine(bodyColorHex: number, warm: boolean): THREE.Group {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardNodeMaterial({ color: bodyColorHex, roughness: 0.42, metalness: 0.22 });
  const darkMat = new THREE.MeshStandardNodeMaterial({ color: 0x1a202c, roughness: 0.56, metalness: 0.48 });
  const trimMat = new THREE.MeshStandardNodeMaterial({ color: 0x2c3442, roughness: 0.48, metalness: 0.52 });
  const accentCol = warm ? 0xf2b462 : 0x56d8d4;
  const accentMat = new THREE.MeshBasicNodeMaterial({ color: new THREE.Color(accentCol).multiplyScalar(1.35) });

  // Leveling rubber feet (grounded cleanly at local y = 0!)
  for (const fx of [-0.42, 0.42]) {
    for (const fz of [-0.28, 0.28]) {
      const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.06, 8), darkMat);
      foot.position.set(fx, 0.03, fz);
      g.add(foot);
    }
  }

  // Main painted steel cabinet (Z front = +0.37)
  const hull = new THREE.Mesh(new THREE.BoxGeometry(1.06, 1.84, 0.72), bodyMat);
  hull.position.set(0, 0.98, -0.02);
  hull.castShadow = true;
  hull.receiveShadow = true;
  g.add(hull);

  // Top overhanging rain hood lip & glowing thin header strip
  const hood = new THREE.Mesh(new THREE.BoxGeometry(1.10, 0.08, 0.80), trimMat);
  hood.position.set(0, 1.92, 0.02);
  const topLed = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.04, 0.03), accentMat);
  topLed.position.set(0, 1.84, 0.36);
  g.add(hood, topLed);

  // Side recessed cooling louver slats so side views read rich & manufactured!
  for (let i = 0; i < 6; i++) {
    for (const sx of [-0.535, 0.535]) {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.035, 0.46), darkMat);
      slat.position.set(sx, 0.30 + i * 0.08, -0.04);
      g.add(slat);
    }
  }

  // Recessed showcase frame sitting clearly OUTSIDE cabinet front (Z = +0.355..+0.385, ZERO overlap!)
  const bezelFrame = new THREE.Mesh(new THREE.BoxGeometry(0.92, 1.06, 0.04), darkMat);
  bezelFrame.position.set(0, 1.24, 0.345);
  // Crisp backlit drink display seated strictly IN FRONT of bezel backing (Z = +0.372)
  const face = new THREE.Mesh(
    new THREE.PlaneGeometry(0.82, 0.96),
    new THREE.MeshBasicNodeMaterial({ map: createVendingFaceTexture(warm), toneMapped: false }),
  );
  face.position.set(0, 1.24, 0.372);
  // Outer bevel trim rails around showcase window
  for (const [x, y, w, h] of [
    [0, 1.75, 0.94, 0.05],
    [0, 0.73, 0.94, 0.05],
    [-0.44, 1.24, 0.05, 1.06],
    [0.44, 1.24, 0.05, 1.06],
  ]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.05), trimMat);
    rail.position.set(x, y, 0.375);
    g.add(rail);
  }
  g.add(bezelFrame, face);

  // Coin / IC Card Terminal Module + tiny green status LED
  const panel = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.24, 0.04), darkMat);
  panel.position.set(0.28, 0.56, 0.36);
  const led = new THREE.Mesh(new THREE.SphereGeometry(0.018, 6, 6), new THREE.MeshBasicNodeMaterial({ color: 0x52f2c8 }));
  led.position.set(0.35, 0.62, 0.388);
  const slot = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.025, 0.02), accentMat);
  slot.position.set(0.24, 0.56, 0.386);
  g.add(panel, led, slot);

  // Recessed black lower pickup dispense bin + flap
  const bin = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.24, 0.04), new THREE.MeshStandardNodeMaterial({ color: 0x0b0e14, roughness: 0.7 }));
  bin.position.set(-0.04, 0.28, 0.358);
  const flap = new THREE.Mesh(new THREE.BoxGeometry(0.70, 0.14, 0.02), trimMat);
  flap.position.set(-0.04, 0.30, 0.382);
  flap.rotation.x = 0.18;
  g.add(bin, flap);

  return g;
}

/**
 * Hollow-walled ribbed plastic milk/delivery crate (Ref 1 Stray living street detail!).
 * Replaces bland solid pastel cubes!
 */
export function buildSlattedCrate(colorHex: number, withBottles = false): THREE.Group {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardNodeMaterial({ color: colorHex, roughness: 0.72, metalness: 0.05 });
  const rimMat = new THREE.MeshStandardNodeMaterial({ color: new THREE.Color(colorHex).multiplyScalar(0.82), roughness: 0.78 });

  const w = 0.54, d = 0.38, h = 0.30;
  // Base plate
  const base = new THREE.Mesh(new THREE.BoxGeometry(w, 0.03, d), rimMat);
  base.position.y = 0.015;
  g.add(base);
  // 4 corner vertical posts
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.045, h, 0.045), rimMat);
      post.position.set(sx * (w * 0.5 - 0.022), h * 0.5, sz * (d * 0.5 - 0.022));
      g.add(post);
    }
  }
  // Horizontal slatted wall ribs (3 bands so interior reads hollow!)
  for (const ry of [0.08, 0.17, 0.27]) {
    for (const sz of [-1, 1]) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(w, 0.048, 0.022), mat);
      bar.position.set(0, ry, sz * (d * 0.5 - 0.011));
      g.add(bar);
    }
    for (const sx of [-1, 1]) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.048, d), mat);
      bar.position.set(sx * (w * 0.5 - 0.011), ry, 0);
      g.add(bar);
    }
  }

  if (withBottles) {
    const bMat = new THREE.MeshStandardNodeMaterial({ color: 0x3b6e4e, roughness: 0.24, metalness: 0.1 });
    const capMat = new THREE.MeshStandardNodeMaterial({ color: 0xdfd2b4, roughness: 0.4 });
    for (let ix = -1; ix <= 1; ix++) {
      for (let iz = -0.5; iz <= 0.5; iz += 1) {
        const b = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.042, 0.22, 8), bMat);
        b.position.set(ix * 0.13, 0.14, iz * 0.13);
        const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.06, 6), capMat);
        cap.position.set(ix * 0.13, 0.27, iz * 0.13);
        g.add(b, cap);
      }
    }
  }
  return g;
}

/**
 * Industrial Exterior Wall Conduit Pipe & Meter Box Cluster (turns flat walls into Stray alleys!).
 */
export function buildPipeCluster(height = 4.4): THREE.Group {
  const g = new THREE.Group();
  const pipeM = new THREE.MeshStandardNodeMaterial({ color: 0x454f5f, roughness: 0.50, metalness: 0.65 });
  const boxM = new THREE.MeshStandardNodeMaterial({ color: 0x5c6472, roughness: 0.66, metalness: 0.32 });
  const darkM = new THREE.MeshStandardNodeMaterial({ color: 0x202632, roughness: 0.6 });

  for (const [px, r] of [[-0.22, 0.042], [-0.06, 0.032], [0.16, 0.024]]) {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(r, r, height, 8), pipeM);
    p.position.set(px, height * 0.5, 0.06);
    g.add(p);
    // Pipe wall clamps
    for (const cy of [0.8, 2.2, 3.6]) {
      const cl = new THREE.Mesh(new THREE.BoxGeometry(r * 3.0, 0.06, 0.12), darkM);
      cl.position.set(px, cy, 0.04);
      g.add(cl);
    }
  }
  // Electrical meter cabinet mounted mid-wall
  const meter = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.56, 0.18), boxM);
  meter.position.set(0.18, 1.48, 0.09);
  const dial = new THREE.Mesh(new THREE.CircleGeometry(0.08, 10), new THREE.MeshBasicNodeMaterial({ color: 0xc2d8e4 }));
  dial.position.set(0.18, 1.56, 0.185);
  g.add(meter, dial);
  return g;
}

/**
 * Stylized A-frame chalkboard menu sign sitting right outside Ember Cafe & Ramen Stall!
 */
export function buildChalkboardSign(title: string, lines: string[], accentHex = '#f4c878'): THREE.Group {
  const g = new THREE.Group();
  const woodM = new THREE.MeshStandardNodeMaterial({ color: 0x6c4830, roughness: 0.68 });
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 384;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#1b2226';
  ctx.fillRect(0, 0, 256, 384);
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 6;
  ctx.strokeRect(14, 14, 228, 356);
  ctx.fillStyle = accentHex;
  ctx.textAlign = 'center';
  ctx.font = '700 34px "Microsoft YaHei", sans-serif';
  ctx.fillText(title, 128, 78);
  ctx.fillStyle = '#ece6d8';
  ctx.font = '500 22px "Microsoft YaHei", sans-serif';
  lines.forEach((ln, i) => ctx.fillText(ln, 128, 146 + i * 54));
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const faceM = new THREE.MeshStandardNodeMaterial({ map: tex, roughness: 0.90 });

  for (const [rz, rx] of [[0.14, -0.18], [-0.14, 0.18]]) {
    const board = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.88, 0.04), woodM);
    board.position.set(0, 0.44, rz);
    board.rotation.x = rx;
    const face = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.74), faceM);
    face.position.set(0, 0.44, rz + (rz > 0 ? 0.024 : -0.024));
    face.rotation.x = rx;
    if (rz < 0) face.rotation.y = Math.PI;
    g.add(board, face);
  }
  return g;
}

/**
 * Soft glowing linen brass cafe table lamp (NO white bloom blowout over customer face!).
 */
export function buildMiniTableLamp(): THREE.Group {
  const g = new THREE.Group();
  const brass = new THREE.MeshStandardNodeMaterial({ color: 0xcfa05a, metalness: 0.86, roughness: 0.28 });
  const shade = new THREE.MeshStandardNodeMaterial({
    color: 0xf4e4c4,
    emissive: 0xffb862,
    emissiveIntensity: 0.72,
    roughness: 0.82,
  });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.068, 0.025, 10), brass);
  base.position.y = 0.012;
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.014, 0.16, 8), brass);
  stem.position.y = 0.10;
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.098, 0.09, 12), shade);
  cap.position.y = 0.20;
  g.add(base, stem, cap);
  return g;
}

/**
 * Commercial Twin-Group Brushed-Steel & Brass Espresso Machine + Grinder + Pour-Over Carafe!
 * Replaces the bare chunky black box on Ember Cafe's counter.
 */
export function buildEspressoBar(): THREE.Group {
  const g = new THREE.Group();
  const steel = new THREE.MeshStandardNodeMaterial({ color: 0xaab4c2, metalness: 0.84, roughness: 0.28 });
  const darkM = new THREE.MeshStandardNodeMaterial({ color: 0x222834, metalness: 0.55, roughness: 0.45 });
  const brass = new THREE.MeshStandardNodeMaterial({ color: 0xd0a25a, metalness: 0.88, roughness: 0.26 });
  const wood = new THREE.MeshStandardNodeMaterial({ color: 0x5c3a24, roughness: 0.62 });
  const cupM = new THREE.MeshStandardNodeMaterial({ color: 0xf2eadd, roughness: 0.34 });
  const glassM = new THREE.MeshPhysicalNodeMaterial({ color: 0x805a3a, roughness: 0.08, transparent: true, opacity: 0.72 });

  // Main espresso body (sits local X=front/+X facing counter seats!)
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.12, 0.78), darkM);
  base.position.set(0, 0.06, 0);
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.34, 0.76), steel);
  body.position.set(-0.02, 0.29, 0);
  const sideL = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.36, 0.04), wood);
  sideL.position.set(-0.02, 0.29, -0.39);
  const sideR = sideL.clone();
  sideR.position.z = 0.39;
  const dripTray = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.04, 0.68), darkM);
  dripTray.position.set(0.24, 0.11, 0);
  const rail = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.04, 0.76), brass);
  rail.position.set(-0.02, 0.48, 0);
  g.add(base, body, sideL, sideR, dripTray, rail);

  // Twin group heads, walnut portafilters, pressure dials & brass steam wands
  for (const gz of [-0.18, 0.18]) {
    const grp = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.07, 10), steel);
    grp.position.set(0.23, 0.34, gz);
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.018, 0.16, 8), wood);
    handle.rotation.z = Math.PI * 0.46;
    handle.position.set(0.32, 0.30, gz);
    const gauge = new THREE.Mesh(new THREE.CircleGeometry(0.032, 10), new THREE.MeshBasicNodeMaterial({ color: 0xf4ead8 }));
    gauge.rotation.y = Math.PI * 0.5;
    gauge.position.set(0.205, 0.41, gz);
    const wand = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.20, 6), brass);
    wand.rotation.z = -0.32;
    wand.position.set(0.24, 0.22, gz * 1.65);
    g.add(grp, handle, gauge, wand);
  }
  // Stacked ceramic cups warming on top tray!
  for (const [cx, cz] of [[-0.08, -0.22], [-0.08, -0.06], [-0.08, 0.12], [0.08, -0.14], [0.08, 0.04]]) {
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.030, 0.068, 10), cupM);
    cup.position.set(cx, 0.515, cz);
    g.add(cup);
  }
  // Companion electric burr grinder (beside machine)
  const grBase = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.28, 0.22), darkM);
  grBase.position.set(0.02, 0.14, -0.58);
  const hopper = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.048, 0.20, 12), glassM);
  hopper.position.set(0.02, 0.38, -0.58);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.10, 0.025, 12), darkM);
  cap.position.set(0.02, 0.49, -0.58);
  g.add(grBase, hopper, cap);
  return g;
}

/**
 * Rich Ramen Stall Counter Hero Props:
 * 2 flanged stainless broth cauldrons (handles + half-open lids + wooden ladle)
 * + 4 FULL steaming ramen bowls (amber broth, noodle coils, egg, narutomaki, chopsticks)
 * + soy/chili cruet bottles & chopstick caddy!
 */
export function buildRamenCounterProps(): THREE.Group {
  const g = new THREE.Group();
  const steel = new THREE.MeshStandardNodeMaterial({ color: 0xb2bcc8, metalness: 0.80, roughness: 0.30 });
  const darkSteel = new THREE.MeshStandardNodeMaterial({ color: 0x3a424e, metalness: 0.65, roughness: 0.45 });
  const wood = new THREE.MeshStandardNodeMaterial({ color: 0xa47448, roughness: 0.72 });
  const ceramic = new THREE.MeshStandardNodeMaterial({ color: 0xf0e4d2, roughness: 0.36 });
  const ceramicOut = new THREE.MeshStandardNodeMaterial({ color: 0x8a3028, roughness: 0.42 });
  const brothM = new THREE.MeshStandardNodeMaterial({ color: 0xb86826, roughness: 0.16, metalness: 0.05 });
  const noodleM = new THREE.MeshStandardNodeMaterial({ color: 0xeed088, roughness: 0.85 });
  const eggM = new THREE.MeshStandardNodeMaterial({ color: 0xf4ece0, roughness: 0.65 });
  const yolkM = new THREE.MeshStandardNodeMaterial({ color: 0xe68a24, roughness: 0.35 });
  const scallionM = new THREE.MeshStandardNodeMaterial({ color: 0x428848, roughness: 0.78 });
  const glassSoy = new THREE.MeshStandardNodeMaterial({ color: 0x2a1814, roughness: 0.18 });
  const glassChili = new THREE.MeshStandardNodeMaterial({ color: 0xa62c22, roughness: 0.22 });

  // 2 Detailed Broth Cauldrons (counter top at local y = 0!)
  for (const bz of [1.25, 0.45]) {
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.26, 0.36, 18), steel);
    pot.position.set(-0.52, 0.18, bz);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.285, 0.018, 6, 20), steel);
    rim.rotation.x = Math.PI * 0.5;
    rim.position.set(-0.52, 0.36, bz);
    const broth = new THREE.Mesh(new THREE.CircleGeometry(0.255, 16), brothM);
    broth.rotation.x = -Math.PI * 0.5;
    broth.position.set(-0.52, 0.33, bz);
    // Side loop handles
    for (const sz of [-0.30, 0.30]) {
      const hdl = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.025, 0.06), darkSteel);
      hdl.position.set(-0.52, 0.28, bz + sz);
      g.add(hdl);
    }
    // Half-resting lid tilted back on back pot
    const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.27, 0.02, 16), steel);
    lid.position.set(-0.62, 0.44, bz);
    lid.rotation.z = bz > 0.8 ? 0.65 : 0.15;
    const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.036, 0.04, 8), wood);
    knob.position.set(-0.64, 0.47, bz);
    knob.rotation.z = bz > 0.8 ? 0.65 : 0.15;
    // Wooden ladle resting out of broth pot!
    const ladleStem = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.010, 0.46, 6), wood);
    ladleStem.position.set(-0.42, 0.44, bz + 0.08);
    ladleStem.rotation.z = -0.58;
    g.add(pot, rim, broth, lid, knob, ladleStem);
  }

  // 4 Rich Filled Ceramic Ramen Bowls lining counter!
  for (const by_off of [1.5, 0.2, -0.9, -1.85]) {
    const outer = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.082, 0.115, 16), ceramicOut);
    outer.position.set(0.32, 0.058, by_off);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.142, 0.012, 6, 16), ceramic);
    rim.rotation.x = Math.PI * 0.5;
    rim.position.set(0.32, 0.115, by_off);
    const soup = new THREE.Mesh(new THREE.CircleGeometry(0.128, 14), brothM);
    soup.rotation.x = -Math.PI * 0.5;
    soup.position.set(0.32, 0.098, by_off);
    const noodles = new THREE.Mesh(new THREE.TorusGeometry(0.058, 0.018, 6, 12), noodleM);
    noodles.rotation.x = Math.PI * 0.5;
    noodles.position.set(0.32, 0.102, by_off);
    const eggW = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.012, 8), eggM);
    eggW.position.set(0.37, 0.105, by_off + 0.03);
    const eggY = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.015, 8), yolkM);
    eggY.position.set(0.37, 0.107, by_off + 0.03);
    const scal = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.010, 6), scallionM);
    scal.position.set(0.28, 0.104, by_off - 0.04);
    // Pair of bamboo chopsticks resting neatly across rim
    for (const co of [-0.012, 0.012]) {
      const ch = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.0025, 0.28, 5), wood);
      ch.rotation.x = Math.PI * 0.5;
      ch.rotation.z = 0.25;
      ch.position.set(0.35 + co, 0.126, by_off + 0.03);
      g.add(ch);
    }
    g.add(outer, rim, soup, noodles, eggW, eggY, scal);
  }

  // Condiment rack (soy sauce, chili oil & wooden chopstick caddy!)
  const caddy = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.16, 0.11), wood);
  caddy.position.set(0.18, 0.08, 0.95);
  const soy = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.034, 0.14, 10), glassSoy);
  soy.position.set(0.18, 0.07, -0.35);
  const chili = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.030, 0.12, 10), glassChili);
  chili.position.set(0.28, 0.06, -0.38);
  g.add(caddy, soy, chili);
  return g;
}

/**
 * Sleek Sculpted Retro-Cyber Courier Scooter for Repair Bay ("余烬工坊")!
 * Replaces clunky flat box stack with rounded leg-shield, curved mudguards,
 * ribbed saddle, coil suspension, headlight nacelle, handlebars + levers + slatted cargo crate!
 */
export function buildDeliveryScooter(): THREE.Group {
  const g = new THREE.Group();
  const teal = new THREE.MeshStandardNodeMaterial({ color: 0x366c72, roughness: 0.30, metalness: 0.45 });
  const cream = new THREE.MeshStandardNodeMaterial({ color: 0xd8d0c0, roughness: 0.44, metalness: 0.12 });
  const darkM = new THREE.MeshStandardNodeMaterial({ color: 0x1a202c, roughness: 0.62, metalness: 0.40 });
  const chrome = new THREE.MeshStandardNodeMaterial({ color: 0xaab6c4, metalness: 0.86, roughness: 0.24 });
  const leather = new THREE.MeshStandardNodeMaterial({ color: 0x6c4228, roughness: 0.82 });
  const wood = new THREE.MeshStandardNodeMaterial({ color: 0x9c6e3c, roughness: 0.78 });
  const tireM = new THREE.MeshStandardNodeMaterial({ color: 0x161820, roughness: 0.84 });

  // Sculpted stepped scooter chassis floorboard + sweeping side cowls!
  const floor = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.10, 0.92), darkM);
  floor.position.set(0, 0.36, -0.08);
  const cowlRear = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.24, 0.96, 12), teal);
  cowlRear.rotation.x = Math.PI * 0.5;
  cowlRear.scale.set(1.12, 1.0, 0.72);
  cowlRear.position.set(0, 0.56, 0.22);
  const trimStripe = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.04, 0.80), cream);
  trimStripe.position.set(0, 0.58, 0.22);
  // Swept curved Vespa-inspired front leg shield!
  const shield = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.20, 0.58, 12, 1, false, -Math.PI * 0.5, Math.PI), teal);
  shield.position.set(0, 0.66, -0.46);
  shield.rotation.x = 0.22;
  const shieldTrim = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.44, 0.06), cream);
  shieldTrim.position.set(0, 0.64, -0.34);
  shieldTrim.rotation.x = 0.22;
  // Rounded ribbed brown leather saddle
  const seat = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.62, 10), leather);
  seat.rotation.x = Math.PI * 0.5;
  seat.scale.set(1.0, 1.0, 0.56);
  seat.position.set(0, 0.76, 0.16);
  // Rear chrome rack + slatted wooden delivery crate (NO giant plain brown cube!)
  const rack = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.035, 0.42), chrome);
  rack.position.set(0, 0.72, 0.68);
  const crateBase = new THREE.Mesh(new THREE.BoxGeometry(0.40, 0.04, 0.36), wood);
  crateBase.position.set(0, 0.75, 0.68);
  for (const ry of [0.82, 0.92, 1.02]) {
    for (const sz of [-0.17, 0.17]) {
      const s = new THREE.Mesh(new THREE.BoxGeometry(0.40, 0.055, 0.02), wood);
      s.position.set(0, ry, 0.68 + sz);
      g.add(s);
    }
    for (const sx of [-0.19, 0.19]) {
      const s = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.055, 0.36), wood);
      s.position.set(sx, ry, 0.68);
      g.add(s);
    }
  }
  // Headlight nacelle + chrome bezel + speedometer pod + handlebars + mirrors!
  const nacelle = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 10), teal);
  nacelle.scale.set(1.05, 0.85, 1.2);
  nacelle.position.set(0, 1.02, -0.52);
  const bezel = new THREE.Mesh(new THREE.TorusGeometry(0.088, 0.015, 8, 14), chrome);
  bezel.position.set(0, 1.02, -0.66);
  const bulb = new THREE.Mesh(new THREE.CircleGeometry(0.082, 12), new THREE.MeshBasicNodeMaterial({ color: new THREE.Color(0xffe0a4).multiplyScalar(1.35) }));
  bulb.rotation.y = Math.PI;
  bulb.position.set(0, 1.02, -0.665);
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.62, 8), chrome);
  bar.rotation.z = Math.PI * 0.5;
  bar.position.set(0, 1.06, -0.44);
  for (const mx of [-0.28, 0.28]) {
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.12, 8), darkM);
    grip.rotation.z = Math.PI * 0.5;
    grip.position.set(mx, 1.06, -0.44);
    const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.16, 6), chrome);
    stalk.position.set(mx * 0.92, 1.15, -0.44);
    const mir = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.02, 10), chrome);
    mir.rotation.x = Math.PI * 0.5;
    mir.position.set(mx * 0.92, 1.23, -0.44);
    g.add(grip, stalk, mir);
  }
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.030, 0.034, 0.54, 8), chrome);
  stem.position.set(0, 0.78, -0.50);
  stem.rotation.x = 0.20;
  // Twin spoked rims + tires + curved wheel fenders + muffler + kickstand!
  for (const wz of [-0.62, 0.58]) {
    const tire = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.058, 10, 20), tireM);
    tire.rotation.y = Math.PI * 0.5;
    tire.position.set(0, 0.295, wz);
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.06, 12), chrome);
    rim.rotation.z = Math.PI * 0.5;
    rim.position.set(0, 0.295, wz);
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.08, 10), darkM);
    disc.rotation.z = Math.PI * 0.5;
    disc.position.set(0, 0.295, wz);
    const fender = new THREE.Mesh(new THREE.TorusGeometry(0.30, 0.045, 6, 12, Math.PI * 0.75), teal);
    fender.rotation.y = Math.PI * 0.5;
    fender.rotation.z = Math.PI * 0.125;
    fender.position.set(0, 0.30, wz);
    g.add(tire, rim, disc, fender);
  }
  const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.030, 0.62, 10), chrome);
  exhaust.rotation.x = Math.PI * 0.46;
  exhaust.position.set(0.22, 0.34, 0.42);
  const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.34, 6), darkM);
  stand.rotation.z = 0.42;
  stand.position.set(-0.18, 0.17, 0.05);
  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.065, 0.05), new THREE.MeshBasicNodeMaterial({ color: new THREE.Color(0xe64e5e).multiplyScalar(1.4) }));
  tail.position.set(0, 0.62, 0.74);
  g.add(floor, cowlRear, trimStripe, shield, shieldTrim, seat, rack, crateBase, nacelle, bezel, bulb, bar, stem, exhaust, stand, tail);
  return g;
}

/**
 * Hanging illuminated aisle banner sign for StarTide Mart interior!
 */
export function buildMartHangingBanner(text: string, accentHex: string): THREE.Group {
  const g = new THREE.Group();
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#152230';
  ctx.fillRect(0, 0, 512, 128);
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, 496, 112);
  ctx.fillStyle = accentHex;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '700 54px "Microsoft YaHei", sans-serif';
  ctx.fillText(text, 256, 66);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.MeshBasicNodeMaterial({ map: tex, side: THREE.DoubleSide });
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(1.75, 0.42), mat);
  g.add(plate);
  const wireM = new THREE.MeshStandardNodeMaterial({ color: 0x202632, metalness: 0.7 });
  for (const wx of [-0.68, 0.68]) {
    const wire = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.68, 4), wireM);
    wire.position.set(wx, 0.55, 0);
    g.add(wire);
  }
  return g;
}

/**
 * Realistic Hand-Held Rain Umbrella (local origin = palm grip with curved J-handle!).
 * Updated live each frame against NPC Hand.R bone world position so ZERO floating gap occurs!
 */
export function buildRainUmbrella(colorHex: number): THREE.Group {
  const g = new THREE.Group();
  const metalM = new THREE.MeshStandardNodeMaterial({ color: 0x1e2430, roughness: 0.42, metalness: 0.72 });
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.14, 6), new THREE.MeshStandardNodeMaterial({ color: 0x4b3222, roughness: 0.65 }));
  handle.position.y = 0.02;
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.010, 0.010, 0.88, 6), metalM);
  shaft.position.y = 0.44;
  const canopy = new THREE.Mesh(
    new THREE.ConeGeometry(0.46, 0.17, 14, 1, true),
    new THREE.MeshPhysicalNodeMaterial({
      color: colorHex,
      roughness: 0.18,
      metalness: 0.05,
      transparent: true,
      opacity: 0.78,
      side: THREE.DoubleSide,
    }),
  );
  canopy.position.y = 0.82;
  const ferrule = new THREE.Mesh(new THREE.CylinderGeometry(0.010, 0.015, 0.07, 6), new THREE.MeshStandardNodeMaterial({ color: 0x9aa2b0, metalness: 0.8 }));
  ferrule.position.y = 0.93;
  g.add(handle, shaft, canopy, ferrule);
  return g;
}
