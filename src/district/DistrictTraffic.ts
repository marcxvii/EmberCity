import * as THREE from 'three/webgpu';
import { createSoftGlowTexture } from '../scene/artTextures';
import { batchGroupByMaterial } from './districtProps';

let sharedBeamTex: THREE.CanvasTexture | null = null;
function getBeamTex(): THREE.CanvasTexture {
  if (!sharedBeamTex) sharedBeamTex = createSoftGlowTexture();
  return sharedBeamTex;
}

interface RoadCar {
  group: THREE.Group;
  wheels: THREE.Mesh[];
  laneX: number;
  zStart: number;
  zEnd: number;
  speed: number;
  dir: number;
  progress: number;
}

/**
 * Rich multi-part sculpted stylized retro-cyber sedan / kei van:
 * Sloped hood & trunk, rounded roof crown, recessed wheel-well skirts, roof rack,
 * radiator grille slats, side wing mirrors, door trim, wipers, license plates,
 * dual headlights + amber markers + taillight bar + feathered headlight glow!
 */
let sharedCarMats: {
  trim: THREE.MeshStandardNodeMaterial;
  chrome: THREE.MeshStandardNodeMaterial;
  glass: THREE.MeshPhysicalNodeMaterial;
  wheel: THREE.MeshStandardNodeMaterial;
  rim: THREE.MeshStandardNodeMaterial;
  head: THREE.MeshBasicNodeMaterial;
  amber: THREE.MeshBasicNodeMaterial;
  tail: THREE.MeshBasicNodeMaterial;
  plate: THREE.MeshBasicNodeMaterial;
} | null = null;

function getSharedCarMats() {
  if (!sharedCarMats) {
    sharedCarMats = {
      trim: new THREE.MeshStandardNodeMaterial({ color: 0x161b24, roughness: 0.65, metalness: 0.35 }),
      chrome: new THREE.MeshStandardNodeMaterial({ color: 0x9aa6b6, roughness: 0.28, metalness: 0.82 }),
      glass: new THREE.MeshPhysicalNodeMaterial({ color: 0x101c30, roughness: 0.10, metalness: 0.55, clearcoat: 0.7 }),
      wheel: new THREE.MeshStandardNodeMaterial({ color: 0x151820, roughness: 0.82 }),
      rim: new THREE.MeshStandardNodeMaterial({ color: 0xb2bcc8, roughness: 0.32, metalness: 0.78 }),
      head: new THREE.MeshBasicNodeMaterial({ color: new THREE.Color(0xffe6ba).multiplyScalar(1.9) }),
      amber: new THREE.MeshBasicNodeMaterial({ color: new THREE.Color(0xf49d46).multiplyScalar(1.45) }),
      tail: new THREE.MeshBasicNodeMaterial({ color: new THREE.Color(0xe64e5e).multiplyScalar(1.75) }),
      plate: new THREE.MeshBasicNodeMaterial({ color: 0xe6dfd2 }),
    };
  }
  return sharedCarMats;
}

