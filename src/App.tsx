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
} from 'lucide-react';
import { EmberCityEngine, type HUDState } from './scene/EmberCityEngine';
import { EmberLinkModal } from './components/EmberLinkModal';
import { DialogueBox } from './components/DialogueBox';
import { SettingsPanel } from './components/SettingsPanel';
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
    pauseOpen: false,
    blackBoxOpen: false,
    collectedCard: null,
    endingOpen: false,
    waypoint: null,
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
            CHAPTER I · REKINDLE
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
          <div style={{ marginTop: 10, fontSize: 16, letterSpacing: '0.26em', color: 'rgba(232,220,202,0.82)' }}>
            余烬之城 · 第一章：重新点亮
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
          <div style={{ fontSize: 18, letterSpacing: '0.22em', fontWeight: 300, textShadow: '0 2px 16px rgba(0,0,0,0.75)' }}>
            失压第三年的雨夜 · 第 58 层
          </div>
          <div style={{ fontSize: 11, color: 'rgba(244,202,140,0.72)', marginTop: 8, letterSpacing: '0.14em' }}>点击或按空格跳过</div>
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
          <div style={{ marginTop: 32, width: 240, height: 2, background: 'rgba(255,255,255,0.14)', borderRadius: 2, overflow: 'hidden' }}>
            <div style={{ width: `${hud.loadingPct}%`, height: '100%', background: 'linear-gradient(90deg, #7ea6d9, #f2be78)', transition: 'width 0.3s ease' }} />
          </div>
          <div style={{ marginTop: 12, fontSize: 12, color: 'rgba(220,224,235,0.72)' }}>{hud.loadingLabel}</div>
        </div>
      )}

      {/* ===== DIEGETIC FLOATING WAYPOINT MARKER ===== */}
      {entered && hud.waypoint && !hud.introActive && !hud.terminalOpen && !hud.pauseOpen && !hud.dialogueLine && !hud.loadingScene && !hud.endingOpen && (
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
            opacity: hud.waypoint.crossScene ? 0.78 : 0.88,
          }}
        >
          <div style={{ width: 9, height: 9, transform: 'rotate(45deg)', border: `1.5px solid ${hud.waypoint.color}`, background: `${hud.waypoint.color}44`, boxShadow: `0 0 12px ${hud.waypoint.color}` }} />
          <div style={{ marginTop: 5, fontSize: 10, letterSpacing: '0.08em', color: '#f8eedc', textShadow: '0 1px 6px rgba(0,0,0,0.85)', whiteSpace: 'nowrap' }}>
            {hud.waypoint.dist >= 0 ? `${hud.waypoint.dist}m` : hud.waypoint.label}
          </div>
        </div>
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
        <div style={{ position: 'absolute', bottom: 72, left: '50%', transform: 'translateX(-50%)', padding: '8px 18px', borderRadius: 999, background: 'rgba(14, 22, 42, 0.86)', border: '1px solid rgba(120, 214, 210, 0.42)', color: '#e8f5f2', fontSize: 12, letterSpacing: '0.06em', backdropFilter: 'blur(12px)', zIndex: 32, maxWidth: '86vw', textAlign: 'center' }}>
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
            <button onClick={() => engineRef.current?.switchScene('district', '前往 1F 潮汐街区')} style={navPillStyle(hud.activeScene === 'district')}>
              <Compass size={13} /><span>潮汐街区</span>
            </button>
            <button onClick={() => engineRef.current?.switchScene('cathedral', '前往圣光大教堂')} style={navPillStyle(hud.activeScene === 'cathedral')}>
              <Church size={13} /><span>圣光大教堂</span>
            </button>
            <div style={{ padding: '5px 12px', borderRadius: 999, background: 'rgba(12,18,36,0.48)', border: '1px solid rgba(255,255,255,0.12)', fontSize: 11, color: '#f6d69c', backdropFilter: 'blur(8px)' }}>
              {hud.activeScene === 'district' && hud.district ? `${hud.district.zoneLabel} · ` : hud.activeScene === 'substation' ? '零灯变电站 · ' : ''}¥{hud.credits}
            </div>
          </div>

          <div style={{ position: 'absolute', top: 18, right: 20, zIndex: 14, display: 'flex', alignItems: 'center', gap: 8 }}>
            <button onClick={() => engineRef.current?.toggleTerminal()} style={navPillStyle(hud.terminalOpen)} title="星火终端 (Tab)">
              <Smartphone size={13} /><span>终端 Tab</span>
              {unread > 0 && <span style={{ width: 6, height: 6, borderRadius: 99, background: '#f0866a' }} />}
            </button>
            <button onClick={() => engineRef.current?.togglePause()} style={navPillStyle(hud.pauseOpen)} title="暂停 / 存档 (Esc)">
              <Pause size={13} />
            </button>
          </div>

          {/* Ultra-minimal Compact Active Quest Strip */}
          {activeQuest && activeObj && !hud.terminalOpen && !hud.pauseOpen && !hud.dialogueLine && !hud.endingOpen && (
            <div style={{ position: 'absolute', top: 60, left: 20, zIndex: 12, maxWidth: 340, padding: '8px 13px', borderRadius: 12, background: 'rgba(10,16,30,0.44)', borderLeft: '2px solid rgba(244,202,140,0.68)', backdropFilter: 'blur(8px)', pointerEvents: 'none' }}>
              <div style={{ fontSize: 10, letterSpacing: '0.16em', color: 'rgba(244,202,140,0.85)' }}>{activeQuest.title}</div>
              <div style={{ fontSize: 12, color: 'rgba(244,238,228,0.9)', marginTop: 2 }}>{activeObj.label}</div>
              {carryingDef && (
                <div style={{ fontSize: 10, color: '#7ee6e0', marginTop: 4, display: 'flex', alignItems: 'center', gap: 5 }}>
                  <Package size={11} /> 携带中：{carryingDef.name}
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

      {/* ===== EMBERLINK PERSONAL TERMINAL MODAL ===== */}
      {hud.terminalOpen && (
        <EmberLinkModal
          save={hud.save}
          onClose={() => engineRef.current?.toggleTerminal(false)}
          onMarkRead={(id) => engineRef.current?.markMessageRead(id)}
          onFocusQuest={(id) => engineRef.current?.focusQuest(id)}
          onBuyUpgrade={(id) => engineRef.current?.buyUpgrade(id)}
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
            <div style={{ fontSize: 10, letterSpacing: '0.24em', color: '#70e2dc' }}>BLACKBOX LOG · SURGE NIGHT 03:17</div>
            <h3 style={{ margin: '8px 0 14px', fontSize: 18, fontWeight: 400 }}>三号变电站 · 维修主管最后留言</h3>
            <p style={{ fontSize: 14, lineHeight: 1.82, color: 'rgba(228,238,242,0.88)' }}>
              「失压峰值已经越过保护阈值……如果不断开北区支路，圣光大教堂地下的避难电源也会跟着熔断。我把最后一格余电锁进了共振核心里，给楼下睡着的人留一条后路。等雨停一点，或者有人找到这枚音叉……替我把街灯重新点亮吧。」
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
            <div style={{ fontSize: 11, letterSpacing: '0.32em', color: 'rgba(244,202,140,0.82)' }}>CHAPTER I COMPLETE</div>
            <h2 style={{ margin: '10px 0 8px', fontSize: 30, fontWeight: 300, letterSpacing: '0.18em' }}>重新点亮</h2>
            <p style={{ fontSize: 14, lineHeight: 1.8, color: 'rgba(235,228,218,0.84)' }}>
              潮汐主街的暖光重新映在雨水上，圣光大教堂的钟声穿过了三年的沉寂。而你的终端里，刚收到一条来自外海二号浮标站的微弱回应……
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
      {entered && !hud.introActive && !hud.terminalOpen && !hud.pauseOpen && !hud.dialogueLine && !hud.endingOpen && (
        <div style={{ position: 'absolute', bottom: 22, left: '50%', transform: 'translateX(-50%)', display: 'flex', alignItems: 'center', gap: 10, padding: '7px 14px', borderRadius: 999, background: 'rgba(12, 18, 34, 0.48)', border: '1px solid rgba(245, 224, 192, 0.18)', backdropFilter: 'blur(10px)', fontSize: 12, color: 'rgba(240, 232, 220, 0.88)', zIndex: 10 }}>
          {hud.activeScene === 'apartment' ? (
            <>
              {hud.nearTerminal && !hud.seated && (
                <button onClick={() => engineRef.current?.toggleTerminal(true)} style={pillStyle(true)}>
                  <Smartphone size={14} /><span>星火终端 E</span>
                </button>
              )}
              <button onClick={() => engineRef.current?.toggleSit()} style={pillStyle(hud.seated || hud.nearSofa)}>
                <Armchair size={14} /><span>{hud.seated ? '起身 E' : '静坐 E'}</span>
              </button>
              <button onClick={() => engineRef.current?.toggleLights()} style={pillStyle(hud.lightsOn)}>
                <Lamp size={14} /><span>{hud.lightsOn ? '主灯 L' : '夜灯 L'}</span>
              </button>
              <button onClick={() => engineRef.current?.toggleMusic()} style={pillStyle(hud.musicOn)}>
                <Music size={14} /><span>{hud.musicOn ? '音乐 M' : '静音 M'}</span>
              </button>
              <button onClick={() => engineRef.current?.cycleRain()} style={pillStyle(true)}>
                <CloudRain size={14} /><span>雨声 R</span>
              </button>
              <button onClick={() => engineRef.current?.switchScene('district', '电梯下行 · 58F → 1F 潮汐街区')} style={pillStyle(true)}>
                <ArrowUpDown size={14} /><span>下楼 G</span>
              </button>
            </>
          ) : hud.activeScene === 'substation' ? (
            <>
              {hud.substationPrompt && (
                <button onClick={() => engineRef.current?.handleSubstationInteract()} style={pillStyle(true)}>
                  <Sparkles size={14} /><span>{hud.substationPrompt}</span>
                </button>
              )}
              <button onClick={() => engineRef.current?.toggleMusic()} style={pillStyle(hud.musicOn)}>
                <Music size={14} /><span>{hud.musicOn ? '氛围 M' : '静音 M'}</span>
              </button>
            </>
          ) : hud.activeScene === 'district' ? (
            <>
              {hud.district?.nearRamenBreaker && (
                <button onClick={() => engineRef.current?.handleDistrictInteract()} style={pillStyle(true)}><Wrench size={14} /><span>修复分流开关 E</span></button>
              )}
              {hud.district?.nearStreetBox && (
                <button onClick={() => engineRef.current?.handleDistrictInteract()} style={pillStyle(true)}><Wrench size={14} /><span>修复路灯配电箱 E</span></button>
              )}
              {hud.district?.nearBookshopDrop && (
                <button onClick={() => engineRef.current?.handleDistrictInteract()} style={pillStyle(true)}><Package size={14} /><span>送达豚骨汤 E</span></button>
              )}
              {hud.district?.nearSkywalkCapsule && (
                <button onClick={() => engineRef.current?.handleDistrictInteract()} style={pillStyle(true)}><Sparkles size={14} /><span>拾取信号密封筒 E</span></button>
              )}
              {hud.district?.nearAstrolabeHub && (
                <button onClick={() => engineRef.current?.handleDistrictInteract()} style={pillStyle(true)}><Wrench size={14} /><span>启动星盘枢纽 E</span></button>
              )}
              {hud.district?.nearCollectible && (
                <button onClick={() => engineRef.current?.handleDistrictInteract()} style={pillStyle(true)}><Sparkles size={14} /><span>拾取藏品 E</span></button>
              )}
              {hud.district?.nearSubstationHatch && (
                <button onClick={() => engineRef.current?.handleDistrictInteract()} style={pillStyle(true)}><DoorOpen size={14} /><span>{hud.save.flags.substationUnlocked ? '进入三号变电站 E' : '查看上锁铁门 E'}</span></button>
              )}
              {hud.district?.nearNPC && (
                <button onClick={() => engineRef.current?.handleDistrictInteract()} style={pillStyle(true)}><MessageCircle size={14} /><span>与{hud.district.nearNPC.label}交谈 E</span></button>
              )}
              {!hud.district?.nearNPC && hud.district?.nearMinorNPC && (
                <button onClick={() => engineRef.current?.handleDistrictInteract()} style={pillStyle(true)}><MessageCircle size={14} /><span>与{hud.district.nearMinorNPC.label}搭话 E</span></button>
              )}
              {hud.district?.nearElevator && (
                <button onClick={() => engineRef.current?.handleDistrictInteract()} style={pillStyle(true)}><ArrowUpDown size={14} /><span>回 58F 公寓 E</span></button>
              )}
              {hud.district?.nearSkywalkLift && (
                <button onClick={() => engineRef.current?.handleDistrictInteract()} style={pillStyle(true)}><ArrowUpDown size={14} /><span>{hud.district.onSkywalk ? '降回街面 E' : '前往观景步道 E'}</span></button>
              )}
              {hud.district?.nearCathedralGate && (
                <button onClick={() => engineRef.current?.handleDistrictInteract()} style={pillStyle(true)}><Church size={14} /><span>步入圣光大教堂 E</span></button>
              )}
              {(hud.seated || hud.district?.nearSeat) && (
                <button onClick={() => engineRef.current?.toggleDistrictSit()} style={pillStyle(true)}><Armchair size={14} /><span>{hud.seated ? '起身 E' : `坐下 E`}</span></button>
              )}
              <button onClick={() => engineRef.current?.toggleMusic()} style={pillStyle(hud.musicOn)}><Music size={14} /><span>{hud.musicOn ? '音景 M' : '静音 M'}</span></button>
            </>
          ) : (
            <>
              {hud.nearClimaxStand && (
                <button onClick={() => engineRef.current?.handleCathedralInteract()} style={pillStyle(true)}><Sparkles size={14} /><span>点亮共振灯芯 E</span></button>
              )}
              {hud.cathedral?.nearSister && (
                <button onClick={() => engineRef.current?.handleCathedralInteract()} style={pillStyle(true)}><MessageCircle size={14} /><span>与瑟琳交谈 E</span></button>
              )}
              {hud.cathedral?.nearCandle && !hud.nearClimaxStand && (
                <button onClick={() => engineRef.current?.handleCathedralInteract()} style={pillStyle(true)}><Flame size={14} /><span>点烛 E</span></button>
              )}
              <button onClick={() => engineRef.current?.toggleCathedralSit()} style={pillStyle(Boolean(hud.seated || hud.cathedral?.nearPew))}>
                <Armchair size={14} /><span>{hud.seated ? '起身 E' : '静坐 E'}</span>
              </button>
              <button onClick={() => engineRef.current?.toggleMusic()} style={pillStyle(hud.musicOn)}>
                <Music size={14} /><span>{hud.musicOn ? '圣咏 M' : '静音 M'}</span>
              </button>
            </>
          )}
        </div>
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
    gap: 5,
    padding: '5px 12px',
    borderRadius: 999,
    border: active ? '1px solid rgba(244, 202, 140, 0.55)' : '1px solid rgba(244, 202, 140, 0.24)',
    background: active ? 'rgba(238, 186, 118, 0.24)' : 'rgba(12, 18, 36, 0.50)',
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
    background: active ? 'rgba(238, 186, 118, 0.24)' : 'transparent',
    color: active ? '#f8dfb8' : 'rgba(218, 214, 206, 0.65)',
    cursor: 'pointer',
    fontSize: 12,
    letterSpacing: '0.04em',
  };
}
