import * as THREE from 'three/webgpu';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import {
  createDistrictSkyDomeMaterial,
  createWetAsphaltMaterial,
  createWetStoneMaterial,
  createBotanicalFoliageMaterial,
  createLightShaftMaterial,
  createDistrictSkylineMaterial,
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
import { groundObjectToY, setShadows } from '../scene/geometryUtils';
import { DistrictPhysics, type BuildingColliderMeta } from './DistrictPhysics';
import { DistrictNPCManager } from './DistrictNPCs';
import { DistrictTraffic } from './DistrictTraffic';
import { DistrictAudio } from './DistrictAudio';
import { DISTRICT_PRESETS, type DistrictPreset } from './districtConstants';
import { computeDistrictRoute } from '../data/mapData';
import type { CollectibleId, NPCId, WorldFlags } from '../game/types';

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
  palmTrees?: Array<[number, number, number]>;
  blossomTrees?: Array<[number, number, number]>;
  plazaSculpture: [number, number, number];
  colliders: BuildingColliderMeta[];
}

export interface DistrictInteractionState {
  nearNPC: { id: NPCId; label: string } | null;
  nearMinorNPC: { id: string; label: string } | null;
  nearSeat: DistrictSeatMeta | null;
  nearElevator: boolean;
  nearCathedralGate: boolean;
  nearSkywalkLift: boolean;
  onSkywalk: boolean;
  zoneLabel: string;
  seated: boolean;
  nearRamenBreaker: boolean;
  nearStreetBox: boolean;
  nearBookshopDrop: boolean;
  nearSkywalkCapsule: boolean;
  nearSubstationHatch: boolean;
  nearAstrolabeHub: boolean;
  nearCollectible: CollectibleId | null;
  nearSatchel: boolean;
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
  private lightBeams: THREE.Mesh[] = [];
  private dynamicStreetLights: THREE.PointLight[] = [];
  private alleyLights: THREE.PointLight[] = [];
  private ramenPoolLight: THREE.PointLight | null = null;
  private breakerIndicatorMat: THREE.MeshBasicNodeMaterial | null = null;
  private streetBoxMat: THREE.MeshBasicNodeMaterial | null = null;
  private hatchIndicatorMat: THREE.MeshBasicNodeMaterial | null = null;
  private hubRingMesh: THREE.Mesh | null = null;
  private hubMat: THREE.MeshBasicNodeMaterial | null = null;
  private capsuleGroup: THREE.Group | null = null;
  private vinylColGroup: THREE.Group | null = null;
  private bottleColGroup: THREE.Group | null = null;
  private bookshopDropGroup: THREE.Group | null = null;
  private restoredBeaconPillar: THREE.Mesh | null = null;
  private cathedralPulseTimer = -1;
  private cathedralGlowMats: THREE.MeshBasicNodeMaterial[] = [];
  private cathedralBaseColors: number[] = [];
  private moonLight: THREE.DirectionalLight | null = null;
  private streetLightsIntensity = 0.72;
  private relitWave = 0;
  private benchSatchelGroup: THREE.Group | null = null;
  private satchelGlowMat: THREE.MeshBasicNodeMaterial | null = null;
  private breakerSparkLight: THREE.PointLight | null = null;
  private workshopDoorMat: THREE.MeshBasicNodeMaterial | null = null;
  private cafeDoorMat: THREE.MeshBasicNodeMaterial | null = null;
  private guideChevrons: THREE.Mesh[] = [];
  private guideChevronMat: THREE.MeshBasicNodeMaterial | null = null;
  private guideRouteTarget: { x: number; z: number } | null = null;
  private guideUpdateTimer = 0;

  public async load(onProgress?: (label: string, pct: number) => void): Promise<void> {
    if (this.loaded) return;

    onProgress?.('正在读取潮汐街区规划数据…', 6);
    const metaRes = await fetch('/models/district_meta.json');
    this.meta = (await metaRes.json()) as DistrictMeta;

    // Dreamy twilight indigo-violet atmospheric perspective haze!
    this.scene.background = new THREE.Color(0x0b142a);
    this.scene.fog = new THREE.FogExp2(0x192242, 0.0056);

    this.scene.add(new THREE.Mesh(new THREE.SphereGeometry(420, 36, 24), createDistrictSkyDomeMaterial()));

    // Overlap ALL independent loading tasks in parallel with honest live progress tracking!
    const gltfLoader = new GLTFLoader();
    const texLoader = new THREE.TextureLoader();

    const stages = [
      { id: 'core', label: '街区建筑与商铺模型', done: false },
      { id: 'traffic', label: '概念车与交通系统', done: false },
      { id: 'trees', label: '街区树木与植被', done: false },
      { id: 'props', label: '商铺陈设与小巷道具', done: false },
      { id: 'npcs', label: '24 位市民骨骼与动画', done: false },
      { id: 'physics', label: 'Rapier 街区物理碰撞', done: false },
    ];
    let propDone = 0;
    let propTotal = 1;
    const report = (hint?: string) => {
      const finished = stages.filter((s) => s.done).length;
      const frac = (finished + (stages[3].done ? 0 : Math.min(0.95, propDone / Math.max(1, propTotal)))) / stages.length;
      const pct = Math.min(90, Math.round(10 + frac * 78));
      const pending = stages.filter((s) => !s.done).map((s) => s.label);
      const label = hint
        ? `${hint}（${finished}/${stages.length} 阶段）`
        : pending.length > 0
          ? `并行加载中：${pending[0]}（${finished}/${stages.length} 阶段）`
          : '正在装配街区场景…';
      onProgress?.(label, pct);
    };
    report('并行加载街区核心资产、交通、道具与市民');

    const corePromise = Promise.all([
      gltfLoader.loadAsync('/models/district_ground.glb'),
      gltfLoader.loadAsync('/models/district_buildings.glb'),
      gltfLoader.loadAsync('/models/district_interiors.glb'),
      gltfLoader.loadAsync('/models/district_props.glb'),
      gltfLoader.loadAsync('/models/district_skyline.glb'),
      gltfLoader.loadAsync('/models/gothic_cathedral.glb'),
    ]).then((res) => {
      stages[0].done = true;
      report();
      return res;
    });

    const trafficPromise = this.traffic.load(gltfLoader).then(() => {
      stages[1].done = true;
      report();
    });

    const treesPromise = this.loadHeroTrees(gltfLoader, texLoader).then(() => {
      stages[2].done = true;
      report();
    });

    const propsPromise = this.loadCuratedProps(gltfLoader, texLoader, (d, t) => {
      propDone = d;
      propTotal = t;
      report(`加载街区道具 ${d}/${t}`);
    }).then(() => {
      stages[3].done = true;
      report();
    });

    const npcsPromise = this.npcs.load(gltfLoader).then(() => {
      stages[4].done = true;
      report();
    });

    const physicsPromise = this.physics.init(this.meta.spawnFromApartment, this.meta.colliders).then(() => {
      stages[5].done = true;
      report();
    });

    const [[groundGltf, bldgGltf, intGltf, propGltf, skyGltf, cathGltf]] = await Promise.all([
      corePromise,
      trafficPromise,
      treesPromise,
      propsPromise,
      npcsPromise,
      physicsPromise,
    ]);

    onProgress?.('装配材质、招牌、光影与导航指示…', 91);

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

    // Distant Monumental Cathedral Silhouette rising solidly out of Cathedral Plaza (batched for 1440p spawn FPS!)
    this.upgradeCathedralVista(cathGltf.scene);
    const cathBatched = batchGroupByMaterial(cathGltf.scene, false);
    cathBatched.position.set(0.0, -0.45, -138.0);
    this.scene.add(cathBatched);
    this.addCathedralVolumetricVeil();

    this.scene.add(this.traffic.group);

    this.addSignsAndBillboards();
    this.addHeroStorytellingDetails();
    this.addChapter1WorldNodes();
    this.addEntranceGuidesAndChevrons();
    this.addParkedVehicles();
    this.addKineticSculpture();
    this.addSteamPlumes();
    this.addDynamicRain();
    this.setupLighting();

    this.scene.add(this.npcs.group);

    this.loaded = true;
    onProgress?.('街区装配完成，准备编译着色器…', 93);
  }

