import React, { useEffect, useRef, useState } from 'react';
import type { ActiveScene } from '../game/types';
import { computeDistrictRoute, renderSceneGeometry, SCENE_MAPS } from '../data/mapData';

export interface RadarNPC {
  id: string;
  label: string;
  x: number;
  z: number;
  named: boolean;
  hasQuest?: boolean;
}

export interface RadarCar {
  x: number;
  z: number;
  dir: number;
}

export interface RadarDrone {
  x: number;
  z: number;
  yaw: number;
  range: number;
  halfAngle: number;
  alert: boolean;
}

export interface RadarSnapshot {
  scene: ActiveScene;
  x: number;
  z: number;
  yaw: number;
  zoneLabel: string;
  npcs: RadarNPC[];
  cars: RadarCar[];
  drones: RadarDrone[];
  objective: { scene: ActiveScene; x: number; z: number; label: string; color?: string } | null;
  customPin: { scene: ActiveScene; x: number; z: number; label: string } | null;
  substationUnlocked?: boolean;
  skywalkUnlocked?: boolean;
}

export interface MinimapProps {
  getSnapshot: () => RadarSnapshot | null;
  onOpenMap: () => void;
  size?: number;
}

const NPC_COLORS: Record<string, string> = {
  master_lin: '#e89c52',
  barista_nora: '#e6a6b4',
  mechanic_kai: '#58c9c2',
  sister_serene: '#b8c4e8',
};

const DEFAULT_SIZE = 184;

/**
 * GTA Vice City–inspired circular rotating radar minimap.
 * Runs fully inside requestAnimationFrame on a high-DPR 2D canvas with ZERO React re-renders per frame.
 */
