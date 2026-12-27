import React, { useEffect, useRef, useState } from 'react';
import { X, Search, ShieldAlert, ArrowDown } from 'lucide-react';

interface Props {
  alreadyInspected: boolean;
  onPeelTick: () => void;
  onRevealed: () => void;
  onClose: () => void;
  onOpenTerminal: () => void;
}

/**
 * Tactile hands-on evidence inspection for the torn 03:14 tamper seal tucked on the 58F desk.
 * Drag the slider (or hold Space / click button) to peel back the damp wax layer and uncover the stamp.
 */
export function SealInspectModal({
  alreadyInspected,
  onPeelTick,
  onRevealed,
  onClose,
  onOpenTerminal,
}: Props) {
  const [peel, setPeel] = useState(alreadyInspected ? 100 : 0);
  const [revealed, setRevealed] = useState(alreadyInspected);
  const lastTickRef = useRef(0);
  const holdingRef = useRef(false);

  const commitProgress = (nextVal: number) => {
    const clamped = Math.max(0, Math.min(100, Math.round(nextVal)));
    setPeel(clamped);
    if (clamped - lastTickRef.current >= 16 && clamped < 100) {
      lastTickRef.current = clamped;
      onPeelTick();
    }
    if (clamped >= 96 && !revealed) {
      setPeel(100);
      setRevealed(true);
      onRevealed();
    }
  };

  useEffect(() => {
    const id = window.setInterval(() => {
      if (holdingRef.current && !revealed) {
        setPeel((prev) => {
          const next = Math.min(100, prev + 8);
          if (next - lastTickRef.current >= 16 && next < 100) {
            lastTickRef.current = next;
            onPeelTick();
          }
          if (next >= 100) {
            setRevealed(true);
            onRevealed();
          }
          return next;
        });
      }
    }, 36);
    return () => window.clearInterval(id);
  }, [revealed, onPeelTick, onRevealed]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
        return;
      }
      if (e.code === 'Space' || e.code === 'ArrowRight') {
        e.preventDefault();
        e.stopPropagation();
        if (revealed) {
          onClose();
        } else {
          holdingRef.current = true;
          commitProgress(peel + 22);
        }
        return;
      }
      if (e.code === 'Enter' || e.code === 'KeyE') {
        if (revealed) {
          e.preventDefault();
          e.stopPropagation();
          onClose();
        }
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.code === 'ArrowRight') holdingRef.current = false;
    };
    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('keyup', onKeyUp, true);
    return () => {
      window.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('keyup', onKeyUp, true);
    };
  }, [peel, revealed, onClose]);

  const peelFrac = peel / 100;

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 47,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'rgba(6, 10, 20, 0.72)',
        backdropFilter: 'blur(9px)',
      }}
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: 'min(620px, 92vw)',
          padding: '24px 28px 26px',
          borderRadius: 20,
          background: 'linear-gradient(162deg, rgba(20, 24, 38, 0.96) 0%, rgba(11, 15, 26, 0.98) 100%)',
          border: revealed ? '1px solid rgba(110, 228, 214, 0.52)' : '1px solid rgba(244, 198, 126, 0.44)',
          boxShadow: '0 26px 70px rgba(0, 0, 0, 0.65)',
          color: '#f5ede2',
        }}
      >
        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div
              style={{
                width: 36,
                height: 36,
                borderRadius: 10,
                background: revealed ? 'rgba(110, 228, 214, 0.14)' : 'rgba(244, 198, 126, 0.14)',
                border: `1px solid ${revealed ? 'rgba(110, 228, 214, 0.45)' : 'rgba(244, 198, 126, 0.45)'}`,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              {revealed ? <ShieldAlert size={18} color="#82f0e6" /> : <Search size={18} color="#f5cf88" />}
            </div>
            <div>
              <div style={{ fontSize: 12, letterSpacing: '0.18em', color: revealed ? '#82f0e6' : '#f5cf88' }}>
                书桌证物 · 门缝塞入的防水封签
              </div>
              <div style={{ fontSize: 18, fontWeight: 500, marginTop: 1 }}>
                {revealed ? '已揭开夹层压印' : '撕开受潮的蜡封外层'}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭证物"
            style={{
              width: 36,
              height: 36,
              borderRadius: 999,
              border: '1px solid rgba(255,255,255,0.16)',
              background: 'rgba(255,255,255,0.06)',
              color: '#f2e8da',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
            }}
          >
            <X size={18} />
          </button>
        </div>

        {/* Physical Tag Visual */}
        <div
          style={{
            position: 'relative',
            height: 186,
            borderRadius: 14,
            overflow: 'hidden',
            background: 'linear-gradient(135deg, #2a2420 0%, #1c191a 100%)',
            border: '1px solid rgba(244, 202, 140, 0.28)',
            boxShadow: 'inset 0 2px 18px rgba(0,0,0,0.55)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            marginBottom: 16,
          }}
        >
          {/* Underlying revealed brass-stamped card */}
          <div
            style={{
              width: '88%',
              padding: '18px 22px',
              borderRadius: 10,
              background: 'linear-gradient(160deg, #ded1b8 0%, #c8b89b 100%)',
              color: '#221c16',
              boxShadow: '0 4px 16px rgba(0,0,0,0.35)',
              display: 'flex',
              flexDirection: 'column',
              gap: 6,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 12, fontWeight: 700, letterSpacing: '0.16em', color: '#6b3e24' }}>
              <span>港口声学组 · 夜班转运签</span>
              <span>编号 #0314</span>
            </div>
            <div style={{ fontSize: 28, fontWeight: 700, letterSpacing: '0.12em', color: '#1b1410', fontVariantNumeric: 'tabular-nums' }}>
              SUB-03 // 03:14
            </div>
            <div style={{ fontSize: 14.5, lineHeight: 1.5, color: '#3b241c', borderTop: '1px dashed rgba(60, 40, 28, 0.35)', paddingTop: 6 }}>
              手写备注：<strong style={{ color: '#8a261e' }}>封签若已破，勿交物业管处。先下楼找陆凯对质。</strong>
            </div>
          </div>

          {/* Sliding torn damp wax overlay */}
          <div
            style={{
              position: 'absolute',
              inset: 0,
              transform: `translateX(${peelFrac * 102}%) rotate(${peelFrac * 3.5}deg)`,
              transformOrigin: 'top right',
              transition: holdingRef.current ? 'none' : 'transform 140ms ease-out',
              background: 'linear-gradient(125deg, #3c342e 0%, #2b2625 55%, #4d3528 100%)',
              borderLeft: '3px dashed rgba(244, 198, 126, 0.72)',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              padding: 20,
              pointerEvents: 'none',
            }}
          >
            <div style={{ fontSize: 12, letterSpacing: '0.24em', color: 'rgba(244, 198, 126, 0.85)', marginBottom: 6 }}>
              受潮防篡改封层 · 已撕裂一角
            </div>
            <div style={{ fontSize: 20, color: '#f5ece0', letterSpacing: '0.08em' }}>
              陆凯转交：58F 沈砚收
            </div>
            <div style={{ marginTop: 8, fontSize: 13, color: 'rgba(235, 224, 210, 0.72)' }}>
              底下似乎压着旧印章，拖动下方滑块揭开 →
            </div>
          </div>
        </div>

        {/* Interactive Peel Control */}
        {!revealed ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <span style={{ fontSize: 13.5, color: 'rgba(244, 218, 178, 0.9)', whiteSpace: 'nowrap' }}>
                撕开进度 {peel}%
              </span>
              <input
                type="range"
                min={0}
                max={100}
                value={peel}
                aria-label="撕开封签外层"
                onChange={(e) => commitProgress(Number(e.target.value))}
                style={{
                  flex: 1,
                  height: 8,
                  accentColor: '#f2c172',
                  cursor: 'pointer',
                }}
              />
            </div>
            <div style={{ display: 'flex', gap: 10, justifyContent: 'space-between', alignItems: 'center' }}>
              <button
                type="button"
                onMouseDown={() => { holdingRef.current = true; }}
                onMouseUp={() => { holdingRef.current = false; }}
                onMouseLeave={() => { holdingRef.current = false; }}
                onTouchStart={() => { holdingRef.current = true; }}
                onTouchEnd={() => { holdingRef.current = false; }}
                onClick={() => commitProgress(peel + 36)}
                style={{
                  flex: 1,
                  padding: '11px 18px',
                  borderRadius: 12,
                  border: '1px solid rgba(244, 198, 126, 0.65)',
                  background: 'rgba(244, 198, 126, 0.2)',
                  color: '#fff1d4',
                  fontSize: 15,
                  fontWeight: 500,
                  cursor: 'pointer',
                }}
              >
                点击或长按撕开封层（Space）
              </button>
              <button
                type="button"
                onClick={onOpenTerminal}
                style={{
                  padding: '11px 16px',
                  borderRadius: 12,
                  border: '1px solid rgba(255,255,255,0.18)',
                  background: 'rgba(255,255,255,0.05)',
                  color: '#e6ded2',
                  fontSize: 14,
                  cursor: 'pointer',
                  whiteSpace: 'nowrap',
                }}
              >
                查看终端消息
              </button>
            </div>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div
              style={{
                padding: '11px 14px',
                borderRadius: 12,
                background: 'rgba(110, 228, 214, 0.1)',
                border: '1px solid rgba(110, 228, 214, 0.32)',
                fontSize: 14.5,
                lineHeight: 1.6,
                color: '#d8faf6',
              }}
            >
              耳边短暂响起四下极轻的港口报时音……已将「SUB-03 · 03:14 封签残片」收入随身记录，下楼可当面与陆凯对质。
            </div>
            <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', alignItems: 'center' }}>
              <button
                type="button"
                onClick={onOpenTerminal}
                style={{
                  padding: '10px 16px',
                  borderRadius: 999,
                  border: '1px solid rgba(255,255,255,0.18)',
                  background: 'rgba(255,255,255,0.05)',
                  color: '#e6ded2',
                  fontSize: 14,
                  cursor: 'pointer',
                }}
              >
                打开星火终端（Tab）
              </button>
              <button
                type="button"
                onClick={onClose}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  padding: '10px 22px',
                  borderRadius: 999,
                  border: '1px solid rgba(110, 228, 214, 0.65)',
                  background: 'rgba(110, 228, 214, 0.2)',
                  color: '#eafffc',
                  fontSize: 15,
                  fontWeight: 500,
                  cursor: 'pointer',
                }}
              >
                <ArrowDown size={15} /> 收好残片，按 G 下楼（Enter）
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
