import * as THREE from 'three/webgpu';
import {
  Fn,
  vec2,
  vec3,
  vec4,
  float,
  uv,
  time,
  positionWorld,
  normalWorld,
  cameraPosition,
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
  uniform,
  length,
  color,
} from 'three/tsl';

/**
 * Custom TSL Sky Dome Material:
 * Deep indigo zenith -> slate blue-violet mid -> luminous misty Journey-style horizon veil
 * with soft stylized drifting rain clouds and subtle glow directly behind the Gothic Cathedral.
 */
export function createSkyDomeMaterial() {
  const uTimeScale = uniform(1.0);
  const mat = new THREE.MeshBasicNodeMaterial({ side: THREE.BackSide, depthWrite: false, fog: false });

  const dir = normalize(positionWorld);
  const elev = clamp(dir.y.mul(0.95).add(0.08), 0.0, 1.0);

  // Direction toward the distant cathedral (+X small, -Z forward)
  const cathDir = normalize(vec3(0.025, 0.08, -1.0));
  const beaconAlign = pow(clamp(dot(dir, cathDir), 0.0, 1.0), float(7.0));
  const broadAlign = pow(clamp(dot(dir, cathDir), 0.0, 1.0), float(2.2));

  // Stylized drifting cloud bands (soft painted strokes, not noisy static)
  const t = time.mul(uTimeScale).mul(0.014);
  const skyUV = vec2(dir.x.mul(2.8).div(max(float(0.18), elev.add(0.12))).add(t), dir.z.mul(2.4).div(max(float(0.22), elev.add(0.15))));
  const c1 = sin(skyUV.x.mul(1.7).add(sin(skyUV.y.mul(1.3).add(t.mul(2.0))))).mul(0.5).add(0.5);
  const c2 = cos(skyUV.x.mul(3.1).sub(skyUV.y.mul(2.2)).sub(t.mul(1.3))).mul(0.5).add(0.5);
  const cloudMask = smoothstep(0.32, 0.85, c1.mul(0.6).add(c2.mul(0.4))).mul(smoothstep(0.02, 0.30, elev)).mul(smoothstep(0.92, 0.38, elev));

  const zenith = vec3(0.008, 0.016, 0.048);
  const midSky = vec3(0.022, 0.042, 0.108);
  const horizon = vec3(0.078, 0.128, 0.245);
  const mistLift = vec3(0.18, 0.27, 0.44);
  const warmVeil = vec3(0.28, 0.22, 0.30);

  let col = mix(horizon, midSky, smoothstep(0.02, 0.38, elev));
  col = mix(col, zenith, smoothstep(0.30, 0.88, elev));
  // Soft backlit rain-cloud rim
  col = mix(col, mistLift.mul(0.55), cloudMask.mul(0.32));
  // Poetic Journey-like cathedral horizon luminance behind the spires
  col = col.add(mistLift.mul(broadAlign).mul(smoothstep(0.45, 0.01, elev)).mul(0.42));
  col = col.add(warmVeil.mul(beaconAlign).mul(smoothstep(0.36, 0.02, elev)).mul(0.35));

  // Faint scattered high-altitude stars above cloud gap
  const starGrid = floor(vec2(dir.x.mul(140.0), dir.y.mul(90.0)));
  const starHash = fract(sin(dot(starGrid, vec2(127.1, 311.7))).mul(43758.5453));
  const starVis = step(0.9965, starHash).mul(smoothstep(0.25, 0.65, elev)).mul(float(1.0).sub(cloudMask.mul(0.8)));
  col = col.add(vec3(0.75, 0.84, 1.0).mul(starVis.mul(0.45)));

  mat.colorNode = col;
  return mat;
}

/**
 * Custom TSL Rainy Panoramic Window Glass Shader:
 * Delicate trickling raindrops & rivulet streaks gliding smoothly downward,
 * soft Fresnel reflection of the cool city & warm interior glow, kept clear enough
 * so the distant skyline & Gothic cathedral stay crisp and breathtaking!
 */