  private createMaterialLibrary(loader: THREE.TextureLoader): Record<string, THREE.Material> {
    const asphaltD = loadTex(loader, '/textures/district/asphalt_02/diffuse.jpg', 1.4, 1.4, true);
    const asphaltR = loadTex(loader, '/textures/district/asphalt_02/rough.jpg', 1.4, 1.4, false);
    const asphaltN = loadTex(loader, '/textures/district/asphalt_02/nor_gl.jpg', 1.4, 1.4, false);

    // Brand-new Poly Haven 1K CC0 PBR textures!
    const granD = loadTex(loader, '/textures/cathedral/granite_tile/diffuse.jpg', 1.4, 1.4, true);
    const granR = loadTex(loader, '/textures/cathedral/granite_tile/rough.jpg', 1.4, 1.4, false);
    const granN = loadTex(loader, '/textures/cathedral/granite_tile/nor_gl.jpg', 1.4, 1.4, false);

    const herringD = loadTex(loader, '/textures/district/herringbone_pavement_02/diffuse.jpg', 1.8, 1.8, true);
    const herringR = loadTex(loader, '/textures/district/herringbone_pavement_02/rough.jpg', 1.8, 1.8, false);
    const herringN = loadTex(loader, '/textures/district/herringbone_pavement_02/nor_gl.jpg', 1.8, 1.8, false);

    const paversD = loadTex(loader, '/textures/district/patterned_concrete_pavers_02/diffuse.jpg', 1.2, 1.2, true);
    const paversR = loadTex(loader, '/textures/district/patterned_concrete_pavers_02/rough.jpg', 1.2, 1.2, false);
    const paversN = loadTex(loader, '/textures/district/patterned_concrete_pavers_02/nor_gl.jpg', 1.2, 1.2, false);

    const brickD = loadTex(loader, '/textures/district/red_brick_03/diffuse.jpg', 1.2, 1.2, true);
    const brickR = loadTex(loader, '/textures/district/red_brick_03/rough.jpg', 1.2, 1.2, false);
    const brickN = loadTex(loader, '/textures/district/red_brick_03/nor_gl.jpg', 1.2, 1.2, false);

    const concD = loadTex(loader, '/textures/district/concrete_wall_004/diffuse.jpg', 1.0, 1.0, true);
    const concR = loadTex(loader, '/textures/district/concrete_wall_004/rough.jpg', 1.0, 1.0, false);
    const concN = loadTex(loader, '/textures/district/concrete_wall_004/nor_gl.jpg', 1.0, 1.0, false);

    const stoneD = loadTex(loader, '/textures/district/japanese_stone_wall/diffuse.jpg', 1.0, 1.0, true);
    const stoneR = loadTex(loader, '/textures/district/japanese_stone_wall/rough.jpg', 1.0, 1.0, false);
    const stoneN = loadTex(loader, '/textures/district/japanese_stone_wall/nor_gl.jpg', 1.0, 1.0, false);

    const tileD = loadTex(loader, '/textures/district/grey_roof_tiles_02/diffuse.jpg', 2.2, 2.2, true);
    const tileR = loadTex(loader, '/textures/district/grey_roof_tiles_02/rough.jpg', 2.2, 2.2, false);
    const tileN = loadTex(loader, '/textures/district/grey_roof_tiles_02/nor_gl.jpg', 2.2, 2.2, false);

    const corrD = loadTex(loader, '/textures/district/corrugated_iron_02/diffuse.jpg', 2.0, 2.0, true);
    const corrN = loadTex(loader, '/textures/district/corrugated_iron_02/nor_gl.jpg', 2.0, 2.0, false);

    const cedarD = loadTex(loader, '/textures/district/japanese_cedar_planks/diffuse.jpg', 1.5, 1.5, true);
    const cedarR = loadTex(loader, '/textures/district/japanese_cedar_planks/rough.jpg', 1.5, 1.5, false);
    const cedarN = loadTex(loader, '/textures/district/japanese_cedar_planks/nor_gl.jpg', 1.5, 1.5, false);

    const walD = loadTex(loader, '/textures/district/dark_wooden_planks/diffuse.jpg', 1.4, 1.4, true);
    const walR = loadTex(loader, '/textures/district/dark_wooden_planks/rough.jpg', 1.4, 1.4, false);
    const walN = loadTex(loader, '/textures/district/dark_wooden_planks/nor_gl.jpg', 1.4, 1.4, false);

    const plD = loadTex(loader, '/textures/district/painted_plaster_wall/diffuse.jpg', 1.0, 1.0, true);
    const plN = loadTex(loader, '/textures/district/painted_plaster_wall/nor_gl.jpg', 1.0, 1.0, false);

    return {
      TD_Asphalt: createWetAsphaltMaterial(asphaltD, asphaltR, asphaltN),
      TD_Sidewalk: createWetStoneMaterial(granD, granR, granN, 0x5c6475, 0.40),
      TD_Cobble: createWetStoneMaterial(herringD, herringR, herringN, 0x706c76, 0.34),
      TD_PlazaStone: createWetStoneMaterial(paversD, paversR, paversN, 0x828ba0, 0.46),
      TD_Water: new THREE.MeshPhysicalNodeMaterial({ color: 0x0a1c30, roughness: 0.08, metalness: 0.22, clearcoat: 0.90, clearcoatRoughness: 0.08 }),
      TD_Wall_Brick: new THREE.MeshStandardNodeMaterial({ map: brickD, color: 0xc89a8a, roughnessMap: brickR, roughness: 0.86, normalMap: brickN, normalScale: new THREE.Vector2(0.62, 0.62) }),
      TD_Wall_Terracotta: new THREE.MeshStandardNodeMaterial({ map: plD, color: 0xd08870, roughness: 0.84, normalMap: plN, normalScale: new THREE.Vector2(0.42, 0.42) }),
      TD_Wall_Concrete: new THREE.MeshStandardNodeMaterial({ map: concD, color: 0x8a95a8, roughnessMap: concR, roughness: 0.80, normalMap: concN, normalScale: new THREE.Vector2(0.50, 0.50) }),
      TD_Wall_Tenement: new THREE.MeshStandardNodeMaterial({ map: concD, color: 0x788196, roughnessMap: concR, roughness: 0.86, normalMap: concN, normalScale: new THREE.Vector2(0.54, 0.54) }),
      TD_Wall_Deco: new THREE.MeshStandardNodeMaterial({ map: stoneD, color: 0xacaab8, roughnessMap: stoneR, roughness: 0.78, normalMap: stoneN, normalScale: new THREE.Vector2(0.46, 0.46) }),
      TD_Wall_Civic: new THREE.MeshStandardNodeMaterial({ map: stoneD, color: 0xc6bcb0, roughnessMap: stoneR, roughness: 0.76, normalMap: stoneN, normalScale: new THREE.Vector2(0.44, 0.44) }),
      TD_Wall_Modern: new THREE.MeshPhysicalNodeMaterial({ color: 0x1c2b44, roughness: 0.20, metalness: 0.58, clearcoat: 0.45 }),
      TD_ConcreteBase: new THREE.MeshStandardNodeMaterial({ map: concD, color: 0x3b4252, roughness: 0.86 }),
      TD_Trim_Stone: new THREE.MeshStandardNodeMaterial({ color: 0x8a8b94, roughness: 0.76 }),
      TD_Trim_Dark: new THREE.MeshStandardNodeMaterial({ color: 0x242b3c, roughness: 0.56, metalness: 0.34 }),
      TD_Metal_Dark: new THREE.MeshStandardNodeMaterial({ color: 0x1d2330, roughness: 0.44, metalness: 0.74 }),
      TD_Pipe: new THREE.MeshStandardNodeMaterial({ color: 0x485264, roughness: 0.50, metalness: 0.62 }),
      TD_AC_Grey: new THREE.MeshStandardNodeMaterial({ color: 0x8a92a0, roughness: 0.54, metalness: 0.38 }),
      TD_Brass: new THREE.MeshStandardNodeMaterial({ color: 0xd4a660, roughness: 0.28, metalness: 0.90 }),
      TD_Roof_Tile: new THREE.MeshStandardNodeMaterial({ map: tileD, color: 0x3e485a, roughnessMap: tileR, roughness: 0.72, normalMap: tileN, normalScale: new THREE.Vector2(0.68, 0.68) }),
      TD_Wood_Oak: new THREE.MeshStandardNodeMaterial({ map: cedarD, color: 0xc29268, roughnessMap: cedarR, roughness: 0.56, normalMap: cedarN, normalScale: new THREE.Vector2(0.48, 0.48) }),
      TD_Wood_Walnut: new THREE.MeshStandardNodeMaterial({ map: walD, color: 0x724b32, roughnessMap: walR, roughness: 0.52, normalMap: walN, normalScale: new THREE.Vector2(0.44, 0.44) }),
      TD_Plaster_Warm: new THREE.MeshStandardNodeMaterial({ color: 0xd8cbb8, roughness: 0.90 }),
      TD_Tile_Garage: new THREE.MeshStandardNodeMaterial({ map: granD, color: 0x525a68, roughness: 0.64 }),
      TD_Awning_Terra: new THREE.MeshStandardNodeMaterial({ map: corrD, color: 0xba5442, roughness: 0.78, normalMap: corrN, normalScale: new THREE.Vector2(0.48, 0.48) }),
      TD_Awning_Teal: new THREE.MeshStandardNodeMaterial({ map: corrD, color: 0x3a7a7c, roughness: 0.76, normalMap: corrN, normalScale: new THREE.Vector2(0.48, 0.48) }),
      TD_Awning_Amber: new THREE.MeshStandardNodeMaterial({ map: corrD, color: 0xca863c, roughness: 0.78, normalMap: corrN, normalScale: new THREE.Vector2(0.48, 0.48) }),
      TD_Noren_Red: new THREE.MeshPhysicalNodeMaterial({ color: 0x26324c, roughness: 0.92, sheen: 0.45, side: THREE.DoubleSide }),
      TD_Glass_Clear: new THREE.MeshPhysicalNodeMaterial({ color: 0x2a4060, roughness: 0.06, metalness: 0.14, transparent: true, opacity: 0.07, depthWrite: false, side: THREE.DoubleSide }),
      TD_Win_Dark: createResidentialWindowMaterial(),
      TD_Win_Warm: createShopfrontMaterial(0.0, 0.72),
      TD_Win_Soft: createShopfrontMaterial(3.7, 0.58),
      TD_Win_Cool: createShopfrontMaterial(7.1, 0.62),
      TD_Lantern_Amber: new THREE.MeshBasicNodeMaterial({ color: new THREE.Color(0xffb24e).multiplyScalar(1.85) }),
      TD_Lantern_Red: new THREE.MeshBasicNodeMaterial({ color: new THREE.Color(0xf05c46).multiplyScalar(1.72) }),
      TD_Neon_Cyan: new THREE.MeshBasicNodeMaterial({ color: new THREE.Color(0x4ce2dc).multiplyScalar(1.60) }),
      TD_Neon_Rose: new THREE.MeshBasicNodeMaterial({ color: new THREE.Color(0xf06a8a).multiplyScalar(1.58) }),
      TD_Lamp_Glow: new THREE.MeshBasicNodeMaterial({ color: new THREE.Color(0xffe0a6).multiplyScalar(2.25) }),
      TD_Sky_Facade: createDistrictSkylineMaterial(0x1a2542, 0.22),
    };
  }

  private upgradeMaterials(root: THREE.Object3D, matLib: Record<string, THREE.Material>): void {
    root.traverse((obj) => {
      const m = obj as THREE.Mesh;
      if (!m.isMesh) return;
      const origName = ((m.material as THREE.MeshStandardMaterial)?.name || '').split('.')[0];
      if (matLib[origName]) m.material = matLib[origName];
    });
  }

  private upgradeCathedralVista(root: THREE.Object3D): void {
    const roseMat = new THREE.MeshBasicNodeMaterial({ color: new THREE.Color(0xfad08c).multiplyScalar(2.3), fog: false });
    const glowMat = new THREE.MeshBasicNodeMaterial({ color: new THREE.Color(0xffdfa6).multiplyScalar(1.6), fog: false });
    const roofMat = new THREE.MeshStandardNodeMaterial({ color: 0x243452, emissive: 0x0b1224, emissiveIntensity: 0.16, roughness: 0.78 });
    const stoneMat = new THREE.MeshStandardNodeMaterial({ color: 0xc6b69e, emissive: 0x3b3024, emissiveIntensity: 0.26, roughness: 0.78 });
    this.cathedralGlowMats = [roseMat, glowMat];
    this.cathedralBaseColors = [0xfad08c, 0xffdfa6];
    root.traverse((obj) => {
      const m = obj as THREE.Mesh;
      if (!m.isMesh) return;
      m.castShadow = false;
      m.receiveShadow = false;
      const mn = (m.material as THREE.MeshStandardMaterial)?.name || '';
      if (mn.includes('GlassRose') || mn.includes('RoseGlow')) {
        m.material = roseMat;
      } else if (mn.includes('Glow') || mn.includes('GlassWarm') || mn.includes('GlassApse')) {
        m.material = glowMat;
      } else if (mn.includes('RoofSlate')) {
        m.material = roofMat;
      } else {
        m.material = stoneMat;
      }
    });
  }

