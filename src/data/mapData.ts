import type { ActiveScene } from '../game/types';

export interface MapRect {
  x1: number;
  z1: number;
  x2: number;
  z2: number;
  fill?: string;
  stroke?: string;
  strokeWidth?: number;
  radius?: number;
  label?: string;
  subLabel?: string;
}

export interface MapCircle {
  x: number;
  z: number;
  r: number;
  fill?: string;
  stroke?: string;
  strokeWidth?: number;
  dashed?: boolean;
  label?: string;
}

export interface MapBuilding extends MapRect {
  id: string;
  name: string;
  shortLabel?: string;
  kind:
    | 'shop_enterable'
    | 'shop_exterior'
    | 'lobby'
    | 'facade'
    | 'stall'
    | 'furniture'
    | 'pillar'
    | 'platform'
    | 'counter';
  labelX?: number;
  labelZ?: number;
}

export interface MapPolyline {
  points: Array<[number, number]>;
  stroke: string;
  width: number;
  dashed?: number[];
  outlineStroke?: string;
  outlineWidth?: number;
  railStroke?: string;
  railOffset?: number;
  label?: string;
  labelPos?: [number, number];
}

export interface MapLandmark {
  id: string;
  name: string;
  shortLabel?: string;
  subtitle?: string;
  x: number;
  z: number;
  kind:
    | 'elevator'
    | 'portal'
    | 'shop'
    | 'plaza'
    | 'hatch'
    | 'interact'
    | 'altar'
    | 'exit'
    | 'core'
    | 'blackbox'
    | 'window';
  color?: string;
}

export interface MapNPCMeta {
  id: string;
  name: string;
  role: string;
  bio: string;
  x: number;
  z: number;
  color: string;
}

export interface MapZoneLabel {
  text: string;
  x: number;
  z: number;
  size?: number;
  color?: string;
  rotate?: number;
  minor?: boolean;
}

export interface SceneMapData {
  id: ActiveScene;
  name: string;
  subtitle: string;
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  minimapRadius: number;
  defaultScalePad: number;
  backdropColor: string;
  outerGround: MapRect[];
  plazaZones: MapRect[];
  roads: MapRect[];
  sidewalks: MapRect[];
  crosswalks: Array<{ x1: number; x2: number; z: number; depth?: number }>;
  waterAreas: MapRect[];
  stairs: Array<{ x1: number; z1: number; x2: number; z2: number; horizontal?: boolean; steps?: number }>;
  semicircles: Array<{ x: number; z: number; r: number; startAngle: number; endAngle: number; fill: string; stroke?: string; strokeWidth?: number }>;
  circles: MapCircle[];
  buildings: MapBuilding[];
  polylines: MapPolyline[];
  walls: MapPolyline[];
  landmarks: MapLandmark[];
  npcMetas: MapNPCMeta[];
  zoneLabels: MapZoneLabel[];
  /** Suggested exit anchor if player's cross-scene objective is in another scene */
  exitPortalForScene?: Partial<Record<ActiveScene, { x: number; z: number; label: string }>>;
}

export interface RoutePoint {
  x: number;
  z: number;
}

export const SCENE_ORDER: ActiveScene[] = ['district', 'cathedral', 'apartment', 'substation'];