export function createRainyGlassMaterial() {
  const uRainIntensity = uniform(1.0);
  const mat = new THREE.MeshPhysicalNodeMaterial({
    transparent: true,
    depthWrite: false,
    roughness: 0.06,
    metalness: 0.05,
    side: THREE.DoubleSide,
  });

  // World-space UV so drops stay uniform across all angled bays!
  const p = vec2(positionWorld.x.add(positionWorld.z.mul(0.75)), positionWorld.y);
  const t = time;

  // Layer 1: fine crisp vertical rivulet streaks moving downward (no thick blurry ribbons!)
  const colCell = floor(p.x.mul(18.0));
  const colLocal = fract(p.x.mul(18.0)).sub(0.5);
  const rnd = fract(sin(colCell.mul(91.73)).mul(43758.5453));
  const hasStreak = step(0.48, rnd);
  const speed = float(0.14).add(rnd.mul(0.20));
  const wobble = sin(p.y.mul(9.5).add(rnd.mul(18.0))).mul(0.06);
  const headY = fract(p.y.mul(0.28).add(t.mul(speed)).add(rnd));
  const distX = abs(colLocal.sub(wobble));

  const beadDist = length(vec2(distX.mul(1.8), headY.sub(0.5).mul(5.8)));
  const bead = smoothstep(0.18, 0.03, beadDist).mul(hasStreak);
  const trailMask = smoothstep(0.50, 0.52, headY).mul(smoothstep(0.95, 0.52, headY));
  const trail = smoothstep(0.048, 0.008, distX).mul(trailMask).mul(hasStreak).mul(0.28);

  // Layer 2: tiny clinging micro-droplets glistening on glass
  const gUV = p.mul(vec2(34.0, 28.0));
  const gID = floor(gUV);
  const gF = fract(gUV).sub(0.5);
  const gRand = fract(sin(dot(gID, vec2(127.1, 311.7))).mul(43758.5453));
  const jitter = vec2(fract(gRand.mul(17.3)).sub(0.5), fract(gRand.mul(31.7)).sub(0.5)).mul(0.58);
  const dropShow = step(0.66, gRand);
  const microDrop = smoothstep(0.12, 0.025, length(gF.sub(jitter))).mul(dropShow).mul(0.42);

  const rainMask = clamp(bead.add(trail).add(microDrop), 0.0, 1.0).mul(uRainIntensity);

  // Subtle Fresnel edge reflection blending cool sky tint & faint amber interior bounce
  const viewDir = normalize(cameraPosition.sub(positionWorld));
  const fresnel = pow(clamp(float(1.0).sub(abs(dot(normalize(normalWorld), viewDir))), 0.0, 1.0), float(3.4));

  const glassTint = vec3(0.18, 0.28, 0.48);
  const dropHighlight = vec3(0.76, 0.84, 0.96).mul(0.78).add(vec3(0.96, 0.68, 0.36).mul(0.22));

  mat.colorNode = mix(glassTint, dropHighlight, rainMask.mul(0.8));
  mat.emissiveNode = dropHighlight.mul(rainMask.mul(0.22)).add(vec3(0.12, 0.19, 0.34).mul(fresnel.mul(0.10)));
  mat.opacityNode = clamp(float(0.028).add(fresnel.mul(0.14)).add(rainMask.mul(0.20)), 0.0, 0.44);
  mat.roughnessNode = mix(float(0.05), float(0.18), rainMask.mul(0.5));

  return { mat, uRainIntensity };
}

/**
 * Custom TSL Stylized Cyberpunk Building Facade Shader:
 * Procedural crisp architectural window grids in world space (zero blurry stretched textures!)
 * 80% warm muted amber, 15% soft cool cerulean, 5% restrained rose/teal accents,
 * plus smooth built-in aerial perspective blending straight into the misty indigo horizon!
 */
export function createCityFacadeMaterial(baseColorHex: number, litDensity = 0.42) {
  const mat = new THREE.MeshStandardNodeMaterial({
    color: baseColorHex,
    roughness: 0.72,
    metalness: 0.25,
  });

  const wp = positionWorld;
  const nw = normalize(normalWorld);
  // Pick horizontal facade axis based on dominant normal X/Z
  const horiz = mix(wp.x, wp.z, smoothstep(0.4, 0.6, abs(nw.x)));
  const isSide = float(1.0).sub(smoothstep(0.55, 0.85, abs(nw.y)));

  // Sleek wide architectural curtain-wall window bays (kills blocky square confetti outside 58F window!)
  const cellUV = vec2(horiz.mul(0.54), wp.y.mul(0.46));
  const cellID = floor(cellUV);
  const f = fract(cellUV);

  const winX = smoothstep(0.08, 0.14, f.x).mul(smoothstep(0.92, 0.86, f.x));
  const winY = smoothstep(0.28, 0.36, f.y).mul(smoothstep(0.72, 0.64, f.y));
  const windowRect = winX.mul(winY).mul(isSide);

  // Cluster lit rooms into organic office floors & quiet dark residential stretches
  const floorSeed = fract(sin(cellID.y.mul(19.37)).mul(43758.5453));
  const blockSeed = fract(sin(floor(cellID.x.mul(0.35)).mul(47.13).add(cellID.y.mul(13.7))).mul(43758.5453));
  const cellSeed = fract(sin(dot(cellID, vec2(127.1, 311.7))).mul(43758.5453));
  const floorBias = smoothstep(0.24, 0.88, floorSeed).mul(0.26).add(smoothstep(0.35, 0.85, blockSeed).mul(0.18));
  const litMask = step(float(1.0).sub(litDensity * 0.82).sub(floorBias.mul(0.30)), cellSeed);

  // Restrained painterly coastal-night palette (muted amber/peach + twilight slate blue + faint teal/rose)
  const hueSeed = fract(sin(dot(cellID, vec2(269.5, 183.3))).mul(43758.5453));
  const warmAmber = vec3(0.94, 0.64, 0.34);
  const softGold = vec3(0.98, 0.78, 0.50);
  const coolBlue = vec3(0.42, 0.62, 0.88);
  const softTeal = vec3(0.30, 0.70, 0.72);
  const mutedRose = vec3(0.78, 0.42, 0.50);

  let winCol = mix(warmAmber, softGold, fract(hueSeed.mul(5.3)));
  winCol = mix(winCol, coolBlue, step(0.72, hueSeed));
  winCol = mix(winCol, softTeal, step(0.91, hueSeed));
  winCol = mix(winCol, mutedRose, step(0.968, hueSeed));

  const curtain = smoothstep(0.14, 0.86, f.y).mul(0.42).add(0.58);
  const subtlePulse = sin(time.mul(0.28).add(cellSeed.mul(30.0))).mul(0.04).add(0.96);

  // Dreamy indigo atmospheric perspective haze wrapping distant towers smoothly
  const dist = length(wp.sub(cameraPosition));
  const fogFactor = smoothstep(32.0, 240.0, dist);
  const heightFade = smoothstep(-95.0, 32.0, wp.y).mul(0.38).add(0.62);
  const hazeColor = vec3(0.072, 0.112, 0.215);

  const glowIntensity = float(1.18).mul(float(1.0).sub(fogFactor.mul(0.62))).mul(heightFade);
  const unlitReflect = vec3(0.036, 0.056, 0.112).mul(windowRect).mul(float(1.0).sub(fogFactor.mul(0.5)));
  mat.emissiveNode = unlitReflect.add(winCol.mul(windowRect).mul(litMask).mul(curtain).mul(subtlePulse).mul(glowIntensity));
  mat.colorNode = mix(color(baseColorHex), hazeColor, fogFactor.mul(0.82));

  return mat;
}

