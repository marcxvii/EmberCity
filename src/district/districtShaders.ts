import * as THREE from 'three/webgpu';
import {
  vec2,
  vec3,
  float,
  uv,
  time,
  positionWorld,
  normalWorld,
  mix,
  smoothstep,
  clamp,
  sin,
  cos,
  fract,
  floor,
  dot,
  normalize,
  pow,
  abs,
  max,
  step,
  length,
  texture,
} from 'three/tsl';

/**
 * Dreamy Nivalis x Journey Twilight-Night Sky Dome:
 * Deep sapphire zenith -> indigo-violet cloud decks -> soft dusky rose-lavender horizon haze
 * + luminous cool-gold corridor glow behind the Cathedral spires to the North (-Z).
 */
export function createDistrictSkyDomeMaterial() {
  const mat = new THREE.MeshBasicNodeMaterial({ side: THREE.BackSide, depthWrite: false, fog: false });
  const dir = normalize(positionWorld);
  const elev = clamp(dir.y.mul(0.95).add(0.06), 0.0, 1.0);

  const t = time.mul(0.010);
  const cUV = vec2(
    dir.x.mul(2.6).div(max(float(0.20), elev.add(0.14))).add(t),
    dir.z.mul(2.2).div(max(float(0.22), elev.add(0.14))),
  );
  const c1 = sin(cUV.x.mul(1.8).add(sin(cUV.y.mul(1.4).add(t.mul(1.6))))).mul(0.5).add(0.5);
  const c2 = cos(cUV.x.mul(3.1).sub(cUV.y.mul(2.0)).sub(t.mul(1.2))).mul(0.5).add(0.5);
  const cloud = smoothstep(0.28, 0.86, c1.mul(0.58).add(c2.mul(0.42)))
    .mul(smoothstep(0.03, 0.24, elev))
    .mul(smoothstep(0.92, 0.30, elev));

  const zenith = vec3(0.015, 0.028, 0.095);
  const midBlue = vec3(0.058, 0.082, 0.215);
  const horizonViolet = vec3(0.18, 0.16, 0.31);
  const duskRose = vec3(0.32, 0.17, 0.25);

  let col = mix(horizonViolet, midBlue, smoothstep(0.02, 0.36, elev));
  col = mix(col, zenith, smoothstep(0.32, 0.90, elev));
  // Soft backlit twilight lavender/rose cloud underlighting (Nivalis Ref 2 — restrained & poetic!)
  col = mix(col, vec3(0.24, 0.21, 0.38), cloud.mul(0.40));
  col = col.add(duskRose.mul(cloud).mul(smoothstep(0.42, 0.06, elev)).mul(0.26));

  const cathAlign = pow(clamp(dot(dir, normalize(vec3(0.0, 0.11, -1.0))), 0.0, 1.0), float(2.6));
  col = col.add(vec3(0.28, 0.26, 0.42).mul(cathAlign).mul(smoothstep(0.48, 0.02, elev)).mul(0.42));
  col = col.add(vec3(0.24, 0.16, 0.22).mul(smoothstep(0.22, 0.0, elev)).mul(0.20));

  const sg = floor(vec2(dir.x.mul(180.0), dir.y.mul(115.0)));
  const sf = fract(vec2(dir.x.mul(180.0), dir.y.mul(115.0))).sub(0.5);
  const sh = fract(sin(dot(sg, vec2(127.1, 311.7))).mul(43758.5453));
  const dotMask = smoothstep(0.24, 0.04, length(sf));
  const star = step(0.9962, sh).mul(dotMask).mul(smoothstep(0.28, 0.72, elev)).mul(float(1.0).sub(cloud.mul(0.85)));
  col = col.add(vec3(0.86, 0.90, 1.0).mul(star.mul(0.48)));

  mat.colorNode = col;
  return mat;
}

/**
 * Rain-Damp Asphalt Road Shader (RESTRAINED & REAL — NO solid blue glow strip!):
 * Deep charcoal-slate aggregate modulated by multi-scale organic puddles (roughness 0.78 <-> 0.12)
 * so streetlamps, ramen warmth & headlights naturally gleam across dark wet puddles!
 */
