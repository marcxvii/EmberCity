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
 * Rainy Urban Twilight Sky Dome for Tide District:
 * Deep indigo zenith -> slate violet-blue cloud decks -> soft warm-mauve urban light dome glow
 * and luminous misty corridor behind the Cathedral spires to the North (-Z).
 */
export function createDistrictSkyDomeMaterial() {
  const mat = new THREE.MeshBasicNodeMaterial({ side: THREE.BackSide, depthWrite: false, fog: false });
  const dir = normalize(positionWorld);
  const elev = clamp(dir.y.mul(0.95).add(0.06), 0.0, 1.0);

  const t = time.mul(0.012);
  const cUV = vec2(
    dir.x.mul(2.8).div(max(float(0.20), elev.add(0.14))).add(t),
    dir.z.mul(2.4).div(max(float(0.22), elev.add(0.14))),
  );
  const c1 = sin(cUV.x.mul(1.9).add(sin(cUV.y.mul(1.4).add(t.mul(1.8))))).mul(0.5).add(0.5);
  const c2 = cos(cUV.x.mul(3.2).sub(cUV.y.mul(2.1)).sub(t.mul(1.3))).mul(0.5).add(0.5);
  const cloud = smoothstep(0.30, 0.85, c1.mul(0.58).add(c2.mul(0.42)))
    .mul(smoothstep(0.03, 0.24, elev))
    .mul(smoothstep(0.92, 0.34, elev));

  const zenith = vec3(0.014, 0.028, 0.088);
  const midBlue = vec3(0.048, 0.078, 0.195);
  const horizonSlate = vec3(0.16, 0.18, 0.32);
  const cityAmberGlow = vec3(0.28, 0.18, 0.24);

  let col = mix(horizonSlate, midBlue, smoothstep(0.02, 0.36, elev));
  col = mix(col, zenith, smoothstep(0.32, 0.90, elev));
  col = mix(col, vec3(0.20, 0.26, 0.44), cloud.mul(0.38));

  const cathAlign = pow(clamp(dot(dir, normalize(vec3(0.0, 0.10, -1.0))), 0.0, 1.0), float(2.8));
  col = col.add(vec3(0.24, 0.22, 0.34).mul(cathAlign).mul(smoothstep(0.46, 0.02, elev)).mul(0.40));
  col = col.add(cityAmberGlow.mul(smoothstep(0.26, 0.0, elev)).mul(0.24));

  const sg = floor(vec2(dir.x.mul(170.0), dir.y.mul(110.0)));
  const sf = fract(vec2(dir.x.mul(170.0), dir.y.mul(110.0))).sub(0.5);
  const sh = fract(sin(dot(sg, vec2(127.1, 311.7))).mul(43758.5453));
  const dotMask = smoothstep(0.24, 0.04, length(sf));
  const star = step(0.9965, sh).mul(dotMask).mul(smoothstep(0.30, 0.72, elev)).mul(float(1.0).sub(cloud.mul(0.85)));
  col = col.add(vec3(0.82, 0.88, 1.0).mul(star.mul(0.42)));

  mat.colorNode = col;
  return mat;
}

/**
 * Rain-Damp Asphalt Road Shader (RESTRAINED, ORGANIC — NO polka-dot circles, NO pure mirror!).
 * Smooth multi-octave puddle patches modulate roughness from damp aggregate (0.76)
 * to sleek shallow rainwater pools (0.12–0.20) reflecting warm amber lamps & neon accents naturally.
 */
