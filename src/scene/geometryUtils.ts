import * as THREE from 'three/webgpu';

/** Create a beveled rounded box via ExtrudeGeometry with clean normals and centered origin. */
export function createRoundedBox(
  width: number,
  height: number,
  depth: number,
  radius = 0.03,
  bevelSize = 0.015,
  bevelSegments = 3,
): THREE.BufferGeometry {
  const r = Math.min(radius, width * 0.45, height * 0.45);
  const b = Math.min(bevelSize, depth * 0.45, r * 0.9);
  const hw = width * 0.5 - b;
  const hh = height * 0.5 - b;
  const cr = Math.max(0.002, r - b);

  const shape = new THREE.Shape();
  shape.moveTo(-hw + cr, -hh);
  shape.lineTo(hw - cr, -hh);
  shape.quadraticCurveTo(hw, -hh, hw, -hh + cr);
  shape.lineTo(hw, hh - cr);
  shape.quadraticCurveTo(hw, hh, hw - cr, hh);
  shape.lineTo(-hw + cr, hh);
  shape.quadraticCurveTo(-hw, hh, -hw, hh - cr);
  shape.lineTo(-hw, -hh + cr);
  shape.quadraticCurveTo(-hw, -hh, -hw + cr, -hh);

  const innerDepth = Math.max(0.002, depth - b * 2);
  const geom = new THREE.ExtrudeGeometry(shape, {
    depth: innerDepth,
    bevelEnabled: true,
    bevelThickness: b,
    bevelSize: b,
    bevelSegments,
    curveSegments: 8,
  });
  geom.translate(0, 0, -innerDepth * 0.5);
  geom.computeVertexNormals();
  return geom;
}

/** Create a softly rounded cushion / sofa pad oriented horizontally (width X, thickness Y, depth Z). */
export function createCushionGeometry(
  width: number,
  thickness: number,
  depth: number,
  puff = 0.035,
): THREE.BufferGeometry {
  const base = createRoundedBox(width, depth, thickness, Math.min(width, depth) * 0.14, thickness * 0.24, 4);
  base.rotateX(-Math.PI / 2);

  // Subtle plump dome curvature on top/sides so cushions never look like flat slabs
  const pos = base.attributes.position as THREE.BufferAttribute;
  const hw = Math.max(0.01, width * 0.5);
  const hd = Math.max(0.01, depth * 0.5);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const nx = Math.min(1, Math.abs(x) / hw);
    const nz = Math.min(1, Math.abs(z) / hd);
    const center = (1 - nx * nx) * (1 - nz * nz);
    const signY = y >= 0 ? 1 : 0.45;
    pos.setY(i, y + signY * puff * center);
  }
  pos.needsUpdate = true;
  base.computeVertexNormals();
  return base;
}

/** Create a softly sculpted throw pillow standing upright/reclined. */
export function createPillowGeometry(width = 0.46, height = 0.44, thickness = 0.15): THREE.BufferGeometry {
  const geom = new THREE.SphereGeometry(0.5, 18, 14);
  const pos = geom.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i) * 2;
    let y = pos.getY(i) * 2;
    let z = pos.getZ(i) * 2;
    // Square-off edges slightly for pinched seams
    const edgeFactor = 1.0 - 0.18 * (x * x * y * y);
    x = Math.sign(x) * Math.pow(Math.abs(x), 0.72) * edgeFactor;
    y = Math.sign(y) * Math.pow(Math.abs(y), 0.72) * edgeFactor;
    const pinch = Math.max(0.18, 1.0 - 0.48 * Math.pow(Math.max(Math.abs(x), Math.abs(y)), 2.2));
    z = z * pinch;
    pos.setXYZ(i, x * width * 0.5, y * height * 0.5, z * thickness * 0.5);
  }
  pos.needsUpdate = true;
  geom.computeVertexNormals();
  return geom;
}