export function buildStylizedCar(bodyColor: number, isVan: boolean): { group: THREE.Group; wheels: THREE.Mesh[] } {
  const g = new THREE.Group();
  const sm = getSharedCarMats();
  const bodyMat = new THREE.MeshStandardNodeMaterial({ color: bodyColor, roughness: 0.28, metalness: 0.52 });
  const roofMat = new THREE.MeshStandardNodeMaterial({ color: new THREE.Color(bodyColor).multiplyScalar(0.86), roughness: 0.32, metalness: 0.44 });
  const trimMat = sm.trim;
  const chromeMat = sm.chrome;
  const glassMat = sm.glass;
  const wheelMat = sm.wheel;
  const rimMat = sm.rim;
  const headMat = sm.head;
  const amberMat = sm.amber;
  const tailMat = sm.tail;
  const plateMat = sm.plate;

  if (isVan) {
    const skirt = new THREE.Mesh(new THREE.BoxGeometry(1.70, 0.26, 3.72), trimMat);
    skirt.position.y = 0.42;
    const hull = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.68, 3.68), bodyMat);
    hull.position.y = 0.82;
    hull.castShadow = true;
    const upper = new THREE.Mesh(new THREE.BoxGeometry(1.60, 0.46, 3.42), bodyMat);
    upper.position.set(0, 1.38, -0.04);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(1.50, 0.10, 3.16), roofMat);
    roof.position.set(0, 1.64, -0.04);
    // Window band with crisp pillar dividers!
    const winSide = new THREE.Mesh(new THREE.BoxGeometry(1.64, 0.40, 2.86), glassMat);
    winSide.position.set(0, 1.34, -0.02);
    for (const pz of [-0.92, 0.12, 1.05]) {
      const pil = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.46, 0.10), bodyMat);
      pil.position.set(0, 1.34, pz);
      g.add(pil);
    }
    const winF = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.40, 0.08), glassMat);
    winF.position.set(0, 1.34, 1.66);
    winF.rotation.x = -0.22;
    const winR = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.38, 0.08), glassMat);
    winR.position.set(0, 1.34, -1.72);
    // Detailed rear hatch molding, rear wiper, chrome door handle, smoked taillight bezel & exhaust!
    const winRFrame = new THREE.Mesh(new THREE.BoxGeometry(1.46, 0.44, 0.05), trimMat);
    winRFrame.position.set(0, 1.34, -1.70);
    const wiper = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.025, 0.04), trimMat);
    wiper.position.set(-0.18, 1.19, -1.78);
    wiper.rotation.z = 0.22;
    const hatchHandle = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.045, 0.06), chromeMat);
    hatchHandle.position.set(0, 0.94, -1.86);
    const hatchSeam = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.025, 0.04), trimMat);
    hatchSeam.position.set(0, 0.56, -1.85);
    const tailBezelL = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.20, 0.06), trimMat);
    tailBezelL.position.set(-0.58, 0.72, -1.84);
    const tailBezelR = tailBezelL.clone();
    tailBezelR.position.x = 0.58;
    const muffler = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.24, 8), chromeMat);
    muffler.rotation.x = Math.PI * 0.5;
    muffler.position.set(0.52, 0.26, -1.82);
    g.add(winRFrame, wiper, hatchHandle, hatchSeam, tailBezelL, tailBezelR, muffler);
    // Front radiator grille + bumpers + roof luggage rack!
    const grille = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.22, 0.08), trimMat);
    grille.position.set(0, 0.70, 1.84);
    for (const bz of [-1.86, 1.86]) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.18, 0.16), trimMat);
      b.position.set(0, 0.38, bz);
      const strip = new THREE.Mesh(new THREE.BoxGeometry(1.74, 0.035, 0.17), chromeMat);
      strip.position.set(0, 0.44, bz);
      g.add(b, strip);
    }
    for (const rx of [-0.58, 0.58]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.06, 2.2), chromeMat);
      rail.position.set(rx, 1.72, -0.15);
      g.add(rail);
    }
    for (const rz of [-1.0, -0.15, 0.7]) {
      const cross = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.04, 0.06), trimMat);
      cross.position.set(0, 1.74, rz);
      g.add(cross);
    }
    for (const mx of [-0.90, 0.90]) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, 0.12), trimMat);
      m.position.set(mx, 1.12, 1.24);
      g.add(m);
    }
    g.add(skirt, hull, upper, roof, winSide, winF, winR, grille);
  } else {
    const skirt = new THREE.Mesh(new THREE.BoxGeometry(1.80, 0.18, 4.30), trimMat);
    skirt.position.y = 0.36;
    const lower = new THREE.Mesh(new THREE.BoxGeometry(1.80, 0.44, 4.30), bodyMat);
    lower.position.y = 0.62;
    lower.castShadow = true;
    const hoodSlope = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.14, 1.15), bodyMat);
    hoodSlope.position.set(0, 0.84, 1.48);
    hoodSlope.rotation.x = 0.08;
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.44, 1.98), roofMat);
    cabin.position.set(0, 1.06, -0.18);
    cabin.castShadow = true;
    const winSide = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.32, 1.72), glassMat);
    winSide.position.set(0, 1.06, -0.18);
    // Sloped front & rear windshields!
    const winF = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.44, 0.08), glassMat);
    winF.position.set(0, 1.02, 0.92);
    winF.rotation.x = -0.64;
    const winR = new THREE.Mesh(new THREE.BoxGeometry(1.34, 0.42, 0.08), glassMat);
    winR.position.set(0, 1.02, -1.24);
    winR.rotation.x = 0.62;
    const bPillar = new THREE.Mesh(new THREE.BoxGeometry(1.54, 0.36, 0.09), trimMat);
    bPillar.position.set(0, 1.06, -0.16);
    const grille = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.16, 0.08), trimMat);
    grille.position.set(0, 0.62, 2.15);
    for (const bz of [-2.17, 2.17]) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(1.84, 0.16, 0.15), trimMat);
      b.position.set(0, 0.40, bz);
      const strip = new THREE.Mesh(new THREE.BoxGeometry(1.80, 0.03, 0.16), chromeMat);
      strip.position.set(0, 0.45, bz);
      g.add(b, strip);
    }
    for (const mx of [-0.90, 0.90]) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.10, 0.14), bodyMat);
      m.position.set(mx, 0.88, 0.62);
      g.add(m);
    }
    g.add(skirt, lower, hoodSlope, cabin, winSide, winF, winR, bPillar, grille);
  }

  const zF = isVan ? 1.86 : 2.18;
  // Crisp DUAL headlights + amber corner markers + rear taillight bar!
  for (const sx of [-0.58, 0.58]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.11, 0.08), headMat);
    hl.position.set(sx, isVan ? 0.70 : 0.64, zF);
    const mk = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.11, 0.08), amberMat);
    mk.position.set(sx + (sx > 0 ? 0.21 : -0.21), isVan ? 0.70 : 0.64, zF - 0.01);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.11, 0.08), tailMat);
    tl.position.set(sx, isVan ? 0.72 : 0.66, -zF);
    g.add(hl, mk, tl);
  }
  const plateF = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.12, 0.06), plateMat);
  plateF.position.set(0, 0.46, zF + 0.04);
  const plateR = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.12, 0.06), plateMat);
  plateR.position.set(0, 0.48, -zF - 0.04);
  g.add(plateF, plateR);

  // Soft feathered headlight beam pool illuminating damp asphalt
  const beam = new THREE.Mesh(
    new THREE.PlaneGeometry(3.2, 6.2),
    new THREE.MeshBasicNodeMaterial({
      map: getBeamTex(),
      color: 0xffd79e,
      transparent: true,
      opacity: 0.20,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  beam.rotation.x = -Math.PI * 0.5;
  beam.position.set(0, 0.04, zF + 2.6);
  g.add(beam);

  const wheels: THREE.Mesh[] = [];
  const wz = isVan ? 1.12 : 1.32;
  const staticBody = batchGroupByMaterial(g, true);
  g.clear();
  g.add(staticBody);
  for (const wx of [-0.85, 0.85]) {
    for (const zOff of [-wz, wz]) {
      const w = new THREE.Mesh(new THREE.CylinderGeometry(0.31, 0.31, 0.22, 16), wheelMat);
      w.rotation.z = Math.PI * 0.5;
      w.position.set(wx, 0.31, zOff);
      const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.24, 12), rimMat);
      w.add(rim);
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.26, 8), trimMat);
      w.add(hub);
      g.add(w);
      wheels.push(w);
    }
  }
  return { group: g, wheels };
}