export function createWetAsphaltMaterial(map: THREE.Texture, roughMap: THREE.Texture, norMap: THREE.Texture) {
  const mat = new THREE.MeshStandardNodeMaterial({
    map,
    color: 0x3b4252,
    roughnessMap: roughMap,
    normalMap: norMap,
    normalScale: new THREE.Vector2(0.55, 0.55),
    metalness: 0.12,
  });

  const wp = positionWorld.xz;
  // Multi-scale organic puddle blobs (stretched slightly along road flow Z!)
  const w1 = sin(wp.x.mul(0.46).add(sin(wp.y.mul(0.15)).mul(1.8))).mul(0.5).add(0.5);
  const w2 = cos(wp.y.mul(0.21).sub(wp.x.mul(0.32)).add(cos(wp.x.mul(0.62)))).mul(0.5).add(0.5);
  const w3 = sin(wp.x.mul(1.12).add(wp.y.mul(0.75))).mul(0.5).add(0.5);
  const puddleNoise = w1.mul(0.48).add(w2.mul(0.34)).add(w3.mul(0.18));
  const puddle = smoothstep(0.46, 0.74, puddleNoise);

  // Delicate non-periodic elongated wet sheen (ZERO diamond checkerboard moire at shallow angles!)
  const streak = sin(wp.x.mul(1.15).add(wp.y.mul(0.32)).add(time.mul(0.45)))
    .mul(cos(wp.y.mul(0.48).sub(wp.x.mul(0.65))))
    .mul(0.5)
    .add(0.5);

  mat.roughnessNode = mix(float(0.76), float(0.11).add(streak.mul(0.05)), puddle);
  // Subtle damp asphalt ambient sheen (soft indigo sky + gentle amber street warmth)
  mat.emissiveNode = vec3(0.018, 0.028, 0.054).mul(puddle).add(vec3(0.022, 0.020, 0.036).mul(streak.mul(puddle).mul(0.34)));
  return mat;
}

