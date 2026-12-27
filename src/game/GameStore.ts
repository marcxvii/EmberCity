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
  GamePhase,
  GameSettings,
  InboxMessage,
  NPCId,
  QuestId,
  QuestStatus,
  SaveDataV1,
  UpgradeId,
} from './types';

const SAVE_KEY = 'ember_city_save_v1';
const MANUAL_SAVE_KEY = 'ember_city_save_manual_v1';

function createInitialNPCs(): SaveDataV1['npcs'] {
  return {
    master_lin: { met: false, trust: 0, talkCount: 0, flags: {} },
    barista_nora: { met: false, trust: 0, talkCount: 0, flags: {} },
    mechanic_kai: { met: false, trust: 0, talkCount: 0, flags: {} },
    sister_serene: { met: false, trust: 0, talkCount: 0, flags: {} },
  };
}

export function createDefaultSave(keepSettings?: GameSettings): SaveDataV1 {
  return {
    version: 1,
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
    },
    messages: INITIAL_MESSAGES.map((m) => ({ ...m })),
    newsIds: INITIAL_NEWS.map((n) => n.id),
    settings: keepSettings ?? {
      quality: 'high',
      masterVolume: 0.85,
      musicVolume: 0.72,
      mouseSens: 1.0,
      showBeacon: true,
    },
  };
}

export type GameEventListener = (state: SaveDataV1) => void;

export class GameStore {
  public state: SaveDataV1;
  private listeners = new Set<GameEventListener>();
  private autoSaveTimer: number | null = null;

  constructor() {
    const loaded = this.readFromKey(SAVE_KEY);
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

  private readFromKey(key: string): SaveDataV1 | null {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as Partial<SaveDataV1>;
      if (!parsed || parsed.version !== 1) return null;
      const base = createDefaultSave();
      return {
        ...base,
        ...parsed,
        questStatus: { ...base.questStatus, ...(parsed.questStatus ?? {}) },
        questStep: { ...base.questStep, ...(parsed.questStep ?? {}) },
        npcs: {
          master_lin: { ...base.npcs.master_lin, ...(parsed.npcs?.master_lin ?? {}) },
          barista_nora: { ...base.npcs.barista_nora, ...(parsed.npcs?.barista_nora ?? {}) },
          mechanic_kai: { ...base.npcs.mechanic_kai, ...(parsed.npcs?.mechanic_kai ?? {}) },
          sister_serene: { ...base.npcs.sister_serene, ...(parsed.npcs?.sister_serene ?? {}) },
        },
        flags: { ...base.flags, ...(parsed.flags ?? {}) },
        settings: { ...base.settings, ...(parsed.settings ?? {}) },
      };
    } catch {
      return null;
    }
  }

  hasAutoSave(): boolean {
    return this.readFromKey(SAVE_KEY) !== null;
  }

  hasManualSave(): boolean {
    return this.readFromKey(MANUAL_SAVE_KEY) !== null;
  }

  saveAuto(): void {
    try {
      this.state.savedAt = new Date().toISOString();
      localStorage.setItem(SAVE_KEY, JSON.stringify(this.state));
    } catch {
      // Ignore quota issues in private browsing
    }
  }

  saveManual(): boolean {
    try {
      this.state.savedAt = new Date().toISOString();
      const s = JSON.stringify(this.state);
      localStorage.setItem(MANUAL_SAVE_KEY, s);
      localStorage.setItem(SAVE_KEY, s);
      return true;
    } catch {
      return false;
    }
  }

  loadAuto(): boolean {
    const s = this.readFromKey(SAVE_KEY);
    if (!s) return false;
    this.state = s;
    this.emit(false);
    return true;
  }

  loadManual(): boolean {
    const s = this.readFromKey(MANUAL_SAVE_KEY);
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
    this.state.playerPos = [
      Math.round(pos[0] * 100) / 100,
      Math.round(pos[1] * 100) / 100,
      Math.round(pos[2] * 100) / 100,
    ];
    this.state.playerYaw = Math.round(yaw * 1000) / 1000;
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
      // Pick next active main/side quest automatically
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
