import * as THREE from 'three/webgpu';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';

export type NPCAnimState = 'Idle' | 'Walk' | 'Sit' | 'Talk' | 'Pray' | 'Interact';

export interface NPCMeta {
  id: string;
  name: string;
  model: string;
  role: 'sister' | 'caretaker' | 'seated' | 'walker' | 'candle' | 'plaza_talk' | 'plaza_walker';
  pos: [number, number, number];
  rotY: number;
  waypoints?: Array<[number, number, number]>;
  seatIndex?: number;
  speed?: number;
}

interface ActiveNPC {
  meta: NPCMeta;
  root: THREE.Object3D;
  mixer: THREE.AnimationMixer;
  actions: Partial<Record<NPCAnimState, THREE.AnimationAction>>;
  currentState: NPCAnimState;
  wpIndex: number;
  pauseTimer: number;
  behaviorTimer: number;
  targetYaw: number;
  baseY: number;
}

/**
 * Manages 10 cohesive stylized CC0 humanoid NPCs (Quaternius rigged + UAL animations):
 * - Sister Serene (important interactive keeper by the Sanctuary stairs)
 * - Caretaker walking the nave & side aisles
 * - 3 seated praying/contemplating citizens occupying pews
 * - 1 visitor lighting votive candles
 * - 2 slowly strolling visitors inside the cathedral
 * - 2 citizens conversing quietly on the twilight plaza
 */
export class CathedralNPCManager {
  public readonly group = new THREE.Group();
  private npcs: ActiveNPC[] = [];
  private occupiedSeats = new Set<number>();

