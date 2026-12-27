import {
  CARGO_DEFS,
  COLLECTIBLE_DEFS,
  EVOLVING_NEWS,
  INITIAL_MESSAGES,
  INITIAL_NEWS,
  QUEST_DEFS,
  SHOP_UPGRADES,
} from './storyData';
import type {
  ActiveScene,
  CargoId,
  CollectibleId,
  CustomWaypoint,
  DialogueTone,
  GamePhase,
  GameSettings,
  InboxMessage,
  NPCId,
  QuestId,
  QuestStatus,
  SaveData,
  UpgradeId,
} from './types';

const SAVE_KEY = 'ember_city_save_v2';
const LEGACY_SAVE_KEY = 'ember_city_save_v1';
const MANUAL_SAVE_KEY = 'ember_city_save_manual_v2';
const LEGACY_MANUAL_SAVE_KEY = 'ember_city_save_manual_v1';

function createInitialNPCs(): SaveData['npcs'] {
  return {
    master_lin: { met: false, trust: 0, talkCount: 0, flags: {} },
    barista_nora: { met: false, trust: 0, talkCount: 0, flags: {} },
    mechanic_kai: { met: false, trust: 0, talkCount: 0, flags: {} },
    sister_serene: { met: false, trust: 0, talkCount: 0, flags: {} },
  };
}

export function createDefaultSave(keepSettings?: GameSettings): SaveData {
  return {
    version: 2,
    savedAt: new Date().toISOString(),
    playTimeSec: 0,
    phase: 'intro',
    activeScene: 'apartment',
    playerPos: [0.45, 1.62, 3.02],
    playerYaw: 0.08,
    credits: 80,
    activeQuestId: 'q1_first_light',
    questStatus: {
      q1_first_light: 'active',
      q2_warm_ticket: 'locked',
      q3_glass_chime: 'locked',
      q4_substation_03: 'locked',
      q5_relight: 'locked',
      q6_home: 'locked',
      s1_umbrella_favor: 'locked',
    },
    questStep: {
      q1_first_light: 0,
      q2_warm_ticket: 0,
      q3_glass_chime: 0,
      q4_substation_03: 0,
      q5_relight: 0,
      q6_home: 0,
      s1_umbrella_favor: 0,
    },
    carrying: null,
    thermosWarmth: 100,
    inventory: [],
    upgrades: [],
    collectibles: [],
    npcs: createInitialNPCs(),
    flags: {
      introSeen: false,
      terminalChecked: false,
      ramenBreakerFixed: false,
      helpedLinBeforeDelivery: false,
      streetLampsRestored: false,
      bookshopThermosDelivered: false,
      skywalkCapsuleFound: false,
      substationUnlocked: false,
      blackBoxHeard: false,
      coreRecovered: false,
      cityRelit: false,
      cathedralClimaxDone: false,
      chapter1Done: false,
      umbrellaDelivered: false,
      candlesLitCount: 0,
      ticket0314Found: false,
      noraTapePlayed: false,
      umbrellaUnlocked: false,
      umbrellaPickedUp: false,
      relayChoiceTideAlley: false,
      sealInspected: false,
      kaiJumperGiven: false,
      satchelChecked: false,
    },
    messages: INITIAL_MESSAGES.map((m) => ({ ...m })),
    newsIds: INITIAL_NEWS.map((n) => n.id),
    settings: keepSettings
      ? {
          ...keepSettings,
          renderScale:
            typeof keepSettings.renderScale === 'number' && Number.isFinite(keepSettings.renderScale)
              ? keepSettings.renderScale
              : 1.0,
        }
      : {
          quality: 'high',
          masterVolume: 0.85,
          musicVolume: 0.72,
          mouseSens: 1.0,
          showBeacon: true,
          renderScale: 1.0,
        },
    customWaypoint: null,
    discoveredScenes: ['apartment'],
  };
}

export type GameEventListener = (state: SaveData) => void;

export class GameStore {
  public state: SaveData;
  private listeners = new Set<GameEventListener>();
  private autoSaveTimer: number | null = null;

  constructor() {
    const loaded = this.readFromKey(SAVE_KEY) ?? this.readFromKey(LEGACY_SAVE_KEY);
    this.state = loaded ?? createDefaultSave();
  }

  subscribe(fn: GameEventListener): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private emit(autoSave = true): void {
    for (const fn of this.listeners) fn(this.state);
    if (autoSave) this.scheduleAutoSave();
  }