/**
 * Ethereal Journey/ABZU-inspired Vertical Light Pillar & Misty Halo behind the Gothic Cathedral.
 */
export function createCathedralHaloMaterial(tintHex = 0x8bb4e8, intensity = 0.52) {
  const mat = new THREE.MeshBasicNodeMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    fog: false,
  });

  const v = uv();
  const horiz = float(1.0).sub(abs(v.x.sub(0.5)).mul(2.0));
  const beam = pow(clamp(horiz, 0.0, 1.0), float(2.8));
  const vert = smoothstep(0.0, 0.22, v.y).mul(smoothstep(1.0, 0.14, v.y));

  // Slow poetic mist drift across the vertical light shaft
  const mist = sin(v.y.mul(8.5).sub(time.mul(0.18))).mul(0.14).add(0.86);
  const col = mix(color(tintHex), vec3(0.98, 0.84, 0.62), smoothstep(0.62, 0.05, v.y).mul(0.38));

  mat.colorNode = col.mul(beam).mul(vert).mul(mist).mul(intensity);
  mat.opacityNode = clamp(beam.mul(vert).mul(mist).mul(0.85), 0.0, 1.0);
  return mat;
}

/**
 * Wet rain-rippled exterior stone terrace material right outside the panoramic glass.
 */
export function createWetTerraceMaterial() {
  const mat = new THREE.MeshStandardNodeMaterial({
    color: 0x161d2c,
    roughness: 0.20,
    metalness: 0.15,
  });

  const wp = positionWorld;
  const p1 = wp.xz.mul(2.4);
  const p2 = wp.xz.mul(3.9).add(vec2(1.7, 2.3));
  const r1 = abs(sin(length(fract(p1).sub(0.5)).mul(28.0).sub(time.mul(4.5))));
  const r2 = abs(sin(length(fract(p2).sub(0.5)).mul(24.0).sub(time.mul(3.8).add(1.5))));
  const ripple = clamp(r1.mul(0.55).add(r2.mul(0.45)), 0.0, 1.0);

  // Varying rain puddles across dark stone deck
  const puddleMask = smoothstep(0.30, 0.72, sin(wp.x.mul(0.9)).mul(cos(wp.z.mul(0.85))).mul(0.5).add(0.5));
  mat.roughnessNode = mix(float(0.36), float(0.08).add(ripple.mul(0.06)), puddleMask);
  mat.emissiveNode = vec3(0.18, 0.26, 0.42).mul(puddleMask).mul(ripple.mul(0.10).add(0.04));
  return mat;
}

/**
 * Subtle warm candle flame flicker shader node material.
 */
export function createCandleFlameMaterial() {
  const mat = new THREE.MeshBasicNodeMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const v = uv();
  const flicker = sin(time.mul(13.0)).mul(0.08).add(cos(time.mul(21.0)).mul(0.05)).add(0.95);
  const core = mix(vec3(1.0, 0.92, 0.62), vec3(1.0, 0.50, 0.14), smoothstep(0.15, 0.88, v.y));
  const edge = smoothstep(0.0, 0.2, v.y).mul(smoothstep(1.0, 0.25, v.y));
  mat.colorNode = core.mul(flicker).mul(2.8);
  mat.opacityNode = edge;
  return mat;
}
