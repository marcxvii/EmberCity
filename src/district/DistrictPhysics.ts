import RAPIER from '@dimforge/rapier3d-compat';

export interface DistrictMoveResult {
  x: number;
  y: number;
  z: number;
  grounded: boolean;
  landed: boolean;
}

export interface BuildingColliderMeta {
  cx: number;
  cy: number;
  cz: number;
  wx: number;
  wz: number;
  h: number;
  hollow?: boolean;
}

/**
 * Bulletproof Sealed Rapier 3D Collision World for the Tide District (潮汐街区).
 * Eliminates EVERY floor seam / falling-under-map hole with continuous overlapping foundation slabs
 * enclosing 100% of playable bounds EXCEPT the exact Sunken Astrolabe Plaza cutout, plus an anti-void failsafe!
 */
export class DistrictPhysics {
  private world!: RAPIER.World;
  private controller!: RAPIER.KinematicCharacterController;
  private body!: RAPIER.RigidBody;
  private collider!: RAPIER.Collider;
  private ready = false;

  private readonly capsuleHalfH = 0.56;
  private readonly capsuleR = 0.24;
  private readonly eyeOffset = 0.80;
  private readonly gravity = 18.5;
  private readonly jumpSpeed = 6.2;
  private vy = 0;
  private wasGrounded = true;
  private coyoteTimer = 0;
  private jumpBufferTimer = 0;