/** Create a draped folded fabric throw blanket mesh following a custom curve profile. */
export function createDrapedThrowGeometry(
  width: number,
  points: THREE.Vector3[],
  thickness = 0.022,
): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(points);
  const segU = 28;
  const segV = 10;
  const verts: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= segU; i++) {
    const u = i / segU;
    const p = curve.getPoint(u);
    const wave = Math.sin(u * Math.PI * 3.0) * 0.012;
    for (let j = 0; j <= segV; j++) {
      const v = j / segV;
      const offsetX = (v - 0.5) * width;
      const ripple = Math.sin(v * Math.PI * 4.5 + u * 2.2) * 0.014 * (0.4 + 0.6 * u);
      verts.push(p.x + offsetX, p.y + wave + Math.abs(ripple) * 0.35 + thickness * 0.5, p.z + ripple * 0.8);
      uvs.push(v, u);
    }
  }
  // Underside vertices for solid thickness
  const topCount = (segU + 1) * (segV + 1);
  for (let i = 0; i < topCount; i++) {
    verts.push(verts[i * 3], verts[i * 3 + 1] - thickness, verts[i * 3 + 2] - thickness * 0.35);
    uvs.push(uvs[i * 2], uvs[i * 2 + 1]);
  }

  const row = segV + 1;
  for (let i = 0; i < segU; i++) {
    for (let j = 0; j < segV; j++) {
      const a = i * row + j;
      const b = a + 1;
      const c = a + row;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
      // Bottom
      const a2 = topCount + a;
      const b2 = topCount + b;
      const c2 = topCount + c;
      const d2 = topCount + d;
      indices.push(a2, b2, c2, b2, d2, c2);
    }
  }
  // Stitch perimeter edges
  for (let i = 0; i < segU; i++) {
    const l0 = i * row;
    const l1 = l0 + row;
    indices.push(l0, topCount + l0, l1, l1, topCount + l0, topCount + l1);
    const r0 = i * row + segV;
    const r1 = r0 + row;
    indices.push(r0, r1, topCount + r0, r1, topCount + r1, topCount + r0);
  }
  for (let j = 0; j < segV; j++) {
    indices.push(j, j + 1, topCount + j, j + 1, topCount + j + 1, topCount + j);
    const e0 = segU * row + j;
    indices.push(e0, topCount + e0, e0 + 1, e0 + 1, topCount + e0, topCount + e0 + 1);
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geom.setIndex(indices);
  geom.computeVertexNormals();
  return geom;
}

/** Smoothly lathe a decorative vase, lamp shade, cup, or table pedestal. */
export function createLathe(points: Array<[number, number]>, segments = 28): THREE.BufferGeometry {
  const vecs = points.map(([r, y]) => new THREE.Vector2(Math.max(0.001, r), y));
  const geom = new THREE.LatheGeometry(vecs, segments);
  geom.computeVertexNormals();
  return geom;
}

/** Create a horizontal rounded tabletop slab (oval or pill-rectangular). */
export function createRoundedSlab(
  width: number,
  depth: number,
  thickness: number,
  cornerRadius: number,
  bevel = 0.012,
): THREE.BufferGeometry {
  const geom = createRoundedBox(width, depth, thickness, cornerRadius, bevel, 3);
  geom.rotateX(-Math.PI / 2);
  return geom;
}

/** Create a pointed Gothic arch extruded frame or opening silhouette. */
export function createGothicArchExtrude(
  width: number,
  height: number,
  depth: number,
  wallThickness = 0.25,
): THREE.BufferGeometry {
  const hw = width * 0.5;
  const springY = height * 0.52;
  const outer = new THREE.Shape();
  outer.moveTo(-hw, 0);
  outer.lineTo(-hw, springY);
  outer.quadraticCurveTo(-hw * 0.85, height * 0.86, 0, height);
  outer.quadraticCurveTo(hw * 0.85, height * 0.86, hw, springY);
  outer.lineTo(hw, 0);
  outer.closePath();

  if (wallThickness > 0 && wallThickness < hw) {
    const ihw = hw - wallThickness;
    const ih = height - wallThickness * 1.15;
    const ispring = Math.max(0.1, springY - wallThickness * 0.35);
    const hole = new THREE.Path();
    hole.moveTo(-ihw, 0.01);
    hole.lineTo(-ihw, ispring);
    hole.quadraticCurveTo(-ihw * 0.85, ih * 0.86, 0, ih);
    hole.quadraticCurveTo(ihw * 0.85, ih * 0.86, ihw, ispring);
    hole.lineTo(ihw, 0.01);
    hole.closePath();
    outer.holes.push(hole);
  }

  const geom = new THREE.ExtrudeGeometry(outer, {
    depth,
    bevelEnabled: false,
    curveSegments: 10,
  });
  geom.translate(0, 0, -depth * 0.5);
  geom.computeVertexNormals();
  return geom;
}

/** Helper to mark a mesh or group for shadows cleanly. */
export function setShadows(obj: THREE.Object3D, cast = true, receive = true): void {
  obj.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      child.castShadow = cast;
      child.receiveShadow = receive;
    }
  });
}

/** Compute world bounding box helper after updating matrices. */
export function groundObjectToY(obj: THREE.Object3D, targetY = 0): void {
  obj.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(obj);
  if (Number.isFinite(box.min.y)) {
    obj.position.y += targetY - box.min.y;
    obj.updateMatrixWorld(true);
  }
}
