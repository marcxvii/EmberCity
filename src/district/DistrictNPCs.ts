import * as THREE from 'three/webgpu';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import type { NamedNPCId } from './districtConstants';

export type DistrictNPCAnim = 'Idle' | 'Walk' | 'Sit' | 'Talk' | 'Pray' | 'Interact';

interface NPCDef {
  id: string;
  label: string;
  model: string;
  role: 'named' | 'worker' | 'seated' | 'walker' | 'talk' | 'wait';
  namedId?: NamedNPCId;
  pos: [number, number, number];
  rotY: number;
  waypoints?: Array<[number, number, number]>;
  speed?: number;
  coatTint?: number;
  umbrella?: boolean;
}

interface ActiveNPC {
  def: NPCDef;
  root: THREE.Object3D;
  mixer: THREE.AnimationMixer;
  actions: Partial<Record<DistrictNPCAnim, THREE.AnimationAction>>;
  state: DistrictNPCAnim;
  wpIdx: number;
  pauseTimer: number;
  moodTimer: number;
  targetYaw: number;
  baseY: number;
  frameSkipCounter: number;
}

function makeUmbrella(colorHex: number): THREE.Group {
  const g = new THREE.Group();
  const shaft = new THREE.Mesh(
    new THREE.CylinderGeometry(0.015, 0.015, 1.05, 6),
    new THREE.MeshStandardNodeMaterial({ color: 0x202632, roughness: 0.5, metalness: 0.6 }),
  );
  shaft.position.y = 0.52;
  const canopy = new THREE.Mesh(
    new THREE.ConeGeometry(0.62, 0.24, 10, 1, true),
    new THREE.MeshPhysicalNodeMaterial({
      color: colorHex,
      roughness: 0.22,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
    }),
  );
  canopy.position.y = 1.02;
  g.add(shaft, canopy);
  g.position.set(0.24, 0.96, 0.16);
  g.rotation.z = -0.14;
  return g;
}

/**
 * Living urban ecology manager for 24 stylized animated NPCs across Tide District:
 * - 3 Named Interactive Story NPCs: Master Lin (Ramen), Barista Nora (Cafe), Mechanic Kai (Repair Bay)
 * - Seated ramen customers & cafe patrons (free seats preserved for player!)
 * - Sidewalk pedestrians, alley walkers (some carrying rain umbrellas!), skywalk strollers
 * - Bus-stop waiters, chatting pairs, workshop apprentice, Cathedral plaza visitors
 * Distance-tiered mixer updates keep 60 FPS @ 2560x1440 effortlessly!
 */
export class DistrictNPCManager {
  public readonly group = new THREE.Group();
  private npcs: ActiveNPC[] = [];

