import * as THREE from 'three/webgpu';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import RAPIER from '@dimforge/rapier3d-compat';
import { createSoftGlowTexture } from '../scene/artTextures';
import { groundObjectToY } from '../scene/geometryUtils';
import type { CollectibleId, SubstationHUDState } from '../game/types';

interface PatrolAnomaly {
  group: THREE.Group;
  coneMesh: THREE.Mesh;
  coneMat: THREE.MeshBasicNodeMaterial;
  coreMat: THREE.MeshBasicNodeMaterial;
  light: THREE.PointLight;
  z: number;
  xMin: number;
  xMax: number;
  speed: number;
  dir: number;
  yaw: number;
  sweepRange: number;
  sweepHalfAngle: number;
}

interface PillarBox {
  x: number;
  z: number;
  wx: number;
  wz: number;
}

export interface SubstationInteractables {
  nearExit: boolean;
  nearCore: boolean;
  nearBlackBox: boolean;
  nearCollectible: CollectibleId | null;
}

/**
 * Compact, high-tension underground blackout danger zone: 潮汐三号变电站 (Substation 03).
 * Cold slate-indigo shadows, dripping concrete echo, wet reflections, emergency beacons,
 * 2 sweeping Anomaly Pulse Drones with readable sight cones, fair checkpoint recovery,
 * 1 Black-Box Story Terminal, 2 Rare Collectibles & the glowing Main Resonator Core!
 */
export class SubstationScene {
  public readonly scene = new THREE.Scene();
  private world!: RAPIER.World;
  private controller!: RAPIER.KinematicCharacterController;
  private body!: RAPIER.RigidBody;
  private collider!: RAPIER.Collider;
  private ready = false;

  private readonly eyeOffset = 0.80;
  private vy = 0;
  private wasGrounded = true;

  private anomalies: PatrolAnomaly[] = [];
  private pillars: PillarBox[] = [];
  private coreGroup: THREE.Group | null = null;
  private coreLight: THREE.PointLight | null = null;
  private colCamera: THREE.Group | null = null;
  private colCrystal: THREE.Group | null = null;
  private bbScreenMat: THREE.MeshBasicNodeMaterial | null = null;
  private alertLights: THREE.MeshBasicNodeMaterial[] = [];

  private checkpointPos: [number, number, number] = [0.0, 1.68, 5.2];
  private checkpointLabel = '入口检修台';
  private alertLevel = 0;
  private spottedFlash = 0;

  private audioCtx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private droneGain: GainNode | null = null;
  private alertGain: GainNode | null = null;
  private pulseTimer = 0;
  private activeAudio = false;
  private musicEnabled = true;
  private masterVolume = 0.85;