export const SCENE_MAPS: Record<ActiveScene, SceneMapData> = {
  // =========================================================================
  // 1. 潮汐街区 (Tide District) — exact match to DistrictPhysics & Blender
  // =========================================================================
  district: {
    id: 'district',
    name: '潮汐街区',
    subtitle: 'TIDE DISTRICT',
    bounds: { minX: -32, maxX: 44, minZ: -58, maxZ: 80 },
    minimapRadius: 34,
    defaultScalePad: 0.9,
    backdropColor: '#080e1c',
    outerGround: [
      // Extended dusk horizon context so the circular radar never clips harshly near borders
      { x1: -72, z1: -98, x2: 84, z2: 118, fill: '#0c1324' },
      // Far road continuations (north & south of Main St)
      { x1: -3.6, z1: -92, x2: 3.6, z2: -54, fill: '#4e5466' },
      { x1: -3.6, z1: 58.5, x2: 3.6, z2: 64, fill: '#7f8391' },
      // Playable apron slab around Ember Residence
      { x1: -26, z1: 58.5, x2: 36, z2: 80, fill: '#1f2840', stroke: '#323f60', strokeWidth: 0.25 },
      // West / East upper terraces framing Sunken Plaza
      { x1: -32, z1: -58, x2: -17, z2: -26, fill: '#1f2840' },
      { x1: 17, z1: -58, x2: 44, z2: -26, fill: '#1f2840' },
    ],
    plazaZones: [
      // Pocket Plaza (雨息庭院)
      { x1: 8.8, z1: -15, x2: 28.5, z2: 7, fill: '#2c3854', stroke: '#52658d', strokeWidth: 0.25 },
      // Sunken Astrolabe Plaza (下沉星盘广场)
      { x1: -17.0, z1: -54, x2: 17.0, z2: -26, fill: '#1e2b48', stroke: '#6c82b0', strokeWidth: 0.45 },
      // North Cathedral Gateway Terrace
      { x1: -18.0, z1: -58.5, x2: 18.0, z2: -54, fill: '#33405e', stroke: '#5c7099', strokeWidth: 0.25 },
      // Skywalk elevator landing pad
      { x1: 14.5, z1: 7.0, x2: 22.8, z2: 16.5, fill: '#28344e' },
      // Lobby forecourt
      { x1: -10.5, z1: 58.5, x2: 10.5, z2: 64.5, fill: '#303b58' },
    ],
    roads: [
      // Main St wet asphalt roadway
      { x1: -3.6, z1: -26.0, x2: 3.6, z2: 58.5, fill: '#8e909b', stroke: '#aeb0bc', strokeWidth: 0.22 },
      // Tide Alley (汐影巷)
      { x1: -30.5, z1: -14.0, x2: -20.5, z2: 40.0, fill: '#5f6478', stroke: '#7f87a0', strokeWidth: 0.2 },
      // West alley north & south connector lanes
      { x1: -30.5, z1: -26.5, x2: -20.5, z2: -14.0, fill: '#4e5468' },
      { x1: -20.5, z1: -26.5, x2: -3.6, z2: -23.8, fill: '#4a5064' },
      { x1: -30.5, z1: 40.0, x2: -20.5, z2: 47.0, fill: '#4e5468' },
      { x1: -20.5, z1: 41.0, x2: -3.6, z2: 47.0, fill: '#53596d' },
      // East Lane (听雨窄巷)
      { x1: 8.8, z1: 36.0, x2: 43.2, z2: 48.0, fill: '#64697d', stroke: '#838ba4', strokeWidth: 0.2 },
    ],
    sidewalks: [
      // West Sidewalk
      { x1: -8.8, z1: -26.0, x2: -3.6, z2: 58.5, fill: '#37425f', stroke: '#505f84', strokeWidth: 0.16 },
      // East Sidewalk
      { x1: 3.6, z1: -26.0, x2: 8.8, z2: 58.5, fill: '#37425f', stroke: '#505f84', strokeWidth: 0.16 },
    ],
    crosswalks: [
      { x1: -3.4, x2: 3.4, z: 48, depth: 2.3 },
      { x1: -3.4, x2: 3.4, z: 22, depth: 2.3 },
      { x1: -3.4, x2: 3.4, z: -2, depth: 2.3 },
      { x1: -3.4, x2: 3.4, z: -23, depth: 2.3 },
    ],
    waterAreas: [
      // Pocket Plaza water trough centered [17.6, -4.0], size 5.8x5.8
      { x1: 14.7, z1: -6.9, x2: 20.5, z2: -1.1, fill: '#154666', stroke: '#5fc2e2', strokeWidth: 0.26, radius: 0.45 },
    ],
    stairs: [
      // South & North grand stairs into Sunken Astrolabe Plaza
      { x1: -6.3, z1: -29.4, x2: 6.3, z2: -26.0, horizontal: true, steps: 6 },
      { x1: -6.3, z1: -54.0, x2: 6.3, z2: -50.6, horizontal: true, steps: 6 },
    ],
    semicircles: [],
    circles: [
      // Central astrolabe sculpture [0, -40], r = 2.6
      { x: 0, z: -40, r: 10.5, fill: 'rgba(130, 162, 222, 0.06)', stroke: 'rgba(160, 190, 240, 0.28)', strokeWidth: 0.2, dashed: true },
      { x: 0, z: -40, r: 6.2, fill: 'rgba(240, 198, 128, 0.05)', stroke: 'rgba(240, 198, 128, 0.28)', strokeWidth: 0.18 },
      { x: 0, z: -40, r: 2.6, fill: '#35486e', stroke: '#e8c488', strokeWidth: 0.38 },
      // Star Hub trigger at [0, -23.5]
      { x: 0, z: -23.5, r: 1.45, fill: 'rgba(242, 196, 118, 0.18)', stroke: 'rgba(244, 206, 138, 0.7)', strokeWidth: 0.2 },
    ],
    buildings: [
      // === Enterable shops (warmer amber-umber highlight) ===
      {
        id: 'lobby_ember',
        name: '星烬寓所 1F 大堂',
        shortLabel: '星烬寓所',
        x1: -7.0,
        z1: 64.0,
        x2: 7.0,
        z2: 74.0,
        kind: 'lobby',
      },
      {
        id: 'cafe_glow',
        name: '微光咖啡馆',
        shortLabel: '微光咖啡',
        x1: -20.4,
        z1: -2.0,
        x2: -8.8,
        z2: 12.0,
        kind: 'shop_enterable',
      },
      {
        id: 'workshop_ember',
        name: '余烬工坊',
        shortLabel: '余烬工坊',
        x1: 8.8,
        z1: 17.5,
        x2: 22.8,
        z2: 31.5,
        kind: 'shop_enterable',
      },
      // === Key exterior shops & stalls ===
      {
        id: 'startide_mart',
        name: '星潮便利 24H',
        shortLabel: '星潮便利',
        x1: -18.8,
        z1: 27.0,
        x2: -8.8,
        z2: 41.0,
        kind: 'shop_exterior',
      },
      {
        id: 'ramen_stall',
        name: '潮汐深夜面屋',
        shortLabel: '深夜面屋',
        x1: -10.2,
        z1: 13.2,
        x2: -7.0,
        z2: 19.2,
        kind: 'stall',
      },
      {
        id: 'bookshop_vinyl',
        name: '静雨书店 · 唱片',
        shortLabel: '静雨书店',
        x1: -21.2,
        z1: -23.8,
        x2: -8.8,
        z2: -6.2,
        kind: 'shop_exterior',
      },
      // === Surrounding GTA-authentic city block silhouettes ===
      { id: 'fac_w_far1', name: '', x1: -44, z1: -54, x2: -31.2, z2: -24, kind: 'facade' },
      { id: 'fac_w_far2', name: '', x1: -44, z1: -20, x2: -31.2, z2: 14, kind: 'facade' },
      { id: 'fac_w_far3', name: '', x1: -44, z1: 18, x2: -31.2, z2: 52, kind: 'facade' },
      { id: 'fac_w_south', name: '', x1: -20.0, z1: 47.6, x2: -8.8, z2: 58.2, kind: 'facade' },
      { id: 'fac_w_lobby', name: '', x1: -24.5, z1: 64.0, x2: -7.6, z2: 79.0, kind: 'facade' },
      { id: 'fac_e_lobby', name: '', x1: 7.6, z1: 64.0, x2: 26.0, z2: 79.0, kind: 'facade' },
      { id: 'fac_e_south', name: '', x1: 8.8, z1: 48.6, x2: 38.0, z2: 58.2, kind: 'facade' },
      { id: 'fac_e_north_lane', name: '', x1: 23.4, z1: 17.5, x2: 43.2, z2: 35.4, kind: 'facade' },
      { id: 'fac_e_mid_pad', name: '', x1: 8.8, z1: 12.2, x2: 14.0, z2: 17.0, kind: 'facade' },
      { id: 'fac_e_plaza_back', name: '', x1: 29.2, z1: -24.0, x2: 43.2, z2: 15.0, kind: 'facade' },
      { id: 'fac_e_nw', name: '', x1: 18.0, z1: -56.0, x2: 43.2, z2: -26.5, kind: 'facade' },
      { id: 'fac_w_nw', name: '', x1: -30.0, z1: -56.0, x2: -18.0, z2: -28.0, kind: 'facade' },
      { id: 'fac_n_wing_w', name: '', x1: -18.0, z1: -62.0, x2: -7.6, z2: -54.8, kind: 'facade' },
      { id: 'fac_n_wing_e', name: '', x1: 7.6, z1: -62.0, x2: 18.0, z2: -54.8, kind: 'facade' },
    ],
    polylines: [
      // Main St dashed center line
      {
        points: [
          [0, -25.2],
          [0, 57.5],
        ],
        stroke: 'rgba(246, 226, 178, 0.72)',
        width: 0.24,
        dashed: [2.2, 2.0],
      },
      // Elevated Curved Glass Skywalk
      {
        points: [
          [17.8, 11.2],
          [15.2, 3.5],
          [11.0, -5.2],
          [5.5, -13.0],
          [0.0, -16.5],
          [-6.0, -18.0],
          [-12.5, -19.8],
        ],
        stroke: 'rgba(72, 198, 232, 0.42)',
        width: 4.1,
        outlineStroke: 'rgba(130, 232, 255, 0.88)',
        outlineWidth: 0.28,
        railStroke: 'rgba(182, 245, 255, 0.65)',
        railOffset: 1.95,
        label: '玻璃天桥',
        labelPos: [7.6, -11.4],
      },
    ],
    walls: [
      // Subtle recessed perimeter curb around Sunken Plaza
      {
        points: [
          [-17.0, -26.0],
          [-6.3, -26.0],
        ],
        stroke: '#7e94c0',
        width: 0.45,
      },
      {
        points: [
          [6.3, -26.0],
          [17.0, -26.0],
        ],
        stroke: '#7e94c0',
        width: 0.45,
      },
      {
        points: [
          [-17.0, -54.0],
          [-6.3, -54.0],
        ],
        stroke: '#7e94c0',
        width: 0.45,
      },
      {
        points: [
          [6.3, -54.0],
          [17.0, -54.0],
        ],
        stroke: '#7e94c0',
        width: 0.45,
      },
    ],
    landmarks: [
      { id: 'lm_elevator_home', name: '星烬寓所电梯（回 58F）', shortLabel: '寓所电梯', x: 0.0, z: 70.8, kind: 'elevator', color: '#f2ca82' },
      { id: 'lm_breaker', name: '面屋配电箱', shortLabel: '配电箱', x: -7.35, z: 13.6, kind: 'interact', color: '#f4a261' },
      { id: 'lm_lamp_box', name: '主街路灯配电箱', shortLabel: '路灯箱', x: -7.6, z: 8.8, kind: 'interact', color: '#f6c270' },
      { id: 'lm_drop_sill', name: '静雨书店投递点', shortLabel: '投递窗台', x: -8.2, z: -13.8, kind: 'interact', color: '#f2c48c' },
      { id: 'lm_substation_hatch', name: '三号变电站检修门', shortLabel: '变电检修门', x: -24.8, z: -12.0, kind: 'hatch', color: '#e87a64' },
      { id: 'lm_skywalk_lift', name: '观景天桥电梯', shortLabel: '天桥电梯', x: 17.8, z: 11.2, kind: 'elevator', color: '#78dcf5' },
      { id: 'lm_star_hub', name: '星盘枢纽控制台', shortLabel: '星盘枢纽', x: 0.0, z: -23.5, kind: 'interact', color: '#ffd584' },
      { id: 'lm_cathedral_gate', name: '圣光大教堂入口门廊', shortLabel: '大教堂门廊', x: 0.0, z: -55.0, kind: 'portal', color: '#c4d2ff' },
    ],
    npcMetas: [
      {
        id: 'master_lin',
        name: '林伯',
        role: '潮汐深夜面屋 · 店主',
        bio: '守着一口老汤锅，熟知潮汐主街每一条线路与往事。',
        x: -9.2,
        z: 16.0,
        color: '#e89c52',
      },
      {
        id: 'barista_nora',
        name: '林诺 · Nora',
        role: '微光咖啡馆 · 咖啡师',
        bio: '前城市声景设计师，在黑胶与手冲香里守着安静的雨声。',
        x: -17.55,
        z: 5.0,
        color: '#e6a6b4',
      },
      {
        id: 'mechanic_kai',
        name: '陆凯 · Kai',
        role: '余烬工坊 · 维修技师',
        bio: '负责维护主街路灯与旧电路，总能在雨夜里修好关键设备。',
        x: 18.35,
        z: 24.5,
        color: '#58c9c2',
      },
    ],
    zoneLabels: [
      { text: '潮汐主街', x: 0, z: 36, size: 13, color: 'rgba(246, 232, 200, 0.72)' },
      { text: '汐影巷', x: -25.5, z: 13, size: 12, color: 'rgba(182, 198, 232, 0.65)', rotate: -Math.PI / 2 },
      { text: '听雨窄巷', x: 26, z: 42, size: 12, color: 'rgba(182, 198, 232, 0.68)' },
      { text: '雨息庭院', x: 17.8, z: -11.4, size: 11.5, color: 'rgba(160, 212, 232, 0.75)' },
      { text: '下沉星盘广场', x: 0, z: -46.8, size: 12, color: 'rgba(218, 206, 178, 0.76)' },
    ],
    exitPortalForScene: {
      apartment: { x: 0.0, z: 70.8, label: '星烬寓所电梯' },
      cathedral: { x: 0.0, z: -55.0, label: '圣光大教堂入口' },
      substation: { x: -24.8, z: -12.0, label: '变电站检修门' },
    },
  },

  // =========================================================================
  // 2. 圣光大教堂 (Cathedral of Radiance)
  // =========================================================================
  cathedral: {
    id: 'cathedral',
    name: '圣光大教堂',
    subtitle: 'CATHEDRAL',
    bounds: { minX: -34, maxX: 34, minZ: -64, maxZ: 82 },
    minimapRadius: 36,
    defaultScalePad: 0.9,
    backdropColor: '#090d1b',
    outerGround: [
      { x1: -64, z1: -88, x2: 64, z2: 108, fill: '#0b1020' },
    ],
    plazaZones: [
      // Forecourt plaza
      { x1: -34, z1: 24, x2: 34, z2: 82, fill: '#2c344d', stroke: '#4c587a', strokeWidth: 0.35 },
      // Nave interior floor
      { x1: -15.2, z1: -32, x2: 15.2, z2: 24, fill: '#35394f', stroke: '#7b80a0', strokeWidth: 0.4 },
      // Transepts
      { x1: -24, z1: -48, x2: 24, z2: -32, fill: '#35394f', stroke: '#7b80a0', strokeWidth: 0.4 },
      // Central aisle carpet
      { x1: -1.6, z1: -40, x2: 1.6, z2: 18, fill: '#6b333a', stroke: '#b88c5c', strokeWidth: 0.18 },
    ],
    roads: [
      // Procession stone approach
      { x1: -6.5, z1: 30, x2: 6.5, z2: 72, fill: '#5d6378' },
    ],
    sidewalks: [],
    crosswalks: [],
    waterAreas: [
      // West mirror pool [-13.5, 50], size 10x22
      { x1: -18.5, z1: 39, x2: -8.5, z2: 61, fill: '#153e5e', stroke: '#62b6d8', strokeWidth: 0.3, radius: 0.4 },
      // East mirror pool [13.5, 50], size 10x22
      { x1: 8.5, z1: 39, x2: 18.5, z2: 61, fill: '#153e5e', stroke: '#62b6d8', strokeWidth: 0.3, radius: 0.4 },
    ],
    stairs: [
      // Grand steps X:-17..17, Z:24..30
      { x1: -17, z1: 24, x2: 17, z2: 30, horizontal: true, steps: 6 },
    ],
    semicircles: [
      // Apse Sanctuary centered [0, -50], r = 13.6 (curving north = angle Math.PI..2*Math.PI)
      { x: 0, z: -50, r: 13.6, startAngle: Math.PI, endAngle: Math.PI * 2, fill: '#3d3e58', stroke: '#d6bc8a', strokeWidth: 0.55 },
    ],
    circles: [
      // Central altar dais
      { x: 0, z: -50.8, r: 2.8, fill: '#4e465c', stroke: '#e8c47e', strokeWidth: 0.32 },
      // Nave rose-window floor projection hint
      { x: 0, z: -6, r: 5.2, fill: 'rgba(218, 172, 118, 0.08)', stroke: 'rgba(218, 184, 134, 0.28)', strokeWidth: 0.2, dashed: true },
    ],
    buildings: [
      // Pew banks X: ±4.55, Z: -22..+6
      { id: 'pew_w', name: '西侧长椅', x1: -7.1, z1: -22, x2: -2.0, z2: 6, kind: 'furniture' },
      { id: 'pew_e', name: '东侧长椅', x1: 2.0, z1: -22, x2: 7.1, z2: 6, kind: 'furniture' },
      // Altar block
      { id: 'altar_blk', name: '圣坛', x1: -2.4, z1: -52.2, x2: 2.4, z2: -49.4, kind: 'counter' },
      // Structural colonnade pillars
      ...[-16, -6, 4, 14].flatMap((z) => [
        { id: `cp_w_${z}`, name: '', x1: -10.2, z1: z - 0.85, x2: -8.5, z2: z + 0.85, kind: 'pillar' as const },
        { id: `cp_e_${z}`, name: '', x1: 8.5, z1: z - 0.85, x2: 10.2, z2: z + 0.85, kind: 'pillar' as const },
      ]),
    ],
    polylines: [],
    walls: [
      // Outer Cathedral wall outlines
      {
        points: [
          [-3.8, 24],
          [-15.2, 24],
          [-15.2, -32],
          [-24, -32],
          [-24, -48],
          [-13.6, -48],
        ],
        stroke: '#c6cadf',
        width: 0.65,
      },
      {
        points: [
          [3.8, 24],
          [15.2, 24],
          [15.2, -32],
          [24, -32],
          [24, -48],
          [13.6, -48],
        ],
        stroke: '#c6cadf',
        width: 0.65,
      },
    ],
    landmarks: [
      { id: 'lm_altar', name: '主祭坛 · 天使雕像', shortLabel: '主祭坛', x: 0, z: -50.8, kind: 'altar', color: '#f2ca82' },
      { id: 'lm_votive', name: '祈愿烛台', shortLabel: '祈愿烛台', x: -11.4, z: 8.5, kind: 'interact', color: '#ffbd6e' },
      { id: 'lm_cath_exit', name: '返回潮汐街区', shortLabel: '出口门廊', x: 0, z: 66, kind: 'exit', color: '#9ec4ff' },
    ],
    npcMetas: [
      {
        id: 'sister_serene',
        name: '守灯人 · 瑟琳',
        role: '圣光大教堂 · 守灯人',
        bio: '独自守着彩色花窗与百支烛火，熟知停电前最后一晚的钟声。',
        x: 2.85,
        z: -39.6,
        color: '#b8c4e8',
      },
    ],
    zoneLabels: [
      { text: '圣堂前庭广场', x: 0, z: 48, size: 12.5, color: 'rgba(202, 214, 240, 0.72)' },
      { text: '大教堂中殿', x: 0, z: -8, size: 12, color: 'rgba(232, 216, 188, 0.74)' },
      { text: '圣所耳堂', x: 0, z: -38.5, size: 11.5, color: 'rgba(224, 214, 240, 0.72)' },
      { text: '西镜池', x: -13.5, z: 50, size: 11, color: 'rgba(130, 206, 236, 0.72)' },
      { text: '东镜池', x: 13.5, z: 50, size: 11, color: 'rgba(130, 206, 236, 0.72)' },
    ],
    exitPortalForScene: {
      district: { x: 0, z: 66, label: '返回潮汐街区' },
      apartment: { x: 0, z: 66, label: '返回潮汐街区' },
      substation: { x: 0, z: 66, label: '返回潮汐街区' },
    },
  },

  // =========================================================================
  // 3. 58F 公寓 (Apartment)
  // =========================================================================
  apartment: {
    id: 'apartment',
    name: '58F 公寓',
    subtitle: 'EMBER RESIDENCE 58F',
    bounds: { minX: -6.2, maxX: 6.2, minZ: -4.2, maxZ: 4.2 },
    minimapRadius: 6.8,
    defaultScalePad: 0.88,
    backdropColor: '#090d1a',
    outerGround: [
      { x1: -18, z1: -16, x2: 18, z2: 16, fill: '#0b1020' },
    ],
    plazaZones: [
      // Cozy apartment floorplan footprint
      { x1: -5.8, z1: -3.85, x2: 5.8, z2: 3.85, fill: '#2c2732', stroke: '#9f948c', strokeWidth: 0.14 },
      // Living room rug zone
      { x1: -2.0, z1: -2.35, x2: 1.75, z2: 1.1, fill: '#3d333c', stroke: 'rgba(232,196,142,0.28)', strokeWidth: 0.06, radius: 0.16 },
    ],
    roads: [],
    sidewalks: [],
    crosswalks: [],
    waterAreas: [],
    stairs: [],
    semicircles: [],
    circles: [],
    buildings: [
      // Bedroom platform X:-5.8..-2.8, Z:0.6..3.8
      { id: 'apt_bed_plat', name: '卧室地台', shortLabel: '卧室地台', x1: -5.8, z1: 0.6, x2: -2.8, z2: 3.8, kind: 'platform' },
      // Kitchen peninsula X:2.4..5.8, Z:1.0..3.8
      { id: 'apt_kitchen', name: '厨房半岛', shortLabel: '厨房', x1: 2.4, z1: 1.0, x2: 5.8, z2: 3.8, kind: 'counter' },
      // Study desk near [-4.85, -1.50]
      { id: 'apt_desk', name: '书桌终端', shortLabel: '书桌', x1: -5.45, z1: -2.25, x2: -4.25, z2: -0.75, kind: 'furniture' },
      // Sofa centered [-0.15, 0.24]
      { id: 'apt_sofa', name: '窗边沙发', shortLabel: '沙发', x1: -1.45, z1: -0.26, x2: 1.15, z2: 0.74, kind: 'furniture' },
      // Coffee table
      { id: 'apt_table', name: '', x1: -0.95, z1: -1.45, x2: 0.65, z2: -0.82, kind: 'furniture' },
      // Vinyl cabinet
      { id: 'apt_vinyl', name: '唱片柜', shortLabel: '黑胶', x1: 4.95, z1: -2.6, x2: 5.75, z2: -0.5, kind: 'furniture' },
    ],
    polylines: [
      // Panoramic North Window glass wall along Z = -3.85
      {
        points: [
          [-5.6, -3.85],
          [5.6, -3.85],
        ],
        stroke: 'rgba(116, 214, 245, 0.85)',
        width: 0.22,
      },
    ],
    walls: [
      {
        points: [
          [-5.8, -3.85],
          [-5.8, 3.85],
          [-0.45, 3.85],
        ],
        stroke: '#c8bfb8',
        width: 0.16,
      },
      {
        points: [
          [1.35, 3.85],
          [5.8, 3.85],
          [5.8, -3.85],
        ],
        stroke: '#c8bfb8',
        width: 0.16,
      },
      // Privacy slat divider between bedroom & living room
      {
        points: [
          [-2.8, 0.6],
          [-2.8, 2.1],
        ],
        stroke: '#c29b70',
        width: 0.12,
      },
    ],
    landmarks: [
      { id: 'lm_apt_terminal', name: '星火书桌终端', shortLabel: '书桌终端', x: -4.85, z: -1.5, kind: 'interact', color: '#6fd8d0' },
      { id: 'lm_apt_sofa', name: '窗边沙发（静听雨声）', shortLabel: '观景沙发', x: -0.15, z: 0.24, kind: 'interact', color: '#f2c882' },
      { id: 'lm_apt_window', name: '北向全景落地窗', shortLabel: '全景落地窗', x: 0, z: -3.85, kind: 'window', color: '#78d4f5' },
      { id: 'lm_apt_elevator', name: '入户门 / 电梯（下楼）', shortLabel: '电梯门', x: 0.45, z: 3.6, kind: 'elevator', color: '#f2ca82' },
    ],
    npcMetas: [],
    zoneLabels: [
      { text: '客厅', x: -0.15, z: -2.0, size: 11.5, color: 'rgba(242, 224, 198, 0.62)' },
      { text: '雨夜天际线', x: 0, z: -4.45, size: 10.5, color: 'rgba(130, 214, 245, 0.7)' },
    ],
    exitPortalForScene: {
      district: { x: 0.45, z: 3.6, label: '下楼前往潮汐街区' },
      cathedral: { x: 0.45, z: 3.6, label: '下楼前往潮汐街区' },
      substation: { x: 0.45, z: 3.6, label: '下楼前往潮汐街区' },
    },
  },

  // =========================================================================
  // 4. 零灯变电站 (Substation 03)
  // =========================================================================
  substation: {
    id: 'substation',
    name: '零灯变电站',
    subtitle: 'SUBSTATION 03',
    bounds: { minX: -11.8, maxX: 11.8, minZ: -34.8, maxZ: 8.8 },
    minimapRadius: 20,
    defaultScalePad: 0.9,
    backdropColor: '#070c17',
    outerGround: [
      { x1: -28, z1: -50, x2: 28, z2: 24, fill: '#080e1a' },
    ],
    plazaZones: [
      // Main concrete chamber
      { x1: -11.8, z1: -34.8, x2: 11.8, z2: 8.8, fill: '#1e2b42', stroke: '#607496', strokeWidth: 0.35 },
      // Core reactor platform
      { x1: -5.4, z1: -34.0, x2: 5.4, z2: -28.0, fill: '#2c3448', stroke: '#e8a256', strokeWidth: 0.25 },
      // Entry maintenance deck
      { x1: -4.8, z1: 3.2, x2: 4.8, z2: 8.4, fill: '#26364f' },
    ],
    roads: [
      // Center maintenance aisle guide
      { x1: -2.0, z1: -28.0, x2: 2.0, z2: 3.2, fill: 'rgba(130, 152, 188, 0.22)' },
    ],
    sidewalks: [],
    crosswalks: [],
    waterAreas: [],
    stairs: [],
    semicircles: [],
    circles: [
      { x: 0, z: -31.5, r: 2.2, fill: 'rgba(248, 174, 88, 0.22)', stroke: '#ffbe68', strokeWidth: 0.32 },
    ],
    buildings: [
      // 7 exact cover pillars
      { id: 'pil_1', name: '', x1: -5.3, z1: -2.9, x2: -3.5, z2: -1.1, kind: 'pillar' },
      { id: 'pil_2', name: '', x1: 3.5, z1: -2.9, x2: 5.3, z2: -1.1, kind: 'pillar' },
      { id: 'pil_3', name: '', x1: -5.1, z1: -11.9, x2: -3.3, z2: -10.1, kind: 'pillar' },
      { id: 'pil_4', name: '', x1: 3.3, z1: -11.9, x2: 5.1, z2: -10.1, kind: 'pillar' },
      { id: 'pil_5', name: '', x1: -1.1, z1: -19.6, x2: 1.1, z2: -17.4, kind: 'pillar' },
      { id: 'pil_6', name: '', x1: -5.1, z1: -25.4, x2: -3.3, z2: -23.6, kind: 'pillar' },
      { id: 'pil_7', name: '', x1: 3.3, z1: -25.4, x2: 5.1, z2: -23.6, kind: 'pillar' },
    ],
    polylines: [
      // Hazard floor guide lines
      {
        points: [
          [-11.0, -6.5],
          [11.0, -6.5],
        ],
        stroke: 'rgba(232, 134, 86, 0.28)',
        width: 0.22,
        dashed: [1.0, 0.9],
      },
      {
        points: [
          [-11.0, -15.5],
          [11.0, -15.5],
        ],
        stroke: 'rgba(232, 134, 86, 0.28)',
        width: 0.22,
        dashed: [1.0, 0.9],
      },
      {
        points: [
          [-11.0, -27.5],
          [11.0, -27.5],
        ],
        stroke: 'rgba(232, 134, 86, 0.36)',
        width: 0.25,
        dashed: [1.0, 0.9],
      },
    ],
    walls: [
      {
        points: [
          [-1.5, 8.8],
          [-11.8, 8.8],
          [-11.8, -34.8],
          [11.8, -34.8],
          [11.8, 8.8],
          [1.5, 8.8],
        ],
        stroke: '#9eb2d4',
        width: 0.55,
      },
    ],
    landmarks: [
      { id: 'lm_sub_blackbox', name: '黑匣子记录终端', shortLabel: '黑匣子', x: -9.0, z: -18.5, kind: 'blackbox', color: '#6fd8e8' },
      { id: 'lm_sub_core', name: '主谐振稳压芯', shortLabel: '谐振核心', x: 0.0, z: -31.5, kind: 'core', color: '#ffbe62' },
      { id: 'lm_sub_exit', name: '检修出口梯（回潮汐街区）', shortLabel: '出口闸门', x: 0.0, z: 8.0, kind: 'exit', color: '#8ad4a8' },
    ],
    npcMetas: [],
    zoneLabels: [
      { text: '入口检修台', x: 0, z: 5.5, size: 11, color: 'rgba(182, 206, 232, 0.65)' },
      { text: '主核心室', x: 0, z: -29.2, size: 11.5, color: 'rgba(255, 202, 132, 0.78)' },
    ],
    exitPortalForScene: {
      district: { x: 0, z: 8.0, label: '返回潮汐街区' },
      cathedral: { x: 0, z: 8.0, label: '返回潮汐街区' },
      apartment: { x: 0, z: 8.0, label: '返回潮汐街区' },
    },
  },
};

