import * as THREE from 'three/webgpu';
import { CARGO_DEFS } from './storyData';
import type { CargoId } from './types';

/**
 * Visible first-person carried cargo anchored to the player's camera.
 * Keeps delivery tactile, grounded & emotionally readable without clunky weight/balance bars!
 */
export class CarriedItemView {
  public readonly group = new THREE.Group();
  private currentId: CargoId | null = null;
  private itemGroup: THREE.Group | null = null;
  private glowLight: THREE.PointLight | null = null;
  private bobTime = 0;

  constructor() {
    this.group.position.set(0.32, -0.28, -0.58);
  }

  setCargo(id: CargoId | null): void {
    if (this.currentId === id) return;
    this.currentId = id;
    if (this.itemGroup) {
      this.group.remove(this.itemGroup);
      this.itemGroup = null;
    }
    if (this.glowLight) {
      this.group.remove(this.glowLight);
      this.glowLight = null;
    }
    if (!id) return;

    const def = CARGO_DEFS[id];
    const g = new THREE.Group();
    const baseMat = new THREE.MeshStandardNodeMaterial({ color: def.color, roughness: 0.48, metalness: 0.28 });
    const brassMat = new THREE.MeshStandardNodeMaterial({ color: 0xc89852, roughness: 0.30, metalness: 0.85 });
    const glowMat = new THREE.MeshBasicNodeMaterial({ color: new THREE.Color(def.glow).multiplyScalar(1.35) });

    if (id === 'voltage_module') {
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.125, 0.15), baseMat);
      const strap = new THREE.Mesh(new THREE.BoxGeometry(0.198, 0.024, 0.156), brassMat);
      const cell = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.095, 12), glowMat);
      cell.rotation.z = Math.PI * 0.5;
      cell.position.set(0, 0.028, 0.072);
      const handle = new THREE.Mesh(new THREE.TorusGeometry(0.048, 0.008, 6, 14, Math.PI), brassMat);
      handle.position.set(0, 0.064, 0);
      g.add(box, strap, cell, handle);
    } else if (id === 'ramen_thermos') {
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.072, 0.24, 14), baseMat);
      const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.068, 0.045, 14), brassMat);
      lid.position.y = 0.14;
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.070, 0.008, 6, 14), glowMat);
      band.rotation.x = Math.PI * 0.5;
      band.position.y = 0.07;
      g.add(body, lid, band);
    } else if (id === 'resonator_core') {
      const cageTop = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.032, 16), brassMat);
      cageTop.position.y = 0.11;
      const cageBot = cageTop.clone();
      cageBot.position.y = -0.11;
      const glass = new THREE.Mesh(
        new THREE.CylinderGeometry(0.065, 0.065, 0.19, 16),
        glowMat,
      );
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.088, 0.01, 6, 18), brassMat);
      ring.rotation.x = Math.PI * 0.5;
      g.add(cageTop, cageBot, glass, ring);
      // Illuminates dark Substation 03 corridors while carrying the core!
      const pt = new THREE.PointLight(def.glow, 4.2, 11.0, 1.8);
      pt.position.set(0, 0.08, -0.05);
      this.group.add(pt);
      this.glowLight = pt;
    } else if (id === 'harmonic_reel') {
      const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.024, 24), new THREE.MeshStandardNodeMaterial({ color: 0x161b26, roughness: 0.25 }));
      disc.rotation.x = Math.PI * 0.42;
      const lbl = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.026, 16), glowMat);
      lbl.rotation.x = Math.PI * 0.42;
      g.add(disc, lbl);
    } else {
      // spare_umbrella
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.36, 8), brassMat);
      shaft.rotation.z = 0.3;
      const roll = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.028, 0.28, 10), baseMat);
      roll.rotation.z = 0.3;
      g.add(shaft, roll);
    }

    this.itemGroup = g;
    this.group.add(g);
  }

  update(dt: number, elapsed: number, movingSpeed: number, inSubstation: boolean): void {
    if (!this.itemGroup) return;
    if (movingSpeed > 0.2) this.bobTime += dt * (movingSpeed > 4.2 ? 9.5 : 6.4);
    else this.bobTime += dt * 1.4;

    const amp = movingSpeed > 0.2 ? 0.016 : 0.005;
    // Animate local itemGroup offset so camera attachment position on parent group doesn't erase bobbing!
    this.itemGroup.position.set(
      Math.cos(this.bobTime * 0.5) * amp * 0.75,
      Math.sin(this.bobTime) * amp,
      0,
    );
    this.itemGroup.rotation.y = Math.sin(elapsed * 0.9) * 0.08 - 0.35;
    if (this.currentId === 'resonator_core' && this.glowLight) {
      this.glowLight.intensity = (inSubstation ? 7.8 : 3.2) + Math.sin(elapsed * 3.8) * 0.6;
    }
  }
}
