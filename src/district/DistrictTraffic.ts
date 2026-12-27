import * as THREE from 'three/webgpu';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { createSoftGlowTexture } from '../scene/artTextures';
import { batchGroupByMaterial } from './districtProps';

let sharedBeamTex: THREE.CanvasTexture | null = null;
function getBeamTex(): THREE.CanvasTexture {
  if (!sharedBeamTex) sharedBeamTex = createSoftGlowTexture();
  return sharedBeamTex;
}

interface RoadCar {
  group: THREE.Group;
  wheels: THREE.Object3D[];
  laneX: number;
  zStart: number;
  zEnd: number;
  speed: number;
  dir: number;
  progress: number;
}

export type HeroVehicleKind = 'wedge_silver' | 'wedge_copper' | 'aero_indigo' | 'shuttle_ivory';

const VEHICLE_URLS: Record<HeroVehicleKind, string> = {
  wedge_silver: '/models/vehicles/car_wedge_silver.glb',
  wedge_copper: '/models/vehicles/car_wedge_copper.glb',
  aero_indigo: '/models/vehicles/car_aero_indigo.glb',
  shuttle_ivory: '/models/vehicles/car_shuttle_ivory.glb',
};

function enhanceVehicleMaterials(root: THREE.Object3D): THREE.Object3D[] {
  const wheels: THREE.Object3D[] = [];
  root.traverse((obj) => {
    if (/^Wheel_(FL|FR|RL|RR)$/.test(obj.name)) {
      wheels.push(obj);
    }
    const m = obj as THREE.Mesh;
    if (!m.isMesh) return;
    const mat = m.material as THREE.MeshStandardMaterial;
    const nm = (mat?.name || '').toLowerCase();
    if (nm.includes('car_head')) {
      m.material = new THREE.MeshBasicNodeMaterial({ color: new THREE.Color(0xfff2dc).multiplyScalar(2.4) });
    } else if (nm.includes('car_tail')) {
      m.material = new THREE.MeshBasicNodeMaterial({ color: new THREE.Color(0xff5232).multiplyScalar(2.1) });
    } else if (nm.includes('car_glass')) {
      m.material = new THREE.MeshPhysicalNodeMaterial({ color: 0x0a1222, roughness: 0.06, metalness: 0.65, clearcoat: 1.0, clearcoatRoughness: 0.06 });
    } else if (nm.includes('car_body')) {
      m.castShadow = true;
      m.receiveShadow = true;
      m.material = new THREE.MeshPhysicalNodeMaterial({
        color: mat.color.clone(),
        roughness: 0.22,
        metalness: 0.68,
        clearcoat: 0.72,
        clearcoatRoughness: 0.14,
      });
    } else if (nm.includes('car_accent')) {
      const col = mat.color.clone();
      const bright = col.r + col.g + col.b > 1.2;
      m.material = new THREE.MeshStandardNodeMaterial({
        color: col,
        roughness: 0.30,
        metalness: 0.35,
        emissive: bright ? col.clone().multiplyScalar(0.32) : new THREE.Color(0x000000),
      });
    } else {
      m.castShadow = !nm.includes('rim') && !nm.includes('disc');
      m.receiveShadow = true;
    }
  });
  return wheels;
}