export function createWetAsphaltMaterial(map: THREE.Texture, roughMap: THREE.Texture, norMap: THREE.Texture) {
  const mat = new THREE.MeshStandardNodeMaterial({
    map,
    color: 0x1d212b,
    roughnessMap: roughMap,
    normalMap: norMap,
    normalScale: new THREE.Vector2(0.58, 0.58),
    metalness: 0.08,
  });

  const wp = positionWorld.xz;
  const w1 = sin(wp.x.mul(0.48).add(sin(wp.y.mul(0.16)).mul(1.9))).mul(0.5).add(0.5);
  const w2 = cos(wp.y.mul(0.22).sub(wp.x.mul(0.35)).add(cos(wp.x.mul(0.64)))).mul(0.5).add(0.5);
  const w3 = sin(wp.x.mul(1.18).add(wp.y.mul(0.72))).mul(0.5).add(0.5);
  const puddleNoise = w1.mul(0.46).add(w2.mul(0.36)).add(w3.mul(0.18));
  const puddle = smoothstep(0.50, 0.78, puddleNoise);

  const ripple = sin(wp.x.mul(1.25).add(wp.y.mul(0.36)).add(time.mul(0.45)))
    .mul(cos(wp.y.mul(0.52).sub(wp.x.mul(0.68))))
    .mul(0.5)
    .add(0.5);

  mat.roughnessNode = mix(float(0.82), float(0.18).add(ripple.mul(0.05)), puddle);
  mat.emissiveNode = vec3(0.005, 0.007, 0.013).mul(puddle).add(vec3(0.008, 0.007, 0.012).mul(ripple.mul(puddle).mul(0.30)));
  return mat;
}

/**
 * Dreamy Atmospheric Background Skyline Shader (kills pitch-black yellow-square confetti in d08/d09/d10!):
 * Deep slate indigo-violet body fading into twilight mist with sleek horizontal office glass strips.
 */
export function createDistrictSkylineMaterial(baseHex = 0x1b2644, litDensity = 0.22) {
  const mat = new THREE.MeshStandardNodeMaterial({
    color: baseHex,
    roughness: 0.62,
    metalness: 0.30,
  });

  const wp = positionWorld;
  const nw = normalize(normalWorld);
  const horiz = mix(wp.x, wp.z, smoothstep(0.4, 0.6, abs(nw.x)));
  const isSide = float(1.0).sub(smoothstep(0.55, 0.85, abs(nw.y)));

  // Sleek wide architectural curtain-wall bands instead of harsh square confetti!
  const cellUV = vec2(horiz.mul(0.28), wp.y.mul(0.32));
  const cellID = floor(cellUV);
  const f = fract(cellUV);

  const winBand = smoothstep(0.26, 0.34, f.y).mul(smoothstep(0.74, 0.66, f.y));
  const paneGap = smoothstep(0.06, 0.12, f.x).mul(smoothstep(0.94, 0.88, f.x));
  const rnd = fract(sin(dot(cellID, vec2(127.1, 311.7))).mul(43758.5453));
  const floorMood = fract(sin(cellID.y.mul(23.17)).mul(43758.5453));
  const lit = step(float(1.0).sub(litDensity).sub(floorMood.mul(0.14)), rnd);

  const hue = fract(sin(dot(cellID, vec2(269.5, 183.3))).mul(43758.5453));
  let winCol = mix(vec3(0.96, 0.70, 0.42), vec3(0.52, 0.74, 0.94), step(0.58, hue));
  winCol = mix(winCol, vec3(0.36, 0.76, 0.78), step(0.84, hue));

  const softGrad = smoothstep(0.22, 0.80, f.y).mul(0.40).add(0.60);
  const unlit = vec3(0.040, 0.062, 0.125).mul(winBand).mul(paneGap).mul(isSide);
  const hLift = smoothstep(-2.0, 75.0, wp.y).mul(0.38).add(0.62);
  mat.emissiveNode = unlit.add(winCol.mul(winBand).mul(paneGap).mul(isSide).mul(lit).mul(softGrad).mul(0.56)).mul(hLift);
  return mat;
}

/**
 * Rain-Damp Sidewalk, Herringbone Alley & Plaza Paver Material.
 */
