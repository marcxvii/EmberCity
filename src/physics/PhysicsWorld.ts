import RAPIER from '@dimforge/rapier3d-compat';

export interface PlayerMoveResult {
  x: number;
  y: number;
  z: number;
  grounded: boolean;
  landed: boolean;
}

/**
 * Rapier 3D collision world for Ember City penthouse.
 * Accurate walls, angled panoramic glass boundaries, bedroom raised platform step,
 * sofa, coffee table, desk, kitchen peninsula, fridge, credenza, and bookshelves.
 */
export class PhysicsWorld {
  private world!: RAPIER.World;
  private controller!: RAPIER.KinematicCharacterController;
  private capsuleBody!: RAPIER.RigidBody;
  private capsuleCollider!: RAPIER.Collider;
  private ready = false;
  private readonly gravity = 18.5;
  private readonly jumpSpeed = 5.4; // crisp ~0.78m jump inside penthouse
  private vy = 0;
  private wasGrounded = true;
  private coyoteTimer = 0;
  private jumpBufferTimer = 0;

  async init(spawnX: number, spawnEyeY: number, spawnZ: number): Promise<void> {
    await RAPIER.init();
    this.world = new RAPIER.World({ x: 0, y: -9.81, z: 0 });

    const capsuleHalfH = 0.56;
    const capsuleR = 0.24;
    const startCenterY = spawnEyeY - (capsuleHalfH + capsuleR) + 0.05;

    // Ground slab & ceiling clamp so player cannot jump out of the penthouse!
    this.addStaticBox(0, -0.1, 0, 14.0, 0.2, 10.0);
    this.addStaticBox(0, 3.45, 0, 14.0, 0.2, 10.0);
    // Bedroom raised platform (+0.20m) in SW (Three.js: X -5.8..-2.25, Z +0.55..+3.80)
    this.addStaticBox(-4.02, 0.10, 2.18, 3.56, 0.20, 3.26);

    // Outer solid walls
    this.addStaticBox(-5.92, 1.7, 0.0, 0.24, 3.6, 8.0); // West
    this.addStaticBox(5.92, 1.7, 0.0, 0.24, 3.6, 8.0);  // East
    this.addStaticBox(0.0, 1.7, 3.92, 12.2, 3.6, 0.24); // South entry wall
    this.addStaticBox(0.0, 1.7, -3.55, 12.2, 3.6, 0.30); // North window seat / glass boundary

    // Chamfered prow corners
    this.addStaticBox(-4.65, 1.7, -2.92, 2.8, 3.6, 0.35, -0.47);
    this.addStaticBox(4.65, 1.7, -2.92, 2.8, 3.6, 0.35, 0.47);

    // Interior furniture colliders (matching Three.js coordinates: Blender (X, Y, Z) -> Three (X, Z, -Y))
    // L-Sectional Sofa main + chaise
    this.addStaticBox(-0.18, 0.42, 0.36, 3.06, 0.84, 0.94);
    this.addStaticBox(-1.20, 0.42, -0.60, 1.02, 0.84, 1.00);
    // Coffee Table
    this.addStaticBox(0.20, 0.25, -1.05, 1.32, 0.50, 0.78);
    // Workspace Desk
    this.addStaticBox(-4.95, 0.52, -1.50, 0.84, 1.04, 1.74);
    // Platform Bed (SW on top of platform)
    this.addStaticBox(-4.55, 0.55, 2.20, 2.15, 0.90, 1.88);
    // Bedroom Fluted Divider
    this.addStaticBox(-2.28, 1.6, 2.92, 0.14, 3.0, 1.72);
    // Kitchen Peninsula Island + Stools
    this.addStaticBox(3.50, 0.45, 1.35, 2.38, 0.90, 0.90);
    this.addStaticBox(3.40, 0.42, 0.68, 1.50, 0.84, 0.42);
    // Kitchen Back Counter + Fridge
    this.addStaticBox(5.42, 0.45, 2.14, 0.74, 0.90, 1.60);
    this.addStaticBox(5.34, 0.98, 3.32, 0.78, 1.96, 0.82);
    // East Wall Credenza + Bookcases + Speakers
    this.addStaticBox(5.40, 0.95, -1.15, 0.62, 1.90, 2.55);

    const bodyDesc = RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(
      spawnX,
      startCenterY,
      spawnZ,
    );
    this.capsuleBody = this.world.createRigidBody(bodyDesc);
    const colDesc = RAPIER.ColliderDesc.capsule(capsuleHalfH, capsuleR);
    this.capsuleCollider = this.world.createCollider(colDesc, this.capsuleBody);

    this.controller = this.world.createCharacterController(0.04);
    this.controller.enableAutostep(0.26, 0.18, true); // Smoothly steps onto +0.20m bedroom platform!
    this.controller.enableSnapToGround(0.25);

    this.ready = true;
  }