  private scheduleAutoSave(): void {
    if (this.autoSaveTimer !== null) clearTimeout(this.autoSaveTimer);
    this.autoSaveTimer = window.setTimeout(() => {
      this.autoSaveTimer = null;
      this.saveAuto();
    }, 350);
  }

  private migrateParsed(raw: unknown): SaveData | null {
    if (!raw || typeof raw !== 'object') return null;
    const parsed = raw as Record<string, unknown>;
    const ver = parsed.version;
    if (ver !== 1 && ver !== 2) return null;

    const base = createDefaultSave();
    const p = parsed as Partial<SaveData>;

    const flags = { ...base.flags, ...(p.flags ?? {}) };
    const questStatus = { ...base.questStatus, ...(p.questStatus ?? {}) };
    const questStep = { ...base.questStep, ...(p.questStep ?? {}) };

    // Safe migration from v1 saves into v2 narrative step semantics
    if (ver === 1) {
      if (flags.bookshopThermosDelivered && !flags.ticket0314Found) {
        flags.ticket0314Found = true;
      }
      if (flags.skywalkCapsuleFound && !flags.noraTapePlayed) {
        flags.noraTapePlayed = true;
      }
      if (questStatus.s1_umbrella_favor === 'active' || questStatus.s1_umbrella_favor === 'completed') {
        flags.umbrellaUnlocked = true;
      }
      if (p.carrying === 'spare_umbrella' || flags.umbrellaDelivered) {
        flags.umbrellaPickedUp = true;
      }
      // In v1, Q2 step 1 was deliver_soup and step 2 was fix_street_box; v2 swaps them.
      if (questStatus.q2_warm_ticket === 'active') {
        if (flags.bookshopThermosDelivered && !flags.streetLampsRestored) {
          questStep.q2_warm_ticket = 1;
        } else if (flags.streetLampsRestored && !flags.bookshopThermosDelivered) {
          questStep.q2_warm_ticket = 2;
        }
      }
    }

    const discovered = Array.isArray(p.discoveredScenes)
      ? Array.from(new Set(p.discoveredScenes)) as ActiveScene[]
      : Array.from(new Set<ActiveScene>(['apartment', (p.activeScene as ActiveScene) || 'apartment']));

    const messages =
      Array.isArray(p.messages) && p.messages.length > 0
        ? p.messages
        : base.messages;

    return {
      ...base,
      ...p,
      version: 2,
      questStatus,
      questStep,
      npcs: {
        master_lin: { ...base.npcs.master_lin, ...(p.npcs?.master_lin ?? {}) },
        barista_nora: { ...base.npcs.barista_nora, ...(p.npcs?.barista_nora ?? {}) },
        mechanic_kai: { ...base.npcs.mechanic_kai, ...(p.npcs?.mechanic_kai ?? {}) },
        sister_serene: { ...base.npcs.sister_serene, ...(p.npcs?.sister_serene ?? {}) },
      },
      flags,
      messages,
      settings: {
        ...base.settings,
        ...(p.settings ?? {}),
        renderScale:
          typeof p.settings?.renderScale === 'number' && Number.isFinite(p.settings.renderScale)
            ? p.settings.renderScale
            : 1.0,
      },
      customWaypoint: p.customWaypoint ?? null,
      discoveredScenes: discovered,
      dialogueTone: p.dialogueTone,
    };
  }