export function Minimap({ getSnapshot, onOpenMap, size = DEFAULT_SIZE }: MinimapProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const zoneTextRef = useRef<HTMLSpanElement | null>(null);
  const getSnapshotRef = useRef(getSnapshot);
  const lastZoneRef = useRef('');
  const [hovered, setHovered] = useState(false);

  useEffect(() => {
    getSnapshotRef.current = getSnapshot;
  }, [getSnapshot]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Extra padding outside the circle bezel so the orbiting "N" badge is never clipped
    const outerPad = 14;
    const totalCss = size + outerPad * 2;
    const dpr = Math.max(2, Math.min(3, window.devicePixelRatio || 2));
    canvas.width = Math.round(totalCss * dpr);
    canvas.height = Math.round(totalCss * dpr);
    canvas.style.width = `${totalCss}px`;
    canvas.style.height = `${totalCss}px`;

    const cx = totalCss * 0.5;
    const cy = totalCss * 0.5;
    const radius = size * 0.5;
    const innerR = radius - 5;
    const clampR = innerR - 9;

    let rafId = 0;

    const drawStar = (
      x: number,
      y: number,
      outerR: number,
      innerStarR: number,
      fill: string,
      stroke: string,
    ) => {
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const ang = (i * Math.PI) / 4 - Math.PI / 2;
        const r = i % 2 === 0 ? outerR : innerStarR;
        const px = x + Math.cos(ang) * r;
        const py = y + Math.sin(ang) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fillStyle = fill;
      ctx.fill();
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 1.4;
      ctx.stroke();
    };

    const drawDiamond = (x: number, y: number, r: number, fill: string, stroke: string) => {
      ctx.beginPath();
      ctx.moveTo(x, y - r);
      ctx.lineTo(x + r * 0.85, y);
      ctx.lineTo(x, y + r);
      ctx.lineTo(x - r * 0.85, y);
      ctx.closePath();
      ctx.fillStyle = fill;
      ctx.fill();
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 1.4;
      ctx.stroke();
    };

    const worldToRadar = (
      wx: number,
      wz: number,
      px: number,
      pz: number,
      yaw: number,
      scale: number,
    ) => {
      const dx = wx - px;
      const dz = wz - pz;
      const cosY = Math.cos(yaw);
      const sinY = Math.sin(yaw);
      // Matches Three.js forward (-sin(yaw), -cos(yaw)) = radar UP (0, -1)
      return {
        sx: (dx * cosY - dz * sinY) * scale,
        sy: (dx * sinY + dz * cosY) * scale,
      };
    };

    const drawRoute = (
      pts: Array<{ x: number; z: number }>,
      color: string,
      glow: string,
      scale: number,
      dash: number[] | null,
    ) => {
      if (pts.length < 2) return;
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].z);
      for (let i = 1; i < pts.length; i++) {
        ctx.lineTo(pts[i].x, pts[i].z);
      }
      // Subtle dark casing so route pops across both pale roads and dark blocks
      ctx.strokeStyle = 'rgba(8, 12, 22, 0.72)';
      ctx.lineWidth = 5.4 / scale;
      ctx.stroke();

      ctx.strokeStyle = glow;
      ctx.lineWidth = 4.2 / scale;
      ctx.stroke();

      ctx.strokeStyle = color;
      ctx.lineWidth = 2.6 / scale;
      if (dash) ctx.setLineDash(dash.map((v) => v / scale));
      ctx.stroke();
      ctx.restore();
    };

    const renderFrame = (nowMs: number) => {
      rafId = window.requestAnimationFrame(renderFrame);
      const snap = getSnapshotRef.current();
      const t = nowMs * 0.001;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, totalCss, totalCss);

      // Update bottom zone pill text directly in DOM (zero React re-renders!)
      if (snap && snap.zoneLabel !== lastZoneRef.current) {
        lastZoneRef.current = snap.zoneLabel;
        if (zoneTextRef.current) {
          zoneTextRef.current.textContent = snap.zoneLabel;
        }
      }

      // Outer shadow + circular obsidian housing
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.shadowColor = 'rgba(0, 0, 0, 0.62)';
      ctx.shadowBlur = 18;
      ctx.shadowOffsetY = 6;
      ctx.fillStyle = '#090d19';
      ctx.fill();
      ctx.restore();

      // Clip interior map disc
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, innerR, 0, Math.PI * 2);
      ctx.clip();

      const mapData = snap ? SCENE_MAPS[snap.scene] : SCENE_MAPS.district;
      ctx.fillStyle = mapData.backdropColor;
      ctx.fillRect(cx - innerR, cy - innerR, innerR * 2, innerR * 2);

      if (snap) {
        const viewMeters = mapData.minimapRadius;
        const scale = innerR / viewMeters;
        const yaw = snap.yaw;

        // Resolve objective anchor in current scene (cross-scene routes to appropriate exit door!)
        const activeObj = snap.objective
          ? snap.objective.scene === snap.scene
            ? {
                x: snap.objective.x,
                z: snap.objective.z,
                color: snap.objective.color ?? '#ffd278',
                crossScene: false,
              }
            : mapData.exitPortalForScene?.[snap.objective.scene]
              ? {
                  x: mapData.exitPortalForScene[snap.objective.scene]!.x,
                  z: mapData.exitPortalForScene[snap.objective.scene]!.z,
                  color: '#ffe4a8',
                  crossScene: true,
                }
              : null
          : null;

        const activePin =
          snap.customPin && snap.customPin.scene === snap.scene ? snap.customPin : null;

        // === WORLD-SPACE ROTATED LAYER ===
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(yaw);
        ctx.scale(scale, scale);
        ctx.translate(-snap.x, -snap.z);

        // 1. Base map geometry (roads, sidewalks, blocks, skywalk, pools, plaza, pillars)
        renderSceneGeometry(ctx, mapData, {
          pxPerMeter: scale,
          showLabels: false,
          showOuterContext: true,
        });

        // 2. GPS route lines
        if (activeObj) {
          const pts =
            snap.scene === 'district'
              ? computeDistrictRoute(snap.x, snap.z, activeObj.x, activeObj.z)
              : [
                  { x: snap.x, z: snap.z },
                  { x: activeObj.x, z: activeObj.z },
                ];
          drawRoute(pts, activeObj.color, 'rgba(255, 204, 108, 0.25)', scale, null);
        }

        if (activePin) {
          const pts =
            snap.scene === 'district'
              ? computeDistrictRoute(snap.x, snap.z, activePin.x, activePin.z)
              : [
                  { x: snap.x, z: snap.z },
                  { x: activePin.x, z: activePin.z },
                ];
          drawRoute(pts, '#63e2f5', 'rgba(84, 224, 245, 0.22)', scale, [5, 4]);
        }

        // 3. Substation drone radar sweep cones
        for (const d of snap.drones) {
          const fwdAngle = Math.atan2(-Math.cos(d.yaw), -Math.sin(d.yaw));
          const grad = ctx.createRadialGradient(d.x, d.z, 0.2, d.x, d.z, d.range);
          if (d.alert) {
            const pulse = 0.44 + Math.sin(t * 10) * 0.14;
            grad.addColorStop(0, `rgba(255, 78, 72, ${pulse})`);
            grad.addColorStop(1, 'rgba(255, 58, 58, 0.04)');
          } else {
            grad.addColorStop(0, 'rgba(255, 114, 78, 0.34)');
            grad.addColorStop(1, 'rgba(255, 88, 68, 0.03)');
          }
          ctx.beginPath();
          ctx.moveTo(d.x, d.z);
          ctx.arc(d.x, d.z, d.range, fwdAngle - d.halfAngle, fwdAngle + d.halfAngle);
          ctx.closePath();
          ctx.fillStyle = grad;
          ctx.fill();
          ctx.strokeStyle = d.alert ? 'rgba(255, 102, 92, 0.85)' : 'rgba(255, 146, 104, 0.48)';
          ctx.lineWidth = 1.0 / scale;
          ctx.stroke();

          ctx.beginPath();
          ctx.arc(d.x, d.z, 2.8 / scale, 0, Math.PI * 2);
          ctx.fillStyle = d.alert ? '#ff5c5c' : '#ff9a68';
          ctx.fill();
          ctx.strokeStyle = '#090d18';
          ctx.lineWidth = 1.2 / scale;
          ctx.stroke();
        }

        // 4. Subtle moving road cars
        for (const car of snap.cars) {
          const angle =
            car.dir === 1 ? -Math.PI / 2 : car.dir === -1 ? Math.PI / 2 : car.dir;
          ctx.save();
          ctx.translate(car.x, car.z);
          ctx.rotate(angle);
          ctx.fillStyle = 'rgba(22, 26, 38, 0.72)';
          ctx.fillRect(-1.7, -0.95, 3.4, 1.9);
          ctx.fillStyle = '#dde2f0';
          ctx.fillRect(-1.45, -0.75, 2.9, 1.5);
          // Warm headlight glint
          ctx.fillStyle = 'rgba(255, 236, 186, 0.9)';
          ctx.fillRect(1.15, -0.62, 0.35, 0.36);
          ctx.fillRect(1.15, 0.26, 0.35, 0.36);
          // Tail red glint
          ctx.fillStyle = 'rgba(255, 92, 74, 0.85)';
          ctx.fillRect(-1.5, -0.58, 0.28, 0.34);
          ctx.fillRect(-1.5, 0.24, 0.28, 0.34);
          ctx.restore();
        }

        // 5. NPC dots (subtle citizens first, then named NPCs on top)
        for (const npc of snap.npcs) {
          if (npc.named) continue;
          ctx.beginPath();
          ctx.arc(npc.x, npc.z, 2.0 / scale, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(204, 214, 238, 0.62)';
          ctx.fill();
        }

        for (const npc of snap.npcs) {
          if (!npc.named) continue;
          const col = NPC_COLORS[npc.id] ?? '#7ae0d8';
          if (npc.hasQuest) {
            const haloR = (5.4 + Math.sin(t * 4.2) * 1.4) / scale;
            ctx.beginPath();
            ctx.arc(npc.x, npc.z, haloR, 0, Math.PI * 2);
            ctx.strokeStyle = 'rgba(248, 212, 128, 0.72)';
            ctx.lineWidth = 1.4 / scale;
            ctx.stroke();
          }
          ctx.beginPath();
          ctx.arc(npc.x, npc.z, 3.6 / scale, 0, Math.PI * 2);
          ctx.fillStyle = col;
          ctx.fill();
          ctx.strokeStyle = '#090e1a';
          ctx.lineWidth = 1.4 / scale;
          ctx.stroke();
        }

        ctx.restore();
        // === END WORLD-SPACE LAYER ===

        // 6. Subtle forward vision cone behind player cursor
        const coneGrad = ctx.createRadialGradient(cx, cy, 2, cx, cy, innerR * 0.42);
        coneGrad.addColorStop(0, 'rgba(255, 248, 232, 0.16)');
        coneGrad.addColorStop(1, 'rgba(255, 248, 232, 0)');
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.arc(cx, cy, innerR * 0.42, -Math.PI * 0.5 - 0.48, -Math.PI * 0.5 + 0.48);
        ctx.closePath();
        ctx.fillStyle = coneGrad;
        ctx.fill();

        // 7. Objective marker (clamped cleanly to inner rim when outside zoom radius!)
        if (activeObj) {
          const p = worldToRadar(activeObj.x, activeObj.z, snap.x, snap.z, yaw, scale);
          const distPx = Math.hypot(p.sx, p.sy);
          const clamped = distPx > clampR;
          const mx = cx + (clamped ? (p.sx / distPx) * clampR : p.sx);
          const my = cy + (clamped ? (p.sy / distPx) * clampR : p.sy);
          const pulse = 1 + Math.sin(t * 4.5) * 0.14;

          ctx.beginPath();
          ctx.arc(mx, my, 8.5 * pulse, 0, Math.PI * 2);
          ctx.fillStyle = activeObj.crossScene
            ? 'rgba(248, 224, 152, 0.22)'
            : 'rgba(255, 198, 92, 0.28)';
          ctx.fill();

          if (clamped) {
            const ang = Math.atan2(p.sy, p.sx);
            ctx.save();
            ctx.translate(mx, my);
            ctx.rotate(ang);
            ctx.beginPath();
            ctx.moveTo(8, 0);
            ctx.lineTo(-4, -4.5);
            ctx.lineTo(-4, 4.5);
            ctx.closePath();
            ctx.fillStyle = activeObj.color;
            ctx.fill();
            ctx.strokeStyle = '#090d18';
            ctx.lineWidth = 1.2;
            ctx.stroke();
            ctx.restore();
          } else if (activeObj.crossScene) {
            drawDiamond(mx, my, 5.8 * pulse, '#fff0c4', '#090d18');
          } else {
            drawStar(mx, my, 6.4 * pulse, 2.7 * pulse, activeObj.color, '#0a0e1a');
          }
        }

        // 8. Custom cyan GPS pin (clamped cleanly to inner rim)
        if (activePin) {
          const p = worldToRadar(activePin.x, activePin.z, snap.x, snap.z, yaw, scale);
          const distPx = Math.hypot(p.sx, p.sy);
          const clamped = distPx > clampR;
          const mx = cx + (clamped ? (p.sx / distPx) * clampR : p.sx);
          const my = cy + (clamped ? (p.sy / distPx) * clampR : p.sy);
          ctx.beginPath();
          ctx.arc(mx, my, 7.2 + Math.sin(t * 3.8) * 1.4, 0, Math.PI * 2);
          ctx.strokeStyle = 'rgba(99, 226, 245, 0.55)';
          ctx.lineWidth = 1.2;
          ctx.stroke();
          drawDiamond(mx, my, 5.4, '#63e2f5', '#09111e');
        }
      }

      // 9. Crisp white GTA teardrop player arrow pointing straight UP
      ctx.save();
      ctx.translate(cx, cy);
      ctx.shadowColor = 'rgba(0, 0, 0, 0.65)';
      ctx.shadowBlur = 4;
      ctx.beginPath();
      ctx.moveTo(0, -8.8);
      ctx.quadraticCurveTo(6.6, 2.2, 0, 6.6);
      ctx.quadraticCurveTo(-6.6, 2.2, 0, -8.8);
      ctx.closePath();
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.strokeStyle = '#090d1a';
      ctx.lineWidth = 1.8;
      ctx.stroke();
      ctx.restore();

      // 10. Subtle glass rim vignette inside radar disc
      const vig = ctx.createRadialGradient(cx, cy, innerR * 0.62, cx, cy, innerR);
      vig.addColorStop(0, 'rgba(0,0,0,0)');
      vig.addColorStop(1, 'rgba(4, 7, 15, 0.52)');
      ctx.fillStyle = vig;
      ctx.fillRect(cx - innerR, cy - innerR, innerR * 2, innerR * 2);

      // Subtle compass ticks rotated with yaw
      const yawForTicks = snap ? snap.yaw : 0;
      for (let i = 0; i < 8; i++) {
        const ang = yawForTicks - Math.PI / 2 + (i * Math.PI) / 4;
        const isCard = i % 2 === 0;
        const rOut = innerR - 1;
        const rIn = innerR - (isCard ? 5.5 : 3.5);
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(ang) * rIn, cy + Math.sin(ang) * rIn);
        ctx.lineTo(cx + Math.cos(ang) * rOut, cy + Math.sin(ang) * rOut);
        ctx.strokeStyle = i === 0 ? 'rgba(255, 224, 158, 0.85)' : 'rgba(220, 228, 245, 0.25)';
        ctx.lineWidth = isCard ? 1.4 : 1;
        ctx.stroke();
      }

      ctx.restore(); // end interior clip

      // === Double obsidian + slate/gold bezel rings ===
      ctx.beginPath();
      ctx.arc(cx, cy, innerR + 0.5, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(240, 198, 130, 0.55)';
      ctx.lineWidth = 1.4;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(cx, cy, radius - 1.2, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(92, 108, 146, 0.65)';
      ctx.lineWidth = 2.6;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(4, 7, 14, 0.9)';
      ctx.lineWidth = 1;
      ctx.stroke();

      // === Orbiting bold GTA-style "N" north badge pinned to outer rim ===
      const yawForN = snap ? snap.yaw : 0;
      const nAngle = yawForN - Math.PI / 2;
      const nx = cx + Math.cos(nAngle) * (radius - 0.5);
      const ny = cy + Math.sin(nAngle) * (radius - 0.5);

      ctx.save();
      ctx.beginPath();
      ctx.arc(nx, ny, 9.5, 0, Math.PI * 2);
      ctx.fillStyle = '#070a12';
      ctx.fill();
      ctx.strokeStyle = 'rgba(244, 210, 148, 0.82)';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.font = '700 10.5px "Inter", "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#fff8ea';
      ctx.fillText('N', nx, ny + 0.4);
      ctx.restore();
    };

    rafId = window.requestAnimationFrame(renderFrame);
    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, [size]);

  return (
    <div
      style={{
        position: 'fixed',
        left: 20,
        bottom: 16,
        zIndex: 28,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        pointerEvents: 'auto',
        userSelect: 'none',
      }}
    >
      <div
        role="button"
        tabIndex={0}
        aria-label="打开完整导览地图"
        onClick={onOpenMap}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onOpenMap();
          }
        }}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        style={{
          cursor: 'pointer',
          borderRadius: '50%',
          transition: 'transform 160ms ease, filter 160ms ease',
          transform: hovered ? 'scale(1.03)' : 'scale(1)',
          filter: hovered ? 'drop-shadow(0 0 12px rgba(244, 202, 132, 0.34))' : 'none',
          lineHeight: 0,
        }}
      >
        <canvas
          ref={canvasRef}
          style={{ display: 'block', width: size + 28, height: size + 28 }}
        />
      </div>

      {/* Sleek bottom pill showing live zoneLabel + [M] 地图 */}
      <button
        type="button"
        onClick={onOpenMap}
        style={{
          marginTop: -6,
          display: 'inline-flex',
          alignItems: 'center',
          gap: 8,
          padding: '4px 12px',
          borderRadius: 999,
          border: '1px solid rgba(240, 198, 130, 0.38)',
          background: 'rgba(10, 14, 26, 0.88)',
          boxShadow: '0 6px 18px rgba(0, 0, 0, 0.45)',
          backdropFilter: 'blur(10px)',
          color: '#f2e8da',
          fontSize: 12.5,
          letterSpacing: '0.05em',
          cursor: 'pointer',
          whiteSpace: 'nowrap',
        }}
      >
        <span ref={zoneTextRef} style={{ fontWeight: 500 }}>
          潮汐街区
        </span>
        <span style={{ width: 1, height: 11, background: 'rgba(255,255,255,0.2)' }} />
        <span
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 4,
            color: '#f2c882',
            fontSize: 11.5,
          }}
        >
          <kbd
            style={{
              padding: '0 5px',
              borderRadius: 4,
              border: '1px solid rgba(242, 200, 130, 0.48)',
              background: 'rgba(242, 200, 130, 0.16)',
              fontFamily: 'inherit',
              fontSize: 11,
              lineHeight: '16px',
            }}
          >
            M
          </kbd>
          地图
        </span>
      </button>
    </div>
  );
}
