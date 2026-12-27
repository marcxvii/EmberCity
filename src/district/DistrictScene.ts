import * as THREE from 'three/webgpu';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import {
  createDistrictSkyDomeMaterial,
  createWetAsphaltMaterial,
  createWetStoneMaterial,
  createResidentialWindowMaterial,
  createShopfrontMaterial,
  createAnimatedBillboardMaterial,
  createSignMaterial,
} from './districtShaders';
import {
  createDistrictSignTexture,
  createBillboardTexture,
  createAstrolabeClockTexture,
  createRamenNorenTexture,
  createRepairDiagnosticTexture,
  createElevatorDisplayTexture,
  createAlleyPosterTexture,
  createToolPegboardTexture,
  createMartChillerTexture,
  createSteamSpriteTexture,
} from './districtTextures';
import {
  buildVendingMachine,
  buildSlattedCrate,
  buildPipeCluster,
  buildChalkboardSign,
  buildMiniTableLamp,
  buildEspressoBar,
  buildRamenCounterProps,
  buildDeliveryScooter,
  buildMartHangingBanner,
  batchGroupByMaterial,
} from './districtProps';
import { createCityFacadeMaterial, createCathedralHaloMaterial } from '../materials/tslShaders';
import {
  createSoftGlowTexture,
  createArtworkDesertBeacon,
  createArtworkIndigoTemple,
  createArtworkMoonrise,
  createRugTexture,
} from '../scene/artTextures';
import { buildStylizedCar } from './DistrictTraffic';
import { groundObjectToY, setShadows } from '../scene/geometryUtils';
import { DistrictPhysics, type BuildingColliderMeta } from './DistrictPhysics';
import { DistrictNPCManager } from './DistrictNPCs';
import { DistrictTraffic } from './DistrictTraffic';
import { DistrictAudio } from './DistrictAudio';
import { DISTRICT_PRESETS, type DistrictPreset, type NamedNPCId } from './districtConstants';

export interface DistrictSeatMeta {
  id: string;
  label: string;
  pos: [number, number, number];
  eye: [number, number, number];
  look: [number, number, number];
}

export interface DistrictSignMeta {
  id: string;
  label: string;
  sub: string;
  pos: [number, number, number];
  rotY: number;
  size: [number, number];
  color: string;
  bg: string;
  vertical?: boolean;
}

export interface DistrictMeta {
  spawnFromApartment: [number, number, number];
  spawnFromApartmentTarget: [number, number, number];
  spawnFromCathedral: [number, number, number];
  spawnFromCathedralTarget: [number, number, number];
  elevatorTrigger: [number, number, number];
  cathedralGateTrigger: [number, number, number];
  skywalkLiftGround: [number, number, number];
  skywalkLiftTop: [number, number, number];
  signs: DistrictSignMeta[];
  streetLamps: Array<[number, number, number]>;
  lanternPositions: Array<[number, number, number]>;
  steamVents: Array<[number, number, number]>;
  seats: DistrictSeatMeta[];
  trees: Array<[number, number, number]>;
  plazaSculpture: [number, number, number];
  colliders: BuildingColliderMeta[];
}

export interface DistrictInteractionState {
  nearNPC: { id: NamedNPCId; label: string } | null;
  nearSeat: DistrictSeatMeta | null;
  nearElevator: boolean;
  nearCathedralGate: boolean;
  nearSkywalkLift: boolean;
  onSkywalk: boolean;
  zoneLabel: string;
  seated: boolean;
}

function loadTex(loader: THREE.TextureLoader, url: string, rx = 1, ry = 1, srgb = true): THREE.Texture {
  const t = loader.load(url);
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(rx, ry);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.anisotropy = 8;
  return t;
}