  private addStaticBox(
    cx: number,
    cy: number,
    cz: number,
    wx: number,
    wy: number,
    wz: number,
    rotY = 0,
  ): void {
    const rb = this.world.createRigidBody(
      RAPIER.RigidBodyDesc.fixed()
        .setTranslation(cx, cy, cz)
        .setRotation({ x: 0, y: Math.sin(rotY * 0.5), z: 0, w: Math.cos(rotY * 0.5) }),
    );
    this.world.createCollider(RAPIER.ColliderDesc.cuboid(wx * 0.5, wy * 0.5, wz * 0.5), rb);
  }

  requestJump(): void {
    this.jumpBufferTimer = 0.12;
  }

  move(dx: number, dz: number, dt: number): PlayerMoveResult {
    if (!this.ready) {
      return { x: 0, y: 1.62, z: 3.0, grounded: true, landed: false };
    }
    const stepDt = Math.min(dt, 0.05);

    if (this.wasGrounded) {
      this.coyoteTimer = 0.12;
    } else {
      this.coyoteTimer = Math.max(0, this.coyoteTimer - stepDt);
    }
    this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - stepDt);

    if (this.jumpBufferTimer > 0 && this.coyoteTimer > 0) {
      this.vy = this.jumpSpeed;
      this.jumpBufferTimer = 0;
      this.coyoteTimer = 0;
      this.wasGrounded = false;
      this.controller.disableSnapToGround();
    } else if (!this.wasGrounded) {
      this.vy = Math.max(-18.0, this.vy - this.gravity * stepDt);
    } else {
      this.vy = -2.0;
    }

    const desired = { x: dx, y: this.vy * stepDt, z: dz };
    this.controller.computeColliderMovement(this.capsuleCollider, desired);
    const corrected = this.controller.computedMovement();
    const t = this.capsuleBody.translation();
    const nextX = t.x + corrected.x;
    const nextY = Math.max(0.8, t.y + corrected.y);
    const nextZ = t.z + corrected.z;
    this.capsuleBody.setNextKinematicTranslation({ x: nextX, y: nextY, z: nextZ });
    this.world.step();

    const grounded = this.controller.computedGrounded() && this.vy <= 0.1;
    const landed = !this.wasGrounded && grounded && this.vy < -1.5;
    if (grounded) {
      this.vy = 0;
      this.controller.enableSnapToGround(0.25);
    } else if (this.vy > 0 && corrected.y < desired.y * 0.4) {
      this.vy = 0;
    }
    this.wasGrounded = grounded;

    // Return camera eye height (~0.77m above capsule center)
    return {
      x: nextX,
      y: nextY + 0.77,
      z: nextZ,
      grounded,
      landed,
    };
  }

  teleport(x: number, eyeY: number, z: number): void {
    if (!this.ready) return;
    this.vy = 0;
    this.wasGrounded = true;
    this.capsuleBody.setTranslation({ x, y: eyeY - 0.77, z }, true);
    this.world.step();
  }
}
