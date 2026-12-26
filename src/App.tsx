import React, { useEffect, useRef, useState } from 'react';
import { Lamp, Music, Armchair, CloudRain, Church, Building2, Flame, MessageCircle } from 'lucide-react';
import { EmberCityEngine, type HUDState } from './scene/EmberCityEngine';
import { SISTER_SERENE_DIALOGUE } from './cathedral/cathedralConstants';

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<EmberCityEngine | null>(null);

  const [entered, setEntered] = useState(false);
  const [loadLabel, setLoadLabel] = useState('正在唤醒雨夜都市…');
  const [loadPct, setLoadPct] = useState(4);
  const [ready, setReady] = useState(false);
  const [backend, setBackend] = useState('');
  const [hud, setHud] = useState<HUDState>({
    activeScene: 'apartment',
    loadingCathedral: false,
    cathedralLoadLabel: '',
    cathedralLoadPct: 0,
    lightsOn: true,
    musicOn: true,
    seated: false,
    nearSofa: false,
    pointerLocked: false,
    rainLevel: 1.0,
    fps: 60,
    cathedral: null,
    dialogueIndex: null,
  });

  useEffect(() => {
    if (!mountRef.current) return;
    const engine = new EmberCityEngine(mountRef.current, {
      onLoadProgress: (label, pct) => {
        setLoadLabel(label);
        setLoadPct(pct);
      },
      onReady: (b) => {
        setBackend(b);
        setReady(true);
      },
      onStateChange: (s) => setHud(s),
    });
    engineRef.current = engine;
    engine.init().catch((err) => {
      console.error('Ember City init error:', err);
      setLoadLabel('初始化失败: ' + (err?.message || String(err)));
    });
    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const handleEnter = () => {
    setEntered(true);
    engineRef.current?.enterExperience();
  };

  return (
    <div style={{ position: 'relative', width: '100vw', height: '100vh', overflow: 'hidden' }}>
      <div ref={mountRef} style={{ width: '100%', height: '100%' }} />

      {/* Minimalist cinema entry veil — disappears smoothly upon entering */}
      {!entered && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            background: ready
              ? 'linear-gradient(180deg, rgba(10,18,38,0.28) 0%, rgba(10,18,38,0.58) 100%)'
              : 'rgba(10,18,38,0.92)',
            backdropFilter: ready ? 'blur(3px)' : 'none',
            transition: 'all 0.8s ease',
            zIndex: 20,
          }}
        >
          <div style={{ letterSpacing: '0.32em', fontSize: 12, color: 'rgba(244,202,140,0.82)', marginBottom: 14 }}>
            FLOOR 58 · RAINY NOCTURNE
          </div>
          <h1
            style={{
              margin: 0,
              fontSize: 44,
              fontWeight: 300,
              letterSpacing: '0.16em',
              color: '#f5ece0',
              textShadow: '0 4px 28px rgba(0,0,0,0.55)',
            }}
          >
            EMBER CITY
          </h1>
          <div style={{ marginTop: 10, fontSize: 15, letterSpacing: '0.24em', color: 'rgba(224,212,196,0.78)' }}>
            雨夜之上的家
          </div>

          {!ready ? (
            <div style={{ marginTop: 42, width: 220, textAlign: 'center' }}>
              <div style={{ height: 2, background: 'rgba(255,255,255,0.14)', borderRadius: 2, overflow: 'hidden' }}>
                <div
                  style={{
                    width: `${loadPct}%`,
                    height: '100%',
                    background: 'linear-gradient(90deg, #7ea6d9, #f2be78)',
                    transition: 'width 0.35s ease',
                  }}
                />
              </div>
              <div style={{ marginTop: 12, fontSize: 12, color: 'rgba(220,224,235,0.68)', letterSpacing: '0.06em' }}>
                {loadLabel}
              </div>
            </div>
          ) : (
            <button
              onClick={handleEnter}
              style={{
                marginTop: 40,
                padding: '12px 38px',
                borderRadius: 999,
                border: '1px solid rgba(244, 202, 140, 0.55)',
                background: 'rgba(18, 28, 52, 0.55)',
                color: '#f7efe3',
                fontSize: 14,
                letterSpacing: '0.22em',
                cursor: 'pointer',
                backdropFilter: 'blur(10px)',
                transition: 'all 0.25s ease',
              }}
            >
              进入公寓
            </button>
          )}
          {backend && (
            <div style={{ marginTop: 22, fontSize: 11, color: 'rgba(170,198,232,0.55)', letterSpacing: '0.1em' }}>
              {backend} Hardware Pipeline
            </div>
          )}
        </div>
      )}

      {/* Seamless loading veil when entering Cathedral for the first time */}
      {hud.loadingCathedral && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            background: 'rgba(10, 18, 42, 0.90)',
            backdropFilter: 'blur(8px)',
            zIndex: 30,
          }}
        >
          <div style={{ letterSpacing: '0.28em', fontSize: 12, color: 'rgba(244,202,140,0.85)', marginBottom: 12 }}>
            CATHEDRAL OF SACRED LIGHT
          </div>
          <div style={{ fontSize: 28, fontWeight: 300, letterSpacing: '0.2em', color: '#f5ece0' }}>
            圣光大教堂
          </div>
          <div style={{ marginTop: 32, width: 240, height: 2, background: 'rgba(255,255,255,0.14)', borderRadius: 2, overflow: 'hidden' }}>
            <div style={{ width: `${hud.cathedralLoadPct}%`, height: '100%', background: 'linear-gradient(90deg, #7ea6d9, #f2be78)', transition: 'width 0.3s ease' }} />
          </div>
          <div style={{ marginTop: 12, fontSize: 12, color: 'rgba(220,224,235,0.72)' }}>{hud.cathedralLoadLabel}</div>
        </div>
      )}

      {/* Minimalist scene switcher (Apartment <-> Cathedral) top-left */}
      {entered && (
        <div style={{ position: 'absolute', top: 18, left: 20, zIndex: 12, display: 'flex', gap: 8 }}>
          <button
            onClick={() => engineRef.current?.switchScene(hud.activeScene === 'apartment' ? 'cathedral' : 'apartment')}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              padding: '6px 14px',
              borderRadius: 999,
              border: '1px solid rgba(244, 202, 140, 0.30)',
              background: 'rgba(12, 18, 36, 0.46)',
              color: '#f4e8d2',
              fontSize: 12,
              letterSpacing: '0.08em',
              backdropFilter: 'blur(10px)',
              cursor: 'pointer',
            }}
          >
            {hud.activeScene === 'apartment' ? <Church size={14} /> : <Building2 size={14} />}
            <span>{hud.activeScene === 'apartment' ? '前往圣光大教堂 G' : '返回公寓 G'}</span>
          </button>
        </div>
      )}

      {/* Minimalist Poetic Dialogue Overlay for Sister Serene */}
      {entered && hud.activeScene === 'cathedral' && hud.dialogueIndex !== null && (
        <div
          style={{
            position: 'absolute',
            bottom: 84,
            left: '50%',
            transform: 'translateX(-50%)',
            width: 'min(620px, 88vw)',
            padding: '18px 24px',
            borderRadius: 16,
            background: 'rgba(12, 18, 36, 0.78)',
            border: '1px solid rgba(244, 202, 140, 0.28)',
            backdropFilter: 'blur(14px)',
            color: '#f5ece0',
            zIndex: 18,
          }}
        >
          <div style={{ fontSize: 12, letterSpacing: '0.18em', color: '#f2cb8a', marginBottom: 8 }}>
            {SISTER_SERENE_DIALOGUE[hud.dialogueIndex].speaker}
          </div>
          <div style={{ fontSize: 15, lineHeight: 1.75, color: 'rgba(245, 238, 226, 0.94)', marginBottom: 14 }}>
            {SISTER_SERENE_DIALOGUE[hud.dialogueIndex].text}
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            {SISTER_SERENE_DIALOGUE[hud.dialogueIndex].replies.map((r, i) => (
              <button
                key={i}
                onClick={() => engineRef.current?.selectDialogueReply(r.next)}
                style={{
                  padding: '6px 14px',
                  borderRadius: 999,
                  border: '1px solid rgba(244, 202, 140, 0.35)',
                  background: 'rgba(238, 186, 118, 0.14)',
                  color: '#f8e5c4',
                  fontSize: 12,
                  cursor: 'pointer',
                }}
              >
                {r.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Ultra-minimal unobtrusive HUD once inside */}
      {entered && (
        <>
          <div
            style={{
              position: 'absolute',
              bottom: 22,
              left: '50%',
              transform: 'translateX(-50%)',
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              padding: '7px 14px',
              borderRadius: 999,
              background: 'rgba(12, 18, 34, 0.42)',
              border: '1px solid rgba(245, 224, 192, 0.16)',
              backdropFilter: 'blur(10px)',
              fontSize: 12,
              color: 'rgba(240, 232, 220, 0.85)',
              pointerEvents: 'auto',
              zIndex: 10,
            }}
          >
            {hud.activeScene === 'apartment' ? (
              <>
                <button
                  onClick={() => engineRef.current?.toggleSit()}
                  style={pillStyle(hud.seated || hud.nearSofa)}
                  title="坐在沙发 / 起身 (E)"
                >
                  <Armchair size={14} />
                  <span>{hud.seated ? '起身 E' : '静坐 E'}</span>
                </button>
                <button
                  onClick={() => engineRef.current?.toggleLights()}
                  style={pillStyle(hud.lightsOn)}
                  title="主灯开关 (L)"
                >
                  <Lamp size={14} />
                  <span>{hud.lightsOn ? '主灯 L' : '夜灯 L'}</span>
                </button>
                <button
                  onClick={() => engineRef.current?.toggleMusic()}
                  style={pillStyle(hud.musicOn)}
                  title="唱片音乐 (M)"
                >
                  <Music size={14} />
                  <span>{hud.musicOn ? '音乐 M' : '静音 M'}</span>
                </button>
                <button
                  onClick={() => engineRef.current?.cycleRain()}
                  style={pillStyle(true)}
                  title="雨势调节 (R)"
                >
                  <CloudRain size={14} />
                  <span>雨声 R</span>
                </button>
              </>
            ) : (
              <>
                {hud.cathedral?.nearSister && hud.dialogueIndex === null && (
                  <button onClick={() => engineRef.current?.handleCathedralInteract()} style={pillStyle(true)}>
                    <MessageCircle size={14} />
                    <span>交谈 E</span>
                  </button>
                )}
                {hud.cathedral?.nearCandle && (
                  <button onClick={() => engineRef.current?.handleCathedralInteract()} style={pillStyle(true)}>
                    <Flame size={14} />
                    <span>点烛 E</span>
                  </button>
                )}
                <button
                  onClick={() => engineRef.current?.toggleCathedralSit()}
                  style={pillStyle(Boolean(hud.seated || hud.cathedral?.nearPew))}
                  title="坐在长椅 / 起身 (E)"
                >
                  <Armchair size={14} />
                  <span>{hud.seated ? '起身 E' : '静坐 E'}</span>
                </button>
                <button
                  onClick={() => engineRef.current?.toggleMusic()}
                  style={pillStyle(hud.musicOn)}
                  title="管风琴与圣咏 (M)"
                >
                  <Music size={14} />
                  <span>{hud.musicOn ? '圣咏 M' : '静音 M'}</span>
                </button>
              </>
            )}
          </div>

          {!hud.pointerLocked && !hud.seated && (
            <div
              onClick={() => engineRef.current?.enterExperience()}
              style={{
                position: 'absolute',
                top: 18,
                right: 20,
                fontSize: 11,
                letterSpacing: '0.1em',
                color: 'rgba(235, 226, 212, 0.62)',
                background: 'rgba(12, 18, 34, 0.34)',
                border: '1px solid rgba(255,255,255,0.12)',
                borderRadius: 999,
                padding: '5px 12px',
                cursor: 'pointer',
              }}
            >
              点击画面锁定视角 / 按住拖拽环视 · WASD 移动 · 空格 跳跃
            </div>
          )}
        </>
      )}
    </div>
  );
}

function pillStyle(active: boolean): React.CSSProperties {
  return {
    display: 'flex',
    alignItems: 'center',
    gap: 5,
    padding: '4px 10px',
    borderRadius: 999,
    border: 'none',
    background: active ? 'rgba(238, 186, 118, 0.22)' : 'transparent',
    color: active ? '#f8dfb8' : 'rgba(218, 214, 206, 0.65)',
    cursor: 'pointer',
    fontSize: 12,
    letterSpacing: '0.04em',
  };
}
