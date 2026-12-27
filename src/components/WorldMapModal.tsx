import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Compass,
  Crosshair,
  MapPin,
  Navigation,
  Trash2,
  X,
  ZoomIn,
  ZoomOut,
  Lock,
} from 'lucide-react';
import type { ActiveScene } from '../game/types';
import {
  computeDistrictRoute,
  renderSceneGeometry,
  SCENE_MAPS,
  SCENE_ORDER,
  type MapLandmark,
  type MapNPCMeta,
} from '../data/mapData';
import type { RadarSnapshot } from './Minimap';

export interface WorldMapModalProps {
  snapshot: RadarSnapshot | null;
  unlockedScenes?: ActiveScene[];
  onClose: () => void;
  onSetCustomPin?: (pin: { scene: ActiveScene; x: number; z: number; label: string } | null) => void;
  onFastTravel?: (scene: ActiveScene) => void;
}

const SCENE_TAB_LABELS: Record<ActiveScene, string> = {
  district: '潮汐街区',
  cathedral: '圣光大教堂',
  apartment: '58F 公寓',
  substation: '三号变电站',
};

const NPC_COLORS: Record<string, string> = {
  master_lin: '#e89c52',
  barista_nora: '#e6a6b4',
  mechanic_kai: '#58c9c2',
  sister_serene: '#b8c4e8',
};

const MIN_ZOOM = 0.6;
const MAX_ZOOM = 3.5;