function attachRoadLightPools(carGroup: THREE.Group, isShuttle: boolean): void {
  const zF = isShuttle ? 1.98 : 2.34;
  const beam = new THREE.Mesh(
    new THREE.PlaneGeometry(3.4, 7.2),
    new THREE.MeshBasicNodeMaterial({
      map: getBeamTex(),
      color: 0xffdea6,
      transparent: true,
      opacity: 0.20,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  beam.rotation.x = -Math.PI * 0.5;
  beam.position.set(0, 0.036, zF + 3.0);
  const tailPool = new THREE.Mesh(
    new THREE.PlaneGeometry(2.6, 3.8),
    new THREE.MeshBasicNodeMaterial({
      map: getBeamTex(),
      color: 0xff4c38,
      transparent: true,
      opacity: 0.14,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  tailPool.rotation.x = -Math.PI * 0.5;
  tailPool.position.set(0, 0.034, -zF - 1.4);
  carGroup.add(beam, tailPool);
}

/**
 * Dynamic Tide District Traffic (v2 — Sculpted Blender Concept Vehicles matching Ref 5!):
 * - Loads `car_wedge_silver`, `car_wedge_copper`, `car_aero_indigo`, `car_shuttle_ivory`
 * - Spins multi-spoke alloy wheels continuously along lane speed
 * - Adds soft feathered headlight & taillight bounce pools on damp asphalt
 * - Sleek illuminated elevated Monorail Tram + distant aerial shuttles
 */
export class DistrictTraffic {
  public readonly group = new THREE.Group();
  private cars: RoadCar[] = [];
  private cache = new Map<HeroVehicleKind, THREE.Group>();
  private tram: THREE.Group;
  private tramProgress = 0.22;
  private aerialMesh: THREE.InstancedMesh;
  private aerialTail: THREE.InstancedMesh;
  private aerialData: Array<{ x0: number; x1: number; y: number; z: number; t: number; spd: number; dir: number }> = [];
  private dummy = new THREE.Object3D();

  constructor() {
    this.group.name = 'District_Traffic';

    // Elevated Monorail Tram gliding across viaduct (Y = 14.2, Z = +46.0!)
    this.tram = new THREE.Group();
    const tramMat = new THREE.MeshPhysicalNodeMaterial({ color: 0xb6c0d0, roughness: 0.26, metalness: 0.55, clearcoat: 0.6 });
    const tramDark = new THREE.MeshStandardNodeMaterial({ color: 0x182030, roughness: 0.5, metalness: 0.5 });
    const tramWin = new THREE.MeshBasicNodeMaterial({ color: new THREE.Color(0xffdfa6).multiplyScalar(1.45) });
    const tramAccent = new THREE.MeshBasicNodeMaterial({ color: new THREE.Color(0x52e0d8).multiplyScalar(1.5) });
    for (let c = -1; c <= 1; c++) {
      const car = new THREE.Mesh(new THREE.BoxGeometry(8.8, 2.25, 2.45), tramMat);
      car.position.set(c * 9.3, 1.38, 0);
      const skirt = new THREE.Mesh(new THREE.BoxGeometry(8.9, 0.40, 2.48), tramDark);
      skirt.position.set(c * 9.3, 0.36, 0);
      const winBand = new THREE.Mesh(new THREE.BoxGeometry(7.9, 0.86, 2.50), tramWin);
      winBand.position.set(c * 9.3, 1.56, 0);
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(8.85, 0.12, 2.52), tramAccent);
      stripe.position.set(c * 9.3, 0.62, 0);
      this.tram.add(car, skirt, winBand, stripe);
    }
    this.tram.position.set(0, 14.2, 46.0);
    this.group.add(this.tram);

    // Distant High-Altitude Future Shuttles & Soft Light Ribbons (Nivalis Ref 2!)
    const nAir = 18;
    for (let i = 0; i < nAir; i++) {
      const dir = i % 2 === 0 ? 1 : -1;
      this.aerialData.push({
        x0: dir > 0 ? -135 : 135,
        x1: dir > 0 ? 135 : -135,
        y: 64.0 + (i % 5) * 9.5,
        z: -52.0 + i * 11.2,
        t: (i * 0.17) % 1.0,
        spd: 0.024 + (i % 4) * 0.012,
        dir,
      });
    }
    this.aerialMesh = new THREE.InstancedMesh(
      new THREE.BoxGeometry(1.8, 0.38, 0.82),
      new THREE.MeshBasicNodeMaterial({ color: new THREE.Color(0xffdfa8).multiplyScalar(2.0) }),
      nAir,
    );
    this.aerialTail = new THREE.InstancedMesh(
      new THREE.BoxGeometry(6.4, 0.10, 0.18),
      new THREE.MeshBasicNodeMaterial({
        color: new THREE.Color(0x5ed8d4).multiplyScalar(1.45),
        transparent: true,
        opacity: 0.36,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
      nAir,
    );
    this.group.add(this.aerialMesh, this.aerialTail);
  }

  public async load(loader: GLTFLoader): Promise<void> {
    await Promise.all(
      (Object.keys(VEHICLE_URLS) as HeroVehicleKind[]).map(async (kind) => {
        try {
          const gltf = await loader.loadAsync(VEHICLE_URLS[kind]);
          this.cache.set(kind, gltf.scene);
        } catch (err) {
          console.warn('Hero vehicle failed to load:', kind, err);
        }
      }),
    );

    const specs: Array<{ kind: HeroVehicleKind; laneX: number; zStart: number; zEnd: number; speed: number; dir: number; p: number }> = [
      { kind: 'wedge_silver', laneX: 1.88, zStart: 58, zEnd: -24, speed: 0.068, dir: -1, p: 0.14 },
      { kind: 'shuttle_ivory', laneX: 1.88, zStart: 58, zEnd: -24, speed: 0.062, dir: -1, p: 0.62 },
      { kind: 'aero_indigo', laneX: -1.88, zStart: -24, zEnd: 58, speed: 0.060, dir: 1, p: 0.28 },
      { kind: 'wedge_copper', laneX: -1.88, zStart: -24, zEnd: 58, speed: 0.072, dir: 1, p: 0.78 },
    ];
    for (const s of specs) {
      const built = this.instantiate(s.kind, true);
      if (!built) continue;
      built.group.rotation.y = s.dir < 0 ? Math.PI : 0;
      this.group.add(built.group);
      this.cars.push({
        group: built.group,
        wheels: built.wheels,
        laneX: s.laneX,
        zStart: s.zStart,
        zEnd: s.zEnd,
        speed: s.speed,
        dir: s.dir,
        progress: s.p,
      });
    }
  }

  public instantiate(kind: HeroVehicleKind, withLightPools = false): { group: THREE.Group; wheels: THREE.Object3D[] } | null {
    const src = this.cache.get(kind);
    if (!src) return null;
    const clone = src.clone(true);
    const wheels = enhanceVehicleMaterials(clone);
    const wheelSet = new Set<THREE.Object3D>();
    wheels.forEach((w) => w.traverse((c) => wheelSet.add(c)));

    const bodyBag = new THREE.Group();
    const moveList: THREE.Object3D[] = [];
    clone.traverse((obj) => {
      const m = obj as THREE.Mesh;
      if (m.isMesh && !wheelSet.has(m)) moveList.push(m);
    });
    clone.updateMatrixWorld(true);
    moveList.forEach((m) => bodyBag.attach(m));
    const batchedBody = batchGroupByMaterial(bodyBag, true);

    const wrapper = new THREE.Group();
    wrapper.add(batchedBody);
    wheels.forEach((w) => {
      clone.updateMatrixWorld(true);
      wrapper.attach(w);
    });
    if (withLightPools) attachRoadLightPools(wrapper, kind === 'shuttle_ivory');
    return { group: wrapper, wheels };
  }

  getRadarCars(): Array<{ x: number; z: number; dir: number }> {
    return this.cars
      .filter((c) => c.group.visible)
      .map((c) => ({ x: c.group.position.x, z: c.group.position.z, dir: c.dir }));
  }

  update(dt: number): void {
    for (const c of this.cars) {
      c.progress = (c.progress + dt * c.speed) % 1.0;
      const z = THREE.MathUtils.lerp(c.zStart, c.zEnd, c.progress);
      c.group.visible = c.progress > 0.02 && c.progress < 0.98;
      c.group.position.set(c.laneX, 0.0, z);
      for (const w of c.wheels) w.rotation.x += dt * 11.5 * c.dir;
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
      this.dummy.position.set(x - a.dir * 3.8, a.y, a.z);
      this.dummy.updateMatrix();
      this.aerialTail.setMatrixAt(i, this.dummy.matrix);
    }
    this.aerialMesh.instanceMatrix.needsUpdate = true;
    this.aerialTail.instanceMatrix.needsUpdate = true;
  }
}