/**
 * Lightweight corridor-aware GPS router for `district` (潮汐街区).
 * Produces street-following waypoints so minimap/world-map route lines travel along
 * Main St, sidewalks, crosswalks, and alley openings instead of cutting straight through buildings.
 */
export function computeDistrictRoute(
  fromX: number,
  fromZ: number,
  toX: number,
  toZ: number,
): RoutePoint[] {
  const dist = Math.hypot(toX - fromX, toZ - fromZ);
  if (dist < 4.5) {
    return [
      { x: fromX, z: fromZ },
      { x: toX, z: toZ },
    ];
  }

  const pts: RoutePoint[] = [{ x: fromX, z: fromZ }];
  const push = (x: number, z: number) => {
    const last = pts[pts.length - 1];
    if (!last || Math.hypot(x - last.x, z - last.z) > 0.8) {
      pts.push({ x, z });
    }
  };

  type ZoneKind =
    | 'lobby'
    | 'cafe'
    | 'workshop'
    | 'tide_alley'
    | 'east_lane'
    | 'pocket_plaza'
    | 'sunken_plaza'
    | 'north_gate'
    | 'main_corridor';

  const classify = (x: number, z: number): ZoneKind => {
    if (z >= 62.5) return 'lobby';
    if (x >= -20.5 && x <= -8.7 && z >= -2.1 && z <= 12.1) return 'cafe';
    if (x >= 8.7 && x <= 23.0 && z >= 17.4 && z <= 31.6) return 'workshop';
    if (x <= -20.2 && z >= -27 && z <= 48) return 'tide_alley';
    if (x >= 8.8 && z >= 35.5 && z <= 48.5) return 'east_lane';
    if (x >= 8.8 && z >= -15.5 && z <= 7.5) return 'pocket_plaza';
    if (z < -53.8) return 'north_gate';
    if (z <= -25.8 && Math.abs(x) <= 17.2) return 'sunken_plaza';
    return 'main_corridor';
  };

  const zStart = classify(fromX, fromZ);
  const zEnd = classify(toX, toZ);

  // Fast direct return when both points share an open interior/plaza with clear sightline
  if (zStart === zEnd && (zStart === 'lobby' || zStart === 'cafe' || zStart === 'workshop' || zStart === 'east_lane' || zStart === 'tide_alley')) {
    push(toX, toZ);
    return pts;
  }

  // Exit strategy from current sub-zone onto Main St spine (x ∈ {-5.8, 0, +5.8})
  const exitToSpine = (x: number, z: number, zone: ZoneKind, goalX: number, goalZ: number): RoutePoint => {
    switch (zone) {
      case 'lobby':
        push(0, 60.5);
        return { x: 0, z: 56.5 };
      case 'cafe':
        push(-7.0, 7.0);
        return { x: -5.6, z: 7.0 };
      case 'workshop':
        push(7.0, 24.5);
        return { x: 5.6, z: 24.5 };
      case 'tide_alley': {
        // Choose north opening (-24.8 -> -23.8) or south opening (+44.0) to avoid Bookshop & Mart
        const useNorth = goalZ < 14 || z < 8;
        if (useNorth) {
          push(-24.8, -24.8);
          push(-6.0, -24.5);
          return { x: 0, z: -23.5 };
        }
        push(-24.8, 44.2);
        push(-6.2, 44.2);
        return { x: 0, z: 48.0 };
      }
      case 'east_lane':
        push(6.0, 42.0);
        return { x: 0, z: 48.0 };
      case 'pocket_plaza': {
        // Steer around Pocket Plaza water trough [17.6, -4.0] size 5.8x5.8
        if (x > 16.5 && z < -1.0 && z > -7.2) {
          push(x, z < -4.0 ? -9.0 : 1.5);
        }
        push(6.2, -2.0);
        return { x: 0, z: -2.0 };
      }
      case 'north_gate':
        push(0, -54.0);
        push(0, -44.2);
        push(goalX < 0 ? -4.2 : 4.2, -40.0);
        push(0, -35.8);
        push(0, -25.0);
        return { x: 0, z: -23.0 };
      case 'sunken_plaza': {
        if (Math.abs(x) < 3.4 && z < -40.0 && goalZ > -40.0) {
          push(x < 0 ? -4.2 : 4.2, -40.0);
        }
        push(0, -25.0);
        return { x: 0, z: -23.0 };
      }
      default: {
        // Stay on the side of the road closer to the goal to avoid pointless backward crosswalk detours
        const clampedZ = Math.max(-23.5, Math.min(57.0, z));
        if (Math.abs(x) < 9.0) {
          const goalSide = goalX > 3.6 ? 5.6 : goalX < -3.6 ? -5.6 : 0;
          const curSide = x > 3.6 ? 5.6 : x < -3.6 ? -5.6 : goalSide !== 0 ? goalSide : 0;
          return { x: curSide, z: clampedZ };
        }
        return { x: 0, z: clampedZ };
      }
    }
  };

  // Entry strategy from Main St spine into destination sub-zone (returned in forward order)
  const buildEntryFromSpine = (zone: ZoneKind, tx: number, tz: number): RoutePoint[] => {
    switch (zone) {
      case 'lobby':
        return [
          { x: 0, z: 56.5 },
          { x: 0, z: 60.5 },
          { x: tx, z: tz },
        ];
      case 'cafe':
        return [
          { x: -5.6, z: 7.0 },
          { x: -7.0, z: 7.0 },
          { x: tx, z: tz },
        ];
      case 'workshop':
        return [
          { x: 5.6, z: 24.5 },
          { x: 7.0, z: 24.5 },
          { x: tx, z: tz },
        ];
      case 'tide_alley': {
        const useNorth = tz < 14 || fromZ < 8;
        if (useNorth) {
          return [
            { x: 0, z: -23.5 },
            { x: -6.0, z: -24.5 },
            { x: -24.8, z: -24.8 },
            { x: tx, z: tz },
          ];
        }
        return [
          { x: 0, z: 48.0 },
          { x: -6.2, z: 44.2 },
          { x: -24.8, z: 44.2 },
          { x: tx, z: tz },
        ];
      }
      case 'east_lane':
        return [
          { x: 0, z: 48.0 },
          { x: 6.0, z: 42.0 },
          { x: tx, z: tz },
        ];
      case 'pocket_plaza': {
        const arr: RoutePoint[] = [
          { x: 0, z: -2.0 },
          { x: 6.2, z: -2.0 },
        ];
        if (tx > 15.0 && tz > -8.0 && tz < 0.0) {
          arr.push({ x: 12.2, z: tz < -4.0 ? -9.0 : 1.5 });
        }
        arr.push({ x: tx, z: tz });
        return arr;
      }
      case 'north_gate':
        return [
          { x: 0, z: -23.0 },
          { x: 0, z: -26.5 },
          { x: 0, z: -35.8 },
          { x: tx < 0 ? -4.2 : 4.2, z: -40.0 },
          { x: 0, z: -44.2 },
          { x: 0, z: -53.8 },
          { x: tx, z: tz },
        ];
      case 'sunken_plaza': {
        const arr: RoutePoint[] = [
          { x: 0, z: -23.0 },
          { x: 0, z: -26.5 },
        ];
        if (tz < -41.5 && Math.abs(tx) < 3.6) {
          arr.push({ x: tx < 0 ? -4.2 : 4.2, z: -40.0 });
        }
        arr.push({ x: tx, z: tz });
        return arr;
      }
      default: {
        const destSideX = tx > 3.6 ? 5.6 : tx < -3.6 ? -5.6 : 0;
        const clampedZ = Math.max(-23.5, Math.min(57.0, tz));
        return [
          { x: destSideX, z: clampedZ },
          { x: tx, z: tz },
        ];
      }
    }
  };

  // Same open Sunken Plaza shortcut avoiding central astrolabe [0, -40]
  if (zStart === 'sunken_plaza' && zEnd === 'sunken_plaza') {
    const crossesCenter =
      (fromZ < -40 && toZ > -40) || (fromZ > -40 && toZ < -40);
    if (crossesCenter && Math.abs(fromX + toX) < 5.0) {
      push(fromX < 0 ? -4.4 : 4.4, -40.0);
    }
    push(toX, toZ);
    return pts;
  }

  // Same Main St corridor — smooth walk along sidewalk/road without unnecessary detours
  if (zStart === 'main_corridor' && zEnd === 'main_corridor') {
    const sameSide =
      (fromX <= -3.6 && toX <= -3.6) || (fromX >= 3.6 && toX >= 3.6);
    if (!sameSide && Math.abs(fromX - toX) > 3.5) {
      const crosswalks = [-23, -2, 22, 48];
      const midZ = (fromZ + toZ) * 0.5;
      let bestCw = crosswalks[0];
      for (const cw of crosswalks) {
        if (Math.abs(cw - midZ) < Math.abs(bestCw - midZ)) bestCw = cw;
      }
      push(fromX > 3.6 ? 5.6 : fromX < -3.6 ? -5.6 : fromX, bestCw);
      push(toX > 3.6 ? 5.6 : toX < -3.6 ? -5.6 : toX, bestCw);
    }
    push(toX, toZ);
    return pts;
  }

  const startSpine = exitToSpine(fromX, fromZ, zStart, toX, toZ);
  const entryPts = buildEntryFromSpine(zEnd, toX, toZ);
  const endSpine = entryPts[0];

  // Connect startSpine -> endSpine cleanly along Main St crosswalks/center
  push(startSpine.x, startSpine.z);
  const crossesRoad = Math.sign(startSpine.x) !== Math.sign(endSpine.x) && Math.abs(startSpine.x - endSpine.x) > 4.0;
  if (crossesRoad) {
    const crosswalks = [-23, -2, 22, 48];
    const targetCross = (startSpine.z + endSpine.z) * 0.5;
    let cwZ = crosswalks[0];
    for (const cw of crosswalks) {
      if (Math.abs(cw - targetCross) < Math.abs(cwZ - targetCross)) cwZ = cw;
    }
    push(startSpine.x, cwZ);
    push(endSpine.x, cwZ);
  }
  for (const p of entryPts) {
    push(p.x, p.z);
  }

  return pts;
}