  private readFromKey(key: string): SaveData | null {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return null;
      return this.migrateParsed(JSON.parse(raw));
    } catch {
      return null;
    }
  }

  hasAutoSave(): boolean {
    return this.readFromKey(SAVE_KEY) !== null || this.readFromKey(LEGACY_SAVE_KEY) !== null;
  }

  hasManualSave(): boolean {
    return this.readFromKey(MANUAL_SAVE_KEY) !== null || this.readFromKey(LEGACY_MANUAL_SAVE_KEY) !== null;
  }

  saveAuto(): void {
    try {
      this.state.savedAt = new Date().toISOString();
      this.state.version = 2;
      localStorage.setItem(SAVE_KEY, JSON.stringify(this.state));
    } catch {
      // Ignore quota issues in private browsing
    }
  }

  saveManual(): boolean {
    try {
      this.state.savedAt = new Date().toISOString();
      this.state.version = 2;
      const s = JSON.stringify(this.state);
      localStorage.setItem(MANUAL_SAVE_KEY, s);
      localStorage.setItem(SAVE_KEY, s);
      return true;
    } catch {
      return false;
    }
  }

  loadAuto(): boolean {
    const s = this.readFromKey(SAVE_KEY) ?? this.readFromKey(LEGACY_SAVE_KEY);
    if (!s) return false;
    this.state = s;
    this.emit(false);
    return true;
  }

  loadManual(): boolean {
    const s = this.readFromKey(MANUAL_SAVE_KEY) ?? this.readFromKey(LEGACY_MANUAL_SAVE_KEY);
    if (!s) return false;
    this.state = s;
    this.emit(true);
    return true;
  }

  startNewGame(): void {
    const keepSettings = { ...this.state.settings };
    this.state = createDefaultSave(keepSettings);
    this.state.phase = 'intro';
    this.saveAuto();
    this.emit(false);
  }

  syncPosition(scene: ActiveScene, pos: [number, number, number], yaw: number): void {
    this.state.activeScene = scene;
    if (!this.state.discoveredScenes.includes(scene)) {
      this.state.discoveredScenes.push(scene);
    }
    this.state.playerPos = [
      Math.round(pos[0] * 100) / 100,
      Math.round(pos[1] * 100) / 100,
      Math.round(pos[2] * 100) / 100,
    ];
    this.state.playerYaw = Math.round(yaw * 1000) / 1000;
  }

  markSceneDiscovered(scene: ActiveScene): void {
    if (!this.state.discoveredScenes.includes(scene)) {
      this.state.discoveredScenes.push(scene);
      this.emit();
    }
  }

  setCustomWaypoint(wp: CustomWaypoint | null): void {
    this.state.customWaypoint = wp;
    this.emit();
  }

  setDialogueTone(tone: DialogueTone): void {
    this.state.dialogueTone = tone;
    this.emit();
  }

  tickPlayTime(dt: number): void {
    if (this.state.phase === 'playing' || this.state.phase === 'freeroam' || this.state.phase === 'climax') {
      this.state.playTimeSec += dt;
      if (this.state.carrying === 'ramen_thermos' && this.state.thermosWarmth > 15) {
        this.state.thermosWarmth = Math.max(15, this.state.thermosWarmth - dt * 0.42);
      }
    }
  }

  setPhase(p: GamePhase): void {
    this.state.phase = p;
    this.emit();
  }

  updateSettings(patch: Partial<GameSettings>): void {
    this.state.settings = { ...this.state.settings, ...patch };
    this.emit();
  }

  markMessageRead(id: string): void {
    const msg = this.state.messages.find((m) => m.id === id);
    if (msg && !msg.read) {
      msg.read = true;
      this.emit();
    }
  }

  addMessage(msg: Omit<InboxMessage, 'read'>): void {
    if (this.state.messages.some((m) => m.id === msg.id)) return;
    this.state.messages.unshift({ ...msg, read: false });
    this.emit();
  }

  addNews(newsKey: keyof typeof EVOLVING_NEWS): void {
    const id = EVOLVING_NEWS[newsKey].id;
    if (!this.state.newsIds.includes(id)) {
      this.state.newsIds.unshift(id);
      this.emit();
    }
  }

  getUnreadCount(): number {
    return this.state.messages.filter((m) => !m.read).length;
  }

  hasItem(id: string): boolean {
    return this.state.inventory.some((i) => i.id === id && i.count > 0);
  }

  addCredits(amount: number): void {
    this.state.credits = Math.max(0, Math.round(this.state.credits + amount));
    this.emit();
  }

  spendCredits(amount: number): boolean {
    if (this.state.credits < amount) return false;
    this.state.credits -= amount;
    this.emit();
    return true;
  }

  addItem(id: string, name: string, note: string, count = 1): void {
    const existing = this.state.inventory.find((i) => i.id === id);
    if (existing) existing.count += count;
    else this.state.inventory.push({ id, name, count, note });
    this.emit();
  }

  removeItem(id: string): void {
    const idx = this.state.inventory.findIndex((i) => i.id === id);
    if (idx !== -1) {
      this.state.inventory.splice(idx, 1);
      this.emit();
    }
  }

  buyUpgrade(id: UpgradeId): { ok: boolean; reason?: string } {
    if (this.state.upgrades.includes(id)) return { ok: false, reason: 'already' };
    const def = SHOP_UPGRADES.find((u) => u.id === id);
    if (!def) return { ok: false, reason: 'missing' };
    if (!this.spendCredits(def.price)) return { ok: false, reason: 'funds' };
    this.state.upgrades.push(id);
    this.emit();
    return { ok: true };
  }

  collect(id: CollectibleId): boolean {
    if (this.state.collectibles.includes(id)) return false;
    this.state.collectibles.push(id);
    const def = COLLECTIBLE_DEFS[id];
    this.addItem(`col_${id}`, def.name, def.shortTag);
    this.addCredits(40);
    this.emit();
    return true;
  }

  setCarrying(cargo: CargoId | null): void {
    this.state.carrying = cargo;
    if (cargo === 'ramen_thermos') this.state.thermosWarmth = 100;
    this.emit();
  }

  markNPCMet(npcId: NPCId, trustDelta = 0, flag?: string): void {
    const n = this.state.npcs[npcId];
    n.met = true;
    n.talkCount += 1;
    if (trustDelta) n.trust = Math.min(3, Math.max(0, n.trust + trustDelta));
    if (flag) n.flags[flag] = true;
    this.emit();
  }

  setQuest(id: QuestId, status: QuestStatus, step?: number): void {
    this.state.questStatus[id] = status;
    if (typeof step === 'number') this.state.questStep[id] = step;
    if (status === 'active') this.state.activeQuestId = id;
    else if (status === 'completed' && this.state.activeQuestId === id) {
      const nextActive = (Object.keys(this.state.questStatus) as QuestId[]).find(
        (qid) => this.state.questStatus[qid] === 'active',
      );
      this.state.activeQuestId = nextActive ?? null;
    }
    this.emit();
  }

  setActiveQuestFocus(id: QuestId): void {
    if (this.state.questStatus[id] === 'active') {
      this.state.activeQuestId = id;
      this.emit();
    }
  }

  /**
   * World-interaction predicates decoupled from activeQuestId
   * so focusing a side quest never locks out main quest props or repairs.
   */
  canInteractRamenBreaker(): boolean {
    return !this.state.flags.ramenBreakerFixed;
  }

  canInteractStreetBox(): boolean {
    return !this.state.flags.streetLampsRestored;
  }

  canInteractBookshopDrop(): boolean {
    return (
      !this.state.flags.bookshopThermosDelivered &&
      (this.state.carrying === 'ramen_thermos' || this.state.flags.ticket0314Found)
    );
  }

  canInteractSkywalkCapsule(): boolean {
    return (
      !this.state.flags.skywalkCapsuleFound &&
      (this.state.flags.noraTapePlayed || this.state.questStatus.q3_glass_chime === 'active')
    );
  }

  canInteractSubstationHatch(): boolean {
    return true;
  }

  canInteractAstrolabeHub(): boolean {
    return !this.state.flags.cityRelit && this.state.flags.coreRecovered && this.state.questStep.q5_relight >= 1;
  }

  canInteractUmbrellaBusStop(): boolean {
    return (
      !this.state.flags.umbrellaDelivered &&
      (this.state.carrying === 'spare_umbrella' ||
        this.state.flags.umbrellaPickedUp ||
        this.hasItem('item_spare_umbrella'))
    );
  }

  getActiveObjective(): { questId: QuestId; questTitle: string; label: string; scene: ActiveScene; pos: [number, number, number] } | null {
    const qid = this.state.activeQuestId;
    if (!qid || this.state.questStatus[qid] !== 'active') return null;
    const def = QUEST_DEFS[qid];
    const stepIdx = Math.min(def.objectives.length - 1, this.state.questStep[qid] || 0);
    const obj = def.objectives[stepIdx];
    return {
      questId: qid,
      questTitle: def.title,
      label: obj.label,
      scene: obj.scene,
      pos: obj.pos,
    };
  }

  getCargoLabel(): string | null {
    return this.state.carrying ? CARGO_DEFS[this.state.carrying].name : null;
  }

  getProgressSummary(): {
    mainDone: number;
    mainTotal: number;
    collectiblesFound: number;
    collectiblesTotal: number;
    upgradesBought: number;
    upgradesTotal: number;
  } {
    const mainIds: QuestId[] = [
      'q1_first_light',
      'q2_warm_ticket',
      'q3_glass_chime',
      'q4_substation_03',
      'q5_relight',
      'q6_home',
    ];
    return {
      mainDone: mainIds.filter((id) => this.state.questStatus[id] === 'completed').length,
      mainTotal: mainIds.length,
      collectiblesFound: this.state.collectibles.length,
      collectiblesTotal: Object.keys(COLLECTIBLE_DEFS).length,
      upgradesBought: this.state.upgrades.length,
      upgradesTotal: SHOP_UPGRADES.length,
    };
  }

  dispose(): void {
    if (this.autoSaveTimer !== null) clearTimeout(this.autoSaveTimer);
    this.saveAuto();
  }
}
