import React from 'react';
import type { GameSettings, QualityPreset } from '../game/types';

interface Props {
  settings: GameSettings;
  onChange: (patch: Partial<GameSettings>) => void;
  onClose?: () => void;
}

export function SettingsPanel({ settings, onChange, onClose }: Props) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16, width: '100%' }}>
      <div>
        <div style={{ fontSize: 11, letterSpacing: '0.16em', color: 'rgba(244,202,140,0.75)', marginBottom: 8 }}>画质预设</div>
        <div style={{ display: 'flex', gap: 8 }}>
          {([
            ['high', '高（1440p）'],
            ['medium', '中（平衡）'],
            ['low', '低（流畅）'],
          ] as Array<[QualityPreset, string]>).map(([q, lbl]) => (
            <button
              key={q}
              onClick={() => onChange({ quality: q })}
              style={{
                flex: 1,
                padding: '7px 10px',
                borderRadius: 999,
                border: settings.quality === q ? '1px solid rgba(244,202,140,0.6)' : '1px solid rgba(255,255,255,0.14)',
                background: settings.quality === q ? 'rgba(244,202,140,0.22)' : 'rgba(255,255,255,0.04)',
                color: settings.quality === q ? '#ffefd0' : 'rgba(220,224,235,0.72)',
                fontSize: 12,
                cursor: 'pointer',
              }}
            >
              {lbl}
            </button>
          ))}
        </div>
      </div>

      <SliderRow label="主音量" value={settings.masterVolume} min={0} max={1} step={0.05} onChange={(v) => onChange({ masterVolume: v })} />
      <SliderRow label="视角灵敏度" value={settings.mouseSens} min={0.4} max={2.0} step={0.1} onChange={(v) => onChange({ mouseSens: v })} />

      <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: 13, cursor: 'pointer' }}>
        <span>显示微光目标引导</span>
        <input type="checkbox" checked={settings.showBeacon} onChange={(e) => onChange({ showBeacon: e.target.checked })} />
      </label>

      {onClose && (
        <button
          onClick={onClose}
          style={{
            marginTop: 6,
            padding: '8px 20px',
            borderRadius: 999,
            border: '1px solid rgba(244,202,140,0.45)',
            background: 'rgba(244,202,140,0.16)',
            color: '#ffefd0',
            fontSize: 12,
            cursor: 'pointer',
          }}
        >
          完成
        </button>
      )}
    </div>
  );
}

function SliderRow({ label, value, min, max, step, onChange }: { label: string; value: number; min: number; max: number; step: number; onChange: (v: number) => void }) {
  return (
    <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 12, color: 'rgba(232,226,216,0.85)' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
        <span>{label}</span>
        <span style={{ color: '#f4cf8e' }}>{Math.round(value * 100)}%</span>
      </div>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(parseFloat(e.target.value))} />
    </label>
  );
}
