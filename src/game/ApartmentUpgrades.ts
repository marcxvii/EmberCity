import * as THREE from 'three/webgpu';
import { createSoftGlowTexture } from '../scene/artTextures';
import { ROOM } from '../scene/constants';
import type { CollectibleId, UpgradeId } from './types';

/**
 * Physical 3D upgrades & discovered rare collectibles displayed right inside the 58F Penthouse!
 * Every purchase and exploration reward visibly transforms the player's home.
 */
export class ApartmentUpgrades {
  public readonly group = new THREE.Group();
  private upgradeNodes = new Map<UpgradeId, THREE.Group>();
  private collectibleNodes = new Map<CollectibleId, THREE.Group>();
  private restoredBeacon: THREE.Group;
  private beaconGlowMat: THREE.MeshBasicNodeMaterial;
  private crystalMesh: THREE.Mesh | null = null;
  private stringBulbs: THREE.MeshBasicNodeMaterial[] = [];

  constructor() {
    this.group.name = 'Apartment_Upgrades_And_Relics';
    this.buildAllUpgrades();
    this.buildAllCollectibles();

    // Restored Cathedral Skyline Aurora Pillar (visible through panoramic north window once Chapter 1 climaxes!)
    this.restoredBeacon = new THREE.Group();
    const glowTex = createSoftGlowTexture();
    this.beaconGlowMat = new THREE.MeshBasicNodeMaterial({
      map: glowTex,
      color: 0xffd28c,
      transparent: true,
      opacity: 0.48,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const pillar = new THREE.Mesh(new THREE.PlaneGeometry(72, 340), this.beaconGlowMat);
    pillar.position.set(4.0, 56.0, -214.0);
    const halo = new THREE.Mesh(
      new THREE.PlaneGeometry(98, 98),
      new THREE.MeshBasicNodeMaterial({
        map: glowTex,
        color: 0xffe4b2,
        transparent: true,
        opacity: 0.34,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    halo.position.set(4.0, -18.0, -195.0);
    this.restoredBeacon.add(pillar, halo);
    this.restoredBeacon.visible = false;
    this.group.add(this.restoredBeacon);
  }

  private buildAllUpgrades(): void {
    const brass = new THREE.MeshStandardNodeMaterial({ color: 0xcfa05a, roughness: 0.28, metalness: 0.86 });
    const darkM = new THREE.MeshStandardNodeMaterial({ color: 0x202632, roughness: 0.65 });
    const wood = new THREE.MeshStandardNodeMaterial({ color: 0x6b452c, roughness: 0.56 });

    // 1. string_lights — Warm Edison festoon string draped along North panoramic beam!
    const sl = new THREE.Group();
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-4.2, 2.86, -3.22),
      new THREE.Vector3(-2.1, 2.66, -3.48),
      new THREE.Vector3(0.0, 2.74, -3.54),
      new THREE.Vector3(2.1, 2.65, -3.48),
      new THREE.Vector3(4.2, 2.84, -3.22),
    ]);
    sl.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 32, 0.009, 6, false), darkM));
    for (let i = 1; i <= 11; i++) {
      const p = curve.getPoint(i / 12);
      const bMat = new THREE.MeshBasicNodeMaterial({ color: new THREE.Color(0xffd28c).multiplyScalar(2.4) });
      this.stringBulbs.push(bMat);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.036, 10, 8), bMat);
      bulb.position.set(p.x, p.y - 0.05, p.z);
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.018, 0.03, 8), brass);
      cap.position.set(p.x, p.y - 0.016, p.z);
      sl.add(bulb, cap);
    }
    const slPt = new THREE.PointLight(0xffbe6e, 3.8, 7.5, 1.8);
    slPt.position.set(0.0, 2.55, -3.25);
    sl.add(slPt);
    sl.visible = false;
    this.upgradeNodes.set('string_lights', sl);
    this.group.add(sl);

    // 2. feature_tree — Sculpted indoor olive/blossom accent tree by bedroom divider + warm floor uplight!
    const ft = new THREE.Group();
    ft.position.set(-2.45, 0.0, 1.35);
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.20, 0.42, 16), new THREE.MeshStandardNodeMaterial({ color: 0xb87658, roughness: 0.78 }));
    pot.position.y = 0.21;
    const soil = new THREE.Mesh(new THREE.CircleGeometry(0.24, 14), new THREE.MeshStandardNodeMaterial({ color: 0x3b2c22, roughness: 0.95 }));
    soil.rotation.x = -Math.PI * 0.5;
    soil.position.y = 0.415;
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.058, 1.38, 10), new THREE.MeshStandardNodeMaterial({ color: 0x4b382c, roughness: 0.88 }));
    trunk.position.y = 1.05;
    const leafMat = new THREE.MeshStandardNodeMaterial({ color: 0x486e54, roughness: 0.78 });
    const bloomMat = new THREE.MeshStandardNodeMaterial({ color: 0xe6c2b4, roughness: 0.82 });
    for (const [lx, ly, lz, r, isBloom] of [
      [0.0, 1.82, 0.0, 0.34, false],
      [0.24, 1.66, 0.14, 0.24, true],
      [-0.22, 1.72, -0.10, 0.26, false],
      [0.10, 1.98, -0.16, 0.22, true],
      [-0.14, 1.54, 0.20, 0.20, false],
    ] as Array<[number, number, number, number, boolean]>) {
      const puff = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 2), isBloom ? bloomMat : leafMat);
      puff.scale.set(1.1, 0.85, 1.05);
      puff.position.set(lx, ly, lz);
      ft.add(puff);
    }
    const uplight = new THREE.PointLight(0xffcb88, 2.6, 4.5, 1.9);
    uplight.position.set(0.15, 0.55, -0.18);
    ft.add(pot, soil, trunk, uplight);
    ft.visible = false;
    this.upgradeNodes.set('feature_tree', ft);
    this.group.add(ft);

    // 3. paper_lantern — Sculptural Akari rice-paper floor lantern cleanly clear of round side table!
    const pl = new THREE.Group();
    pl.position.set(3.26, 0.0, -1.52);
    const shadeMat = new THREE.MeshStandardNodeMaterial({
      color: 0xfff0d6,
      emissive: 0xffba68,
      emissiveIntensity: 1.5,
      roughness: 0.90,
    });
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.20, 0.05, 14), darkM);
    base.position.y = 0.025;
    const globe1 = new THREE.Mesh(new THREE.SphereGeometry(0.24, 20, 14), shadeMat);
    globe1.scale.set(1.0, 1.45, 1.0);
    globe1.position.y = 0.42;
    const globe2 = new THREE.Mesh(new THREE.SphereGeometry(0.18, 20, 14), shadeMat);
    globe2.scale.set(1.0, 1.25, 1.0);
    globe2.position.y = 0.92;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.20, 0.008, 6, 18), brass);
    ring.rotation.x = Math.PI * 0.5;
    ring.position.y = 0.68;
    const plPt = new THREE.PointLight(0xffbc70, 4.8, 6.2, 1.8);
    plPt.position.y = 0.72;
    pl.add(base, globe1, globe2, ring, plPt);
    pl.visible = false;
    this.upgradeNodes.set('paper_lantern', pl);
    this.group.add(pl);

    // 4. pourover_corner — Copper gooseneck kettle, carafe, ceramic mugs & oak tray on kitchen peninsula!
    const pc = new THREE.Group();
    pc.position.set(2.85, 0.90, 1.32);
    const tray = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.025, 0.36), wood);
    tray.position.y = 0.012;
    const copper = new THREE.MeshStandardNodeMaterial({ color: 0xcc7b48, roughness: 0.26, metalness: 0.85 });
    const glass = new THREE.MeshPhysicalNodeMaterial({ color: 0x3b2a22, roughness: 0.10, transparent: true, opacity: 0.78 });
    const kettle = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.088, 0.16, 16), copper);
    kettle.position.set(-0.14, 0.10, 0.0);
    const carafe = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.072, 0.15, 16), glass);
    carafe.position.set(0.05, 0.095, -0.02);
    const dripper = new THREE.Mesh(new THREE.ConeGeometry(0.068, 0.085, 14), new THREE.MeshStandardNodeMaterial({ color: 0xf2ece0, roughness: 0.35 }));
    dripper.rotation.x = Math.PI;
    dripper.position.set(0.05, 0.20, -0.02);
    for (const [mx, mz] of [[0.19, 0.07], [0.18, -0.08]]) {
      const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.034, 0.085, 12), new THREE.MeshStandardNodeMaterial({ color: 0xe6d6c0, roughness: 0.42 }));
      mug.position.set(mx, 0.065, mz);
      pc.add(mug);
    }
    pc.add(tray, kettle, carafe, dripper);
    pc.visible = false;
    this.upgradeNodes.set('pourover_corner', pc);
    this.group.add(pc);

    // 5. vinyl_rack — Backlit walnut record display stand beside credenza!
    const vr = new THREE.Group();
    vr.position.set(5.32, 0.0, -2.55);
    const stand = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.78, 0.62), wood);
    stand.position.y = 0.39;
    const led = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 0.56), new THREE.MeshBasicNodeMaterial({ color: new THREE.Color(0xffc078).multiplyScalar(2.0) }));
    led.position.set(-0.20, 0.76, 0);
    const sleeveCols = [0x467882, 0xc86e5c, 0xd8a856, 0x3b486e, 0x8a647c];
    sleeveCols.forEach((col, i) => {
      const s = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.32, 0.022), new THREE.MeshStandardNodeMaterial({ color: col, roughness: 0.65 }));
      s.position.set(0.0, 0.94, -0.18 + i * 0.09);
      s.rotation.x = 0.14;
      vr.add(s);
    });
    const vrPt = new THREE.PointLight(0xffb468, 2.2, 4.0, 1.9);
    vrPt.position.set(-0.35, 0.96, 0);
    vr.add(stand, led, vrPt);
    vr.visible = false;
    this.upgradeNodes.set('vinyl_rack', vr);
    this.group.add(vr);
  }

  private buildAllCollectibles(): void {
    const brass = new THREE.MeshStandardNodeMaterial({ color: 0xdca85c, roughness: 0.24, metalness: 0.88 });

    // 1. tuning_fork on workspace desk right corner
    const tf = new THREE.Group();
    tf.position.set(-4.68, 0.77, -0.92);
    tf.add(new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.11, 8), brass));
    for (const sx of [-0.026, 0.026]) {
      const prong = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.16, 8), brass);
      prong.position.set(sx, 0.10, 0);
      tf.add(prong);
    }
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.055, 0.025, 12), new THREE.MeshStandardNodeMaterial({ color: 0x3a2c24, roughness: 0.65 }));
    base.position.y = -0.04;
    tf.add(base);
    tf.visible = false;
    this.collectibleNodes.set('tuning_fork', tf);
    this.group.add(tf);

    // 2. harbor_vinyl upright on credenza
    const hv = new THREE.Group();
    hv.position.set(5.42, 0.88, -1.62);
    const sleeve = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.30, 0.30), new THREE.MeshStandardNodeMaterial({ color: 0x26485c, roughness: 0.55 }));
    const goldEdge = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.012, 20), new THREE.MeshStandardNodeMaterial({ color: 0x161a24, roughness: 0.2 }));
    goldEdge.rotation.z = Math.PI * 0.5;
    goldEdge.position.set(0.01, 0, -0.09);
    hv.add(sleeve, goldEdge);
    hv.visible = false;
    this.collectibleNodes.set('harbor_vinyl', hv);
    this.group.add(hv);

    // 3. harbor_camera on bookshelf middle shelf
    const hc = new THREE.Group();
    hc.position.set(5.42, 1.48, -1.32);
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.11, 0.16), new THREE.MeshStandardNodeMaterial({ color: 0x242830, roughness: 0.45, metalness: 0.6 }));
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.040, 0.06, 14), brass);
    lens.rotation.z = Math.PI * 0.5;
    lens.position.set(-0.06, 0, 0);
    hc.add(body, lens);
    hc.visible = false;
    this.collectibleNodes.set('harbor_camera', hc);
    this.group.add(hc);

    // 4. amber_crystal glowing softly on living-room coffee table!
    const ac = new THREE.Group();
    ac.position.set(0.55, 0.48, -1.24);
    const cm = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.075, 0),
      new THREE.MeshBasicNodeMaterial({ color: new THREE.Color(0xffb85e).multiplyScalar(2.1) }),
    );
    cm.scale.set(0.8, 1.45, 0.8);
    this.crystalMesh = cm;
    const cp = new THREE.PointLight(0xffb054, 1.6, 3.2, 2.0);
    cp.position.y = 0.06;
    ac.add(cm, cp);
    ac.visible = false;
    this.collectibleNodes.set('amber_crystal', ac);
    this.group.add(ac);

    // 5. wishing_bottle on window sill right side
    const wb = new THREE.Group();
    wb.position.set(1.22, 0.36 + 0.09, -3.55);
    const btl = new THREE.Mesh(
      new THREE.CylinderGeometry(0.045, 0.052, 0.18, 14),
      new THREE.MeshPhysicalNodeMaterial({ color: 0x9ce2ce, roughness: 0.14, transparent: true, opacity: 0.65 }),
    );
    const note = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.09, 0.012), new THREE.MeshStandardNodeMaterial({ color: 0xf6eedc, roughness: 0.85 }));
    const cork = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.028, 0.04, 10), new THREE.MeshStandardNodeMaterial({ color: 0x8a6440, roughness: 0.9 }));
    cork.position.y = 0.105;
    wb.add(btl, note, cork);
    wb.visible = false;
    this.collectibleNodes.set('wishing_bottle', wb);
    this.group.add(wb);
  }

  sync(upgrades: UpgradeId[], collectibles: CollectibleId[], cathedralClimaxDone: boolean): void {
    for (const [id, grp] of this.upgradeNodes) grp.visible = upgrades.includes(id);
    for (const [id, grp] of this.collectibleNodes) grp.visible = collectibles.includes(id);
    this.restoredBeacon.visible = cathedralClimaxDone;
  }

  update(elapsed: number): void {
    if (this.crystalMesh && this.crystalMesh.parent?.visible) {
      this.crystalMesh.rotation.y = elapsed * 0.65;
      this.crystalMesh.position.y = Math.sin(elapsed * 2.1) * 0.012;
    }
    if (this.restoredBeacon.visible) {
      this.beaconGlowMat.opacity = 0.44 + Math.sin(elapsed * 0.55) * 0.06;
    }
  }
}

// Keep unused ROOM import clean if expanded later
void ROOM;
