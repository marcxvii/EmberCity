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
 * Rapier 3D collision world for the Tide District (潮汐街区).
 * Supports raised sidewalks (auto-step), sunken Astrolabe Plaza twin stairs,
 * enterable Ember Residence 1F lobby, Ember Cafe, Repair Station, Ramen Stall,
 * Pocket Plaza trough, West Neon Alley, East Quiet Lane, and Elevated Glass Skywalk!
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

    // 1. Main Street Asphalt floor (Y = 0.0; X: -4..+4, Z: -26..+64)
    this.addBox(0, -0.15, 19.0, 10.0, 0.30, 96.0);
    // 2. Raised Sidewalks (Y = 0.16; X: -8.8..-3.6 & +3.6..+8.8, Z: -26..+64)
    this.addBox(-6.2, 0.08, 19.0, 5.2, 0.16, 92.0);
    this.addBox(6.2, 0.08, 19.0, 5.2, 0.16, 92.0);
    // Ember Residence Lobby apron & floor (Z: +58..+73.2, Y = 0.16)
    this.addBox(0, 0.08, 65.5, 44.0, 0.16, 16.0);
    // West Neon Alley + connecting cross-alleys (Y = 0.16)
    this.addBox(-25.0, 0.08, 17.0, 16.0, 0.16, 86.0);
    this.addBox(-14.5, 0.08, 42.5, 14.0, 0.16, 4.4);
    this.addBox(-14.5, 0.08, 23.5, 14.0, 0.16, 8.0);
    this.addBox(-14.5, 0.08, -4.5, 14.0, 0.16, 5.0);
    // East Quiet Lane (Z: +37..+47, X: +8.8..+44)
    this.addBox(26.4, 0.08, 42.0, 36.0, 0.16, 11.0);
    // Pocket Rest Plaza (X: +8.8..+28.0, Z: -14..+6.5, Y = 0.16)
    this.addBox(18.4, 0.08, -3.75, 19.6, 0.16, 20.6);
    // Pocket Plaza central water trough & sculpture
    this.addBox(17.6, 0.55, -4.0, 5.8, 1.1, 5.8);
    // Upper terraces framing Sunken Civic Plaza (Z: -59..-26, Y = 0.16)
    this.addBox(-23.0, 0.08, -41.0, 12.0, 0.16, 32.0);
    this.addBox(23.0, 0.08, -41.0, 12.0, 0.16, 32.0);
    this.addBox(0.0, 0.08, -56.5, 58.0, 0.16, 6.2);

    // 3. Sunken Civic & Cathedral Plaza Basin (Y = -1.20; Three Z: -54..-26)
    this.addBox(0, -1.30, -40.0, 36.0, 0.20, 30.0);
    // Central Astrolabe Clock Sculpture pedestal inside pool
    this.addCylinder(0, 0.5, -40.0, 2.3, 4.0);
    // South & North 6-step grand stairs connecting Y=0.16 <-> Y=-1.20!
    for (let st = 0; st < 6; st++) {
      const topY = 0.16 - (st + 1) * 0.227;
      // South stairs (Z = -26 -> -29.48)
      this.addBox(0, (topY - 1.3) * 0.5, -26.0 - (st + 0.5) * 0.58, 12.6, topY + 1.3, 0.62);
      // North stairs (Z = -54 -> -50.52)
      this.addBox(0, (topY - 1.3) * 0.5, -54.0 + (st + 0.5) * 0.58, 12.6, topY + 1.3, 0.62);
    }
    // Sunken plaza perimeter balustrades
    this.addBox(-17.2, 0.5, -40.0, 0.7, 2.4, 29.0);
    this.addBox(17.2, 0.5, -40.0, 0.7, 2.4, 29.0);
    for (const side of [-1, 1]) {
      this.addBox(side * 11.8, 0.6, -26.0, 10.8, 1.4, 0.5);
      this.addBox(side * 11.8, 0.6, -53.8, 10.8, 1.4, 0.5);
    }

    // 4. Ember Residence Tower Base (Solid flanking walls around Enterable 1F Lobby!)
    this.addBox(-12.4, 3.0, 75.0, 11.2, 6.0, 22.0);
    this.addBox(12.4, 3.0, 75.0, 11.2, 6.0, 22.0);
    this.addBox(0.0, 3.0, 79.6, 13.6, 6.0, 12.8);
    // Lobby counter & bench
    this.addBox(-3.8, 0.65, 68.8, 2.8, 1.3, 0.85);
    this.addBox(4.2, 0.45, 68.8, 2.6, 0.9, 0.90);

    // 5. Outer Buildings (skip hollow enterable ground floors!)
    for (const b of buildingMetas) {
      if (b.hollow) continue;
      this.addBox(b.cx, b.h * 0.5, b.cz, b.wx, b.h, b.wz);
    }

    // 6. Enterable Ember Cafe Walls & Furniture (X: -20.4..-8.8, Z: -2.0..+12.0)
    this.addBox(-14.6, 0.08, 5.0, 11.8, 0.16, 14.2); // oak floor
    this.addBox(-20.22, 2.4, 5.0, 0.36, 4.5, 14.0);  // west back wall
    this.addBox(-14.6, 2.4, 11.82, 11.6, 4.5, 0.36); // south wall
    this.addBox(-14.6, 2.4, -1.88, 11.6, 4.5, 0.28); // north window glass
    // East glass front flanking open entrance doorway (Z: +5.6..+8.4!)
    this.addBox(-8.92, 2.4, 10.2, 0.28, 4.5, 3.6);
    this.addBox(-8.92, 2.4, 1.8, 0.28, 4.5, 7.6);
    // Walnut barista counter
    this.addBox(-16.2, 0.68, 5.0, 1.15, 1.3, 6.9);

    // 7. Enterable Repair Station Walls & Workbench (X: +8.8..+22.8, Z: +17.5..+31.5)
    this.addBox(15.8, 0.08, 24.5, 14.2, 0.16, 14.2); // floor
    this.addBox(22.62, 2.4, 24.5, 0.36, 4.5, 14.0);  // east back wall
    this.addBox(15.8, 2.4, 31.32, 14.0, 4.5, 0.36);  // south wall
    this.addBox(15.8, 2.4, 17.68, 14.0, 4.5, 0.36);  // north wall
    // West front piers flanking wide open shutter bay (Z: +21.4..+27.6!)
    this.addBox(8.98, 2.4, 29.6, 0.36, 4.5, 3.8);
    this.addBox(8.98, 2.4, 19.4, 0.36, 4.5, 3.8);
    // Workbench + crates
    this.addBox(20.4, 0.72, 24.5, 1.6, 1.3, 7.8);
    this.addBox(17.9, 0.9, 29.2, 2.2, 1.8, 1.2);

    // 8. StarTide Mart (solid glazed display box)
    this.addBox(-13.8, 2.4, 34.0, 10.0, 4.6, 14.0);

    // 9. Late-Night Ramen Stall counter (X: -8.4, Z: +16.2)
    this.addBox(-8.6, 0.85, 16.2, 1.8, 1.6, 5.2);

    // 10. Elevated Curved Glass Skywalk Deck & Glass Railings (Y = 6.40!)
    // Matches Blender sky_pts_2d -> Three Z = -Blender Y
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
      // Wide solid deck slab at Y = 6.40 top!
      this.addBox(mx, 6.22, mz, 4.3, 0.36, len, yaw);
      // Side glass guardrail walls preventing accidental falls off the skywalk
      const nx = -dz / Math.hypot(dx, dz);
      const nz = dx / Math.hypot(dx, dz);
      this.addBox(mx + nx * 2.1, 7.0, mz + nz * 2.1, 0.16, 1.25, len, yaw);
      this.addBox(mx - nx * 2.1, 7.0, mz - nz * 2.1, 0.16, 1.25, len, yaw);
    }
    // End rail cap on west skywalk overlook
    this.addBox(-12.6, 7.0, -19.8, 4.4, 1.25, 0.25, 0.3);
    // Lift tower solid base obstacle on ground (except front doorway)
    this.addBox(17.8, 1.2, 11.8, 3.2, 2.4, 2.2);

    // 11. Invisible world perimeter guards (keep player inside scenic district!)
    this.addBox(0, 2.0, -58.2, 66.0, 5.0, 0.8);   // Cathedral gateway boundary
    this.addBox(-40.5, 2.0, 14.0, 1.0, 5.0, 96.0);
    this.addBox(44.5, 2.0, 42.0, 1.0, 5.0, 14.0);
    this.addBox(28.5, 2.0, -4.0, 1.0, 5.0, 22.0);

    const startCenterY = spawnPos[1] - this.eyeOffset + 0.04;
    this.body = this.world.createRigidBody(
      RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(spawnPos[0], startCenterY, spawnPos[2]),
    );
    this.collider = this.world.createCollider(
      RAPIER.ColliderDesc.capsule(this.capsuleHalfH, this.capsuleR),
      this.body,
    );
    this.controller = this.world.createCharacterController(0.05);
    this.controller.enableAutostep(0.36, 0.08, true); // smoothly glides curbs & sunken plaza steps!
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
    const nx = t.x + corr.x;
    const ny = Math.max(-1.0, t.y + corr.y);
    const nz = t.z + corr.z;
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
