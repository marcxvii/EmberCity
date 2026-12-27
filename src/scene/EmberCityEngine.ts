import * as THREE from 'three/webgpu';
import {
  pass,
  mrt,
  normalView,
  screenUV,
  builtinAOContext,
  vec3,
  vec4,
  float,
  clamp,
  smoothstep,
  length,
  mix,
  max,
} from 'three/tsl';
import { ao } from 'three/addons/tsl/display/GTAONode.js';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { buildCity, type CityHandles } from './buildCity';
import {
  createRainyGlassMaterial,
  createWetTerraceMaterial,
  createCandleFlameMaterial,
} from '../materials/tslShaders';
import {
  createArtworkDesertBeacon,
  createArtworkIndigoTemple,
  createArtworkMoonrise,
  createRugTexture,
  createMonitorTexture,
} from './artTextures';
import { PALETTE, ROOM, CAMERA_PRESETS, type CameraPreset } from './constants';
import { groundObjectToY, setShadows } from './geometryUtils';
import { PhysicsWorld } from '../physics/PhysicsWorld';
import { AudioEngine } from '../audio/AudioEngine';
import { CathedralScene, type CathedralInteractionState } from '../cathedral/CathedralScene';
import { CATHEDRAL_PRESETS } from '../cathedral/cathedralConstants';
import { DistrictScene, type DistrictInteractionState } from '../district/DistrictScene';
import { DISTRICT_PRESETS } from '../district/districtConstants';
import { SubstationScene } from '../substation/SubstationScene';
import { GameStore } from '../game/GameStore';
import { applyQuestEvent } from '../game/questEvents';
import { buildDialogueForNPC } from '../game/dialogueLogic';
import { ApartmentUpgrades } from '../game/ApartmentUpgrades';
import { CarriedItemView } from '../game/CarriedItemView';
import { AMBIENT_BARKS, NPC_DISPLAY_NAMES } from '../game/storyData';
import { computeDistrictRoute, SCENE_MAPS } from '../data/mapData';
import type { RadarSnapshot, RadarNPC } from '../components/Minimap';
import type {
  ActiveScene,
  CollectibleId,
  CustomWaypoint,
  DialogueChoice,
  DialogueLine,
  GameSettings,
  HUDWaypoint,
  NPCId,
  QualityPreset,
  QuestId,
  RestorationPromptState,
  SaveDataV1,
  SubstationHUDState,
  UpgradeId,
} from '../game/types';

export interface NPCWorldMarker {
  id: NPCId;
  label: string;
  roleShort: string;
  x: number;
  y: number;
  dist: number;
  hasQuest: boolean;
  color: string;
  trust: number;
}

export interface ExtendedHUDWaypoint extends HUDWaypoint {
  angleDeg?: number;
}

export interface WorldBadgeMarker {
  id: string;
  label: string;
  x: number;
  y: number;
  dist: number;
  color: string;
}

export interface BreakerModalState {
  event: 'ramen_breaker_fixed' | 'street_lamps_restored';
  title: string;
  subtitle: string;
  locksRequired: number;
}

export type { ActiveScene, QualityPreset };

export interface EngineCallbacks {
  onLoadProgress?: (label: string, pct: number) => void;
  onReady?: (backendName: string) => void;
  onStateChange?: (state: HUDState) => void;
}

export interface HUDState {
  activeScene: ActiveScene;
  loadingScene: ActiveScene | null;
  loadingLabel: string;
  loadingPct: number;
  loadingElapsedSec: number;
  transitionBanner: string | null;
  toast: string | null;
  credits: number;
  quality: QualityPreset;
  lightsOn: boolean;
  musicOn: boolean;
  seated: boolean;
  nearSofa: boolean;
  nearTerminal: boolean;
  nearClimaxStand: boolean;
  pointerLocked: boolean;
  rainLevel: number;
  fps: number;
  cathedral: CathedralInteractionState | null;
  district: DistrictInteractionState | null;
  substation: SubstationHUDState | null;
  substationPrompt: string | null;
  dialogueLine: DialogueLine | null;
  dialogueTrust?: number;
  save: SaveDataV1;
  terminalOpen: boolean;
  terminalInitialTab: 'quests' | 'messages';
  sealInspectOpen: boolean;
  breakerModal: BreakerModalState | null;
  mapOpen: boolean;
  pauseOpen: boolean;
  blackBoxOpen: boolean;
  collectedCard: CollectibleId | null;
  endingOpen: boolean;
  waypoint: ExtendedHUDWaypoint | null;
  npcMarkers: NPCWorldMarker[];
  worldBadges: WorldBadgeMarker[];
  restoration: RestorationPromptState | null;
  introActive: boolean;
  hasSave: boolean;
}

function loadTex(
  loader: THREE.TextureLoader,
  url: string,
  repeatX = 1,
  repeatY = 1,
  srgb = true,
): THREE.Texture {
  const tex = loader.load(url);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = 8;
  return tex;
}

export class EmberCityEngine {
  private container: HTMLElement;
  private cb: EngineCallbacks;

  private renderer!: THREE.WebGPURenderer;
  private pipeline!: THREE.RenderPipeline;
  private cathPipeline: THREE.RenderPipeline | null = null;
  private distPipeline: THREE.RenderPipeline | null = null;
  private subPipeline: THREE.RenderPipeline | null = null;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;

  private activeScene: ActiveScene = 'apartment';
  private cathedral: CathedralScene | null = null;
  private district: DistrictScene | null = null;
  private substation: SubstationScene | null = null;
  private loadingScene: ActiveScene | null = null;
  private loadingLabel = '';
  private loadingPct = 0;
  private loadingStartMs = 0;
  private loadingTimer: number | null = null;
  private lastLoadMetrics: { scene: ActiveScene; totalMs: number; loadMs: number; compileMs: number; warmupRenderMs: number } | null = null;
  private transitionBanner: string | null = null;
  private toast: string | null = null;
  private toastTimer: number | null = null;
  private quality: QualityPreset = 'high';

  // Phase 4 Game State Systems
  private store = new GameStore();
  private aptUpgrades = new ApartmentUpgrades();
  private carriedView = new CarriedItemView();
  private terminalOpen = false;
  private terminalInitialTab: 'quests' | 'messages' = 'messages';
  private sealInspectOpen = false;
  private breakerModal: BreakerModalState | null = null;
  private aptSealGroup: THREE.Group | null = null;
  private aptSealGlowMat: THREE.MeshBasicNodeMaterial | null = null;
  private mapOpen = false;
  private pauseOpen = false;
  private blackBoxOpen = false;
  private collectedCard: CollectibleId | null = null;
  private endingOpen = false;
  private activeDialogueMap: Record<string, DialogueLine> | null = null;
  private activeDialogueId: string | null = null;
  private activeDialogueNpc: NPCId | null = null;
  private barkIdx = 0;
  private introTimer = -1;
  private introGridDipped = false;
  private climaxCutsceneTimer = -1;
  private skywalkGazeTimer = -1;
  private endingTimer: number | null = null;
  private restoration: { event: string; label: string; t: number; dur: number } | null = null;
  private subPlayerPos = new THREE.Vector3(0, 1.68, 5.2);
  private subHUD: SubstationHUDState | null = null;
  private subPrompt: string | null = null;
  private saveSyncTimer = 0;
  private hasEnteredGame = false;
  private tmpProj = new THREE.Vector3();
  private tmpOffset = new THREE.Vector3();
  private tmpFwd = new THREE.Vector3();
  private tmpV0 = new THREE.Vector3();
  private tmpV1 = new THREE.Vector3();
  private tmpL0 = new THREE.Vector3();
  private tmpL1 = new THREE.Vector3();
  private tmpLook = new THREE.Vector3();
  private shadowFrameCounter = 0;
  private aptMoonLight: THREE.DirectionalLight | null = null;

  private cathPlayerPos = new THREE.Vector3(0, 1.72, 56.0);
  private cathSavedPos = new THREE.Vector3(0, 1.72, 56.0);
  private cathSavedYaw = 0;
  private cathSavedPitch = 0;
  private cathSeated = false;
  private cathTargetPos = new THREE.Vector3();

  private distPlayerPos = new THREE.Vector3(0, 1.78, 60.4);
  private distSavedPos = new THREE.Vector3(0, 1.78, 60.4);
  private distSavedYaw = 0;
  private distSavedPitch = 0;
  private distSeated = false;
  private distTargetPos = new THREE.Vector3();
  private distHasVisited = false;
  private cathHasVisited = false;

  private physics = new PhysicsWorld();
  private audio = new AudioEngine();
  private city!: CityHandles;
  private rainGlassUniform: { value: number } | null = null;

  private vinylDisc: THREE.Object3D | null = null;
  private mainLights: THREE.Light[] = [];
  private coveMaterials: THREE.MeshStandardNodeMaterial[] = [];
  private candleLight: THREE.PointLight | null = null;

  private lightsOn = true;
  private seated = false;
  private rainLevel = 1.0;
  private pointerLocked = false;
  private isDragging = false;
  private dragStartX = 0;
  private dragStartY = 0;
  private dragMoved = false;
  private lastDragX = 0;
  private lastDragY = 0;
  private lockWarmupEvents = 0;
  private lockWarmupUntil = 0;
  private manualCameraOverride = false;

  // Player orientation & movement
  private yaw = 0.08;
  private pitch = -0.05;
  private playerPos = new THREE.Vector3(...ROOM.spawnPos);
  private savedStandingPos = new THREE.Vector3(...ROOM.spawnPos);
  private savedStandingYaw = 0.08;
  private savedStandingPitch = -0.05;
  private keys = new Set<string>();
  private stepDist = 0;

  private animId = 0;
  private lastTime = 0;
  private elapsed = 0;
  private fpsSamples: number[] = [];
  private currentFps = 60;
  private uiTickTimer = 0;
  private disposed = false;

  // Reusable camera smooth target
  private targetPos = new THREE.Vector3();
  private targetLook = new THREE.Vector3();

  constructor(container: HTMLElement, cb: EngineCallbacks = {}) {
    this.container = container;
    this.cb = cb;
  }

  async init(): Promise<void> {
    this.cb.onLoadProgress?.('初始化 WebGPU 渲染管线…', 8);

    this.renderer = new THREE.WebGPURenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.applyRendererScale('high');
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.AgXToneMapping;
    this.renderer.toneMappingExposure = 0.90;
    this.container.appendChild(this.renderer.domElement);

    await this.renderer.init();

    const backendObj = (this.renderer as unknown as { backend?: { isWebGPUBackend?: boolean } }).backend;
    const backendName = backendObj?.isWebGPUBackend ? 'WebGPU' : 'WebGL2 Fallback';

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x060c1c);
    this.scene.fog = new THREE.FogExp2(0x0c162c, 0.0034);

    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera = new THREE.PerspectiveCamera(54, w / h, 0.1, 700);
    this.camera.rotation.order = 'YXZ';
    this.camera.position.set(...ROOM.spawnPos);
    this.lookAtPoint(new THREE.Vector3(...ROOM.spawnLookTarget));

    // Load HDRI IBL environment
    this.cb.onLoadProgress?.('烘焙夜空环境光照…', 18);
    try {
      const hdrLoader = new HDRLoader();
      const hdrTex = await hdrLoader.loadAsync('/textures/hdri/rooftop_night_2k.hdr');
      hdrTex.mapping = THREE.EquirectangularReflectionMapping;
      const pmrem = new THREE.PMREMGenerator(this.renderer);
      const envRT = pmrem.fromEquirectangular(hdrTex);
      this.scene.environment = envRT.texture;
      this.scene.environmentIntensity = 0.16;
      hdrTex.dispose();
      pmrem.dispose();
    } catch {
      this.scene.environmentIntensity = 0.12;
    }

    // Build exterior city & TSL sky + rain
    this.cb.onLoadProgress?.('生成雨夜都市与大气雾效…', 30);
    this.city = buildCity();
    this.scene.add(this.city.group);

    // Build lighting hierarchy
    this.setupLighting();

    // Load Blender-crafted GLBs
    this.cb.onLoadProgress?.('加载 Blender 精雕建筑与家具资产…', 46);
    const gltfLoader = new GLTFLoader();
    const texLoader = new THREE.TextureLoader();

    const [aptGltf, furnGltf, cathGltf] = await Promise.all([
      gltfLoader.loadAsync('/models/apartment_shell.glb'),
      gltfLoader.loadAsync('/models/hero_furniture.glb'),
      gltfLoader.loadAsync('/models/gothic_cathedral.glb'),
    ]);

    this.upgradeApartmentMaterials(aptGltf.scene, texLoader);
    setShadows(aptGltf.scene, true, true);
    this.scene.add(aptGltf.scene);

    this.upgradeFurnitureMaterials(furnGltf.scene, texLoader);
    setShadows(furnGltf.scene, true, true);
    this.scene.add(furnGltf.scene);

    // Cathedral silhouette placement + glowing materials
    this.upgradeCathedralMaterials(cathGltf.scene);
    this.city.setCathedralRoot(cathGltf.scene);

    // Add woven rugs, custom framed artworks & live candle flame
    this.addBespokeDecor();
    this.scene.add(this.aptUpgrades.group);
    this.aptUpgrades.sync(
      this.store.state.upgrades,
      this.store.state.collectibles,
      this.store.state.flags.cathedralClimaxDone,
    );
    this.store.subscribe(() => {
      this.aptUpgrades.sync(
        this.store.state.upgrades,
        this.store.state.collectibles,
        this.store.state.flags.cathedralClimaxDone,
      );
      this.carriedView.setCargo(this.store.state.carrying);
      this.syncDistrictState();
      this.emitHUD();
    });

    // Load curated CC0 Poly Haven props (restyled to fit warm stylized palette!)
    this.cb.onLoadProgress?.('陈设绿植、茶具与生活藏品…', 70);
    await this.loadPolyHavenProps(gltfLoader);

    // Init Rapier physics world
    this.cb.onLoadProgress?.('初始化 Rapier 物理碰撞…', 84);
    await this.physics.init(...ROOM.spawnPos);

    // Setup modern Three.js r188 RenderPipeline (GTAO + restrained Bloom + subtle vignette/grade)
    this.cb.onLoadProgress?.('编译 TSL 后处理与预热 GPU 管线…', 92);
    this.setupPostProcessing();
    if (this.aptMoonLight) this.aptMoonLight.shadow.needsUpdate = true;
    await this.warmUpScenePipeline(this.scene, this.pipeline);

    // Wire events & automated inspection hook
    this.bindEvents();
    this.exposeAutomationAPI(backendName);

    this.cb.onLoadProgress?.('准备就绪', 100);
    this.cb.onReady?.(backendName);
    this.emitHUD();

