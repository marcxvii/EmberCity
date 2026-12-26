import * as THREE from 'three/webgpu';
import { createSoftGlowTexture } from '../scene/artTextures';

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

/** Sculpted retro-futuristic sedan / kei van with dual headlights, bumpers, mirrors & soft beams. */
export function buildStylizedCar(bodyColor: number, isVan: boolean): { group: THREE.Group; wheels: THREE.Mesh[] } {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardNodeMaterial({ color: bodyColor, roughness: 0.30, metalness: 0.50 });
  const trimMat = new THREE.MeshStandardNodeMaterial({ color: 0x161b24, roughness: 0.65, metalness: 0.35 });
  const glassMat = new THREE.MeshStandardNodeMaterial({ color: 0x0f1828, roughness: 0.14, metalness: 0.55 });
  const wheelMat = new THREE.MeshStandardNodeMaterial({ color: 0x151820, roughness: 0.80 });
  const rimMat = new THREE.MeshStandardNodeMaterial({ color: 0x9aa4b4, roughness: 0.35, metalness: 0.72 });
  const headMat = new THREE.MeshBasicNodeMaterial({ color: new THREE.Color(0xffe6ba).multiplyScalar(1.9) });
  const tailMat = new THREE.MeshBasicNodeMaterial({ color: new THREE.Color(0xe64e5e).multiplyScalar(1.8) });
  const plateMat = new THREE.MeshBasicNodeMaterial({ color: 0xe6e0d4 });

  if (isVan) {
    const hull = new THREE.Mesh(new THREE.BoxGeometry(1.68, 1.18, 3.68), bodyMat);
    hull.position.y = 0.90;
    hull.castShadow = true;
    const roof = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.14, 3.30), bodyMat);
    roof.position.y = 1.54;
    // Recessed window belt + front/back windshields
    const winSide = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.46, 2.75), glassMat);
    winSide.position.set(0, 1.22, 0.10);
    const winFB = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.46, 3.70), glassMat);
    winFB.position.set(0, 1.22, 0.0);
    // Dark bumpers + roof rack rails
    for (const bz of [-1.86, 1.86]) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(1.74, 0.22, 0.14), trimMat);
      b.position.set(0, 0.42, bz);
      g.add(b);
    }
    for (const rx of [-0.62, 0.62]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.06, 2.4), trimMat);
      rail.position.set(rx, 1.64, -0.1);
      g.add(rail);
    }
    g.add(hull, roof, winSide, winFB);
  } else {
    const lower = new THREE.Mesh(new THREE.BoxGeometry(1.80, 0.52, 4.32), bodyMat);
    lower.position.y = 0.56;
    lower.castShadow = true;
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.48, 2.18), bodyMat);
    cabin.position.set(0, 1.04, -0.14);
    cabin.castShadow = true;
    const winSide = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.34, 1.82), glassMat);
    winSide.position.set(0, 1.05, -0.14);
    const winFB = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.34, 2.22), glassMat);
    winFB.position.set(0, 1.05, -0.14);
    for (const bz of [-2.18, 2.18]) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.18, 0.14), trimMat);
      b.position.set(0, 0.40, bz);
      g.add(b);
    }
    // Side wing mirrors
    for (const mx of [-0.88, 0.88]) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.10, 0.12), trimMat);
      m.position.set(mx, 0.88, 0.56);
      g.add(m);
    }
    g.add(lower, cabin, winSide, winFB);
  }

  const zF = isVan ? 1.86 : 2.18;
  // Crisp DUAL headlights & DUAL taillights + license plate (never giant white bars!)
  for (const sx of [-0.56, 0.56]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.12, 0.08), headMat);
    hl.position.set(sx, 0.62, zF);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.10, 0.08), tailMat);
    tl.position.set(sx, 0.66, -zF);
    g.add(hl, tl);
  }
  const plateF = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.12, 0.06), plateMat);
  plateF.position.set(0, 0.44, zF + 0.04);
  const plateR = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.12, 0.06), plateMat);
  plateR.position.set(0, 0.46, -zF - 0.04);
  g.add(plateF, plateR);

  // Soft FEATHERED radial headlight glow pool illuminating damp asphalt smoothly (NO rectangular carpet!)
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
  for (const wx of [-0.85, 0.85]) {
    for (const zOff of [-wz, wz]) {
      const w = new THREE.Mesh(new THREE.CylinderGeometry(0.31, 0.31, 0.22, 14), wheelMat);
      w.rotation.z = Math.PI * 0.5;
      w.position.set(wx, 0.31, zOff);
      const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.24, 10), rimMat);
      w.add(rim);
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
