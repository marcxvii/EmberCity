import React, { useEffect, useState } from 'react';
import { FastForward } from 'lucide-react';
import type { DialogueChoice, DialogueLine, NPCId } from '../game/types';

interface Props {
  line: DialogueLine;
  trust?: number;
  credits: number;
  onChoose: (choice: DialogueChoice) => void;
}

interface CharacterStyle {
  accent: string;
  softBg: string;
  monogram: string;
}

const SPEAKER_STYLES: Record<NPCId, CharacterStyle> = {
  master_lin: {
    accent: '#e89c52',
    softBg: 'rgba(232, 156, 82, 0.14)',
    monogram: '林',
  },
  mechanic_kai: {
    accent: '#58c9c2',
    softBg: 'rgba(88, 201, 194, 0.14)',
    monogram: '凯',
  },
  barista_nora: {
    accent: '#e6a6b4',
    softBg: 'rgba(230, 166, 180, 0.14)',
    monogram: '诺',
  },
  sister_serene: {
    accent: '#b8c4e8',
    softBg: 'rgba(184, 196, 232, 0.14)',
    monogram: '瑟',
  },
};

function resolveSpeakerStyle(line: DialogueLine): CharacterStyle {
  if (line.npcId && SPEAKER_STYLES[line.npcId]) return SPEAKER_STYLES[line.npcId];
  const sp = line.speaker;
  if (sp.includes('林伯')) return SPEAKER_STYLES.master_lin;
  if (sp.includes('陆凯') || sp.includes('Kai')) return SPEAKER_STYLES.mechanic_kai;
  if (sp.includes('林诺') || sp.includes('Nora')) return SPEAKER_STYLES.barista_nora;
  if (sp.includes('瑟琳') || sp.includes('Serene')) return SPEAKER_STYLES.sister_serene;
  return {
    accent: '#e0bf84',
    softBg: 'rgba(224, 191, 132, 0.12)',
    monogram: sp.trim().charAt(0) || '余',
  };
}

function AvatarEmblem({ npcId, style }: { npcId?: NPCId; style: CharacterStyle }) {
  return (
    <div
      style={{
        position: 'relative',
        width: 44,
        height: 44,
        borderRadius: 12,
        background: `linear-gradient(145deg, ${style.softBg}, rgba(10, 13, 22, 0.85))`,
        border: `1px solid ${style.accent}66`,
        boxShadow: `0 0 18px ${style.accent}22`,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        flexShrink: 0,
        overflow: 'hidden',
      }}
    >
      {/* Minimalist stylized geometric motif tailored to each character */}
      <svg
        width="44"
        height="44"
        viewBox="0 0 44 44"
        fill="none"
        style={{ position: 'absolute', inset: 0, opacity: 0.32 }}
      >
        {npcId === 'master_lin' && (
          <>
            <path d="M12 28c0 5.5 4.5 9 10 9s10-3.5 10-9H12z" stroke={style.accent} strokeWidth="1.4" />
            <path d="M17 12c0 3-2 3.5-2 6.5M22 10c0 3.5-2 4-2 7.5M27 12c0 3-2 3.5-2 6.5" stroke={style.accent} strokeWidth="1.2" strokeLinecap="round" />
          </>
        )}
        {npcId === 'mechanic_kai' && (
          <>
            <polygon points="22,6 35,14 35,30 22,38 9,30 9,14" stroke={style.accent} strokeWidth="1.3" />
            <circle cx="22" cy="22" r="6" stroke={style.accent} strokeWidth="1.1" strokeDasharray="3 2" />
          </>
        )}
        {npcId === 'barista_nora' && (
          <>
            <circle cx="22" cy="22" r="14" stroke={style.accent} strokeWidth="1.2" />
            <circle cx="22" cy="22" r="9.5" stroke={style.accent} strokeWidth="0.9" strokeDasharray="4 3" />
          </>
        )}
        {npcId === 'sister_serene' && (
          <>
            <circle cx="22" cy="22" r="14" stroke={style.accent} strokeWidth="1.1" />
            <path d="M22 6v32M6 22h32M11 11l22 22M33 11L11 33" stroke={style.accent} strokeWidth="0.85" />
          </>
        )}
        {!npcId && <circle cx="22" cy="22" r="13" stroke={style.accent} strokeWidth="1.1" />}
      </svg>
      <span
        style={{
          position: 'relative',
          fontSize: 18,
          fontWeight: 600,
          color: style.accent,
          letterSpacing: '0.02em',
          textShadow: '0 2px 6px rgba(0,0,0,0.65)',
        }}
      >
        {style.monogram}
      </span>
    </div>
  );
}