  async load(loader: GLTFLoader): Promise<void> {
    this.group.name = 'District_NPCs';

    const files = [
      'sister_serene.glb',
      'caretaker.glb',
      'visitor_man_a.glb',
      'visitor_man_b.glb',
      'visitor_woman_a.glb',
      'visitor_woman_b.glb',
      'visitor_woman_c.glb',
    ];
    const cache = new Map<string, { scene: THREE.Object3D; animations: THREE.AnimationClip[] }>();
    await Promise.all(
      files.map(async (f) => {
        try {
          const g = await loader.loadAsync(`/models/npc/animated/${f}`);
          cache.set(f, { scene: g.scene, animations: g.animations });
        } catch (err) {
          console.warn('District NPC model skipped:', f, err);
        }
      }),
    );

    // 24 distinct urban citizens spanning EVERY landmark zone!
    const defs: NPCDef[] = [
      // === 3 NAMED INTERACTIVE STORY NPCs ===
      { id: 'master_lin', namedId: 'master_lin', label: '林伯', model: 'caretaker.glb', role: 'named', pos: [-9.2, 0.16, 16.0], rotY: Math.PI * 0.5, coatTint: 0xd9a77e },
      { id: 'barista_nora', namedId: 'barista_nora', label: '林诺', model: 'visitor_woman_b.glb', role: 'named', pos: [-17.6, 0.18, 5.0], rotY: Math.PI * 0.5, coatTint: 0xc29e88 },
      { id: 'mechanic_kai', namedId: 'mechanic_kai', label: '陆凯', model: 'visitor_man_b.glb', role: 'named', pos: [18.4, 0.18, 24.5], rotY: -Math.PI * 0.5, coatTint: 0x7ca2a6 },

      // === SEATED CUSTOMERS (Leaving stools #1,#3 & cafe window seat free for player!) ===
      { id: 'ramen_cust_0', label: '面摊食客', model: 'visitor_man_a.glb', role: 'seated', pos: [-6.94, 0.22, 17.9], rotY: -Math.PI * 0.5, coatTint: 0x62738c },
      { id: 'ramen_cust_1', label: '面摊食客', model: 'caretaker.glb', role: 'seated', pos: [-6.94, 0.22, 15.6], rotY: -Math.PI * 0.5, coatTint: 0x9c6a62 },
      { id: 'cafe_cust_0', label: '咖啡馆顾客', model: 'visitor_woman_c.glb', role: 'seated', pos: [-11.6, 0.20, 8.72], rotY: Math.PI, coatTint: 0x56647a },
      { id: 'cafe_cust_1', label: '咖啡馆顾客', model: 'visitor_man_a.glb', role: 'seated', pos: [-11.6, 0.20, 10.48], rotY: 0.0, coatTint: 0x7c7064 },
      { id: 'cafe_cust_2', label: '咖啡馆顾客', model: 'sister_serene.glb', role: 'seated', pos: [-11.6, 0.20, 1.72], rotY: Math.PI, coatTint: 0x4b6a7a },

      // === WORKSHOP APPRENTICE & POCKET PLAZA (cleanly clear of water trough!) ===
      { id: 'repair_helper', label: '工坊学徒', model: 'visitor_man_a.glb', role: 'worker', pos: [16.8, 0.18, 21.0], rotY: 0.6, coatTint: 0x86927c },
      { id: 'pocket_talk_0', label: '休憩市民', model: 'visitor_woman_a.glb', role: 'talk', pos: [13.4, 0.16, -0.4], rotY: 0.9, coatTint: 0xb58972 },
      { id: 'pocket_talk_1', label: '休憩市民', model: 'visitor_man_b.glb', role: 'talk', pos: [14.6, 0.16, 0.1], rotY: -2.2, coatTint: 0x546880 },

      // === BUS STOP WAITERS ===
      { id: 'bus_wait_0', label: '等车乘客', model: 'visitor_woman_c.glb', role: 'wait', pos: [5.4, 0.16, 37.8], rotY: -Math.PI * 0.5, umbrella: true, coatTint: 0x62708a },
      { id: 'bus_wait_1', label: '等车乘客', model: 'caretaker.glb', role: 'wait', pos: [5.8, 0.16, 34.4], rotY: -Math.PI * 0.5, coatTint: 0x4f5666 },

      // === CONVERSING PAIR UNDER CONVENIENCE STORE AWNING & WEST ALLEY ===
      { id: 'mart_talk_0', label: '交谈居民', model: 'visitor_woman_b.glb', role: 'talk', pos: [-6.8, 0.16, 31.8], rotY: 0.0, coatTint: 0x608a84 },
      { id: 'mart_talk_1', label: '交谈居民', model: 'visitor_man_a.glb', role: 'talk', pos: [-6.8, 0.16, 33.1], rotY: Math.PI, coatTint: 0x7b7285 },
      { id: 'alley_talk_0', label: '小巷居民', model: 'visitor_man_b.glb', role: 'talk', pos: [-22.4, 0.16, 18.0], rotY: -1.55, coatTint: 0x7a5652 },
      { id: 'alley_talk_1', label: '小巷居民', model: 'visitor_woman_a.glb', role: 'talk', pos: [-23.8, 0.16, 18.0], rotY: 1.55, coatTint: 0x9c8266 },

      // === WALKING SIDEWALK PEDESTRIANS (Main St + Umbrella walkers!) ===
      {
        id: 'walk_west_0', label: '散步居民', model: 'visitor_woman_a.glb', role: 'walker', umbrella: true,
        pos: [-5.6, 0.16, 48.0], rotY: Math.PI, speed: 1.05, coatTint: 0xc29078,
        waypoints: [[-5.6, 0.16, 48.0], [-5.4, 0.16, 22.0], [-5.4, 0.16, -8.0], [-5.8, 0.16, -24.0], [-6.6, 0.16, 10.0]],
      },
      {
        id: 'walk_east_0', label: '夜归市民', model: 'visitor_man_a.glb', role: 'walker', umbrella: true,
        pos: [5.8, 0.16, -12.0], rotY: 0.0, speed: 1.12, coatTint: 0x587290,
        waypoints: [[5.8, 0.16, -14.0], [5.8, 0.16, 16.0], [6.2, 0.16, 48.0], [5.2, 0.16, 56.0], [5.8, 0.16, 22.0]],
      },
      {
        id: 'walk_east_1', label: '旅人', model: 'visitor_woman_c.glb', role: 'walker',
        pos: [6.4, 0.16, 28.0], rotY: Math.PI, speed: 0.92, coatTint: 0x6b7284,
        waypoints: [[6.4, 0.16, 28.0], [11.0, 0.16, 2.0], [14.0, 0.16, -10.0], [6.6, 0.16, -20.0], [6.4, 0.16, 14.0]],
      },
      {
        id: 'walk_alley_0', label: '小巷行人', model: 'visitor_man_b.glb', role: 'walker', umbrella: true,
        pos: [-25.0, 0.16, 36.0], rotY: Math.PI, speed: 0.98, coatTint: 0x826258,
        waypoints: [[-25.0, 0.16, 36.0], [-25.2, 0.16, 14.0], [-24.6, 0.16, -12.0], [-25.4, 0.16, 22.0]],
      },
      // === SUNKEN PLAZA & CATHEDRAL VISITORS ===
      {
        id: 'walk_plaza_0', label: '教堂访客', model: 'sister_serene.glb', role: 'walker',
        pos: [-11.5, -1.20, -34.0], rotY: Math.PI, speed: 0.78, coatTint: 0x526e8c,
        waypoints: [[-11.5, -1.20, -34.0], [-11.5, -1.20, -46.0], [11.5, -1.20, -46.0], [11.5, -1.20, -34.0]],
      },
      // === ELEVATED GLASS SKYWALK PANORAMIC STROLLERS (Focal Point #2!) ===
      {
        id: 'walk_sky_0', label: '观景行人', model: 'visitor_woman_b.glb', role: 'walker',
        pos: [4.2, 6.40, -14.0], rotY: -1.1, speed: 0.85, coatTint: 0x5e928e,
        waypoints: [[14.5, 6.40, 2.5], [10.8, 6.40, -5.2], [5.4, 6.40, -13.0], [0.0, 6.40, -16.5], [-6.0, 6.40, -18.0]],
      },
      {
        id: 'walk_sky_1', label: '观景旅人', model: 'caretaker.glb', role: 'walker',
        pos: [-5.6, 6.40, -18.0], rotY: 1.4, speed: 0.76, coatTint: 0x4b5368,
        waypoints: [[-10.5, 6.40, -19.2], [-4.5, 6.40, -17.6], [1.2, 6.40, -16.0], [8.5, 6.40, -9.2]],
      },
    ];

    defs.forEach((def, idx) => {
      const src = cache.get(def.model);
      if (!src) return;
      const cloned = SkeletonUtils.clone(src.scene);
      cloned.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(cloned);
      const sz = new THREE.Vector3();
      box.getSize(sz);
      const targetH = def.role === 'named' ? 1.71 : 1.64 + (idx % 4) * 0.04;
      if (sz.y > 0.2) cloned.scale.setScalar(targetH / sz.y);

      const tintCol = def.coatTint ? new THREE.Color(def.coatTint) : null;
      cloned.traverse((obj) => {
        const m = obj as THREE.Mesh;
        if (!m.isMesh) return;
        m.castShadow = idx < 12; // Hero/near NPCs cast crisp shadows, keeps shadow pass silky!
        m.receiveShadow = true;
        const mats = Array.isArray(m.material) ? m.material : [m.material];
        const clonedMats = mats.map((mat) => {
          const sm = (mat as THREE.MeshStandardMaterial).clone();
          if (sm && typeof sm.roughness === 'number') {
            sm.roughness = Math.max(0.74, sm.roughness);
            sm.metalness = Math.min(0.12, sm.metalness || 0);
          }
          if (tintCol && sm.color && !sm.name?.toLowerCase().includes('skin') && !sm.name?.toLowerCase().includes('white')) {
            sm.color.lerp(tintCol, 0.35);
          }
          return sm;
        });
        m.material = Array.isArray(m.material) ? clonedMats : clonedMats[0];
      });

      const wrapper = new THREE.Group();
      wrapper.add(cloned);
      if (def.umbrella) {
        wrapper.add(makeUmbrella(idx % 2 === 0 ? 0x5c8fa8 : 0xbd6e76));
      }
      wrapper.position.set(...def.pos);
      wrapper.rotation.y = def.rotY;

      const mixer = new THREE.AnimationMixer(cloned);
      const actions: Partial<Record<DistrictNPCAnim, THREE.AnimationAction>> = {};
      for (const clip of src.animations) {
        const key = clip.name as DistrictNPCAnim;
        if (['Idle', 'Walk', 'Sit', 'Talk', 'Pray', 'Interact'].includes(key)) {
          actions[key] = mixer.clipAction(clip);
        }
      }

      let init: DistrictNPCAnim = 'Idle';
      if (def.role === 'seated') init = 'Sit';
      else if (def.role === 'walker') init = 'Walk';
      else if (def.role === 'talk') init = idx % 2 === 0 ? 'Talk' : 'Idle';
      else if (def.role === 'worker') init = 'Interact';
      const act = actions[init] || actions.Idle;
      if (act) {
        act.play();
        act.time = (idx * 0.67) % Math.max(0.5, act.getClip().duration);
      }

      this.group.add(wrapper);
      this.npcs.push({
        def,
        root: wrapper,
        mixer,
        actions,
        state: init,
        wpIdx: 1,
        pauseTimer: 1.0 + (idx % 4) * 1.1,
        moodTimer: 2.5 + (idx % 3) * 1.8,
        targetYaw: def.rotY,
        baseY: def.pos[1],
        frameSkipCounter: idx % 4,
      });
    });
  }