export interface RenderGeometryOptions {
  /** World-to-screen scale (px per world meter), used to keep hairline strokes crisp at any zoom */
  pxPerMeter: number;
  showLabels?: boolean;
  labelScale?: number;
  showOuterContext?: boolean;
  showShopHighlight?: boolean;
}

/**
 * Shared high-craft top-down Canvas 2D geometry renderer used by both the circular
 * Minimap radar and the full-screen interactive WorldMapModal.
 * Assumes caller has already transformed ctx into world XZ coordinates (+X east, +Z south).
 */
export function renderSceneGeometry(
  ctx: CanvasRenderingContext2D,
  data: SceneMapData,
  opts: RenderGeometryOptions,
): void {
  const { pxPerMeter, showLabels = false, labelScale = 1, showOuterContext = true } = opts;
  const minPx = (px: number) => Math.max(px / Math.max(pxPerMeter, 0.25), 0.04);

  const drawRoundedRect = (r: MapRect, rad?: number) => {
    const x = r.x1;
    const y = r.z1;
    const w = r.x2 - r.x1;
    const h = r.z2 - r.z1;
    const radius = Math.min(rad ?? r.radius ?? 0, Math.abs(w) * 0.5, Math.abs(h) * 0.5);
    ctx.beginPath();
    if (radius > 0.01) {
      ctx.roundRect(x, y, w, h, radius);
    } else {
      ctx.rect(x, y, w, h);
    }
  };

  // 1. Outer context slabs
  if (showOuterContext) {
    for (const r of data.outerGround) {
      ctx.fillStyle = r.fill ?? '#0d1425';
      ctx.fillRect(r.x1, r.z1, r.x2 - r.x1, r.z2 - r.z1);
      if (r.stroke) {
        ctx.strokeStyle = r.stroke;
        ctx.lineWidth = r.strokeWidth ?? minPx(1);
        ctx.strokeRect(r.x1, r.z1, r.x2 - r.x1, r.z2 - r.z1);
      }
    }
  }

  // 2. Plazas & chamber floors
  for (const p of data.plazaZones) {
    drawRoundedRect(p);
    ctx.fillStyle = p.fill ?? '#26304c';
    ctx.fill();
    if (p.stroke) {
      ctx.strokeStyle = p.stroke;
      ctx.lineWidth = Math.max(p.strokeWidth ?? 0, minPx(1));
      ctx.stroke();
    }
  }

  // 3. Semicircles (Cathedral Apse)
  for (const s of data.semicircles) {
    ctx.beginPath();
    ctx.arc(s.x, s.z, s.r, s.startAngle, s.endAngle);
    ctx.closePath();
    ctx.fillStyle = s.fill;
    ctx.fill();
    if (s.stroke) {
      ctx.strokeStyle = s.stroke;
      ctx.lineWidth = Math.max(s.strokeWidth ?? 0, minPx(1.5));
      ctx.stroke();
    }
  }

  // 4. Sidewalks
  for (const sw of data.sidewalks) {
    ctx.fillStyle = sw.fill ?? '#35405c';
    ctx.fillRect(sw.x1, sw.z1, sw.x2 - sw.x1, sw.z2 - sw.z1);
    if (sw.stroke) {
      ctx.strokeStyle = sw.stroke;
      ctx.lineWidth = Math.max(sw.strokeWidth ?? 0, minPx(0.8));
      ctx.strokeRect(sw.x1, sw.z1, sw.x2 - sw.x1, sw.z2 - sw.z1);
    }
  }

  // 5. Roads & Alleys (brighter GTA-inspired contrast over dark blocks)
  for (const rd of data.roads) {
    ctx.fillStyle = rd.fill ?? '#8f929f';
    ctx.fillRect(rd.x1, rd.z1, rd.x2 - rd.x1, rd.z2 - rd.z1);
    if (rd.stroke) {
      ctx.strokeStyle = rd.stroke;
      ctx.lineWidth = Math.max(rd.strokeWidth ?? 0, minPx(0.9));
      ctx.strokeRect(rd.x1, rd.z1, rd.x2 - rd.x1, rd.z2 - rd.z1);
    }
  }

  // 6. Crosswalks
  for (const cw of data.crosswalks) {
    const d = cw.depth ?? 2.2;
    const stripeCount = 6;
    const totalW = cw.x2 - cw.x1;
    const step = totalW / stripeCount;
    ctx.fillStyle = 'rgba(244, 236, 218, 0.72)';
    for (let i = 0; i < stripeCount; i++) {
      const sx = cw.x1 + i * step + step * 0.16;
      ctx.fillRect(sx, cw.z - d * 0.5, step * 0.58, d);
    }
  }

  // 7. Stairs
  for (const st of data.stairs) {
    ctx.fillStyle = '#334162';
    ctx.fillRect(st.x1, st.z1, st.x2 - st.x1, st.z2 - st.z1);
    ctx.strokeStyle = 'rgba(218, 226, 245, 0.42)';
    ctx.lineWidth = minPx(0.9);
    const n = st.steps ?? 5;
    if (st.horizontal !== false) {
      const dz = (st.z2 - st.z1) / n;
      for (let i = 1; i < n; i++) {
        ctx.beginPath();
        ctx.moveTo(st.x1, st.z1 + i * dz);
        ctx.lineTo(st.x2, st.z1 + i * dz);
        ctx.stroke();
      }
    } else {
      const dx = (st.x2 - st.x1) / n;
      for (let i = 1; i < n; i++) {
        ctx.beginPath();
        ctx.moveTo(st.x1 + i * dx, st.z1);
        ctx.lineTo(st.x1 + i * dx, st.z2);
        ctx.stroke();
      }
    }
  }

  // 8. Water areas (Mirror pools & Pocket Plaza trough)
  for (const w of data.waterAreas) {
    drawRoundedRect(w);
    ctx.fillStyle = w.fill ?? '#144464';
    ctx.fill();
    if (w.stroke) {
      ctx.strokeStyle = w.stroke;
      ctx.lineWidth = Math.max(w.strokeWidth ?? 0, minPx(1.1));
      ctx.stroke();
    }
  }

  // 9. Circles (Astrolabe, Altar dais, Reactor core pad)
  for (const c of data.circles) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(c.x, c.z, c.r, 0, Math.PI * 2);
    if (c.fill) {
      ctx.fillStyle = c.fill;
      ctx.fill();
    }
    if (c.stroke) {
      if (c.dashed) ctx.setLineDash([minPx(4), minPx(3)]);
      ctx.strokeStyle = c.stroke;
      ctx.lineWidth = Math.max(c.strokeWidth ?? 0, minPx(1));
      ctx.stroke();
    }
    ctx.restore();
  }

  // 10. Buildings & interior blocks
  for (const b of data.buildings) {
    let fill = '#182138';
    let stroke = '#2b385a';
    let lw = minPx(0.9);
    let rad = 0.2;

    switch (b.kind) {
      case 'facade':
        fill = '#161e33';
        stroke = '#283454';
        rad = 0.35;
        break;
      case 'shop_enterable':
        fill = '#4f3529';
        stroke = '#efb060';
        lw = minPx(1.45);
        rad = 0.3;
        break;
      case 'lobby':
        fill = '#383044';
        stroke = '#e0b878';
        lw = minPx(1.3);
        rad = 0.3;
        break;
      case 'shop_exterior':
        fill = '#2c2b44';
        stroke = '#7679a6';
        lw = minPx(1.15);
        rad = 0.25;
        break;
      case 'stall':
        fill = '#59372a';
        stroke = '#f29f5e';
        lw = minPx(1.15);
        rad = 0.25;
        break;
      case 'platform':
        fill = '#3d333f';
        stroke = '#8c7d78';
        lw = minPx(0.9);
        rad = 0.1;
        break;
      case 'counter':
        fill = '#524448';
        stroke = '#c8aa86';
        lw = minPx(1.0);
        rad = 0.1;
        break;
      case 'furniture':
        fill = '#4b455a';
        stroke = '#8a829e';
        lw = minPx(0.8);
        rad = 0.12;
        break;
      case 'pillar':
        fill = '#4d5d7a';
        stroke = '#9bb0d4';
        lw = minPx(1.0);
        rad = 0.15;
        break;
    }

    drawRoundedRect(b, rad);
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lw;
    ctx.stroke();

    // Subtle diagonal entrance accent bar on enterable shops
    if (b.kind === 'shop_enterable') {
      ctx.save();
      ctx.fillStyle = 'rgba(244, 192, 118, 0.22)';
      const inset = Math.min(0.65, (b.x2 - b.x1) * 0.15);
      ctx.fillRect(b.x1 + inset, b.z1 + inset, b.x2 - b.x1 - inset * 2, b.z2 - b.z1 - inset * 2);
      ctx.restore();
    }
  }

  // 11. Structural walls & balustrades
  for (const w of data.walls) {
    if (w.points.length < 2) continue;
    ctx.beginPath();
    ctx.moveTo(w.points[0][0], w.points[0][1]);
    for (let i = 1; i < w.points.length; i++) {
      ctx.lineTo(w.points[i][0], w.points[i][1]);
    }
    ctx.strokeStyle = w.stroke;
    ctx.lineWidth = Math.max(w.width, minPx(1.2));
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke();
  }

  // 12. Polylines (dashed center lane lines, hazard strips, elevated glass skywalk!)
  for (const pl of data.polylines) {
    if (pl.points.length < 2) continue;
    const trace = () => {
      ctx.beginPath();
      ctx.moveTo(pl.points[0][0], pl.points[0][1]);
      for (let i = 1; i < pl.points.length; i++) {
        ctx.lineTo(pl.points[i][0], pl.points[i][1]);
      }
    };

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    if (pl.outlineStroke) {
      trace();
      ctx.strokeStyle = pl.outlineStroke;
      ctx.lineWidth = pl.width + (pl.outlineWidth ?? 0.35) * 2;
      ctx.stroke();
    }

    trace();
    if (pl.dashed) ctx.setLineDash(pl.dashed);
    ctx.strokeStyle = pl.stroke;
    ctx.lineWidth = Math.max(pl.width, minPx(1.0));
    ctx.stroke();

    if (pl.railStroke && pl.railOffset) {
      ctx.setLineDash([]);
      ctx.strokeStyle = pl.railStroke;
      ctx.lineWidth = minPx(1.0);
      for (const side of [-1, 1]) {
        ctx.beginPath();
        for (let i = 0; i < pl.points.length; i++) {
          const prev = pl.points[Math.max(0, i - 1)];
          const next = pl.points[Math.min(pl.points.length - 1, i + 1)];
          const tx = next[0] - prev[0];
          const tz = next[1] - prev[1];
          const len = Math.hypot(tx, tz) || 1;
          const nx = (-tz / len) * pl.railOffset * side;
          const nz = (tx / len) * pl.railOffset * side;
          const px = pl.points[i][0] + nx;
          const pz = pl.points[i][1] + nz;
          if (i === 0) ctx.moveTo(px, pz);
          else ctx.lineTo(px, pz);
        }
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  // 13. Subtle world-map labels (upright, halo-outlined for instant readability)
  if (showLabels) {
    const drawHaloText = (text: string, x: number, z: number, fontSizePx: number, color: string, bold = false, rotate = 0) => {
      ctx.save();
      ctx.translate(x, z);
      if (rotate) ctx.rotate(rotate);
      ctx.scale(1 / pxPerMeter, 1 / pxPerMeter);
      ctx.font = `${bold ? 600 : 500} ${Math.round(fontSizePx * labelScale)}px "Microsoft YaHei", "Inter", system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 3.2;
      ctx.strokeStyle = 'rgba(6, 10, 20, 0.88)';
      ctx.lineJoin = 'round';
      ctx.strokeText(text, 0, 0);
      ctx.fillStyle = color;
      ctx.fillText(text, 0, 0);
      ctx.restore();
    };

    for (const zl of data.zoneLabels) {
      drawHaloText(zl.text, zl.x, zl.z, zl.size ?? 12, zl.color ?? 'rgba(220,226,240,0.7)', false, zl.rotate ?? 0);
    }

    for (const b of data.buildings) {
      if (!b.shortLabel && !b.name) continue;
      if (b.kind === 'facade' || b.kind === 'pillar') continue;
      const cx = b.labelX ?? (b.x1 + b.x2) * 0.5;
      const cz = b.labelZ ?? (b.z1 + b.z2) * 0.5;
      const color =
        b.kind === 'shop_enterable'
          ? '#ffd89e'
          : b.kind === 'stall'
            ? '#ffbe8a'
            : b.kind === 'lobby'
              ? '#f0d8a8'
              : 'rgba(220, 224, 240, 0.85)';
      drawHaloText(b.shortLabel ?? b.name, cx, cz, 11.2, color, b.kind === 'shop_enterable' || b.kind === 'lobby');
    }

    for (const pl of data.polylines) {
      if (pl.label && pl.labelPos) {
        drawHaloText(pl.label, pl.labelPos[0], pl.labelPos[1], 10.5, '#9ceeff', true);
      }
    }
  }
}
