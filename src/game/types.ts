export type ActiveScene = 'apartment' | 'district' | 'cathedral' | 'substation';
export type QualityPreset = 'high' | 'medium' | 'low';
export type GamePhase = 'title' | 'intro' | 'playing' | 'climax' | 'ending' | 'freeroam';

export type NPCId = 'master_lin' | 'barista_nora' | 'mechanic_kai' | 'sister_serene';

export type DialogueTone = 'warm' | 'guarded' | 'blunt';

export type UpgradeId =
  | 'string_lights'
  | 'vinyl_rack'
  | 'pourover_corner'
  | 'feature_tree'
  | 'paper_lantern';

export type CollectibleId =
  | 'tuning_fork'
  | 'harbor_vinyl'
  | 'harbor_camera'
  | 'amber_crystal'
  | 'wishing_bottle';

export type CargoId =
  | 'voltage_module'
  | 'ramen_thermos'
  | 'resonator_core'
  | 'harmonic_reel'
  | 'spare_umbrella';

export type QuestId =
  | 'q1_first_light'
  | 'q2_warm_ticket'
  | 'q3_glass_chime'
  | 'q4_substation_03'
  | 'q5_relight'
  | 'q6_home'
  | 's1_umbrella_favor';

export type QuestStatus = 'locked' | 'available' | 'active' | 'completed';

export interface QuestObjectiveMeta {
  id: string;
  label: string;
  scene: ActiveScene;
  /** World-space position in that scene for subtle diegetic beacon */
  pos: [number, number, number];
}

export interface QuestDef {
  id: QuestId;
  title: string;
  subtitle: string;
  main: boolean;
  rewardCredits: number;
  summary: string;
  objectives: QuestObjectiveMeta[];
}

export interface ShopUpgradeDef {
  id: UpgradeId;
  name: string;
  subtitle: string;
  price: number;
  description: string;
  locationLabel: string;
}

export interface CollectibleDef {
  id: CollectibleId;
  name: string;
  shortTag: string;
  zoneLabel: string;
  lore: string;
  accentColor: string;
}

export interface CargoDef {
  id: CargoId;
  name: string;
  description: string;
  color: number;
  glow: number;
}

export interface InboxMessage {
  id: string;
  from: string;
  role: string;
  title: string;
  body: string;
  time: string;
  read: boolean;
}

export interface NewsEntry {
  id: string;
  tag: string;
  title: string;
  body: string;
}

export interface NPCState {
  met: boolean;
  trust: number; // 0..3
  talkCount: number;
  flags: Record<string, boolean>;
}

export interface WorldFlags {
  introSeen: boolean;
  terminalChecked: boolean;
  ramenBreakerFixed: boolean;
  helpedLinBeforeDelivery: boolean;
  streetLampsRestored: boolean;
  bookshopThermosDelivered: boolean;
  skywalkCapsuleFound: boolean;
  substationUnlocked: boolean;
  blackBoxHeard: boolean;
  coreRecovered: boolean;
  cityRelit: boolean;
  cathedralClimaxDone: boolean;
  chapter1Done: boolean;
  umbrellaDelivered: boolean;
  candlesLitCount: number;
  /** Phase 5 grounded narrative progression flags */
  ticket0314Found: boolean;
  noraTapePlayed: boolean;
  umbrellaUnlocked: boolean;
  umbrellaPickedUp: boolean;
  relayChoiceTideAlley: boolean;
  /** Phase 6 hands-on opening clues & breaker repair */
  sealInspected?: boolean;
  kaiSealChoice?: 'pressed' | 'spared';
  kaiJumperGiven?: boolean;
  satchelChecked?: boolean;
}

export interface CustomWaypoint {
  scene: ActiveScene;
  x: number;
  z: number;
  label: string;
}

export interface GameSettings {
  quality: QualityPreset;
  masterVolume: number;
  musicVolume: number;
  mouseSens: number;
  showBeacon: boolean;
  renderScale: number;
}

export interface SaveData {
  version: 2;
  savedAt: string;
  playTimeSec: number;
  phase: GamePhase;
  activeScene: ActiveScene;
  playerPos: [number, number, number];
  playerYaw: number;
  credits: number;
  activeQuestId: QuestId | null;
  questStatus: Record<QuestId, QuestStatus>;
  questStep: Record<QuestId, number>;
  carrying: CargoId | null;
  thermosWarmth: number; // 0..100 for Q2 hot broth delivery
  inventory: Array<{ id: string; name: string; count: number; note: string }>;
  upgrades: UpgradeId[];
  collectibles: CollectibleId[];
  npcs: Record<NPCId, NPCState>;
  flags: WorldFlags;
  messages: InboxMessage[];
  newsIds: string[];
  settings: GameSettings;
  customWaypoint: CustomWaypoint | null;
  discoveredScenes: ActiveScene[];
  dialogueTone?: DialogueTone;
}

/** Backwards-compatibility alias during Phase 5 engine integration. */
export type SaveDataV1 = SaveData;

export type SaveDataV2 = SaveData;

export interface DialogueChoice {
  label: string;
  next?: string;
  action?:
    | { type: 'buy'; name: string; price: number; note: string }
    | { type: 'quest_event'; event: string }
    | { type: 'close' };
  disabledReason?: string;
}

export interface DialogueLine {
  id: string;
  speaker: string;
  role: string;
  npcId?: NPCId;
  text: string;
  choices: DialogueChoice[];
}

export interface HUDWaypoint {
  label: string;
  x: number; // normalized 0..1 viewport X
  y: number; // normalized 0..1 viewport Y
  dist: number;
  inFront: boolean;
  color: string;
  crossScene: boolean;
}

export interface RestorationPromptState {
  id: string;
  label: string;
  progress: number; // 0..1 while holding/running
  active: boolean;
}

export interface SubstationHUDState {
  alertLevel: number; // 0..1
  spotted: boolean;
  checkpointLabel: string;
  blackBoxFound: boolean;
  hasCore: boolean;
}