export function WorldMapModal({
  snapshot,
  unlockedScenes,
  onClose,
  onSetCustomPin,
  onFastTravel,
}: WorldMapModalProps) {
  const initialScene: ActiveScene = snapshot?.scene ?? 'district';
  const [viewScene, setViewScene] = useState<ActiveScene>(initialScene);
  const [zoom, setZoom] = useState(1.0);
  const [pan, setPan] = useState<{ x: number; z: number }>({ x: 0, z: 0 });
  const [localPin, setLocalPin] = useState<RadarSnapshot['customPin']>(snapshot?.customPin ?? null);
  const [hoverWorld, setHoverWorld] = useState<{ x: number; z: number } | null>(null);

  const canvasWrapRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const viewSizeRef = useRef<{ w: number; h: number }>({ w: 720, h: 520 });
  const dragRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    startPanX: number;
    startPanZ: number;
    moved: boolean;
  }>({ active: false, startX: 0, startY: 0, startPanX: 0, startPanZ: 0, moved: false });
  const cameraRef = useRef({ zoom: 1, panX: 0, panZ: 0 });
  const targetRef = useRef<{ zoom: number; panX: number; panZ: number } | null>(null);

  useEffect(() => {
    setLocalPin(snapshot?.customPin ?? null);
  }, [snapshot?.customPin]);

  const isSceneUnlocked = (s: ActiveScene): boolean => {
    if (unlockedScenes) return unlockedScenes.includes(s) || snapshot?.scene === s;
    if (s === 'substation') return Boolean(snapshot?.substationUnlocked || snapshot?.scene === 'substation');
    return true;
  };

  const visibleScenes = useMemo(() => {
    return SCENE_ORDER.filter((s) => {
      if (s === 'substation') return isSceneUnlocked('substation');
      return true;
    });
  }, [unlockedScenes, snapshot?.substationUnlocked, snapshot?.scene]);

  const mapData = SCENE_MAPS[viewScene];

  // Reset camera center whenever user switches scene tabs
  useEffect(() => {
    const cx = (mapData.bounds.minX + mapData.bounds.maxX) * 0.5;
    const cz = (mapData.bounds.minZ + mapData.bounds.maxZ) * 0.5;
    cameraRef.current = { zoom: 1, panX: cx, panZ: cz };
    targetRef.current = null;
    setZoom(1);
    setPan({ x: cx, z: cz });
  }, [viewScene, mapData]);

  // Close cleanly on M or Esc
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Escape' || e.code === 'KeyM') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onClose]);

  const getFitScale = (w: number, h: number) => {
    const bw = mapData.bounds.maxX - mapData.bounds.minX;
    const bh = mapData.bounds.maxZ - mapData.bounds.minZ;
    const sx = (w * mapData.defaultScalePad) / bw;
    const sz = (h * mapData.defaultScalePad) / bh;
    return Math.max(0.25, Math.min(sx, sz));
  };

  const screenToWorld = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, z: 0 };
    const rect = canvas.getBoundingClientRect();
    const sx = clientX - rect.left;
    const sy = clientY - rect.top;
    const fit = getFitScale(rect.width, rect.height);
    const scale = fit * cameraRef.current.zoom;
    return {
      x: cameraRef.current.panX + (sx - rect.width * 0.5) / scale,
      z: cameraRef.current.panZ + (sy - rect.height * 0.5) / scale,
    };
  };

  const focusPoint = (x: number, z: number, targetZoom = 1.65) => {
    const clampedZ = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, targetZoom));
    targetRef.current = { zoom: clampedZ, panX: x, panZ: z };
  };

  const clampZoom = (z: number) => Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, z));

  const adjustZoom = (deltaFactor: number) => {
    targetRef.current = null;
    const next = clampZoom(cameraRef.current.zoom * deltaFactor);
    cameraRef.current.zoom = next;
    setZoom(next);
  };

  const handleRecenter = () => {
    if (snapshot && snapshot.scene === viewScene) {
      focusPoint(snapshot.x, snapshot.z, 1.35);
    } else {
      const cx = (mapData.bounds.minX + mapData.bounds.maxX) * 0.5;
      const cz = (mapData.bounds.minZ + mapData.bounds.maxZ) * 0.5;
      focusPoint(cx, cz, 1.0);
    }
  };

  const handleClearPin = () => {
    setLocalPin(null);
    onSetCustomPin?.(null);
  };

  const pickPinLabel = (wx: number, wz: number): string => {
    let best: { name: string; d: number } | null = null;
    for (const lm of mapData.landmarks) {
      const d = Math.hypot(lm.x - wx, lm.z - wz);
      if (d < 4.5 && (!best || d < best.d)) best = { name: lm.shortLabel ?? lm.name, d };
    }
    for (const n of mapData.npcMetas) {
      const d = Math.hypot(n.x - wx, n.z - wz);
      if (d < 4.2 && (!best || d < best.d)) best = { name: n.name, d };
    }
    for (const b of mapData.buildings) {
      if (b.kind === 'facade' || b.kind === 'pillar' || !b.shortLabel) continue;
      if (wx >= b.x1 && wx <= b.x2 && wz >= b.z1 && wz <= b.z2) {
        return b.shortLabel;
      }
    }
    return best ? best.name : '自定义导航';
  };

  // Non-passive wheel listener for smooth cursor-anchored zoom
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      targetRef.current = null;
      const before = screenToWorld(e.clientX, e.clientY);
      const factor = e.deltaY < 0 ? 1.16 : 1 / 1.16;
      const nextZoom = clampZoom(cameraRef.current.zoom * factor);
      const rect = canvas.getBoundingClientRect();
      const fit = getFitScale(rect.width, rect.height);
      const nextScale = fit * nextZoom;
      const sx = e.clientX - rect.left;
      const sy = e.clientY - rect.top;
      const nextPanX = before.x - (sx - rect.width * 0.5) / nextScale;
      const nextPanZ = before.z - (sy - rect.height * 0.5) / nextScale;
      cameraRef.current = { zoom: nextZoom, panX: nextPanX, panZ: nextPanZ };
      setZoom(nextZoom);
      setPan({ x: nextPanX, z: nextPanZ });
    };
    canvas.addEventListener('wheel', onWheel, { passive: false });
    return () => canvas.removeEventListener('wheel', onWheel);
  }, [mapData]);

  // Continuous DPR-crisp canvas render loop (handles subtle pulse animations & smooth focus pans)
  useEffect(() => {
    const canvas = canvasRef.current;
    const wrap = canvasWrapRef.current;
    if (!canvas || !wrap) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const resize = () => {
      const rect = wrap.getBoundingClientRect();
      const w = Math.max(240, Math.round(rect.width));
      const h = Math.max(220, Math.round(rect.height));
      viewSizeRef.current = { w, h };
      const dpr = Math.max(2, Math.min(3, window.devicePixelRatio || 2));
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(wrap);

    const drawStar = (x: number, y: number, rOut: number, rIn: number, fill: string, stroke: string) => {
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const ang = (i * Math.PI) / 4 - Math.PI / 2;
        const r = i % 2 === 0 ? rOut : rIn;
        const px = x + Math.cos(ang) * r;
        const py = y + Math.sin(ang) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fillStyle = fill;
      ctx.fill();
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 1.6;
      ctx.stroke();
    };

    const drawBadgeText = (text: string, x: number, y: number, color: string) => {
      ctx.save();
      ctx.font = '600 11px "Microsoft YaHei", "Inter", system-ui, sans-serif';
      const w = ctx.measureText(text).width + 12;
      ctx.fillStyle = 'rgba(8, 12, 22, 0.86)';
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(x - w * 0.5, y - 9, w, 18, 9);
      ctx.fill();
      ctx.stroke();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = color;
      ctx.fillText(text, x, y + 0.5);
      ctx.restore();
    };

    let rafId = 0;
    const render = (nowMs: number) => {
      rafId = window.requestAnimationFrame(render);
      const t = nowMs * 0.001;
      const dpr = Math.max(2, Math.min(3, window.devicePixelRatio || 2));
      const { w, h } = viewSizeRef.current;

      // Smooth focus animation
      if (targetRef.current) {
        const tg = targetRef.current;
        const k = 0.16;
        cameraRef.current.zoom += (tg.zoom - cameraRef.current.zoom) * k;
        cameraRef.current.panX += (tg.panX - cameraRef.current.panX) * k;
        cameraRef.current.panZ += (tg.panZ - cameraRef.current.panZ) * k;
        if (
          Math.abs(tg.zoom - cameraRef.current.zoom) < 0.005 &&
          Math.abs(tg.panX - cameraRef.current.panX) < 0.05 &&
          Math.abs(tg.panZ - cameraRef.current.panZ) < 0.05
        ) {
          cameraRef.current = { ...tg };
          targetRef.current = null;
          setZoom(cameraRef.current.zoom);
          setPan({ x: cameraRef.current.panX, z: cameraRef.current.panZ });
        }
      }

      const fit = getFitScale(w, h);
      const scale = fit * cameraRef.current.zoom;
      const { panX, panZ } = cameraRef.current;

      const worldToScreen = (wx: number, wz: number) => ({
        x: w * 0.5 + (wx - panX) * scale,
        y: h * 0.5 + (wz - panZ) * scale,
      });

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = mapData.backdropColor;
      ctx.fillRect(0, 0, w, h);

      // Subtle background blueprint grid
      const gridWorldStep = mapData.id === 'apartment' ? 2 : 10;
      const startGX = Math.floor((panX - w / (2 * scale)) / gridWorldStep) * gridWorldStep;
      const endGX = panX + w / (2 * scale);
      const startGZ = Math.floor((panZ - h / (2 * scale)) / gridWorldStep) * gridWorldStep;
      const endGZ = panZ + h / (2 * scale);

      ctx.strokeStyle = 'rgba(130, 152, 198, 0.07)';
      ctx.lineWidth = 1;
      for (let gx = startGX; gx <= endGX; gx += gridWorldStep) {
        const sx = worldToScreen(gx, 0).x;
        ctx.beginPath();
        ctx.moveTo(sx, 0);
        ctx.lineTo(sx, h);
        ctx.stroke();
      }
      for (let gz = startGZ; gz <= endGZ; gz += gridWorldStep) {
        const sy = worldToScreen(0, gz).y;
        ctx.beginPath();
        ctx.moveTo(0, sy);
        ctx.lineTo(w, sy);
        ctx.stroke();
      }

      // === WORLD LAYER (North-UP) ===
      ctx.save();
      ctx.translate(w * 0.5, h * 0.5);
      ctx.scale(scale, scale);
      ctx.translate(-panX, -panZ);

      renderSceneGeometry(ctx, mapData, {
        pxPerMeter: scale,
        showLabels: true,
        labelScale: Math.max(0.88, Math.min(1.16, 0.92 + cameraRef.current.zoom * 0.1)),
        showOuterContext: true,
      });

      // Routes when viewing the player's current scene
      const isCurrentScene = Boolean(snapshot && snapshot.scene === viewScene);
      const obj = snapshot?.objective && snapshot.objective.scene === viewScene ? snapshot.objective : null;
      const pin = localPin && localPin.scene === viewScene ? localPin : null;

      const drawWorldRoute = (
        pts: Array<{ x: number; z: number }>,
        stroke: string,
        glow: string,
        dashed: boolean,
      ) => {
        if (pts.length < 2) return;
        ctx.save();
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(pts[0].x, pts[0].z);
        for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].z);
        ctx.strokeStyle = 'rgba(6, 10, 18, 0.72)';
        ctx.lineWidth = 6.2 / scale;
        ctx.stroke();
        ctx.strokeStyle = glow;
        ctx.lineWidth = 4.6 / scale;
        ctx.stroke();
        ctx.strokeStyle = stroke;
        ctx.lineWidth = 2.6 / scale;
        if (dashed) ctx.setLineDash([6 / scale, 5 / scale]);
        ctx.stroke();
        ctx.restore();
      };

      if (isCurrentScene && snapshot) {
        if (obj) {
          const pts =
            viewScene === 'district'
              ? computeDistrictRoute(snapshot.x, snapshot.z, obj.x, obj.z)
              : [
                  { x: snapshot.x, z: snapshot.z },
                  { x: obj.x, z: obj.z },
                ];
          drawWorldRoute(pts, obj.color ?? '#ffd278', 'rgba(255, 206, 108, 0.25)', false);
        }
        if (pin) {
          const pts =
            viewScene === 'district'
              ? computeDistrictRoute(snapshot.x, snapshot.z, pin.x, pin.z)
              : [
                  { x: snapshot.x, z: snapshot.z },
                  { x: pin.x, z: pin.z },
                ];
          drawWorldRoute(pts, '#63e2f5', 'rgba(99, 226, 245, 0.22)', true);
        }
        // Substation drones
        for (const d of snapshot.drones) {
          const fwdAngle = Math.atan2(-Math.cos(d.yaw), -Math.sin(d.yaw));
          const grad = ctx.createRadialGradient(d.x, d.z, 0.2, d.x, d.z, d.range);
          grad.addColorStop(0, d.alert ? 'rgba(255, 76, 68, 0.45)' : 'rgba(255, 114, 78, 0.34)');
          grad.addColorStop(1, 'rgba(255, 76, 68, 0.03)');
          ctx.beginPath();
          ctx.moveTo(d.x, d.z);
          ctx.arc(d.x, d.z, d.range, fwdAngle - d.halfAngle, fwdAngle + d.halfAngle);
          ctx.closePath();
          ctx.fillStyle = grad;
          ctx.fill();
        }
        // Subtle cars
        for (const car of snapshot.cars) {
          const ang = car.dir === 1 ? -Math.PI / 2 : car.dir === -1 ? Math.PI / 2 : car.dir;
          ctx.save();
          ctx.translate(car.x, car.z);
          ctx.rotate(ang);
          ctx.fillStyle = 'rgba(220, 226, 242, 0.85)';
          ctx.fillRect(-1.4, -0.75, 2.8, 1.5);
          ctx.restore();
        }
        // Subtle ambient citizens
        for (const npc of snapshot.npcs) {
          if (npc.named) continue;
          ctx.beginPath();
          ctx.arc(npc.x, npc.z, 2.2 / scale, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(202, 214, 238, 0.55)';
          ctx.fill();
        }
      }

      ctx.restore();
      // === END WORLD LAYER ===

      // === CRISP SCREEN-SPACE MARKERS ===
      // 1. Landmarks
      for (const lm of mapData.landmarks) {
        const p = worldToScreen(lm.x, lm.z);
        if (p.x < -30 || p.x > w + 30 || p.y < -30 || p.y > h + 30) continue;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 4.4, 0, Math.PI * 2);
        ctx.fillStyle = lm.color ?? '#f2ca82';
        ctx.fill();
        ctx.strokeStyle = '#070b14';
        ctx.lineWidth = 1.6;
        ctx.stroke();

        if (cameraRef.current.zoom >= (viewScene === 'district' ? 1.38 : 1.05)) {
          ctx.save();
          ctx.font = '500 10.5px "Microsoft YaHei", system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'top';
          ctx.lineWidth = 3;
          ctx.strokeStyle = 'rgba(7, 11, 20, 0.88)';
          const lbl = lm.shortLabel ?? lm.name;
          ctx.strokeText(lbl, p.x, p.y + 7);
          ctx.fillStyle = lm.color ?? '#f4e8d2';
          ctx.fillText(lbl, p.x, p.y + 7);
          ctx.restore();
        }
      }

      // 2. Named NPCs (live position if in current scene, else home anchor)
      for (const meta of mapData.npcMetas) {
        const live = isCurrentScene ? snapshot?.npcs.find((n) => n.id === meta.id) : undefined;
        const p = worldToScreen(live?.x ?? meta.x, live?.z ?? meta.z);
        if (live?.hasQuest) {
          ctx.beginPath();
          ctx.arc(p.x, p.y, 9.5 + Math.sin(t * 4) * 2, 0, Math.PI * 2);
          ctx.strokeStyle = 'rgba(248, 212, 128, 0.72)';
          ctx.lineWidth = 1.6;
          ctx.stroke();
        }
        ctx.beginPath();
        ctx.arc(p.x, p.y, 5.5, 0, Math.PI * 2);
        ctx.fillStyle = NPC_COLORS[meta.id] ?? meta.color;
        ctx.fill();
        ctx.strokeStyle = '#080c17';
        ctx.lineWidth = 1.8;
        ctx.stroke();
        drawBadgeText(meta.name, p.x, p.y - 16, '#f6efe4');
      }

      // 3. Objective star
      if (obj) {
        const p = worldToScreen(obj.x, obj.z);
        const pulse = 1 + Math.sin(t * 4.5) * 0.14;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 13 * pulse, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255, 198, 92, 0.22)';
        ctx.fill();
        drawStar(p.x, p.y, 8 * pulse, 3.4 * pulse, obj.color ?? '#ffd278', '#080c17');
        const shortObj = obj.label.length > 8 ? '当前目标' : obj.label;
        drawBadgeText(shortObj, p.x, p.y + 20, '#ffdfa0');
      }

      // 4. Custom cyan pin
      if (pin) {
        const p = worldToScreen(pin.x, pin.z);
        ctx.beginPath();
        ctx.arc(p.x, p.y, 11 + Math.sin(t * 3.8) * 1.8, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(99, 226, 245, 0.58)';
        ctx.lineWidth = 1.4;
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(p.x, p.y - 8);
        ctx.lineTo(p.x + 6.5, p.y);
        ctx.lineTo(p.x, p.y + 8);
        ctx.lineTo(p.x - 6.5, p.y);
        ctx.closePath();
        ctx.fillStyle = '#63e2f5';
        ctx.fill();
        ctx.strokeStyle = '#07101c';
        ctx.lineWidth = 1.6;
        ctx.stroke();
        drawBadgeText(pin.label, p.x, p.y - 18, '#a6f2ff');
      }

      // 5. Live Player position + camera heading cone (North-UP map -> rotated by -yaw!)
      if (isCurrentScene && snapshot) {
        const p = worldToScreen(snapshot.x, snapshot.z);
        const headingAng = Math.atan2(-Math.cos(snapshot.yaw), -Math.sin(snapshot.yaw));
        const grad = ctx.createRadialGradient(p.x, p.y, 2, p.x, p.y, 38);
        grad.addColorStop(0, 'rgba(255, 252, 240, 0.34)');
        grad.addColorStop(1, 'rgba(255, 252, 240, 0)');
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.arc(p.x, p.y, 38, headingAng - 0.5, headingAng + 0.5);
        ctx.closePath();
        ctx.fillStyle = grad;
        ctx.fill();

        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(headingAng + Math.PI * 0.5);
        ctx.beginPath();
        ctx.moveTo(0, -10);
        ctx.quadraticCurveTo(7.4, 2.5, 0, 7.2);
        ctx.quadraticCurveTo(-7.4, 2.5, 0, -10);
        ctx.closePath();
        ctx.fillStyle = '#ffffff';
        ctx.fill();
        ctx.strokeStyle = '#090d1a';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.restore();
      }

      // 6. Scale bar (bottom-left) & Compass rose (bottom-right)
      const niceMeters = scale > 18 ? 2 : scale > 8 ? 5 : 10;
      const barW = niceMeters * scale;
      ctx.save();
      ctx.fillStyle = 'rgba(8, 12, 22, 0.72)';
      ctx.beginPath();
      ctx.roundRect(14, h - 38, barW + 22, 24, 8);
      ctx.fill();
      ctx.strokeStyle = 'rgba(242, 212, 152, 0.7)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(24, h - 22);
      ctx.lineTo(24 + barW, h - 22);
      ctx.moveTo(24, h - 26);
      ctx.lineTo(24, h - 22);
      ctx.moveTo(24 + barW, h - 26);
      ctx.lineTo(24 + barW, h - 22);
      ctx.stroke();
      ctx.font = '500 10px "Inter", system-ui, sans-serif';
      ctx.fillStyle = '#e8dcc8';
      ctx.textAlign = 'center';
      ctx.fillText(`${niceMeters}m`, 24 + barW * 0.5, h - 28);
      ctx.restore();

      // Compass rose bottom-right
      const crx = w - 34;
      const cry = h - 34;
      ctx.save();
      ctx.beginPath();
      ctx.arc(crx, cry, 18, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(8, 12, 22, 0.78)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(240, 198, 130, 0.48)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(crx, cry - 12);
      ctx.lineTo(crx + 4, cry);
      ctx.lineTo(crx - 4, cry);
      ctx.closePath();
      ctx.fillStyle = '#f4c882';
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(crx, cry + 12);
      ctx.lineTo(crx + 3.2, cry);
      ctx.lineTo(crx - 3.2, cry);
      ctx.closePath();
      ctx.fillStyle = 'rgba(200, 210, 232, 0.36)';
      ctx.fill();
      ctx.font = '700 9.5px "Inter", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#fff6e4';
      ctx.fillText('N', crx, cry - 24);
      ctx.restore();
    };

    rafId = window.requestAnimationFrame(render);
    return () => {
      window.cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, [mapData, snapshot, viewScene, localPin]);

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.button !== 0) return;
    targetRef.current = null;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      startPanX: cameraRef.current.panX,
      startPanZ: cameraRef.current.panZ,
      moved: false,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const worldPt = screenToWorld(e.clientX, e.clientY);
    setHoverWorld(worldPt);
    if (!dragRef.current.active) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    if (Math.hypot(dx, dy) > 5) dragRef.current.moved = true;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const scale = getFitScale(rect.width, rect.height) * cameraRef.current.zoom;
    const nextPanX = dragRef.current.startPanX - dx / scale;
    const nextPanZ = dragRef.current.startPanZ - dy / scale;
    cameraRef.current.panX = nextPanX;
    cameraRef.current.panZ = nextPanZ;
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!dragRef.current.active) return;
    const wasDrag = dragRef.current.moved;
    dragRef.current.active = false;
    setPan({ x: cameraRef.current.panX, z: cameraRef.current.panZ });

    if (!wasDrag && e.button === 0) {
      const pt = screenToWorld(e.clientX, e.clientY);
      const pin = {
        scene: viewScene,
        x: Math.round(pt.x * 10) / 10,
        z: Math.round(pt.z * 10) / 10,
        label: pickPinLabel(pt.x, pt.z),
      };
      setLocalPin(pin);
      onSetCustomPin?.(pin);
    }
  };

  const handleContextMenu = (e: React.MouseEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    handleClearPin();
  };

  const objDist =
    snapshot && snapshot.objective && snapshot.objective.scene === snapshot.scene
      ? Math.round(Math.hypot(snapshot.objective.x - snapshot.x, snapshot.objective.z - snapshot.z))
      : null;
  const pinDist =
    snapshot && localPin && localPin.scene === snapshot.scene
      ? Math.round(Math.hypot(localPin.x - snapshot.x, localPin.z - snapshot.z))
      : null;

  const canFastTravel =
    Boolean(onFastTravel) && isSceneUnlocked(viewScene) && viewScene !== snapshot?.scene;

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 48,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'rgba(5, 8, 17, 0.72)',
        backdropFilter: 'blur(10px)',
      }}
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: 'min(1100px, 94vw)',
          height: 'min(700px, 88vh)',
          display: 'flex',
          flexDirection: 'column',
          borderRadius: 20,
          background: 'linear-gradient(165deg, rgba(13, 19, 34, 0.96) 0%, rgba(9, 13, 24, 0.98) 100%)',
          border: '1px solid rgba(240, 198, 130, 0.3)',
          boxShadow: '0 28px 80px rgba(0, 0, 0, 0.68)',
          color: '#f2e8da',
          overflow: 'hidden',
        }}
      >
        {/* Top Header */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '14px 20px',
            borderBottom: '1px solid rgba(255,255,255,0.08)',
            gap: 12,
            flexWrap: 'wrap',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <Compass size={20} color="#f2c882" />
            <div>
              <div style={{ fontSize: 10, letterSpacing: '0.26em', color: 'rgba(242, 200, 130, 0.72)' }}>
                EMBER CITY · WORLD ATLAS
              </div>
              <div style={{ fontSize: 17, letterSpacing: '0.08em', fontWeight: 500 }}>
                余烬之城 · 导览图
              </div>
            </div>
          </div>

          {/* Scene Tabs */}
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {visibleScenes.map((s) => {
              const active = viewScene === s;
              const isHere = snapshot?.scene === s;
              return (
                <button
                  key={s}
                  type="button"
                  onClick={() => setViewScene(s)}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 6,
                    padding: '6px 14px',
                    borderRadius: 999,
                    border: active
                      ? '1px solid rgba(242, 200, 130, 0.6)'
                      : '1px solid rgba(255,255,255,0.1)',
                    background: active ? 'rgba(242, 200, 130, 0.18)' : 'rgba(255,255,255,0.03)',
                    color: active ? '#ffefd2' : 'rgba(220, 226, 240, 0.72)',
                    fontSize: 12,
                    cursor: 'pointer',
                  }}
                >
                  {isHere && (
                    <span
                      style={{
                        width: 6,
                        height: 6,
                        borderRadius: '50%',
                        background: '#ffffff',
                        boxShadow: '0 0 6px rgba(255,255,255,0.8)',
                      }}
                    />
                  )}
                  <span>{SCENE_TAB_LABELS[s]}</span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="关闭地图"
            style={{
              width: 34,
              height: 34,
              borderRadius: '50%',
              border: '1px solid rgba(255,255,255,0.14)',
              background: 'rgba(255,255,255,0.05)',
              color: '#f2e8da',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
            }}
          >
            <X size={17} />
          </button>
        </div>

        {/* Main Body: Map Canvas + Side Legend */}
        <div style={{ flex: 1, display: 'flex', minHeight: 0 }}>
          {/* Interactive Map Canvas */}
          <div
            ref={canvasWrapRef}
            style={{
              position: 'relative',
              flex: 1,
              minWidth: 0,
              overflow: 'hidden',
              background: mapData.backdropColor,
              cursor: dragRef.current.active ? 'grabbing' : 'crosshair',
            }}
          >
            <canvas
              ref={canvasRef}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerLeave={() => {
                dragRef.current.active = false;
                setHoverWorld(null);
              }}
              onContextMenu={handleContextMenu}
              style={{ display: 'block', touchAction: 'none' }}
            />

            {/* Floating Map Controls */}
            <div
              style={{
                position: 'absolute',
                top: 14,
                left: 14,
                display: 'flex',
                flexDirection: 'column',
                gap: 6,
              }}
            >
              <MapToolBtn title="放大" onClick={() => adjustZoom(1.25)}>
                <ZoomIn size={15} />
              </MapToolBtn>
              <MapToolBtn title="缩小" onClick={() => adjustZoom(0.8)}>
                <ZoomOut size={15} />
              </MapToolBtn>
              <MapToolBtn title="回到当前位置 / 居中" onClick={handleRecenter}>
                <Crosshair size={15} />
              </MapToolBtn>
              <div
                style={{
                  marginTop: 2,
                  textAlign: 'center',
                  fontSize: 10,
                  color: 'rgba(220, 226, 240, 0.72)',
                  background: 'rgba(8, 12, 22, 0.78)',
                  borderRadius: 6,
                  padding: '2px 4px',
                }}
              >
                {Math.round(zoom * 100)}%
              </div>
            </div>

            {/* Subtle Coordinate Readout */}
            {hoverWorld && (
              <div
                style={{
                  position: 'absolute',
                  top: 14,
                  right: 14,
                  fontSize: 10.5,
                  color: 'rgba(218, 224, 240, 0.7)',
                  background: 'rgba(8, 12, 22, 0.76)',
                  border: '1px solid rgba(255,255,255,0.08)',
                  borderRadius: 8,
                  padding: '4px 9px',
                  fontVariantNumeric: 'tabular-nums',
                  pointerEvents: 'none',
                }}
              >
                X {hoverWorld.x.toFixed(1)} · Z {hoverWorld.z.toFixed(1)}
              </div>
            )}
          </div>

          {/* Right Legend & Inspector Panel */}
          <div
            style={{
              width: 274,
              flexShrink: 0,
              borderLeft: '1px solid rgba(255,255,255,0.08)',
              background: 'rgba(10, 14, 26, 0.86)',
              display: 'flex',
              flexDirection: 'column',
              overflowY: 'auto',
              padding: '16px',
              gap: 14,
            }}
          >
            {/* Scene Summary & Fast Travel */}
            <div>
              <div style={{ fontSize: 10, letterSpacing: '0.2em', color: 'rgba(242, 200, 130, 0.72)' }}>
                {mapData.subtitle}
              </div>
              <div style={{ fontSize: 18, fontWeight: 500, marginTop: 2 }}>{mapData.name}</div>
              {snapshot?.scene === viewScene && (
                <div style={{ fontSize: 11.5, color: 'rgba(182, 228, 222, 0.86)', marginTop: 4 }}>
                  当前所在 · {snapshot.zoneLabel}
                </div>
              )}

              {onFastTravel && (
                <button
                  type="button"
                  disabled={!canFastTravel}
                  onClick={() => canFastTravel && onFastTravel(viewScene)}
                  style={{
                    marginTop: 10,
                    width: '100%',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 6,
                    padding: '8px 12px',
                    borderRadius: 10,
                    border: canFastTravel
                      ? '1px solid rgba(242, 200, 130, 0.58)'
                      : '1px solid rgba(255,255,255,0.08)',
                    background: canFastTravel
                      ? 'rgba(242, 200, 130, 0.16)'
                      : 'rgba(255,255,255,0.03)',
                    color: canFastTravel ? '#ffefd2' : 'rgba(200, 208, 224, 0.42)',
                    fontSize: 12,
                    fontWeight: 500,
                    cursor: canFastTravel ? 'pointer' : 'default',
                  }}
                >
                  {isSceneUnlocked(viewScene) ? <Navigation size={13} /> : <Lock size={13} />}
                  <span>
                    {viewScene === snapshot?.scene
                      ? '当前所在区域'
                      : isSceneUnlocked(viewScene)
                        ? `快速前往 · ${SCENE_TAB_LABELS[viewScene]}`
                        : '区域尚未解锁'}
                  </span>
                </button>
              )}
            </div>

            {/* Active Objective & Custom Pin status */}
            {(snapshot?.objective || localPin) && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {snapshot?.objective && (
                  <div
                    onClick={() => {
                      if (snapshot.objective!.scene !== viewScene) {
                        setViewScene(snapshot.objective!.scene);
                      } else {
                        focusPoint(snapshot.objective!.x, snapshot.objective!.z, 1.55);
                      }
                    }}
                    style={{
                      padding: '9px 11px',
                      borderRadius: 10,
                      border: '1px solid rgba(244, 202, 128, 0.35)',
                      background: 'rgba(244, 202, 128, 0.08)',
                      cursor: 'pointer',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10.5, color: '#f2c882' }}>
                      <span>当前目标</span>
                      <span>
                        {snapshot.objective.scene === snapshot.scene && objDist !== null
                          ? `${objDist}m`
                          : SCENE_TAB_LABELS[snapshot.objective.scene]}
                      </span>
                    </div>
                    <div style={{ fontSize: 12, color: '#fff3dc', marginTop: 3, lineHeight: 1.45 }}>
                      {snapshot.objective.label}
                    </div>
                  </div>
                )}

                {localPin && (
                  <div
                    style={{
                      padding: '9px 11px',
                      borderRadius: 10,
                      border: '1px solid rgba(99, 226, 245, 0.35)',
                      background: 'rgba(99, 226, 245, 0.08)',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span
                        onClick={() => {
                          if (localPin.scene !== viewScene) setViewScene(localPin.scene);
                          else focusPoint(localPin.x, localPin.z, 1.65);
                        }}
                        style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 12, color: '#a8f2ff', cursor: 'pointer' }}
                      >
                        <MapPin size={12} />
                        {localPin.label}
                        {localPin.scene === snapshot?.scene && pinDist !== null ? ` · ${pinDist}m` : ''}
                      </span>
                      <button
                        type="button"
                        onClick={handleClearPin}
                        title="清除标记"
                        style={{
                          background: 'transparent',
                          border: 'none',
                          color: 'rgba(180, 232, 245, 0.72)',
                          cursor: 'pointer',
                          padding: 2,
                        }}
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Named NPCs */}
            {mapData.npcMetas.length > 0 && (
              <div>
                <div style={{ fontSize: 10.5, letterSpacing: '0.16em', color: 'rgba(220, 226, 240, 0.56)', marginBottom: 8 }}>
                  重要人物
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
                  {mapData.npcMetas.map((npc: MapNPCMeta) => {
                    const live = snapshot?.scene === viewScene
                      ? snapshot.npcs.find((n) => n.id === npc.id)
                      : undefined;
                    return (
                      <div
                        key={npc.id}
                        onClick={() => focusPoint(live?.x ?? npc.x, live?.z ?? npc.z, 1.85)}
                        style={{
                          padding: '8px 10px',
                          borderRadius: 10,
                          border: '1px solid rgba(255,255,255,0.07)',
                          background: 'rgba(255,255,255,0.03)',
                          cursor: 'pointer',
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                          <span
                            style={{
                              width: 8,
                              height: 8,
                              borderRadius: '50%',
                              background: NPC_COLORS[npc.id] ?? npc.color,
                              flexShrink: 0,
                            }}
                          />
                          <span style={{ fontSize: 12.5, fontWeight: 500 }}>{npc.name}</span>
                          {live?.hasQuest && (
                            <span
                              style={{
                                marginLeft: 'auto',
                                fontSize: 9.5,
                                padding: '1px 6px',
                                borderRadius: 99,
                                background: 'rgba(244, 202, 128, 0.2)',
                                color: '#f6d08f',
                              }}
                            >
                              委托
                            </span>
                          )}
                        </div>
                        <div style={{ fontSize: 10.5, color: 'rgba(220, 224, 238, 0.56)', marginTop: 2 }}>
                          {npc.role}
                        </div>
                        <div style={{ fontSize: 11, color: 'rgba(228, 226, 220, 0.78)', marginTop: 4, lineHeight: 1.45 }}>
                          {npc.bio}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Landmarks */}
            <div>
              <div style={{ fontSize: 10.5, letterSpacing: '0.16em', color: 'rgba(220, 226, 240, 0.56)', marginBottom: 8 }}>
                地标与商铺
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                {mapData.landmarks.map((lm: MapLandmark) => (
                  <button
                    key={lm.id}
                    type="button"
                    onClick={() => focusPoint(lm.x, lm.z, 1.8)}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 8,
                      padding: '5px 8px',
                      borderRadius: 8,
                      border: 'none',
                      background: 'rgba(255,255,255,0.025)',
                      color: 'rgba(232, 228, 220, 0.88)',
                      fontSize: 11.5,
                      cursor: 'pointer',
                      textAlign: 'left',
                    }}
                  >
                    <span
                      style={{
                        width: 7,
                        height: 7,
                        borderRadius: '50%',
                        background: lm.color ?? '#f2c882',
                        flexShrink: 0,
                      }}
                    />
                    <span>{lm.name}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Compact Symbol Legend */}
            <div
              style={{
                marginTop: 'auto',
                paddingTop: 10,
                borderTop: '1px solid rgba(255,255,255,0.07)',
                display: 'grid',
                gridTemplateColumns: '1fr 1fr',
                gap: '6px 8px',
                fontSize: 10.5,
                color: 'rgba(210, 218, 234, 0.72)',
              }}
            >
              <LegendDot color="#ffffff" label="当前位置" />
              <LegendDot color="#ffd278" label="任务目标" />
              <LegendDot color="#63e2f5" label="自定义导航" />
              <LegendDot color="#efb060" label="可入商铺" square />
              <LegendDot color="#4ec6e8" label="玻璃天桥" square />
              <LegendDot color="#ff6e5a" label="脉冲警戒" />
            </div>
          </div>
        </div>

        {/* Bottom Hotkey Bar */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '8px 20px',
            borderTop: '1px solid rgba(255,255,255,0.08)',
            background: 'rgba(7, 10, 20, 0.92)',
            fontSize: 11,
            color: 'rgba(212, 220, 236, 0.68)',
          }}
        >
          <span>滚轮缩放 · 拖动平移 · 点击标记导航 · 右键清除标记 · M / Esc 关闭</span>
          <span style={{ color: 'rgba(242, 200, 130, 0.7)', fontVariantNumeric: 'tabular-nums' }}>
            中心 ({pan.x.toFixed(0)}, {pan.z.toFixed(0)})
          </span>
        </div>
      </div>
    </div>
  );
}

function MapToolBtn({
  children,
  onClick,
  title,
}: {
  children: React.ReactNode;
  onClick: () => void;
  title: string;
}) {
  return (
    <button
      type="button"
      title={title}
      onClick={onClick}
      style={{
        width: 32,
        height: 32,
        borderRadius: 9,
        border: '1px solid rgba(255,255,255,0.14)',
        background: 'rgba(8, 12, 22, 0.84)',
        color: '#f2e8da',
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        cursor: 'pointer',
        backdropFilter: 'blur(8px)',
      }}
    >
      {children}
    </button>
  );
}

function LegendDot({ color, label, square }: { color: string; label: string; square?: boolean }) {
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
      <span
        style={{
          width: 7,
          height: 7,
          borderRadius: square ? 2 : '50%',
          background: color,
          flexShrink: 0,
        }}
      />
      <span>{label}</span>
    </span>
  );
}