  private addCathedralVolumetricVeil(): void {
    // Soft poetic aura framing twin spires + dramatic diagonal searchlight beams (Ref 6!!)
    const p1 = new THREE.Mesh(new THREE.PlaneGeometry(110, 230), createCathedralHaloMaterial(0x7aa6e0, 0.22));
    p1.position.set(0.0, 58.0, -162.0);
    const p2 = new THREE.Mesh(new THREE.PlaneGeometry(52, 185), createCathedralHaloMaterial(0xf4c47e, 0.14));
    p2.position.set(0.0, 44.0, -158.0);
    this.scene.add(p1, p2);

    // Sweeping vertical/angled cobalt & pale-gold volumetric shafts rising from Cathedral plaza flanks (Ref 6!)
    for (const [x, rz, col, op] of [
      [-18.0, -0.22, 0x86c0ff, 0.16],
      [18.0, 0.22, 0x86c0ff, 0.16],
      [-28.0, -0.14, 0xffd28e, 0.10],
      [28.0, 0.14, 0xffd28e, 0.10],
    ] as Array<[number, number, number, number]>) {
      const beam = new THREE.Mesh(new THREE.PlaneGeometry(14, 130), createLightShaftMaterial(col, op));
      beam.position.set(x, 54.0, -124.0);
      beam.rotation.z = rz;
      this.scene.add(beam);
      this.lightBeams.push(beam);
    }

    // Continuous civic courtyard wings, stepped background towers & full ground apron (ZERO floating cathedral!)
    const wallMat = new THREE.MeshStandardNodeMaterial({ color: 0x1e2840, roughness: 0.80 });
    const facadeFar = createDistrictSkylineMaterial(0x18233e, 0.20);
    const facadeMid = createDistrictSkylineMaterial(0x1e2a48, 0.24);
    const forecourtBag = new THREE.Group();
    for (const sx of [-1, 1]) {
      const flank = new THREE.Mesh(new THREE.BoxGeometry(42, 18, 22), wallMat);
      flank.position.set(sx * 44, 8.5, -124);
      const t1 = new THREE.Mesh(new THREE.BoxGeometry(24, 52, 24), facadeMid);
      t1.position.set(sx * 48, 25, -142);
      const t2 = new THREE.Mesh(new THREE.BoxGeometry(28, 66, 26), facadeFar);
      t2.position.set(sx * 70, 32, -162);
      const t3 = new THREE.Mesh(new THREE.BoxGeometry(22, 34, 22), facadeMid);
      t3.position.set(sx * 46, 16, -96);
      const parapet = new THREE.Mesh(new THREE.BoxGeometry(2.0, 1.4, 76), wallMat);
      parapet.position.set(sx * 22.0, 0.7, -92);
      forecourtBag.add(flank, t1, t2, t3, parapet);
    }
    this.scene.add(batchGroupByMaterial(forecourtBag, false));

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

    const groundApron = new THREE.Mesh(
      new THREE.PlaneGeometry(380, 210),
      new THREE.MeshStandardNodeMaterial({ color: 0x161f32, roughness: 0.84 }),
    );
    groundApron.rotation.x = -Math.PI * 0.5;
    groundApron.position.set(0, -0.20, -160);
    this.scene.add(groundApron);
  }

