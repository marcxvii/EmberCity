import React, { useEffect, useRef, useState } from 'react';
import {
  Lamp,
  Music,
  Armchair,
  CloudRain,
  Church,
  Building2,
  Flame,
  MessageCircle,
  Compass,
  ArrowUpDown,
  Smartphone,
  Pause,
  Sparkles,
  Wrench,
  Package,
  AlertTriangle,
  DoorOpen,
  Map as MapIcon,
  Navigation,
} from 'lucide-react';
import { EmberCityEngine, type HUDState } from './scene/EmberCityEngine';
import { EmberLinkModal } from './components/EmberLinkModal';
import { DialogueBox } from './components/DialogueBox';
import { SettingsPanel } from './components/SettingsPanel';
import { Minimap } from './components/Minimap';
import { WorldMapModal } from './components/WorldMapModal';
import { SealInspectModal } from './components/SealInspectModal';
import { BreakerRepairModal } from './components/BreakerRepairModal';
import { CARGO_DEFS, COLLECTIBLE_DEFS, QUEST_DEFS } from './game/storyData';
import { createDefaultSave } from './game/GameStore';

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<EmberCityEngine | null>(null);

  const [entered, setEntered] = useState(false);
  const [titleSettings, setTitleSettings] = useState(false);
  const [pauseSettings, setPauseSettings] = useState(false);
  const [loadLabel, setLoadLabel] = useState('正在唤醒雨夜都市…');
  const [loadPct, setLoadPct] = useState(4);
  const [ready, setReady] = useState(false);
  const [backend, setBackend] = useState('');
  const [hud, setHud] = useState<HUDState>({
    activeScene: 'apartment',
    loadingScene: null,
    loadingLabel: '',
    loadingPct: 0,
    loadingElapsedSec: 0,
    transitionBanner: null,
    toast: null,
    credits: 80,
    quality: 'high',
    lightsOn: true,
    musicOn: true,
    seated: false,
    nearSofa: false,
    nearTerminal: false,
    nearClimaxStand: false,
    pointerLocked: false,
    rainLevel: 1.0,
    fps: 60,
    cathedral: null,
    district: null,
    substation: null,
    substationPrompt: null,
    dialogueLine: null,
    save: createDefaultSave(),
    terminalOpen: false,
    terminalInitialTab: 'messages',
    sealInspectOpen: false,
    breakerModal: null,
    mapOpen: false,
    pauseOpen: false,
    blackBoxOpen: false,
    collectedCard: null,
    endingOpen: false,
    waypoint: null,
    npcMarkers: [],
    worldBadges: [],
    restoration: null,
    introActive: false,
    hasSave: false,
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

  const handleNewGame = () => {
    setEntered(true);
    engineRef.current?.startNewGame();
  };

  const handleContinue = () => {
    setEntered(true);
    engineRef.current?.continueGame();
  };

  const unread = hud.save.messages.filter((m) => !m.read).length;
  const activeQuest = hud.save.activeQuestId ? QUEST_DEFS[hud.save.activeQuestId] : null;
  const activeObj = activeQuest
    ? activeQuest.objectives[Math.min(activeQuest.objectives.length - 1, hud.save.questStep[activeQuest.id] || 0)]
    : null;
  const carryingDef = hud.save.carrying ? CARGO_DEFS[hud.save.carrying] : null;

  return (
    <div style={{ position: 'relative', width: '100vw', height: '100vh', overflow: 'hidden', fontFamily: '"Microsoft YaHei", system-ui, sans-serif' }}>
      <div ref={mountRef} style={{ width: '100%', height: '100%' }} />

      {/* ===== TITLE SCREEN (New Game / Continue / Settings) ===== */}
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
              ? 'linear-gradient(180deg, rgba(10,16,34,0.28) 0%, rgba(10,16,34,0.68) 100%)'
              : 'rgba(10,16,34,0.94)',
            backdropFilter: ready ? 'blur(3px)' : 'none',
            transition: 'all 0.8s ease',
            zIndex: 40,
          }}
        >
          <div style={{ letterSpacing: '0.32em', fontSize: 11, color: 'rgba(244,202,140,0.82)', marginBottom: 14 }}>
            PROLOGUE · RAIN NIGHT
          </div>
          <h1
            style={{
              margin: 0,
              fontSize: 48,
              fontWeight: 300,
              letterSpacing: '0.18em',
              color: '#f7efe3',
              textShadow: '0 6px 32px rgba(0,0,0,0.55)',
            }}
          >
            EMBER CITY
          </h1>
          <div style={{ marginTop: 10, fontSize: 16, letterSpacing: '0.22em', color: 'rgba(232,220,202,0.82)' }}>
            余烬之城
          </div>
          <div style={{ marginTop: 6, fontSize: 12, letterSpacing: '0.14em', color: 'rgba(200,208,224,0.62)' }}>
            那场停电夜，已经过去三年。
          </div>

          {!ready ? (
            <div style={{ marginTop: 42, width: 240, textAlign: 'center' }}>
              <div style={{ height: 2, background: 'rgba(255,255,255,0.14)', borderRadius: 2, overflow: 'hidden' }}>
                <div style={{ width: `${loadPct}%`, height: '100%', background: 'linear-gradient(90deg, #7ea6d9, #f2be78)', transition: 'width 0.35s ease' }} />
              </div>
              <div style={{ marginTop: 12, fontSize: 12, color: 'rgba(220,224,235,0.7)', letterSpacing: '0.06em' }}>{loadLabel}</div>
            </div>
          ) : titleSettings ? (
            <div style={{ marginTop: 32, width: 320, padding: '20px 24px', borderRadius: 18, background: 'rgba(12,18,34,0.82)', border: '1px solid rgba(244,202,140,0.3)', backdropFilter: 'blur(14px)' }}>
              <SettingsPanel
                settings={hud.save.settings}
                onChange={(patch) => engineRef.current?.updateSettings(patch)}
                onClose={() => setTitleSettings(false)}
              />
            </div>
          ) : (
            <div style={{ marginTop: 40, display: 'flex', flexDirection: 'column', gap: 12, minWidth: 220 }}>
              <button onClick={handleNewGame} style={primaryMenuBtnStyle}>开始新游戏</button>
              {hud.hasSave && (
                <button onClick={handleContinue} style={secondaryMenuBtnStyle}>继续游戏</button>
              )}
              <button onClick={() => setTitleSettings(true)} style={{ ...secondaryMenuBtnStyle, fontSize: 12, opacity: 0.85 }}>画质与音频设置</button>
            </div>
          )}

          {backend && (
            <div style={{ marginTop: 26, fontSize: 11, color: 'rgba(170,198,232,0.55)', letterSpacing: '0.1em' }}>
              {backend} Hardware Pipeline · 推荐 1440p
            </div>
          )}
        </div>
      )}

      {/* ===== INTRO SUBTITLE ===== */}
      {entered && hud.introActive && (
        <div
          onClick={() => engineRef.current?.skipIntro()}
          style={{
            position: 'absolute',
            bottom: 64,
            left: '50%',
            transform: 'translateX(-50%)',
            textAlign: 'center',
            color: '#f5ece0',
            zIndex: 28,
            cursor: 'pointer',
          }}
        >
          <div style={{ fontSize: 20, letterSpacing: '0.2em', fontWeight: 400, textShadow: '0 2px 18px rgba(0,0,0,0.82)' }}>
            停电后的第三个冬天 · 58 层公寓
          </div>
          <div style={{ display: 'inline-block', marginTop: 10, padding: '4px 14px', borderRadius: 999, background: 'rgba(10,16,30,0.68)', border: '1px solid rgba(244,202,140,0.42)', fontSize: 13, color: '#f8daa0', letterSpacing: '0.1em' }}>
            点击或按 Space 跳过
          </div>
        </div>
      )}

      {/* ===== SEAMLESS SCENE LOADING VEIL ===== */}
      {hud.loadingScene && (
        <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', background: 'rgba(10, 16, 36, 0.94)', backdropFilter: 'blur(8px)', zIndex: 42 }}>
          <div style={{ letterSpacing: '0.28em', fontSize: 11, color: 'rgba(244,202,140,0.85)', marginBottom: 12 }}>
            {hud.loadingScene === 'district' ? 'TIDE DISTRICT · 1F' : hud.loadingScene === 'substation' ? 'SUBSTATION 03 · BLACKOUT ZONE' : 'CATHEDRAL OF SACRED LIGHT'}
          </div>
          <div style={{ fontSize: 28, fontWeight: 300, letterSpacing: '0.2em', color: '#f5ece0' }}>
            {hud.loadingScene === 'district' ? '潮汐街区' : hud.loadingScene === 'substation' ? '潮汐三号变电站' : '圣光大教堂'}
          </div>
          <div style={{ marginTop: 30, width: 'min(360px, 84vw)', height: 5, background: 'rgba(255,255,255,0.14)', borderRadius: 99, overflow: 'hidden' }}>
            <div style={{ width: `${hud.loadingPct}%`, height: '100%', background: 'linear-gradient(90deg, #7ea6d9, #f2be78)', transition: 'width 0.25s ease' }} />
          </div>
          <div style={{ marginTop: 14, fontSize: 14, color: 'rgba(238,240,248,0.9)', letterSpacing: '0.04em', textAlign: 'center', maxWidth: '86vw' }}>
            {hud.loadingLabel}
          </div>
          <div style={{ marginTop: 8, fontSize: 12.5, color: 'rgba(244,202,140,0.78)', fontVariantNumeric: 'tabular-nums' }}>
            {Math.round(hud.loadingPct)}% · 已用时 {hud.loadingElapsedSec.toFixed(1)}s（首次进入需编译着色器，后续切换无需重编译）
          </div>
        </div>
      )}

      {/* ===== OPTIMIZED IN-WORLD NPC OVERHEAD INDICATORS (wall-occluded) ===== */}
      {entered && !hud.introActive && !hud.terminalOpen && !hud.sealInspectOpen && !hud.breakerModal && !hud.mapOpen && !hud.pauseOpen && !hud.dialogueLine && !hud.loadingScene && !hud.endingOpen && hud.npcMarkers.map((m) => (
        <div
          key={m.id}
          style={{
            position: 'absolute',
            left: `${m.x * 100}%`,
            top: `${m.y * 100}%`,
            transform: 'translate(-50%, -100%)',
            pointerEvents: 'none',
            zIndex: 9,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            opacity: m.hasQuest ? 0.98 : Math.max(0.58, 1 - m.dist / 24),
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              padding: m.hasQuest ? '4px 12px' : '3px 10px',
              borderRadius: 999,
              background: m.hasQuest ? 'rgba(14, 20, 34, 0.92)' : 'rgba(10, 15, 26, 0.78)',
              border: `1.5px solid ${m.hasQuest ? '#f4cf8e' : m.color + 'aa'}`,
              boxShadow: m.hasQuest ? '0 0 18px rgba(244, 207, 142, 0.42)' : '0 2px 10px rgba(0,0,0,0.5)',
              whiteSpace: 'nowrap',
            }}
          >
            {m.hasQuest && (
              <span style={{ fontSize: 13, fontWeight: 700, color: '#f8d288', lineHeight: 1 }}>!</span>
            )}
            <span style={{ fontSize: m.hasQuest ? 14 : 12.5, color: '#f8f0e4', letterSpacing: '0.05em', fontWeight: m.hasQuest ? 600 : 500 }}>
              {m.label}
            </span>
            <span style={{ fontSize: 12, color: m.hasQuest ? '#f4cf8e' : 'rgba(220,226,238,0.78)' }}>{m.dist}m</span>
          </div>
          <div style={{ width: 1.5, height: m.hasQuest ? 12 : 7, background: m.hasQuest ? 'linear-gradient(#f4cf8e, transparent)' : `linear-gradient(${m.color}aa, transparent)` }} />
          <div style={{ width: 7, height: 7, borderRadius: 99, background: m.hasQuest ? '#f4cf8e' : m.color, boxShadow: `0 0 8px ${m.hasQuest ? '#f4cf8e' : m.color}` }} />
        </div>
      ))}

      {/* ===== INTERACTIVE WORLD CLUE / BREAKER BADGES ===== */}
      {entered && !hud.introActive && !hud.terminalOpen && !hud.sealInspectOpen && !hud.breakerModal && !hud.mapOpen && !hud.pauseOpen && !hud.dialogueLine && !hud.loadingScene && !hud.endingOpen && hud.worldBadges.map((b) => (
        <div
          key={b.id}
          style={{
            position: 'absolute',
            left: `${b.x * 100}%`,
            top: `${b.y * 100}%`,
            transform: 'translate(-50%, -100%)',
            pointerEvents: 'none',
            zIndex: 9,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
          }}
        >
          <div
            style={{
              padding: '4px 11px',
              borderRadius: 999,
              background: 'rgba(14, 18, 30, 0.90)',
              border: `1.5px solid ${b.color}`,
              boxShadow: `0 0 16px ${b.color}44`,
              color: '#fff4e4',
              fontSize: 12.5,
              fontWeight: 500,
              whiteSpace: 'nowrap',
            }}
          >
            {b.label} · {b.dist}m
          </div>
          <div style={{ width: 1.5, height: 8, background: `linear-gradient(${b.color}, transparent)` }} />
        </div>
      ))}

      {/* ===== DIEGETIC WAYPOINT & OFF-SCREEN DIRECTIONAL CHEVRON (route-aware doorway anchor) ===== */}
      {entered && hud.waypoint && !hud.introActive && !hud.terminalOpen && !hud.sealInspectOpen && !hud.breakerModal && !hud.mapOpen && !hud.pauseOpen && !hud.dialogueLine && !hud.loadingScene && !hud.endingOpen && (
        <div
          style={{
            position: 'absolute',
            left: `${hud.waypoint.x * 100}%`,
            top: `${hud.waypoint.y * 100}%`,
            transform: 'translate(-50%, -50%)',
            pointerEvents: 'none',
            zIndex: 9,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            opacity: hud.waypoint.crossScene ? 0.92 : 0.96,
          }}
        >
          {hud.waypoint.inFront ? (
            <div style={{ width: 14, height: 14, transform: 'rotate(45deg)', border: `2px solid ${hud.waypoint.color}`, background: `${hud.waypoint.color}44`, boxShadow: `0 0 16px ${hud.waypoint.color}` }} />
          ) : (
            <div
              style={{
                width: 28,
                height: 28,
                borderRadius: 99,
                background: 'rgba(12,18,32,0.88)',
                border: `1.5px solid ${hud.waypoint.color}`,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: `0 0 14px ${hud.waypoint.color}55`,
              }}
            >
              <Navigation
                size={14}
                color={hud.waypoint.color}
                style={{ transform: `rotate(${(hud.waypoint.angleDeg ?? 0) + 90}deg)` }}
              />
            </div>
          )}
          <div style={{ marginTop: 6, padding: '3px 10px', borderRadius: 999, background: 'rgba(10,14,26,0.84)', border: '1px solid rgba(255,255,255,0.14)', fontSize: 12.5, letterSpacing: '0.04em', color: '#fbf2e2', textShadow: '0 1px 6px rgba(0,0,0,0.85)', whiteSpace: 'nowrap' }}>
            {hud.waypoint.dist >= 0 ? `${hud.waypoint.dist}m · ${hud.waypoint.label}` : hud.waypoint.label}
          </div>
        </div>
      )}

      {/* ===== GTA-STYLE BOTTOM-LEFT CIRCULAR MINIMAP ===== */}
      {entered && !hud.introActive && !hud.terminalOpen && !hud.sealInspectOpen && !hud.breakerModal && !hud.mapOpen && !hud.pauseOpen && !hud.dialogueLine && !hud.loadingScene && !hud.endingOpen && (
        <Minimap
          getSnapshot={() => engineRef.current?.getRadarSnapshot() ?? null}
          onOpenMap={() => engineRef.current?.toggleMap(true)}
          size={184}
        />
      )}

      {/* ===== SUBSTATION ALERT FLASH / GAUGE ===== */}
      {entered && hud.activeScene === 'substation' && hud.substation && (
        <>
          {hud.substation.alertLevel > 0.04 && (
            <div
              style={{
                position: 'absolute',
                inset: 0,
                pointerEvents: 'none',
                border: `4px solid rgba(255, 88, 102, ${hud.substation.alertLevel * 0.65})`,
                boxShadow: `inset 0 0 120px rgba(255, 70, 90, ${hud.substation.alertLevel * 0.35})`,
                zIndex: 11,
              }}
            />
          )}
          <div style={{ position: 'absolute', top: 68, left: '50%', transform: 'translateX(-50%)', display: 'flex', alignItems: 'center', gap: 10, padding: '6px 14px', borderRadius: 999, background: 'rgba(10,16,28,0.72)', border: '1px solid rgba(100,210,235,0.28)', color: '#d8ecf6', fontSize: 11, zIndex: 13 }}>
            <AlertTriangle size={12} color={hud.substation.alertLevel > 0.1 ? '#ff7282' : hud.substation.hasCore ? '#ffca78' : '#70d8e8'} />
            <span>{hud.substation.hasCore ? '核心共振中 · 脉冲已趋平静' : `检查点：${hud.substation.checkpointLabel}`}</span>
          </div>
        </>
      )}

      {/* ===== RESTORATION PROGRESS BAR ===== */}
      {hud.restoration && (
        <div style={{ position: 'absolute', bottom: 104, left: '50%', transform: 'translateX(-50%)', width: 280, padding: '12px 16px', borderRadius: 14, background: 'rgba(12,18,34,0.84)', border: '1px solid rgba(244,202,140,0.42)', backdropFilter: 'blur(12px)', zIndex: 28, textAlign: 'center' }}>
          <div style={{ fontSize: 12, color: '#ffe4b4', marginBottom: 8 }}>{hud.restoration.label}</div>
          <div style={{ height: 4, borderRadius: 4, background: 'rgba(255,255,255,0.14)', overflow: 'hidden' }}>
            <div style={{ width: `${Math.round(hud.restoration.progress * 100)}%`, height: '100%', background: 'linear-gradient(90deg, #62e8dc, #ffd082)', transition: 'width 0.08s linear' }} />
          </div>
        </div>
      )}

      {/* ===== TRANSITION BANNER & TOAST ===== */}
      {hud.transitionBanner && !hud.loadingScene && (
        <div style={{ position: 'absolute', top: 68, left: '50%', transform: 'translateX(-50%)', padding: '7px 18px', borderRadius: 999, background: 'rgba(12, 18, 36, 0.78)', border: '1px solid rgba(244, 202, 140, 0.35)', color: '#f8e4c0', fontSize: 12, letterSpacing: '0.14em', backdropFilter: 'blur(10px)', zIndex: 25 }}>
          {hud.transitionBanner}
        </div>
      )}
      {hud.toast && (
        <div style={{ position: 'absolute', bottom: 84, left: '50%', transform: 'translateX(-50%)', padding: '10px 20px', borderRadius: 999, background: 'rgba(12, 20, 38, 0.92)', border: '1px solid rgba(120, 224, 218, 0.52)', boxShadow: '0 8px 26px rgba(0,0,0,0.45)', color: '#eefaf7', fontSize: 14, letterSpacing: '0.04em', backdropFilter: 'blur(12px)', zIndex: 32, maxWidth: '88vw', textAlign: 'center' }}>
          {hud.toast}
        </div>
      )}

      {/* ===== TOP BAR: Scene Switcher + Minimal Objective Strip + EmberLink & Pause ===== */}
      {entered && !hud.introActive && (
        <>
          <div style={{ position: 'absolute', top: 18, left: 20, zIndex: 14, display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
            <button onClick={() => engineRef.current?.switchScene('apartment', '电梯上行 · 返回 58F 公寓')} style={navPillStyle(hud.activeScene === 'apartment')}>
              <Building2 size={13} /><span>58F 公寓</span>
            </button>
            {hud.save.discoveredScenes.includes('district') && (
              <button onClick={() => engineRef.current?.switchScene('district', '前往 1F 潮汐街区')} style={navPillStyle(hud.activeScene === 'district')}>
                <Compass size={13} /><span>潮汐街区</span>
              </button>
            )}
            {hud.save.discoveredScenes.includes('cathedral') && (
              <button onClick={() => engineRef.current?.switchScene('cathedral', '前往圣光大教堂')} style={navPillStyle(hud.activeScene === 'cathedral')}>
                <Church size={13} /><span>圣光大教堂</span>
              </button>
            )}
            <div style={{ padding: '6px 13px', borderRadius: 999, background: 'rgba(10,16,32,0.72)', border: '1px solid rgba(246,214,156,0.28)', fontSize: 13, fontWeight: 500, color: '#f8daa0', backdropFilter: 'blur(8px)', fontVariantNumeric: 'tabular-nums' }}>
              {hud.activeScene === 'district' && hud.district ? `${hud.district.zoneLabel} · ` : hud.activeScene === 'substation' ? '三号变电站 · ' : ''}¥{hud.credits}
            </div>
          </div>

          <div style={{ position: 'absolute', top: 18, right: 20, zIndex: 14, display: 'flex', alignItems: 'center', gap: 8 }}>
            <button onClick={() => engineRef.current?.toggleMap()} style={navPillStyle(hud.mapOpen)} title="大地图 (M)">
              <MapIcon size={13} /><span>地图 M</span>
            </button>
            <button onClick={() => engineRef.current?.toggleTerminal()} style={navPillStyle(hud.terminalOpen)} title="星火终端 (Tab)">
              <Smartphone size={13} /><span>终端 Tab</span>
              {unread > 0 && <span style={{ width: 6, height: 6, borderRadius: 99, background: '#f0866a' }} />}
            </button>
            <button onClick={() => engineRef.current?.togglePause()} style={navPillStyle(hud.pauseOpen)} title="暂停 / 存档 (Esc)">
              <Pause size={13} />
            </button>
          </div>

          {/* Readable Active Quest Strip scaled for 1280x720..1600x900 */}
          {activeQuest && activeObj && !hud.terminalOpen && !hud.sealInspectOpen && !hud.breakerModal && !hud.pauseOpen && !hud.dialogueLine && !hud.endingOpen && (
            <div style={{ position: 'absolute', top: 64, left: 20, zIndex: 12, maxWidth: 'min(440px, 38vw)', padding: '10px 15px', borderRadius: 13, background: 'rgba(10, 16, 30, 0.78)', border: '1px solid rgba(244, 202, 140, 0.22)', borderLeft: '3px solid #f4cf8e', boxShadow: '0 8px 26px rgba(0,0,0,0.38)', backdropFilter: 'blur(10px)', pointerEvents: 'none' }}>
              <div style={{ fontSize: 'clamp(12px, 0.92vw, 13.5px)', fontWeight: 600, letterSpacing: '0.1em', color: '#f8d490' }}>{activeQuest.title}</div>
              <div style={{ fontSize: 'clamp(14px, 1.05vw, 16px)', lineHeight: 1.45, color: '#f8f2e8', marginTop: 3 }}>{activeObj.label}</div>
              {carryingDef && (
                <div style={{ fontSize: 12.5, color: '#8ef0e8', marginTop: 5, display: 'flex', alignItems: 'center', gap: 5 }}>
                  <Package size={13} /> 携带中：{carryingDef.name}
                  {hud.save.carrying === 'ramen_thermos' && <span>（热度 {Math.round(hud.save.thermosWarmth)}%）</span>}
                </div>
              )}
            </div>
          )}
        </>
      )}

      {/* ===== UPGRADED DIALOGUE UI ===== */}
      {entered && hud.dialogueLine && (
        <DialogueBox
          line={hud.dialogueLine}
          trust={hud.dialogueTrust}
          credits={hud.credits}
          onChoose={(c) => engineRef.current?.selectDialogueChoice(c)}
        />
      )}

      {/* ===== INTERACTIVE SEAL INSPECTION (58F Desk) ===== */}
      {hud.sealInspectOpen && (
        <SealInspectModal
          alreadyInspected={Boolean(hud.save.flags.sealInspected)}
          onPeelTick={() => engineRef.current?.playSealAudio('tick')}
          onRevealed={() => {
            engineRef.current?.playSealAudio('reveal');
            engineRef.current?.completeSealInspect();
          }}
          onClose={() => engineRef.current?.openSealInspect(false)}
          onOpenTerminal={() => {
            engineRef.current?.openSealInspect(false);
            engineRef.current?.toggleTerminal(true);
          }}
        />
      )}

      {/* ===== INTERACTIVE WET BREAKER MINIGAME ===== */}
      {hud.breakerModal && (
        <BreakerRepairModal
          title={hud.breakerModal.title}
          subtitle={hud.breakerModal.subtitle}
          hasJumper={Boolean(hud.save.flags.kaiJumperGiven)}
          locksRequired={hud.breakerModal.locksRequired}
          onSpark={() => engineRef.current?.playBreakerSpark()}
          onSuccess={() => engineRef.current?.completeBreakerModal()}
          onClose={() => engineRef.current?.closeBreakerModal()}
        />
      )}

      {/* ===== EMBERLINK PERSONAL TERMINAL MODAL ===== */}
      {hud.terminalOpen && (
        <EmberLinkModal
          save={hud.save}
          initialTab={hud.terminalInitialTab}
          onClose={() => engineRef.current?.toggleTerminal(false)}
          onMarkRead={(id) => engineRef.current?.markMessageRead(id)}
          onFocusQuest={(id) => engineRef.current?.focusQuest(id)}
          onBuyUpgrade={(id) => engineRef.current?.buyUpgrade(id)}
        />
      )}

      {/* ===== FULL INTERACTIVE WORLD MAP MODAL (M KEY) ===== */}
      {hud.mapOpen && (
        <WorldMapModal
          snapshot={engineRef.current?.getRadarSnapshot() ?? null}
          unlockedScenes={hud.save.discoveredScenes}
          onClose={() => engineRef.current?.toggleMap(false)}
          onSetCustomPin={(pin) => engineRef.current?.setCustomWaypoint(pin)}
          onFastTravel={(scene) => {
            engineRef.current?.toggleMap(false);
            engineRef.current?.switchScene(scene, scene === 'apartment' ? '返回 58F 公寓' : scene === 'district' ? '前往潮汐街区' : scene === 'cathedral' ? '前往圣光大教堂' : '前往三号变电站');
          }}
        />
      )}

      {/* ===== PAUSE MENU ===== */}
      {hud.pauseOpen && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 48, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(8,12,24,0.62)', backdropFilter: 'blur(10px)' }}>
          <div style={{ width: 'min(380px, 90vw)', padding: '24px 28px', borderRadius: 20, background: 'rgba(14,20,36,0.94)', border: '1px solid rgba(244,202,140,0.32)', color: '#f5ece0', display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ fontSize: 11, letterSpacing: '0.26em', color: 'rgba(244,202,140,0.75)', textAlign: 'center' }}>PAUSED</div>
            <div style={{ fontSize: 22, fontWeight: 300, letterSpacing: '0.16em', textAlign: 'center', marginBottom: 4 }}>暂停菜单</div>
            {pauseSettings ? (
              <SettingsPanel settings={hud.save.settings} onChange={(patch) => engineRef.current?.updateSettings(patch)} onClose={() => setPauseSettings(false)} />
            ) : (
              <>
                <button onClick={() => engineRef.current?.togglePause(false)} style={primaryMenuBtnStyle}>继续游玩</button>
                <button onClick={() => engineRef.current?.manualSave()} style={secondaryMenuBtnStyle}>手动保存进度</button>
                <button onClick={() => engineRef.current?.manualLoad()} style={secondaryMenuBtnStyle}>读取手动存档</button>
                <button onClick={() => setPauseSettings(true)} style={secondaryMenuBtnStyle}>画质与音频设置</button>
                <button onClick={() => { engineRef.current?.togglePause(false); setEntered(false); }} style={{ ...secondaryMenuBtnStyle, opacity: 0.72 }}>返回标题界面</button>
              </>
            )}
          </div>
        </div>
      )}

      {/* ===== BLACK BOX STORY LOG MODAL (SUBSTATION 03) ===== */}
      {hud.blackBoxOpen && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 50, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(6,10,18,0.72)', backdropFilter: 'blur(10px)' }}>
          <div style={{ width: 'min(520px, 90vw)', padding: '26px 30px', borderRadius: 20, background: 'rgba(12,18,30,0.95)', border: '1px solid rgba(100,224,218,0.42)', color: '#e6f2f4' }}>
            <div style={{ fontSize: 10, letterSpacing: '0.24em', color: '#70e2dc' }}>NIGHT-SHIFT RECORD · 03:14</div>
            <h3 style={{ margin: '8px 0 14px', fontSize: 18, fontWeight: 400 }}>三号变电站 · 当晚检修录音</h3>
            <p style={{ fontSize: 14, lineHeight: 1.82, color: 'rgba(228,238,242,0.88)' }}>
              「北区母线扛不住了，我先把闸刀掰到隔离位，好让钟楼和底商的备用电撑住。那枚铜牌别交给管处的人，压在你姐的旧包底下就行。等天亮以后，或者哪天有人再敲那四下试音码，把街上的灯接回去。」
            </p>
            <div style={{ marginTop: 18, textAlign: 'right' }}>
              <button onClick={() => engineRef.current?.dismissBlackBox()} style={primaryMenuBtnStyle}>收起记录</button>
            </div>
          </div>
        </div>
      )}

      {/* ===== COLLECTIBLE DISCOVERY CARD ===== */}
      {hud.collectedCard && (() => {
        const def = COLLECTIBLE_DEFS[hud.collectedCard];
        return (
          <div style={{ position: 'fixed', inset: 0, zIndex: 52, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(8,12,24,0.68)', backdropFilter: 'blur(10px)' }}>
            <div style={{ width: 'min(440px, 90vw)', padding: '28px 30px', borderRadius: 22, background: 'linear-gradient(160deg, rgba(18,24,42,0.96), rgba(12,16,28,0.98))', border: `1px solid ${def.accentColor}88`, textAlign: 'center', color: '#f6eee0', boxShadow: `0 0 60px ${def.accentColor}28` }}>
              <Sparkles size={28} color={def.accentColor} style={{ margin: '0 auto 10px' }} />
              <div style={{ fontSize: 10, letterSpacing: '0.26em', color: def.accentColor }}>{def.shortTag}</div>
              <div style={{ fontSize: 22, fontWeight: 400, marginTop: 6 }}>{def.name}</div>
              <p style={{ fontSize: 13, lineHeight: 1.75, color: 'rgba(232,226,216,0.84)', marginTop: 12 }}>{def.lore}</p>
              <div style={{ fontSize: 11, color: '#8ae4bc', marginTop: 10 }}>已带回 58F 公寓展示 · 探索奖励 +¥40</div>
              <button onClick={() => engineRef.current?.dismissCollectedCard()} style={{ ...primaryMenuBtnStyle, marginTop: 18 }}>收入收藏</button>
            </div>
          </div>
        );
      })()}

      {/* ===== CHAPTER 1 COMPLETION EPILOGUE CARD ===== */}
      {hud.endingOpen && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 55, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(8,12,24,0.78)', backdropFilter: 'blur(14px)' }}>
          <div style={{ width: 'min(520px, 92vw)', padding: '34px 36px', borderRadius: 24, background: 'linear-gradient(165deg, rgba(18,25,46,0.96), rgba(12,16,30,0.98))', border: '1px solid rgba(244,202,140,0.48)', textAlign: 'center', color: '#f8f0e2' }}>
            <div style={{ fontSize: 11, letterSpacing: '0.32em', color: 'rgba(244,202,140,0.82)' }}>PROLOGUE COMPLETE</div>
            <h2 style={{ margin: '10px 0 8px', fontSize: 30, fontWeight: 300, letterSpacing: '0.18em' }}>雨夜暂歇</h2>
            <p style={{ fontSize: 14, lineHeight: 1.8, color: 'rgba(235,228,218,0.84)' }}>
              主街的灯亮回来了。桌上那张 03:14 的旧票据还在，终端里刚进了一条新留言。
            </p>
            <div style={{ display: 'flex', justifyContent: 'space-around', margin: '22px 0', padding: '14px 0', borderTop: '1px solid rgba(255,255,255,0.1)', borderBottom: '1px solid rgba(255,255,255,0.1)' }}>
              <div>
                <div style={{ fontSize: 20, color: '#f4cf8e' }}>{hud.save.collectibles.length} / 5</div>
                <div style={{ fontSize: 11, color: 'rgba(220,224,235,0.62)' }}>稀有收藏</div>
              </div>
              <div>
                <div style={{ fontSize: 20, color: '#7ee6dc' }}>{hud.save.upgrades.length} / 5</div>
                <div style={{ fontSize: 11, color: 'rgba(220,224,235,0.62)' }}>公寓成长</div>
              </div>
              <div>
                <div style={{ fontSize: 20, color: '#f4cf8e' }}>¥{hud.credits}</div>
                <div style={{ fontSize: 11, color: 'rgba(220,224,235,0.62)' }}>剩余存款</div>
              </div>
            </div>
            <button onClick={() => engineRef.current?.dismissEnding()} style={primaryMenuBtnStyle}>继续自由探索</button>
          </div>
        </div>
      )}

      {/* ===== CONTEXTUAL BOTTOM ACTION PILL ===== */}
      {entered && !hud.introActive && !hud.terminalOpen && !hud.sealInspectOpen && !hud.breakerModal && !hud.pauseOpen && !hud.dialogueLine && !hud.endingOpen && (
        <>
          <div style={{ position: 'absolute', bottom: 22, left: '50%', transform: 'translateX(-50%)', display: 'flex', alignItems: 'center', gap: 8, padding: '8px 15px', borderRadius: 999, background: 'rgba(10, 16, 30, 0.78)', border: '1px solid rgba(245, 224, 192, 0.28)', boxShadow: '0 8px 24px rgba(0,0,0,0.38)', backdropFilter: 'blur(12px)', fontSize: 13.5, color: '#f4ede0', zIndex: 10, whiteSpace: 'nowrap' }}>
            {hud.activeScene === 'apartment' ? (
              <>
                {hud.nearTerminal && !hud.seated && !hud.save.flags.sealInspected && (
                  <button onClick={() => engineRef.current?.openSealInspect(true)} style={pillStyle(true)}>
                    <Sparkles size={15} /><span>查验封签 E</span>
                  </button>
                )}
                {hud.nearTerminal && !hud.seated && (
                  <button onClick={() => engineRef.current?.toggleTerminal(true)} style={pillStyle(Boolean(hud.save.flags.sealInspected))}>
                    <Smartphone size={15} /><span>星火终端 Tab</span>
                  </button>
                )}
                <button onClick={() => engineRef.current?.toggleSit()} style={pillStyle(hud.seated || hud.nearSofa)}>
                  <Armchair size={15} /><span>{hud.seated ? '起身 E' : '静坐 E'}</span>
                </button>
                <button onClick={() => engineRef.current?.toggleLights()} style={pillStyle(hud.lightsOn)}>
                  <Lamp size={15} /><span>{hud.lightsOn ? '主灯 L' : '夜灯 L'}</span>
                </button>
                <button onClick={() => engineRef.current?.toggleMusic()} style={pillStyle(hud.musicOn)}>
                  <Music size={15} /><span>{hud.musicOn ? '音乐 N' : '静音 N'}</span>
                </button>
                <button onClick={() => engineRef.current?.cycleRain()} style={pillStyle(true)}>
                  <CloudRain size={15} /><span>雨声 R</span>
                </button>
                <button onClick={() => engineRef.current?.switchScene('district', '电梯下行 · 58F → 1F 潮汐街区')} style={pillStyle(true)}>
                  <ArrowUpDown size={15} /><span>下楼 G</span>
                </button>
              </>
            ) : hud.activeScene === 'substation' ? (
              <>
                {hud.substationPrompt && (
                  <button onClick={() => engineRef.current?.handleSubstationInteract()} style={pillStyle(true)}>
                    <Sparkles size={15} /><span>{hud.substationPrompt}</span>
                  </button>
                )}
                <button onClick={() => engineRef.current?.toggleMusic()} style={pillStyle(hud.musicOn)}>
                  <Music size={15} /><span>{hud.musicOn ? '氛围 N' : '静音 N'}</span>
                </button>
              </>
            ) : hud.activeScene === 'district' ? (
              <>
                {hud.district?.nearRamenBreaker && (
                  <button onClick={() => engineRef.current?.handleDistrictInteract()} style={pillStyle(true)}><Wrench size={15} /><span>抢修跳闸电箱 E</span></button>
                )}
                {hud.district?.nearStreetBox && (
                  <button onClick={() => engineRef.current?.handleDistrictInteract()} style={pillStyle(true)}><Wrench size={15} /><span>检修配电箱 E</span></button>
                )}
                {hud.district?.nearSatchel && (
                  <button onClick={() => engineRef.current?.handleDistrictInteract()} style={pillStyle(true)}><Sparkles size={15} /><span>查验防水包 E</span></button>
                )}
                {hud.district?.nearBookshopDrop && (
                  <button onClick={() => engineRef.current?.handleDistrictInteract()} style={pillStyle(true)}><Package size={15} /><span>放下热汤 E</span></button>
                )}
                {hud.district?.nearSkywalkCapsule && (
                  <button onClick={() => engineRef.current?.handleDistrictInteract()} style={pillStyle(true)}><Sparkles size={15} /><span>接通收音盒 E</span></button>
                )}
                {hud.district?.nearAstrolabeHub && (
                  <button onClick={() => engineRef.current?.handleDistrictInteract()} style={pillStyle(true)}><Wrench size={15} /><span>合上主闸 E</span></button>
                )}
                {hud.district?.nearCollectible && (
                  <button onClick={() => engineRef.current?.handleDistrictInteract()} style={pillStyle(true)}><Sparkles size={15} /><span>查看物品 E</span></button>
                )}
                {hud.district?.nearSubstationHatch && (
                  <button onClick={() => engineRef.current?.handleDistrictInteract()} style={pillStyle(true)}><DoorOpen size={15} /><span>{hud.save.flags.substationUnlocked ? '进入三号变电站 E' : '查看上锁铁门 E'}</span></button>
                )}
                {hud.district?.nearNPC && (
                  <button onClick={() => engineRef.current?.handleDistrictInteract()} style={pillStyle(true)}><MessageCircle size={15} /><span>与{hud.district.nearNPC.label}交谈 E</span></button>
                )}
                {!hud.district?.nearNPC && hud.district?.nearMinorNPC && (
                  <button onClick={() => engineRef.current?.handleDistrictInteract()} style={pillStyle(true)}><MessageCircle size={15} /><span>与{hud.district.nearMinorNPC.label}搭话 E</span></button>
                )}
                {hud.district?.nearElevator && (
                  <button onClick={() => engineRef.current?.handleDistrictInteract()} style={pillStyle(true)}><ArrowUpDown size={15} /><span>回 58F 公寓 E</span></button>
                )}
                {hud.district?.nearSkywalkLift && (
                  <button onClick={() => engineRef.current?.handleDistrictInteract()} style={pillStyle(true)}><ArrowUpDown size={15} /><span>{hud.district.onSkywalk ? '降回街面 E' : '乘电梯上天桥 E'}</span></button>
                )}
                {hud.district?.nearCathedralGate && (
                  <button onClick={() => engineRef.current?.handleDistrictInteract()} style={pillStyle(true)}><Church size={15} /><span>前往圣光大教堂 E</span></button>
                )}
                {(hud.seated || hud.district?.nearSeat) && (
                  <button onClick={() => engineRef.current?.toggleDistrictSit()} style={pillStyle(true)}><Armchair size={15} /><span>{hud.seated ? '起身 E' : `坐下 E`}</span></button>
                )}
                <button onClick={() => engineRef.current?.toggleMusic()} style={pillStyle(hud.musicOn)}><Music size={15} /><span>{hud.musicOn ? '音景 N' : '静音 N'}</span></button>
              </>
            ) : (
              <>
                {hud.nearClimaxStand && (
                  <button onClick={() => engineRef.current?.handleCathedralInteract()} style={pillStyle(true)}><Sparkles size={15} /><span>接通烛台线路 E</span></button>
                )}
                {hud.cathedral?.nearSister && (
                  <button onClick={() => engineRef.current?.handleCathedralInteract()} style={pillStyle(true)}><MessageCircle size={15} /><span>与瑟琳交谈 E</span></button>
                )}
                {hud.cathedral?.nearCandle && !hud.nearClimaxStand && (
                  <button onClick={() => engineRef.current?.handleCathedralInteract()} style={pillStyle(true)}><Flame size={15} /><span>点烛 E</span></button>
                )}
                <button onClick={() => engineRef.current?.toggleCathedralSit()} style={pillStyle(Boolean(hud.seated || hud.cathedral?.nearPew))}>
                  <Armchair size={15} /><span>{hud.seated ? '起身 E' : '静坐 E'}</span>
                </button>
                <button onClick={() => engineRef.current?.toggleMusic()} style={pillStyle(hud.musicOn)}>
                  <Music size={15} /><span>{hud.musicOn ? '圣咏 N' : '静音 N'}</span>
                </button>
              </>
            )}
          </div>

          {/* Persistent legible bottom-right control reference */}
          <div
            style={{
              position: 'absolute',
              right: 20,
              bottom: 20,
              padding: '6px 12px',
              borderRadius: 10,
              background: 'rgba(10, 15, 26, 0.68)',
              border: '1px solid rgba(255, 255, 255, 0.12)',
              color: 'rgba(232, 228, 220, 0.84)',
              fontSize: 12,
              letterSpacing: '0.03em',
              backdropFilter: 'blur(8px)',
              pointerEvents: 'none',
              zIndex: 9,
            }}
          >
            WASD 移动 · Shift 跑 · 拖拽/点击 视角 · E 互动
          </div>
        </>
      )}
    </div>
  );
}