/**
 * Rain-Damp Sidewalk & Cobblestone Material (tactile, matte wet stone with natural sheen variation).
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
    normalScale: new THREE.Vector2(0.58, 0.58),
    metalness: 0.05,
  });
  const wp = positionWorld.xz;
  const n = sin(wp.x.mul(0.36).add(cos(wp.y.mul(0.24)))).mul(cos(wp.y.mul(0.28))).mul(0.5).add(0.5);
  const puddle = smoothstep(0.52, 0.80, n);
  mat.roughnessNode = mix(float(0.84), float(maxWetRough), puddle);
  return mat;
}

/**
 * Custom TSL Stylized Residential Upper-Story Window Shader!
 * Replaces dead pitch-black `#000000` window voids across the entire district with living
 * apartments: ~44% warmly lit (curtains, Venetian blinds, ceiling light falloff, amber/peach/
 * ivory/muted sage-teal/dusky rose variety) + ~56% twilight-indigo reflective glass!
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

  // Aligned closely with district_lib window spacing (~2.8m wide, ~3.4m floor height)
  const cellUV = vec2(horiz.mul(0.37), wp.y.mul(0.30));
  const cellID = floor(cellUV);
  const f = fract(cellUV);

  const rnd = fract(sin(dot(cellID, vec2(127.1, 311.7))).mul(43758.5453));
  const hue = fract(sin(dot(cellID, vec2(269.5, 183.3))).mul(43758.5453));
  const curSeed = fract(sin(dot(cellID, vec2(419.2, 71.9))).mul(43758.5453));

  const isLit = step(0.74, rnd); // ~26% quiet softly lit rooms (+ ~25% TD_Win_Warm/Soft/Cool = ~48% total!)
  // Gentle ceiling-light gradient + soft side curtain folds + optional half-lowered blinds
  const ceiling = smoothstep(0.05, 0.92, f.y).mul(0.55).add(0.45);
  const curtains = mix(float(0.42), float(1.0), clamp(smoothstep(0.10, 0.28, abs(f.x.sub(0.5))).add(step(0.55, curSeed)), 0.0, 1.0));
  const blinds = smoothstep(0.52, 0.90, f.y).mul(step(0.62, curSeed)).mul(0.55);
  const mullion = smoothstep(0.02, 0.05, abs(f.x.sub(0.5)));

  // Warm cozy Stray/Cyberpunk apartment palette
  let litCol = mix(vec3(0.95, 0.56, 0.24), vec3(1.0, 0.76, 0.46), fract(hue.mul(3.1)));
  litCol = mix(litCol, vec3(0.32, 0.68, 0.72), step(0.78, hue));
  litCol = mix(litCol, vec3(0.84, 0.44, 0.54), step(0.92, hue));

  // Unlit windows softly reflect indigo night sky instead of pure dead black!
  const skyGrad = smoothstep(0.15, 0.85, f.y).mul(0.55).add(0.45);
  const darkReflect = vec3(0.052, 0.085, 0.165).mul(skyGrad);

  const glow = litCol.mul(ceiling).mul(curtains).mul(float(1.0).sub(blinds)).mul(mullion.mul(0.35).add(0.65));
  mat.emissiveNode = mix(darkReflect, glow.mul(0.66), isLit);
  mat.colorNode = mix(vec3(0.08, 0.12, 0.21), litCol.mul(0.24), isLit);
  return mat;
}

/**
 * Custom TSL Stylized Shopfront & Residential Interior Depth Shader!
 * Eliminates flat pale-cream lightbox blocks: rich shadowed interior falloff, dark shelf/booth
 * silhouettes, warm pendant pools, frosted lower glass & tasteful varied shop neon accents!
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

  // Per-bay 3.0m architectural room cell in world space
  const cellUV = vec2(horiz.mul(0.34).add(seedOffset), wp.y.mul(0.31));
  const cellID = floor(cellUV);
  const f = fract(cellUV);

  const rnd = fract(sin(dot(cellID, vec2(127.1, 311.7))).mul(43758.5453));
  const hue = fract(sin(dot(cellID, vec2(269.5, 183.3))).mul(43758.5453));
  const isLit = step(float(1.0).sub(litChance), rnd);

  // Distinct warm ceiling pendant cones + deep dark room edges + shelf/bottle silhouettes!
  const pendantA = smoothstep(0.68, 0.08, length(vec2(f.x.sub(0.32).mul(1.45), f.y.sub(0.72).mul(1.35))));
  const pendantB = smoothstep(0.68, 0.08, length(vec2(f.x.sub(0.72).mul(1.5), f.y.sub(0.70).mul(1.35))));
  const pool = max(pendantA, pendantB);
  const shelf1 = smoothstep(0.03, 0.07, abs(f.y.sub(0.34)));
  const shelf2 = smoothstep(0.02, 0.06, abs(f.y.sub(0.54)));
  const verticalPosts = smoothstep(0.04, 0.12, abs(fract(f.x.mul(3.0)).sub(0.5)));
  const wainscot = smoothstep(0.16, 0.24, f.y); // dark timber lower shop edge
  const blinds = smoothstep(0.76, 0.94, f.y).mul(0.52);
  const edgeVig = smoothstep(0.0, 0.22, f.x).mul(smoothstep(1.0, 0.78, f.x)).mul(0.62).add(0.38);

  // Rich saturated shop palette (izakaya amber, wine terracotta, tea jade, dusk indigo!)
  let roomCol = mix(vec3(0.96, 0.56, 0.22), vec3(1.0, 0.72, 0.36), fract(hue.mul(3.7)));
  roomCol = mix(roomCol, vec3(0.28, 0.68, 0.68), step(0.72, hue));
  roomCol = mix(roomCol, vec3(0.82, 0.38, 0.48), step(0.88, hue));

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

/**
 * Subtle animated digital billboard shader (tasteful scanline shimmer + slight breathing pulse).
 */
export function createAnimatedBillboardMaterial(tex: THREE.Texture) {
  const mat = new THREE.MeshBasicNodeMaterial({ toneMapped: false });
  const v = uv();
  const s = texture(tex, v);
  const scan = sin(v.y.mul(220.0).sub(time.mul(1.8))).mul(0.04).add(0.96);
  const breath = sin(time.mul(0.7)).mul(0.05).add(0.96);
  mat.colorNode = s.rgb.mul(scan).mul(breath).mul(1.06);
  return mat;
}

/**
 * Soft glowing architectural sign NodeMaterial (readable crisp letters without harsh bloom bleed).
 */
export function createSignMaterial(tex: THREE.Texture, strength = 1.24) {
  const mat = new THREE.MeshBasicNodeMaterial({ toneMapped: true });
  const s = texture(tex, uv());
  mat.colorNode = s.rgb.mul(strength);
  return mat;
}