  async init(spawnPos: [number, number, number], buildingMetas: BuildingColliderMeta[]): Promise<void> {
    await RAPIER.init();
    this.world = new RAPIER.World({ x: 0, y: -9.81, z: 0 });

    // Clean non-overlapping sealed floor map (100% coverage, zero voids, exact Sunken Plaza cutout!):
    // A. Main St wet asphalt roadway (Y = 0.0; X: -3.6..+3.6, Z: -26.0..+60.0)
    this.addBox(0.0, -0.25, 17.0, 7.6, 0.50, 88.0);
    // B. Ember Residence Apron & 1F Lobby slab (Y = +0.16; X: -46..+54, Z: +58.0..+84.0)
    this.addBox(4.0, -0.09, 71.0, 100.0, 0.50, 26.0);
    // C. West Main Block (Y = +0.16; X: -46.0..-3.6, Z: -26.0..+58.5) — seals sidewalk, cafe, ramen stall, mart, West Alley!
    this.addBox(-24.8, -0.09, 16.25, 42.4, 0.50, 84.5);
    // D. East Main Block (Y = +0.16; X: +3.6..+54.0, Z: -26.0..+58.5) — seals sidewalk, repair bay, pocket plaza, east lane!
    this.addBox(28.8, -0.09, 16.25, 50.4, 0.50, 84.5);
    // E. West Sunken Plaza Upper Terrace (Y = +0.16; X: -46.0..-17.0, Z: -62.0..-26.0)
    this.addBox(-31.5, -0.09, -44.0, 29.0, 0.50, 36.0);
    // F. East Sunken Plaza Upper Terrace (Y = +0.16; X: +17.0..+54.0, Z: -62.0..-26.0)
    this.addBox(35.5, -0.09, -44.0, 37.0, 0.50, 36.0);
    // G. North Cathedral Gateway Terrace (Y = +0.16; X: -18.0..+18.0, Z: -62.0..-54.0)
    this.addBox(0.0, -0.09, -58.0, 36.0, 0.50, 8.0);
    // H. Sunken Civic & Cathedral Plaza Basin floor (Y = -1.20; X: -18.0..+18.0, Z: -54.5..-25.5)
    this.addBox(0.0, -1.45, -40.0, 36.0, 0.50, 29.0);
    // I. Deep safety catch-all sub-floor below entire world (Y top = -1.55) so NOTHING can ever fall to infinity!
    this.addBox(0.0, -2.05, 8.0, 120.0, 1.0, 160.0);

    // Central Astrolabe Clock Sculpture pedestal inside Sunken Plaza
    this.addCylinder(0, 0.5, -40.0, 2.3, 4.0);
    // South & North 6-step grand stairs connecting Y=0.16 <-> Y=-1.20!
    for (let st = 0; st < 6; st++) {
      const topY = 0.16 - (st + 1) * 0.227;
      this.addBox(0, (topY - 1.3) * 0.5, -26.0 - (st + 0.5) * 0.58, 12.6, topY + 1.3, 0.62);
      this.addBox(0, (topY - 1.3) * 0.5, -54.0 + (st + 0.5) * 0.58, 12.6, topY + 1.3, 0.62);
    }
    // Sunken plaza perimeter balustrades
    this.addBox(-17.2, 0.5, -40.0, 0.7, 2.4, 29.0);
    this.addBox(17.2, 0.5, -40.0, 0.7, 2.4, 29.0);
    for (const side of [-1, 1]) {
      this.addBox(side * 11.8, 0.6, -26.0, 10.8, 1.4, 0.5);
      this.addBox(side * 11.8, 0.6, -53.8, 10.8, 1.4, 0.5);
    }
    // Pocket Plaza central water trough & sculpture
    this.addBox(17.6, 0.55, -4.0, 5.8, 1.1, 5.8);

    // === 2. EMBER RESIDENCE TOWER BASE (Open enterable 1F Lobby!) ===
    this.addBox(-12.4, 3.0, 75.0, 11.2, 6.0, 22.0);
    this.addBox(12.4, 3.0, 75.0, 11.2, 6.0, 22.0);
    this.addBox(0.0, 3.0, 79.6, 13.6, 6.0, 12.8);
    this.addBox(-3.8, 0.65, 68.8, 2.8, 1.3, 0.85);
    this.addBox(4.2, 0.45, 68.8, 2.6, 0.9, 0.90);

    // === 3. OUTER BUILDINGS (skip hollow enterable ground floors!) ===
    for (const b of buildingMetas) {
      if (b.hollow) continue;
      this.addBox(b.cx, b.h * 0.5, b.cz, b.wx, b.h, b.wz);
    }

    // === 4. ENTERABLE EMBER CAFE ===
    this.addBox(-20.22, 2.4, 5.0, 0.36, 4.5, 14.0);
    this.addBox(-14.6, 2.4, 11.82, 11.6, 4.5, 0.36);
    this.addBox(-14.6, 2.4, -1.88, 11.6, 4.5, 0.28);
    this.addBox(-8.92, 2.4, 10.2, 0.28, 4.5, 3.6);
    this.addBox(-8.92, 2.4, 1.8, 0.28, 4.5, 7.6);
    this.addBox(-16.2, 0.68, 5.0, 1.15, 1.3, 6.9);

    // === 5. ENTERABLE REPAIR STATION ===
    this.addBox(22.62, 2.4, 24.5, 0.36, 4.5, 14.0);
    this.addBox(15.8, 2.4, 31.32, 14.0, 4.5, 0.36);
    this.addBox(15.8, 2.4, 17.68, 14.0, 4.5, 0.36);
    this.addBox(8.98, 2.4, 29.6, 0.36, 4.5, 3.8);
    this.addBox(8.98, 2.4, 19.4, 0.36, 4.5, 3.8);
    this.addBox(20.4, 0.72, 24.5, 1.6, 1.3, 7.8);
    this.addBox(17.9, 0.9, 29.2, 2.2, 1.8, 1.2);
    // Delivery scooter
    this.addBox(14.0, 0.65, 24.4, 0.75, 1.3, 1.9, 0.36);

    // === 6. STARTIDE MART + RAMEN STALL + VENDING MACHINES (exact match to DistrictScene!) ===
    this.addBox(-13.8, 2.4, 34.0, 10.0, 4.6, 14.0);
    this.addBox(-8.6, 0.85, 16.2, 1.8, 1.6, 5.2);
    this.addBox(-8.42, 1.0, 30.5, 0.78, 2.0, 1.1);
    this.addBox(-8.42, 1.0, 28.9, 0.78, 2.0, 1.1);
    this.addBox(10.8, 1.0, 17.0, 1.1, 2.0, 0.78);
    this.addBox(-20.92, 1.0, 10.2, 0.78, 2.0, 1.1);

    // === 7. ELEVATED CURVED GLASS SKYWALK (Y = 6.40!) ===
    const pts: Array<[number, number]> = [
      [17.8, 11.2],
      [15.2, 3.5],
      [11.0, -5.2],
      [5.5, -13.0],
      [0.0, -16.5],
      [-6.0, -18.0],
      [-12.5, -19.8],
    ];
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, az] = pts[i];
      const [bx, bz] = pts[i + 1];
      const mx = (ax + bx) * 0.5;
      const mz = (az + bz) * 0.5;
      const dx = bx - ax;
      const dz = bz - az;
      const len = Math.hypot(dx, dz) + 0.5;
      const yaw = -Math.atan2(dz, dx) + Math.PI * 0.5;
      this.addBox(mx, 6.22, mz, 4.3, 0.36, len, yaw);
      const nx = -dz / Math.hypot(dx, dz);
      const nz = dx / Math.hypot(dx, dz);
      this.addBox(mx + nx * 2.1, 7.0, mz + nz * 2.1, 0.16, 1.25, len, yaw);
      this.addBox(mx - nx * 2.1, 7.0, mz - nz * 2.1, 0.16, 1.25, len, yaw);
    }
    this.addBox(-12.6, 7.0, -19.8, 4.4, 1.25, 0.25, 0.3);
    this.addBox(17.8, 1.2, 11.8, 3.2, 2.4, 2.2);

    // === 8. FLUSH PERIMETER WALLS (keep player strictly INSIDE sealed ground slabs!) ===
    this.addBox(0, 2.0, -58.2, 66.0, 5.0, 0.8);
    this.addBox(-30.5, 2.0, 14.0, 0.8, 5.0, 128.0); // flush West Alley building edge!
    this.addBox(43.2, 2.0, 42.0, 0.8, 5.0, 18.0);
    this.addBox(28.5, 2.0, -4.0, 0.8, 5.0, 24.0);
    this.addBox(0.0, 2.0, 81.0, 42.0, 5.0, 0.8);

    const startCenterY = spawnPos[1] - this.eyeOffset + 0.04;
    this.body = this.world.createRigidBody(
      RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(spawnPos[0], startCenterY, spawnPos[2]),
    );
    this.collider = this.world.createCollider(
      RAPIER.ColliderDesc.capsule(this.capsuleHalfH, this.capsuleR),
      this.body,
    );
    this.controller = this.world.createCharacterController(0.05);
    this.controller.enableAutostep(0.36, 0.08, true);
    this.controller.enableSnapToGround(0.32);
    this.ready = true;
  }

  private addBox(cx: number, cy: number, cz: number, wx: number, wy: number, wz: number, rotY = 0): void {
    const rb = this.world.createRigidBody(
      RAPIER.RigidBodyDesc.fixed()
        .setTranslation(cx, cy, cz)
        .setRotation({ x: 0, y: Math.sin(rotY * 0.5), z: 0, w: Math.cos(rotY * 0.5) }),
    );
    this.world.createCollider(RAPIER.ColliderDesc.cuboid(wx * 0.5, wy * 0.5, wz * 0.5), rb);
  }

  private addCylinder(cx: number, cy: number, cz: number, r: number, h: number): void {
    const rb = this.world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(cx, cy, cz));
    this.world.createCollider(RAPIER.ColliderDesc.cylinder(h * 0.5, r), rb);
  }

  requestJump(): void {
    this.jumpBufferTimer = 0.12;
  }

  move(dx: number, dz: number, dt: number): DistrictMoveResult {
    if (!this.ready) return { x: 0, y: 1.78, z: 60.4, grounded: true, landed: false };
    const stepDt = Math.min(dt, 0.05);

    if (this.wasGrounded) this.coyoteTimer = 0.12;
    else this.coyoteTimer = Math.max(0, this.coyoteTimer - stepDt);
    this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - stepDt);

    if (this.jumpBufferTimer > 0 && this.coyoteTimer > 0) {
      this.vy = this.jumpSpeed;
      this.jumpBufferTimer = 0;
      this.coyoteTimer = 0;
      this.wasGrounded = false;
      this.controller.disableSnapToGround();
    } else if (!this.wasGrounded) {
      this.vy = Math.max(-22.0, this.vy - this.gravity * stepDt);
    } else {
      this.vy = -2.0;
    }

    const desired = { x: dx, y: this.vy * stepDt, z: dz };
    this.controller.computeColliderMovement(this.collider, desired);
    const corr = this.controller.computedMovement();
    const t = this.body.translation();
    let nx = t.x + corr.x;
    let ny = t.y + corr.y;
    let nz = t.z + corr.z;

    // Anti-void safety failsafe (should never trigger with sealed slabs!)
    if (ny < -1.35) {
      ny = 1.0;
      this.vy = 0;
    }

    this.body.setNextKinematicTranslation({ x: nx, y: ny, z: nz });
    this.world.step();

    const grounded = this.controller.computedGrounded() && this.vy <= 0.1;
    const landed = !this.wasGrounded && grounded && this.vy < -1.8;
    if (grounded) {
      this.vy = 0;
      this.controller.enableSnapToGround(0.32);
    } else if (this.vy > 0 && corr.y < desired.y * 0.4) {
      this.vy = 0;
    }
    this.wasGrounded = grounded;

    return { x: nx, y: ny + this.eyeOffset, z: nz, grounded, landed };
  }

  teleport(x: number, eyeY: number, z: number): void {
    if (!this.ready) return;
    this.vy = 0;
    this.wasGrounded = true;
    this.body.setTranslation({ x, y: eyeY - this.eyeOffset, z }, true);
    this.world.step();
  }
}
