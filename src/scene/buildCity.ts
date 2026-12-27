import * as THREE from 'three/webgpu';
import {
  createSkyDomeMaterial,
  createCityFacadeMaterial,
  createCathedralHaloMaterial,
} from '../materials/tslShaders';
import { createSkySignTexture, createSoftGlowTexture } from './artTextures';
import { PALETTE } from './constants';
import { batchGroupByMaterial } from '../district/districtProps';

export interface CityHandles {
  group: THREE.Group;
  update: (elapsed: number, dt: number, rainStrength: number) => void;
  setCathedralRoot: (cathedral: THREE.Object3D) => void;
}

function mulberry32(seed: number) {
  return () => {
    let t = (seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface TrafficAgent {
  laneY: number;
  laneZ: number;
  xStart: number;
  xEnd: number;
  speed: number;
  progress: number;
  dir: number;
  scale: number;
  curveAmp: number;
}

export function buildCity(): CityHandles {
  const rand = mulberry32(20261227);
  const group = new THREE.Group();
  group.name = 'EmberCity_Exterior';

  // ===== 1. SKY DOME (Custom TSL Nocturnal Journey-inspired gradient) =====
  const skyDome = new THREE.Mesh(
    new THREE.SphereGeometry(480, 36, 24),
    createSkyDomeMaterial(),
  );
  skyDome.name = 'SkyDome';
  group.add(skyDome);

  // ===== 2. LAYERED METROPOLIS TOWERS (Near, Mid, Far curved amphitheater) =====
  const matNear = createCityFacadeMaterial(0x0c1324, 0.34);
  const matMid = createCityFacadeMaterial(0x111c34, 0.30);
  const matFar = createCityFacadeMaterial(0x182644, 0.24);
  const matSolidCap = new THREE.MeshStandardNodeMaterial({
    color: 0x0b1222,
    roughness: 0.72,
    metalness: 0.35,
  });
  const matBridge = new THREE.MeshStandardNodeMaterial({
    color: 0x0d1528,
    roughness: 0.62,
    metalness: 0.45,
  });
  const matStripWarm = new THREE.MeshBasicNodeMaterial({
    color: new THREE.Color(PALETTE.cityWindowWarm).multiplyScalar(1.65),
  });
  const matStripTeal = new THREE.MeshBasicNodeMaterial({
    color: new THREE.Color(PALETTE.cityAccentTeal).multiplyScalar(1.35),
  });
  const matStripRose = new THREE.MeshBasicNodeMaterial({
    color: new THREE.Color(PALETTE.cityAccentRose).multiplyScalar(1.45),
  });

  const staticCityBag = new THREE.Group();
  staticCityBag.name = 'StaticCityTowers';

  // Subtle vertical light fin + horizontal sculpted pilasters on hero towers
  function addSteppedTower(
    x: number,
    z: number,
    topY: number,
    baseW: number,
    baseD: number,
    mat: THREE.Material,
    tierCount: number,
    isHero: boolean,
  ) {
    const baseY = -150;
    const totalH = topY - baseY;
    const tGroup = new THREE.Group();
    tGroup.position.set(x, 0, z);

    // Lower podium / main shaft
    const shaftH = totalH * (tierCount >= 2 ? 0.74 : 0.90);
    const shaft = new THREE.Mesh(new THREE.BoxGeometry(baseW, shaftH, baseD), mat);
    shaft.position.y = baseY + shaftH * 0.5;
    tGroup.add(shaft);

    let currY = baseY + shaftH;
    let cw = baseW;
    let cd = baseD;
    for (let t = 1; t < tierCount; t++) {
      cw *= 0.76 - rand() * 0.08;
      cd *= 0.76 - rand() * 0.08;
      const th = (totalH * 0.24) / (tierCount - 1) * (0.85 + rand() * 0.35);
      const step = new THREE.Mesh(new THREE.BoxGeometry(cw, th, cd), mat);
      step.position.y = currY + th * 0.5;
      tGroup.add(step);

      // Clean architectural cornice collar strip on hero/near towers
      if (isHero) {
        const accentMat = rand() > 0.75 ? matStripTeal : (rand() > 0.85 ? matStripRose : matStripWarm);
        const rim = new THREE.Mesh(new THREE.BoxGeometry(cw + 0.45, 0.35, cd + 0.45), accentMat);
        rim.position.y = currY + th - 0.5;
        tGroup.add(rim);
      }
      currY += th;
    }

    // Mechanical penthouse cap & spire/HVAC silhouettes
    const capH = 2.0 + rand() * 4.5;
    const cap = new THREE.Mesh(new THREE.BoxGeometry(cw * 0.58, capH, cd * 0.58), matSolidCap);
    cap.position.y = currY + capH * 0.5;
    tGroup.add(cap);

    if (isHero && rand() > 0.35) {
      const mastH = 8 + rand() * 14;
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.35, mastH, 6), matSolidCap);
      mast.position.set((rand() - 0.5) * cw * 0.25, currY + capH + mastH * 0.5, 0);
      tGroup.add(mast);
      const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.55, 8, 8), matStripRose);
      beacon.position.set(mast.position.x, currY + capH + mastH, 0);
      tGroup.add(beacon);
    }

    // Subtle vertical light fin along edge of select near/mid towers (restrained!)
    if (isHero && rand() > 0.45) {
      const finMat = rand() > 0.5 ? matStripTeal : matStripWarm;
      const finH = shaftH * 0.42;
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.32, finH, 0.35), finMat);
      const sx = rand() > 0.5 ? baseW * 0.5 + 0.1 : -baseW * 0.5 - 0.1;
      fin.position.set(sx, currY - shaftH * 0.25, baseD * 0.48);
      tGroup.add(fin);
    }

    // Optional delicate sloped crown fin for futuristic variety
    if (rand() > 0.65) {
      const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.3, cw * 0.42, 6 + rand() * 8, 4), matSolidCap);
      crown.rotation.y = Math.PI * 0.25;
      crown.position.y = currY + capH + 2.5;
      tGroup.add(crown);
    }

    staticCityBag.add(tGroup);
  }

  // Keep a poetic CENTRAL VISTA CORRIDOR clear around X = -12..+22 so the distant Gothic Cathedral stands majestically framed!
  function isInCathedralSightline(x: number, z: number): boolean {
    if (z < -22 && z > -220) {
      const cathX = 4.0;
      const corridorHalf = 14 + Math.abs(z) * 0.085;
      return Math.abs(x - cathX) < corridorHalf;
    }
    return false;
  }

  // Near Hero Towers (Z: -32 to -78, framing left & right of panoramic bay like Ref 3 & Ref 5!)
  const heroTowers: Array<[number, number, number, number, number, number]> = [
    [-26, -38, 12, 14, 13, 3],
    [-42, -52, 24, 18, 16, 3],
    [-19, -58, -8, 11, 12, 2],
    [-55, -35, 6, 15, 14, 2],
    [29, -40, 14, 15, 13, 3],
    [46, -54, 26, 19, 17, 3],
    [22, -64, -4, 12, 12, 2],
    [58, -32, 4, 16, 14, 2],
    [-68, -68, 30, 22, 18, 3],
    [72, -70, 28, 22, 18, 3],
    // Subtle lower canyon rooftops directly visible looking down from window edge
    [-10, -34, -22, 12, 12, 2],
    [13, -36, -18, 13, 12, 2],
    [-2, -48, -28, 16, 14, 1],
    [-34, -28, -14, 13, 13, 2],
    [37, -26, -12, 14, 13, 2],
    // Side framing towers visible through the West angled corner window!
    [-32, -8, 10, 14, 15, 2],
    [-44, 6, 18, 16, 16, 3],
    [-38, 22, 4, 14, 14, 2],
    [-56, -16, 22, 18, 16, 2],
  ];
  for (const [x, z, topY, w, d, tiers] of heroTowers) {
    addSteppedTower(x, z, topY, w, d, matNear, tiers, true);
  }

  // Mid-distance varied urban blocks (Z: -80 to -168)
  for (let i = 0; i < 68; i++) {
    const angle = (rand() - 0.5) * Math.PI * 1.15;
    const dist = 76 + rand() * 88;
    const x = Math.sin(angle) * dist * 1.38;
    const z = -Math.cos(angle) * dist;
    if (z > -20 || isInCathedralSightline(x, z)) continue;
    const distFactor = Math.min(1, Math.abs(x) / 90);
    const topY = -28 + rand() * 44 + distFactor * 26;
    const w = 10 + rand() * 14;
    const d = 10 + rand() * 13;
    addSteppedTower(x, z, topY, w, d, matMid, rand() > 0.45 ? 3 : 2, rand() > 0.72);
  }

  // Far horizon skyline ring flanking the sacred Cathedral mist (Z: -175 to -310)
  for (let i = 0; i < 90; i++) {
    const angle = (rand() - 0.5) * Math.PI * 1.35;
    const dist = 180 + rand() * 125;
    const x = Math.sin(angle) * dist * 1.32;
    const z = -Math.cos(angle) * dist;
    if (z > -40) continue;
    // Keep slightly lower right behind cathedral center so twin spires break the sky cleanly!
    const centerDip = Math.abs(x - 4) < 38 ? -24 : 0;
    const topY = -18 + rand() * 58 + centerDip;
    addSteppedTower(x, z, topY, 12 + rand() * 20, 12 + rand() * 18, matFar, rand() > 0.5 ? 2 : 1, false);
  }

  // ===== 3. ELEVATED SKY-BRIDGES & MONORAIL TRANSIT SPANS =====
  const bridgeSpecs = [
    { y: -12, z: -48, span: 120, mat: matBridge, strip: matStripTeal },
    { y: -22, z: -76, span: 190, mat: matBridge, strip: matStripWarm },
    { y: -4, z: -112, span: 220, mat: matBridge, strip: matStripWarm },
  ];
  for (const b of bridgeSpecs) {
    const deck = new THREE.Mesh(new THREE.BoxGeometry(b.span, 1.35, 3.8), b.mat);
    deck.position.set(0, b.y, b.z);
    staticCityBag.add(deck);
    const rail = new THREE.Mesh(new THREE.BoxGeometry(b.span, 0.28, 0.22), b.strip);
    rail.position.set(0, b.y + 0.82, b.z + 1.9);
    staticCityBag.add(rail);
  }

  // Merge ~600+ static tower/cap/fin/bridge meshes down into ~7 draw calls!
  const batchedCity = batchGroupByMaterial(staticCityBag, false);
  batchedCity.traverse((o) => { (o as THREE.Mesh).receiveShadow = false; });
  group.add(batchedCity);

  // ===== 4. RESTRAINED ARCHITECTURAL SKY-SIGNS (Minimalist poetic neon!) =====
  const signConfigs = [
    { text: '星烬', color: '#e6b272', pos: [-20.5, 4.5, -31.2] as [number, number, number], size: [2.8, 7.6] as [number, number], vertical: true },
    { text: '静雨', color: '#6ec4c0', pos: [22.2, 6.2, -33.2] as [number, number, number], size: [2.6, 7.2] as [number, number], vertical: true },
    { text: 'AETHER', color: '#d48292', pos: [-34.0, 16.5, -43.5] as [number, number, number], size: [9.0, 2.8] as [number, number], vertical: false },
    { text: 'NOCTURNE', color: '#78b4de', pos: [38.5, 19.2, -45.2] as [number, number, number], size: [10.0, 2.9] as [number, number], vertical: false },
  ];
  for (const s of signConfigs) {
    const tex = createSkySignTexture(s.text, s.color, s.vertical);
    const smat = new THREE.MeshBasicNodeMaterial({
      map: tex,
      transparent: true,
      opacity: 0.88,
    });
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(s.size[0], s.size[1]), smat);
    sign.position.set(...s.pos);
    group.add(sign);
  }

  // ===== 5. ETHEREAL JOURNEY/ABZU CATHEDRAL HALO & VOLUMETRIC LIGHT SHAFTS =====
  const cathGroup = new THREE.Group();
  cathGroup.name = 'Cathedral_Anchor';
  // Positioned right in the misty skyline corridor at Z = -205!
  // Matches the Phase 2 Cathedral of Sacred Light (79m tall -> scaled 1.22x to ~96m crowning gracefully in north window!)
  cathGroup.position.set(4.0, -60.0, -205.0);
  cathGroup.scale.setScalar(1.22);
  group.add(cathGroup);

  // Soft vertical volumetric light pillar cradling the Gothic Cathedral spires (subtle Journey poetic beam!)
  const pillarMat1 = createCathedralHaloMaterial(0x6e9ee0, 0.36);
  const pillar1 = new THREE.Mesh(new THREE.PlaneGeometry(148, 300), pillarMat1);
  pillar1.position.set(4.0, 44.0, -226.0);
  group.add(pillar1);

  const pillarMat2 = createCathedralHaloMaterial(0xf0c17a, 0.16);
  const pillar2 = new THREE.Mesh(new THREE.PlaneGeometry(58, 250), pillarMat2);
  pillar2.position.set(4.0, 32.0, -222.0);
  group.add(pillar2);

  // Low atmospheric luminous mist veil layers weaving between city tiers (deep indigo depth!)
  const mistMat = new THREE.MeshBasicNodeMaterial({
    color: 0x1f335c,
    transparent: true,
    opacity: 0.11,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  for (const [my, mz, mw, mh, op] of [
    [-34, -82, 420, 48, 0.10],
    [-22, -138, 480, 62, 0.14],
    [-12, -182, 520, 74, 0.16],
  ] as Array<[number, number, number, number, number]>) {
    const m = mistMat.clone();
    m.opacity = op;
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(mw, mh), m);
    plane.position.set(0, my, mz);
    group.add(plane);
  }

  // ===== 6. ANIMATED FLYING TRAFFIC & LIGHT TRAILS =====
  // Keep aerial lanes gracefully framing upper sky & lower canyon without crossing directly over the rose window
  const agentCount = 42;
  const agents: TrafficAgent[] = [];
  for (let i = 0; i < agentCount; i++) {
    const dir = rand() > 0.5 ? 1 : -1;
    const highLane = i % 2 === 0;
    agents.push({
      laneY: highLane ? 4.0 + rand() * 24.0 : -38.0 + rand() * 14.0,
      laneZ: -38 - rand() * 125,
      xStart: dir > 0 ? -155 : 155,
      xEnd: dir > 0 ? 155 : -155,
      speed: 0.028 + rand() * 0.068,
      progress: rand(),
      dir,
      scale: 0.58 + rand() * 0.65,
      curveAmp: (rand() - 0.5) * 4.0,
    });
  }

  // Sleek distant sci-fi aerial traffic lights (minimal silhouette + soft delicate glow trails!)
  const vehBodyGeo = new THREE.BoxGeometry(1.4, 0.28, 0.65);
  const vehBodyMat = new THREE.MeshBasicNodeMaterial({ color: 0x090f1d });
  const vehBodyMesh = new THREE.InstancedMesh(vehBodyGeo, vehBodyMat, agentCount);

  const headGeo = new THREE.BoxGeometry(0.65, 0.16, 0.42);
  const headMat = new THREE.MeshBasicNodeMaterial({ color: new THREE.Color(0xffdfa8).multiplyScalar(2.6) });
  const headMesh = new THREE.InstancedMesh(headGeo, headMat, agentCount);

  const tailGeo = new THREE.BoxGeometry(4.2, 0.08, 0.18);
  const tailMat = new THREE.MeshBasicNodeMaterial({
    color: new THREE.Color(0xe68478).multiplyScalar(1.9),
    transparent: true,
    opacity: 0.48,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const tailMesh = new THREE.InstancedMesh(tailGeo, tailMat, agentCount);

  group.add(vehBodyMesh, headMesh, tailMesh);

  // ===== 7. DYNAMIC 3D RAIN CURTAIN OUTSIDE PANORAMIC GLASS =====
  const rainCount = 920;
  const rainPositions = new Float32Array(rainCount * 3);
  const rainSpeeds = new Float32Array(rainCount);
  for (let i = 0; i < rainCount; i++) {
    // Keep strictly outside the apartment footprint (Z < -4.2 or X < -6.3)
    const onSide = i < 160;
    if (onSide) {
      rainPositions[i * 3] = -6.4 - rand() * 14.0;
      rainPositions[i * 3 + 2] = -3.8 + rand() * 9.0;
    } else {
      rainPositions[i * 3] = (rand() - 0.5) * 44.0;
      rainPositions[i * 3 + 2] = -4.25 - rand() * 28.0;
    }
    rainPositions[i * 3 + 1] = -8.0 + rand() * 20.0;
    rainSpeeds[i] = 16.0 + rand() * 9.5;
  }

  // Animate falling rain streaks outside windows (subtle fine backlit sheen!)
  const dropGeo = new THREE.BoxGeometry(0.008, 0.72, 0.008);
  const dropMat = new THREE.MeshBasicNodeMaterial({
    color: 0x8fb0e0,
    transparent: true,
    opacity: 0.16,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const rainMesh = new THREE.InstancedMesh(dropGeo, dropMat, rainCount);
  group.add(rainMesh);

  // Subtle distant warm halo dot near cathedral rose window so it blooms softly
  const glowTex = createSoftGlowTexture();
  const roseSpriteMat = new THREE.SpriteMaterial({
    map: glowTex,
    color: 0xf7c57c,
    transparent: true,
    opacity: 0.36,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const roseSprite = new THREE.Sprite(roseSpriteMat);
  roseSprite.position.set(4.0, -24.5, -182.0);
  roseSprite.scale.set(28, 28, 1);
  group.add(roseSprite);

  const dummy = new THREE.Object3D();

  return {
    group,
    setCathedralRoot(cathedral: THREE.Object3D) {
      cathGroup.add(cathedral);
    },
    update(elapsed: number, dt: number, rainStrength: number) {
      // Animate aerial traffic lanes
      for (let i = 0; i < agentCount; i++) {
        const a = agents[i];
        a.progress = (a.progress + dt * a.speed) % 1.0;
        const x = THREE.MathUtils.lerp(a.xStart, a.xEnd, a.progress);
        const y = a.laneY + Math.sin(a.progress * Math.PI * 2 + i) * a.curveAmp * 0.22;
        const z = a.laneZ + Math.cos(a.progress * Math.PI + i * 0.3) * a.curveAmp;

        dummy.position.set(x, y, z);
        dummy.rotation.set(0, a.dir > 0 ? 0 : Math.PI, 0);
        dummy.scale.setScalar(a.scale);
        dummy.updateMatrix();
        vehBodyMesh.setMatrixAt(i, dummy.matrix);

        dummy.position.set(x + a.dir * 0.85 * a.scale, y, z);
        dummy.updateMatrix();
        headMesh.setMatrixAt(i, dummy.matrix);

        dummy.position.set(x - a.dir * 2.8 * a.scale, y, z);
        dummy.updateMatrix();
        tailMesh.setMatrixAt(i, dummy.matrix);
      }
      vehBodyMesh.instanceMatrix.needsUpdate = true;
      headMesh.instanceMatrix.needsUpdate = true;
      tailMesh.instanceMatrix.needsUpdate = true;

      // Animate falling rain streaks outside windows
      dropMat.opacity = 0.04 + rainStrength * 0.15;
      for (let i = 0; i < rainCount; i++) {
        let y = rainPositions[i * 3 + 1] - rainSpeeds[i] * dt * (0.4 + rainStrength * 0.8);
        if (y < -8.0) y = 12.0;
        rainPositions[i * 3 + 1] = y;
        const x = rainPositions[i * 3];
        const z = rainPositions[i * 3 + 2];
        dummy.position.set(x, y, z);
        dummy.rotation.set(0, 0, -0.09);
        dummy.scale.set(1, 0.7 + rainStrength * 0.7, 1);
        dummy.updateMatrix();
        rainMesh.setMatrixAt(i, dummy.matrix);
      }
      rainMesh.instanceMatrix.needsUpdate = true;

      // Gentle breathing pulse on cathedral rose glow
      roseSpriteMat.opacity = 0.32 + Math.sin(elapsed * 0.45) * 0.04;
    },
  };
}