  public async init(): Promise<void> {
    if (this.ready) return;

    this.scene.background = new THREE.Color(0x0a1322);
    this.scene.fog = new THREE.FogExp2(0x101c30, 0.022);

    const texLoader = new THREE.TextureLoader();
    const loadRep = (url: string, rx: number, ry: number, srgb = true) => {
      const t = texLoader.load(url);
      t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.RepeatWrapping;
      t.repeat.set(rx, ry);
      t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
      return t;
    };
    const concD = loadRep('/textures/district/concrete_wall_004/diffuse.jpg', 3, 2, true);
    const concR = loadRep('/textures/district/concrete_wall_004/rough.jpg', 3, 2, false);
    const concN = loadRep('/textures/district/concrete_wall_004/nor_gl.jpg', 3, 2, false);
    const flrD = loadRep('/textures/district/asphalt_02/diffuse.jpg', 4, 7, true);
    const flrN = loadRep('/textures/district/asphalt_02/nor_gl.jpg', 4, 7, false);
    const corrD = loadRep('/textures/district/corrugated_iron_02/diffuse.jpg', 2, 2, true);
    const corrN = loadRep('/textures/district/corrugated_iron_02/nor_gl.jpg', 2, 2, false);

    const concreteMat = new THREE.MeshStandardNodeMaterial({ map: concD, color: 0x5c6d84, roughnessMap: concR, roughness: 0.86, normalMap: concN, normalScale: new THREE.Vector2(0.55, 0.55), metalness: 0.08 });
    const darkSteel = new THREE.MeshStandardNodeMaterial({ map: corrD, color: 0x354356, roughness: 0.54, normalMap: corrN, normalScale: new THREE.Vector2(0.45, 0.45), metalness: 0.58 });
    const wetFloor = new THREE.MeshStandardNodeMaterial({ map: flrD, color: 0x263448, roughness: 0.28, normalMap: flrN, normalScale: new THREE.Vector2(0.42, 0.42), metalness: 0.26 });
    const rustMat = new THREE.MeshStandardNodeMaterial({ map: corrD, color: 0x6e4e40, roughness: 0.80, normalMap: corrN, metalness: 0.30 });
    const brass = new THREE.MeshStandardNodeMaterial({ color: 0xd0a058, roughness: 0.28, metalness: 0.86 });

    // Dress substation with real on-disk Poly Haven & Quaternius industrial props!
    const gltfLoader = new GLTFLoader();
    const subProps: Array<{ url: string; pos: [number, number, number]; h: number; rotY?: number }> = [
      { url: '/models/polyhaven/utility_box_01/utility_box_01_1k.gltf', pos: [-9.8, 0.0, -4.5], h: 1.65, rotY: Math.PI * 0.5 },
      { url: '/models/polyhaven/utility_box_01/utility_box_01_1k.gltf', pos: [9.8, 0.0, -6.5], h: 1.65, rotY: -Math.PI * 0.5 },
      { url: '/models/quaternius/cyberpunk_pack/Tank.glb', pos: [-9.6, 0.0, -24.5], h: 2.2, rotY: 0.4 },
      { url: '/models/quaternius/cyberpunk_pack/Tank.glb', pos: [9.6, 0.0, -18.0], h: 2.2, rotY: -0.6 },
      { url: '/models/polyhaven/tool_cart/tool_cart_1k.gltf', pos: [-8.8, 0.0, -15.4], h: 0.98, rotY: 0.8 },
      { url: '/models/quaternius/cyberpunk_pack/Computer.glb', pos: [-8.95, 1.24, -18.5], h: 0.62, rotY: Math.PI * 0.5 },
      { url: '/models/polyhaven/caged_hanging_light/caged_hanging_light_1k.gltf', pos: [0.0, 5.4, -2.0], h: 0.72 },
      { url: '/models/polyhaven/caged_hanging_light/caged_hanging_light_1k.gltf', pos: [0.0, 5.4, -14.0], h: 0.72 },
      { url: '/models/polyhaven/caged_hanging_light/caged_hanging_light_1k.gltf', pos: [0.0, 5.4, -26.0], h: 0.72 },
    ];
    await Promise.all(subProps.map(async (p) => {
      try {
        const g = await gltfLoader.loadAsync(p.url);
        const inst = g.scene.clone(true);
        inst.updateMatrixWorld(true);
        const b = new THREE.Box3().setFromObject(inst);
        const sz = new THREE.Vector3(); b.getSize(sz);
        if (sz.y > 0.05) inst.scale.setScalar(p.h / sz.y);
        inst.rotation.y = p.rotY ?? 0;
        inst.position.set(...p.pos);
        groundObjectToY(inst, p.pos[1]);
        this.scene.add(inst);
      } catch {}
    }));

    // Enclosure: X: -11.5..+11.5, Z: +8.5..-34.5, H: 6.4m
    const floor = new THREE.Mesh(new THREE.BoxGeometry(24, 0.4, 44), wetFloor);
    floor.position.set(0, -0.2, -13);
    floor.receiveShadow = true;
    const ceil = new THREE.Mesh(new THREE.BoxGeometry(24, 0.4, 44), concreteMat);
    ceil.position.set(0, 6.4, -13);
    const wWall = new THREE.Mesh(new THREE.BoxGeometry(0.6, 6.8, 44), concreteMat);
    wWall.position.set(-11.8, 3.2, -13);
    const eWall = wWall.clone();
    eWall.position.x = 11.8;
    const sWall = new THREE.Mesh(new THREE.BoxGeometry(24, 6.8, 0.6), concreteMat);
    sWall.position.set(0, 3.2, 8.8);
    const nWall = sWall.clone();
    nWall.position.z = -34.8;
    this.scene.add(floor, ceil, wWall, eWall, sWall, nWall);

    // Overhead concrete vault ribs & rusted cable trays
    for (let rz = 4; rz >= -32; rz -= 6) {
      const rib = new THREE.Mesh(new THREE.BoxGeometry(23.6, 0.55, 0.65), darkSteel);
      rib.position.set(0, 6.0, rz);
      this.scene.add(rib);
      for (const sx of [-4.6, 4.6]) {
        const tray = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.14, 6.0), rustMat);
        tray.position.set(sx, 5.1, rz - 3.0);
        this.scene.add(tray);
      }
    }

    // Exit Ladder / Hatch Door at South wall (Z = +8.0) leading back up to Tide Alley
    const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(2.6, 3.2, 0.3), darkSteel);
    doorFrame.position.set(0, 1.6, 8.35);
    const exitSign = new THREE.Mesh(
      new THREE.PlaneGeometry(1.4, 0.42),
      new THREE.MeshBasicNodeMaterial({ color: new THREE.Color(0x5ae6c6).multiplyScalar(1.6) }),
    );
    exitSign.rotation.y = Math.PI;
    exitSign.position.set(0, 3.55, 8.32);
    const exitLight = new THREE.PointLight(0x5ae6c6, 9.0, 12.0, 1.8);
    exitLight.position.set(0, 3.2, 6.6);
    this.scene.add(doorFrame, exitSign, exitLight);

    // Industrial Stealth Cover Pillars & Transformer Banks
    this.pillars = [
      { x: -4.4, z: -2.0, wx: 2.2, wz: 2.2 },
      { x: 4.4, z: -2.0, wx: 2.2, wz: 2.2 },
      { x: -4.2, z: -11.0, wx: 2.6, wz: 3.6 },
      { x: 4.2, z: -11.0, wx: 2.6, wz: 3.6 },
      { x: 0.0, z: -18.5, wx: 2.8, wz: 2.2 },
      { x: -4.2, z: -24.5, wx: 2.4, wz: 3.2 },
      { x: 4.2, z: -24.5, wx: 2.4, wz: 3.2 },
    ];
    for (const p of this.pillars) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(p.wx, 6.4, p.wz), p.wz > 2.8 ? rustMat : concreteMat);
      m.position.set(p.x, 3.2, p.z);
      m.castShadow = true;
      m.receiveShadow = true;
      this.scene.add(m);
      // Thin safety amber strip near eye level so cover reads crisply in darkness!
      const strip = new THREE.Mesh(
        new THREE.BoxGeometry(p.wx + 0.06, 0.08, p.wz + 0.06),
        new THREE.MeshBasicNodeMaterial({ color: new THREE.Color(0x3a6e8e).multiplyScalar(1.2) }),
      );
      strip.position.set(p.x, 1.25, p.z);
      this.scene.add(strip);
    }

    // Side emergency red/blue bulkhead guide lamps
    for (let z = 3; z >= -31; z -= 8.5) {
      for (const sx of [-11.3, 11.3]) {
        const isWarm = z === -31;
        const m = new THREE.MeshBasicNodeMaterial({ color: new THREE.Color(isWarm ? 0xffb862 : 0x5282c8).multiplyScalar(1.6) });
        this.alertLights.push(m);
        const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.42, 0.22), m);
        lamp.position.set(sx, 2.8, z);
        this.scene.add(lamp);
      }
      const pl = new THREE.PointLight(z <= -28 ? 0xffbe68 : 0x5c8ed2, z <= -28 ? 24.0 : 12.0, 22.0, 1.5);
      pl.position.set(0, 4.4, z);
      this.scene.add(pl);
    }

    // Readable cold-blue industrial ambient fill + overhead directional rim (Control/Death Stranding mood, zero crushed blacks!)
    this.scene.add(new THREE.HemisphereLight(0x4b74b0, 0x243448, 1.25));
    const subDir = new THREE.DirectionalLight(0x7ca6e0, 0.65);
    subDir.position.set(6, 10, 8);
    this.scene.add(subDir);

    // Subtle puddle reflection sheen decals
    const glowTex = createSoftGlowTexture();
    for (const [px, pz, s, col] of [
      [0, -14, 7.5, 0x3b6a9a],
      [-6.5, -18, 5.2, 0x4ca8b4],
      [6.5, -24, 5.0, 0x5c7ca0],
      [0, -31, 8.2, 0xffb866],
    ] as Array<[number, number, number, number]>) {
      const puddle = new THREE.Mesh(
        new THREE.PlaneGeometry(s, s),
        new THREE.MeshBasicNodeMaterial({
          map: glowTex,
          color: col,
          transparent: true,
          opacity: 0.14,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      );
      puddle.rotation.x = -Math.PI * 0.5;
      puddle.position.set(px, 0.015, pz);
      this.scene.add(puddle);
    }

    // === STORY BLACK-BOX TERMINAL (west alcove Z = -18.5) ===
    const bbStand = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.25, 0.65), darkSteel);
    bbStand.position.set(-9.0, 0.625, -18.5);
    this.bbScreenMat = new THREE.MeshBasicNodeMaterial({ color: new THREE.Color(0x52e0d8).multiplyScalar(1.8) });
    const bbScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.74, 0.44), this.bbScreenMat);
    bbScreen.rotation.y = Math.PI * 0.5;
    bbScreen.position.set(-8.54, 1.48, -18.5);
    const bbPt = new THREE.PointLight(0x52e0d8, 6.0, 8.0, 1.8);
    bbPt.position.set(-7.6, 1.8, -18.5);
    this.scene.add(bbStand, bbScreen, bbPt);

    // === RARE COLLECTIBLE #3: 旧海港胶片相机 (east alcove Z = -11.5) ===
    const c1 = new THREE.Group();
    c1.position.set(9.1, 1.05, -11.5);
    const ped1 = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.85, 0.7), darkSteel);
    ped1.position.y = -0.62;
    const camBody = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.18, 0.14), darkSteel);
    const camLens = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.065, 0.09, 14), brass);
    camLens.rotation.x = Math.PI * 0.5;
    camLens.position.z = 0.08;
    const glowRing1 = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.012, 6, 20), new THREE.MeshBasicNodeMaterial({ color: new THREE.Color(0x82e0ea).multiplyScalar(2.0) }));
    glowRing1.rotation.x = Math.PI * 0.5;
    glowRing1.position.y = -0.14;
    c1.add(ped1, camBody, camLens, glowRing1);
    c1.add(new THREE.PointLight(0x82e0ea, 4.2, 6.0, 1.9));
    this.colCamera = c1;
    this.scene.add(c1);

    // === RARE COLLECTIBLE #4: 潮汐零号琥珀晶 (east north alcove Z = -26.5) ===
    const c2 = new THREE.Group();
    c2.position.set(9.0, 1.15, -26.5);
    const ped2 = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.9, 0.7), darkSteel);
    ped2.position.y = -0.7;
    const crys = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.18, 0),
      new THREE.MeshBasicNodeMaterial({ color: new THREE.Color(0xffb862).multiplyScalar(2.4) }),
    );
    crys.scale.set(0.8, 1.45, 0.8);
    c2.add(ped2, crys, new THREE.PointLight(0xffb862, 6.0, 7.5, 1.8));
    this.colCrystal = c2;
    this.scene.add(c2);

    // === HERO MAIN RESONATOR CORE SHRINE (North Center Z = -31.5) ===
    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.9, 0.9, 12), darkSteel);
    plinth.position.set(0, 0.45, -31.5);
    this.scene.add(plinth);
    const core = new THREE.Group();
    core.position.set(0, 1.55, -31.5);
    const cCyl = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.24, 0.72, 18),
      new THREE.MeshBasicNodeMaterial({ color: new THREE.Color(0xffcc7c).multiplyScalar(2.8) }),
    );
    const cRing1 = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.025, 8, 28), brass);
    const cRing2 = new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.02, 8, 28), brass);
    cRing2.rotation.x = Math.PI * 0.45;
    core.add(cCyl, cRing1, cRing2);
    this.coreLight = new THREE.PointLight(0xffc272, 22.0, 22.0, 1.6);
    core.add(this.coreLight);
    this.coreGroup = core;
    this.scene.add(core);

    // === 2 SWEEPING ANOMALY PULSE DRONES (Clear readable stealth light cones!) ===
    this.spawnAnomaly(-6.8, -8.5, 8.5, 2.35, 1);
    this.spawnAnomaly(-21.2, 8.5, -8.5, 2.75, -1);

    // === RAPIER COLLIDERS ===
    await RAPIER.init();
    this.world = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
    this.addBox(0, -0.2, -13, 24, 0.4, 44);
    this.addBox(-11.8, 3.2, -13, 0.6, 6.8, 44);
    this.addBox(11.8, 3.2, -13, 0.6, 6.8, 44);
    this.addBox(0, 3.2, 8.8, 24, 6.8, 0.6);
    this.addBox(0, 3.2, -34.8, 24, 6.8, 0.6);
    this.addBox(0, 0.6, -31.5, 3.2, 1.2, 3.2);
    for (const p of this.pillars) this.addBox(p.x, 3.2, p.z, p.wx, 6.4, p.wz);

    this.body = this.world.createRigidBody(
      RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(0, 1.68 - this.eyeOffset, 5.6),
    );
    this.collider = this.world.createCollider(RAPIER.ColliderDesc.capsule(0.56, 0.24), this.body);
    this.controller = this.world.createCharacterController(0.05);
    this.controller.enableSnapToGround(0.32);

    this.ready = true;
  }

  private spawnAnomaly(z: number, xStart: number, xEnd: number, speed: number, dir: number): void {
    const g = new THREE.Group();
    const coreMat = new THREE.MeshBasicNodeMaterial({ color: new THREE.Color(0x64d8f4).multiplyScalar(2.4) });
    const body = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 1), coreMat);
    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(0.68, 0.032, 8, 24),
      new THREE.MeshBasicNodeMaterial({ color: new THREE.Color(0xff6b72).multiplyScalar(1.8) }),
    );
    halo.rotation.x = Math.PI * 0.5;
    // Translucent ground sweep cone (pointing local +Z)
    const sweepRange = 7.4;
    const sweepHalfAngle = 0.42;
    const coneGeo = new THREE.CircleGeometry(sweepRange, 18, Math.PI * 0.5 - sweepHalfAngle, sweepHalfAngle * 2);
    coneGeo.rotateX(-Math.PI * 0.5);
    const coneMat = new THREE.MeshBasicNodeMaterial({
      color: 0xff5a6a,
      transparent: true,
      opacity: 0.24,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const coneMesh = new THREE.Mesh(coneGeo, coneMat);
    coneMesh.position.y = -2.25;
    const light = new THREE.PointLight(0xff5a6a, 14.0, 14.0, 1.7);
    g.add(body, halo, coneMesh, light);
    g.position.set(xStart, 2.32, z);
    this.scene.add(g);

    this.anomalies.push({
      group: g,
      coneMesh,
      coneMat,
      coreMat,
      light,
      z,
      xMin: Math.min(xStart, xEnd),
      xMax: Math.max(xStart, xEnd),
      speed,
      dir,
      yaw: 0,
      sweepRange,
      sweepHalfAngle,
    });
  }

  private addBox(cx: number, cy: number, cz: number, wx: number, wy: number, wz: number): void {
    const rb = this.world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(cx, cy, cz));
    this.world.createCollider(RAPIER.ColliderDesc.cuboid(wx * 0.5, wy * 0.5, wz * 0.5), rb);
  }

  public async initAudio(): Promise<void> {
    if (this.audioCtx) {
      if (this.audioCtx.state === 'suspended') await this.audioCtx.resume();
      return;
    }
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    this.audioCtx = new AC();
    if (this.audioCtx.state === 'suspended') await this.audioCtx.resume();
    this.masterGain = this.audioCtx.createGain();
    this.masterGain.gain.value = 0.0;
    this.masterGain.connect(this.audioCtx.destination);

    // Cold low-frequency electrical room drone
    const osc = this.audioCtx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.value = 54;
    const flt = this.audioCtx.createBiquadFilter();
    flt.type = 'lowpass';
    flt.frequency.value = 140;
    this.droneGain = this.audioCtx.createGain();
    this.droneGain.gain.value = 0.22;
    osc.connect(flt);
    flt.connect(this.droneGain);
    this.droneGain.connect(this.masterGain);
    osc.start();

    // Tension alert oscillator (silent unless inside cone)
    const aOsc = this.audioCtx.createOscillator();
    aOsc.type = 'sawtooth';
    aOsc.frequency.value = 220;
    const aFlt = this.audioCtx.createBiquadFilter();
    aFlt.type = 'lowpass';
    aFlt.frequency.value = 620;
    this.alertGain = this.audioCtx.createGain();
    this.alertGain.gain.value = 0.0;
    aOsc.connect(aFlt);
    aFlt.connect(this.alertGain);
    this.alertGain.connect(this.masterGain);
    aOsc.start();
  }

  public setVolumes(master: number, _music: number): void {
    this.masterVolume = Math.max(0, Math.min(1, master));
    if (this.masterGain && this.audioCtx) {
      this.masterGain.gain.setTargetAtTime(this.activeAudio && this.musicEnabled ? 0.72 * this.masterVolume : 0, this.audioCtx.currentTime, 0.2);
    }
  }

  public setActiveAudio(active: boolean): void {
    this.activeAudio = active;
    if (this.masterGain && this.audioCtx) {
      this.masterGain.gain.setTargetAtTime(active && this.musicEnabled ? 0.72 * this.masterVolume : 0, this.audioCtx.currentTime, 0.5);
    }
  }

  public setAudioEnabled(on: boolean): void {
    this.musicEnabled = on;
    if (this.masterGain && this.audioCtx) {
      this.masterGain.gain.setTargetAtTime(this.activeAudio && on ? 0.72 * this.masterVolume : 0, this.audioCtx.currentTime, 0.35);
    }
  }

  public isAudioEnabled(): boolean {
    return this.musicEnabled;
  }

  private playPulsePing(warm = false): void {
    if (!this.audioCtx || !this.masterGain || !this.activeAudio || !this.musicEnabled) return;
    const now = this.audioCtx.currentTime;
    const osc = this.audioCtx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(warm ? 293.66 : 110, now);
    osc.frequency.exponentialRampToValueAtTime(warm ? 440 : 62, now + 0.9);
    const g = this.audioCtx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.08, now + 0.06);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 1.2);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 1.3);
  }

  public resetToEntry(): void {
    this.checkpointPos = [0.0, 1.68, 5.2];
    this.checkpointLabel = '入口检修台';
    this.alertLevel = 0;
    this.spottedFlash = 0;
    this.teleport(...this.checkpointPos);
  }

  public teleport(x: number, eyeY: number, z: number): void {
    if (!this.ready) return;
    this.vy = 0;
    this.wasGrounded = true;
    this.body.setTranslation({ x, y: eyeY - this.eyeOffset, z }, true);
    this.world.step();
  }

  public move(dx: number, dz: number, dt: number): { x: number; y: number; z: number; grounded: boolean; landed: boolean } {
    if (!this.ready) return { x: 0, y: 1.68, z: 5.2, grounded: true, landed: false };
    const stepDt = Math.min(dt, 0.05);
    this.vy = this.wasGrounded ? -2.0 : Math.max(-18, this.vy - 18.5 * stepDt);
    this.controller.computeColliderMovement(this.collider, { x: dx, y: this.vy * stepDt, z: dz });
    const corr = this.controller.computedMovement();
    const t = this.body.translation();
    const nx = t.x + corr.x;
    const ny = Math.max(0.85, t.y + corr.y);
    const nz = t.z + corr.z;
    this.body.setNextKinematicTranslation({ x: nx, y: ny, z: nz });
    this.world.step();
    const grounded = this.controller.computedGrounded();
    const landed = !this.wasGrounded && grounded && this.vy < -2.0;
    if (grounded) this.vy = 0;
    this.wasGrounded = grounded;
    return { x: nx, y: ny + this.eyeOffset, z: nz, grounded, landed };
  }

  public getInteractables(pos: THREE.Vector3, hasCore: boolean, collectibles: CollectibleId[]): SubstationInteractables {
    return {
      nearExit: pos.z > 5.0 && Math.abs(pos.x) < 2.6,
      nearCore: !hasCore && Math.hypot(pos.x, pos.z + 31.5) < 3.4,
      nearBlackBox: Math.hypot(pos.x + 8.5, pos.z + 18.5) < 3.0,
      nearCollectible:
        !collectibles.includes('harbor_camera') && Math.hypot(pos.x - 9.1, pos.z + 11.5) < 2.6
          ? 'harbor_camera'
          : !collectibles.includes('amber_crystal') && Math.hypot(pos.x - 9.0, pos.z + 26.5) < 2.6
            ? 'amber_crystal'
            : null,
    };
  }

  private lineBlockedByPillar(ax: number, az: number, bx: number, bz: number): boolean {
    for (const p of this.pillars) {
      const minX = p.x - p.wx * 0.5;
      const maxX = p.x + p.wx * 0.5;
      const minZ = p.z - p.wz * 0.5;
      const maxZ = p.z + p.wz * 0.5;
      for (let i = 1; i < 8; i++) {
        const t = i / 8;
        const px = ax + (bx - ax) * t;
        const pz = az + (bz - az) * t;
        if (px > minX && px < maxX && pz > minZ && pz < maxZ) return true;
      }
    }
    return false;
  }

  public update(
    elapsed: number,
    dt: number,
    playerPos: THREE.Vector3,
    hasCore: boolean,
    blackBoxFound: boolean,
    collectibles: CollectibleId[],
  ): { hud: SubstationHUDState; resetPlayerTo: [number, number, number] | null } {
    if (!this.ready) {
      return {
        hud: { alertLevel: 0, spotted: false, checkpointLabel: this.checkpointLabel, blackBoxFound, hasCore },
        resetPlayerTo: null,
      };
    }

    // Mid-vault safe checkpoint automatically activates
    if (playerPos.z < -15.5 && this.checkpointLabel === '入口检修台') {
      this.checkpointPos = [-8.2, 1.68, -16.2];
      this.checkpointLabel = '中段检修台（已保存）';
    }

    // Heartbeat resonance pulse every 6s
    this.pulseTimer += dt;
    if (this.pulseTimer > (hasCore ? 7.5 : 5.2)) {
      this.pulseTimer = 0;
      this.playPulsePing(hasCore);
    }

    if (this.coreGroup) {
      this.coreGroup.visible = !hasCore;
      this.coreGroup.children[1].rotation.y = elapsed * 0.8;
      this.coreGroup.children[2].rotation.z = -elapsed * 0.65;
      if (this.coreLight) this.coreLight.intensity = 18.0 + Math.sin(elapsed * 3.0) * 4.0;
    }
    if (this.colCamera) {
      this.colCamera.visible = !collectibles.includes('harbor_camera');
      this.colCamera.rotation.y = elapsed * 0.9;
    }
    if (this.colCrystal) {
      this.colCrystal.visible = !collectibles.includes('amber_crystal');
      this.colCrystal.rotation.y = elapsed * 1.1;
    }

    // Update sweeping Anomaly Pulse Drones
    let seenNow = false;
    for (const a of this.anomalies) {
      const spd = hasCore ? a.speed * 0.42 : a.speed;
      a.group.position.x += a.dir * spd * dt;
      if (a.group.position.x >= a.xMax) a.dir = -1;
      if (a.group.position.x <= a.xMin) a.dir = 1;
      // Gentle rhythmic sweep oscillating North <-> South!
      a.yaw = Math.sin(elapsed * (hasCore ? 0.6 : 1.05) + a.z) * 1.15 + (playerPos.z > a.z ? 0 : Math.PI);
      a.group.rotation.y = a.yaw;
      a.group.position.y = 2.32 + Math.sin(elapsed * 1.8 + a.z) * 0.14;

      if (hasCore) {
        // Pacified warm amber glow once carrying the Resonator Core!
        a.coneMat.color.setHex(0xffc26e);
        a.coneMat.opacity = 0.10;
        a.coreMat.color.setHex(0xffcf88);
        a.light.color.setHex(0xffc26e);
        a.light.intensity = 6.0;
      } else {
        a.coneMat.color.setHex(0xff5264);
        a.coneMat.opacity = 0.24;
        a.light.color.setHex(0xff5264);
        a.light.intensity = 14.0;
        // Sightline check against flat floor cone
        const dx = playerPos.x - a.group.position.x;
        const dz = playerPos.z - a.group.position.z;
        const dist = Math.hypot(dx, dz);
        if (dist < a.sweepRange) {
          const fx = Math.sin(a.yaw);
          const fz = Math.cos(a.yaw);
          const dot = (dx * fx + dz * fz) / Math.max(0.001, dist);
          if (dot > Math.cos(a.sweepHalfAngle) && !this.lineBlockedByPillar(a.group.position.x, a.group.position.z, playerPos.x, playerPos.z)) {
            seenNow = true;
          }
        }
      }
    }

    let resetPlayerTo: [number, number, number] | null = null;
    if (seenNow && !hasCore) {
      this.alertLevel = Math.min(1, this.alertLevel + dt * 1.15);
      if (this.alertLevel >= 1) {
        this.spottedFlash = 0.9;
        this.alertLevel = 0;
        resetPlayerTo = [...this.checkpointPos];
        this.teleport(...this.checkpointPos);
      }
    } else {
      this.alertLevel = Math.max(0, this.alertLevel - dt * 0.72);
    }

    this.spottedFlash = Math.max(0, this.spottedFlash - dt * 1.6);
    if (this.alertGain && this.audioCtx) {
      this.alertGain.gain.setTargetAtTime(this.alertLevel * 0.14, this.audioCtx.currentTime, 0.08);
    }

    return {
      hud: {
        alertLevel: this.alertLevel,
        spotted: this.spottedFlash > 0.1,
        checkpointLabel: this.checkpointLabel,
        blackBoxFound,
        hasCore,
      },
      resetPlayerTo,
    };
  }

  public getRadarDrones(): Array<{ x: number; z: number; yaw: number; range: number; halfAngle: number; alert: boolean }> {
    return this.anomalies.map((a) => ({
      x: a.group.position.x,
      z: a.group.position.z,
      yaw: a.yaw,
      range: a.sweepRange,
      halfAngle: a.sweepHalfAngle,
      alert: this.alertLevel > 0.12,
    }));
  }

  public dispose(): void {
    this.audioCtx?.close().catch(() => {});
  }
}