export function createWetStoneMaterial(
  map: THREE.Texture,
  roughMap: THREE.Texture,
  norMap: THREE.Texture,
  tintHex: number,
  maxWetRough = 0.34,
) {
  const mat = new THREE.MeshStandardNodeMaterial({
    map,
    color: tintHex,
    roughnessMap: roughMap,
    normalMap: norMap,
    normalScale: new THREE.Vector2(0.62, 0.62),
    metalness: 0.06,
  });
  const wp = positionWorld.xz;
  const n = sin(wp.x.mul(0.36).add(cos(wp.y.mul(0.24)))).mul(cos(wp.y.mul(0.28))).mul(0.5).add(0.5);
  const puddle = smoothstep(0.52, 0.80, n);
  mat.roughnessNode = mix(float(0.84), float(maxWetRough), puddle);
  return mat;
}

/**
 * Painterly Alpha-Cutout Botanical Foliage Shader (for Zelkova, Ornamental, Blossom & Fan Palms!):
 * Gentle night breeze sway + soft cool-emerald sky bounce so canopies NEVER collapse into black blobs.
 */
export function createBotanicalFoliageMaterial(map: THREE.Texture, tintHex = 0xffffff, emissiveHex = 0x162824, emissiveAmt = 0.22) {
  const mat = new THREE.MeshStandardNodeMaterial({
    map,
    color: tintHex,
    alphaTest: 0.40,
    roughness: 0.84,
    metalness: 0.02,
    side: THREE.DoubleSide,
  });
  mat.emissiveNode = vec3(
    ((emissiveHex >> 16) & 255) / 255,
    ((emissiveHex >> 8) & 255) / 255,
    (emissiveHex & 255) / 255,
  ).mul(emissiveAmt);
  return mat;
}

/**
 * Soft Volumetric Light Shaft Material (Cathedral searchlights, alley lantern haze — Ref 6!).
 */
export function createLightShaftMaterial(colorHex: number, opacity = 0.14) {
  const mat = new THREE.MeshBasicNodeMaterial({
    transparent: true,
    opacity,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    fog: false,
  });
  const v = uv();
  const horiz = smoothstep(0.0, 0.46, v.x).mul(smoothstep(1.0, 0.54, v.x));
  const vert = smoothstep(0.0, 0.20, v.y).mul(smoothstep(1.0, 0.08, v.y));
  const c = new THREE.Color(colorHex);
  mat.colorNode = vec3(c.r, c.g, c.b).mul(horiz.mul(vert).mul(1.35));
  mat.opacityNode = horiz.mul(vert).mul(opacity);
  return mat;
}

/**
 * Stylized Residential Upper-Story Window Shader (cozy varied amber/peach/teal/rose interiors!).
 */
export function createResidentialWindowMaterial() {
  const mat = new THREE.MeshStandardNodeMaterial({
    color: 0x1a263e,
    roughness: 0.16,
    metalness: 0.58,
  });

  const wp = positionWorld;
  const nw = normalize(normalWorld);
  const horiz = mix(wp.x, wp.z, smoothstep(0.4, 0.6, abs(nw.x)));

  const cellUV = vec2(horiz.mul(0.36), wp.y.mul(0.30));
  const cellID = floor(cellUV);
  const f = fract(cellUV);

  const rnd = fract(sin(dot(cellID, vec2(127.1, 311.7))).mul(43758.5453));
  const hue = fract(sin(dot(cellID, vec2(269.5, 183.3))).mul(43758.5453));
  const curSeed = fract(sin(dot(cellID, vec2(419.2, 71.9))).mul(43758.5453));

  const isLit = step(0.72, rnd);
  const ceiling = smoothstep(0.05, 0.92, f.y).mul(0.55).add(0.45);
  const curtains = mix(float(0.42), float(1.0), clamp(smoothstep(0.10, 0.28, abs(f.x.sub(0.5))).add(step(0.55, curSeed)), 0.0, 1.0));
  const blinds = smoothstep(0.52, 0.90, f.y).mul(step(0.62, curSeed)).mul(0.55);
  const mullion = smoothstep(0.02, 0.05, abs(f.x.sub(0.5)));

  let litCol = mix(vec3(0.96, 0.58, 0.26), vec3(1.0, 0.78, 0.48), fract(hue.mul(3.1)));
  litCol = mix(litCol, vec3(0.34, 0.72, 0.74), step(0.78, hue));
  litCol = mix(litCol, vec3(0.86, 0.46, 0.56), step(0.92, hue));

  const skyGrad = smoothstep(0.15, 0.85, f.y).mul(0.55).add(0.45);
  const darkReflect = vec3(0.056, 0.088, 0.175).mul(skyGrad);

  const glow = litCol.mul(ceiling).mul(curtains).mul(float(1.0).sub(blinds)).mul(mullion.mul(0.35).add(0.65));
  mat.emissiveNode = mix(darkReflect, glow.mul(0.68), isLit);
  mat.colorNode = mix(vec3(0.08, 0.12, 0.21), litCol.mul(0.24), isLit);
  return mat;
}