/**
 * Dynamic Tide District Traffic:
 * - 4 sculpted sedans & kei vans cruising smoothly along Tide Main Street lanes
 * - 1 sleek illuminated elevated Monorail Tram gliding across the Z=+46 viaduct
 * - Distant aerial shuttle lights weaving gently across the misty upper skyline
 */
export class DistrictTraffic {
  public readonly group = new THREE.Group();
  private cars: RoadCar[] = [];
  private tram: THREE.Group;
  private tramProgress = 0.22;
  private aerialMesh: THREE.InstancedMesh;
  private aerialTail: THREE.InstancedMesh;
  private aerialData: Array<{ x0: number; x1: number; y: number; z: number; t: number; spd: number; dir: number }> = [];
  private dummy = new THREE.Object3D();

  constructor() {
    this.group.name = 'District_Traffic';

    const specs = [
      { laneX: 1.85, zStart: 58, zEnd: -24, speed: 0.068, dir: -1, p: 0.14, color: 0x24344d, van: false },
      { laneX: 1.85, zStart: 58, zEnd: -24, speed: 0.064, dir: -1, p: 0.64, color: 0x8d8274, van: true },
      { laneX: -1.85, zStart: -24, zEnd: 58, speed: 0.060, dir: 1, p: 0.30, color: 0x4b2e35, van: false },
      { laneX: -1.85, zStart: -24, zEnd: 58, speed: 0.072, dir: 1, p: 0.80, color: 0x2f484b, van: true },
    ];
    for (const s of specs) {
      const { group: cg, wheels } = buildStylizedCar(s.color, s.van);
      cg.rotation.y = s.dir < 0 ? Math.PI : 0;
      this.group.add(cg);
      this.cars.push({
        group: cg,
        wheels,
        laneX: s.laneX,
        zStart: s.zStart,
        zEnd: s.zEnd,
        speed: s.speed,
        dir: s.dir,
        progress: s.p,
      });
    }

    // Elevated Monorail Tram gliding across viaduct (Y = 14.2, Z = +46.0!)
    this.tram = new THREE.Group();
    const tramMat = new THREE.MeshStandardNodeMaterial({ color: 0xadb8c8, roughness: 0.34, metalness: 0.45 });
    const tramWin = new THREE.MeshBasicNodeMaterial({ color: new THREE.Color(0xffd699).multiplyScalar(1.5) });
    const tramAccent = new THREE.MeshBasicNodeMaterial({ color: new THREE.Color(0x52e0d8).multiplyScalar(1.4) });
    for (let c = -1; c <= 1; c++) {
      const car = new THREE.Mesh(new THREE.BoxGeometry(8.8, 2.3, 2.4), tramMat);
      car.position.set(c * 9.3, 1.35, 0);
      const winBand = new THREE.Mesh(new THREE.BoxGeometry(7.8, 0.85, 2.46), tramWin);
      winBand.position.set(c * 9.3, 1.55, 0);
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.14, 2.48), tramAccent);
      stripe.position.set(c * 9.3, 0.55, 0);
      this.tram.add(car, winBand, stripe);
    }
    this.tram.position.set(0, 14.2, 46.0);
    this.group.add(this.tram);

    // Distant High-Altitude Future Shuttles & Soft Light Ribbons
    const nAir = 18;
    for (let i = 0; i < nAir; i++) {
      const dir = i % 2 === 0 ? 1 : -1;
      this.aerialData.push({
        x0: dir > 0 ? -130 : 130,
        x1: dir > 0 ? 130 : -130,
        y: 66.0 + (i % 5) * 9.5, // keep well above Cathedral facade!
        z: -50.0 + i * 11.0,
        t: (i * 0.17) % 1.0,
        spd: 0.025 + (i % 4) * 0.012,
        dir,
      });
    }
    this.aerialMesh = new THREE.InstancedMesh(
      new THREE.BoxGeometry(1.5, 0.35, 0.72),
      new THREE.MeshBasicNodeMaterial({ color: new THREE.Color(0xffdfa8).multiplyScalar(2.0) }),
      nAir,
    );
    this.aerialTail = new THREE.InstancedMesh(
      new THREE.BoxGeometry(5.6, 0.10, 0.18),
      new THREE.MeshBasicNodeMaterial({
        color: new THREE.Color(0x5ed8d4).multiplyScalar(1.4),
        transparent: true,
        opacity: 0.38,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
      nAir,
    );
    this.group.add(this.aerialMesh, this.aerialTail);
  }

  update(dt: number): void {
    for (const c of this.cars) {
      c.progress = (c.progress + dt * c.speed) % 1.0;
      const z = THREE.MathUtils.lerp(c.zStart, c.zEnd, c.progress);
      c.group.visible = c.progress > 0.02 && c.progress < 0.98;
      c.group.position.set(c.laneX, 0.0, z);
      for (const w of c.wheels) w.rotation.x += dt * 11.0 * c.dir;
    }

    this.tramProgress = (this.tramProgress + dt * 0.042) % 1.0;
    this.tram.position.x = THREE.MathUtils.lerp(-78, 78, this.tramProgress);

    for (let i = 0; i < this.aerialData.length; i++) {
      const a = this.aerialData[i];
      a.t = (a.t + dt * a.spd) % 1.0;
      const x = THREE.MathUtils.lerp(a.x0, a.x1, a.t);
      this.dummy.position.set(x, a.y, a.z);
      this.dummy.rotation.set(0, 0, 0);
      this.dummy.scale.setScalar(1);
      this.dummy.updateMatrix();
      this.aerialMesh.setMatrixAt(i, this.dummy.matrix);
      this.dummy.position.set(x - a.dir * 3.4, a.y, a.z);
      this.dummy.updateMatrix();
      this.aerialTail.setMatrixAt(i, this.dummy.matrix);
    }
    this.aerialMesh.instanceMatrix.needsUpdate = true;
    this.aerialTail.instanceMatrix.needsUpdate = true;
  }
}