  private switchState(n: ActiveNPC, next: DistrictNPCAnim, fade = 0.4): void {
    if (n.state === next) return;
    const prev = n.actions[n.state];
    const target = n.actions[next] || n.actions.Idle;
    if (!target) return;
    target.reset().setEffectiveTimeScale(1).setEffectiveWeight(1).fadeIn(fade).play();
    if (prev && prev !== target) prev.fadeOut(fade);
    n.state = next;
  }

  getNearestNamedNPC(playerPos: THREE.Vector3): { id: NamedNPCId; label: string; dist: number } | null {
    let best: { id: NamedNPCId; label: string; dist: number } | null = null;
    for (const n of this.npcs) {
      if (n.def.role !== 'named' || !n.def.namedId) continue;
      const d = Math.hypot(playerPos.x - n.root.position.x, playerPos.z - n.root.position.z);
      if (d < 4.4 && (!best || d < best.dist)) {
        best = { id: n.def.namedId, label: n.def.label, dist: d };
      }
    }
    return best;
  }

  update(dt: number, playerPos: THREE.Vector3, talkingId: NamedNPCId | null): void {
    for (const n of this.npcs) {
      const dist = n.root.position.distanceTo(playerPos);
      // Distance-tiered animation updates for rock-solid 60 FPS @ 2560x1440!
      n.frameSkipCounter++;
      if (dist < 28) {
        n.mixer.update(dt);
      } else if (dist < 60) {
        if (n.frameSkipCounter % 2 === 0) n.mixer.update(dt * 2);
      } else if (n.frameSkipCounter % 4 === 0) {
        n.mixer.update(dt * 4);
      }

      // Smooth yaw turn
      let diff = n.targetYaw - n.root.rotation.y;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      n.root.rotation.y += diff * Math.min(1, dt * 4.2);

      if (n.def.role === 'named') {
        if (talkingId === n.def.namedId || dist < 4.2) {
          n.targetYaw = Math.atan2(playerPos.x - n.root.position.x, playerPos.z - n.root.position.z);
          this.switchState(n, talkingId === n.def.namedId ? 'Talk' : 'Idle', 0.35);
        } else {
          n.targetYaw = n.def.rotY;
          this.switchState(n, n.def.namedId === 'master_lin' ? 'Interact' : 'Idle', 0.5);
        }
      } else if (n.def.role === 'worker') {
        n.moodTimer -= dt;
        if (n.moodTimer <= 0) {
          this.switchState(n, n.state === 'Interact' ? 'Pray' : 'Interact', 0.5);
          n.moodTimer = 4.5 + Math.random() * 3.0;
        }
      } else if (n.def.role === 'talk') {
        n.moodTimer -= dt;
        if (n.moodTimer <= 0) {
          this.switchState(n, n.state === 'Talk' ? 'Idle' : 'Talk', 0.4);
          n.moodTimer = 3.5 + Math.random() * 3.5;
        }
      } else if (n.def.role === 'seated') {
        n.root.position.y = n.baseY;
      } else if (n.def.role === 'walker' && n.def.waypoints && n.def.waypoints.length > 1) {
        if (n.pauseTimer > 0) {
          n.pauseTimer -= dt;
          this.switchState(n, 'Idle', 0.4);
          continue;
        }
        if (dist < 1.65) {
          n.targetYaw = Math.atan2(playerPos.x - n.root.position.x, playerPos.z - n.root.position.z);
          this.switchState(n, 'Idle', 0.35);
          continue;
        }
        const wp = n.def.waypoints[n.wpIdx];
        const dx = wp[0] - n.root.position.x;
        const dz = wp[2] - n.root.position.z;
        const d = Math.hypot(dx, dz);
        if (d < 0.45) {
          n.wpIdx = (n.wpIdx + 1) % n.def.waypoints.length;
          n.pauseTimer = 1.6 + Math.random() * 3.2;
          this.switchState(n, 'Idle', 0.4);
        } else {
          let avX = 0, avZ = 0;
          for (const other of this.npcs) {
            if (other === n) continue;
            const odx = n.root.position.x - other.root.position.x;
            const odz = n.root.position.z - other.root.position.z;
            const od = Math.hypot(odx, odz);
            if (od > 0.01 && od < 1.15) {
              avX += (odx / od) * (1.15 - od) * 0.45;
              avZ += (odz / od) * (1.15 - od) * 0.45;
            }
          }
          const dirX = dx / d + avX;
          const dirZ = dz / d + avZ;
          const len = Math.hypot(dirX, dirZ) || 1;
          const spd = n.def.speed ?? 0.95;
          n.root.position.x += (dirX / len) * spd * dt;
          n.root.position.z += (dirZ / len) * spd * dt;
          n.root.position.y = wp[1];
          n.targetYaw = Math.atan2(dirX, dirZ);
          this.switchState(n, 'Walk', 0.4);
        }
      }
    }
  }
}