export function DialogueBox({ line, trust, credits, onChoose }: Props) {
  const [shownLen, setShownLen] = useState(0);
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const style = resolveSpeakerStyle(line);

  useEffect(() => {
    setShownLen(0);
    setHoveredIdx(null);
    const id = window.setInterval(() => {
      setShownLen((prev) => {
        if (prev >= line.text.length) {
          window.clearInterval(id);
          return prev;
        }
        return prev + 2;
      });
    }, 22);
    return () => window.clearInterval(id);
  }, [line.id, line.text]);

  const fullyShown = shownLen >= line.text.length;

  // Keyboard navigation: Space skips typewriter, Digit1..Digit4 triggers numbered choice
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        if (!fullyShown) {
          e.preventDefault();
          e.stopPropagation();
          setShownLen(line.text.length);
        }
        return;
      }

      const match = /^(?:Digit|Numpad)([1-4])$/.exec(e.code);
      if (!match) return;
      const idx = parseInt(match[1], 10) - 1;
      const choice = line.choices[idx];
      if (!choice) return;
      const isBuy = choice.action?.type === 'buy';
      const price = choice.action?.type === 'buy' ? choice.action.price : 0;
      const locked = Boolean(choice.disabledReason) || (isBuy && price > credits);
      if (locked) return;

      e.preventDefault();
      e.stopPropagation();
      onChoose(choice);
    };

    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [fullyShown, line.choices, line.text.length, credits, onChoose]);

  const showTrust = typeof trust === 'number' && Boolean(line.npcId);

  return (
    <div
      style={{
        position: 'fixed',
        bottom: 42,
        left: '50%',
        transform: 'translateX(-50%)',
        width: 'min(820px, 94vw)',
        borderRadius: 18,
        background: 'linear-gradient(168deg, rgba(16, 20, 32, 0.94) 0%, rgba(10, 13, 22, 0.96) 100%)',
        border: `1px solid ${style.accent}44`,
        boxShadow: '0 22px 60px rgba(0, 0, 0, 0.62), inset 0 1px 0 rgba(255, 255, 255, 0.06)',
        backdropFilter: 'blur(18px)',
        color: '#f5ede2',
        zIndex: 35,
        overflow: 'hidden',
      }}
      onClick={() => {
        if (!fullyShown) setShownLen(line.text.length);
      }}
    >
      {/* Subtle character accent stripe along left edge */}
      <div
        style={{
          position: 'absolute',
          left: 0,
          top: 0,
          bottom: 0,
          width: 4,
          background: `linear-gradient(180deg, ${style.accent} 0%, ${style.accent}55 100%)`,
        }}
      />

      <div style={{ padding: '18px 24px 18px 26px' }}>
        {/* Header: Emblem + Name + Role + Trust pips + Credits */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 12,
            marginBottom: 14,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <AvatarEmblem npcId={line.npcId} style={style} />
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <span
                  style={{
                    fontSize: 17,
                    letterSpacing: '0.1em',
                    color: style.accent,
                    fontWeight: 600,
                  }}
                >
                  {line.speaker}
                </span>
                {showTrust && (
                  <div
                    style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}
                    title={`羁绊信任 ${trust}/3`}
                  >
                    {[0, 1, 2].map((i) => (
                      <span
                        key={i}
                        style={{
                          width: 7,
                          height: 7,
                          borderRadius: '50%',
                          background: i < (trust ?? 0) ? style.accent : 'rgba(255,255,255,0.14)',
                          boxShadow: i < (trust ?? 0) ? `0 0 6px ${style.accent}88` : 'none',
                        }}
                      />
                    ))}
                  </div>
                )}
              </div>
              <div style={{ fontSize: 13, color: 'rgba(220, 224, 236, 0.68)', marginTop: 2 }}>
                {line.role}
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <span
              style={{
                fontSize: 13,
                color: '#f2cf8e',
                padding: '4px 11px',
                borderRadius: 999,
                background: 'rgba(242, 207, 142, 0.12)',
                border: '1px solid rgba(242, 207, 142, 0.3)',
                fontVariantNumeric: 'tabular-nums',
              }}
            >
              余额 ¥{credits}
            </span>
            {!fullyShown && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setShownLen(line.text.length);
                }}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 4,
                  background: 'transparent',
                  border: 'none',
                  color: `${style.accent}cc`,
                  fontSize: 11,
                  cursor: 'pointer',
                  padding: 0,
                }}
              >
                <FastForward size={12} /> Space 快进
              </button>
            )}
          </div>
        </div>

        {/* Body text (crisp readable 17-19px editorial narrative line) */}
        <div
          style={{
            fontSize: 'clamp(17px, 1.25vw, 19px)',
            lineHeight: 1.78,
            color: 'rgba(249, 244, 236, 0.98)',
            minHeight: 62,
            marginBottom: 16,
            letterSpacing: '0.015em',
          }}
        >
          {line.text.slice(0, shownLen)}
          {!fullyShown && (
            <span
              style={{
                display: 'inline-block',
                width: 2,
                height: 16,
                marginLeft: 3,
                verticalAlign: '-2px',
                background: style.accent,
                opacity: 0.78,
              }}
            />
          )}
        </div>

        {/* Subtle divider */}
        <div
          style={{
            height: 1,
            background: `linear-gradient(90deg, ${style.accent}44 0%, rgba(255,255,255,0.06) 100%)`,
            marginBottom: 12,
          }}
        />

        {/* Numbered narrative reply options (1..4) */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {line.choices.map((c, idx) => {
            const isBuy = c.action?.type === 'buy';
            const price = c.action?.type === 'buy' ? c.action.price : 0;
            const cantAfford = isBuy && price > credits;
            const locked = Boolean(c.disabledReason) || cantAfford;
            const ext = c as DialogueChoice & { tag?: string; tone?: string };
            const hintTag = ext.tag ?? ext.tone;
            const isHovered = hoveredIdx === idx && !locked;

            return (
              <button
                key={idx}
                type="button"
                disabled={locked}
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
                onClick={(e) => {
                  e.stopPropagation();
                  onChoose(c);
                }}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 11,
                  width: '100%',
                  padding: '11px 15px',
                  borderRadius: 11,
                  border: locked
                    ? '1px solid rgba(255,255,255,0.05)'
                    : isHovered
                      ? isBuy
                        ? '1px solid rgba(110, 222, 216, 0.56)'
                        : `1px solid ${style.accent}88`
                      : isBuy
                        ? '1px solid rgba(110, 222, 216, 0.24)'
                        : '1px solid rgba(255,255,255,0.11)',
                  background: locked
                    ? 'rgba(255,255,255,0.025)'
                    : isHovered
                      ? isBuy
                        ? 'rgba(110, 222, 216, 0.14)'
                        : style.softBg
                      : 'rgba(255,255,255,0.04)',
                  color: locked
                    ? 'rgba(205, 212, 224, 0.36)'
                    : isBuy
                      ? '#d2f6f1'
                      : '#f9f2e6',
                  fontSize: 'clamp(14.5px, 1.05vw, 16px)',
                  textAlign: 'left',
                  cursor: locked ? 'default' : 'pointer',
                  transition: 'background 140ms ease, border-color 140ms ease, transform 140ms ease',
                  transform: isHovered ? 'translateX(3px)' : 'none',
                }}
              >
                <kbd
                  style={{
                    minWidth: 24,
                    height: 24,
                    borderRadius: 6,
                    border: locked
                      ? '1px solid rgba(255,255,255,0.08)'
                      : `1px solid ${isBuy ? 'rgba(110,222,216,0.45)' : `${style.accent}66`}`,
                    background: locked
                      ? 'rgba(255,255,255,0.03)'
                      : isBuy
                        ? 'rgba(110,222,216,0.12)'
                        : `${style.accent}18`,
                    color: locked ? 'rgba(205,212,224,0.34)' : isBuy ? '#9beee6' : style.accent,
                    fontSize: 12.5,
                    fontWeight: 600,
                    fontFamily: 'inherit',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                  }}
                >
                  {idx + 1}
                </kbd>

                <span style={{ flex: 1, lineHeight: 1.4 }}>{c.label}</span>

                {hintTag && (
                  <span
                    style={{
                      fontSize: 10.5,
                      padding: '1px 7px',
                      borderRadius: 999,
                      border: '1px solid rgba(255,255,255,0.14)',
                      color: 'rgba(224, 228, 240, 0.7)',
                    }}
                  >
                    {hintTag}
                  </span>
                )}

                {isBuy && (
                  <span
                    style={{
                      fontSize: 11,
                      padding: '2px 8px',
                      borderRadius: 999,
                      background: cantAfford
                        ? 'rgba(235, 110, 96, 0.14)'
                        : 'rgba(110, 222, 216, 0.16)',
                      border: cantAfford
                        ? '1px solid rgba(235, 110, 96, 0.35)'
                        : '1px solid rgba(110, 222, 216, 0.38)',
                      color: cantAfford ? '#f2a49a' : '#a8f2ea',
                      fontVariantNumeric: 'tabular-nums',
                    }}
                  >
                    {cantAfford ? `余额不足 · ¥${price}` : `¥${price}`}
                  </span>
                )}

                {c.disabledReason && !cantAfford && (
                  <span style={{ fontSize: 10.5, color: 'rgba(224, 174, 138, 0.65)' }}>
                    {c.disabledReason}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div style={{ marginTop: 10, fontSize: 12, color: 'rgba(218, 224, 238, 0.56)', textAlign: 'right', letterSpacing: '0.04em' }}>
          点击选项或按 1–4 选择 · Space 显示全文 · Esc 关闭
        </div>
      </div>
    </div>
  );
}