  private addSignsAndBillboards(): void {
    const frameMat = new THREE.MeshStandardNodeMaterial({ color: 0x1c2230, roughness: 0.5, metalness: 0.55 });
    const housingBag = new THREE.Group();
    for (const s of this.meta.signs) {
      const tex = createDistrictSignTexture(s.label, s.sub, s.color, s.bg, Boolean(s.vertical));
      const faceMat = createSignMaterial(tex, 1.30);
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

    // Elevated Digital Billboards framing Main St & Sunken Cathedral Plaza colonnades (Ref 2 & 6!!)
    const billboards: Array<['tide' | 'resort', number, number, [number, number, number], number]> = [
      ['tide', 8.8, 11.0, [-20.4, 15.5, -18.5], Math.PI * 0.28],
      ['resort', 8.2, 10.2, [22.0, 14.8, 16.0], -Math.PI * 0.34],
      ['tide', 9.2, 6.2, [-21.3, 12.2, -39.5], Math.PI * 0.5],
      ['resort', 9.2, 6.2, [21.3, 12.2, -39.5], -Math.PI * 0.5],
    ];
    for (const [kind, bw, bh, pos, ry] of billboards) {
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(bw, bh),
        createAnimatedBillboardMaterial(createBillboardTexture(kind)),
      );
      m.position.set(...pos);
      m.rotation.y = ry;
      this.scene.add(m);
    }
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

    // 1. Sunken Plaza Astronomical Clock Dial (both sides!)
    const clockTex = createAstrolabeClockTexture();
    const clockMat = new THREE.MeshBasicNodeMaterial({ map: clockTex });
    for (const [zOff, ry] of [[0.20, 0], [-0.20, Math.PI]] as Array<[number, number]>) {
      const dial = new THREE.Mesh(new THREE.CircleGeometry(1.42, 32), clockMat);
      dial.position.set(0.0, 3.95, -40.0 + zOff);
      dial.rotation.y = ry;
      detailBag.add(dial);
    }

    // 2. Hero Ramen Pavilion Crisp Fabric Noren Banners + Cauldrons & Filled Bowls + Stone Base Curb!
    ['潮', '汐', '深', '夜', '麺'].forEach((ch, idx) => {
      const tex = createRamenNorenTexture(ch);
      const panel = new THREE.Mesh(
        new THREE.PlaneGeometry(0.84, 0.70),
        new THREE.MeshStandardNodeMaterial({ map: tex, roughness: 0.94, side: THREE.DoubleSide }),
      );
      panel.position.set(-7.52, 2.54, 18.2 - idx * 1.0);
      panel.rotation.y = Math.PI * 0.5;
      this.scene.add(panel);
    });
    // Dark damp stone trim curb grounding the ramen stools (eliminates bright bare grey slab!)
    const ramenCurb = new THREE.Mesh(
      new THREE.BoxGeometry(2.15, 0.14, 5.95),
      new THREE.MeshStandardNodeMaterial({ color: 0x282e3a, roughness: 0.74 }),
    );
    ramenCurb.position.set(-7.62, 0.10, 16.2);
    detailBag.add(ramenCurb);
    const ramenProps = buildRamenCounterProps();
    ramenProps.position.set(-8.25, 1.315, 16.2);
    detailBag.add(ramenProps);
    addArt(createAlleyPosterTexture('浓汤拉面', '#ffd088', '#2a1816'), 0.88, 1.24, [-7.95, 1.65, 18.96], Math.PI);
    addArt(createAlleyPosterTexture('深夜食堂', '#f4a288', '#1e1620'), 0.88, 1.24, [-7.95, 1.65, 13.44], 0.0);

    // 3. Repair Station ("余烬工坊") — Grounded lived-in workshop clutter + Sister's satchel on counter!
    const diagPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(0.84, 0.58),
      new THREE.MeshBasicNodeMaterial({ map: createRepairDiagnosticTexture(), toneMapped: false }),
    );
    diagPlane.position.set(20.04, 1.56, 22.2);
    diagPlane.rotation.y = -Math.PI * 0.5;
    const diagBacking = new THREE.Mesh(
      new THREE.BoxGeometry(0.62, 0.60, 0.86),
      new THREE.MeshStandardNodeMaterial({ color: 0x1b2230, roughness: 0.6, metalness: 0.4 }),
    );
    diagBacking.position.set(20.38, 1.56, 22.2);
    this.scene.add(diagBacking, diagPlane);
    // Warm oak fascia slats across front of workshop bench (breaks up blank black slab!)
    const benchWoodMat = new THREE.MeshStandardNodeMaterial({ color: 0x4b3324, roughness: 0.72 });
    const benchTrimMat = new THREE.MeshStandardNodeMaterial({ color: 0x2a313e, roughness: 0.55, metalness: 0.5 });
    for (let bz = 20.8; bz <= 28.2; bz += 0.92) {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.04, 0.82), benchWoodMat);
      slat.position.set(19.59, 0.66, bz);
      detailBag.add(slat);
    }
    const benchLip = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.08, 7.9), benchTrimMat);
    benchLip.position.set(19.58, 1.18, 24.5);
    detailBag.add(benchLip);
    // Sister's weathered waterproof satchel + cracked brass parcel resting on Kai's bench before pickup!
    const satchelGrp = new THREE.Group();
    satchelGrp.position.set(19.9, 1.24, 24.85);
    const bagBody = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.22, 0.42), new THREE.MeshStandardNodeMaterial({ color: 0x6c4c34, roughness: 0.86 }));
    bagBody.position.y = 0.11;
    const bagStrap = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.04, 0.09), new THREE.MeshStandardNodeMaterial({ color: 0xc89a56, roughness: 0.35, metalness: 0.72 }));
    bagStrap.position.y = 0.21;
    this.satchelGlowMat = new THREE.MeshBasicNodeMaterial({ color: new THREE.Color(0xffbe66).multiplyScalar(1.8), transparent: true, opacity: 0.72 });
    const sealRing = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.016, 8, 24), this.satchelGlowMat);
    sealRing.rotation.x = Math.PI * 0.5;
    sealRing.position.y = 0.03;
    satchelGrp.add(bagBody, bagStrap, sealRing);
    this.benchSatchelGroup = satchelGrp;
    this.scene.add(satchelGrp);
    const bike = buildDeliveryScooter();
    bike.position.set(14.0, 0.19, 24.4);
    bike.rotation.y = 0.36;
    detailBag.add(bike);
    const pegPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(6.6, 1.76),
      new THREE.MeshStandardNodeMaterial({ map: createToolPegboardTexture(), roughness: 0.82 }),
    );
    pegPlane.position.set(22.34, 2.35, 24.5);
    pegPlane.rotation.y = -Math.PI * 0.5;
    this.scene.add(pegPlane);

    // 4. Ember Residence 1F Lobby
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

    // 5. Old Book & Vinyl Store ("静雨书店·唱片") Wall Art, Vinyl Cover Grid & Dense 3D Books Filling Shelves!
    addArt(createAlleyPosterTexture('潮汐爵士', '#67dfd8', '#15222e'), 1.1, 1.1, [-16.0, 2.3, -10.5], Math.PI * 0.5);
    addArt(createAlleyPosterTexture('静雨黑胶', '#f4a2b4', '#221524'), 1.1, 1.1, [-16.0, 2.3, -13.0], Math.PI * 0.5);
    addArt(createArtworkMoonrise(), 1.6, 1.1, [-16.0, 2.3, -16.2], Math.PI * 0.5);
    addArt(createArtworkDesertBeacon(), 1.1, 1.35, [-16.0, 2.3, -19.2], Math.PI * 0.5);
    // Pack ALL 4 bookshelves densely with shared material palette (7 draw calls instead of 128!)
    const bkMats = [0x8c3a32, 0x3b6276, 0xc89852, 0x466b4e, 0x705478, 0xd4cbb8, 0xa8603c].map(
      (col) => new THREE.MeshStandardNodeMaterial({ color: col, roughness: 0.78 }),
    );
    for (const sz_shelf of [-9.2, -11.4, -17.6, -19.8]) {
      for (const sy_row of [0.58, 0.98, 1.38, 1.78]) {
        for (let bi = 0; bi < 8; bi++) {
          const bw = 0.09 + ((bi * 7 + Math.abs(Math.round(sz_shelf))) % 3) * 0.025;
          const bh = 0.24 + ((bi * 5) % 4) * 0.024;
          const matB = bkMats[(bi + Math.abs(Math.round(sz_shelf * 2)) + Math.round(sy_row * 5)) % bkMats.length];
          const bMesh = new THREE.Mesh(new THREE.BoxGeometry(0.24, bh, bw), matB);
          bMesh.position.set(-16.12, sy_row + bh * 0.5, sz_shelf - 0.52 + bi * 0.145);
          detailBag.add(bMesh);
        }
      }
    }
    const bookMenu = buildChalkboardSign('静雨书店', ['黑胶试听 ¥0', '二手画册 6折', '雨夜诗歌集', '欢迎翻阅'], '#f4a2b4');
    bookMenu.position.set(-7.9, 0.16, -12.6);
    bookMenu.rotation.y = Math.PI * 0.44;
    this.scene.add(bookMenu);

    // 6. StarTide Mart Stocked Chillers & Aisle Banners
    const chillerMat = new THREE.MeshBasicNodeMaterial({ map: createMartChillerTexture(), toneMapped: true });
    for (const cz of [38.0, 35.4, 32.6, 30.0]) {
      const ch = new THREE.Mesh(new THREE.PlaneGeometry(2.26, 2.10), chillerMat);
      ch.position.set(-17.41, 1.52, cz);
      ch.rotation.y = Math.PI * 0.5;
      detailBag.add(ch);
    }
    for (const [bTxt, bCol, bz] of [['冷饮 · 乳品', '#6ee2da', 30.4], ['零食 · 泡面', '#ffd08e', 34.0], ['便当 · 饭团', '#ff9e78', 37.6]] as Array<[string, string, number]>) {
      const bn = buildMartHangingBanner(bTxt, bCol);
      bn.position.set(-13.4, 3.65, bz);
      bn.rotation.y = Math.PI * 0.5;
      this.scene.add(bn);
    }

    // 7. Ember Cafe Interior Enrichment (rich indigo-terracotta rug, filled shelves, framed brick-wall art & cassette deck!)
    addArt(createArtworkMoonrise(), 1.9, 1.25, [-19.98, 2.38, 6.2], Math.PI * 0.5);
    addArt(createArtworkDesertBeacon(), 1.15, 1.45, [-15.8, 2.38, 11.42], Math.PI);
    addArt(createArtworkIndigoTemple(), 1.55, 1.05, [-12.2, 2.38, 11.42], Math.PI);
    // Break up the bare north brick wall inside Ember Cafe (`ch1_05_npc_cafe.png`!)
    addArt(createArtworkDesertBeacon(), 1.05, 1.32, [-14.2, 2.32, -1.62], 0.0);
    addArt(createArtworkMoonrise(), 1.52, 1.02, [-11.8, 2.32, -1.62], 0.0);
    // Populate Ember Cafe back shelves with books, ceramics & coffee jars using shared palette!
    for (const cy of [1.80, 2.40]) {
      for (let ci = 0; ci < 9; ci++) {
        const bw = 0.08 + (ci % 3) * 0.024;
        const bh = 0.24 + (ci % 4) * 0.025;
        const bm = new THREE.Mesh(new THREE.BoxGeometry(0.22, bh, bw), bkMats[(ci + Math.round(cy * 3)) % bkMats.length]);
        bm.position.set(-19.65, cy + bh * 0.5, 5.2 + ci * 0.16);
        detailBag.add(bm);
      }
    }
    // Nora's analog cassette / acetate deck right beside her on the cafe bar!
    const deckBase = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.09, 0.48), new THREE.MeshStandardNodeMaterial({ color: 0x1c202a, roughness: 0.42, metalness: 0.55 }));
    deckBase.position.set(-16.15, 1.295, 6.2);
    const reelMat = new THREE.MeshStandardNodeMaterial({ color: 0xc99c58, roughness: 0.30, metalness: 0.85 });
    for (const rz of [6.08, 6.32]) {
      const reel = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.068, 0.022, 16), reelMat);
      reel.position.set(-16.15, 1.352, rz);
      detailBag.add(reel);
    }
    detailBag.add(deckBase);
    const cafeRug = new THREE.Mesh(
      new THREE.BoxGeometry(3.8, 0.02, 8.6),
      new THREE.MeshStandardNodeMaterial({ map: createRugTexture('cafe'), roughness: 0.96 }),
    );
    cafeRug.position.set(-11.6, 0.20, 5.2);
    this.scene.add(cafeRug);
    const espresso = buildEspressoBar();
    espresso.position.set(-16.15, 1.25, 7.6);
    detailBag.add(espresso);
    const wallMenu = buildChalkboardSign('微光菜单', ['手冲咖啡 ¥18', '燕麦拿铁 ¥15', '桂花冷萃 ¥20', '肉桂可颂 ¥10'], '#f4c878');
    wallMenu.scale.set(1.35, 1.35, 0.22);
    wallMenu.position.set(-19.92, 2.75, 2.6);
    wallMenu.rotation.y = Math.PI * 0.5;
    detailBag.add(wallMenu);
    const cupMat = new THREE.MeshStandardNodeMaterial({ color: 0xf2eadd, roughness: 0.34 });
    for (const tz of [9.6, 2.6, 0.0]) {
      const lamp = buildMiniTableLamp();
      lamp.position.set(-11.78, 0.96, tz - 0.14);
      detailBag.add(lamp);
      for (const [cxOff, czOff] of [[0.18, 0.22], [-0.14, 0.28]]) {
        const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.036, 0.08, 10), cupMat);
        cup.position.set(-11.6 + cxOff, 1.00, tz + czOff);
        detailBag.add(cup);
      }
    }
    this.scene.add(batchGroupByMaterial(detailBag, false));

    const cafeMenu = buildChalkboardSign('微光咖啡', ['手冲咖啡 ¥18', '燕麦拿铁 ¥15', '肉桂可颂 ¥10', 'OPEN 24H'], '#f4c878');
    cafeMenu.position.set(-8.1, 0.16, 8.9);
    cafeMenu.rotation.y = Math.PI * 0.42;
    this.scene.add(cafeMenu);

    // 8. Static Street Props Batch (Vending Machines, Slatted Crates, Conduits, Wall Posters)
    const staticPropBag = new THREE.Group();
    for (const v of [
      { pos: [-8.42, 0.16, 30.5] as [number, number, number], rotY: Math.PI * 0.5, body: 0xd4cdc0, warm: false },
      { pos: [-8.42, 0.16, 28.9] as [number, number, number], rotY: Math.PI * 0.5, body: 0x3b6e72, warm: true },
      { pos: [10.8, 0.16, 17.0] as [number, number, number], rotY: Math.PI, body: 0x2a3b56, warm: false },
      { pos: [-20.92, 0.16, 10.2] as [number, number, number], rotY: -Math.PI * 0.5, body: 0xb86452, warm: true },
    ]) {
      const vm = buildVendingMachine(v.body, v.warm);
      vm.position.set(...v.pos);
      vm.rotation.y = v.rotY;
      staticPropBag.add(vm);
    }

    for (const cs of [
      { pos: [-8.1, 0.16, 39.2] as [number, number, number], col: 0x2c6e46, bottles: true, rotY: 0.12 },
      { pos: [-8.1, 0.46, 39.2] as [number, number, number], col: 0xb8762c, bottles: false, rotY: -0.08 },
      { pos: [-8.0, 0.16, 20.3] as [number, number, number], col: 0x2c6e46, bottles: true, rotY: 0.25 },
      { pos: [-21.2, 0.16, 30.8] as [number, number, number], col: 0x2c6e46, bottles: true, rotY: 0.08 },
      { pos: [-21.2, 0.46, 30.8] as [number, number, number], col: 0x2c6e46, bottles: false, rotY: -0.14 },
      { pos: [-21.2, 0.16, 29.8] as [number, number, number], col: 0xb8762c, bottles: true, rotY: 0.22 },
      { pos: [9.6, 0.16, 28.8] as [number, number, number], col: 0xb8762c, bottles: false, rotY: 0.15 },
    ]) {
      const cr = buildSlattedCrate(cs.col, cs.bottles);
      cr.position.set(...cs.pos);
      cr.rotation.y = cs.rotY;
      staticPropBag.add(cr);
    }

    const p1 = createAlleyPosterTexture('夜行电台', '#f4be74', '#1d1c2e');
    const p2 = createAlleyPosterTexture('潮汐爵士', '#67dfd8', '#15222e');
    const p3 = createAlleyPosterTexture('静雨唱片', '#f0869e', '#241828');
    addArt(p1, 1.10, 1.58, [-18.90, 2.25, 31.6], -Math.PI * 0.5);
    addArt(p2, 1.10, 1.58, [-18.90, 2.25, 34.2], -Math.PI * 0.5);
    addArt(p3, 1.10, 1.58, [-13.6, 2.25, 41.08], 0.0);
    addArt(p2, 1.10, 1.58, [-20.52, 2.25, 6.2], -Math.PI * 0.5);
    addArt(p3, 1.05, 1.52, [14.6, 2.25, 31.60], 0.0);

    for (const ps of [
      { pos: [-11.2, 0.16, 41.08] as [number, number, number], rotY: 0.0 },
      { pos: [-18.90, 0.16, 37.8] as [number, number, number], rotY: -Math.PI * 0.5 },
      { pos: [-20.52, 0.16, 2.8] as [number, number, number], rotY: -Math.PI * 0.5 },
      { pos: [12.0, 0.16, 31.60] as [number, number, number], rotY: 0.0 },
    ]) {
      const pc = buildPipeCluster(4.3);
      pc.position.set(...ps.pos);
      pc.rotation.y = ps.rotY;
      staticPropBag.add(pc);
    }
    this.scene.add(batchGroupByMaterial(staticPropBag, false));

    // Subtle elongated wet-road reflection bounce streaks echoing warm amber/coral/teal shop signs (Stray/Nivalis!)
    const glowTex = createSoftGlowTexture();
    for (const [rx, rz, rw, rl, col, op] of [
      [-1.4, 34.0, 2.0, 9.5, 0xffc672, 0.10],
      [-2.1, 16.2, 2.2, 9.5, 0xff9254, 0.14],
      [-1.6, 4.0, 2.0, 8.0, 0x62dfd8, 0.09],
      [1.8, 24.0, 2.0, 8.5, 0x68e2da, 0.08],
      [-24.6, 26.0, 2.6, 10.5, 0xf2829c, 0.12],
      [-24.8, 14.5, 2.6, 10.5, 0xffa652, 0.14],
      [-24.6, -2.0, 2.2, 8.5, 0x5cd8d2, 0.10],
      [22.0, 42.0, 8.0, 2.6, 0xffbe6c, 0.09],
    ] as Array<[number, number, number, number, number, number]>) {
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(rw, rl),
        new THREE.MeshBasicNodeMaterial({
          map: glowTex, color: col, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false,
        }),
      );
      m.rotation.x = -Math.PI * 0.5;
      m.position.set(rx, 0.028 + (Math.abs(rx) > 8.0 ? 0.16 : 0.0), rz);
      this.scene.add(m);
    }
  }

  private addParkedVehicles(): void {
    const placements: Array<{ kind: 'wedge_silver' | 'wedge_copper' | 'aero_indigo' | 'shuttle_ivory'; pos: [number, number, number]; rotY: number }> = [
      { kind: 'wedge_silver', pos: [19.8, 0.16, 43.8], rotY: Math.PI * 0.5 },
      { kind: 'aero_indigo', pos: [31.5, 0.16, 40.2], rotY: -Math.PI * 0.5 },
      { kind: 'wedge_copper', pos: [-24.8, 0.16, 48.5], rotY: 0.05 },
    ];
    for (const p of placements) {
      const built = this.traffic.instantiate(p.kind, false);
      if (!built) continue;
      built.group.position.set(...p.pos);
      built.group.rotation.y = p.rotY;
      this.scene.add(built.group);
    }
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
        const sp = new THREE.Sprite(new THREE.SpriteMaterial({
          map: tex, color: isRamen ? 0xffecd2 : 0xc0d2ea, transparent: true, opacity: 0.24, depthWrite: false,
        }));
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
      if (Math.hypot(rx, rz) < 2.2) rx += rx >= 0 ? 2.4 : -2.4;
      this.rainPos[i * 3] = rx;
      this.rainPos[i * 3 + 1] = rand() * 28.0;
      this.rainPos[i * 3 + 2] = rz;
      this.rainSpeeds[i] = 18.0 + rand() * 8.0;
    }
    const geo = new THREE.BoxGeometry(0.007, 0.68, 0.007);
    const mat = new THREE.MeshBasicNodeMaterial({
      color: 0xaec8f4, transparent: true, opacity: 0.11, blending: THREE.AdditiveBlending, depthWrite: false,
    });
    this.rainMesh = new THREE.InstancedMesh(geo, mat, count);
    this.scene.add(this.rainMesh);
  }

  private setupLighting(): void {
    // Rich balanced twilight indigo sky vs warm lantern ground fill!
    const hemi = new THREE.HemisphereLight(0x6e8fd8, 0x624430, 0.80);
    this.scene.add(hemi);

    const moon = new THREE.DirectionalLight(0x82a8ee, 1.38);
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
    moon.shadow.autoUpdate = false;
    moon.shadow.needsUpdate = true;
    this.moonLight = moon;
    this.scene.add(moon);

    const glowTex = createSoftGlowTexture();
    // Focused 11 hero PointLights (massive 1440p fragment speedup + richer moody shadow contrast!)
    const pools: Array<[number, number, number, number, number, number, boolean]> = [
      // Hero Ramen Pavilion warm sanctuary!
      [-7.2, 2.75, 16.2, 0xffb054, 24.0, 18.0, true],
      // Ember Cafe
      [-13.4, 3.1, 5.2, 0xffbf72, 46.0, 22.0, false],
      // Old Book & Vinyl Store ("静雨书店") warm reading glow!
      [-11.8, 3.0, -15.0, 0xffbc78, 40.0, 20.0, false],
      // StarTide Mart
      [-12.4, 3.5, 34.0, 0xffe4be, 46.0, 22.0, false],
      // Repair Bay
      [16.2, 3.4, 24.5, 0xffc882, 54.0, 24.0, false],
      // Main St hero warm pools (also drive street restoration state!)
      [0.0, 5.2, 42.0, 0xffb96e, 28.0, 26.0, false],
      [0.0, 5.2, 26.0, 0xffb96e, 28.0, 26.0, false],
      [0.0, 5.2, -4.0, 0xffb96e, 26.0, 24.0, false],
      // Tide Alley ("汐影巷")
      [-24.6, 4.4, 21.0, 0xff9450, 38.0, 24.0, false],
      [-24.6, 4.6, 2.0, 0x5cd8d2, 26.0, 18.0, false],
      // Pocket Plaza & Sunken Astrolabe Plaza
      [0.0, 6.2, -46.0, 0xffd89e, 46.0, 38.0, false],
    ];
    for (const [x, y, z, col, inten, dist, softSprite] of pools) {
      const p = new THREE.PointLight(col, inten, dist, 1.55);
      p.position.set(x, y, z);
      this.scene.add(p);
      if (x === -7.2 && z === 16.2) this.ramenPoolLight = p;
      if (x === 0.0 && (z === 42.0 || z === 26.0 || z === -4.0)) this.dynamicStreetLights.push(p);
      if (x === -24.6) this.alleyLights.push(p);
      if (softSprite) {
        const sp = new THREE.Sprite(new THREE.SpriteMaterial({
          map: glowTex, color: col, transparent: true, opacity: 0.08, blending: THREE.AdditiveBlending, depthWrite: false,
        }));
        sp.position.set(x, y, z);
        sp.scale.set(3.2, 3.2, 1);
        this.scene.add(sp);
      }
    }

    // Keep lantern halo sprites strictly soft & clear of ramen banner face!
    this.meta.lanternPositions.slice(0, 28).forEach((pos) => {
      if (pos[0] < -6.8 && pos[0] > -9.2 && pos[2] > 14.2 && pos[2] < 18.2 && pos[1] > 1.8 && pos[1] < 3.6) return;
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({
        map: glowTex, color: 0xffaa52, transparent: true, opacity: 0.09, blending: THREE.AdditiveBlending, depthWrite: false,
      }));
      sp.position.set(pos[0], pos[1], pos[2]);
      sp.scale.set(1.4, 1.4, 1);
      this.scene.add(sp);
    });
  }

  private async loadHeroTrees(loader: GLTFLoader, texLoader: THREE.TextureLoader): Promise<void> {
    const foliageConfigs: Array<{ url: string; tex: string; em: number; items: Array<[number, number, number]>; hBase: number }> = [
      { url: '/models/trees/tree_zelkova.glb', tex: '/textures/district/foliage_zelkova.png', em: 0x162b22, items: this.meta.trees, hBase: 6.4 },
      { url: '/models/trees/tree_blossom.glb', tex: '/textures/district/foliage_blossom.png', em: 0x2c1b22, items: this.meta.blossomTrees ?? [], hBase: 5.4 },
      { url: '/models/trees/tree_palm_fan.glb', tex: '/textures/district/foliage_palm_frond.png', em: 0x162b24, items: this.meta.palmTrees ?? [], hBase: 6.8 },
    ];
    await Promise.all(
      foliageConfigs.map(async (cfg) => {
        if (!cfg.items.length) return;
        try {
          const gltf = await loader.loadAsync(cfg.url);
          const leafTex = texLoader.load(cfg.tex);
          leafTex.colorSpace = THREE.SRGBColorSpace;
          const leafMat = createBotanicalFoliageMaterial(leafTex, 0xffffff, cfg.em, 0.28);
          const barkMat = new THREE.MeshStandardNodeMaterial({ color: 0x3b2e26, roughness: 0.90 });

          const treeBag = new THREE.Group();
          cfg.items.forEach((pos, idx) => {
            const inst = gltf.scene.clone(true);
            inst.traverse((o) => {
              const m = o as THREE.Mesh;
              if (!m.isMesh) return;
              const n = m.name.toLowerCase();
              if (n.includes('foliage') || n.includes('frond') || n.includes('leaf')) {
                m.material = leafMat;
              } else {
                m.material = barkMat;
              }
            });
            inst.updateMatrixWorld(true);
            const box = new THREE.Box3().setFromObject(inst);
            const sz = new THREE.Vector3();
            box.getSize(sz);
            const h = cfg.hBase + (idx % 3) * 0.65;
            if (sz.y > 0.2) inst.scale.setScalar(h / sz.y);
            inst.rotation.y = (idx * 1.9 + pos[0] * 0.35) % (Math.PI * 2);
            inst.position.set(...pos);
            groundObjectToY(inst, pos[1]);
            treeBag.add(inst);
          });
          // Merge all instances of this tree species down to 2 draw calls (trunk + canopy)!
          this.scene.add(batchGroupByMaterial(treeBag, false));
        } catch (err) {
          console.warn('Hero tree skipped:', cfg.url, err);
        }
      }),
    );
  }

  private async loadCuratedProps(
    loader: GLTFLoader,
    _texLoader: THREE.TextureLoader,
    onItemProgress?: (done: number, total: number) => void,
  ): Promise<void> {

    const specs: Array<{ url: string; items: Array<{ pos: [number, number, number]; h: number; rotY?: number }> }> = [
      // Ornate plaza lamps framing Sunken Astrolabe Plaza
      {
        url: '/models/polyhaven/street_lamp_02/street_lamp_02_1k.gltf',
        items: [
          { pos: [-17.2, 0.16, -29.0], h: 4.5 }, { pos: [17.2, 0.16, -29.0], h: 4.5 },
          { pos: [-17.2, 0.16, -40.0], h: 4.5 }, { pos: [17.2, 0.16, -40.0], h: 4.5 },
          { pos: [-17.2, 0.16, -51.0], h: 4.5 }, { pos: [17.2, 0.16, -51.0], h: 4.5 },
        ],
      },
      // Authentic Tide Alley CC0 Industrial Props FLUSH ON ACTUAL BRICK WALLS (ZERO floating units!)
      {
        url: '/models/polyhaven/modular_fire_escape/modular_fire_escape_1k.gltf',
        items: [
          { pos: [-30.48, 4.4, 24.0], h: 6.2, rotY: Math.PI * 0.5 },
          { pos: [-30.48, 4.4, 6.0], h: 6.2, rotY: Math.PI * 0.5 },
        ],
      },
      {
        url: '/models/polyhaven/exterior_aircon_unit/exterior_aircon_unit_1k.gltf',
        items: [
          { pos: [-30.48, 4.35, 33.4], h: 0.72, rotY: Math.PI * 0.5 },
          { pos: [-30.48, 4.35, 31.8], h: 0.72, rotY: Math.PI * 0.5 },
          { pos: [-18.88, 4.35, 36.2], h: 0.70, rotY: -Math.PI * 0.5 },
          { pos: [-20.48, 4.35, 8.2], h: 0.70, rotY: -Math.PI * 0.5 },
        ],
      },
      {
        url: '/models/polyhaven/trashbag/trashbag_1k.gltf',
        items: [
          { pos: [-28.8, 0.16, 26.2], h: 0.58, rotY: 0.4 },
          { pos: [-28.2, 0.16, 25.8], h: 0.48, rotY: 1.8 },
          { pos: [-21.5, 0.16, 23.6], h: 0.52, rotY: 0.9 },
        ],
      },
      {
        url: '/models/polyhaven/wooden_lantern_01/wooden_lantern_01_1k.gltf',
        items: [
          { pos: [-7.0, 0.16, 19.1], h: 0.56 },
          { pos: [-7.0, 0.16, 13.3], h: 0.56 },
          { pos: [-28.2, 0.16, 12.2], h: 0.54 },
        ],
      },
      // Hero Repair Bay ("余烬工坊") Authentic Workshop Gear visible straight inside camera!
      {
        url: '/models/polyhaven/tool_cart/tool_cart_1k.gltf',
        items: [{ pos: [18.8, 0.18, 20.6], h: 0.98, rotY: -0.6 }],
      },
      {
        url: '/models/polyhaven/worn_metal_rack/worn_metal_rack_1k.gltf',
        items: [
          { pos: [15.2, 0.18, 18.6], h: 2.05, rotY: 0.0 },
          { pos: [18.2, 0.18, 18.6], h: 2.05, rotY: 0.0 },
          { pos: [15.2, 0.18, 30.6], h: 2.05, rotY: 0.0 },
        ],
      },
      {
        url: '/models/polyhaven/old_tyre/old_tyre_1k.gltf',
        items: [
          { pos: [19.4, 0.18, 19.6], h: 0.30 },
          { pos: [19.4, 0.48, 19.6], h: 0.30 },
          { pos: [19.4, 0.78, 19.6], h: 0.30 },
          { pos: [21.4, 0.18, 28.4], h: 0.30 },
          { pos: [21.4, 0.48, 28.4], h: 0.30 },
        ],
      },
      {
        url: '/models/polyhaven/barrel_stove/barrel_stove_1k.gltf',
        items: [
          { pos: [-28.2, 0.16, 19.8], h: 0.88 },
          { pos: [12.4, 0.18, 19.4], h: 0.88 },
          { pos: [11.6, 0.18, 29.8], h: 0.88 },
        ],
      },
      {
        url: '/models/polyhaven/spray_paint_bottles/spray_paint_bottles_1k.gltf',
        items: [{ pos: [20.1, 1.24, 26.2], h: 0.24, rotY: -0.8 }],
      },
      {
        url: '/models/polyhaven/tire_pump/tire_pump_1k.gltf',
        items: [{ pos: [13.1, 0.18, 24.1], h: 0.68, rotY: 0.4 }],
      },
      // Additional workshop realism props already on disk (grounded flush, zero floating modular pieces!)
      {
        url: '/models/quaternius/cyberpunk_pack/Computer.glb',
        items: [{ pos: [20.1, 1.22, 26.8], h: 0.54, rotY: -Math.PI * 0.5 }],
      },
      {
        url: '/models/quaternius/cyberpunk_pack/Tank.glb',
        items: [{ pos: [21.5, 0.18, 20.6], h: 1.48, rotY: 0.3 }],
      },
      {
        url: '/models/polyhaven/wooden_crate_02/wooden_crate_02_1k.gltf',
        items: [
          { pos: [16.4, 0.18, 29.8], h: 0.58, rotY: 0.16 },
          { pos: [16.4, 0.76, 29.8], h: 0.50, rotY: -0.22 },
          { pos: [19.4, 0.18, 28.4], h: 0.60, rotY: 0.08 },
        ],
      },
      {
        url: '/models/polyhaven/wooden_bowl_01/wooden_bowl_01_1k.gltf',
        items: [
          { pos: [-8.6, 1.31, 15.2], h: 0.14 },
          { pos: [-8.6, 1.31, 17.0], h: 0.14 },
        ],
      },
      {
        url: '/models/polyhaven/hanging_picture_frame_02/hanging_picture_frame_02_1k.gltf',
        items: [{ pos: [-19.65, 2.38, 8.8], h: 0.65, rotY: Math.PI * 0.5 }],
      },
      // Old Book & Vinyl Store ("静雨书店·唱片") Shelves & Retro Boombox!
      {
        url: '/models/polyhaven/wooden_bookshelf_worn/wooden_bookshelf_worn_1k.gltf',
        items: [
          { pos: [-16.2, 0.18, -9.2], h: 2.15, rotY: Math.PI * 0.5 },
          { pos: [-16.2, 0.18, -11.4], h: 2.15, rotY: Math.PI * 0.5 },
          { pos: [-16.2, 0.18, -17.6], h: 2.15, rotY: Math.PI * 0.5 },
          { pos: [-16.2, 0.18, -19.8], h: 2.15, rotY: Math.PI * 0.5 },
        ],
      },
      {
        url: '/models/polyhaven/boombox/boombox_1k.gltf',
        items: [{ pos: [-12.8, 1.13, -12.2], h: 0.36, rotY: Math.PI * 0.42 }],
      },
      // Ember Cafe Real Pastries, Espresso Cart & Barstools!
      {
        url: '/models/polyhaven/croissant/croissant_1k.gltf',
        items: [
          { pos: [-16.15, 1.32, 2.85], h: 0.08, rotY: 0.2 },
          { pos: [-16.15, 1.32, 3.05], h: 0.08, rotY: -0.4 },
        ],
      },
      {
        url: '/models/polyhaven/carrot_cake/carrot_cake_1k.gltf',
        items: [{ pos: [-16.15, 1.32, 3.35], h: 0.14 }],
      },
      {
        url: '/models/polyhaven/potted_plant_01/potted_plant_01_1k.gltf',
        items: [{ pos: [-19.2, 0.18, -0.4], h: 1.38 }],
      },
      {
        url: '/models/polyhaven/bar_chair_round_01/bar_chair_round_01_1k.gltf',
        items: [
          { pos: [-14.8, 0.18, 6.4], h: 0.78 },
          { pos: [-14.8, 0.18, 4.4], h: 0.78 },
        ],
      },
      // Ramen Pavilion Kitchen Pots, Sake Bottles & Carved Stools!
      {
        url: '/models/polyhaven/brass_pot_01/brass_pot_01_1k.gltf',
        items: [{ pos: [-9.0, 1.31, 17.8], h: 0.24 }],
      },
      {
        url: '/models/polyhaven/wine_bottles_01/wine_bottles_01_1k.gltf',
        items: [
          { pos: [-9.0, 1.31, 14.5], h: 0.30 },
          { pos: [-19.65, 1.78, 6.4], h: 0.28 },
        ],
      },
      {
        url: '/models/polyhaven/planter_box_01/planter_box_01_1k.gltf',
        items: [
          { pos: [-7.9, 0.16, 11.4], h: 0.72 },
          { pos: [-7.9, 0.16, 1.2], h: 0.72 },
        ],
      },
      // Curated existing urban clutter (trash cans, utility boxes, shrubs, crates, cafe plants)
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
        items: this.meta.trees.slice(0, 8).map((p) => ({ pos: [p[0] + 0.5, p[1], p[2] + 0.4] as [number, number, number], h: 0.85 })),
      },
      {
        url: '/models/polyhaven/wooden_crate_01/wooden_crate_01_1k.gltf',
        items: [
          { pos: [13.2, 0.18, 28.8], h: 0.62, rotY: 0.25 },
          { pos: [13.9, 0.18, 28.5], h: 0.58, rotY: -0.14 },
          { pos: [-27.8, 0.16, 14.5], h: 0.62, rotY: -0.18 },
          { pos: [-21.6, 0.16, 22.8], h: 0.60, rotY: 0.35 },
        ],
      },
      {
        url: '/models/polyhaven/cardboard_box_01/cardboard_box_01_1k.gltf',
        items: [
          { pos: [14.8, 0.18, 30.2], h: 0.52, rotY: 0.18 },
          { pos: [-21.5, 0.16, 28.4], h: 0.48, rotY: 0.22 },
          { pos: [-8.0, 0.16, 19.6], h: 0.44, rotY: -0.15 },
        ],
      },
      {
        url: '/models/polyhaven/potted_plant_01/potted_plant_01_1k.gltf',
        items: [
          { pos: [-9.8, 0.18, 10.6], h: 1.32 }, { pos: [-19.4, 0.18, 10.6], h: 1.26 },
          { pos: [5.4, 0.16, 65.4], h: 1.52 }, { pos: [-5.4, 0.16, 65.4], h: 1.48 },
          { pos: [16.5, 0.16, 38.2], h: 1.15 }, { pos: [26.8, 0.16, 38.2], h: 1.10 },
        ],
      },
      {
        url: '/models/polyhaven/potted_plant_04/potted_plant_04_1k.gltf',
        items: [{ pos: [-11.6, 0.96, 9.6], h: 0.30 }, { pos: [-11.6, 0.96, 2.6], h: 0.28 }],
      },
      { url: '/models/polyhaven/tea_set_01/tea_set_01_1k.gltf', items: [{ pos: [-11.6, 0.96, 0.0], h: 0.14 }] },
      { url: '/models/polyhaven/vintage_electric_kettle/vintage_electric_kettle_1k.gltf', items: [{ pos: [-16.15, 1.25, 4.4], h: 0.24 }] },
      { url: '/models/polyhaven/desk_lamp_arm_01/desk_lamp_arm_01_1k.gltf', items: [{ pos: [20.2, 1.24, 27.6], h: 0.42, rotY: -1.1 }] },
      {
        url: '/models/polyhaven/book_encyclopedia_set_01/book_encyclopedia_set_01_1k.gltf',
        items: [
          { pos: [-19.65, 1.78, 3.6], h: 0.30, rotY: Math.PI * 0.5 },
          { pos: [-19.65, 2.38, 6.2], h: 0.30, rotY: Math.PI * 0.5 },
          { pos: [-12.8, 1.0, -18.2], h: 0.28, rotY: 0.3 },
        ],
      },
      {
        url: '/models/polyhaven/ceramic_vase_01/ceramic_vase_01_1k.gltf',
        items: [{ pos: [-19.65, 2.38, 4.6], h: 0.34 }, { pos: [-3.8, 1.16, 68.8], h: 0.32 }],
      },
    ];

    const staticPropBatch = new THREE.Group();
    const bulbMat = new THREE.MeshBasicNodeMaterial({ color: new THREE.Color(0xffdfa8).multiplyScalar(2.4) });
    const bulbGeo = new THREE.SphereGeometry(0.15, 8, 8);

    // Group placements by unique URL so props like potted_plant_01 are fetched & parsed ONCE!
    const grouped = new Map<string, Array<{ pos: [number, number, number]; h: number; rotY?: number }>>();
    for (const s of specs) {
      const existing = grouped.get(s.url);
      if (existing) existing.push(...s.items);
      else grouped.set(s.url, [...s.items]);
    }
    const entries = [...grouped.entries()];
    let doneCount = 0;
    onItemProgress?.(0, entries.length);

    await Promise.all(
      entries.map(async ([url, items]) => {
        try {
          const gltf = await loader.loadAsync(url);
          const isLamp = url.includes('street_lamp_0');
          const smallIndoor = url.includes('tea_set') || url.includes('kettle') || url.includes('book_') || url.includes('vase') || url.includes('desk_lamp') || url.includes('croissant') || url.includes('carrot_cake') || url.includes('spray_paint');
          for (const it of items) {
            const inst = gltf.scene.clone(true);
            inst.updateMatrixWorld(true);
            const box = new THREE.Box3().setFromObject(inst);
            const sz = new THREE.Vector3();
            box.getSize(sz);
            if (sz.y > 0.03) inst.scale.setScalar(it.h / sz.y);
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
          console.warn('District prop skipped:', url, err);
        } finally {
          doneCount++;
          onItemProgress?.(doneCount, entries.length);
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
    if (pos.x < -8.8 && pos.x > -21.2 && pos.z < -6.2 && pos.z > -23.8) return '静雨书店 · 唱片';
    if (pos.x > 8.8 && pos.x < 22.8 && pos.z > 17.5 && pos.z < 31.5) return '余烬工坊';
    if (pos.x < -20.5) return '汐影巷';
    if (pos.x > 8.8 && pos.z > 36.0 && pos.z < 48.0) return '听雨窄巷';
    if (pos.x > 8.8 && pos.z > -15.0 && pos.z < 7.0) return '雨息庭院';
    if (pos.z < -26.0) return '下沉星盘广场';
    if (Math.hypot(pos.x + 8.4, pos.z - 16.2) < 4.5) return '潮汐深夜面屋';
    return '潮汐主街';
  }

  private addChapter1WorldNodes(): void {
    const steel = new THREE.MeshStandardNodeMaterial({ color: 0x222a38, roughness: 0.55, metalness: 0.65 });
    const brass = new THREE.MeshStandardNodeMaterial({ color: 0xd4a45a, roughness: 0.28, metalness: 0.86 });

    // 1. Ramen Breaker Box (Q1 twist! Sparks visibly until fixed)
    const rbBox = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.52, 0.24), steel);
    rbBox.position.set(-7.35, 1.25, 13.6);
    this.breakerIndicatorMat = new THREE.MeshBasicNodeMaterial({ color: new THREE.Color(0xff5e52).multiplyScalar(2.4) });
    const rbLed = new THREE.Mesh(new THREE.SphereGeometry(0.065, 10, 8), this.breakerIndicatorMat);
    rbLed.position.set(-7.15, 1.38, 13.6);
    const rbSparkPt = new THREE.PointLight(0xff6a3c, 2.8, 5.2, 1.9);
    rbSparkPt.position.set(-7.05, 1.32, 13.6);
    this.breakerSparkLight = rbSparkPt;
    this.scene.add(rbBox, rbLed, rbSparkPt);

    // 2. Street Lamp Junction Box (Q2 restoration!)
    const sbBox = new THREE.Mesh(new THREE.BoxGeometry(0.55, 1.25, 0.42), steel);
    sbBox.position.set(-7.6, 0.78, 8.8);
    this.streetBoxMat = new THREE.MeshBasicNodeMaterial({ color: new THREE.Color(0xffaa52).multiplyScalar(2.2) });
    const sbStrip = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.55, 0.28), this.streetBoxMat);
    sbStrip.position.set(-7.30, 1.05, 8.8);
    this.scene.add(sbBox, sbStrip);

    // 3. Bookshop Thermos Drop Box (Q2 delivery!)
    const drop = new THREE.Group();
    drop.position.set(-8.2, 0.16, -13.8);
    const dTable = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.82, 0.62), new THREE.MeshStandardNodeMaterial({ color: 0x62422b, roughness: 0.65 }));
    dTable.position.y = 0.41;
    const dMat = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.03, 0.36), new THREE.MeshBasicNodeMaterial({ color: new THREE.Color(0xffc26e).multiplyScalar(1.4) }));
    dMat.position.y = 0.84;
    drop.add(dTable, dMat);
    this.bookshopDropGroup = drop;
    this.scene.add(drop);

    // 4. Skywalk Brass Signal Capsule (Q3 + tuning_fork collectible!)
    const cap = new THREE.Group();
    cap.position.set(0.0, 6.82, -16.5);
    const cBody = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.20, 0.44, 14), brass);
    const cGlow = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.018, 8, 22), new THREE.MeshBasicNodeMaterial({ color: new THREE.Color(0x6ce8e2).multiplyScalar(2.2) }));
    cGlow.rotation.x = Math.PI * 0.5;
    cGlow.position.y = -0.18;
    cap.add(cBody, cGlow, new THREE.PointLight(0x6ce8e2, 5.5, 7.0, 1.8));
    this.capsuleGroup = cap;
    this.scene.add(cap);

    // 5. Hidden Collectible: 《雨夜海港 #07》 vinyl inside Bookshop!
    const vc = new THREE.Group();
    vc.position.set(-12.8, 1.24, -16.8);
    const sleeve = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.42, 0.42), new THREE.MeshStandardNodeMaterial({ color: 0xee849e, roughness: 0.45 }));
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.014, 6, 20), new THREE.MeshBasicNodeMaterial({ color: new THREE.Color(0xf49eb4).multiplyScalar(2.0) }));
    rim.rotation.x = Math.PI * 0.5;
    rim.position.y = -0.22;
    vc.add(sleeve, rim, new THREE.PointLight(0xf08ea6, 3.8, 5.0, 1.9));
    this.vinylColGroup = vc;
    this.scene.add(vc);

    // 6. Hidden Collectible: 雨息庭院祈愿瓶 behind Pocket Plaza trough edge!
    const wb = new THREE.Group();
    wb.position.set(14.8, 0.62, -3.6);
    const btl = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.34, 12), new THREE.MeshBasicNodeMaterial({ color: new THREE.Color(0x88ebd0).multiplyScalar(1.8) }));
    wb.add(btl, new THREE.PointLight(0x88ebd0, 3.4, 5.0, 1.9));
    this.bottleColGroup = wb;
    this.scene.add(wb);

    // 7. Substation 03 Service Hatch Gate in Tide Alley (X: -24.8, Z: -11.5)
    const hatchFrame = new THREE.Mesh(new THREE.BoxGeometry(3.2, 3.1, 0.42), steel);
    hatchFrame.position.set(-24.8, 1.72, -12.0);
    const hatchDoor = new THREE.Mesh(new THREE.BoxGeometry(2.4, 2.7, 0.28), new THREE.MeshStandardNodeMaterial({ color: 0x161d29, roughness: 0.72, metalness: 0.78 }));
    hatchDoor.position.set(-24.8, 1.52, -11.82);
    this.hatchIndicatorMat = new THREE.MeshBasicNodeMaterial({ color: new THREE.Color(0xff5a5a).multiplyScalar(2.2) });
    const hLed = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.12, 0.10), this.hatchIndicatorMat);
    hLed.position.set(-24.8, 2.95, -11.68);
    const hLight = new THREE.PointLight(0x5282c8, 6.0, 9.0, 1.8);
    hLight.position.set(-24.8, 2.5, -10.4);
    this.scene.add(hatchFrame, hatchDoor, hLed, hLight);

    // 8. Astrolabe Restoration Hub on South Terrace of Sunken Plaza (Q5!)
    const hubPed = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.15, 0.42, 16), steel);
    hubPed.position.set(0.0, 0.37, -23.5);
    this.hubMat = new THREE.MeshBasicNodeMaterial({ color: new THREE.Color(0xffb862).multiplyScalar(2.2) });
    const hubRing = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.045, 8, 28), this.hubMat);
    hubRing.rotation.x = Math.PI * 0.5;
    hubRing.position.set(0.0, 0.62, -23.5);
    this.hubRingMesh = hubRing;
    this.scene.add(hubPed, hubRing);

    // Sky-piercing aurora beacon above Cathedral after Climax!
    const glowTex = createSoftGlowTexture();
    const pillar = new THREE.Mesh(
      new THREE.PlaneGeometry(66, 260),
      new THREE.MeshBasicNodeMaterial({
        map: glowTex,
        color: 0xffd690,
        transparent: true,
        opacity: 0.46,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    pillar.position.set(0.0, 78.0, -148.0);
    pillar.visible = false;
    this.restoredBeaconPillar = pillar;
    this.scene.add(pillar);
  }

  /**
   * Subtle atmospheric entrance threshold glows & low ground route chevrons
   * guiding players smoothly to Workshop West Door & Cafe East Door without walls blocking sightlines.
   */
  private addEntranceGuidesAndChevrons(): void {
    const glowTex = createSoftGlowTexture();

    // Workshop West Door welcome threshold (facing Main St at X=8.4, Z=24.5)
    this.workshopDoorMat = new THREE.MeshBasicNodeMaterial({
      map: glowTex,
      color: 0x58e2d8,
      transparent: true,
      opacity: 0.42,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const wsMat = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 4.6), this.workshopDoorMat);
    wsMat.rotation.x = -Math.PI * 0.5;
    wsMat.position.set(8.05, 0.19, 24.5);
    this.scene.add(wsMat);

    // Cafe East Door welcome threshold (facing Main St at X=-8.4, Z=7.0)
    this.cafeDoorMat = new THREE.MeshBasicNodeMaterial({
      map: glowTex,
      color: 0xffc87e,
      transparent: true,
      opacity: 0.24,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const cfMat = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 3.8), this.cafeDoorMat);
    cfMat.rotation.x = -Math.PI * 0.5;
    cfMat.position.set(-8.05, 0.19, 7.0);
    this.scene.add(cfMat);

    // Subtle flat chevron geometry pointing +Z (rotated to match route segment direction)
    const shape = new THREE.Shape();
    shape.moveTo(0, 0.42);
    shape.lineTo(0.46, -0.18);
    shape.lineTo(0.26, -0.28);
    shape.lineTo(0, 0.08);
    shape.lineTo(-0.26, -0.28);
    shape.lineTo(-0.46, -0.18);
    shape.closePath();
    const chevGeo = new THREE.ShapeGeometry(shape);
    chevGeo.rotateX(Math.PI * 0.5);

    this.guideChevronMat = new THREE.MeshBasicNodeMaterial({
      color: new THREE.Color(0xffcf82).multiplyScalar(1.35),
      transparent: true,
      opacity: 0.46,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    for (let i = 0; i < 12; i++) {
      const m = new THREE.Mesh(chevGeo, this.guideChevronMat);
      m.visible = false;
      this.scene.add(m);
      this.guideChevrons.push(m);
    }
  }

  public setGuideTarget(target: { x: number; z: number } | null): void {
    this.guideRouteTarget = target;
  }

  public syncWorldState(flags: WorldFlags, collectibles: CollectibleId[], activeQuestId: string | null, questStep: number): void {
    if (this.breakerIndicatorMat) {
      this.breakerIndicatorMat.color.setHex(flags.ramenBreakerFixed ? 0x62f0b8 : 0xff5e52).multiplyScalar(2.2);
    }
    if (this.breakerSparkLight) {
      this.breakerSparkLight.visible = !flags.ramenBreakerFixed;
    }
    if (this.workshopDoorMat) {
      this.workshopDoorMat.opacity = activeQuestId === 'q1_first_light' && questStep === 1 ? 0.62 : 0.16;
    }
    if (this.cafeDoorMat) {
      this.cafeDoorMat.opacity =
        (activeQuestId === 'q1_first_light' && questStep === 2) ||
        (activeQuestId === 'q3_glass_chime' && questStep === 0)
          ? 0.62
          : 0.16;
    }
    if (this.streetBoxMat) {
      this.streetBoxMat.color.setHex(flags.streetLampsRestored ? 0x62f0b8 : 0xffaa52).multiplyScalar(2.2);
    }
    if (this.hatchIndicatorMat) {
      this.hatchIndicatorMat.color.setHex(flags.substationUnlocked ? 0x5ef0dc : 0xff5a5a).multiplyScalar(2.2);
    }
    if (this.hubMat) {
      this.hubMat.color.setHex(flags.cityRelit ? 0x62f0c8 : 0xffb862).multiplyScalar(flags.cityRelit ? 1.8 : 2.6);
    }
    if (this.capsuleGroup) this.capsuleGroup.visible = !collectibles.includes('tuning_fork');
    if (this.vinylColGroup) this.vinylColGroup.visible = !collectibles.includes('harbor_vinyl');
    if (this.bottleColGroup) this.bottleColGroup.visible = !collectibles.includes('wishing_bottle');
    if (this.bookshopDropGroup) {
      this.bookshopDropGroup.visible = activeQuestId === 'q2_warm_ticket' && questStep === 1 && !flags.bookshopThermosDelivered;
    }
    if (this.restoredBeaconPillar) {
      this.restoredBeaconPillar.visible = flags.cathedralClimaxDone || flags.skywalkCapsuleFound;
    }
    if (this.benchSatchelGroup) {
      this.benchSatchelGroup.visible = activeQuestId === 'q1_first_light' && questStep < 2;
    }
    this.streetLightsIntensity = flags.cityRelit ? 1.65 : flags.streetLampsRestored ? 1.25 : 0.72;
    if (flags.cityRelit && this.relitWave === 0) this.relitWave = 0.01;
  }

  public triggerSkywalkSignal(): void {
    this.cathedralPulseTimer = 0.001;
    if (this.restoredBeaconPillar) this.restoredBeaconPillar.visible = true;
  }

  public setBusWaiterUmbrella(visible: boolean): void {
    this.npcs.setBusWaiterUmbrella(visible);
  }

  getInteractionState(pos: THREE.Vector3, seated: boolean, flags?: WorldFlags, collectibles?: CollectibleId[], _activeQuestId?: string | null, _questStep?: number): DistrictInteractionState {
    const npc = this.npcs.getNearestNamedNPC(pos);
    const minor = npc ? null : this.npcs.getNearestMinorNPC(pos);
    const el = this.meta.elevatorTrigger;
    const cg = this.meta.cathedralGateTrigger;
    const sg = this.meta.skywalkLiftGround;
    const st = this.meta.skywalkLiftTop;
    const nearLiftGround = Math.hypot(pos.x - sg[0], pos.z - sg[2]) < 3.4 && pos.y < 3.5;
    const nearLiftTop = Math.hypot(pos.x - st[0], pos.z - st[2]) < 3.8 && pos.y > 5.2;

    const cols = collectibles ?? [];
    const nearCollectible: CollectibleId | null =
      !cols.includes('harbor_vinyl') && Math.hypot(pos.x + 12.8, pos.z + 16.8) < 2.6
        ? 'harbor_vinyl'
        : !cols.includes('wishing_bottle') && Math.hypot(pos.x - 14.8, pos.z + 3.6) < 2.8
          ? 'wishing_bottle'
          : null;

    // Never deadlock world interactions on activeQuestId — drive purely off persistent world flags!
    return {
      nearNPC: npc ? { id: npc.id, label: npc.label } : null,
      nearMinorNPC: minor ? { id: minor.id, label: minor.label } : null,
      nearSeat: this.getNearestSeat(pos),
      nearElevator: Math.hypot(pos.x - el[0], pos.z - el[2]) < 3.6,
      nearCathedralGate: Math.hypot(pos.x - cg[0], pos.z - cg[2]) < 4.5,
      nearSkywalkLift: nearLiftGround || nearLiftTop,
      onSkywalk: pos.y > 5.8,
      zoneLabel: this.getZoneLabel(pos),
      seated,
      nearRamenBreaker: Boolean(flags && !flags.ramenBreakerFixed && Math.hypot(pos.x + 7.2, pos.z - 13.6) < 3.0),
      nearStreetBox: Boolean(flags && !flags.streetLampsRestored && Math.hypot(pos.x + 7.4, pos.z - 8.8) < 3.1),
      nearBookshopDrop: Boolean(flags && !flags.bookshopThermosDelivered && Math.hypot(pos.x + 8.2, pos.z + 13.8) < 3.2),
      nearSkywalkCapsule: Boolean(!cols.includes('tuning_fork') && pos.y > 5.6 && Math.hypot(pos.x, pos.z + 16.5) < 3.6),
      nearSubstationHatch: Math.hypot(pos.x + 24.8, pos.z + 11.2) < 3.4,
      nearAstrolabeHub: Boolean(flags && !flags.cityRelit && flags.coreRecovered && Math.hypot(pos.x, pos.z + 23.5) < 3.6),
      nearCollectible,
      nearSatchel: Boolean(this.benchSatchelGroup?.visible && flags && !flags.satchelChecked && Math.hypot(pos.x - 19.6, pos.z - 24.85) < 2.9),
    };
  }

  update(elapsed: number, dt: number, playerPos: THREE.Vector3, playerFwd: THREE.Vector3, talkingId: NPCId | null, flags?: WorldFlags): void {
    if (!this.loaded) return;
    this.npcs.update(dt, playerPos, talkingId);
    this.traffic.update(dt);
    this.audio.updateZone(playerPos, playerFwd);

    if (this.ramenPoolLight) {
      if (flags && !flags.ramenBreakerFixed && Math.sin(elapsed * 14.0) > 0.6) {
        this.ramenPoolLight.intensity = 9.0;
      } else {
        this.ramenPoolLight.intensity = 22.0 + (flags?.cityRelit ? 8.0 : 0.0);
      }
    }
    if (this.breakerSparkLight && this.breakerSparkLight.visible) {
      const pulse = Math.sin(elapsed * 17.0) * Math.sin(elapsed * 7.3);
      this.breakerSparkLight.intensity = pulse > 0.55 ? 7.2 : 1.8;
    }
    if (this.satchelGlowMat && this.benchSatchelGroup?.visible) {
      this.satchelGlowMat.opacity = 0.38 + Math.sin(elapsed * 3.8) * 0.28;
    }
    if (this.workshopDoorMat && this.workshopDoorMat.opacity > 0.25) {
      this.workshopDoorMat.color.setHex(0x64ece2).multiplyScalar(1.0 + Math.sin(elapsed * 2.8) * 0.18);
    }
    if (this.cafeDoorMat && this.cafeDoorMat.opacity > 0.25) {
      this.cafeDoorMat.color.setHex(0xffcf82).multiplyScalar(1.0 + Math.sin(elapsed * 2.8) * 0.18);
    }

    // Update subtle route chevrons along sidewalk/street path every ~0.18s
    this.guideUpdateTimer += dt;
    if (this.guideUpdateTimer > 0.18 && this.guideChevronMat) {
      this.guideUpdateTimer = 0;
      if (!this.guideRouteTarget || playerPos.y > 4.5) {
        for (const ch of this.guideChevrons) ch.visible = false;
      } else {
        const pts = computeDistrictRoute(playerPos.x, playerPos.z, this.guideRouteTarget.x, this.guideRouteTarget.z);
        const segs: Array<{ x: number; z: number; yaw: number }> = [];
        const stepDist = 4.2;
        let accum = 2.6; // start slightly ahead of player feet
        for (let i = 0; i < pts.length - 1 && segs.length < this.guideChevrons.length; i++) {
          const ax = pts[i].x, az = pts[i].z;
          const bx = pts[i + 1].x, bz = pts[i + 1].z;
          const dx = bx - ax, dz = bz - az;
          const len = Math.hypot(dx, dz);
          if (len < 0.2) continue;
          const yaw = Math.atan2(dx, dz);
          let d = accum;
          while (d <= len && segs.length < this.guideChevrons.length) {
            const t = d / len;
            segs.push({ x: ax + dx * t, z: az + dz * t, yaw });
            d += stepDist;
          }
          accum = Math.max(0.4, d - len);
        }
        this.guideChevronMat.opacity = 0.28 + Math.sin(elapsed * 3.0) * 0.12;
        for (let i = 0; i < this.guideChevrons.length; i++) {
          const ch = this.guideChevrons[i];
          if (i < segs.length) {
            const s = segs[i];
            const floorY = Math.abs(s.x) < 3.55 && s.z > -25.8 && s.z < 58.2 ? 0.05 : s.z < -26.5 ? -1.14 : 0.21;
            ch.position.set(s.x, floorY, s.z);
            ch.rotation.set(0, s.yaw, 0);
            ch.visible = true;
          } else {
            ch.visible = false;
          }
        }
      }
    }
    if (this.relitWave > 0 && this.relitWave < 1) this.relitWave = Math.min(1, this.relitWave + dt * 0.45);
    const waveBoost = flags?.cityRelit ? 1.0 + this.relitWave * 0.72 : this.streetLightsIntensity;
    for (const sl of this.dynamicStreetLights) sl.intensity = 24.0 * waveBoost;
    for (const al of this.alleyLights) al.intensity = flags?.cityRelit ? 42.0 : 26.0;
    if (this.hubRingMesh) this.hubRingMesh.rotation.z += dt * (flags?.cityRelit ? 1.4 : 0.4);
    if (this.capsuleGroup?.visible) this.capsuleGroup.rotation.y = elapsed * 0.9;
    if (this.vinylColGroup?.visible) this.vinylColGroup.rotation.y = elapsed * 0.7;
    if (this.bottleColGroup?.visible) this.bottleColGroup.rotation.y = elapsed * 0.8;

    // Skywalk climax: distant Cathedral rose window answers twice in vivid warm golden pulse!
    if (this.cathedralPulseTimer >= 0) {
      this.cathedralPulseTimer += dt;
      const t = this.cathedralPulseTimer;
      const p1 = Math.exp(-Math.pow((t - 2.3) * 1.4, 2)) * 3.2;
      const p2 = Math.exp(-Math.pow((t - 4.3) * 1.1, 2)) * 3.8;
      const boost = 1.0 + p1 + p2;
      this.cathedralGlowMats.forEach((m, i) => {
        m.color.setHex(this.cathedralBaseColors[i]).multiplyScalar((i === 0 ? 2.4 : 1.7) * boost);
      });
      if (this.restoredBeaconPillar) {
        (this.restoredBeaconPillar.material as THREE.MeshBasicNodeMaterial).opacity = Math.min(0.72, 0.30 + (p1 + p2) * 0.18);
      }
      if (t > 12.0) this.cathedralPulseTimer = -1;
    }

    if (this.kineticGroup) {
      this.kineticGroup.rotation.y += dt * 0.45;
      this.kineticGroup.children[1].rotation.z -= dt * 0.65;
    }

    // Gentle breathing sweep on Cathedral plaza volumetric shafts
    this.lightBeams.forEach((b, i) => {
      b.rotation.z = (i % 2 === 0 ? -0.18 : 0.18) + Math.sin(elapsed * 0.22 + i * 1.4) * 0.04;
    });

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
      (st.sprite.material as THREE.SpriteMaterial).opacity = Math.sin(frac * Math.PI) * 0.24;
    }

    if (this.rainMesh) {
      const sheltered =
        (playerPos.x < -8.6 && playerPos.x > -20.6 && playerPos.z > -2.2 && playerPos.z < 12.2) ||
        (playerPos.x < -8.6 && playerPos.x > -21.2 && playerPos.z < -6.2 && playerPos.z > -23.8) ||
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

  public requestShadowRefresh(): void {
    if (this.moonLight) this.moonLight.shadow.needsUpdate = true;
  }

  getPresets(): DistrictPreset[] {
    return DISTRICT_PRESETS;
  }

  dispose(): void {
    this.audio.dispose();
  }
}