const primaryMenuBtnStyle: React.CSSProperties = {
  padding: '11px 30px',
  borderRadius: 999,
  border: '1px solid rgba(244, 202, 140, 0.65)',
  background: 'rgba(238, 186, 118, 0.20)',
  color: '#fff2d8',
  fontSize: 14,
  letterSpacing: '0.18em',
  cursor: 'pointer',
  backdropFilter: 'blur(10px)',
};

const secondaryMenuBtnStyle: React.CSSProperties = {
  padding: '10px 26px',
  borderRadius: 999,
  border: '1px solid rgba(255, 255, 255, 0.2)',
  background: 'rgba(18, 26, 48, 0.56)',
  color: '#e6dccb',
  fontSize: 13,
  letterSpacing: '0.14em',
  cursor: 'pointer',
  backdropFilter: 'blur(10px)',
};

function navPillStyle(active: boolean): React.CSSProperties {
  return {
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    padding: '6px 13px',
    borderRadius: 999,
    border: active ? '1px solid rgba(244, 202, 140, 0.78)' : '1px solid rgba(244, 202, 140, 0.34)',
    background: active ? 'rgba(22, 28, 44, 0.90)' : 'rgba(10, 15, 28, 0.78)',
    color: active ? '#ffeed0' : '#ede2d0',
    fontSize: 13,
    fontWeight: 500,
    letterSpacing: '0.04em',
    backdropFilter: 'blur(10px)',
    cursor: 'pointer',
    boxShadow: active ? '0 0 12px rgba(244, 202, 140, 0.18)' : 'none',
  };
}

function pillStyle(active: boolean): React.CSSProperties {
  return {
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    padding: '5px 12px',
    borderRadius: 999,
    border: 'none',
    background: active ? 'rgba(238, 186, 118, 0.28)' : 'transparent',
    color: active ? '#ffe8c2' : 'rgba(226, 222, 214, 0.78)',
    cursor: 'pointer',
    fontSize: 13.5,
    fontWeight: active ? 500 : 400,
    letterSpacing: '0.03em',
  };
}
