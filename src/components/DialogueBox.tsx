import React, { useEffect, useState } from 'react';
import { FastForward } from 'lucide-react';
import type { DialogueChoice, DialogueLine } from '../game/types';

interface Props {
  line: DialogueLine;
  trust?: number;
  credits: number;
  onChoose: (choice: DialogueChoice) => void;
}

export function DialogueBox({ line, trust, credits, onChoose }: Props) {
  const [shownLen, setShownLen] = useState(0);

  useEffect(() => {
    setShownLen(0);
    const id = window.setInterval(() => {
      setShownLen((prev) => {
        if (prev >= line.text.length) {
          clearInterval(id);
          return prev;
        }
        return prev + 2;
      });
    }, 24);
    return () => clearInterval(id);
  }, [line.id, line.text]);

  const fullyShown = shownLen >= line.text.length;

  return (
    <div
      style={{
        position: 'fixed',
        bottom: 78,
        left: '50%',
        transform: 'translateX(-50%)',
        width: 'min(660px, 90vw)',
        padding: '18px 24px',
        borderRadius: 18,
        background: 'rgba(11, 16, 30, 0.86)',
        border: '1px solid rgba(244, 202, 140, 0.34)',
        boxShadow: '0 18px 48px rgba(0,0,0,0.48)',
        backdropFilter: 'blur(16px)',
        color: '#f6eee2',
        zIndex: 35,
      }}
      onClick={() => {
        if (!fullyShown) setShownLen(line.text.length);
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span style={{ fontSize: 13, letterSpacing: '0.16em', color: '#f4cc8a', fontWeight: 500 }}>{line.speaker}</span>
          <span style={{ fontSize: 11, color: 'rgba(220,224,235,0.58)' }}>{line.role}</span>
          {typeof trust === 'number' && (
            <div style={{ display: 'flex', gap: 4, marginLeft: 4 }} title="羁绊信任">
              {[0, 1, 2].map((i) => (
                <span key={i} style={{ width: 6, height: 6, borderRadius: 99, background: i < trust ? '#f4c278' : 'rgba(255,255,255,0.18)' }} />
              ))}
            </div>
          )}
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span style={{ fontSize: 11, color: 'rgba(220,224,235,0.58)' }}>余额 ¥{credits}</span>
          {!fullyShown && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                setShownLen(line.text.length);
              }}
              style={{ display: 'inline-flex', alignItems: 'center', gap: 3, background: 'transparent', border: 'none', color: 'rgba(244,202,140,0.75)', fontSize: 11, cursor: 'pointer' }}
            >
              <FastForward size={12} /> 快进
            </button>
          )}
        </div>
      </div>

      <div style={{ fontSize: 15, lineHeight: 1.76, color: 'rgba(246, 239, 228, 0.95)', minHeight: 52, marginBottom: 14 }}>
        {line.text.slice(0, shownLen)}
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
        {line.choices.map((c, idx) => {
          const isBuy = c.action?.type === 'buy';
          const price = c.action?.type === 'buy' ? c.action.price : 0;
          const locked = isBuy && price > credits;
          return (
            <button
              key={idx}
              disabled={locked}
              onClick={(e) => {
                e.stopPropagation();
                onChoose(c);
              }}
              style={{
                padding: '7px 14px',
                borderRadius: 999,
                border: isBuy ? '1px solid rgba(110, 222, 216, 0.42)' : '1px solid rgba(244, 202, 140, 0.38)',
                background: locked ? 'rgba(255,255,255,0.04)' : isBuy ? 'rgba(110, 222, 216, 0.14)' : 'rgba(244, 202, 140, 0.14)',
                color: locked ? 'rgba(210,214,224,0.38)' : isBuy ? '#ccf5f0' : '#fae8c6',
                fontSize: 12,
                cursor: locked ? 'default' : 'pointer',
              }}
            >
              {c.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
