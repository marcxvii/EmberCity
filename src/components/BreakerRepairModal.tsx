import React, { useEffect, useRef, useState } from 'react';
import { X, Zap, ShieldCheck, AlertTriangle } from 'lucide-react';

interface Props {
  title: string;
  subtitle: string;
  hasJumper: boolean;
  locksRequired?: number;
  onSpark: () => void;
  onSuccess: () => void;
  onClose: () => void;
}

/**
 * Snappy, tactile wet-breaker calibration minigame for Tide District repair boxes.
 * 1) Flip the two dry breaker switches (1 / 2) to route power.
 * 2) Avoid the exposed wet black wire (matching Master Lin's warning!).
 * 3) Lock the oscillating voltage needle inside the emerald safe zone (Space / button).
 * Kai's brass jumper clip widens the safe zone visibly — a tangible consequence of player choice!
 */
export function BreakerRepairModal({
  title,
  subtitle,
  hasJumper,
  locksRequired = 2,
  onSpark,
  onSuccess,
  onClose,
}: Props) {
  const [sw1, setSw1] = useState(false);
  const [sw2, setSw2] = useState(false);
  const [needle, setNeedle] = useState(18);
  const [locks, setLocks] = useState(0);
  const [shockMsg, setShockMsg] = useState<string | null>(null);
  const [flashErr, setFlashErr] = useState(false);
  const [done, setDone] = useState(false);

  const dirRef = useRef(1);
  const speedRef = useRef(hasJumper ? 54 : 74);

  // Target safe window centered at 50% (drifts slightly on lock #2 for a light challenge!)
  const zoneCenter = locks === 0 ? 52 : 68;
  const halfWidth = hasJumper ? 18 : 11.5;
  const zoneMin = zoneCenter - halfWidth;
  const zoneMax = zoneCenter + halfWidth;
  const switchesReady = sw1 && sw2;

  useEffect(() => {
    if (!switchesReady || done) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      setNeedle((prev) => {
        let next = prev + dirRef.current * (speedRef.current + locks * 14) * dt;
        if (next >= 96) {
          next = 96;
          dirRef.current = -1;
        } else if (next <= 4) {
          next = 4;
          dirRef.current = 1;
        }
        return next;
      });
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [switchesReady, locks, done]);

  const triggerFault = (msg: string) => {
    onSpark();
    setFlashErr(true);
    setShockMsg(msg);
    setLocks(0);
    window.setTimeout(() => setFlashErr(false), 320);
  };

  const handleLockAttempt = () => {
    if (done) return;
    if (!switchesReady) {
      setShockMsg('先合上右面两只防潮拨闸（1、2），再锁定电压！');
      return;
    }
    if (needle >= zoneMin && needle <= zoneMax) {
      const nextLocks = locks + 1;
      setShockMsg(null);
      if (nextLocks >= locksRequired) {
        setLocks(nextLocks);
        setDone(true);
        window.setTimeout(() => onSuccess(), 380);
      } else {
        setLocks(nextLocks);
        onSpark();
      }
    } else {
      triggerFault('电压相位偏离！触点打火，已重置锁定进度');
    }
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
        return;
      }
      if (e.code === 'Digit1' || e.code === 'Numpad1') {
        e.preventDefault();
        e.stopPropagation();
        setSw1(true);
        setShockMsg(null);
        return;
      }
      if (e.code === 'Digit2' || e.code === 'Numpad2') {
        e.preventDefault();
        e.stopPropagation();
        setSw2(true);
        setShockMsg(null);
        return;
      }
      if (e.code === 'Space' || e.code === 'Enter') {
        e.preventDefault();
        e.stopPropagation();
        if (!sw1) {
          setSw1(true);
          setShockMsg(null);
        } else if (!sw2) {
          setSw2(true);
          setShockMsg(null);
        } else {
          handleLockAttempt();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  });

  const inZone = switchesReady && needle >= zoneMin && needle <= zoneMax;

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 47,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'rgba(6, 10, 20, 0.74)',
        backdropFilter: 'blur(9px)',
      }}
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: 'min(580px, 92vw)',
          padding: '22px 26px 24px',
          borderRadius: 20,
          background: flashErr
            ? 'linear-gradient(162deg, rgba(64, 22, 24, 0.96), rgba(22, 12, 18, 0.98))'
            : 'linear-gradient(162deg, rgba(16, 22, 34, 0.97), rgba(10, 14, 24, 0.98))',
          border: done
            ? '1px solid rgba(98, 240, 184, 0.65)'
            : flashErr
              ? '1px solid rgba(255, 102, 92, 0.75)'
              : '1px solid rgba(244, 198, 126, 0.42)',
          boxShadow: '0 26px 70px rgba(0, 0, 0, 0.65)',
          color: '#f5ede2',
          transition: 'background 140ms ease, border-color 140ms ease',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div
              style={{
                width: 38,
                height: 38,
                borderRadius: 10,
                background: done ? 'rgba(98, 240, 184, 0.16)' : 'rgba(244, 178, 92, 0.16)',
                border: `1px solid ${done ? 'rgba(98, 240, 184, 0.5)' : 'rgba(244, 178, 92, 0.5)'}`,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Zap size={19} color={done ? '#7ef4c2' : '#f8c678'} />
            </div>
            <div>
              <div style={{ fontSize: 12, letterSpacing: '0.16em', color: done ? '#7ef4c2' : '#f8c678' }}>
                {subtitle}
              </div>
              <div style={{ fontSize: 19, fontWeight: 500, marginTop: 1 }}>{title}</div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭配电箱"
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

        {/* Jumper clip buff badge (consequence of Kai's warm choice!) */}
        {hasJumper && (
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              marginBottom: 12,
              padding: '5px 12px',
              borderRadius: 999,
              background: 'rgba(88, 201, 194, 0.14)',
              border: '1px solid rgba(88, 201, 194, 0.45)',
              color: '#9bf0e8',
              fontSize: 13,
            }}
          >
            <ShieldCheck size={14} /> 黄铜短接夹已就位：安全合闸区加宽
          </div>
        )}

        {/* Wet box switches row */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 10, marginBottom: 16 }}>
          <button
            type="button"
            onClick={() => triggerFault('左面那根黑线破皮漏电！林伯提醒过别碰它')}
            style={{
              padding: '12px 10px',
              borderRadius: 12,
              border: '1px solid rgba(255, 110, 96, 0.45)',
              background: 'rgba(56, 22, 22, 0.65)',
              color: '#ffb4aa',
              fontSize: 13.5,
              cursor: 'pointer',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: 5,
            }}
          >
            <AlertTriangle size={16} color="#ff8274" />
            <span>破皮黑线</span>
            <span style={{ fontSize: 11.5, opacity: 0.78 }}>{hasJumper ? '短接避开' : '勿触'}</span>
          </button>

          <button
            type="button"
            onClick={() => { setSw1(true); setShockMsg(null); }}
            style={{
              padding: '12px 10px',
              borderRadius: 12,
              border: sw1 ? '1px solid rgba(98, 240, 184, 0.65)' : '1px solid rgba(244, 202, 140, 0.35)',
              background: sw1 ? 'rgba(98, 240, 184, 0.16)' : 'rgba(255, 255, 255, 0.05)',
              color: sw1 ? '#a4f8d2' : '#f5ece0',
              fontSize: 14,
              cursor: 'pointer',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: 5,
            }}
          >
            <kbd style={kbdStyle}>1</kbd>
            <span>主分流闸</span>
            <span style={{ fontSize: 12, opacity: 0.82 }}>{sw1 ? '已合闸' : '点击合闸'}</span>
          </button>

          <button
            type="button"
            onClick={() => { setSw2(true); setShockMsg(null); }}
            style={{
              padding: '12px 10px',
              borderRadius: 12,
              border: sw2 ? '1px solid rgba(98, 240, 184, 0.65)' : '1px solid rgba(244, 202, 140, 0.35)',
              background: sw2 ? 'rgba(98, 240, 184, 0.16)' : 'rgba(255, 255, 255, 0.05)',
              color: sw2 ? '#a4f8d2' : '#f5ece0',
              fontSize: 14,
              cursor: 'pointer',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: 5,
            }}
          >
            <kbd style={kbdStyle}>2</kbd>
            <span>稳压保护</span>
            <span style={{ fontSize: 12, opacity: 0.82 }}>{sw2 ? '已合闸' : '点击合闸'}</span>
          </button>
        </div>

        {/* Oscillating voltage phase bar */}
        <div style={{ marginBottom: 14 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13.5, marginBottom: 8 }}>
            <span style={{ color: 'rgba(235, 228, 218, 0.88)' }}>
              {done ? '回路稳定，通电完成' : switchesReady ? '趁指针进入绿区时按下 Space / 合闸锁定' : '先按 1、2 合上两只防潮拨闸'}
            </span>
            <span style={{ color: done ? '#7ef4c2' : '#f5cf88', fontVariantNumeric: 'tabular-nums' }}>
              锁定 {locks} / {locksRequired}
            </span>
          </div>
          <div
            style={{
              position: 'relative',
              height: 28,
              borderRadius: 999,
              background: 'rgba(6, 10, 18, 0.9)',
              border: '1px solid rgba(255,255,255,0.16)',
              overflow: 'hidden',
            }}
          >
            <div
              style={{
                position: 'absolute',
                top: 0,
                bottom: 0,
                left: `${zoneMin}%`,
                width: `${zoneMax - zoneMin}%`,
                background: switchesReady
                  ? 'linear-gradient(90deg, rgba(64,224,168,0.22), rgba(98,244,188,0.52), rgba(64,224,168,0.22))'
                  : 'rgba(255,255,255,0.08)',
                borderLeft: '2px solid rgba(110, 246, 194, 0.8)',
                borderRight: '2px solid rgba(110, 246, 194, 0.8)',
              }}
            />
            <div
              style={{
                position: 'absolute',
                top: 2,
                bottom: 2,
                width: 6,
                borderRadius: 99,
                left: `calc(${needle}% - 3px)`,
                background: inZone ? '#b8ffe0' : '#ffcf86',
                boxShadow: inZone ? '0 0 12px #70f6be' : '0 0 8px rgba(255,190,96,0.75)',
              }}
            />
          </div>
        </div>

        {shockMsg && (
          <div style={{ fontSize: 13.5, color: '#ffa49a', marginBottom: 12, textAlign: 'center' }}>
            {shockMsg}
          </div>
        )}

        <button
          type="button"
          disabled={done}
          onClick={handleLockAttempt}
          style={{
            width: '100%',
            padding: '12px 18px',
            borderRadius: 12,
            border: done
              ? '1px solid rgba(98, 240, 184, 0.65)'
              : inZone
                ? '1px solid rgba(110, 246, 194, 0.85)'
                : '1px solid rgba(244, 198, 126, 0.55)',
            background: done
              ? 'rgba(98, 240, 184, 0.24)'
              : inZone
                ? 'rgba(98, 240, 184, 0.26)'
                : 'rgba(244, 198, 126, 0.16)',
            color: done || inZone ? '#e8fff5' : '#fff0d4',
            fontSize: 15.5,
            fontWeight: 500,
            cursor: done ? 'default' : 'pointer',
          }}
        >
          {done ? '通电成功！' : !switchesReady ? '合上防潮拨闸（1 / 2）' : inZone ? '立刻合闸锁定（Space）' : '等待指针进入绿区（Space）'}
        </button>
      </div>
    </div>
  );
}

const kbdStyle: React.CSSProperties = {
  minWidth: 22,
  height: 22,
  borderRadius: 6,
  border: '1px solid rgba(244, 202, 140, 0.48)',
  background: 'rgba(244, 202, 140, 0.14)',
  color: '#f8d898',
  fontSize: 12,
  fontWeight: 600,
  fontFamily: 'inherit',
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
};