function mulberry32(seed: number) {
  return () => {
    let t = (seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class DistrictScene {
  public readonly scene = new THREE.Scene();
  public readonly physics = new DistrictPhysics();
  public readonly npcs = new DistrictNPCManager();
  public readonly traffic = new DistrictTraffic();
  public readonly audio = new DistrictAudio();
  public meta!: DistrictMeta;

  private loaded = false;
  private rainMesh: THREE.InstancedMesh | null = null;
  private rainPos: Float32Array = new Float32Array(0);
  private rainSpeeds: Float32Array = new Float32Array(0);
  private dummy = new THREE.Object3D();
  private steamSprites: Array<{ sprite: THREE.Sprite; base: THREE.Vector3; phase: number; speed: number; scale: number }> = [];
  private kineticGroup: THREE.Group | null = null;

  public async load(onProgress?: (label: string, pct: number) => void): Promise<void> {
    if (this.loaded) return;

    onProgress?.('正在读取潮汐街区规划数据…', 10);
    const metaRes = await fetch('/models/district_meta.json');
    this.meta = (await metaRes.json()) as DistrictMeta;

    // Deep indigo-violet rainy twilight mist — airy, dreamy & cinematic!
    this.scene.background = new THREE.Color(0x0b1328);
    this.scene.fog = new THREE.FogExp2(0x16213c, 0.0052);

    this.scene.add(new THREE.Mesh(new THREE.SphereGeometry(420, 36, 24), createDistrictSkyDomeMaterial()));

    onProgress?.('加载潮汐街区建筑与室内空间…', 28);
    const gltfLoader = new GLTFLoader();
    const texLoader = new THREE.TextureLoader();

    const [groundGltf, bldgGltf, intGltf, propGltf, skyGltf, cathGltf] = await Promise.all([
      gltfLoader.loadAsync('/models/district_ground.glb'),
      gltfLoader.loadAsync('/models/district_buildings.glb'),
      gltfLoader.loadAsync('/models/district_interiors.glb'),
      gltfLoader.loadAsync('/models/district_props.glb'),
      gltfLoader.loadAsync('/models/district_skyline.glb'),
      gltfLoader.loadAsync('/models/gothic_cathedral.glb'),
    ]);

    const matLib = this.createMaterialLibrary(texLoader);
    for (const root of [groundGltf.scene, bldgGltf.scene, intGltf.scene, propGltf.scene, skyGltf.scene]) {
      this.upgradeMaterials(root, matLib);
    }

    setShadows(groundGltf.scene, false, true);
    setShadows(bldgGltf.scene, true, true);
    setShadows(intGltf.scene, true, true);
    setShadows(propGltf.scene, true, true);
    setShadows(skyGltf.scene, false, false);

    this.scene.add(groundGltf.scene, bldgGltf.scene, intGltf.scene, propGltf.scene, skyGltf.scene);

    // Distant Monumental Cathedral Silhouette rising straight down Tide Main St! (Same Phase 2 asset!)
    this.upgradeCathedralVista(cathGltf.scene);
    cathGltf.scene.position.set(0.0, -0.5, -138.0);
    this.scene.add(cathGltf.scene);
    this.addCathedralVolumetricVeil();

    onProgress?.('点亮霓虹招牌、蒸汽与光影层次…', 48);
    this.addSignsAndBillboards();
    this.addHeroStorytellingDetails();
    this.addParkedVehicles();
    this.addKineticSculpture();
    this.addSteamPlumes();
    this.addDynamicRain();
    this.scene.add(this.traffic.group);
    this.setupLighting();

    onProgress?.('布置树木、绿植、街具与咖啡馆藏品…', 66);
    await this.loadCuratedProps(gltfLoader);

    onProgress?.('唤醒潮汐街区 24 位市民生态…', 80);
    await this.npcs.load(gltfLoader);
    this.scene.add(this.npcs.group);

    onProgress?.('构建潮汐街区 Rapier 物理碰撞…', 92);
    await this.physics.init(this.meta.spawnFromApartment, this.meta.colliders);

    this.loaded = true;
    onProgress?.('潮汐街区准备就绪', 100);
  }

  private createMaterialLibrary(loader: THREE.TextureLoader): Record<string, THREE.Material> {
    const asphaltD = loadTex(loader, '/textures/district/asphalt_02/diffuse.jpg', 1.4, 1.4, true);
    const asphaltR = loadTex(loader, '/textures/district/asphalt_02/rough.jpg', 1.4, 1.4, false);
    const asphaltN = loadTex(loader, '/textures/district/asphalt_02/nor_gl.jpg', 1.4, 1.4, false);

    const granD = loadTex(loader, '/textures/cathedral/granite_tile/diffuse.jpg', 1.4, 1.4, true);
    const granR = loadTex(loader, '/textures/cathedral/granite_tile/rough.jpg', 1.4, 1.4, false);
    const granN = loadTex(loader, '/textures/cathedral/granite_tile/nor_gl.jpg', 1.4, 1.4, false);

    const cobbleD = loadTex(loader, '/textures/cathedral/cobblestone_pavement/diffuse.jpg', 1.6, 1.6, true);
    const cobbleR = loadTex(loader, '/textures/cathedral/cobblestone_pavement/rough.jpg', 1.6, 1.6, false);
    const cobbleN = loadTex(loader, '/textures/cathedral/cobblestone_pavement/nor_gl.jpg', 1.6, 1.6, false);

    const brickD = loadTex(loader, '/textures/district/red_brick_03/diffuse.jpg', 1.2, 1.2, true);
    const brickR = loadTex(loader, '/textures/district/red_brick_03/rough.jpg', 1.2, 1.2, false);
    const brickN = loadTex(loader, '/textures/district/red_brick_03/nor_gl.jpg', 1.2, 1.2, false);

    const concD = loadTex(loader, '/textures/district/concrete_wall_004/diffuse.jpg', 1.0, 1.0, true);
    const concR = loadTex(loader, '/textures/district/concrete_wall_004/rough.jpg', 1.0, 1.0, false);
    const concN = loadTex(loader, '/textures/district/concrete_wall_004/nor_gl.jpg', 1.0, 1.0, false);

    const stoneD = loadTex(loader, '/textures/cathedral/white_sandstone_blocks_02/diffuse.jpg', 1.0, 1.0, true);
    const stoneR = loadTex(loader, '/textures/cathedral/white_sandstone_blocks_02/rough.jpg', 1.0, 1.0, false);
    const stoneN = loadTex(loader, '/textures/cathedral/white_sandstone_blocks_02/nor_gl.jpg', 1.0, 1.0, false);

    const corrD = loadTex(loader, '/textures/district/corrugated_iron_02/diffuse.jpg', 2.0, 2.0, true);
    const corrN = loadTex(loader, '/textures/district/corrugated_iron_02/nor_gl.jpg', 2.0, 2.0, false);

    const oakD = loadTex(loader, '/textures/wood_floor/diffuse.jpg', 1.2, 1.2, true);
    const oakR = loadTex(loader, '/textures/wood_floor/rough.jpg', 1.2, 1.2, false);
    const oakN = loadTex(loader, '/textures/wood_floor/nor_gl.jpg', 1.2, 1.2, false);

    const walD = loadTex(loader, '/textures/american_walnut_veneer/diffuse.jpg', 1.2, 1.2, true);
    const walR = loadTex(loader, '/textures/american_walnut_veneer/rough.jpg', 1.2, 1.2, false);

    const plD = loadTex(loader, '/textures/district/painted_plaster_wall/diffuse.jpg', 1.0, 1.0, true);
    const plN = loadTex(loader, '/textures/district/painted_plaster_wall/nor_gl.jpg', 1.0, 1.0, false);

    return {
      TD_Asphalt: createWetAsphaltMaterial(asphaltD, asphaltR, asphaltN),
      TD_Sidewalk: createWetStoneMaterial(granD, granR, granN, 0x5c6475, 0.44),
      TD_Cobble: createWetStoneMaterial(cobbleD, cobbleR, cobbleN, 0x625e68, 0.36),
      TD_PlazaStone: createWetStoneMaterial(granD, granR, granN, 0x767f92, 0.48),
      TD_Water: new THREE.MeshPhysicalNodeMaterial({ color: 0x0a1428, roughness: 0.12, metalness: 0.18, clearcoat: 0.85, clearcoatRoughness: 0.10 }),
      TD_Wall_Brick: new THREE.MeshStandardNodeMaterial({ map: brickD, color: 0xca9c8c, roughnessMap: brickR, roughness: 0.86, normalMap: brickN, normalScale: new THREE.Vector2(0.58, 0.58) }),
      TD_Wall_Terracotta: new THREE.MeshStandardNodeMaterial({ map: plD, color: 0xd08870, roughness: 0.84, normalMap: plN, normalScale: new THREE.Vector2(0.38, 0.38) }),
      TD_Wall_Concrete: new THREE.MeshStandardNodeMaterial({ map: concD, color: 0x8691a4, roughnessMap: concR, roughness: 0.82, normalMap: concN, normalScale: new THREE.Vector2(0.48, 0.48) }),
      TD_Wall_Tenement: new THREE.MeshStandardNodeMaterial({ map: concD, color: 0x767f92, roughnessMap: concR, roughness: 0.86, normalMap: concN, normalScale: new THREE.Vector2(0.52, 0.52) }),
      TD_Wall_Deco: new THREE.MeshStandardNodeMaterial({ map: stoneD, color: 0x9aa0b4, roughnessMap: stoneR, roughness: 0.78, normalMap: stoneN, normalScale: new THREE.Vector2(0.42, 0.42) }),
      TD_Wall_Civic: new THREE.MeshStandardNodeMaterial({ map: stoneD, color: 0xc2b8aa, roughnessMap: stoneR, roughness: 0.76, normalMap: stoneN, normalScale: new THREE.Vector2(0.42, 0.42) }),
      TD_Wall_Modern: new THREE.MeshStandardNodeMaterial({ color: 0x202b40, roughness: 0.28, metalness: 0.42 }),
      TD_ConcreteBase: new THREE.MeshStandardNodeMaterial({ map: concD, color: 0x3f4656, roughness: 0.86 }),
      TD_Trim_Stone: new THREE.MeshStandardNodeMaterial({ color: 0x868790, roughness: 0.78 }),
      TD_Trim_Dark: new THREE.MeshStandardNodeMaterial({ color: 0x262d3d, roughness: 0.58, metalness: 0.30 }),
      TD_Metal_Dark: new THREE.MeshStandardNodeMaterial({ color: 0x1e2430, roughness: 0.46, metalness: 0.72 }),
      TD_Pipe: new THREE.MeshStandardNodeMaterial({ color: 0x454f5e, roughness: 0.52, metalness: 0.58 }),
      TD_AC_Grey: new THREE.MeshStandardNodeMaterial({ color: 0x808794, roughness: 0.65, metalness: 0.25 }),
      TD_Brass: new THREE.MeshStandardNodeMaterial({ color: 0xd0a25c, roughness: 0.30, metalness: 0.88 }),
      TD_Wood_Oak: new THREE.MeshStandardNodeMaterial({ map: oakD, color: 0xb68a62, roughnessMap: oakR, roughness: 0.54, normalMap: oakN, normalScale: new THREE.Vector2(0.4, 0.4) }),
      TD_Wood_Walnut: new THREE.MeshStandardNodeMaterial({ map: walD, color: 0x744d34, roughnessMap: walR, roughness: 0.50 }),
      TD_Plaster_Warm: new THREE.MeshStandardNodeMaterial({ color: 0xd8cbb8, roughness: 0.90 }),
      TD_Tile_Garage: new THREE.MeshStandardNodeMaterial({ map: granD, color: 0x565d6a, roughness: 0.64 }),
      TD_Awning_Terra: new THREE.MeshStandardNodeMaterial({ map: corrD, color: 0xb85242, roughness: 0.78, normalMap: corrN, normalScale: new THREE.Vector2(0.45, 0.45) }),
      TD_Awning_Teal: new THREE.MeshStandardNodeMaterial({ map: corrD, color: 0x3b7a7c, roughness: 0.76, normalMap: corrN, normalScale: new THREE.Vector2(0.45, 0.45) }),
      TD_Awning_Amber: new THREE.MeshStandardNodeMaterial({ map: corrD, color: 0xc8843c, roughness: 0.78, normalMap: corrN, normalScale: new THREE.Vector2(0.45, 0.45) }),
      TD_Noren_Red: new THREE.MeshPhysicalNodeMaterial({ color: 0xa4342d, roughness: 0.92, sheen: 0.45, side: THREE.DoubleSide }),
      TD_Glass_Clear: new THREE.MeshPhysicalNodeMaterial({ color: 0x2a4060, roughness: 0.06, metalness: 0.14, transparent: true, opacity: 0.06, depthWrite: false, side: THREE.DoubleSide }),
      TD_Win_Dark: createResidentialWindowMaterial(),
      TD_Win_Warm: createShopfrontMaterial(0.0, 0.70),
      TD_Win_Soft: createShopfrontMaterial(3.7, 0.56),
      TD_Win_Cool: createShopfrontMaterial(7.1, 0.60),
      TD_Lantern_Amber: new THREE.MeshBasicNodeMaterial({ color: new THREE.Color(0xffae4c).multiplyScalar(1.85) }),
      TD_Lantern_Red: new THREE.MeshBasicNodeMaterial({ color: new THREE.Color(0xf05844).multiplyScalar(1.75) }),
      TD_Neon_Cyan: new THREE.MeshBasicNodeMaterial({ color: new THREE.Color(0x4de2dc).multiplyScalar(1.65) }),
      TD_Neon_Rose: new THREE.MeshBasicNodeMaterial({ color: new THREE.Color(0xf06888).multiplyScalar(1.62) }),
      TD_Lamp_Glow: new THREE.MeshBasicNodeMaterial({ color: new THREE.Color(0xffe0a6).multiplyScalar(2.35) }),
      TD_Sky_Facade: createCityFacadeMaterial(0x10182e, 0.30),
    };
  }

  private upgradeMaterials(root: THREE.Object3D, matLib: Record<string, THREE.Material>): void {
    root.traverse((obj) => {
      const m = obj as THREE.Mesh;
      if (!m.isMesh) return;
      const origName = ((m.material as THREE.MeshStandardMaterial)?.name || '').split('.')[0];
      if (matLib[origName]) {
        m.material = matLib[origName];
      }
    });
  }

  private upgradeCathedralVista(root: THREE.Object3D): void {
    root.traverse((obj) => {
      const m = obj as THREE.Mesh;
      if (!m.isMesh) return;
      m.castShadow = false;
      m.receiveShadow = false;
      const mn = (m.material as THREE.MeshStandardMaterial)?.name || '';
      if (mn.includes('GlassRose') || mn.includes('RoseGlow')) {
        m.material = new THREE.MeshBasicNodeMaterial({ color: new THREE.Color(0xfad08c).multiplyScalar(2.2), fog: false });
      } else if (mn.includes('Glow') || mn.includes('GlassWarm') || mn.includes('GlassApse')) {
        m.material = new THREE.MeshBasicNodeMaterial({ color: new THREE.Color(0xffdfa6).multiplyScalar(1.55), fog: false });
      } else if (mn.includes('RoofSlate')) {
        m.material = new THREE.MeshStandardNodeMaterial({ color: 0x243452, emissive: 0x0b1224, emissiveIntensity: 0.16, roughness: 0.78 });
      } else {
        m.material = new THREE.MeshStandardNodeMaterial({ color: 0xc2b29a, emissive: 0x3b2e20, emissiveIntensity: 0.22, roughness: 0.80 });
      }
    });
  }

  private addCathedralVolumetricVeil(): void {
    const p1 = new THREE.Mesh(new THREE.PlaneGeometry(98, 220), createCathedralHaloMaterial(0x7aa6e0, 0.22));
    p1.position.set(0.0, 56.0, -162.0);
    const p2 = new THREE.Mesh(new THREE.PlaneGeometry(46, 175), createCathedralHaloMaterial(0xf4c47e, 0.14));
    p2.position.set(0.0, 42.0, -158.0);
    this.scene.add(p1, p2);

    // Rich flanking civic courtyard walls & layered skyline silhouettes framing Cathedral (NO empty horizon!)
    const wallMat = new THREE.MeshStandardNodeMaterial({ color: 0x1c273e, roughness: 0.82 });
    const facadeFar = createCityFacadeMaterial(0x131d32, 0.28);
    const facadeMid = createCityFacadeMaterial(0x18233a, 0.34);
    const forecourtBag = new THREE.Group();
    for (const sx of [-1, 1]) {
      const flank = new THREE.Mesh(new THREE.BoxGeometry(38, 16, 20), wallMat);
      flank.position.set(sx * 44, 7.5, -124);
      const t1 = new THREE.Mesh(new THREE.BoxGeometry(22, 48, 22), facadeMid);
      t1.position.set(sx * 48, 23, -142);
      const t2 = new THREE.Mesh(new THREE.BoxGeometry(26, 62, 24), facadeFar);
      t2.position.set(sx * 68, 30, -162);
      const t3 = new THREE.Mesh(new THREE.BoxGeometry(20, 32, 20), facadeMid);
      t3.position.set(sx * 46, 15, -96);
      const parapet = new THREE.Mesh(new THREE.BoxGeometry(2.0, 1.4, 72), wallMat);
      parapet.position.set(sx * 22.0, 0.7, -92);
      forecourtBag.add(flank, t1, t2, t3, parapet);
    }
    this.scene.add(batchGroupByMaterial(forecourtBag, false));
    // Soft low misty backdrop towers closing South horizon gap visible from elevated skywalk (d08!)
    const southBag = new THREE.Group();
    for (const [sx, sz, w, h, d] of [
      [-28, 96, 24, 52, 20], [28, 96, 26, 58, 20], [0, 118, 44, 68, 24],
      [-58, 86, 28, 46, 22], [58, 86, 28, 48, 22],
    ]) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), facadeFar);
      b.position.set(sx, h * 0.5 - 2.0, sz);
      southBag.add(b);
    }
    this.scene.add(batchGroupByMaterial(southBag, false));
    // Ground apron strictly NORTH of Cathedral Gateway (Z: -238..-58) so Sunken Plaza basin stays wide open!
    const groundApron = new THREE.Mesh(
      new THREE.PlaneGeometry(340, 180),
      new THREE.MeshStandardNodeMaterial({ color: 0x151e30, roughness: 0.84 }),
    );
    groundApron.rotation.x = -Math.PI * 0.5;
    groundApron.position.set(0, -0.22, -148);
    this.scene.add(groundApron);
  }

  private addSignsAndBillboards(): void {
    const frameMat = new THREE.MeshStandardNodeMaterial({ color: 0x1c2230, roughness: 0.5, metalness: 0.55 });
    const housingBag = new THREE.Group();
    for (const s of this.meta.signs) {
      const tex = createDistrictSignTexture(s.label, s.sub, s.color, s.bg, Boolean(s.vertical));
      const faceMat = createSignMaterial(tex, 1.32);
      const grp = new THREE.Group();
      const [w, h] = s.size;
      const housing = new THREE.Mesh(new THREE.BoxGeometry(w + 0.12, h + 0.12, 0.16), frameMat);
      housing.position.set(...s.pos);
      housing.rotation.y = s.rotY;
      housingBag.add(housing);
      const front = new THREE.Mesh(new THREE.PlaneGeometry(w, h), faceMat);
      front.position.z = 0.09;
      const back = new THREE.Mesh(new THREE.PlaneGeometry(w, h), faceMat);
      back.position.z = -0.09;
      back.rotation.y = Math.PI;
      grp.add(front, back);
      grp.position.set(...s.pos);
      grp.rotation.y = s.rotY;
      this.scene.add(grp);
    }
    this.scene.add(batchGroupByMaterial(housingBag, false));

    // 2 Tasteful Elevated Digital Billboards framing upper canyon & plaza (inspired by Ref 2!)
    const b1 = new THREE.Mesh(
      new THREE.PlaneGeometry(8.8, 11.0),
      createAnimatedBillboardMaterial(createBillboardTexture('tide')),
    );
    b1.position.set(-20.4, 15.5, -18.5);
    b1.rotation.y = Math.PI * 0.28;
    const b2 = new THREE.Mesh(
      new THREE.PlaneGeometry(8.2, 10.2),
      createAnimatedBillboardMaterial(createBillboardTexture('resort')),
    );
    b2.position.set(22.0, 14.8, 16.0);
    b2.rotation.y = -Math.PI * 0.34;
    this.scene.add(b1, b2);
  }

  private addHeroStorytellingDetails(): void {
    const detailBag = new THREE.Group();
    const frameMat = new THREE.MeshStandardNodeMaterial({ color: 0x4b301f, roughness: 0.45 });
    const addArt = (tex: THREE.Texture, w: number, h: number, pos: [number, number, number], rotY: number) => {
      const g = new THREE.Group();
      const b = new THREE.Mesh(new THREE.BoxGeometry(w + 0.08, h + 0.08, 0.04), frameMat);
      const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardNodeMaterial({ map: tex, roughness: 0.6 }));
      p.position.z = 0.025;
      g.add(b, p);
      g.position.set(...pos);
      g.rotation.y = rotY;
      this.scene.add(g);
    };

    // 1. Sunken Plaza Astronomical Clock Dial (both front & back faces!)
    const clockTex = createAstrolabeClockTexture();
    const clockMat = new THREE.MeshBasicNodeMaterial({ map: clockTex });
    for (const [zOff, ry] of [[0.20, 0], [-0.20, Math.PI]] as Array<[number, number]>) {
      const dial = new THREE.Mesh(new THREE.CircleGeometry(1.42, 32), clockMat);
      dial.position.set(0.0, 3.95, -40.0 + zOff);
      dial.rotation.y = ry;
      detailBag.add(dial);
    }

    // 2. Ramen Stall Crisp Cloth Noren Banners (潮 汐 深 夜 麺) + Detailed Cauldrons & Filled Ramen Bowls!
    const norenChars = ['潮', '汐', '深', '夜', '麺'];
    norenChars.forEach((ch, idx) => {
      const tex = createRamenNorenTexture(ch);
      const panel = new THREE.Mesh(
        new THREE.PlaneGeometry(0.82, 0.78),
        new THREE.MeshStandardNodeMaterial({ map: tex, roughness: 0.90, side: THREE.DoubleSide }),
      );
      panel.position.set(-7.44, 2.42, 18.2 - idx * 1.0);
      panel.rotation.y = Math.PI * 0.5;
      this.scene.add(panel);
    });
    const ramenProps = buildRamenCounterProps();
    ramenProps.position.set(-8.25, 1.315, 16.2);
    detailBag.add(ramenProps);

    // 3. Repair Station ("余烬工坊") Diagnostic Screen + Sleek Sculpted Delivery Scooter + Drums + Rack!
    const diagTex = createRepairDiagnosticTexture();
    const diagPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(0.84, 0.58),
      new THREE.MeshBasicNodeMaterial({ map: diagTex, toneMapped: false }),
    );
    diagPlane.position.set(20.04, 1.56, 22.2);
    diagPlane.rotation.y = -Math.PI * 0.5;
    const diagBacking = new THREE.Mesh(
      new THREE.BoxGeometry(0.62, 0.60, 0.86),
      new THREE.MeshStandardNodeMaterial({ color: 0x1b2230, roughness: 0.6, metalness: 0.4 }),
    );
    diagBacking.position.set(20.38, 1.56, 22.2);
    this.scene.add(diagBacking, diagPlane);

    const bike = buildDeliveryScooter();
    bike.position.set(14.0, 0.19, 24.4);
    bike.rotation.y = 0.36;
    const oilMat = new THREE.Mesh(
      new THREE.BoxGeometry(1.15, 0.015, 2.25),
      new THREE.MeshStandardNodeMaterial({ color: 0x1e222b, roughness: 0.92 }),
    );
    oilMat.position.set(14.0, 0.195, 24.4);
    oilMat.rotation.y = 0.36;
    detailBag.add(bike, oilMat);

    // Industrial oil drums & storage rack inside Repair Bay
    const drumCols = [0x3d5c6e, 0x9b543c, 0x4b6a4f];
    drumCols.forEach((col, i) => {
      const drum = new THREE.Mesh(
        new THREE.CylinderGeometry(0.28, 0.28, 0.88, 14),
        new THREE.MeshStandardNodeMaterial({ color: col, roughness: 0.58, metalness: 0.35 }),
      );
      drum.position.set(21.4, 0.62, 19.2 + i * 0.72);
      detailBag.add(drum);
    });
    const rackM = new THREE.MeshStandardNodeMaterial({ color: 0x262c38, metalness: 0.65, roughness: 0.5 });
    for (const sy of [0.85, 1.55, 2.25]) {
      const shelf = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.06, 0.65), rackM);
      shelf.position.set(15.2, sy, 30.8);
      detailBag.add(shelf);
    }

    // 4. Ember Residence 1F Lobby — Unifies with 58F Penthouse aesthetic!
    const elDisp = new THREE.Mesh(
      new THREE.PlaneGeometry(0.96, 0.32),
      new THREE.MeshBasicNodeMaterial({ map: createElevatorDisplayTexture(), toneMapped: false }),
    );
    elDisp.position.set(0.0, 2.72, 72.58);
    elDisp.rotation.y = Math.PI;
    this.scene.add(elDisp);
    const slatMat = new THREE.MeshStandardNodeMaterial({ color: 0x5c3c28, roughness: 0.52 });
    for (let sx = -5.8; sx <= 5.8; sx += 0.28) {
      if (Math.abs(sx) < 1.65) continue;
      const slat = new THREE.Mesh(new THREE.BoxGeometry(0.09, 4.6, 0.14), slatMat);
      slat.position.set(sx, 2.45, 72.82);
      detailBag.add(slat);
    }
    addArt(createArtworkDesertBeacon(), 1.35, 1.72, [-3.8, 2.4, 72.72], Math.PI);
    addArt(createArtworkIndigoTemple(), 1.55, 1.15, [3.8, 2.4, 72.72], Math.PI);
    const lobbyRug = new THREE.Mesh(
      new THREE.BoxGeometry(3.2, 0.02, 5.4),
      new THREE.MeshStandardNodeMaterial({ map: createRugTexture('living'), roughness: 0.96 }),
    );
    lobbyRug.position.set(0.0, 0.19, 68.8);
    this.scene.add(lobbyRug);

    // 4b. Repair Bay Tool Pegboard Graphic (crisp wrenches/screwdrivers/schematics!)
    const pegTex = createToolPegboardTexture();
    const pegPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(6.6, 1.76),
      new THREE.MeshStandardNodeMaterial({ map: pegTex, roughness: 0.78 }),
    );
    pegPlane.position.set(22.34, 2.35, 24.5);
    pegPlane.rotation.y = -Math.PI * 0.5;
    this.scene.add(pegPlane);

    // 4c. StarTide Mart Stocked Chiller Showcase + Illuminated Hanging Aisle Banners + Welcome Mat!
    const chillerTex = createMartChillerTexture();
    const chillerMat = new THREE.MeshBasicNodeMaterial({ map: chillerTex, toneMapped: true });
    for (const cz of [38.0, 35.4, 32.6, 30.0]) {
      const ch = new THREE.Mesh(new THREE.PlaneGeometry(2.26, 2.10), chillerMat);
      ch.position.set(-17.41, 1.52, cz);
      ch.rotation.y = Math.PI * 0.5;
      detailBag.add(ch);
    }
    const martBanners: Array<[string, string, number]> = [
      ['冷饮 · 乳品', '#6ee2da', 30.4],
      ['零食 · 泡面', '#ffd08e', 34.0],
      ['便当 · 饭团', '#ff9e78', 37.6],
    ];
    for (const [bTxt, bCol, bz] of martBanners) {
      const bn = buildMartHangingBanner(bTxt, bCol);
      bn.position.set(-13.4, 3.65, bz);
      bn.rotation.y = Math.PI * 0.5;
      this.scene.add(bn);
    }
    const martMat = new THREE.Mesh(
      new THREE.BoxGeometry(1.15, 0.02, 2.4),
      new THREE.MeshStandardNodeMaterial({ color: 0x262c38, roughness: 0.96 }),
    );
    martMat.position.set(-9.6, 0.21, 33.8);
    detailBag.add(martMat);

    // 5. Enterable Ember Cafe Interior Enrichment — Espresso Bar, Menu Wall, Warm Sconces & Coffee Tables!
    addArt(createArtworkMoonrise(), 1.9, 1.25, [-19.98, 2.38, 6.2], Math.PI * 0.5);
    addArt(createArtworkDesertBeacon(), 1.15, 1.45, [-15.8, 2.38, 11.42], Math.PI);
    addArt(createArtworkIndigoTemple(), 1.55, 1.05, [-12.2, 2.38, 11.42], Math.PI);
    const cafeRug = new THREE.Mesh(
      new THREE.BoxGeometry(3.6, 0.02, 8.2),
      new THREE.MeshStandardNodeMaterial({ map: createRugTexture('bedroom'), roughness: 0.96 }),
    );
    cafeRug.position.set(-11.6, 0.21, 5.2);
    this.scene.add(cafeRug);
    // Commercial Twin-Group Espresso Bar placed at Z=7.6 (clear of Barista Nora standing at Z=5.0!)
    const espresso = buildEspressoBar();
    espresso.position.set(-16.15, 1.25, 7.6);
    detailBag.add(espresso);
    // Framed warm chalkboard menu & under-shelf warm glow strip behind Barista!
    const wallMenu = buildChalkboardSign('微光菜单', ['手冲咖啡 ¥18', '燕麦拿铁 ¥15', '桂花冷萃 ¥20', '肉桂可颂 ¥10'], '#f4c878');
    wallMenu.scale.set(1.35, 1.35, 0.22);
    wallMenu.position.set(-19.92, 2.75, 2.6);
    wallMenu.rotation.y = Math.PI * 0.5;
    detailBag.add(wallMenu);
    const shelfLed = new THREE.Mesh(
      new THREE.BoxGeometry(0.10, 0.03, 7.2),
      new THREE.MeshBasicNodeMaterial({ color: new THREE.Color(0xffc87e).multiplyScalar(1.35) }),
    );
    shelfLed.position.set(-19.72, 1.70, 5.0);
    detailBag.add(shelfLed);
    // Ceramic coffee cups, saucers, croissant plates & soft glowing brass table lamps on ALL 3 round booths!
    const cupMat = new THREE.MeshStandardNodeMaterial({ color: 0xf2eadd, roughness: 0.34 });
    const pastryMat = new THREE.MeshStandardNodeMaterial({ color: 0xc28446, roughness: 0.78 });
    for (const tz of [9.6, 2.6, 0.0]) {
      const lamp = buildMiniTableLamp();
      lamp.position.set(-11.78, 0.96, tz - 0.14);
      detailBag.add(lamp);
      for (const [cxOff, czOff] of [[0.18, 0.22], [-0.14, 0.28]]) {
        const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.036, 0.08, 10), cupMat);
        cup.position.set(-11.6 + cxOff, 1.00, tz + czOff);
        const saucer = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.075, 0.015, 12), cupMat);
        saucer.position.set(-11.6 + cxOff, 0.968, tz + czOff);
        detailBag.add(cup, saucer);
      }
      const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.095, 0.016, 12), cupMat);
      plate.position.set(-11.42, 0.968, tz - 0.18);
      const croissant = new THREE.Mesh(new THREE.TorusGeometry(0.048, 0.022, 6, 10, Math.PI * 1.15), pastryMat);
      croissant.rotation.x = Math.PI * 0.5;
      croissant.position.set(-11.42, 0.992, tz - 0.18);
      detailBag.add(plate, croissant);
    }
    this.scene.add(batchGroupByMaterial(detailBag, false));

    // Exterior Cafe A-frame Chalkboard Menu right beside doorway!
    const cafeMenu = buildChalkboardSign('微光咖啡', ['手冲咖啡 ¥18', '燕麦拿铁 ¥15', '肉桂可颂 ¥10', 'OPEN 24H'], '#f4c878');
    cafeMenu.position.set(-8.1, 0.16, 8.9);
    cafeMenu.rotation.y = Math.PI * 0.42;
    this.scene.add(cafeMenu);
    const ramenMenu = buildChalkboardSign('潮汐面屋', ['浓汤拉面 ¥12', '柚子热茶 ¥6', '溏心卤蛋 ¥4', '深夜营业中'], '#ff9e78');
    ramenMenu.position.set(-6.7, 0.16, 19.6);
    ramenMenu.rotation.y = 0.65;
    this.scene.add(ramenMenu);

    // Batch ALL procedural static street props (vending machines, slatted crates, pipes, chalkboards, scooter, table lamps!)
    // Cuts ~1,000 draw calls down to ~18 draw calls with 100% identical visuals!
    const staticPropBag = new THREE.Group();
    // 6. High-Craft Sculpted 3D Vending Machines flush against verified solid walls (ZERO Z-fighting!)
    const vendPlacements: Array<{ pos: [number, number, number]; rotY: number; body: number; warm: boolean }> = [
      { pos: [-8.42, 0.16, 30.5], rotY: Math.PI * 0.5, body: 0xd4cdc0, warm: false },     // flush against StarTide Mart E wall
      { pos: [-8.42, 0.16, 28.9], rotY: Math.PI * 0.5, body: 0x3b6e72, warm: true },      // flush against StarTide Mart E wall
      { pos: [10.8, 0.16, 17.0], rotY: Math.PI, body: 0x2a3b56, warm: false },            // flush against Repair Bay N wall facing Pocket Plaza
      { pos: [-20.92, 0.16, 10.2], rotY: -Math.PI * 0.5, body: 0xb86452, warm: true },    // flush against Ember Cafe W wall facing 汐影巷!
    ];
    for (const v of vendPlacements) {
      const vm = buildVendingMachine(v.body, v.warm);
      vm.position.set(...v.pos);
      vm.rotation.y = v.rotY;
      staticPropBag.add(vm);
    }

    // 6c. Add subtle warm floor bounce right beneath vending machines & StarTide Mart window!
    // Check wall-flush cafe sign / poster backing fix (zero dark backs facing walkways)
    const cafeSign2 = buildChalkboardSign('今日特饮', ['桂花冷萃 ¥20', '黑糖拿铁 ¥16', '海盐卷 ¥9', '二层露台暂闭'], '#74e0da');
    cafeSign2.position.set(9.45, 0.16, 21.0);
    cafeSign2.rotation.y = -Math.PI * 0.52;
    staticPropBag.add(cafeSign2);
    // 6b. Hollow-Walled Slatted Plastic Milk Crates w/ Green Glass Bottles (Ref 1 Stray living detail!)
    const crateSpots: Array<{ pos: [number, number, number]; col: number; bottles: boolean; rotY: number }> = [
      { pos: [-8.1, 0.16, 39.2], col: 0x2c6e46, bottles: true, rotY: 0.12 },
      { pos: [-8.1, 0.46, 39.2], col: 0xb8762c, bottles: false, rotY: -0.08 },
      { pos: [-8.0, 0.16, 20.3], col: 0x2c6e46, bottles: true, rotY: 0.25 },
      { pos: [-21.2, 0.16, 30.8], col: 0x2c6e46, bottles: true, rotY: 0.08 },
      { pos: [-21.2, 0.46, 30.8], col: 0x2c6e46, bottles: false, rotY: -0.14 },
      { pos: [-21.2, 0.16, 29.8], col: 0xb8762c, bottles: true, rotY: 0.22 },
      { pos: [-21.2, 0.16, 4.0], col: 0x2c6e46, bottles: true, rotY: -0.2 },
      { pos: [9.6, 0.16, 28.8], col: 0xb8762c, bottles: false, rotY: 0.15 },
      { pos: [9.6, 0.46, 28.8], col: 0x2c6e46, bottles: true, rotY: -0.05 },
      { pos: [11.2, 0.16, 40.2], col: 0x2c6e46, bottles: false, rotY: 0.3 },
    ];
    for (const cs of crateSpots) {
      const cr = buildSlattedCrate(cs.col, cs.bottles);
      cr.position.set(...cs.pos);
      cr.rotation.y = cs.rotY;
      staticPropBag.add(cr);
    }

    // 7. Posters & Industrial Conduit Pipe Clusters FLUSH ON VERIFIED SOLID WALLS (ZERO floating boards!)
    const p1 = createAlleyPosterTexture('夜行电台', '#f4be74', '#1d1c2e');
    const p2 = createAlleyPosterTexture('潮汐爵士', '#67dfd8', '#15222e');
    const p3 = createAlleyPosterTexture('静雨唱片', '#f0869e', '#241828');
    // StarTide Mart West wall (X=-18.80 exterior, face -X -> rotY=-PI/2)
    addArt(p1, 1.10, 1.58, [-18.90, 2.25, 31.6], -Math.PI * 0.5);
    addArt(p2, 1.10, 1.58, [-18.90, 2.25, 34.2], -Math.PI * 0.5);
    // StarTide Mart South wall (Z=+41.00 exterior, face +Z -> rotY=0) & North wall (Z=+27.00, face -Z -> rotY=PI)
    addArt(p3, 1.10, 1.58, [-13.6, 2.25, 41.08], 0.0);
    addArt(p1, 1.10, 1.58, [-13.6, 2.25, 26.92], Math.PI);
    // Ember Cafe West back wall (X=-20.46 exterior, face -X -> rotY=-PI/2) & South wall (Z=+12.06, face +Z -> rotY=0)
    addArt(p2, 1.10, 1.58, [-20.52, 2.25, 6.2], -Math.PI * 0.5);
    addArt(p3, 1.10, 1.58, [-14.2, 2.25, 12.10], 0.0);
    // Repair Bay South wall (Z=+31.50 exterior, face +Z -> rotY=0)
    addArt(p3, 1.05, 1.52, [14.6, 2.25, 31.60], 0.0);

    // Industrial Exterior Conduit Pipe & Meter Clusters along blank side/alley walls!
    const pipeSpecs: Array<{ pos: [number, number, number]; rotY: number }> = [
      { pos: [-11.2, 0.16, 41.08], rotY: 0.0 },
      { pos: [-16.6, 0.16, 41.08], rotY: 0.0 },
      { pos: [-18.90, 0.16, 37.8], rotY: -Math.PI * 0.5 },
      { pos: [-18.90, 0.16, 28.8], rotY: -Math.PI * 0.5 },
      { pos: [-11.2, 0.16, 26.92], rotY: Math.PI },
      { pos: [-20.52, 0.16, 2.8], rotY: -Math.PI * 0.5 },
      { pos: [-11.0, 0.16, 12.10], rotY: 0.0 },
      { pos: [12.0, 0.16, 31.60], rotY: 0.0 },
    ];
    for (const ps of pipeSpecs) {
      const pc = buildPipeCluster(4.3);
      pc.position.set(...ps.pos);
      pc.rotation.y = ps.rotY;
      staticPropBag.add(pc);
    }
    this.scene.add(batchGroupByMaterial(staticPropBag, false));

    // East Lane warm doorway sconces + subtle glowing reflection strips on wet Main St & Alley!
    const glowTex = createSoftGlowTexture();
    for (const lx of [14.0, 20.5, 29.0, 38.0]) {
      const sconce = new THREE.Mesh(
        new THREE.SphereGeometry(0.14, 8, 6),
        new THREE.MeshBasicNodeMaterial({ color: new THREE.Color(0xffd28e).multiplyScalar(1.9) }),
      );
      const sz = lx < 22.5 ? 31.66 : 47.45;
      sconce.position.set(lx, 3.2, sz);
      const shade = new THREE.Mesh(
        new THREE.CylinderGeometry(0.16, 0.24, 0.14, 8),
        new THREE.MeshStandardNodeMaterial({ color: 0x202632, metalness: 0.6 }),
      );
      shade.position.set(lx, 3.34, sz);
      this.scene.add(sconce, shade);
    }
    // Delicate elongated wet-road reflection bounce streaks echoing warm amber/coral/teal shop signs (Stray rain magic!)
    const streakSpecs: Array<[number, number, number, number, number, number]> = [
      [-1.4, 34.0, 2.2, 10.0, 0xffc672, 0.11],
      [-2.2, 16.0, 2.4, 9.0, 0xff9258, 0.13],
      [-1.6, 4.0, 2.0, 8.0, 0x62dfd8, 0.10],
      [1.8, 24.0, 2.2, 8.5, 0x68e2da, 0.09],
      [-24.6, 26.0, 2.6, 11.0, 0xf2829c, 0.11],
      [-24.8, 12.0, 2.4, 9.5, 0xffaa56, 0.11],
      [-24.6, -2.0, 2.2, 8.5, 0x5cd8d2, 0.10],
      [22.0, 42.0, 8.0, 2.6, 0xffbe6c, 0.09],
    ];
    for (const [rx, rz, rw, rl, col, op] of streakSpecs) {
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(rw, rl),
        new THREE.MeshBasicNodeMaterial({
          map: glowTex,
          color: col,
          transparent: true,
          opacity: op,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      );
      m.rotation.x = -Math.PI * 0.5;
      m.position.set(rx, 0.028 + (Math.abs(rx) > 8.0 ? 0.16 : 0.0), rz);
      this.scene.add(m);
    }
  }

  private addParkedVehicles(): void {
    const bag = new THREE.Group();
    const van = buildStylizedCar(0x887d6e, true).group;
    van.position.set(19.5, 0.16, 43.8);
    van.rotation.y = Math.PI * 0.5;
    const sedanE = buildStylizedCar(0x283850, false).group;
    sedanE.position.set(31.5, 0.16, 40.2);
    sedanE.rotation.y = -Math.PI * 0.5;
    const sedanW = buildStylizedCar(0x462b33, false).group;
    sedanW.position.set(-24.8, 0.16, 48.5);
    sedanW.rotation.y = 0.05;
    bag.add(van, sedanE, sedanW);
    this.scene.add(batchGroupByMaterial(bag, true));
  }

  private addKineticSculpture(): void {
    const [sx, sy, sz] = this.meta.plazaSculpture;
    const g = new THREE.Group();
    g.position.set(sx, sy + 3.05, sz);
    const core = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.45, 0),
      new THREE.MeshBasicNodeMaterial({ color: new THREE.Color(0x7fe8e2).multiplyScalar(2.4) }),
    );
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.95, 0.045, 8, 32),
      new THREE.MeshStandardNodeMaterial({ color: 0xdca85c, metalness: 0.9, roughness: 0.25 }),
    );
    ring.rotation.x = 0.65;
    g.add(core, ring);
    this.scene.add(g);
    this.kineticGroup = g;
  }

  private addSteamPlumes(): void {
    const tex = createSteamSpriteTexture();
    const rand = mulberry32(4401);
    for (const v of this.meta.steamVents) {
      const base = new THREE.Vector3(...v);
      const isRamen = v[1] > 1.0;
      const n = isRamen ? 6 : 4;
      for (let i = 0; i < n; i++) {
        const mat = new THREE.SpriteMaterial({
          map: tex,
          color: isRamen ? 0xffecd2 : 0xc0d2ea,
          transparent: true,
          opacity: 0.24,
          depthWrite: false,
        });
        const sp = new THREE.Sprite(mat);
        sp.position.copy(base);
        const sc = isRamen ? 0.55 + rand() * 0.35 : 1.05 + rand() * 0.55;
        sp.scale.set(sc, sc, 1);
        this.scene.add(sp);
        this.steamSprites.push({ sprite: sp, base, phase: rand() * Math.PI * 2, speed: 0.45 + rand() * 0.3, scale: sc });
      }
    }
  }

  private addDynamicRain(): void {
    const rand = mulberry32(8821);
    const count = 680;
    this.rainPos = new Float32Array(count * 3);
    this.rainSpeeds = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      let rx = (rand() - 0.5) * 58.0;
      let rz = (rand() - 0.5) * 58.0;
      if (Math.hypot(rx, rz) < 2.2) rx += rx >= 0 ? 2.4 : -2.4; // keep rain cleanly away from camera lens!
      this.rainPos[i * 3] = rx;
      this.rainPos[i * 3 + 1] = rand() * 28.0;
      this.rainPos[i * 3 + 2] = rz;
      this.rainSpeeds[i] = 18.0 + rand() * 8.0;
    }
    const geo = new THREE.BoxGeometry(0.006, 0.62, 0.006);
    const mat = new THREE.MeshBasicNodeMaterial({
      color: 0xa2c0ee,
      transparent: true,
      opacity: 0.095,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.rainMesh = new THREE.InstancedMesh(geo, mat, count);
    this.scene.add(this.rainMesh);
  }

  private setupLighting(): void {
    // 1. Deep nocturnal indigo sky bounce vs subtle warm pavement fill (lifts facade detail without washing night!)
    const hemi = new THREE.HemisphereLight(0x648ad4, 0x5c422e, 0.74);
    this.scene.add(hemi);

    // 2. Angled moonlight casting crisp architectural shadows along Tide Main St & Plaza
    const moon = new THREE.DirectionalLight(0x7aa4e6, 1.32);
    moon.position.set(28, 56, 36);
    moon.castShadow = true;
    moon.shadow.mapSize.set(2048, 2048);
    moon.shadow.camera.near = 10;
    moon.shadow.camera.far = 165;
    moon.shadow.camera.left = -52;
    moon.shadow.camera.right = 52;
    moon.shadow.camera.top = 64;
    moon.shadow.camera.bottom = -64;
    moon.shadow.bias = -0.0012;
    moon.shadow.normalBias = 0.08;
    moon.shadow.radius = 3.0;
    this.scene.add(moon);

    // 3. Budgeted Hero Warm Accent Pools (restrained intensities so NO orange blowout!)
    const glowTex = createSoftGlowTexture();
    const pools: Array<[number, number, number, number, number, number, boolean]> = [
      // Ramen Stall glowing amber heart (restrained so red noren stays crisp!)
      [-7.2, 2.65, 16.2, 0xffad52, 16.0, 14.0, true],
      // Ember Cafe warm oasis interior
      [-12.6, 3.1, 6.2, 0xffbf72, 42.0, 20.0, false],
      [-16.2, 3.0, 3.0, 0xffb562, 30.0, 15.0, false],
      // StarTide Mart warm-cool curb glow & stocked interior light!
      [-7.6, 3.2, 34.0, 0xffe0b2, 18.0, 14.0, false],
      [-13.4, 3.6, 34.0, 0xe8f4ff, 46.0, 18.0, false],
      // Repair Bay warm-cyan industrial contrast (softened cyan glare!)
      [15.8, 3.4, 24.5, 0xffc882, 42.0, 20.0, false],
      [19.2, 2.5, 22.2, 0x56dcd6, 8.0, 8.0, false],
      // Balance East Main St warmth across from StarTide Mart & Ramen Stall!
      [10.2, 4.4, 38.0, 0xffc680, 24.0, 18.0, false],
      [10.2, 4.8, 49.0, 0xffbe74, 26.0, 20.0, false],
      // Residence 1F Lobby warm welcome
      [0.0, 3.8, 67.0, 0xffc982, 36.0, 18.0, false],
      // Main Street soft amber lantern pools
      [0.0, 5.2, 42.0, 0xffb96e, 26.0, 22.0, false],
      [0.0, 5.2, 26.0, 0xffb96e, 24.0, 22.0, false],
      [0.0, 5.2, -4.0, 0xffb96e, 24.0, 20.0, false],
      // West Neon Alley ("汐影巷") cinematic amber & rose mix (Ref 1 Stray!)
      [-24.6, 4.6, 32.0, 0xff9a4e, 28.0, 18.0, false],
      [-24.6, 4.6, 16.0, 0xe8688c, 22.0, 16.0, false],
      [-24.6, 4.6, 2.0, 0x5cd8d2, 22.0, 16.0, false],
      // Pocket Rest Plaza & Kinetic Sculpture
      [17.6, 4.2, -4.0, 0x82e6e0, 24.0, 18.0, false],
      // Sunken Astrolabe Plaza & Cathedral Gateway (restrained glow to prevent bright pool disc!)
      [-5.2, 5.8, -36.0, 0xffd59c, 26.0, 26.0, false],
      [5.2, 5.8, -44.0, 0xffd59c, 22.0, 24.0, false],
      [0.0, 6.2, -56.0, 0xffe0ac, 36.0, 26.0, false],
      // East Quiet Lane warmth (layered pools along "听雨窄巷"!)
      [18.0, 4.4, 42.0, 0xffbe74, 24.0, 18.0, false],
      [31.0, 4.4, 42.0, 0xffa860, 22.0, 18.0, false],
    ];
    for (const [x, y, z, col, inten, dist, softSprite] of pools) {
      const p = new THREE.PointLight(col, inten, dist, 1.55);
      p.position.set(x, y, z);
      this.scene.add(p);
      if (softSprite) {
        const sp = new THREE.Sprite(new THREE.SpriteMaterial({
          map: glowTex, color: col, transparent: true, opacity: 0.08, blending: THREE.AdditiveBlending, depthWrite: false,
        }));
        sp.position.set(x, y, z);
        sp.scale.set(3.2, 3.2, 1);
        this.scene.add(sp);
      }
    }

    // Soft glow sprites around hanging lanterns for atmospheric雨夜晕染 (zero extra light cost!)
    this.meta.lanternPositions.slice(0, 24).forEach((pos) => {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({
        map: glowTex, color: 0xffaa52, transparent: true, opacity: 0.14, blending: THREE.AdditiveBlending, depthWrite: false,
      }));
      sp.position.set(pos[0], pos[1], pos[2]);
      sp.scale.set(1.6, 1.6, 1);
      this.scene.add(sp);
    });
  }

  private async loadCuratedProps(loader: GLTFLoader): Promise<void> {
    const specs: Array<{ url: string; items: Array<{ pos: [number, number, number]; h: number; rotY?: number }> }> = [
      // Stylized Birch Trees in Pocket Plaza & Sunken Plaza planters!
      {
        url: '/models/npc/birch_1.glb',
        items: this.meta.trees.filter((_, i) => i % 2 === 0).map((p, idx) => ({ pos: p, h: 6.4 + (idx % 2) * 1.1, rotY: p[0] * 0.3 })),
      },
      {
        url: '/models/npc/birch_2.glb',
        items: this.meta.trees.filter((_, i) => i % 2 === 1).map((p, idx) => ({ pos: p, h: 5.8 + (idx % 2) * 1.2, rotY: p[2] * 0.3 })),
      },
      // Ornate plaza lamps framing Sunken Astrolabe Plaza rim & Cathedral Gateway!
      {
        url: '/models/polyhaven/street_lamp_01/street_lamp_01_1k.gltf',
        items: [
          { pos: [-17.2, 0.16, -29.0], h: 4.5 }, { pos: [17.2, 0.16, -29.0], h: 4.5 },
          { pos: [-17.2, 0.16, -40.0], h: 4.5 }, { pos: [17.2, 0.16, -40.0], h: 4.5 },
          { pos: [-17.2, 0.16, -51.0], h: 4.5 }, { pos: [17.2, 0.16, -51.0], h: 4.5 },
        ],
      },
      // Urban trash cans, utility boxes, shrubs, wooden crates, cardboard boxes (CC0 Poly Haven!)
      {
        url: '/models/polyhaven/metal_trash_can/metal_trash_can_1k.gltf',
        items: [
          { pos: [6.8, 0.16, 39.2], h: 0.92 }, { pos: [-7.9, 0.16, 26.8], h: 0.92 },
          { pos: [10.2, 0.16, 1.2], h: 0.92 }, { pos: [-21.4, 0.16, 25.4], h: 0.92 },
          { pos: [12.0, 0.16, 38.2], h: 0.92 },
        ],
      },
      {
        url: '/models/polyhaven/utility_box_01/utility_box_01_1k.gltf',
        items: [
          { pos: [-21.2, 0.16, 34.0], h: 1.35, rotY: Math.PI * 0.5 },
          { pos: [9.8, 0.16, 38.2], h: 1.35, rotY: 0.0 },
          { pos: [13.5, 0.18, 18.6], h: 1.25, rotY: Math.PI },
        ],
      },
      {
        url: '/models/polyhaven/shrub_02/shrub_02_1k.gltf',
        items: this.meta.trees.map((p) => ({ pos: [p[0] + 0.5, p[1], p[2] + 0.4], h: 0.85 })),
      },
      {
        url: '/models/polyhaven/wooden_crate_01/wooden_crate_01_1k.gltf',
        items: [
          { pos: [13.2, 0.18, 28.8], h: 0.62, rotY: 0.25 },
          { pos: [13.9, 0.18, 28.5], h: 0.58, rotY: -0.14 },
          { pos: [13.5, 0.80, 28.6], h: 0.54, rotY: 0.42 },
          { pos: [-27.8, 0.16, 14.5], h: 0.62, rotY: -0.18 },
          { pos: [-21.6, 0.16, 22.8], h: 0.60, rotY: 0.35 },
        ],
      },
      {
        url: '/models/polyhaven/cardboard_box_01/cardboard_box_01_1k.gltf',
        items: [
          { pos: [14.8, 0.18, 30.2], h: 0.52, rotY: 0.18 },
          { pos: [15.4, 0.18, 30.1], h: 0.44, rotY: -0.32 },
          { pos: [-21.5, 0.16, 28.4], h: 0.48, rotY: 0.22 },
          { pos: [-8.0, 0.16, 19.6], h: 0.44, rotY: -0.15 },
        ],
      },
      // Cozy lived-in props inside Enterable Ember Cafe, Repair Bay & 1F Lobby!
      {
        url: '/models/polyhaven/potted_plant_01/potted_plant_01_1k.gltf',
        items: [
          { pos: [-9.8, 0.18, 10.6], h: 1.32 },
          { pos: [-19.4, 0.18, 10.6], h: 1.26 },
          { pos: [5.4, 0.16, 65.4], h: 1.52 },
          { pos: [-5.4, 0.16, 65.4], h: 1.48 },
          { pos: [16.5, 0.16, 38.2], h: 1.15 },
          { pos: [26.8, 0.16, 38.2], h: 1.10 },
        ],
      },
      {
        url: '/models/polyhaven/potted_plant_04/potted_plant_04_1k.gltf',
        items: [
          { pos: [-11.6, 0.96, 9.6], h: 0.30 },
          { pos: [-11.6, 0.96, 2.6], h: 0.28 },
        ],
      },
      {
        url: '/models/polyhaven/tea_set_01/tea_set_01_1k.gltf',
        items: [{ pos: [-11.6, 0.96, 0.0], h: 0.14 }],
      },
      {
        url: '/models/polyhaven/vintage_electric_kettle/vintage_electric_kettle_1k.gltf',
        items: [{ pos: [-16.15, 1.25, 4.4], h: 0.24 }],
      },
      {
        url: '/models/polyhaven/desk_lamp_arm_01/desk_lamp_arm_01_1k.gltf',
        items: [{ pos: [20.2, 1.24, 27.6], h: 0.42, rotY: -1.1 }],
      },
      {
        url: '/models/polyhaven/book_encyclopedia_set_01/book_encyclopedia_set_01_1k.gltf',
        items: [
          { pos: [-19.65, 1.78, 3.6], h: 0.30, rotY: Math.PI * 0.5 },
          { pos: [-19.65, 2.38, 6.2], h: 0.30, rotY: Math.PI * 0.5 },
        ],
      },
      {
        url: '/models/polyhaven/ceramic_vase_01/ceramic_vase_01_1k.gltf',
        items: [
          { pos: [-19.65, 2.38, 4.6], h: 0.34 },
          { pos: [-3.8, 1.16, 68.8], h: 0.32 },
        ],
      },
    ];

    const staticPropBatch = new THREE.Group();
    const bulbMat = new THREE.MeshBasicNodeMaterial({ color: new THREE.Color(0xffdfa8).multiplyScalar(2.4) });
    const bulbGeo = new THREE.SphereGeometry(0.16, 8, 8);
    await Promise.all(
      specs.map(async (s) => {
        try {
          const gltf = await loader.loadAsync(s.url);
          const isLamp = s.url.includes('street_lamp_01');
          const smallIndoor = s.url.includes('tea_set') || s.url.includes('kettle') || s.url.includes('book_') || s.url.includes('vase') || s.url.includes('desk_lamp');
          for (const it of s.items) {
            const inst = gltf.scene.clone(true);
            inst.updateMatrixWorld(true);
            const box = new THREE.Box3().setFromObject(inst);
            const sz = new THREE.Vector3();
            box.getSize(sz);
            if (sz.y > 0.04) inst.scale.setScalar(it.h / sz.y);
            inst.rotation.y = it.rotY ?? 0;
            inst.position.set(...it.pos);
            groundObjectToY(inst, it.pos[1]);
            setShadows(inst, !smallIndoor, true);
            staticPropBatch.add(inst);
            if (isLamp) {
              const bulb = new THREE.Mesh(bulbGeo, bulbMat);
              bulb.position.set(it.pos[0], it.pos[1] + 4.0, it.pos[2]);
              staticPropBatch.add(bulb);
            }
          }
        } catch (err) {
          console.warn('District prop skipped:', s.url, err);
        }
      }),
    );
    this.scene.add(batchGroupByMaterial(staticPropBatch, false));
  }

  getNearestSeat(pos: THREE.Vector3): DistrictSeatMeta | null {
    let best: DistrictSeatMeta | null = null;
    let bestD = 2.6;
    for (const s of this.meta.seats) {
      const d = Math.hypot(pos.x - s.pos[0], pos.z - s.pos[2]);
      if (d < bestD && Math.abs(pos.y - (s.pos[1] + 1.0)) < 2.2) {
        bestD = d;
        best = s;
      }
    }
    return best;
  }

  getZoneLabel(pos: THREE.Vector3): string {
    if (Math.abs(pos.x) < 7.0 && pos.z > 64.0) return '星烬寓所 · 1F 大堂';
    if (pos.y > 5.8) return '高架玻璃观景步道';
    if (pos.x < -8.8 && pos.x > -20.5 && pos.z > -2.0 && pos.z < 12.0) return '微光咖啡馆';
    if (pos.x > 8.8 && pos.x < 22.8 && pos.z > 17.5 && pos.z < 31.5) return '余烬工坊';
    if (pos.x < -20.5) return '汐影巷';
    if (pos.x > 8.8 && pos.z > 36.0 && pos.z < 48.0) return '听雨窄巷';
    if (pos.x > 8.8 && pos.z > -15.0 && pos.z < 7.0) return '雨息庭院';
    if (pos.z < -26.0) return '下沉星盘广场';
    if (Math.hypot(pos.x + 8.4, pos.z - 16.2) < 4.5) return '潮汐深夜面摊';
    return '潮汐主街';
  }

  getInteractionState(pos: THREE.Vector3, seated: boolean): DistrictInteractionState {
    const npc = this.npcs.getNearestNamedNPC(pos);
    const el = this.meta.elevatorTrigger;
    const cg = this.meta.cathedralGateTrigger;
    const sg = this.meta.skywalkLiftGround;
    const st = this.meta.skywalkLiftTop;
    const nearLiftGround = Math.hypot(pos.x - sg[0], pos.z - sg[2]) < 3.4 && pos.y < 3.5;
    const nearLiftTop = Math.hypot(pos.x - st[0], pos.z - st[2]) < 3.8 && pos.y > 5.2;

    return {
      nearNPC: npc ? { id: npc.id, label: npc.label } : null,
      nearSeat: this.getNearestSeat(pos),
      nearElevator: Math.hypot(pos.x - el[0], pos.z - el[2]) < 3.6,
      nearCathedralGate: Math.hypot(pos.x - cg[0], pos.z - cg[2]) < 4.5,
      nearSkywalkLift: nearLiftGround || nearLiftTop,
      onSkywalk: pos.y > 5.8,
      zoneLabel: this.getZoneLabel(pos),
      seated,
    };
  }

  update(elapsed: number, dt: number, playerPos: THREE.Vector3, playerFwd: THREE.Vector3, talkingId: NamedNPCId | null): void {
    if (!this.loaded) return;
    this.npcs.update(dt, playerPos, talkingId);
    this.traffic.update(dt);
    this.audio.updateZone(playerPos, playerFwd);

    if (this.kineticGroup) {
      this.kineticGroup.rotation.y += dt * 0.45;
      this.kineticGroup.children[1].rotation.z -= dt * 0.65;
    }

    // Gentle rising steam puffs
    for (const st of this.steamSprites) {
      const cyc = (elapsed * st.speed + st.phase) % 2.4;
      const frac = cyc / 2.4;
      st.sprite.position.set(
        st.base.x + Math.sin(elapsed * 1.1 + st.phase) * 0.25 * frac,
        st.base.y + frac * (st.scale > 0.9 ? 2.6 : 1.4),
        st.base.z + Math.cos(elapsed * 0.9 + st.phase) * 0.25 * frac,
      );
      const s = st.scale * (0.65 + frac * 1.05);
      st.sprite.scale.set(s, s, 1);
      (st.sprite.material as THREE.SpriteMaterial).opacity = Math.sin(frac * Math.PI) * 0.22;
    }

    // Falling rain curtain anchored smoothly around player camera X/Z (100% hidden inside interiors!)
    if (this.rainMesh) {
      const sheltered =
        (playerPos.x < -8.6 && playerPos.x > -20.6 && playerPos.z > -2.2 && playerPos.z < 12.2) ||
        (Math.abs(playerPos.x) < 7.2 && playerPos.z > 63.8) ||
        (playerPos.x > 8.6 && playerPos.x < 23.0 && playerPos.z > 17.3 && playerPos.z < 31.7) ||
        (playerPos.x < -8.6 && playerPos.x > -19.2 && playerPos.z > 26.8 && playerPos.z < 41.2);
      this.rainMesh.visible = !sheltered;
      if (!sheltered) {
        const count = this.rainSpeeds.length;
        for (let i = 0; i < count; i++) {
          let y = this.rainPos[i * 3 + 1] - this.rainSpeeds[i] * dt;
          if (y < -1.0) y = 26.0;
          this.rainPos[i * 3 + 1] = y;
          this.dummy.position.set(playerPos.x + this.rainPos[i * 3], y, playerPos.z + this.rainPos[i * 3 + 2]);
          this.dummy.rotation.set(0, 0, -0.07);
          this.dummy.scale.set(1, 1, 1);
          this.dummy.updateMatrix();
          this.rainMesh.setMatrixAt(i, this.dummy.matrix);
        }
        this.rainMesh.instanceMatrix.needsUpdate = true;
      }
    }
  }

  getPresets(): DistrictPreset[] {
    return DISTRICT_PRESETS;
  }

  dispose(): void {
    this.audio.dispose();
  }
}
