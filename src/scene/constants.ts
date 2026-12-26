export const PALETTE = {
  // Interior sanctuary — warm, restrained, tactile
  plaster: 0xd9cbb8,
  plasterWarm: 0xd1bfa8,
  ceiling: 0xcabca9,
  oakFloor: 0xa4724a,
  walnut: 0x523523,
  walnutLight: 0x6f4b32,
  linen: 0xe3d9cb,
  linenShade: 0xcabfa8,
  terracotta: 0xbc5d3b,
  amberFabric: 0xcf8e3d,
  sageTeal: 0x4c7873,
  sageTealLight: 0x5d8d87,
  terrazzo: 0xdad0c2,
  brass: 0xc99c5b,
  steelDark: 0x1c2330,
  charcoal: 0x262d3a,
  oliveLeaf: 0x466c4b,
  oliveLeafLight: 0x5e885d,
  ceramicCream: 0xe6ddd0,
  ceramicClay: 0xb66c50,
  ceramicSage: 0x6e887e,

  // Lights
  warmPendant: 0xffc682,
  warmLamp: 0xffb361,
  warmCove: 0xffbf75,
  warmCandle: 0xffa64d,
  coolCityFill: 0x6c92c9,
  coolMoonRim: 0x86ade0,

  // Exterior rainy metropolis — deep indigo + misty slate
  skyZenith: 0x091022,
  skyMid: 0x182647,
  skyHorizon: 0x3b537b,
  fogColor: 0x1d2d4e,
  cityNear: 0x161f33,
  cityMid: 0x1f2e4a,
  cityFar: 0x293b5c,
  cityWindowWarm: 0xf4bd74,
  cityWindowCool: 0x9ac1e6,
  cityAccentRose: 0xc9697b,
  cityAccentTeal: 0x52b5b1,
  cathedralDark: 0x19253d,
  cathedralGlow: 0xf8c982,
  cathedralHalo: 0x7ea6d9,
} as const;

export const ROOM = {
  width: 11.6,
  depth: 7.6,
  height: 3.45,
  soffitHeight: 3.05,
  halfW: 5.8,
  halfD: 3.8,
  prowInnerX: 3.25,
  prowFrontZ: -3.85,
  prowSideZ: -2.55,
  bedroomPlatformH: 0.2,
  eyeHeight: 1.62,
  sofaEyePos: [ -0.15, 1.24, 0.24 ] as [number, number, number],
  sofaLookTarget: [ 0.4, 0.92, -40.0 ] as [number, number, number],
  spawnPos: [ 0.45, 1.62, 3.02 ] as [number, number, number],
  spawnLookTarget: [ -0.15, 1.38, -4.5 ] as [number, number, number],
};

export interface CameraPreset {
  id: string;
  label: string;
  pos: [number, number, number];
  target: [number, number, number];
  fov?: number;
  lightsOn?: boolean;
  seated?: boolean;
}

export const CAMERA_PRESETS: CameraPreset[] = [
  {
    id: '01_entrance',
    label: '入口全景',
    pos: [0.45, 1.62, 3.05],
    target: [-0.25, 1.35, -5.5],
    fov: 54,
    lightsOn: true,
  },
  {
    id: '02_living_window',
    label: '客厅窗景',
    pos: [-0.95, 1.50, -0.55],
    target: [0.4, 1.30, -35.0],
    fov: 56,
    lightsOn: true,
  },
  {
    id: '03_sofa_seated',
    label: '沙发静坐',
    pos: ROOM.sofaEyePos,
    target: ROOM.sofaLookTarget,
    fov: 58,
    lightsOn: true,
    seated: true,
  },
  {
    id: '04_desk_closeup',
    label: '工作台近景',
    pos: [-2.65, 1.34, -0.35],
    target: [-4.55, 0.96, -1.65],
    fov: 48,
    lightsOn: true,
  },
  {
    id: '05_turntable_nook',
    label: '唱片角落',
    pos: [2.75, 1.32, -0.15],
    target: [4.95, 1.05, -1.25],
    fov: 48,
    lightsOn: true,
  },
  {
    id: '06_window_cathedral',
    label: '窗边望教堂',
    pos: [0.05, 1.88, -3.38],
    target: [3.2, -2.5, -165.0],
    fov: 46,
    lightsOn: true,
  },
  {
    id: '07_bedroom',
    label: '卧室休憩区',
    pos: [-2.05, 1.56, 1.35],
    target: [-4.65, 0.92, 2.65],
    fov: 54,
    lightsOn: true,
  },
  {
    id: '08_kitchen',
    label: '开放式厨房',
    pos: [1.85, 1.54, 0.42],
    target: [4.55, 1.05, 2.25],
    fov: 54,
    lightsOn: true,
  },
  {
    id: '09_lights_off',
    label: '夜灯氛围',
    pos: [0.45, 1.62, 3.05],
    target: [-0.25, 1.35, -5.5],
    fov: 54,
    lightsOn: false,
  },
  {
    id: '10_coffee_props',
    label: '茶几细节',
    pos: [1.18, 1.08, -0.05],
    target: [0.08, 0.48, -1.05],
    fov: 44,
    lightsOn: true,
  },
];
