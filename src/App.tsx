import React, { useEffect, useRef, useState } from 'react';
import { Lamp, Music, Armchair, CloudRain, Church, Building2, Flame, MessageCircle, Compass, ArrowUpDown, SlidersHorizontal } from 'lucide-react';
import { EmberCityEngine, type HUDState, type QualityPreset } from './scene/EmberCityEngine';
import { SISTER_SERENE_DIALOGUE } from './cathedral/cathedralConstants';
import { DISTRICT_DIALOGUES } from './district/districtConstants';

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
    loadingScene: null,
    loadingLabel: '',
    loadingPct: 0,
    transitionBanner: null,
    toast: null,
    credits: 80,
    quality: 'high',
    lightsOn: true,
    musicOn: true,
    seated: false,
    nearSofa: false,
    pointerLocked: false,
    rainLevel: 1.0,
    fps: 60,
    cathedral: null,
    district: null,
    dialogueIndex: null,
    districtDialogue: null,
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

      {/* Seamless loading veil when entering Tide District or Cathedral */}
      {hud.loadingScene && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            background: 'rgba(10, 18, 42, 0.92)',
            backdropFilter: 'blur(8px)',
            zIndex: 30,
          }}
        >
          <div style={{ letterSpacing: '0.28em', fontSize: 12, color: 'rgba(244,202,140,0.85)', marginBottom: 12 }}>
            {hud.loadingScene === 'district' ? 'TIDE DISTRICT · 1F' : 'CATHEDRAL OF SACRED LIGHT'}
          </div>
          <div style={{ fontSize: 28, fontWeight: 300, letterSpacing: '0.2em', color: '#f5ece0' }}>
            {hud.loadingScene === 'district' ? '潮汐街区' : '圣光大教堂'}
          </div>
          <div style={{ marginTop: 32, width: 240, height: 2, background: 'rgba(255,255,255,0.14)', borderRadius: 2, overflow: 'hidden' }}>
            <div style={{ width: `${hud.loadingPct}%`, height: '100%', background: 'linear-gradient(90deg, #7ea6d9, #f2be78)', transition: 'width 0.3s ease' }} />
          </div>
          <div style={{ marginTop: 12, fontSize: 12, color: 'rgba(220,224,235,0.72)' }}>{hud.loadingLabel}</div>
        </div>
      )}

      {/* Brief Elevator / Gate Transition Banner */}
      {hud.transitionBanner && !hud.loadingScene && (
        <div
          style={{
            position: 'absolute',
            top: 66,
            left: '50%',
            transform: 'translateX(-50%)',
            padding: '7px 18px',
            borderRadius: 999,
            background: 'rgba(12, 18, 36, 0.72)',
            border: '1px solid rgba(244, 202, 140, 0.35)',
            color: '#f8e4c0',
            fontSize: 12,
            letterSpacing: '0.14em',
            backdropFilter: 'blur(10px)',
            zIndex: 25,
          }}
        >
          {hud.transitionBanner}
        </div>
      )}

      {/* Transient interaction toast (e.g. purchase confirmation, lift arrival) */}
      {hud.toast && (
        <div
          style={{
            position: 'absolute',
            bottom: 72,
            left: '50%',
            transform: 'translateX(-50%)',
            padding: '7px 16px',
            borderRadius: 999,
            background: 'rgba(14, 22, 42, 0.78)',
            border: '1px solid rgba(120, 214, 210, 0.35)',
            color: '#e8f5f2',
            fontSize: 12,
            letterSpacing: '0.06em',
            backdropFilter: 'blur(10px)',
            zIndex: 24,
          }}
        >
          {hud.toast}
        </div>
      )}

      {/* Minimalist 3-Zone Switcher (Apartment <-> Tide District <-> Cathedral) + Zone Badge */}
      {entered && (
        <div style={{ position: 'absolute', top: 18, left: 20, zIndex: 12, display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
          <button
            onClick={() => engineRef.current?.switchScene('apartment', '电梯上行 · 返回 58F 公寓')}
            style={navPillStyle(hud.activeScene === 'apartment')}
          >
            <Building2 size={13} />
            <span>58F 公寓</span>
          </button>
          <button
            onClick={() => engineRef.current?.switchScene('district', '前往 1F 潮汐街区')}
            style={navPillStyle(hud.activeScene === 'district')}
          >
            <Compass size={13} />
            <span>潮汐街区</span>
          </button>
          <button
            onClick={() => engineRef.current?.switchScene('cathedral', '前往圣光大教堂')}
            style={navPillStyle(hud.activeScene === 'cathedral')}
          >
            <Church size={13} />
            <span>圣光大教堂</span>
          </button>
          {hud.activeScene === 'district' && hud.district && (
            <div style={{ padding: '5px 12px', borderRadius: 999, background: 'rgba(12,18,36,0.42)', border: '1px solid rgba(255,255,255,0.12)', fontSize: 11, color: 'rgba(232,226,216,0.82)', backdropFilter: 'blur(8px)' }}>
              {hud.district.zoneLabel} · ¥{hud.credits}
            </div>
          )}
          <button
            onClick={() => {
              const order: QualityPreset[] = ['high', 'medium', 'low'];
              const next = order[(order.indexOf(hud.quality) + 1) % order.length];
              engineRef.current?.setQuality(next);
            }}
            style={{ ...navPillStyle(false), padding: '5px 10px', opacity: 0.78 }}
            title="切换画质"
          >
            <SlidersHorizontal size={12} />
            <span>{hud.quality === 'high' ? '高' : hud.quality === 'medium' ? '中' : '低'}</span>
          </button>
        </div>
      )}

      {/* Tide District Named NPC Poetic Dialogue Overlay */}
      {entered && hud.activeScene === 'district' && hud.districtDialogue !== null && (() => {
        const node = DISTRICT_DIALOGUES[hud.districtDialogue.npcId][hud.districtDialogue.index];
        return (
          <div
            style={{
              position: 'absolute',
              bottom: 84,
              left: '50%',
              transform: 'translateX(-50%)',
              width: 'min(620px, 88vw)',
              padding: '18px 24px',
              borderRadius: 16,
              background: 'rgba(12, 18, 36, 0.80)',
              border: '1px solid rgba(244, 202, 140, 0.30)',
              backdropFilter: 'blur(14px)',
              color: '#f5ece0',
              zIndex: 18,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 8 }}>
              <span style={{ fontSize: 13, letterSpacing: '0.16em', color: '#f2cb8a' }}>{node.speaker}</span>
              <span style={{ fontSize: 11, color: 'rgba(220,224,235,0.62)' }}>{node.role} · 余额 ¥{hud.credits}</span>
            </div>
            <div style={{ fontSize: 15, lineHeight: 1.72, color: 'rgba(245, 238, 226, 0.94)', marginBottom: 14 }}>
              {node.text}
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {node.replies.map((r, i) => (
                <button
                  key={i}
                  onClick={() => engineRef.current?.selectDistrictReply(r.next, r.buyItem)}
                  style={{
                    padding: '6px 14px',
                    borderRadius: 999,
                    border: '1px solid rgba(244, 202, 140, 0.35)',
                    background: r.buyItem ? 'rgba(110, 214, 208, 0.16)' : 'rgba(238, 186, 118, 0.14)',
                    color: r.buyItem ? '#c9f4f0' : '#f8e5c4',
                    fontSize: 12,
                    cursor: 'pointer',
                  }}
                >
                  {r.label}
                </button>
              ))}
            </div>
          </div>
        );
      })()}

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
                <button
                  onClick={() => engineRef.current?.switchScene('district', '电梯下行 · 58F → 1F 潮汐街区')}
                  style={pillStyle(true)}
                  title="乘坐电梯下楼 (G)"
                >
                  <ArrowUpDown size={14} />
                  <span>下楼 G</span>
                </button>
              </>
            ) : hud.activeScene === 'district' ? (
              <>
                {hud.district?.nearNPC && hud.districtDialogue === null && (
                  <button onClick={() => engineRef.current?.handleDistrictInteract()} style={pillStyle(true)}>
                    <MessageCircle size={14} />
                    <span>与{hud.district.nearNPC.label}交谈 E</span>
                  </button>
                )}
                {hud.district?.nearElevator && (
                  <button onClick={() => engineRef.current?.handleDistrictInteract()} style={pillStyle(true)}>
                    <ArrowUpDown size={14} />
                    <span>乘坐电梯回公寓 E</span>
                  </button>
                )}
                {hud.district?.nearSkywalkLift && (
                  <button onClick={() => engineRef.current?.handleDistrictInteract()} style={pillStyle(true)}>
                    <ArrowUpDown size={14} />
                    <span>{hud.district.onSkywalk ? '降回街面 E' : '前往观景步道 E'}</span>
                  </button>
                )}
                {hud.district?.nearCathedralGate && (
                  <button onClick={() => engineRef.current?.handleDistrictInteract()} style={pillStyle(true)}>
                    <Church size={14} />
                    <span>步入圣光大教堂 E</span>
                  </button>
                )}
                {(hud.seated || hud.district?.nearSeat) && (
                  <button onClick={() => engineRef.current?.toggleDistrictSit()} style={pillStyle(true)}>
                    <Armchair size={14} />
                    <span>{hud.seated ? '起身 E' : `坐下 · ${hud.district?.nearSeat?.label} E`}</span>
                  </button>
                )}
                <button onClick={() => engineRef.current?.toggleMusic()} style={pillStyle(hud.musicOn)} title="街区环境音 (M)">
                  <Music size={14} />
                  <span>{hud.musicOn ? '音景 M' : '静音 M'}</span>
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

function navPillStyle(active: boolean): React.CSSProperties {
  return {
    display: 'flex',
    alignItems: 'center',
    gap: 5,
    padding: '5px 12px',
    borderRadius: 999,
    border: active ? '1px solid rgba(244, 202, 140, 0.55)' : '1px solid rgba(244, 202, 140, 0.24)',
    background: active ? 'rgba(238, 186, 118, 0.24)' : 'rgba(12, 18, 36, 0.46)',
    color: active ? '#fff0d4' : '#e6dac4',
    fontSize: 12,
    letterSpacing: '0.06em',
    backdropFilter: 'blur(10px)',
    cursor: 'pointer',
  };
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