/**
 * Stylized Shopfront & Ground-Level Interior Depth Shader (warm pendant cones + shelves + wainscot).
 */
export function createShopfrontMaterial(seedOffset = 0.0, litChance = 0.68) {
  const mat = new THREE.MeshStandardNodeMaterial({
    color: 0x141b28,
    roughness: 0.18,
    metalness: 0.42,
  });

  const wp = positionWorld;
  const nw = normalize(normalWorld);
  const horiz = mix(wp.x, wp.z, smoothstep(0.4, 0.6, abs(nw.x)));

  const cellUV = vec2(horiz.mul(0.34).add(seedOffset), wp.y.mul(0.31));
  const cellID = floor(cellUV);
  const f = fract(cellUV);

  const rnd = fract(sin(dot(cellID, vec2(127.1, 311.7))).mul(43758.5453));
  const hue = fract(sin(dot(cellID, vec2(269.5, 183.3))).mul(43758.5453));
  const isLit = step(float(1.0).sub(litChance), rnd);

  const pendantA = smoothstep(0.68, 0.08, length(vec2(f.x.sub(0.32).mul(1.45), f.y.sub(0.72).mul(1.35))));
  const pendantB = smoothstep(0.68, 0.08, length(vec2(f.x.sub(0.72).mul(1.5), f.y.sub(0.70).mul(1.35))));
  const pool = max(pendantA, pendantB);
  const shelf1 = smoothstep(0.03, 0.07, abs(f.y.sub(0.34)));
  const shelf2 = smoothstep(0.02, 0.06, abs(f.y.sub(0.54)));
  const verticalPosts = smoothstep(0.04, 0.12, abs(fract(f.x.mul(3.0)).sub(0.5)));
  const wainscot = smoothstep(0.16, 0.24, f.y);
  const blinds = smoothstep(0.76, 0.94, f.y).mul(0.52);
  const edgeVig = smoothstep(0.0, 0.22, f.x).mul(smoothstep(1.0, 0.78, f.x)).mul(0.62).add(0.38);

  let roomCol = mix(vec3(0.96, 0.56, 0.22), vec3(1.0, 0.74, 0.38), fract(hue.mul(3.7)));
  roomCol = mix(roomCol, vec3(0.30, 0.70, 0.70), step(0.72, hue));
  roomCol = mix(roomCol, vec3(0.84, 0.40, 0.50), step(0.88, hue));

  const interior = roomCol
    .mul(pool.mul(0.88).add(0.22))
    .mul(shelf1.mul(0.55).add(0.45))
    .mul(shelf2.mul(0.55).add(0.45))
    .mul(verticalPosts.mul(0.32).add(0.68))
    .mul(wainscot.mul(0.78).add(0.22))
    .mul(edgeVig)
    .mul(float(1.0).sub(blinds));

  const darkShop = vec3(0.032, 0.052, 0.095).mul(smoothstep(0.0, 0.9, f.y).mul(0.6).add(0.4));
  mat.emissiveNode = mix(darkShop, interior.mul(0.96), isLit);
  mat.colorNode = mix(vec3(0.06, 0.09, 0.16), roomCol.mul(0.22), isLit);
  return mat;
}

export function createAnimatedBillboardMaterial(tex: THREE.Texture) {
  const mat = new THREE.MeshBasicNodeMaterial({ toneMapped: false });
  const v = uv();
  const s = texture(tex, v);
  const scan = sin(v.y.mul(220.0).sub(time.mul(1.8))).mul(0.04).add(0.96);
  const breath = sin(time.mul(0.7)).mul(0.05).add(0.96);
  mat.colorNode = s.rgb.mul(scan).mul(breath).mul(1.04);
  return mat;
}

export function createSignMaterial(tex: THREE.Texture, strength = 1.24) {
  const mat = new THREE.MeshBasicNodeMaterial({ toneMapped: true });
  const s = texture(tex, uv());
  mat.colorNode = s.rgb.mul(strength);
  return mat;
}