    this.lastTime = performance.now();
    this.loop();
  }

  private setupLighting(): void {
    // 1. Subtle deep indigo nocturnal sky vs warm wood bounce fill
    const hemi = new THREE.HemisphereLight(0x3a5b94, 0x452c1b, 0.20);
    this.scene.add(hemi);

    // 2. Soft cool moonlight/city-sky directional rim casting delicate blue-tinted floor shadows
    const moonDir = new THREE.DirectionalLight(0x527dc4, 0.72);
    moonDir.position.set(-7.5, 9.5, -18.0);
    moonDir.castShadow = true;
    moonDir.shadow.mapSize.set(2048, 2048);
    moonDir.shadow.camera.near = 2;
    moonDir.shadow.camera.far = 42;
    moonDir.shadow.camera.left = -10;
    moonDir.shadow.camera.right = 10;
    moonDir.shadow.camera.top = 10;
    moonDir.shadow.camera.bottom = -10;
    moonDir.shadow.bias = -0.0005;
    moonDir.shadow.radius = 3.5;
    moonDir.shadow.autoUpdate = false;
    moonDir.shadow.needsUpdate = true;
    this.aptMoonLight = moonDir;
    this.scene.add(moonDir);

    // 3. Soft warm living-room hero pendant pool (toggled by L; NO 6-face cube shadow map!)
    const livingKey = new THREE.PointLight(PALETTE.warmPendant, 18.0, 14.5, 1.82);
    livingKey.position.set(0.20, 2.15, -1.05);
    livingKey.castShadow = false;
    this.scene.add(livingKey);
    this.mainLights.push(livingKey);

    // Main warm room fill (ceiling cove glow — toggled by L!)
    const roomFill = new THREE.PointLight(PALETTE.warmCove, 9.8, 15.0, 1.82);
    roomFill.position.set(0.0, 2.95, 1.35);
    this.scene.add(roomFill);
    this.mainLights.push(roomFill);

    // Kitchen warm linear pendant light (toggled by L!)
    const kitchenLight = new THREE.PointLight(PALETTE.warmPendant, 13.5, 11.5, 1.82);
    kitchenLight.position.set(3.68, 1.98, 1.48);
    this.scene.add(kitchenLight);
    this.mainLights.push(kitchenLight);

    // Bedroom soft ceiling warm pool (toggled by L!)
    const bedroomMain = new THREE.PointLight(PALETTE.warmCove, 8.2, 10.0, 1.82);
    bedroomMain.position.set(-4.2, 2.65, 2.1);
    this.scene.add(bedroomMain);
    this.mainLights.push(bedroomMain);

    // Always-ON intimate mood accent lights (survive when L turns main lights off!)
    const floorLampPt = new THREE.PointLight(PALETTE.warmLamp, 8.8, 8.8, 1.82);
    floorLampPt.position.set(0.78, 1.66, -0.25);
    this.scene.add(floorLampPt);

    const deskLampPt = new THREE.PointLight(PALETTE.warmLamp, 5.2, 5.8, 1.86);
    deskLampPt.position.set(-4.92, 1.22, -1.96);
    this.scene.add(deskLampPt);

    const audioGlow = new THREE.PointLight(0xff9f48, 4.2, 6.2, 1.86);
    audioGlow.position.set(5.12, 1.18, -0.82);
    this.scene.add(audioGlow);

    this.candleLight = new THREE.PointLight(PALETTE.warmCandle, 1.85, 3.6, 1.9);
    this.candleLight.position.set(-0.08, 0.62, -1.16);
    this.scene.add(this.candleLight);
  }

  private upgradeApartmentMaterials(root: THREE.Object3D, loader: THREE.TextureLoader): void {
    const oakMap = loadTex(loader, '/textures/wood_floor/diffuse.jpg', 1.4, 1.4, true);
    const oakRough = loadTex(loader, '/textures/wood_floor/rough.jpg', 1.4, 1.4, false);
    const oakNor = loadTex(loader, '/textures/wood_floor/nor_gl.jpg', 1.4, 1.4, false);

    const walnutMap = loadTex(loader, '/textures/american_walnut_veneer/diffuse.jpg', 1.5, 1.5, true);
    const walnutRough = loadTex(loader, '/textures/american_walnut_veneer/rough.jpg', 1.5, 1.5, false);
    const walnutNor = loadTex(loader, '/textures/american_walnut_veneer/nor_gl.jpg', 1.5, 1.5, false);

    const plasterMap = loadTex(loader, '/textures/beige_wall_001/diffuse.jpg', 1.4, 1.4, true);
    const plasterRough = loadTex(loader, '/textures/beige_wall_001/rough.jpg', 1.4, 1.4, false);
    const plasterNor = loadTex(loader, '/textures/beige_wall_001/nor_gl.jpg', 1.4, 1.4, false);

    const terrazzoMap = loadTex(loader, '/textures/terrazzo_tiles/diffuse.jpg', 1.4, 1.4, true);
    const terrazzoRough = loadTex(loader, '/textures/terrazzo_tiles/rough.jpg', 1.4, 1.4, false);
    const terrazzoNor = loadTex(loader, '/textures/terrazzo_tiles/nor_gl.jpg', 1.4, 1.4, false);

    const { mat: rainyGlassMat, uRainIntensity } = createRainyGlassMaterial();
    this.rainGlassUniform = uRainIntensity;
    const wetTerraceMat = createWetTerraceMaterial();

    const matRailGlass = new THREE.MeshPhysicalNodeMaterial({
      color: 0x6280ad,
      roughness: 0.08,
      metalness: 0.1,
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
      side: THREE.DoubleSide,
    });

    root.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh) return;
      const name = mesh.name || '';
      const origMat = mesh.material as THREE.MeshStandardMaterial;
      const matName = origMat?.name || '';

      if (name.startsWith('Glass_Panoramic_') || name === 'Glass_West_Side') {
        mesh.material = rainyGlassMat;
        mesh.castShadow = false;
        mesh.receiveShadow = false;
        return;
      }
      if (name.startsWith('Rail_Glass_')) {
        mesh.material = matRailGlass;
        mesh.castShadow = false;
        return;
      }
      if (name.startsWith('Faucet_Seg_') || name.startsWith('Faucet_J_')) {
        mesh.visible = false;
        return;
      }
      if (name === 'Exterior_Terrace_Deck') {
        mesh.material = wetTerraceMat;
        return;
      }

      if (matName.includes('Mat_OakFloor')) {
        const m = new THREE.MeshStandardNodeMaterial({
          map: oakMap,
          color: 0xb68d68, // Rich honey oak without excess red shift
          roughnessMap: oakRough,
          roughness: 0.56,
          normalMap: oakNor,
          normalScale: new THREE.Vector2(0.45, 0.45),
        });
        mesh.material = m;
      } else if (matName.includes('Mat_WalnutWarm')) {
        mesh.material = new THREE.MeshStandardNodeMaterial({
          map: walnutMap,
          color: 0xa67452,
          roughnessMap: walnutRough,
          roughness: 0.52,
          normalMap: walnutNor,
          normalScale: new THREE.Vector2(0.35, 0.35),
        });
      } else if (matName.includes('Mat_Walnut') || matName.includes('Mat_EntryDoor')) {
        mesh.material = new THREE.MeshStandardNodeMaterial({
          map: walnutMap,
          color: 0x7a5138,
          roughnessMap: walnutRough,
          roughness: 0.50,
          normalMap: walnutNor,
          normalScale: new THREE.Vector2(0.35, 0.35),
        });
      } else if (matName.includes('Mat_Plaster') || matName.includes('Mat_Ceiling')) {
        mesh.material = new THREE.MeshStandardNodeMaterial({
          map: plasterMap,
          color: matName.includes('Ceiling') ? 0xd2c3b0 : 0xe5d8c8,
          roughnessMap: plasterRough,
          roughness: 0.92,
          normalMap: plasterNor,
          normalScale: new THREE.Vector2(0.22, 0.22),
        });
      } else if (matName.includes('Mat_Terrazzo')) {
        mesh.material = new THREE.MeshStandardNodeMaterial({
          map: terrazzoMap,
          color: 0xe6ddd0,
          roughness: 0.78,
          metalness: 0.0,
          normalMap: terrazzoNor,
          normalScale: new THREE.Vector2(0.18, 0.18),
        });
      } else if (matName.includes('Mat_CoveLED')) {
        const cm = new THREE.MeshStandardNodeMaterial({
          color: 0xffd7a1,
          emissive: 0xffb866,
          emissiveIntensity: 2.2,
          roughness: 0.3,
        });
        mesh.material = cm;
        if (name.startsWith('Cove_') || name.startsWith('Kitchen_ShelfLED')) {
          this.coveMaterials.push(cm);
        }
      }
    });
  }

  private upgradeFurnitureMaterials(root: THREE.Object3D, loader: THREE.TextureLoader): void {
    const walnutMap = loadTex(loader, '/textures/american_walnut_veneer/diffuse.jpg', 1.2, 1.2, true);
    const walnutRough = loadTex(loader, '/textures/american_walnut_veneer/rough.jpg', 1.2, 1.2, false);
    const fabRough = loadTex(loader, '/textures/fabric_pattern_05/rough.jpg', 2.4, 2.4, false);
    const fabNor = loadTex(loader, '/textures/fabric_pattern_05/nor_gl.jpg', 2.4, 2.4, false);
    const monitorTex = createMonitorTexture();

    root.traverse((obj) => {
      if (obj.name === 'Vinyl_Disc' || obj.name === 'Vinyl_Label') {
        if (!this.vinylDisc && obj.name === 'Vinyl_Disc') {
          this.vinylDisc = obj;
        }
      }

      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh) return;
      const origMat = mesh.material as THREE.MeshStandardMaterial;
      const matName = origMat?.name || '';

      if (matName.includes('Mat_LinenShade')) {
        mesh.material = new THREE.MeshPhysicalNodeMaterial({
          color: 0xc9bca9,
          roughnessMap: fabRough,
          roughness: 0.94,
          normalMap: fabNor,
          normalScale: new THREE.Vector2(0.32, 0.32),
          sheen: 0.45,
          sheenRoughness: 0.72,
          sheenColor: new THREE.Color(0xf2e6d5),
        });
      } else if (matName.includes('Mat_Linen')) {
        mesh.material = new THREE.MeshPhysicalNodeMaterial({
          color: 0xe3d9ca,
          roughnessMap: fabRough,
          roughness: 0.92,
          normalMap: fabNor,
          normalScale: new THREE.Vector2(0.34, 0.34),
          sheen: 0.55,
          sheenRoughness: 0.68,
          sheenColor: new THREE.Color(0xfff2e0),
        });
      } else if (matName.includes('Mat_Terracotta')) {
        mesh.material = new THREE.MeshPhysicalNodeMaterial({
          color: 0xbd5e3c,
          roughnessMap: fabRough,
          roughness: 0.90,
          normalMap: fabNor,
          normalScale: new THREE.Vector2(0.4, 0.4),
          sheen: 0.58,
          sheenColor: new THREE.Color(0xe69570),
        });
      } else if (matName.includes('Mat_AmberFabric')) {
        mesh.material = new THREE.MeshPhysicalNodeMaterial({
          color: 0xd18f3d,
          roughness: 0.90,
          sheen: 0.5,
          normalMap: fabNor,
          normalScale: new THREE.Vector2(0.35, 0.35),
        });
      } else if (matName.includes('Mat_SageFabric')) {
        mesh.material = new THREE.MeshPhysicalNodeMaterial({
          color: 0x4f7872,
          roughness: 0.90,
          sheen: 0.5,
          normalMap: fabNor,
          normalScale: new THREE.Vector2(0.35, 0.35),
        });
      } else if (matName.includes('Mat_WalnutWarm')) {
        mesh.material = new THREE.MeshStandardNodeMaterial({
          map: walnutMap,
          color: 0xa47250,
          roughnessMap: walnutRough,
          roughness: 0.48,
        });
      } else if (matName.includes('Mat_Walnut')) {
        mesh.material = new THREE.MeshStandardNodeMaterial({
          map: walnutMap,
          color: 0x724c34,
          roughnessMap: walnutRough,
          roughness: 0.46,
        });
      } else if (matName.includes('Mat_MonitorScreen')) {
        // Assign curved panoramic UVs seamlessly across the 10 segmented screen tiles
        const match = mesh.name.match(/Monitor_Screen_(\d+)/);
        const idx = match ? parseInt(match[1], 10) : 0;
        const u0 = idx / 10;
        const u1 = (idx + 1) / 10;
        const uvAttr = mesh.geometry.attributes.uv as THREE.BufferAttribute;
        const posAttr = mesh.geometry.attributes.position as THREE.BufferAttribute;
        if (uvAttr && posAttr) {
          let minZ = Infinity, maxZ = -Infinity, minY = Infinity, maxY = -Infinity;
          for (let i = 0; i < posAttr.count; i++) {
            minZ = Math.min(minZ, posAttr.getZ(i));
            maxZ = Math.max(maxZ, posAttr.getZ(i));
            minY = Math.min(minY, posAttr.getY(i));
            maxY = Math.max(maxY, posAttr.getY(i));
          }
          for (let i = 0; i < posAttr.count; i++) {
            const tz = maxZ > minZ ? (posAttr.getZ(i) - minZ) / (maxZ - minZ) : 0.5;
            const ty = maxY > minY ? (posAttr.getY(i) - minY) / (maxY - minY) : 0.5;
            uvAttr.setXY(i, THREE.MathUtils.lerp(u0, u1, 1 - tz), ty);
          }
          uvAttr.needsUpdate = true;
        }
        mesh.material = new THREE.MeshBasicNodeMaterial({
          map: monitorTex,
          toneMapped: false,
        });
      } else if (matName.includes('Mat_LeatherWarm')) {
        mesh.material = new THREE.MeshPhysicalNodeMaterial({
          color: 0x8f5638,
          roughness: 0.84,
          metalness: 0.0,
          sheen: 0.25,
          sheenColor: new THREE.Color(0xc9926d),
        });
      } else if (matName.includes('Mat_LampShade')) {
        const sm = new THREE.MeshStandardNodeMaterial({
          color: 0xffe8c6,
          emissive: 0xffc478,
          emissiveIntensity: 1.55,
          roughness: 0.85,
        });
        mesh.material = sm;
        if (mesh.name.includes('Pendant_') || mesh.name.includes('KitchenPend_')) {
          this.coveMaterials.push(sm);
        }
      }
    });
  }

  private upgradeCathedralMaterials(root: THREE.Object3D): void {
    root.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh) return;
      mesh.castShadow = false;
      mesh.receiveShadow = false;
      const matName = (mesh.material as THREE.MeshStandardMaterial)?.name || '';
      if (matName.includes('GlassRose') || matName.includes('Cathedral_RoseGlow')) {
        mesh.material = new THREE.MeshBasicNodeMaterial({
          color: new THREE.Color(PALETTE.cathedralGlow).multiplyScalar(2.8),
          fog: false,
        });
      } else if (matName.includes('GlassWarm') || matName.includes('GlassApse') || matName.includes('GlowWarm') || matName.includes('Cathedral_LancetGlow')) {
        mesh.material = new THREE.MeshBasicNodeMaterial({
          color: new THREE.Color(PALETTE.cathedralGlow).multiplyScalar(1.85),
          fog: false,
        });
      } else if (matName.includes('Cathedral_CrownGlow')) {
        mesh.material = new THREE.MeshBasicNodeMaterial({
          color: new THREE.Color(0xb4d4ff).multiplyScalar(2.2),
          fog: false,
        });
      } else if (matName.includes('Gold') || matName.includes('Ivory')) {
        mesh.material = new THREE.MeshStandardNodeMaterial({
          color: 0x9b8668,
          emissive: 0x523e28,
          emissiveIntensity: 0.55,
          roughness: 0.72,
          metalness: 0.15,
        });
      } else if (matName.includes('RoofSlate')) {
        mesh.material = new THREE.MeshStandardNodeMaterial({
          color: 0x1f2d48,
          emissive: 0x0e182e,
          emissiveIntensity: 0.3,
          roughness: 0.80,
          metalness: 0.12,
        });
      } else {
        mesh.material = new THREE.MeshStandardNodeMaterial({
          color: 0x524b46,
          emissive: 0x2e251d,
          emissiveIntensity: 0.45,
          roughness: 0.84,
          metalness: 0.08,
        });
      }
    });
  }

  private addBespokeDecor(): void {
    // 1. Living Room Woven Geometric Rug
    const livingRugTex = createRugTexture('living');
    const livingRug = new THREE.Mesh(
      new THREE.BoxGeometry(3.80, 0.016, 2.95),
      new THREE.MeshStandardNodeMaterial({ map: livingRugTex, roughness: 0.96 }),
    );
    livingRug.position.set(0.05, 0.008, -0.58);
    livingRug.receiveShadow = true;
    this.scene.add(livingRug);

    // 2. Bedroom Platform Rug
    const bedRugTex = createRugTexture('bedroom');
    const bedRug = new THREE.Mesh(
      new THREE.BoxGeometry(2.60, 0.014, 2.40),
      new THREE.MeshStandardNodeMaterial({ map: bedRugTex, roughness: 0.96 }),
    );
    bedRug.position.set(-4.15, ROOM.bedroomPlatformH + 0.008, 2.20);
    bedRug.receiveShadow = true;
    this.scene.add(bedRug);

    // 3. Framed Minimalist Artworks (Journey / ABZU inspired custom digital paintings!)
    const frameMat = new THREE.MeshStandardNodeMaterial({ color: 0x4b301f, roughness: 0.45 });
    const addFramedArt = (
      tex: THREE.Texture,
      w: number,
      h: number,
      pos: [number, number, number],
      rotY: number,
    ) => {
      const grp = new THREE.Group();
      const back = new THREE.Mesh(new THREE.BoxGeometry(w + 0.06, h + 0.06, 0.032), frameMat);
      const canvas = new THREE.Mesh(
        new THREE.PlaneGeometry(w, h),
        new THREE.MeshStandardNodeMaterial({ map: tex, roughness: 0.65 }),
      );
      canvas.position.z = 0.018;
      grp.add(back, canvas);
      grp.position.set(...pos);
      grp.rotation.y = rotY;
      setShadows(grp, true, true);
      this.scene.add(grp);
    };

    // Above Vinyl Credenza (East wall alcove)
    addFramedArt(createArtworkDesertBeacon(), 0.72, 0.90, [5.69, 1.38, -1.15], -Math.PI / 2);
    // Above Bed Headboard (West wall)
    addFramedArt(createArtworkMoonrise(), 1.24, 0.80, [-5.68, 1.72, 2.20], Math.PI / 2);
    // Entry Foyer South Wall (left of door)
    addFramedArt(createArtworkIndigoTemple(), 0.92, 0.68, [-0.88, 1.62, 3.74], Math.PI);
    // Kitchen South Wall balance print (beside teal fridge!)
    addFramedArt(createArtworkIndigoTemple(), 0.96, 0.66, [3.62, 1.62, 3.74], Math.PI);

    // Silky continuous brushed-brass gooseneck faucet replacing segmented curve
    const faucetCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(3.25, 0.96, 1.58),
      new THREE.Vector3(3.25, 1.20, 1.58),
      new THREE.Vector3(3.25, 1.28, 1.49),
      new THREE.Vector3(3.25, 1.20, 1.39),
      new THREE.Vector3(3.25, 1.15, 1.39),
    ]);
    const smoothFaucet = new THREE.Mesh(
      new THREE.TubeGeometry(faucetCurve, 32, 0.0115, 16, false),
      new THREE.MeshStandardNodeMaterial({ color: PALETTE.brass, metalness: 0.88, roughness: 0.28 }),
    );
    smoothFaucet.castShadow = true;
    this.scene.add(smoothFaucet);

    // 4. Flickering Candle on Coffee Table (TSL animated flame, clean spacing!)
    const flame = new THREE.Mesh(
      new THREE.ConeGeometry(0.014, 0.05, 10),
      createCandleFlameMaterial(),
    );
    flame.position.set(-0.08, 0.56, -1.16);
    this.scene.add(flame);
    const wax = new THREE.Mesh(
      new THREE.CylinderGeometry(0.022, 0.022, 0.085, 16),
      new THREE.MeshStandardNodeMaterial({ color: 0xf4ead8, roughness: 0.68 }),
    );
    wax.position.set(-0.08, 0.492, -1.16);
    this.scene.add(wax);

    // 5. Physical 03:14 torn tamper-seal evidence slip right on the apartment study desk!
    const sealGrp = new THREE.Group();
    sealGrp.position.set(-4.62, 0.778, -1.12);
    const paper = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 0.012, 0.22),
      new THREE.MeshStandardNodeMaterial({ color: 0xdfd0b4, roughness: 0.85 }),
    );
    const waxBand = new THREE.Mesh(
      new THREE.BoxGeometry(0.165, 0.018, 0.055),
      new THREE.MeshStandardNodeMaterial({ color: 0x8f3a2e, roughness: 0.62 }),
    );
    waxBand.position.set(0, 0.008, 0.015);
    this.aptSealGlowMat = new THREE.MeshBasicNodeMaterial({
      color: new THREE.Color(0xffc268).multiplyScalar(1.9),
      transparent: true,
      opacity: 0.78,
    });
    const sealHalo = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.008, 6, 20), this.aptSealGlowMat);
    sealHalo.rotation.x = Math.PI * 0.5;
    sealHalo.position.y = 0.01;
    const sealPt = new THREE.PointLight(0xffb858, 1.4, 2.8, 1.9);
    sealPt.position.set(0, 0.22, 0);
    sealGrp.add(paper, waxBand, sealHalo, sealPt);
    sealGrp.rotation.y = 0.26;
    this.aptSealGroup = sealGrp;
    this.scene.add(sealGrp);
  }

  private async loadPolyHavenProps(loader: GLTFLoader): Promise<void> {
    interface PropSpec {
      id: string;
      pos: [number, number, number];
      targetHeight: number;
      rotY?: number;
      tint?: number;
    }

    const specs: PropSpec[] = [
      // Designer Accent Lounge Chair & Side Table framing living room bay (clean separation!)
      { id: 'mid_century_lounge_chair', pos: [1.88, 0.0, -2.02], targetHeight: 0.78, rotY: -2.28 },
      { id: 'coffee_table_round_01', pos: [2.48, 0.0, -1.62], targetHeight: 0.48, rotY: 0.4 },
      { id: 'ceramic_vase_01', pos: [2.48, 0.48, -1.62], targetHeight: 0.23 },

      // Lush organic potted plants framing panoramic bay & corners!
      { id: 'potted_plant_01', pos: [3.62, 0.0, -2.62], targetHeight: 1.48, rotY: 0.8 },
      { id: 'potted_plant_02', pos: [-3.18, 0.0, -2.92], targetHeight: 1.24, rotY: -0.6 },
      { id: 'potted_plant_04', pos: [-1.92, 0.36, -3.56], targetHeight: 0.42, rotY: 0.2 },
      { id: 'fern_02', pos: [5.52, 2.04, 2.48], targetHeight: 0.38 },
      { id: 'potted_plant_04', pos: [-5.30, 0.20, 0.56], targetHeight: 0.72, rotY: 1.1, tint: 0xd0a48a },

      // Coffee table lived-in storytelling props (sized neatly inside brass tray!)
      { id: 'tea_set_01', pos: [0.30, 0.432, -1.03], targetHeight: 0.095, rotY: -0.35 },
      { id: 'throw_pillows_01', pos: [0.88, 0.36, -3.54], targetHeight: 0.28, rotY: 0.35 },

      // Window sill brass vase accent
      { id: 'brass_vase_02', pos: [1.85, 0.36, -3.55], targetHeight: 0.34 },

      // Designer desk articulated lamp (shifted clean left of speaker!)
      { id: 'desk_lamp_arm_01', pos: [-5.14, 0.764, -2.02], targetHeight: 0.46, rotY: 1.15 },

      // Listening nook & hollow bookcase shelves (-Math.PI/2 flips gold leather book spines toward room!)
      { id: 'ceramic_vase_02', pos: [5.38, 0.735, -0.58], targetHeight: 0.23 },
      { id: 'ceramic_vase_03', pos: [5.54, 1.98, -1.55], targetHeight: 0.22 },
      { id: 'Camera_01', pos: [5.50, 1.98, -0.82], targetHeight: 0.14, rotY: -1.42 },
      { id: 'book_encyclopedia_set_01', pos: [5.56, 0.96, -0.12], targetHeight: 0.24, rotY: -Math.PI / 2 },
      { id: 'book_encyclopedia_set_01', pos: [5.56, 1.42, -0.12], targetHeight: 0.24, rotY: -Math.PI / 2 },
      { id: 'book_encyclopedia_set_01', pos: [5.56, 1.90, -0.12], targetHeight: 0.24, rotY: -Math.PI / 2 },
      { id: 'book_encyclopedia_set_01', pos: [5.56, 0.96, -2.18], targetHeight: 0.24, rotY: -Math.PI / 2 },
      { id: 'book_encyclopedia_set_01', pos: [5.56, 1.42, -2.18], targetHeight: 0.24, rotY: -Math.PI / 2 },
      { id: 'book_encyclopedia_set_01', pos: [5.56, 2.38, -2.18], targetHeight: 0.24, rotY: -Math.PI / 2 },
      { id: 'book_encyclopedia_set_01', pos: [5.56, 2.44, -1.15], targetHeight: 0.23, rotY: -Math.PI / 2 },

      // Bedroom nightstand alarm clock & vase
      { id: 'alarm_clock_01', pos: [-5.22, 0.71, 1.08], targetHeight: 0.125, rotY: 1.2 },
      { id: 'ceramic_vase_02', pos: [-5.24, 0.71, 3.32], targetHeight: 0.18 },

      // Kitchen countertop kettle & shelf ceramics
      { id: 'vintage_electric_kettle', pos: [5.38, 0.916, 1.98], targetHeight: 0.24, rotY: -1.75 },
      { id: 'ceramic_vase_01', pos: [5.54, 1.605, 1.72], targetHeight: 0.20 },
      { id: 'ceramic_vase_03', pos: [5.54, 1.605, 2.28], targetHeight: 0.17 },
    ];

    const cache = new Map<string, THREE.Group>();
    const uniqueIds = [...new Set(specs.map((s) => s.id))];
    await Promise.all(
      uniqueIds.map(async (id) => {
        try {
          const gltf = await loader.loadAsync(`/models/polyhaven/${id}/${id}_1k.gltf`);
          cache.set(id, gltf.scene);
        } catch (err) {
          console.warn(`Poly Haven prop skipped: ${id}`, err);
        }
      }),
    );

    for (const spec of specs) {
      const base = cache.get(spec.id);
      if (!base) continue;
      const inst = base.clone(true);
      inst.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(inst);
      const size = new THREE.Vector3();
      box.getSize(size);
      // Also trim oversized book sets to fit neatly inside 0.50m bookcase shelf bays!
      const isBook = spec.id === 'book_encyclopedia_set_01';
      if (size.y > 0.001) {
        const s = spec.targetHeight / size.y;
        inst.scale.set(isBook ? s * 0.62 : s, s, isBook ? s * 0.62 : s);
      }
      inst.rotation.y = spec.rotY ?? 0;
      inst.position.set(spec.pos[0], spec.pos[1], spec.pos[2]);
      groundObjectToY(inst, spec.pos[1]);

      // Subtle artistic unification: soften harsh specular roughness & skip shadow casting on tiny props!
      const isTiny = /vase|book_|tea_set|alarm_clock|kettle|Camera_01|fern_02/.test(spec.id);
      inst.traverse((c) => {
        const m = c as THREE.Mesh;
        if (m.isMesh) {
          m.castShadow = !isTiny;
          m.receiveShadow = true;
          const mats = Array.isArray(m.material) ? m.material : [m.material];
          mats.forEach((mat) => {
            const sm = mat as THREE.MeshStandardMaterial;
            if (sm && typeof sm.roughness === 'number') {
              sm.roughness = Math.max(0.32, sm.roughness);
              if (spec.tint) sm.color?.multiply(new THREE.Color(spec.tint));
            }
          });
        }
      });
      this.scene.add(inst);
    }
  }

  private setupPostProcessing(): void {
    this.pipeline = new THREE.RenderPipeline(this.renderer);

    // Pre-pass for normals + depth for crisp GTAO contact shadows
    const prePass = pass(this.scene, this.camera);
    prePass.transparent = false;
    prePass.setMRT(mrt({ output: normalView }));
    const preNormal = prePass.getTextureNode();
    const preDepth = prePass.getTextureNode('depth');

    const scenePass = pass(this.scene, this.camera);
    const aoPass = ao(preDepth, preNormal, this.camera);
    aoPass.resolutionScale = 0.5;
    aoPass.radius.value = 0.34;
    const aoTex = aoPass.getTextureNode();
    scenePass.contextNode = builtinAOContext(mix(float(1.0), aoTex.sample(screenUV).r, float(0.68)));

    const beauty = scenePass.getTextureNode();
    // Restrained cinematic bloom ONLY on emissive highlights (bulbs, candle, cathedral rose, sky-signs!)
    const bloomPass = bloom(beauty, 0.28, 0.44, 0.95);
    const combined = beauty.add(bloomPass);

    // Subtle poetic vignette + rich moody midnight balance
    const vDist = length(screenUV.sub(0.5).mul(vec3(1.22, 1.04, 0.0).xy));
    const vig = smoothstep(0.92, 0.28, vDist).mul(0.24).add(0.76);
    const graded = clamp(combined.rgb.mul(vig), 0.0, 12.0);
    this.pipeline.outputNode = vec4(graded, 1.0);
  }

  private bindEvents(): void {
    const dom = this.renderer.domElement;
    window.addEventListener('resize', this.onResize);
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('mousemove', this.onMouseMove);
    window.addEventListener('mouseup', this.onMouseUp);
    window.addEventListener('blur', this.onWindowBlur);
    document.addEventListener('visibilitychange', this.onVisibilityChange);
    dom.addEventListener('mousedown', this.onCanvasMouseDown);
    dom.addEventListener('click', this.onCanvasClick);
    document.addEventListener('pointerlockchange', this.onPointerLockChange);
    document.addEventListener('pointerlockerror', this.onPointerLockError);
  }

  private isLookBlocked(): boolean {
    return (
      this.manualCameraOverride ||
      this.introTimer >= 0 ||
      this.terminalOpen ||
      this.sealInspectOpen ||
      Boolean(this.breakerModal) ||
      this.mapOpen ||
      this.pauseOpen ||
      this.blackBoxOpen ||
      Boolean(this.collectedCard) ||
      this.endingOpen ||
      this.activeDialogueId !== null
    );
  }

  private onWindowBlur = (): void => {
    this.isDragging = false;
    this.dragMoved = false;
    this.keys.clear();
  };

  private onVisibilityChange = (): void => {
    if (document.hidden) this.onWindowBlur();
  };

  private onCanvasMouseDown = (e: MouseEvent): void => {
    if (e.button !== 0 && e.button !== 2) return;
    if (this.isLookBlocked()) {
      this.isDragging = false;
      return;
    }
    this.isDragging = true;
    this.dragMoved = false;
    this.dragStartX = e.clientX;
    this.dragStartY = e.clientY;
    this.lastDragX = e.clientX;
    this.lastDragY = e.clientY;
  };

  private onMouseUp = (): void => {
    this.isDragging = false;
  };

  private onCanvasClick = (): void => {
    if (this.isLookBlocked()) return;
    // Avoid jumping straight into PointerLock at the tail end of a drag-to-look swipe!
    if (this.dragMoved) {
      this.dragMoved = false;
      return;
    }
    this.manualCameraOverride = false;
    this.requestLockSafe();
    this.audio.unlock().catch(() => {});
  };

  private requestLockSafe(): void {
    const dom = this.renderer.domElement;
    if (document.pointerLockElement === dom) return;
    try {
      // Request raw unadjusted mouse movement so Windows DPI scaling / Enhance Pointer Precision
      // cannot cause sudden PointerLock camera jumps or drift!
      const req = (dom as HTMLElement & {
        requestPointerLock: (opts?: { unadjustedMovement?: boolean }) => Promise<void> | void;
      }).requestPointerLock({ unadjustedMovement: true });
      if (req && typeof req.catch === 'function') {
        req.catch(() => {
          try {
            const fallback = dom.requestPointerLock() as unknown as Promise<void> | undefined;
            if (fallback && typeof fallback.catch === 'function') fallback.catch(() => {});
          } catch {
            // Fallback drag-to-look remains active
          }
        });
      }
    } catch {
      try {
        const fallback = dom.requestPointerLock() as unknown as Promise<void> | undefined;
        if (fallback && typeof fallback.catch === 'function') fallback.catch(() => {});
      } catch {
        // Fallback drag-to-look remains active
      }
    }
  }

  private onPointerLockError = (): void => {
    this.pointerLocked = false;
    this.emitHUD();
  };

  private applyRendererScale(q: QualityPreset): void {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    const dpr = window.devicePixelRatio || 1;
    // Prevent accidental 4K rendering on 1440p laptops with Windows 125–150% DPI scaling!
    const maxDpr = w >= 1920 ? 1.0 : Math.min(dpr, 1.5);
    const userScale = THREE.MathUtils.clamp(this.store.state.settings.renderScale || 1.0, 0.65, 1.0);
    const presetScale = q === 'high' ? 1.0 : q === 'medium' ? 0.85 : 0.72;
    const pr = Math.min(dpr, maxDpr) * Math.min(userScale, presetScale === 1.0 ? userScale : presetScale);
    this.renderer.setPixelRatio(Math.max(0.60, pr));
    this.renderer.setSize(w, h);
  }

  private applyAudioVolumes(): void {
    const mv = this.store.state.settings.masterVolume ?? 0.85;
    const mu = this.store.state.settings.musicVolume ?? 0.72;
    this.audio.setVolumes(mv, mu);
    this.district?.audio.setVolumes(mv, mu);
    this.cathedral?.audio.setVolumes(mv, mu);
    this.substation?.setVolumes(mv, mu);
  }

  private nextFrame(): Promise<void> {
    return new Promise((resolve) => requestAnimationFrame(() => resolve()));
  }

  private async warmUpScenePipeline(
    targetScene: THREE.Scene,
    targetPipeline: THREE.RenderPipeline | null,
    labelPrefix?: string,
  ): Promise<{ compileMs: number; warmupRenderMs: number }> {
    if (!targetPipeline) return { compileMs: 0, warmupRenderMs: 0 };
    const savedCull = new Map<THREE.Object3D, boolean>();
    targetScene.traverse((obj) => {
      const m = obj as THREE.Mesh;
      if (m.isMesh && m.visible) {
        savedCull.set(m, m.frustumCulled);
        m.frustumCulled = false;
      }
    });
    let compileMs = 0;
    let warmupRenderMs = 0;
    try {
      if (labelPrefix) {
        this.loadingLabel = `${labelPrefix} · 编译着色器管线…`;
        this.loadingPct = 94;
        this.emitHUD();
        await this.nextFrame();
      }
      const tc0 = performance.now();
      await this.renderer.compileAsync(targetScene, this.camera);
      compileMs = Math.round(performance.now() - tc0);
    } catch {
      // Fallback: rendering directly below still compiles WGSL pipelines & uploads GPU resources!
    }
    try {
      if (labelPrefix) {
        this.loadingLabel = `${labelPrefix} · 预热首帧材质与光影…`;
        this.loadingPct = 97;
        this.emitHUD();
        await this.nextFrame();
      }
      const tr0 = performance.now();
      // Single full un-culled pass uploads geometry/textures & warms pipelines in ~half the wait!
      targetPipeline.render();
      warmupRenderMs = Math.round(performance.now() - tr0);
    } catch {
      // Ignore transient init errors
    } finally {
      savedCull.forEach((orig, obj) => { obj.frustumCulled = orig; });
    }
    if (labelPrefix) {
      this.loadingLabel = `${labelPrefix} · 完成，正在进入…`;
      this.loadingPct = 99;
      this.emitHUD();
      await this.nextFrame();
    }
    return { compileMs, warmupRenderMs };
  }

  private onResize = (): void => {
    if (this.disposed) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.applyRendererScale(this.quality);
  };

  private onKeyDown = (e: KeyboardEvent): void => {
    this.keys.add(e.code);
    if (e.code === 'Tab') {
      e.preventDefault();
      if (this.introTimer >= 0) this.skipIntro();
      if (!this.pauseOpen && !this.activeDialogueId && !this.mapOpen && !this.sealInspectOpen && !this.breakerModal) this.toggleTerminal();
      return;
    }
    if (e.code === 'KeyM' && !this.activeDialogueId && !this.terminalOpen && !this.sealInspectOpen && !this.breakerModal && !this.pauseOpen && !this.blackBoxOpen && !this.collectedCard && !this.endingOpen) {
      e.preventDefault();
      if (this.introTimer >= 0) this.skipIntro();
      this.toggleMap();
      return;
    }
    if (e.code === 'Escape') {
      if (this.introTimer >= 0) { this.skipIntro(); return; }
      if (this.collectedCard) { this.collectedCard = null; this.emitHUD(); return; }
      if (this.blackBoxOpen) { this.blackBoxOpen = false; this.emitHUD(); return; }
      if (this.breakerModal) { this.breakerModal = null; this.emitHUD(); return; }
      if (this.sealInspectOpen) { this.sealInspectOpen = false; this.emitHUD(); return; }
      if (this.mapOpen) { this.toggleMap(false); return; }
      if (this.terminalOpen) { this.terminalOpen = false; this.emitHUD(); return; }
      if (this.activeDialogueId) { this.closeDialogue(); return; }
      if (this.endingOpen) { this.endingOpen = false; this.store.setPhase('freeroam'); this.emitHUD(); return; }
      if (this.activeScene === 'apartment' && this.seated) { this.toggleSit(); return; }
      if (this.activeScene === 'district' && this.distSeated) { this.toggleDistrictSit(); return; }
      if (this.activeScene === 'cathedral' && this.cathSeated) { this.toggleCathedralSit(); return; }
      this.togglePause();
      return;
    }
    if (this.terminalOpen || this.sealInspectOpen || this.breakerModal || this.mapOpen || this.pauseOpen || this.blackBoxOpen || this.collectedCard || this.endingOpen) return;
    if (this.introTimer >= 0 && (e.code === 'Space' || e.code === 'Enter')) {
      this.skipIntro();
      return;
    }
    if (e.code === 'Space') {
      e.preventDefault();
      if (!e.repeat && !this.manualCameraOverride && !this.activeDialogueId) {
        if (this.activeScene === 'apartment' && !this.seated) {
          this.physics.requestJump();
        } else if (this.activeScene === 'district' && !this.distSeated) {
          this.district?.physics.requestJump();
        } else if (this.activeScene === 'cathedral' && !this.cathSeated) {
          this.cathedral?.physics.requestJump();
        }
      }
      return;
    }
    if (e.code === 'KeyN') { this.toggleMusic(); return; }
    if (this.activeScene === 'apartment') {
      if (e.code === 'KeyL') this.toggleLights();
      if (e.code === 'KeyE') this.handleApartmentInteract();
      if (e.code === 'KeyR') this.cycleRain();
      if (e.code === 'KeyG') this.switchScene('district', '电梯下行 · 58F → 1F 潮汐街区');
    } else if (this.activeScene === 'district') {
      if (e.code === 'KeyE') this.handleDistrictInteract();
      if (e.code === 'KeyG') this.switchScene('cathedral', '前往圣光大教堂');
      if (e.code === 'KeyH') this.switchScene('apartment', '电梯上行 · 1F → 58F 公寓');
    } else if (this.activeScene === 'substation') {
      if (e.code === 'KeyE') this.handleSubstationInteract();
    } else {
      if (e.code === 'KeyE') this.handleCathedralInteract();
      if (e.code === 'KeyG') this.switchScene('district', '返回潮汐街区');
      if (e.code === 'KeyH') this.switchScene('apartment', '返回 58F 公寓');
    }
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  private onMouseMove = (e: MouseEvent): void => {
    if (this.isLookBlocked()) {
      this.isDragging = false;
      return;
    }

    if (this.pointerLocked) {
      if (this.lockWarmupEvents > 0 || performance.now() < this.lockWarmupUntil) {
        if (this.lockWarmupEvents > 0) this.lockWarmupEvents--;
        return;
      }
      // Reject sudden Chromium PointerLock recenter/boundary warp spikes (commonly 160–800px in 1 event)
      if (Math.abs(e.movementX) > 150 || Math.abs(e.movementY) > 150) return;
      const rawX = THREE.MathUtils.clamp(e.movementX, -72, 72);
      const rawY = THREE.MathUtils.clamp(e.movementY, -72, 72);
      if (rawX === 0 && rawY === 0) return;
      this.skywalkGazeTimer = -1;
      const sens = 0.0020 * (this.store.state.settings.mouseSens || 1.0);
      this.yaw -= rawX * sens;
      this.pitch = THREE.MathUtils.clamp(this.pitch - rawY * sens, -1.22, 1.22);
      return;
    }

    // Smooth drag-to-look fallback whenever PointerLock is inactive
    if (this.isDragging) {
      // Prevent stuck dragging when a real mouseup happened outside the viewport / during Alt-Tab
      if (e.isTrusted && (e.buttons & 3) === 0) {
        this.isDragging = false;
        return;
      }
      const dx = e.clientX - this.lastDragX;
      const dy = e.clientY - this.lastDragY;
      this.lastDragX = e.clientX;
      this.lastDragY = e.clientY;
      if (Math.hypot(e.clientX - this.dragStartX, e.clientY - this.dragStartY) > 6) {
        this.dragMoved = true;
      }
      // Guard against stale clientX/Y jumps on window re-entry or modal close
      if (Math.abs(dx) > 180 || Math.abs(dy) > 180) return;
      if (dx === 0 && dy === 0) return;
      this.skywalkGazeTimer = -1;
      const sens = 0.0030 * (this.store.state.settings.mouseSens || 1.0);
      this.yaw -= THREE.MathUtils.clamp(dx, -72, 72) * sens;
      this.pitch = THREE.MathUtils.clamp(this.pitch - THREE.MathUtils.clamp(dy, -72, 72) * sens, -1.22, 1.22);
    }
  };

  private onPointerLockChange = (): void => {
    const locked = document.pointerLockElement === this.renderer.domElement;
    // Always clear drag state on any PointerLock transition so clientX/Y deltas never leak
    this.isDragging = false;
    this.dragMoved = false;
    if (locked && !this.pointerLocked) {
      this.lockWarmupEvents = 4;
      this.lockWarmupUntil = performance.now() + 140;
    }
    this.pointerLocked = locked;
    this.emitHUD();
  };

  public startNewGame(): void {
    this.hasEnteredGame = true;
    this.store.startNewGame();
    this.terminalOpen = false;
    this.sealInspectOpen = false;
    this.breakerModal = null;
    this.mapOpen = false;
    this.pauseOpen = false;
    this.blackBoxOpen = false;
    this.collectedCard = null;
    this.endingOpen = false;
    this.closeDialogue();
    this.activeScene = 'apartment';
    this.manualCameraOverride = false;
    this.seated = false;
    this.cathSeated = false;
    this.distSeated = false;
    this.isDragging = false;
    this.dragMoved = false;
    this.keys.clear();
    this.playerPos.set(...ROOM.spawnPos);
    this.physics.teleport(...ROOM.spawnPos);
    this.introTimer = 0.001; // Formal 4.6s cinematic opening glide with subtle grid-dip!
    this.introGridDipped = false;
    this.skywalkGazeTimer = -1;
    this.setLights(true);
    this.audio.unlock().then(() => this.applyAudioVolumes()).catch(() => {});
    this.cathedral?.audio.setActive(false);
    this.district?.audio.setActive(false);
    this.substation?.setActiveAudio(false);
    this.audio.setMusicEnabled(true);
    this.aptUpgrades.sync([], [], false);
    this.carriedView.setCargo(null);
    this.emitHUD();
  }

  public async continueGame(): Promise<void> {
    this.hasEnteredGame = true;
    this.store.loadAuto();
    this.terminalOpen = false;
    this.mapOpen = false;
    this.pauseOpen = false;
    this.endingOpen = false;
    this.introTimer = -1;
    this.audio.unlock().then(() => this.applyAudioVolumes()).catch(() => {});
    const target = this.store.state.activeScene || 'apartment';
    const [sx, sy, sz] = this.store.state.playerPos;
    const savedYaw = this.store.state.playerYaw;
    if (target === 'apartment') {
      this.activeScene = 'apartment';
      this.playerPos.set(sx, sy, sz);
      this.physics.teleport(sx, sy, sz);
      this.yaw = savedYaw;
      this.pitch = -0.04;
      this.aptUpgrades.sync(this.store.state.upgrades, this.store.state.collectibles, this.store.state.flags.cathedralClimaxDone);
      this.carriedView.setCargo(this.store.state.carrying);
      this.emitHUD();
      return;
    }
    await this.switchScene(target, '正在读取雨夜存档…');
    this.yaw = savedYaw;
    this.pitch = -0.04;
    if (target === 'district' && this.district) {
      this.distPlayerPos.set(sx, sy, sz);
      this.district.physics.teleport(sx, sy, sz);
    } else if (target === 'cathedral' && this.cathedral) {
      this.cathPlayerPos.set(sx, sy, sz);
      this.cathedral.physics.teleport(sx, sy, sz);
    } else if (target === 'substation' && this.substation) {
      this.subPlayerPos.set(sx, sy, sz);
      this.substation.teleport(sx, sy, sz);
    }
    this.carriedView.setCargo(this.store.state.carrying);
    this.emitHUD();
  }

  public skipIntro(): void {
    if (this.introTimer < 0) return;
    this.introTimer = -1;
    this.isDragging = false;
    this.dragMoved = false;
    this.setLights(true);
    this.store.setPhase('playing');
    this.playerPos.set(-2.35, 1.62, 0.25);
    this.physics.teleport(-2.35, 1.62, 0.25);
    this.camera.position.copy(this.playerPos);
    this.lookAtPoint(new THREE.Vector3(-4.85, 1.05, -1.50));
    this.showToast('刚才停了两秒电。书桌上有片破损封签（靠近按 E 查验 · 或 Tab 查看消息）', 5200);
    this.emitHUD();
  }

  public openSealInspect(open?: boolean): void {
    const next = typeof open === 'boolean' ? open : !this.sealInspectOpen;
    this.sealInspectOpen = next;
    if (next) {
      this.terminalOpen = false;
      this.mapOpen = false;
      this.pauseOpen = false;
      if (document.pointerLockElement === this.renderer.domElement) {
        document.exitPointerLock();
      }
      this.audio.unlock().catch(() => {});
    }
    this.emitHUD();
  }

  public playSealAudio(stage: 'tick' | 'reveal'): void {
    this.audio.unlock().then(() => this.audio.playSealPeel(stage)).catch(() => {});
  }

  public completeSealInspect(): void {
    this.fireQuestEvent('seal_inspected');
  }

  public openBreakerModal(ev: 'ramen_breaker_fixed' | 'street_lamps_restored'): void {
    if (document.pointerLockElement === this.renderer.domElement) {
      document.exitPointerLock();
    }
    this.district?.audio.playBreakerSpark();
    this.breakerModal = ev === 'ramen_breaker_fixed'
      ? {
          event: ev,
          title: '潮汐深夜面屋 · 跳闸电箱',
          subtitle: 'LIN\'S STALL BREAKER · 湿线警示',
          locksRequired: 2,
        }
      : {
          event: ev,
          title: '主街西侧 · 路灯配电箱',
          subtitle: 'MAIN ST JUNCTION · 铜线圈接入',
          locksRequired: 2,
        };
    this.emitHUD();
  }

  public closeBreakerModal(): void {
    this.breakerModal = null;
    this.emitHUD();
  }

  public playBreakerSpark(): void {
    this.district?.audio.playBreakerSpark();
  }

  public completeBreakerModal(): void {
    if (!this.breakerModal) return;
    const ev = this.breakerModal.event;
    this.breakerModal = null;
    this.fireQuestEvent(ev);
  }

  public toggleMap(open?: boolean): void {
    const next = typeof open === 'boolean' ? open : !this.mapOpen;
    this.mapOpen = next;
    if (next) {
      this.terminalOpen = false;
      this.pauseOpen = false;
      if (document.pointerLockElement === this.renderer.domElement) {
        document.exitPointerLock();
      }
    }
    this.emitHUD();
  }

  public setCustomWaypoint(pin: CustomWaypoint | null): void {
    this.store.setCustomWaypoint(pin);
    if (pin) this.showToast(`已标记导航点：${pin.label}`, 2200);
    this.emitHUD();
  }

  public toggleTerminal(open?: boolean): void {
    const next = typeof open === 'boolean' ? open : !this.terminalOpen;
    this.terminalOpen = next;
    if (next) {
      this.mapOpen = false;
      const hasUnread = this.store.state.messages.some((m) => !m.read);
      this.terminalInitialTab = (!this.store.state.flags.terminalChecked || hasUnread) ? 'messages' : 'quests';
      if (document.pointerLockElement === this.renderer.domElement) {
        document.exitPointerLock();
      }
      if (!this.store.state.flags.terminalChecked) {
        this.fireQuestEvent('check_terminal');
      }
    }
    this.emitHUD();
  }

  public togglePause(open?: boolean): void {
    const next = typeof open === 'boolean' ? open : !this.pauseOpen;
    this.pauseOpen = next;
    if (next && document.pointerLockElement === this.renderer.domElement) {
      document.exitPointerLock();
    }
    this.emitHUD();
  }

  public manualSave(): void {
    this.syncSavePos();
    const ok = this.store.saveManual();
    this.showToast(ok ? '已手动保存当前进度' : '保存失败（浏览器限制）');
  }

  public manualLoad(): void {
    if (!this.store.hasManualSave()) {
      this.showToast('暂无手动存档');
      return;
    }
    this.store.loadManual();
    this.continueGame();
    this.showToast('已读取手动存档');
  }

  public updateSettings(patch: Partial<GameSettings>): void {
    this.store.updateSettings(patch);
    if (patch.quality) this.setQuality(patch.quality);
    if (typeof patch.renderScale === 'number') this.applyRendererScale(this.quality);
    if (typeof patch.masterVolume === 'number' || typeof patch.musicVolume === 'number') {
      this.applyAudioVolumes();
    }
    this.emitHUD();
  }

  public buyUpgrade(id: UpgradeId): void {
    const res = this.store.buyUpgrade(id);
    if (res.ok) {
      this.district?.audio.playChime();
      this.showToast('已购入！物品已直接呈现在你的 58F 公寓中', 3800);
    } else if (res.reason === 'funds') {
      this.showToast('余额不足，完成更多委托或探索藏品即可赚取报酬');
    }
    this.emitHUD();
  }

  public markMessageRead(id: string): void {
    this.store.markMessageRead(id);
    this.emitHUD();
  }

  public focusQuest(id: QuestId): void {
    this.store.setActiveQuestFocus(id);
    this.showToast('已切换当前追踪目标');
    this.emitHUD();
  }

  public dismissCollectedCard(): void {
    this.collectedCard = null;
    this.emitHUD();
  }

  public dismissBlackBox(): void {
    this.blackBoxOpen = false;
    this.emitHUD();
  }

  public dismissEnding(): void {
    this.endingOpen = false;
    this.store.setPhase('freeroam');
    this.emitHUD();
  }

  private syncSavePos(): void {
    const p =
      this.activeScene === 'apartment'
        ? this.playerPos
        : this.activeScene === 'district'
          ? this.distPlayerPos
          : this.activeScene === 'substation'
            ? this.subPlayerPos
            : this.cathPlayerPos;
    this.store.syncPosition(this.activeScene, [p.x, p.y, p.z], this.yaw);
  }

  private syncDistrictState(): void {
    if (!this.district) return;
    const qid = this.store.state.activeQuestId;
    const step = qid ? this.store.state.questStep[qid] ?? 0 : 0;
    this.district.syncWorldState(this.store.state.flags, this.store.state.collectibles, qid, step);
    this.district.setBusWaiterUmbrella(this.store.state.flags.umbrellaDelivered);
    const obj = this.store.getActiveObjective();
    this.district.setGuideTarget(obj && obj.scene === 'district' ? { x: obj.pos[0], z: obj.pos[2] } : null);
  }

  private fireQuestEvent(event: string): void {
    const out = applyQuestEvent(this.store, event);
    if (out.playBreakerFix) this.district?.audio.playPowerRestore();
    if (out.playTapeClue) this.district?.audio.playTapeClue();
    if (out.playSkywalkClimax) {
      this.district?.audio.playSkywalkClimax();
      this.district?.triggerSkywalkSignal();
      this.skywalkGazeTimer = 0.001;
    }
    if (out.playDoorUnlock) {
      this.district?.audio.playChime();
      this.cathedral?.audio.playBell(0.28);
    }
    if (out.unlockUmbrellaNpc) {
      this.district?.setBusWaiterUmbrella(true);
    }
    if (out.playChime) this.district?.audio.playChime();
    if (out.playBell) {
      this.cathedral?.audio.playBell(0.32);
      this.district?.audio.playBell(0.24);
    }
    if (out.toast) this.showToast(out.toast, 4400);
    if (out.collected) {
      if (document.pointerLockElement === this.renderer.domElement) document.exitPointerLock();
      this.collectedCard = out.collected;
    }
    if (out.blackBoxModal) {
      if (document.pointerLockElement === this.renderer.domElement) document.exitPointerLock();
      this.blackBoxOpen = true;
    }
    if (out.triggerCityWave) {
      this.syncDistrictState();
    }
    if (out.triggerClimax && this.cathedral) {
      this.cathedral.triggerClimax();
      this.climaxCutsceneTimer = 0.001;
    }
    if (out.showEnding) {
      if (document.pointerLockElement === this.renderer.domElement) document.exitPointerLock();
      this.endingOpen = true;
    }
    this.store.saveAuto();
    this.emitHUD();
  }

  private openDialogueFor(npcId: NPCId): void {
    if (document.pointerLockElement === this.renderer.domElement) document.exitPointerLock();
    const map = buildDialogueForNPC(npcId, this.store.state);
    this.activeDialogueMap = map;
    this.activeDialogueId = 'start';
    this.activeDialogueNpc = npcId;
    this.district?.audio.playDialogueVoice(npcId);
    this.emitHUD();
  }

  public closeDialogue(): void {
    this.activeDialogueMap = null;
    this.activeDialogueId = null;
    this.activeDialogueNpc = null;
    this.emitHUD();
  }

  public selectDialogueChoice(choice: DialogueChoice): void {
    if (choice.action?.type === 'buy') {
      const { name, price, note } = choice.action;
      if (price === 0 || this.store.spendCredits(price)) {
        this.store.addItem(`shop_${name}`, name, note);
        this.district?.audio.playChime();
        this.showToast(price === 0 ? `林伯请客：获得「${name}」` : `已购买「${name}」（-¥${price} · 余额 ¥${this.store.state.credits}）`);
      } else {
        this.showToast(`余额不足（需要 ¥${price}，当前 ¥${this.store.state.credits}）`);
      }
    } else if (choice.action?.type === 'quest_event') {
      this.fireQuestEvent(choice.action.event);
    }

    if (choice.action?.type === 'close') {
      this.closeDialogue();
      return;
    }
    if (choice.next && this.activeDialogueMap && this.activeDialogueMap[choice.next]) {
      this.activeDialogueId = choice.next;
      this.district?.audio.playDialogueVoice(this.activeDialogueNpc ?? undefined);
      this.emitHUD();
    } else {
      this.closeDialogue();
    }
  }

  private startRestoration(event: string, label: string, dur = 1.6): void {
    if (this.restoration) return;
    this.restoration = { event, label, t: 0, dur };
    this.district?.audio.playChime();
    this.emitHUD();
  }

  private isNearTerminal(): boolean {
    return this.activeScene === 'apartment' && Math.hypot(this.playerPos.x + 4.75, this.playerPos.z + 1.50) < 2.35;
  }

  private isNearClimaxStand(): boolean {
    return (
      this.activeScene === 'cathedral' &&
      this.store.state.flags.cityRelit &&
      !this.store.state.flags.cathedralClimaxDone &&
      Math.hypot(this.cathPlayerPos.x + 11.4, this.cathPlayerPos.z - 8.5) < 3.4
    );
  }

  private isNearAptDoor(): boolean {
    return this.activeScene === 'apartment' && this.playerPos.z > 2.55 && Math.abs(this.playerPos.x - 0.45) < 1.9;
  }

  public handleApartmentInteract(): void {
    if (this.isNearTerminal() && !this.seated) {
      if (!this.store.state.flags.sealInspected) {
        this.openSealInspect(true);
      } else {
        this.toggleTerminal(true);
      }
      return;
    }
    if (this.isNearAptDoor() && !this.seated) {
      this.switchScene('district', '电梯下行 · 58F → 1F 潮汐街区');
      return;
    }
    this.toggleSit();
    if (this.endingTimer !== null) {
      clearTimeout(this.endingTimer);
      this.endingTimer = null;
    }
    if (this.seated && this.store.state.flags.cathedralClimaxDone && !this.store.state.flags.chapter1Done) {
      this.endingTimer = window.setTimeout(() => {
        this.endingTimer = null;
        if (this.seated && this.activeScene === 'apartment') this.fireQuestEvent('chapter1_ending');
      }, 1600);
    }
  }

  enterExperience(): void {
    if (this.introTimer >= 0) {
      this.skipIntro();
      return;
    }
    this.manualCameraOverride = false;
    if (!this.terminalOpen && !this.pauseOpen && !this.activeDialogueId && !this.blackBoxOpen && !this.collectedCard && !this.endingOpen) {
      this.requestLockSafe();
    }
    if (this.activeScene === 'apartment') {
      this.audio.unlock().catch(() => {});
    } else if (this.activeScene === 'district') {
      this.district?.audio.init().catch(() => {});
    } else if (this.activeScene === 'substation') {
      this.substation?.initAudio().catch(() => {});
    } else {
      this.cathedral?.audio.init().catch(() => {});
    }
    this.emitHUD();
  }

  private showToast(msg: string, ms = 2800): void {
    this.toast = msg;
    if (this.toastTimer !== null) clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => {
      this.toast = null;
      this.emitHUD();
    }, ms);
    this.emitHUD();
  }

  setQuality(q: QualityPreset): void {
    this.quality = q;
    this.applyRendererScale(q);
    if (this.aptMoonLight) this.aptMoonLight.shadow.needsUpdate = true;
    this.showToast(`画质已切换：${q === 'high' ? '高' : q === 'medium' ? '中' : '低'}`);
  }

  async switchScene(target: ActiveScene, viaLabel?: string): Promise<void> {
    if (
      target === this.activeScene &&
      !(target === 'cathedral' && !this.cathedral) &&
      !(target === 'district' && !this.district)
    ) {
      return;
    }

    const fromScene = this.activeScene;
    this.manualCameraOverride = false;
    this.closeDialogue();
    this.restoration = null;
    this.seated = false;
    this.cathSeated = false;
    this.distSeated = false;
    this.isDragging = false;
    this.dragMoved = false;
    this.keys.clear();

    // Preserve player position when leaving current zone
    if (fromScene === 'apartment') {
      this.savedStandingPos.copy(this.playerPos);
      this.savedStandingYaw = this.yaw;
      this.savedStandingPitch = this.pitch;
    } else if (fromScene === 'district') {
      this.distSavedPos.copy(this.distPlayerPos);
      this.distSavedYaw = this.yaw;
      this.distSavedPitch = this.pitch;
    } else if (fromScene === 'cathedral') {
      this.cathSavedPos.copy(this.cathPlayerPos);
      this.cathSavedYaw = this.yaw;
      this.cathSavedPitch = this.pitch;
    }

    if (viaLabel) {
      this.transitionBanner = viaLabel;
      this.emitHUD();
    }

    if (target === 'substation') {
      if (!this.substation) {
        this.loadingScene = 'substation';
        this.loadingLabel = '正在开启检修闸门 · 潮汐三号变电站…';
        this.loadingPct = 18;
        this.emitHUD();
        const sub = new SubstationScene();
        await sub.init();
        this.substation = sub;
        this.setupSubstationPostProcessing();
        await this.warmUpScenePipeline(sub.scene, this.subPipeline);
        this.loadingScene = null;
      }
      this.store.markSceneDiscovered('substation');
      this.activeScene = 'substation';
      if (this.store.state.questStatus.q4_substation_03 === 'active' && this.store.state.questStep.q4_substation_03 === 0) {
        this.store.setQuest('q4_substation_03', 'active', 1);
      }
      this.audio.setMusicEnabled(false);
      this.district?.audio.setActive(false);
      this.cathedral?.audio.setActive(false);
      await this.substation.initAudio().catch(() => {});
      this.substation.setActiveAudio(true);
      this.applyAudioVolumes();
      this.substation.resetToEntry();
      this.subPlayerPos.set(0.0, 1.68, 5.2);
      this.camera.position.copy(this.subPlayerPos);
      this.lookAtPoint(new THREE.Vector3(0.0, 1.5, -18.0));
      this.camera.fov = 56;
      this.camera.updateProjectionMatrix();
      this.renderer.toneMappingExposure = 1.02;
      window.setTimeout(() => { this.transitionBanner = null; this.emitHUD(); }, 900);
      this.emitHUD();
      return;
    }

    if (target === 'district') {
      if (!this.district) {
        const tTotal0 = performance.now();
        this.loadingStartMs = tTotal0;
        this.loadingScene = 'district';
        this.loadingLabel = '电梯下行 · 准备加载潮汐街区…';
        this.loadingPct = 4;
        if (this.loadingTimer !== null) clearInterval(this.loadingTimer);
        this.loadingTimer = window.setInterval(() => {
          if (this.loadingScene) this.emitHUD();
        }, 250);
        this.emitHUD();
        await this.nextFrame();

        const dist = new DistrictScene();
        await dist.load((lbl, pct) => {
          this.loadingLabel = lbl;
          this.loadingPct = pct;
          this.emitHUD();
        });
        const loadMs = Math.round(performance.now() - tTotal0);
        this.district = dist;
        this.setupDistrictPostProcessing();
        this.district.requestShadowRefresh();
        const warm = await this.warmUpScenePipeline(dist.scene, this.distPipeline, '潮汐街区');
        const totalMs = Math.round(performance.now() - tTotal0);
        this.lastLoadMetrics = { scene: 'district', totalMs, loadMs, compileMs: warm.compileMs, warmupRenderMs: warm.warmupRenderMs };
        if (this.loadingTimer !== null) {
          clearInterval(this.loadingTimer);
          this.loadingTimer = null;
        }
        this.loadingScene = null;
      } else {
        this.district.requestShadowRefresh();
      }
      this.store.markSceneDiscovered('district');
      this.activeScene = 'district';
      this.audio.setMusicEnabled(false);
      this.cathedral?.audio.setActive(false);
      this.substation?.setActiveAudio(false);
      // Load 10 MB ambient .ogg audio in background so visual entry isn't delayed!
      void this.district.audio.init().then(() => {
        if (this.activeScene === 'district' && this.district) {
          this.district.audio.setActive(true);
          this.applyAudioVolumes();
          this.district.audio.playChime();
        }
      }).catch(() => {});
      this.syncDistrictState();

      if (fromScene === 'substation') {
        this.distPlayerPos.set(-24.8, 1.78, -8.5);
        this.district.physics.teleport(-24.8, 1.78, -8.5);
        this.camera.position.copy(this.distPlayerPos);
        this.lookAtPoint(new THREE.Vector3(-24.8, 1.8, 12.0));
        this.fireQuestEvent('substation_exit_complete');
      } else if (fromScene === 'cathedral') {
        const sp = this.district.meta.spawnFromCathedral;
        const st = this.district.meta.spawnFromCathedralTarget;
        this.distPlayerPos.set(...sp);
        this.district.physics.teleport(...sp);
        this.camera.position.set(...sp);
        this.lookAtPoint(new THREE.Vector3(...st));
      } else if (!this.distHasVisited || fromScene === 'apartment') {
        const sp = this.district.meta.spawnFromApartment;
        const st = this.district.meta.spawnFromApartmentTarget;
        this.distPlayerPos.set(...sp);
        this.district.physics.teleport(...sp);
        this.camera.position.set(...sp);
        this.lookAtPoint(new THREE.Vector3(...st));
      } else {
        this.distPlayerPos.copy(this.distSavedPos);
        this.district.physics.teleport(this.distSavedPos.x, this.distSavedPos.y, this.distSavedPos.z);
        this.yaw = this.distSavedYaw;
        this.pitch = this.distSavedPitch;
      }
      this.distHasVisited = true;
      this.camera.fov = 55;
      this.camera.updateProjectionMatrix();
      this.renderer.toneMappingExposure = 1.04;
      this.syncSavePos();
      this.store.saveAuto();
      window.setTimeout(() => { this.transitionBanner = null; this.emitHUD(); }, 950);
      this.emitHUD();
      return;
    }

    if (target === 'cathedral') {
      if (!this.cathedral) {
        this.loadingScene = 'cathedral';
        this.loadingLabel = '正在前往圣光大教堂…';
        this.loadingPct = 8;
        this.emitHUD();
        const cath = new CathedralScene();
        await cath.load((lbl, pct) => {
          this.loadingLabel = lbl;
          this.loadingPct = pct;
          this.emitHUD();
        });
        this.cathedral = cath;
        this.setupCathedralPostProcessing();
        this.loadingLabel = '预热大教堂光影管线…';
        this.loadingPct = 97;
        this.emitHUD();
        this.cathedral.requestShadowRefresh();
        await this.warmUpScenePipeline(cath.scene, this.cathPipeline);
        this.loadingScene = null;
      } else {
        this.cathedral.requestShadowRefresh();
      }
      if (this.store.state.flags.cathedralClimaxDone) {
        this.cathedral.setClimaxDone();
      }
      this.store.markSceneDiscovered('cathedral');
      this.activeScene = 'cathedral';
      this.audio.setMusicEnabled(false);
      this.district?.audio.setActive(false);
      this.substation?.setActiveAudio(false);
      await this.cathedral.audio.init().catch(() => {});
      this.cathedral.audio.setActive(true);
      this.applyAudioVolumes();

      const sp = this.cathedral.meta.spawnPlaza;
      const st = this.cathedral.meta.spawnPlazaTarget;
      if (!this.cathHasVisited || fromScene === 'district') {
        this.cathPlayerPos.set(...sp);
        this.cathedral.physics.teleport(...sp);
        this.camera.position.set(...sp);
        this.lookAtPoint(new THREE.Vector3(...st));
      } else {
        this.cathPlayerPos.copy(this.cathSavedPos);
        this.cathedral.physics.teleport(this.cathSavedPos.x, this.cathSavedPos.y, this.cathSavedPos.z);
        this.yaw = this.cathSavedYaw;
        this.pitch = this.cathSavedPitch;
      }
      this.cathHasVisited = true;
      this.camera.fov = 54;
      this.camera.updateProjectionMatrix();
      this.renderer.toneMappingExposure = 0.96;
      window.setTimeout(() => { this.transitionBanner = null; this.emitHUD(); }, 900);
      this.emitHUD();
      return;
    }

    // Returning to 58F Penthouse Apartment
    this.activeScene = 'apartment';
    this.mapOpen = false;
    if (this.endingTimer !== null) {
      clearTimeout(this.endingTimer);
      this.endingTimer = null;
    }
    this.cathedral?.audio.setActive(false);
    this.district?.audio.setActive(false);
    this.substation?.setActiveAudio(false);
    this.audio.setMusicEnabled(true);
    this.applyAudioVolumes();
    this.camera.fov = 54;
    this.camera.updateProjectionMatrix();
    this.playerPos.copy(this.savedStandingPos);
    this.physics.teleport(this.playerPos.x, this.playerPos.y, this.playerPos.z);
    this.camera.position.copy(this.playerPos);
    this.yaw = this.savedStandingYaw;
    this.pitch = this.savedStandingPitch;
    this.camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
    this.renderer.toneMappingExposure = 0.90;
    this.aptUpgrades.sync(this.store.state.upgrades, this.store.state.collectibles, this.store.state.flags.cathedralClimaxDone);
    if (this.store.state.flags.cathedralClimaxDone) {
      this.fireQuestEvent('q6_arrive_home');
    }
    window.setTimeout(() => { this.transitionBanner = null; this.emitHUD(); }, 850);
    this.emitHUD();
  }

  private setupSubstationPostProcessing(): void {
    if (!this.substation) return;
    this.subPipeline = new THREE.RenderPipeline(this.renderer);
    const scenePass = pass(this.substation.scene, this.camera);
    const beauty = scenePass.getTextureNode();
    const bloomPass = bloom(beauty, 0.28, 0.45, 0.92);
    const combined = beauty.add(bloomPass);
    const vDist = length(screenUV.sub(0.5).mul(vec3(1.24, 1.06, 0.0).xy));
    const vig = smoothstep(0.92, 0.26, vDist).mul(0.28).add(0.72);
    this.subPipeline.outputNode = vec4(clamp(combined.rgb.mul(vig), 0.0, 12.0), 1.0);
  }

  private setupDistrictPostProcessing(): void {
    if (!this.district) return;
    this.distPipeline = new THREE.RenderPipeline(this.renderer);
    const prePass = pass(this.district.scene, this.camera);
    prePass.transparent = false;
    prePass.setMRT(mrt({ output: normalView }));
    const preNormal = prePass.getTextureNode();
    const preDepth = prePass.getTextureNode('depth');

    const scenePass = pass(this.district.scene, this.camera);
    const aoPass = ao(preDepth, preNormal, this.camera);
    aoPass.resolutionScale = 0.5;
    aoPass.radius.value = 0.55;
    const aoTex = aoPass.getTextureNode();
    scenePass.contextNode = builtinAOContext(mix(float(1.0), aoTex.sample(screenUV).r, float(0.55)));

    const beauty = scenePass.getTextureNode();
    // Restrained cinematic neon bloom (strictly glints, never orange/whiteout wash!)
    const bloomPass = bloom(beauty, 0.20, 0.40, 0.96);
    const combined = beauty.add(bloomPass);

    const vDist = length(screenUV.sub(0.5).mul(vec3(1.16, 1.02, 0.0).xy));
    const vig = smoothstep(0.95, 0.30, vDist).mul(0.20).add(0.80);
    this.distPipeline.outputNode = vec4(clamp(combined.rgb.mul(vig), 0.0, 12.0), 1.0);
  }

  handleDistrictInteract(): void {
    if (!this.district) return;
    if (this.activeDialogueId) {
      this.closeDialogue();
      return;
    }
    if (this.distSeated) {
      this.toggleDistrictSit();
      return;
    }
    const qid = this.store.state.activeQuestId;
    const step = qid ? this.store.state.questStep[qid] ?? 0 : 0;
    const st = this.district.getInteractionState(this.distPlayerPos, this.distSeated, this.store.state.flags, this.store.state.collectibles, qid, step);
    if (st.nearRamenBreaker) {
      this.openBreakerModal('ramen_breaker_fixed');
    } else if (st.nearStreetBox) {
      this.openBreakerModal('street_lamps_restored');
    } else if (st.nearSatchel) {
      this.fireQuestEvent('q1_satchel_checked');
    } else if (st.nearBookshopDrop) {
      this.fireQuestEvent('q2_deliver_soup');
    } else if (st.nearSkywalkCapsule) {
      this.fireQuestEvent('skywalk_capsule');
    } else if (st.nearAstrolabeHub) {
      this.startRestoration('city_relit', '正在并网启动潮汐星盘枢纽…', 2.1);
    } else if (st.nearCollectible) {
      this.fireQuestEvent(`collect_${st.nearCollectible}`);
    } else if (st.nearSubstationHatch) {
      if (this.store.state.flags.substationUnlocked) {
        this.switchScene('substation', '开启检修铁门 · 潮汐三号变电站');
      } else {
        this.showToast('检修铁门锁着。去问问教堂里的夜间管理员瑟琳吧。', 3400);
      }
    } else if (st.nearNPC) {
      this.openDialogueFor(st.nearNPC.id);
    } else if (st.nearMinorNPC) {
      if (st.nearMinorNPC.id === 'bus_wait_0' && this.store.canInteractUmbrellaBusStop()) {
        this.fireQuestEvent('s1_deliver_umbrella');
        return;
      }
      const line = AMBIENT_BARKS[this.barkIdx % AMBIENT_BARKS.length];
      this.barkIdx++;
      this.showToast(`${st.nearMinorNPC.label}：「${line}」`, 3600);
    } else if (st.nearSeat) {
      this.toggleDistrictSit();
    } else if (st.nearElevator) {
      this.district.audio.playChime();
      this.switchScene('apartment', '电梯上行 · 1F → 58F 公寓');
    } else if (st.nearSkywalkLift) {
      this.district.audio.playChime();
      if (this.distPlayerPos.y < 3.5) {
        const tp = this.district.meta.skywalkLiftTop;
        this.distPlayerPos.set(tp[0], tp[1] + 1.62, tp[2] - 2.0);
        this.district.physics.teleport(this.distPlayerPos.x, this.distPlayerPos.y, this.distPlayerPos.z);
        this.showToast('已抵达高架玻璃观景步道');
      } else {
        const gp = this.district.meta.skywalkLiftGround;
        this.distPlayerPos.set(gp[0], gp[1] + 1.62, gp[2] - 2.8);
        this.district.physics.teleport(this.distPlayerPos.x, this.distPlayerPos.y, this.distPlayerPos.z);
        this.showToast('已返回潮汐街区地面');
      }
      this.emitHUD();
    } else if (st.nearCathedralGate) {
      this.switchScene('cathedral', '前往圣光大教堂前庭广场…');
    }
  }

  public handleSubstationInteract(): void {
    if (!this.substation) return;
    const it = this.substation.getInteractables(
      this.subPlayerPos,
      this.store.state.flags.coreRecovered,
      this.store.state.collectibles,
    );
    if (it.nearCore) {
      this.fireQuestEvent('substation_core');
    } else if (it.nearBlackBox) {
      this.fireQuestEvent('substation_blackbox');
    } else if (it.nearCollectible) {
      this.fireQuestEvent(`collect_${it.nearCollectible}`);
    } else if (it.nearExit) {
      this.switchScene('district', '爬出检修梯 · 返回汐影巷');
    }
  }

  toggleDistrictSit(): void {
    if (!this.district) return;
    this.manualCameraOverride = false;
    if (!this.distSeated) {
      const seat = this.district.getNearestSeat(this.distPlayerPos);
      if (!seat) return;
      this.distSavedPos.copy(this.distPlayerPos);
      this.distSavedYaw = this.yaw;
      this.distSavedPitch = this.pitch;
      this.distSeated = true;
      this.distTargetPos.set(...seat.eye);
      this.lookAtPoint(new THREE.Vector3(...seat.look));
      this.showToast(`正在休憩 · ${seat.label}`);
    } else {
      this.distSeated = false;
      this.distPlayerPos.copy(this.distSavedPos);
      this.district.physics.teleport(this.distPlayerPos.x, this.distPlayerPos.y, this.distPlayerPos.z);
      this.yaw = this.distSavedYaw;
      this.pitch = this.distSavedPitch;
    }
    this.emitHUD();
  }

  applyDistrictPreset(id: string): void {
    if (!this.district) return;
    const p = DISTRICT_PRESETS.find((x) => x.id === id);
    if (!p) return;
    this.manualCameraOverride = true;
    this.camera.fov = p.fov ?? 55;
    this.camera.updateProjectionMatrix();
    this.camera.position.set(...p.pos);
    this.lookAtPoint(new THREE.Vector3(...p.target));
    this.distPlayerPos.set(...p.pos);
    this.distSeated = Boolean(p.seated);
    this.emitHUD();
  }

  private setupCathedralPostProcessing(): void {
    if (!this.cathedral) return;
    this.cathPipeline = new THREE.RenderPipeline(this.renderer);
    const prePass = pass(this.cathedral.scene, this.camera);
    prePass.transparent = false;
    prePass.setMRT(mrt({ output: normalView }));
    const preNormal = prePass.getTextureNode();
    const preDepth = prePass.getTextureNode('depth');

    const scenePass = pass(this.cathedral.scene, this.camera);
    const aoPass = ao(preDepth, preNormal, this.camera);
    aoPass.resolutionScale = 0.5;
    aoPass.radius.value = 0.85;
    const aoTex = aoPass.getTextureNode();
    scenePass.contextNode = builtinAOContext(mix(float(1.0), aoTex.sample(screenUV).r, float(0.62)));

    const beauty = scenePass.getTextureNode();
    const bloomPass = bloom(beauty, 0.24, 0.42, 0.94);
    const combined = beauty.add(bloomPass);

    const vDist = length(screenUV.sub(0.5).mul(vec3(1.18, 1.02, 0.0).xy));
    const vig = smoothstep(0.95, 0.30, vDist).mul(0.20).add(0.80);
    this.cathPipeline.outputNode = vec4(clamp(combined.rgb.mul(vig), 0.0, 12.0), 1.0);
  }

  handleCathedralInteract(): void {
    if (!this.cathedral) return;
    if (this.activeDialogueId) {
      this.closeDialogue();
      return;
    }
    if (this.cathSeated) {
      this.toggleCathedralSit();
      return;
    }
    if (this.isNearClimaxStand()) {
      this.fireQuestEvent('cathedral_climax');
      return;
    }
    const st = this.cathedral.getInteractionState(this.cathPlayerPos, this.cathSeated, false);
    if (st.nearSister) {
      this.openDialogueFor('sister_serene');
    } else if (st.nearCandle) {
      const ok = this.cathedral.lightNearestCandle(this.cathPlayerPos);
      if (ok) {
        this.store.state.flags.candlesLitCount += 1;
        this.store.saveAuto();
        this.showToast('你为雨夜点亮了一支祈愿蜡烛');
      }
      this.emitHUD();
    } else if (st.nearPew) {
      this.toggleCathedralSit();
    } else if (st.nearExit) {
      this.switchScene('district', '返回潮汐街区');
    }
  }

  toggleCathedralSit(): void {
    if (!this.cathedral) return;
    this.manualCameraOverride = false;
    if (!this.cathSeated) {
      const idx = this.cathedral.getNearestFreePewSeat(this.cathPlayerPos);
      if (idx < 0) return;
      const seat = this.cathedral.meta.pewSeats[idx];
      this.cathSavedPos.copy(this.cathPlayerPos);
      this.cathSavedYaw = this.yaw;
      this.cathSavedPitch = this.pitch;
      this.cathSeated = true;
      this.cathTargetPos.set(...seat.eyePos);
      this.lookAtPoint(new THREE.Vector3(...seat.lookTarget));
      this.cathedral.audio.playPewCreak();
    } else {
      this.cathSeated = false;
      this.cathPlayerPos.copy(this.cathSavedPos);
      this.cathedral.physics.teleport(this.cathPlayerPos.x, this.cathPlayerPos.y, this.cathPlayerPos.z);
      this.yaw = this.cathSavedYaw;
      this.pitch = this.cathSavedPitch;
      this.cathedral.audio.playPewCreak();
    }
    this.emitHUD();
  }

  applyCathedralPreset(id: string): void {
    if (!this.cathedral) return;
    const p = CATHEDRAL_PRESETS.find((x) => x.id === id);
    if (!p) return;
    this.manualCameraOverride = true;
    this.camera.fov = p.fov ?? 56;
    this.camera.updateProjectionMatrix();
    this.camera.position.set(...p.pos);
    this.lookAtPoint(new THREE.Vector3(...p.target));
    this.cathPlayerPos.set(...p.pos);
    this.cathSeated = Boolean(p.seated);
    this.emitHUD();
  }

  toggleLights(): void {
    this.setLights(!this.lightsOn);
  }

  setLights(on: boolean): void {
    this.lightsOn = on;
    for (const l of this.mainLights) l.visible = on;
    for (const m of this.coveMaterials) m.emissiveIntensity = on ? 2.1 : 0.12;
    this.emitHUD();
  }

  toggleMusic(): void {
    if (this.activeScene === 'apartment') {
      this.audio.unlock();
      this.audio.setMusicEnabled(!this.audio.isMusicOn());
    } else if (this.activeScene === 'district' && this.district) {
      this.district.audio.init();
      this.district.audio.setEnabled(!this.district.audio.isEnabled());
    } else if (this.activeScene === 'substation' && this.substation) {
      this.substation.initAudio();
      this.substation.setAudioEnabled(!this.substation.isAudioEnabled());
    } else if (this.cathedral) {
      this.cathedral.audio.init();
      this.cathedral.audio.setEnabled(!this.cathedral.audio.isEnabled());
    }
    this.emitHUD();
  }

  cycleRain(): void {
    this.rainLevel = this.rainLevel > 0.7 ? 0.35 : this.rainLevel > 0.3 ? 1.4 : 1.0;
    if (this.rainGlassUniform) this.rainGlassUniform.value = this.rainLevel;
    this.emitHUD();
  }

  toggleSit(): void {
    this.manualCameraOverride = false;
    if (!this.seated) {
      this.savedStandingPos.copy(this.playerPos);
      this.savedStandingYaw = this.yaw;
      this.savedStandingPitch = this.pitch;
      this.seated = true;
      this.targetPos.set(...ROOM.sofaEyePos);
      this.lookAtPoint(new THREE.Vector3(...ROOM.sofaLookTarget));
      this.targetLook.set(...ROOM.sofaLookTarget);
    } else {
      this.seated = false;
      this.playerPos.copy(this.savedStandingPos);
      this.physics.teleport(this.playerPos.x, this.playerPos.y, this.playerPos.z);
      this.yaw = this.savedStandingYaw;
      this.pitch = this.savedStandingPitch;
    }
    this.emitHUD();
  }

  applyPreset(preset: CameraPreset): void {
    this.manualCameraOverride = true;
    this.camera.fov = preset.fov ?? 54;
    this.camera.updateProjectionMatrix();
    this.camera.position.set(...preset.pos);
    this.lookAtPoint(new THREE.Vector3(...preset.target));
    this.camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
    this.playerPos.set(...preset.pos);
    if (typeof preset.lightsOn === 'boolean') this.setLights(preset.lightsOn);
    if (typeof preset.seated === 'boolean') this.seated = preset.seated;
    this.emitHUD();
  }

  private lookAtPoint(target: THREE.Vector3): void {
    const dir = new THREE.Vector3().subVectors(target, this.camera.position).normalize();
    this.yaw = Math.atan2(-dir.x, -dir.z);
    this.pitch = Math.asin(THREE.MathUtils.clamp(dir.y, -0.99, 0.99));
    this.camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
  }

  private isNearSofa(): boolean {
    const dx = this.playerPos.x - ROOM.sofaEyePos[0];
    const dz = this.playerPos.z - (ROOM.sofaEyePos[2] + 0.55);
    return Math.hypot(dx, dz) < 2.25;
  }

  public getRadarSnapshot(): RadarSnapshot {
    const p =
      this.activeScene === 'apartment'
        ? this.playerPos
        : this.activeScene === 'district'
          ? this.distPlayerPos
          : this.activeScene === 'substation'
            ? this.subPlayerPos
            : this.cathPlayerPos;
    const obj = this.store.getActiveObjective();
    const isNpcObj = (x: number, z: number) =>
      Boolean(obj && obj.scene === this.activeScene && Math.hypot(obj.pos[0] - x, obj.pos[2] - z) < 2.2);

    let npcs: RadarNPC[] = [];
    if (this.activeScene === 'district' && this.district) {
      npcs = this.district.npcs.getRadarNPCs().map((n) => ({ ...n, hasQuest: n.named && isNpcObj(n.x, n.z) }));
    } else if (this.activeScene === 'cathedral' && this.cathedral) {
      npcs = this.cathedral.npcs.getRadarNPCs().map((n) => ({ ...n, hasQuest: n.named && isNpcObj(n.x, n.z) }));
    }

    const zoneLabel =
      this.activeScene === 'apartment'
        ? '星烬寓所 · 58F'
        : this.activeScene === 'substation'
          ? '潮汐三号变电站'
          : this.activeScene === 'cathedral'
            ? (this.cathPlayerPos.z < 24 ? '圣光大教堂 · 主厅' : '圣光大教堂 · 前广场')
            : (this.district?.getZoneLabel(this.distPlayerPos) ?? '潮汐主街');

    return {
      scene: this.activeScene,
      x: p.x,
      z: p.z,
      yaw: this.yaw,
      zoneLabel,
      npcs,
      cars: this.activeScene === 'district' && this.district ? this.district.traffic.getRadarCars() : [],
      drones: this.activeScene === 'substation' && this.substation ? this.substation.getRadarDrones() : [],
      objective: obj ? { scene: obj.scene, x: obj.pos[0], z: obj.pos[2], label: obj.label, color: obj.scene === 'substation' ? '#6ce8e2' : '#f4cf8e' } : null,
      customPin: this.store.state.customWaypoint,
      substationUnlocked: this.store.state.flags.substationUnlocked,
      skywalkUnlocked: this.store.state.flags.noraTapePlayed || this.store.state.flags.skywalkCapsuleFound,
    };
  }

  /**
   * 2D segment-vs-AABB sightline test against District building volumes so NPC overhead tags
   * and 3D objective markers NEVER float straight through solid walls and lead players astray.
   */
  private hasClearDistrictSightline(ax: number, az: number, bx: number, bz: number): boolean {
    const segHitsBox = (x1: number, z1: number, x2: number, z2: number): boolean => {
      let tmin = 0;
      let tmax = 1;
      const dx = bx - ax;
      const dz = bz - az;
      if (Math.abs(dx) < 1e-6) {
        if (ax < x1 || ax > x2) return false;
      } else {
        const inv = 1 / dx;
        let t1 = (x1 - ax) * inv;
        let t2 = (x2 - ax) * inv;
        if (t1 > t2) [t1, t2] = [t2, t1];
        tmin = Math.max(tmin, t1);
        tmax = Math.min(tmax, t2);
        if (tmin > tmax) return false;
      }
      if (Math.abs(dz) < 1e-6) {
        if (az < z1 || az > z2) return false;
      } else {
        const inv = 1 / dz;
        let t1 = (z1 - az) * inv;
        let t2 = (z2 - az) * inv;
        if (t1 > t2) [t1, t2] = [t2, t1];
        tmin = Math.max(tmin, t1);
        tmax = Math.min(tmax, t2);
        if (tmin > tmax) return false;
      }
      return tmin < 0.96 && tmax > 0.04;
    };

    const inCafe = (x: number, z: number) => x >= -20.4 && x <= -8.8 && z >= -2.0 && z <= 12.0;
    const inWorkshop = (x: number, z: number) => x >= 8.8 && x <= 22.8 && z >= 17.5 && z <= 31.5;

    for (const b of SCENE_MAPS.district.buildings) {
      if (b.kind === 'stall' || b.kind === 'furniture' || b.kind === 'counter' || b.kind === 'platform' || b.kind === 'pillar') continue;
      // If both viewer and target are inside the same enterable shop, sightline is open.
      if (b.id === 'cafe_glow' && inCafe(ax, az) && inCafe(bx, bz)) continue;
      if (b.id === 'workshop_ember' && inWorkshop(ax, az) && inWorkshop(bx, bz)) continue;
      // Ignore the far wall when viewer is standing right in front of the open west/east shop doorway!
      if (b.id === 'workshop_ember' && !inWorkshop(ax, az) && inWorkshop(bx, bz)) {
        if (ax < 8.8) {
          const tDoor = (8.8 - ax) / (bx - ax || 1);
          const zAtDoor = az + (bz - az) * tDoor;
          if (tDoor >= 0 && tDoor <= 1 && zAtDoor > 21.5 && zAtDoor < 27.5) continue;
        }
      }
      if (b.id === 'cafe_glow' && !inCafe(ax, az) && inCafe(bx, bz)) {
        if (ax > -8.8) {
          const tDoor = (-8.8 - ax) / (bx - ax || 1);
          const zAtDoor = az + (bz - az) * tDoor;
          if (tDoor >= 0 && tDoor <= 1 && zAtDoor > 5.7 && zAtDoor < 8.3) continue;
        }
      }
      if (segHitsBox(b.x1, b.z1, b.x2, b.z2)) return false;
    }
    return true;
  }

  private resolveDistrictWaypointAnchor(goal: [number, number, number], fallbackLabel: string): {
    pos: [number, number, number];
    label: string;
    totalDist: number;
    isDoorProxy: boolean;
  } {
    const px = this.distPlayerPos.x;
    const pz = this.distPlayerPos.z;
    const route = computeDistrictRoute(px, pz, goal[0], goal[2]);
    let totalDist = 0;
    for (let i = 0; i < route.length - 1; i++) {
      totalDist += Math.hypot(route[i + 1].x - route[i].x, route[i + 1].z - route[i].z);
    }

    const clear = this.hasClearDistrictSightline(px, pz, goal[0], goal[2]);
    if (clear) {
      return { pos: goal, label: fallbackLabel, totalDist, isDoorProxy: false };
    }

    const inWorkshopGoal = goal[0] >= 8.8 && goal[0] <= 22.8 && goal[2] >= 17.5 && goal[2] <= 31.5;
    const inCafeGoal = goal[0] >= -20.4 && goal[0] <= -8.8 && goal[2] >= -2.0 && goal[2] <= 12.0;

    // Guide cleanly to the unobstructed open doorway first, never through solid walls!
    if (inWorkshopGoal && !(px >= 8.8 && px <= 22.8 && pz >= 17.5 && pz <= 31.5)) {
      const doorX = 7.4;
      const doorZ = 24.5;
      if (this.hasClearDistrictSightline(px, pz, doorX, doorZ) || Math.abs(px) < 7.8) {
        const doorDist = Math.abs(px - doorX) + Math.abs(pz - doorZ);
        return { pos: [doorX, 2.05, doorZ], label: '余烬工坊西门入口', totalDist: doorDist, isDoorProxy: true };
      }
    }
    if (inCafeGoal && !(px >= -20.4 && px <= -8.8 && pz >= -2.0 && pz <= 12.0)) {
      const doorX = -7.4;
      const doorZ = 7.0;
      if (this.hasClearDistrictSightline(px, pz, doorX, doorZ) || Math.abs(px) < 7.8) {
        const doorDist = Math.abs(px - doorX) + Math.abs(pz - doorZ);
        return { pos: [doorX, 2.05, doorZ], label: '微光咖啡馆东门入口', totalDist: doorDist, isDoorProxy: true };
      }
    }

    // Otherwise point at the furthest unobstructed node along the street route
    let best = route[Math.min(1, route.length - 1)];
    for (let i = route.length - 1; i >= 1; i--) {
      if (this.hasClearDistrictSightline(px, pz, route[i].x, route[i].z)) {
        best = route[i];
        break;
      }
    }
    const label = inWorkshopGoal ? '沿主街前往余烬工坊' : inCafeGoal ? '沿主街前往微光咖啡馆' : fallbackLabel;
    return { pos: [best.x, 1.95, best.z], label, totalDist, isDoorProxy: true };
  }

  private computeNPCMarkers(): NPCWorldMarker[] {
    if (this.activeScene !== 'district' && this.activeScene !== 'cathedral') return [];
    const obj = this.store.getActiveObjective();
    const raw =
      this.activeScene === 'district' && this.district
        ? this.district.npcs.getNamedWorldMarkers()
        : this.activeScene === 'cathedral' && this.cathedral
          ? [{ id: 'sister_serene' as NPCId, label: '瑟琳', x: 2.85, y: 1.40 + 1.98, z: -39.6 }]
          : [];
    const out: NPCWorldMarker[] = [];
    for (const m of raw) {
      this.tmpV0.set(m.x, m.y, m.z);
      const dist = this.camera.position.distanceTo(this.tmpV0);
      const hasQuest = Boolean(obj && obj.scene === this.activeScene && Math.hypot(obj.pos[0] - m.x, obj.pos[2] - m.z) < 2.6);
      if (!hasQuest && dist > 20) continue;
      // Never project NPC marker straight through solid District building walls!
      if (this.activeScene === 'district' && !this.hasClearDistrictSightline(this.camera.position.x, this.camera.position.z, m.x, m.z)) {
        continue;
      }
      this.tmpProj.copy(this.tmpV0).project(this.camera);
      if (this.tmpProj.z <= -1 || this.tmpProj.z >= 1) continue;
      const sx = this.tmpProj.x * 0.5 + 0.5;
      const sy = -this.tmpProj.y * 0.5 + 0.5;
      if (sx < 0.04 || sx > 0.96 || sy < 0.06 || sy > 0.88) continue;
      const color = m.id === 'master_lin' ? '#e89c52' : m.id === 'mechanic_kai' ? '#58c9c2' : m.id === 'barista_nora' ? '#e6a6b4' : '#b8c4e8';
      const meta = NPC_DISPLAY_NAMES[m.id];
      out.push({
        id: m.id,
        label: meta.name,
        roleShort: meta.role.split('·').pop()?.trim() || '',
        x: sx,
        y: sy,
        dist: Math.round(dist),
        hasQuest,
        color,
        trust: this.store.state.npcs[m.id]?.trust ?? 0,
      });
    }
    return out;
  }

  private computeWorldBadges(): WorldBadgeMarker[] {
    const out: WorldBadgeMarker[] = [];
    const pushIfVisible = (id: string, label: string, wx: number, wy: number, wz: number, maxDist: number, color: string, checkLOS = false) => {
      this.tmpV0.set(wx, wy, wz);
      const dist = this.camera.position.distanceTo(this.tmpV0);
      if (dist > maxDist) return;
      if (checkLOS && this.activeScene === 'district' && !this.hasClearDistrictSightline(this.camera.position.x, this.camera.position.z, wx, wz)) return;
      this.tmpProj.copy(this.tmpV0).project(this.camera);
      if (this.tmpProj.z <= -1 || this.tmpProj.z >= 1) return;
      const sx = this.tmpProj.x * 0.5 + 0.5;
      const sy = -this.tmpProj.y * 0.5 + 0.5;
      if (sx < 0.06 || sx > 0.94 || sy < 0.08 || sy > 0.84) return;
      out.push({ id, label, x: sx, y: sy, dist: Math.round(dist), color });
    };

    const f = this.store.state.flags;
    if (this.activeScene === 'apartment' && !f.sealInspected) {
      pushIfVisible('apt_seal', '! 破损封签 · 按 E 查验', -4.62, 1.04, -1.12, 8.5, '#f5c470', false);
    } else if (this.activeScene === 'district') {
      if (!f.ramenBreakerFixed) {
        const bonusNote = this.store.state.questStatus.q1_first_light === 'active' ? '跳闸电箱 · E 修闸（+¥30）' : '跳闸电箱 · E 检修';
        pushIfVisible('ramen_breaker', bonusNote, -7.25, 1.82, 13.6, 26, '#ff8e66', true);
      }
      if (!f.satchelChecked && this.store.state.questStatus.q1_first_light === 'active' && (this.store.state.questStep.q1_first_light ?? 0) < 2) {
        pushIfVisible('kai_satchel', '! 防水包 · E 查验', 19.9, 1.72, 24.85, 8.5, '#f4cf8e', false);
      }
    }
    return out;
  }

  private computeWaypoint(): ExtendedHUDWaypoint | null {
    if (!this.store.state.settings.showBeacon) return null;
    const obj = this.store.getActiveObjective();
    if (!obj) return null;
    if (obj.scene !== this.activeScene) {
      const targetName =
        obj.scene === 'apartment'
          ? '58F 公寓'
          : obj.scene === 'district'
            ? '潮汐街区（按 G 下楼）'
            : obj.scene === 'substation'
              ? '三号变电站'
              : '圣光大教堂';
      return {
        label: `前往 ${targetName}`,
        x: 0.5,
        y: 0.14,
        dist: -1,
        inFront: true,
        color: '#f4cf8e',
        crossScene: true,
      };
    }

    let targetPos: [number, number, number] = obj.pos;
    let label = obj.label;
    let dist = this.camera.position.distanceTo(this.tmpV0.set(obj.pos[0], obj.pos[1], obj.pos[2]));

    if (this.activeScene === 'district') {
      const routed = this.resolveDistrictWaypointAnchor(obj.pos, obj.label);
      targetPos = routed.pos;
      label = routed.label;
      dist = routed.totalDist;
      if (!routed.isDoorProxy && this.computeNPCMarkers().some((m) => m.hasQuest)) return null;
    } else if (this.activeScene === 'apartment' && !this.store.state.flags.sealInspected && obj.questId === 'q1_first_light') {
      // Desk already shows the crisp '! 破损封签 · 按 E 查验' badge; avoid overlapping duplicate diamond!
      return null;
    } else if (this.computeNPCMarkers().some((m) => m.hasQuest)) {
      return null;
    }

    this.tmpV0.set(targetPos[0], targetPos[1], targetPos[2]);
    this.tmpProj.copy(this.tmpV0).project(this.camera);
    const inFront = this.tmpProj.z < 1.0 && this.tmpProj.z > -1.0;
    let ndcX = this.tmpProj.x;
    let ndcY = -this.tmpProj.y;
    if (!inFront) {
      ndcX = -ndcX;
      ndcY = -ndcY;
    }
    const offScreen = !inFront || Math.abs(ndcX) > 0.88 || Math.abs(ndcY) > 0.78;
    if (offScreen) {
      const angle = Math.atan2(ndcY, ndcX);
      const ex = 0.5 + Math.cos(angle) * 0.42;
      const ey = 0.5 + Math.sin(angle) * 0.38;
      return {
        label,
        x: ex,
        y: ey,
        dist: Math.round(dist),
        inFront: false,
        angleDeg: (angle * 180) / Math.PI,
        color: obj.scene === 'substation' ? '#6ce8e2' : '#f4cf8e',
        crossScene: false,
      };
    }
    return {
      label,
      x: ndcX * 0.5 + 0.5,
      y: ndcY * 0.5 + 0.5,
      dist: Math.round(dist),
      inFront: true,
      color: obj.scene === 'substation' ? '#6ce8e2' : '#f4cf8e',
      crossScene: false,
    };
  }

  private emitHUD(): void {
    const qid = this.store.state.activeQuestId;
    const step = qid ? this.store.state.questStep[qid] ?? 0 : 0;
    const cathState = this.activeScene === 'cathedral' && this.cathedral
      ? this.cathedral.getInteractionState(this.cathPlayerPos, this.cathSeated, this.activeDialogueId !== null)
      : null;
    const distState = this.activeScene === 'district' && this.district
      ? this.district.getInteractionState(this.distPlayerPos, this.distSeated, this.store.state.flags, this.store.state.collectibles, qid, step)
      : null;
    const dLine = this.activeDialogueMap && this.activeDialogueId ? this.activeDialogueMap[this.activeDialogueId] ?? null : null;
    const dTrust = this.activeDialogueNpc ? this.store.state.npcs[this.activeDialogueNpc].trust : undefined;
    this.cb.onStateChange?.({
      activeScene: this.activeScene,
      loadingScene: this.loadingScene,
      loadingLabel: this.loadingLabel,
      loadingPct: this.loadingPct,
      loadingElapsedSec: this.loadingScene ? Math.max(0, (performance.now() - this.loadingStartMs) / 1000) : 0,
      transitionBanner: this.transitionBanner,
      toast: this.toast,
      credits: this.store.state.credits,
      quality: this.quality,
      lightsOn: this.lightsOn,
      musicOn: this.activeScene === 'apartment'
        ? this.audio.isMusicOn()
        : this.activeScene === 'district'
          ? (this.district?.audio.isEnabled() ?? true)
          : this.activeScene === 'substation'
            ? (this.substation?.isAudioEnabled() ?? true)
            : (this.cathedral?.audio.isEnabled() ?? true),
      seated: this.activeScene === 'apartment' ? this.seated : this.activeScene === 'district' ? this.distSeated : this.cathSeated,
      nearSofa: this.isNearSofa(),
      nearTerminal: this.isNearTerminal(),
      nearClimaxStand: this.isNearClimaxStand(),
      pointerLocked: this.pointerLocked,
      rainLevel: this.rainLevel,
      fps: this.currentFps,
      cathedral: cathState,
      district: distState,
      substation: this.activeScene === 'substation' ? this.subHUD : null,
      substationPrompt: this.activeScene === 'substation' ? this.subPrompt : null,
      dialogueLine: dLine,
      dialogueTrust: dTrust,
      save: { ...this.store.state },
      terminalOpen: this.terminalOpen,
      terminalInitialTab: this.terminalInitialTab,
      sealInspectOpen: this.sealInspectOpen,
      breakerModal: this.breakerModal,
      mapOpen: this.mapOpen,
      pauseOpen: this.pauseOpen,
      blackBoxOpen: this.blackBoxOpen,
      collectedCard: this.collectedCard,
      endingOpen: this.endingOpen,
      waypoint: this.computeWaypoint(),
      npcMarkers: this.computeNPCMarkers(),
      worldBadges: this.computeWorldBadges(),
      restoration: this.restoration
        ? { id: this.restoration.event, label: this.restoration.label, progress: Math.min(1, this.restoration.t / this.restoration.dur), active: true }
        : null,
      introActive: this.introTimer >= 0,
      hasSave: this.store.hasAutoSave(),
    });
  }

  private exposeAutomationAPI(backendName: string): void {
    (window as unknown as Record<string, unknown>).__emberCity = {
      backend: backendName,
      presets: CAMERA_PRESETS,
      districtPresets: DISTRICT_PRESETS,
      cathedralPresets: CATHEDRAL_PRESETS,
      getScene: () => this.activeScene,
      getSave: () => JSON.parse(JSON.stringify(this.store.state)),
      startNewGame: () => this.startNewGame(),
      continueGame: () => this.continueGame(),
      skipIntro: () => this.skipIntro(),
      openTerminal: (open = true) => this.toggleTerminal(open),
      openSealInspect: (open = true) => this.openSealInspect(open),
      openBreakerModal: (ev: 'ramen_breaker_fixed' | 'street_lamps_restored' = 'ramen_breaker_fixed') => this.openBreakerModal(ev),
      getWorldBadges: () => this.computeWorldBadges(),
      getLoadMetrics: () => this.lastLoadMetrics,
      toggleMap: (open?: boolean) => this.toggleMap(open),
      getRadar: () => this.getRadarSnapshot(),
      setCustomPin: (pin: CustomWaypoint | null) => this.setCustomWaypoint(pin),
      dismissCard: () => { this.collectedCard = null; this.emitHUD(); },
      dismissPause: () => { this.pauseOpen = false; this.emitHUD(); },
      buyUpgrade: (id: UpgradeId) => this.buyUpgrade(id),
      triggerEvent: (ev: string) => this.fireQuestEvent(ev),
      manualSave: () => this.manualSave(),
      manualLoad: () => this.manualLoad(),
      switchScene: (s: ActiveScene, via?: string) => this.switchScene(s, via),
      setDistrictPreset: (id: string) => this.applyDistrictPreset(id),
      setCathedralPreset: (id: string) => this.applyCathedralPreset(id),
      openDistrictDialogue: (npcId: NPCId | null) => {
        if (npcId) this.openDialogueFor(npcId);
        else this.closeDialogue();
      },
      interact: () => {
        if (this.activeScene === 'apartment') this.handleApartmentInteract();
        else if (this.activeScene === 'district') this.handleDistrictInteract();
        else if (this.activeScene === 'substation') this.handleSubstationInteract();
        else this.handleCathedralInteract();
      },
      setQuality: (q: QualityPreset) => this.setQuality(q),
      lightCandle: () => this.cathedral?.lightNearestCandle(this.cathPlayerPos) ?? false,
      jump: () => {
        if (this.activeScene === 'cathedral') this.cathedral?.physics.requestJump();
        else if (this.activeScene === 'district') this.district?.physics.requestJump();
        else this.physics.requestJump();
      },
      resumeWalkAt: (pos: [number, number, number], target: [number, number, number]) => {
        this.manualCameraOverride = false;
        this.camera.fov = 55;
        this.camera.updateProjectionMatrix();
        this.camera.position.set(...pos);
        this.lookAtPoint(new THREE.Vector3(...target));
        if (this.activeScene === 'cathedral') {
          this.cathPlayerPos.set(...pos);
          this.cathedral?.physics.teleport(...pos);
        } else if (this.activeScene === 'district') {
          this.distPlayerPos.set(...pos);
          this.district?.physics.teleport(...pos);
        } else if (this.activeScene === 'substation') {
          this.subPlayerPos.set(...pos);
          this.substation?.teleport(...pos);
        } else {
          this.playerPos.set(...pos);
          this.physics.teleport(...pos);
        }
      },
      setPreset: (id: string) => {
        const p = CAMERA_PRESETS.find((x) => x.id === id);
        if (p) this.applyPreset(p);
      },
      setCamera: (pos: [number, number, number], target: [number, number, number], fov = 54) => {
        this.manualCameraOverride = true;
        this.camera.fov = fov;
        this.camera.updateProjectionMatrix();
        this.camera.position.set(...pos);
        this.lookAtPoint(new THREE.Vector3(...target));
        if (this.activeScene === 'cathedral') this.cathPlayerPos.set(...pos);
        if (this.activeScene === 'district') this.distPlayerPos.set(...pos);
        if (this.activeScene === 'substation') this.subPlayerPos.set(...pos);
      },
      setLights: (on: boolean) => this.setLights(on),
      getMemoryInfo: () => {
        const mem = (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory;
        return {
          geometries: this.renderer.info.memory?.geometries ?? 0,
          textures: this.renderer.info.memory?.textures ?? 0,
          drawCalls: this.renderer.info.render?.drawCalls ?? 0,
          triangles: this.renderer.info.render?.triangles ?? 0,
          jsHeapMB: mem ? Math.round(mem.usedJSHeapSize / (1024 * 1024)) : null,
        };
      },
      getStats: () => ({
        backend: backendName,
        activeScene: this.activeScene,
        fps: this.currentFps,
        credits: this.store.state.credits,
        lightsOn: this.lightsOn,
        seated: this.activeScene === 'apartment' ? this.seated : this.activeScene === 'district' ? this.distSeated : this.cathSeated,
        rainLevel: this.rainLevel,
        yaw: this.yaw,
        pitch: this.pitch,
        pointerLocked: this.pointerLocked,
        carrying: this.store.state.carrying,
        activeQuestId: this.store.state.activeQuestId,
        upgrades: [...this.store.state.upgrades],
        collectibles: [...this.store.state.collectibles],
        playerPos: this.activeScene === 'apartment'
          ? [this.playerPos.x, this.playerPos.y, this.playerPos.z]
          : this.activeScene === 'district'
            ? [this.distPlayerPos.x, this.distPlayerPos.y, this.distPlayerPos.z]
            : this.activeScene === 'substation'
              ? [this.subPlayerPos.x, this.subPlayerPos.y, this.subPlayerPos.z]
              : [this.cathPlayerPos.x, this.cathPlayerPos.y, this.cathPlayerPos.z],
      }),
    };
  }

  private lastCargoScene: THREE.Scene | null = null;
  private syncCarriedToCamera(targetScene: THREE.Scene, dt: number, movingSpeed: number): void {
    if (this.lastCargoScene !== targetScene) {
      if (this.lastCargoScene) this.lastCargoScene.remove(this.carriedView.group);
      targetScene.add(this.carriedView.group);
      this.lastCargoScene = targetScene;
    }
    if (!this.store.state.carrying) {
      this.carriedView.group.visible = false;
      return;
    }
    this.carriedView.group.visible = !this.terminalOpen && !this.pauseOpen && !this.activeDialogueId;
    this.carriedView.update(dt, this.elapsed, movingSpeed, this.activeScene === 'substation');
    // Transform local offset into camera world space (clean subtle lower-right hand carry)
    this.tmpOffset.set(0.28, -0.30, -0.52).applyQuaternion(this.camera.quaternion);
    this.carriedView.group.position.copy(this.camera.position).add(this.tmpOffset);
    this.carriedView.group.quaternion.copy(this.camera.quaternion);
  }

  private loop = (): void => {
    if (this.disposed) return;
    this.animId = requestAnimationFrame(this.loop);

    const now = performance.now();
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;
    this.elapsed += dt;

    // Playtime & thermos warmth & periodic position auto-save (never overwrite save while still on title screen!)
    const blocked = this.terminalOpen || this.sealInspectOpen || Boolean(this.breakerModal) || this.pauseOpen || this.blackBoxOpen || Boolean(this.collectedCard) || this.endingOpen;
    if (this.hasEnteredGame && !blocked) this.store.tickPlayTime(dt);
    if (this.hasEnteredGame && !this.loadingScene && this.introTimer < 0) {
      this.saveSyncTimer += dt;
      if (this.saveSyncTimer > 2.5) {
        this.saveSyncTimer = 0;
        this.syncSavePos();
        this.store.saveAuto();
      }
    }

    // Active restoration hold-free animation sequence
    if (this.restoration) {
      this.restoration.t += dt;
      if (this.restoration.t >= this.restoration.dur) {
        const ev = this.restoration.event;
        this.restoration = null;
        this.fireQuestEvent(ev);
      }
    }

    // FPS tracking
    this.fpsSamples.push(1 / dt);
    if (this.fpsSamples.length > 45) this.fpsSamples.shift();
    this.uiTickTimer += dt;
    if (this.uiTickTimer > 0.16) {
      this.uiTickTimer = 0;
      const avg = this.fpsSamples.reduce((a, b) => a + b, 0) / Math.max(1, this.fpsSamples.length);
      this.currentFps = Math.round(avg);
      this.emitHUD();
    }

    let movingSpeed = 0;

    // === SUBSTATION 03 BLACKOUT DANGER ZONE ===
    if (this.activeScene === 'substation' && this.substation && this.subPipeline) {
      if (!this.manualCameraOverride && !blocked && !this.activeDialogueId) {
        const moveFwd = (this.keys.has('KeyW') || this.keys.has('ArrowUp') ? 1 : 0) -
                        (this.keys.has('KeyS') || this.keys.has('ArrowDown') ? 1 : 0);
        const moveStrafe = (this.keys.has('KeyD') || this.keys.has('ArrowRight') ? 1 : 0) -
                           (this.keys.has('KeyA') || this.keys.has('ArrowLeft') ? 1 : 0);
        const speed = this.keys.has('ShiftLeft') ? 4.8 : 2.9;
        let dx = 0, dz = 0;
        if (moveFwd !== 0 || moveStrafe !== 0) {
          const sinY = Math.sin(this.yaw);
          const cosY = Math.cos(this.yaw);
          dx = (-sinY * moveFwd + cosY * moveStrafe) * speed * dt;
          dz = (-cosY * moveFwd - sinY * moveStrafe) * speed * dt;
          movingSpeed = speed;
        }
        const res = this.substation.move(dx, dz, dt);
        this.subPlayerPos.set(res.x, res.y, res.z);
        this.camera.position.copy(this.subPlayerPos);
        this.camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
      }
      const it = this.substation.getInteractables(
        this.subPlayerPos,
        this.store.state.flags.coreRecovered,
        this.store.state.collectibles,
      );
      this.subPrompt = it.nearCore
        ? '取走「旧港主稳压芯」 E'
        : it.nearBlackBox
          ? '读取检修站录音终端 E'
          : it.nearCollectible === 'harbor_camera'
            ? '拾取「旧港胶片相机」 E'
            : it.nearCollectible === 'amber_crystal'
              ? '拾取「封存铜牌琥珀」 E'
              : it.nearExit
                ? '爬上检修梯返回潮汐街区 E'
                : null;
      const upd = this.substation.update(
        this.elapsed,
        dt,
        this.subPlayerPos,
        this.store.state.flags.coreRecovered,
        this.store.state.flags.blackBoxHeard,
        this.store.state.collectibles,
      );
      this.subHUD = upd.hud;
      if (upd.resetPlayerTo) {
        this.subPlayerPos.set(...upd.resetPlayerTo);
        this.showToast('被巡检脉冲扫到了，已退回检查点', 2600);
      }
      this.syncCarriedToCamera(this.substation.scene, dt, movingSpeed);
      this.subPipeline.render();
      return;
    }

    // === TIDE DISTRICT ===
    if (this.activeScene === 'district' && this.district && this.distPipeline) {
      if (!this.manualCameraOverride && !blocked && !this.activeDialogueId && !this.restoration) {
        if (this.distSeated) {
          this.camera.position.lerp(this.distTargetPos, Math.min(1, dt * 4.5));
          this.camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
        } else {
          const moveFwd = (this.keys.has('KeyW') || this.keys.has('ArrowUp') ? 1 : 0) -
                          (this.keys.has('KeyS') || this.keys.has('ArrowDown') ? 1 : 0);
          const moveStrafe = (this.keys.has('KeyD') || this.keys.has('ArrowRight') ? 1 : 0) -
                             (this.keys.has('KeyA') || this.keys.has('ArrowLeft') ? 1 : 0);
          const speed = this.keys.has('ShiftLeft') ? 6.2 : 3.6;
          let dx = 0, dz = 0;
          if (moveFwd !== 0 || moveStrafe !== 0) {
            const sinY = Math.sin(this.yaw);
            const cosY = Math.cos(this.yaw);
            dx = (-sinY * moveFwd + cosY * moveStrafe) * speed * dt;
            dz = (-cosY * moveFwd - sinY * moveStrafe) * speed * dt;
            movingSpeed = speed;
          }
          const res = this.district.physics.move(dx, dz, dt);
          const moved = Math.hypot(res.x - this.distPlayerPos.x, res.z - this.distPlayerPos.z);
          this.distPlayerPos.set(res.x, res.y, res.z);
          this.camera.position.copy(this.distPlayerPos);
          this.camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
          const inInt = (res.x < -8.8 && res.x > -20.5 && res.z > -2 && res.z < 12) || (Math.abs(res.x) < 7 && res.z > 64);
          if (res.landed) {
            this.district.audio.playStep(inInt);
          } else if (moved > 0.004 && res.grounded) {
            this.stepDist += moved;
            if (this.stepDist > 0.72) {
              this.stepDist = 0;
              this.district.audio.playStep(inInt);
            }
          }
        }
      }
      if (this.skywalkGazeTimer >= 0) {
        this.skywalkGazeTimer += dt;
        const t = Math.min(1, this.skywalkGazeTimer / 6.2);
        if (t < 0.75 && !this.manualCameraOverride && !blocked && !this.activeDialogueId) {
          // Gentle optional sky-gaze swell toward the answering Cathedral spire!
          this.pitch = THREE.MathUtils.lerp(this.pitch, 0.14, Math.min(1, dt * 1.1));
        }
        if (this.skywalkGazeTimer > 6.5) this.skywalkGazeTimer = -1;
      }
      this.tmpFwd.set(0, 0, -1).applyQuaternion(this.camera.quaternion);
      this.district.update(this.elapsed, dt, this.distPlayerPos, this.tmpFwd, this.activeDialogueNpc, this.store.state.flags);
      this.shadowFrameCounter++;
      if (this.shadowFrameCounter % 6 === 0) this.district.requestShadowRefresh();
      this.syncCarriedToCamera(this.district.scene, dt, movingSpeed);
      this.distPipeline.render();
      return;
    }

    // === CATHEDRAL OF SACRED LIGHT ===
    if (this.activeScene === 'cathedral' && this.cathedral && this.cathPipeline) {
      // Gentle awe-inspiring camera lift during the 5.5s climax moment (without stealing agency afterward!)
      if (this.climaxCutsceneTimer >= 0) {
        this.climaxCutsceneTimer += dt;
        const t = Math.min(1, this.climaxCutsceneTimer / 5.5);
        const ease = 1 - Math.pow(1 - t, 3);
        const pFrom = new THREE.Vector3(-9.5, 3.0, 9.2);
        const pTo = new THREE.Vector3(0.0, 6.2, 6.0);
        this.camera.position.lerpVectors(pFrom, pTo, ease);
        this.lookAtPoint(new THREE.Vector3(0.0, 12.5 + ease * 8.0, -48.0));
        if (this.climaxCutsceneTimer >= 5.6) {
          this.climaxCutsceneTimer = -1;
          this.cathPlayerPos.set(0.0, 3.12, 6.0);
          this.cathedral.physics.teleport(0.0, 3.12, 6.0);
          this.showToast('整条主街重新亮起来了。回 58F 公寓歇一会儿吧。', 4800);
        }
      } else if (!this.manualCameraOverride && !blocked && !this.activeDialogueId) {
        if (this.cathSeated) {
          this.camera.position.lerp(this.cathTargetPos, Math.min(1, dt * 4.5));
          this.camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
        } else {
          const moveFwd = (this.keys.has('KeyW') || this.keys.has('ArrowUp') ? 1 : 0) -
                          (this.keys.has('KeyS') || this.keys.has('ArrowDown') ? 1 : 0);
          const moveStrafe = (this.keys.has('KeyD') || this.keys.has('ArrowRight') ? 1 : 0) -
                             (this.keys.has('KeyA') || this.keys.has('ArrowLeft') ? 1 : 0);
          const speed = this.keys.has('ShiftLeft') ? 5.6 : 3.2;
          let dx = 0, dz = 0;
          if (moveFwd !== 0 || moveStrafe !== 0) {
            const sinY = Math.sin(this.yaw);
            const cosY = Math.cos(this.yaw);
            dx = (-sinY * moveFwd + cosY * moveStrafe) * speed * dt;
            dz = (-cosY * moveFwd - sinY * moveStrafe) * speed * dt;
            movingSpeed = speed;
          }
          const res = this.cathedral.physics.move(dx, dz, dt);
          const moved = Math.hypot(res.x - this.cathPlayerPos.x, res.z - this.cathPlayerPos.z);
          this.cathPlayerPos.set(res.x, res.y, res.z);
          this.camera.position.copy(this.cathPlayerPos);
          this.camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
          if (res.landed) {
            this.cathedral.audio.playStoneStep(res.z < this.cathedral.meta.portalThresholdZ);
          } else if (moved > 0.004 && res.grounded) {
            this.stepDist += moved;
            if (this.stepDist > 0.72) {
              this.stepDist = 0;
              this.cathedral.audio.playStoneStep(res.z < this.cathedral.meta.portalThresholdZ);
            }
          }
        }
      }
      this.tmpFwd.set(0, 0, -1).applyQuaternion(this.camera.quaternion);
      this.cathedral.update(this.elapsed, dt, this.cathPlayerPos, this.tmpFwd, this.activeDialogueId !== null);
      this.syncCarriedToCamera(this.cathedral.scene, dt, movingSpeed);
      this.cathPipeline.render();
      return;
    }

    // === 58F PENTHOUSE APARTMENT (snappy 2.8s atmospheric grid-dip opening glide!) ===
    if (this.introTimer >= 0) {
      this.introTimer += dt;
      const t = Math.min(1, this.introTimer / 2.8);
      const ease = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
      // Subtle grounded 0.30s grid-dip flicker around t = 1.2s so the player FEELS the outage before inspecting the seal!
      if (this.introTimer >= 1.2 && !this.introGridDipped) {
        this.introGridDipped = true;
        this.audio.playGridDip();
        this.setLights(false);
        window.setTimeout(() => { if (this.activeScene === 'apartment') this.setLights(true); }, 300);
      }
      this.tmpV0.set(0.25, 1.84, -2.55);
      this.tmpV1.set(-2.35, 1.62, 0.25);
      this.tmpL0.set(3.8, -1.5, -165.0);
      this.tmpL1.set(-4.85, 1.05, -1.50);
      this.camera.position.lerpVectors(this.tmpV0, this.tmpV1, ease);
      this.tmpLook.lerpVectors(this.tmpL0, this.tmpL1, ease);
      this.lookAtPoint(this.tmpLook);
      if (this.introTimer >= 2.85) {
        this.skipIntro();
      }
    } else if (!this.manualCameraOverride && !blocked) {
      if (this.seated) {
        this.camera.position.lerp(this.targetPos, Math.min(1, dt * 4.5));
        this.camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
      } else {
        const moveFwd = (this.keys.has('KeyW') || this.keys.has('ArrowUp') ? 1 : 0) -
                        (this.keys.has('KeyS') || this.keys.has('ArrowDown') ? 1 : 0);
        const moveStrafe = (this.keys.has('KeyD') || this.keys.has('ArrowRight') ? 1 : 0) -
                           (this.keys.has('KeyA') || this.keys.has('ArrowLeft') ? 1 : 0);
        const speed = this.keys.has('ShiftLeft') ? 3.2 : 2.15;
        let dx = 0, dz = 0;
        if (moveFwd !== 0 || moveStrafe !== 0) {
          const sinY = Math.sin(this.yaw);
          const cosY = Math.cos(this.yaw);
          dx = (-sinY * moveFwd + cosY * moveStrafe) * speed * dt;
          dz = (-cosY * moveFwd - sinY * moveStrafe) * speed * dt;
          movingSpeed = speed;
        }
        const res = this.physics.move(dx, dz, dt);
        const moved = Math.hypot(res.x - this.playerPos.x, res.z - this.playerPos.z);
        this.playerPos.set(res.x, res.y, res.z);
        this.camera.position.copy(this.playerPos);
        this.camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ');

        if (res.landed) {
          const onRug = Math.abs(res.x - 0.05) < 1.9 && Math.abs(res.z + 0.58) < 1.5;
          this.audio.playFootstep(onRug);
        } else if (moved > 0.002 && res.grounded) {
          this.stepDist += moved;
          if (this.stepDist > 0.62) {
            this.stepDist = 0;
            const onRug = Math.abs(res.x - 0.05) < 1.9 && Math.abs(res.z + 0.58) < 1.5;
            this.audio.playFootstep(onRug);
          }
        }
      }
    }

    // Dynamic ambient systems + apartment upgrades!
    this.city.update(this.elapsed, dt, this.rainLevel);
    this.aptUpgrades.update(this.elapsed);
    if (this.vinylDisc && this.audio.isMusicOn()) {
      this.vinylDisc.rotation.y -= dt * 1.15;
    }
    if (this.candleLight) {
      this.candleLight.intensity = 1.25 + Math.sin(this.elapsed * 11.3) * 0.14 + Math.cos(this.elapsed * 17.7) * 0.09;
    }
    if (this.aptSealGroup && this.aptSealGlowMat) {
      const showSeal = !this.store.state.flags.sealInspected;
      this.aptSealGroup.visible = showSeal;
      if (showSeal) {
        this.aptSealGlowMat.opacity = 0.42 + Math.sin(this.elapsed * 4.0) * 0.32;
      }
    }
    this.audio.updateProximity(this.camera.position.z, this.rainLevel);
    this.syncCarriedToCamera(this.scene, dt, movingSpeed);

    this.pipeline.render();
  };

  dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.animId);
    const dom = this.renderer?.domElement;
    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('mousemove', this.onMouseMove);
    window.removeEventListener('mouseup', this.onMouseUp);
    window.removeEventListener('blur', this.onWindowBlur);
    document.removeEventListener('visibilitychange', this.onVisibilityChange);
    dom?.removeEventListener('mousedown', this.onCanvasMouseDown);
    dom?.removeEventListener('click', this.onCanvasClick);
    document.removeEventListener('pointerlockchange', this.onPointerLockChange);
    document.removeEventListener('pointerlockerror', this.onPointerLockError);
    if (this.toastTimer !== null) clearTimeout(this.toastTimer);
    if (this.endingTimer !== null) clearTimeout(this.endingTimer);
    if (this.loadingTimer !== null) clearInterval(this.loadingTimer);
    this.store.dispose();
    this.audio.dispose();
    this.district?.dispose();
    this.cathedral?.dispose();
    this.substation?.dispose();
    this.renderer?.dispose();
    if (dom?.parentNode) {
      dom.parentNode.removeChild(dom);
    }
  }
}