  async load(
    loader: GLTFLoader,
    pewSeats: Array<{ pos: number[]; eyePos: number[]; side: string }>,
    sisterPos: [number, number, number],
    caretakerWps: Array<[number, number, number]>,
    visitorWps: Array<[number, number, number]>,
    plazaWalkers: Array<[number, number, number]>,
    plazaTalkPair: Array<{ pos: [number, number, number]; rotY: number }>,
    candleSpot: { pos: [number, number, number]; rotY: number },
  ): Promise<void> {
    this.group.name = 'Cathedral_NPCs';

    const modelFiles = [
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
      modelFiles.map(async (f) => {
        try {
          const g = await loader.loadAsync(`/models/npc/animated/${f}`);
          cache.set(f, { scene: g.scene, animations: g.animations });
        } catch (err) {
          console.warn(`NPC model failed: ${f}`, err);
        }
      }),
    );

    // Pick 3 distinct pews spread across left/right sides for seated citizens!
    const seatIndices = [4, 19, 34].filter((idx) => idx < pewSeats.length);
    seatIndices.forEach((i) => this.occupiedSeats.add(i));

    const defs: NPCMeta[] = [
      {
        id: 'sister_serene',
        name: '守灯人 · 瑟琳',
        model: 'sister_serene.glb',
        role: 'sister',
        pos: sisterPos,
        rotY: -0.35,
      },
      {
        id: 'caretaker',
        name: '司事',
        model: 'caretaker.glb',
        role: 'caretaker',
        pos: caretakerWps[0],
        rotY: Math.PI,
        waypoints: caretakerWps,
        speed: 0.72,
      },
      {
        id: 'visitor_a',
        name: '访客',
        model: 'visitor_woman_a.glb',
        role: 'walker',
        pos: visitorWps[0],
        rotY: Math.PI,
        waypoints: visitorWps,
        speed: 0.62,
      },
      {
        id: 'visitor_b',
        name: '访客',
        model: 'visitor_man_b.glb',
        role: 'walker',
        pos: visitorWps[2],
        rotY: 0.0,
        waypoints: [...visitorWps.slice(2), ...visitorWps.slice(0, 2)],
        speed: 0.58,
      },
      {
        id: 'candle_visitor',
        name: '点烛者',
        model: 'visitor_woman_b.glb',
        role: 'candle',
        pos: candleSpot.pos,
        rotY: candleSpot.rotY,
      },
      ...seatIndices.map((sIdx, k) => ({
        id: `seated_${k}`,
        name: '静坐市民',
        model: k === 0 ? 'visitor_man_a.glb' : k === 1 ? 'visitor_woman_c.glb' : 'visitor_man_b.glb',
        role: 'seated' as const,
        pos: [pewSeats[sIdx].pos[0], pewSeats[sIdx].pos[1] - 0.52, pewSeats[sIdx].pos[2] + 0.06] as [number, number, number],
        rotY: Math.PI, // face toward Apse (-Z)
        seatIndex: sIdx,
      })),
      {
        id: 'plaza_talk_0',
        name: '交谈市民',
        model: 'visitor_woman_c.glb',
        role: 'plaza_talk',
        pos: plazaTalkPair[0].pos,
        rotY: plazaTalkPair[0].rotY,
      },
      {
        id: 'plaza_talk_1',
        name: '交谈市民',
        model: 'visitor_man_a.glb',
        role: 'plaza_talk',
        pos: plazaTalkPair[1].pos,
        rotY: plazaTalkPair[1].rotY,
      },
      {
        id: 'plaza_walker',
        name: '广场旅人',
        model: 'visitor_woman_a.glb',
        role: 'plaza_walker',
        pos: plazaWalkers[0],
        rotY: 0,
        waypoints: plazaWalkers,
        speed: 0.78,
      },
    ];

    defs.forEach((def, idx) => {
      const src = cache.get(def.model);
      if (!src) return;
      const cloned = SkeletonUtils.clone(src.scene);

      // Normalize height naturally (~1.72m average with subtle individuality!)
      cloned.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(cloned);
      const sz = new THREE.Vector3();
      box.getSize(sz);
      const desiredH = def.role === 'sister' ? 1.68 : 1.66 + (idx % 3) * 0.05;
      if (sz.y > 0.2) cloned.scale.setScalar(desiredH / sz.y);

      // Soften PBR sheen so stylized clothes look like wool/linen, never plastic!
      cloned.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (mesh.isMesh) {
          mesh.castShadow = true;
          mesh.receiveShadow = true;
          const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          mats.forEach((m) => {
            const sm = m as THREE.MeshStandardMaterial;
            if (sm && typeof sm.roughness === 'number') {
              sm.roughness = Math.max(0.72, sm.roughness);
              sm.metalness = Math.min(0.15, sm.metalness || 0);
            }
          });
        }
      });

      const wrapper = new THREE.Group();
      wrapper.add(cloned);
      wrapper.position.set(...def.pos);
      wrapper.rotation.y = def.rotY;

      const mixer = new THREE.AnimationMixer(cloned);
      const actions: Partial<Record<NPCAnimState, THREE.AnimationAction>> = {};
      for (const clip of src.animations) {
        const key = clip.name as NPCAnimState;
        if (['Idle', 'Walk', 'Sit', 'Talk', 'Pray', 'Interact'].includes(key)) {
          actions[key] = mixer.clipAction(clip);
        }
      }

      // Initial pose per role, staggered time so NO two NPCs move in sync!
      let initState: NPCAnimState = 'Idle';
      if (def.role === 'seated') initState = 'Sit';
      else if (def.role === 'caretaker' || def.role === 'walker' || def.role === 'plaza_walker') initState = 'Walk';
      else if (def.role === 'plaza_talk') initState = idx % 2 === 0 ? 'Talk' : 'Idle';
      else if (def.role === 'candle') initState = 'Interact';
      else if (def.role === 'sister') initState = 'Idle';

      const startAction = actions[initState] || actions.Idle;
      if (startAction) {
        startAction.play();
        startAction.time = (idx * 0.73) % Math.max(0.5, startAction.getClip().duration);
      }

      this.group.add(wrapper);
      this.npcs.push({
        meta: def,
        root: wrapper,
        mixer,
        actions,
        currentState: initState,
        wpIndex: 1,
        pauseTimer: 1.5 + (idx % 4) * 1.4,
        behaviorTimer: 3.0 + (idx % 3) * 2.5,
        targetYaw: def.rotY,
        baseY: def.pos[1],
      });
    });
  }

  private switchState(npc: ActiveNPC, next: NPCAnimState, fade = 0.45): void {
    if (npc.currentState === next) return;
    const prevAct = npc.actions[npc.currentState];
    const nextAct = npc.actions[next] || npc.actions.Idle;
    if (!nextAct) return;
    nextAct.reset().setEffectiveTimeScale(1).setEffectiveWeight(1).fadeIn(fade).play();
    if (prevAct && prevAct !== nextAct) prevAct.fadeOut(fade);
    npc.currentState = next;
  }

  isSeatOccupied(seatIndex: number): boolean {
    return this.occupiedSeats.has(seatIndex);
  }

  getSisterPosition(): THREE.Vector3 {
    const s = this.npcs.find((n) => n.meta.role === 'sister');
    return s ? s.root.position.clone() : new THREE.Vector3(3.6, 1.4, -42.2);
  }

  update(dt: number, playerPos: THREE.Vector3, talkingToSister: boolean): void {
    for (const npc of this.npcs) {
      // Gentle distance-based mixer update rate (perf optimization!)
      const dist = npc.root.position.distanceTo(playerPos);
      if (dist < 65) npc.mixer.update(dt);

      // Smooth yaw rotation
      let diff = npc.targetYaw - npc.root.rotation.y;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      npc.root.rotation.y += diff * Math.min(1, dt * 3.8);

      if (npc.meta.role === 'sister') {
        if (talkingToSister || dist < 4.5) {
          npc.targetYaw = Math.atan2(playerPos.x - npc.root.position.x, playerPos.z - npc.root.position.z);
          this.switchState(npc, talkingToSister ? 'Talk' : 'Idle', 0.35);
        } else {
          npc.targetYaw = -0.35;
          this.switchState(npc, 'Idle', 0.45);
        }
      } else if (npc.meta.role === 'candle') {
        npc.behaviorTimer -= dt;
        if (npc.behaviorTimer <= 0) {
          const cycle: NPCAnimState[] = ['Interact', 'Pray', 'Idle'];
          const next = cycle[(cycle.indexOf(npc.currentState) + 1) % cycle.length];
          this.switchState(npc, next, 0.55);
          npc.behaviorTimer = next === 'Pray' ? 8.5 : next === 'Interact' ? 4.2 : 3.5;
        }
      } else if (npc.meta.role === 'plaza_talk') {
        npc.behaviorTimer -= dt;
        if (npc.behaviorTimer <= 0) {
          this.switchState(npc, npc.currentState === 'Talk' ? 'Idle' : 'Talk', 0.45);
          npc.behaviorTimer = 4.5 + Math.random() * 3.5;
        }
      } else if (npc.meta.role === 'seated') {
        // Seated NPC stays firmly anchored at pew cushion height, subtle breathing phase
        npc.root.position.y = npc.baseY;
      } else if (npc.meta.waypoints && npc.meta.waypoints.length > 1) {
        if (npc.pauseTimer > 0) {
          npc.pauseTimer -= dt;
          this.switchState(npc, 'Idle', 0.4);
          continue;
        }
        // Gentle stop if player steps directly in front!
        if (dist < 1.55) {
          npc.targetYaw = Math.atan2(playerPos.x - npc.root.position.x, playerPos.z - npc.root.position.z);
          this.switchState(npc, 'Idle', 0.35);
          continue;
        }
        const wp = npc.meta.waypoints[npc.wpIndex];
        const dx = wp[0] - npc.root.position.x;
        const dz = wp[2] - npc.root.position.z;
        const d = Math.hypot(dx, dz);
        if (d < 0.38) {
          npc.wpIndex = (npc.wpIndex + 1) % npc.meta.waypoints.length;
          npc.pauseTimer = 3.2 + Math.random() * 3.8;
          this.switchState(npc, 'Idle', 0.45);
        } else {
          const spd = npc.meta.speed ?? 0.68;
          // Mild lateral avoidance from other NPCs
          let avX = 0, avZ = 0;
          for (const other of this.npcs) {
            if (other === npc) continue;
            const odx = npc.root.position.x - other.root.position.x;
            const odz = npc.root.position.z - other.root.position.z;
            const od = Math.hypot(odx, odz);
            if (od > 0.01 && od < 1.15) {
              avX += (odx / od) * (1.15 - od) * 0.4;
              avZ += (odz / od) * (1.15 - od) * 0.4;
            }
          }
          const dirX = dx / d + avX;
          const dirZ = dz / d + avZ;
          const len = Math.hypot(dirX, dirZ) || 1;
          npc.root.position.x += (dirX / len) * spd * dt;
          npc.root.position.z += (dirZ / len) * spd * dt;
          npc.root.position.y = wp[1];
          npc.targetYaw = Math.atan2(dirX, dirZ);
          this.switchState(npc, 'Walk', 0.4);
        }
      }
    }
  }
}
