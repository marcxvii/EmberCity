import React from 'react';
import type { GameSettings, QualityPreset } from '../game/types';

interface Props {
  settings: GameSettings;
  onChange: (patch: Partial<GameSettings>) => void;
  onClose?: () => void;
}

const RENDER_SCALE_OPTIONS: Array<[number, string]> = [
  [0.75, '75%（流畅）'],
  [0.85, '85%（均衡）'],
  [1.0, '100%（原生）'],
];

export function SettingsPanel({ settings, onChange, onClose }: Props) {
  const renderScale = (settings as GameSettings & { renderScale?: number }).renderScale ?? 1.0;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16, width: '100%' }}>
      <style>{`
        .ec-range {
          -webkit-appearance: none;
          appearance: none;
          width: 100%;
          height: 4px;
          border-radius: 999px;
          outline: none;
          cursor: pointer;
        }
        .ec-range::-webkit-slider-thumb {
          -webkit-appearance: none;
          appearance: none;
          width: 14px;
          height: 14px;
          border-radius: 50%;
          background: #f4cf8e;
          border: 2px solid #0c1222;
          box-shadow: 0 0 8px rgba(244, 207, 142, 0.55);
          cursor: pointer;
        }
        .ec-range::-moz-range-thumb {
          width: 14px;
          height: 14px;
          border-radius: 50%;
          background: #f4cf8e;
          border: 2px solid #0c1222;
          box-shadow: 0 0 8px rgba(244, 207, 142, 0.55);
          cursor: pointer;
        }
      `}</style>

      <div>
        <div style={sectionLabelStyle}>画质预设</div>
        <div style={{ display: 'flex', gap: 8 }}>
          {([
            ['high', '高（1440p）'],
            ['medium', '中（平衡）'],
            ['low', '低（流畅）'],
          ] as Array<[QualityPreset, string]>).map(([q, lbl]) => (
            <button
              key={q}
              type="button"
              onClick={() => onChange({ quality: q })}
              style={pillBtnStyle(settings.quality === q)}
            >
              {lbl}
            </button>
          ))}
        </div>
      </div>

      <div>
        <div style={sectionLabelStyle}>渲染比例</div>
        <div style={{ display: 'flex', gap: 8 }}>
          {RENDER_SCALE_OPTIONS.map(([scale, lbl]) => (
            <button
              key={scale}
              type="button"
              onClick={() => onChange({ renderScale: scale } as Partial<GameSettings>)}
              style={pillBtnStyle(Math.abs(renderScale - scale) < 0.02)}
            >
              {lbl}
            </button>
          ))}
        </div>
      </div>

      <SliderRow
        label="主音量"
        value={settings.masterVolume}
        min={0}
        max={1}
        step={0.05}
        onChange={(v) => onChange({ masterVolume: v })}
      />
      <SliderRow
        label="音乐音量"
        value={settings.musicVolume ?? 0.7}
        min={0}
        max={1}
        step={0.05}
        onChange={(v) => onChange({ musicVolume: v })}
      />
      <SliderRow
        label="视角灵敏度"
        value={settings.mouseSens}
        min={0.4}
        max={2.0}
        step={0.1}
        onChange={(v) => onChange({ mouseSens: v })}
      />

      <button
        type="button"
        onClick={() => onChange({ showBeacon: !settings.showBeacon })}
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          width: '100%',
          padding: '8px 12px',
          borderRadius: 12,
          border: '1px solid rgba(255,255,255,0.09)',
          background: 'rgba(255,255,255,0.03)',
          color: '#efe6d8',
          fontSize: 12.5,
          cursor: 'pointer',
        }}
      >
        <span>显示微光目标引导</span>
        <span
          style={{
            position: 'relative',
            width: 34,
            height: 18,
            borderRadius: 999,
            background: settings.showBeacon ? 'rgba(244, 202, 136, 0.45)' : 'rgba(255,255,255,0.14)',
            border: settings.showBeacon ? '1px solid rgba(244,202,136,0.75)' : '1px solid rgba(255,255,255,0.2)',
            transition: 'background 150ms ease',
            display: 'inline-block',
          }}
        >
          <span
            style={{
              position: 'absolute',
              top: 2,
              left: settings.showBeacon ? 17 : 2,
              width: 12,
              height: 12,
              borderRadius: '50%',
              background: settings.showBeacon ? '#fff2d8' : 'rgba(220,226,238,0.65)',
              transition: 'left 150ms ease',
            }}
          />
        </span>
      </button>

      {/* Keybind quick reference */}
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'center',
          gap: '6px 12px',
          padding: '8px 10px',
          borderRadius: 10,
          background: 'rgba(255,255,255,0.025)',
          border: '1px solid rgba(255,255,255,0.06)',
          fontSize: 11,
          color: 'rgba(218, 224, 236, 0.72)',
        }}
      >
        <HintChip k="M" label="地图" />
        <HintChip k="N" label="音乐" />
        <HintChip k="Tab" label="终端" />
        <HintChip k="E" label="交互" />
        <HintChip k="Esc" label="菜单" />
      </div>

      {onClose && (
        <button
          type="button"
          onClick={onClose}
          style={{
            marginTop: 2,
            padding: '9px 22px',
            borderRadius: 999,
            border: '1px solid rgba(244,202,140,0.48)',
            background: 'rgba(244,202,140,0.16)',
            color: '#ffefd0',
            fontSize: 12.5,
            fontWeight: 500,
            cursor: 'pointer',
          }}
        >
          完成
        </button>
      )}
    </div>
  );
}

const sectionLabelStyle: React.CSSProperties = {
  fontSize: 11,
  letterSpacing: '0.16em',
  color: 'rgba(244,202,140,0.78)',
  marginBottom: 8,
};

const pillBtnStyle = (active: boolean): React.CSSProperties => ({
  flex: 1,
  padding: '7px 10px',
  borderRadius: 999,
  border: active ? '1px solid rgba(244,202,140,0.62)' : '1px solid rgba(255,255,255,0.12)',
  background: active ? 'rgba(244,202,140,0.22)' : 'rgba(255,255,255,0.04)',
  color: active ? '#ffefd0' : 'rgba(220,224,235,0.72)',
  fontSize: 12,
  cursor: 'pointer',
  transition: 'background 140ms ease, border-color 140ms ease',
});

function HintChip({ k, label }: { k: string; label: string }) {
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
      <kbd
        style={{
          padding: '0 5px',
          borderRadius: 4,
          border: '1px solid rgba(244, 202, 140, 0.36)',
          background: 'rgba(244, 202, 140, 0.1)',
          color: '#f2cf8e',
          fontFamily: 'inherit',
          fontSize: 10,
          lineHeight: '16px',
        }}
      >
        {k}
      </kbd>
      <span>{label}</span>
    </span>
  );
}

function SliderRow({
  label,
  value,
  min,
  max,
  step,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (v: number) => void;
}) {
  const pct = Math.max(0, Math.min(100, ((value - min) / (max - min)) * 100));
  return (
    <label
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: 7,
        fontSize: 12,
        color: 'rgba(232,226,216,0.88)',
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
        <span>{label}</span>
        <span style={{ color: '#f4cf8e', fontVariantNumeric: 'tabular-nums' }}>
          {Math.round(value * 100)}%
        </span>
      </div>
      <input
        className="ec-range"
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        style={{
          background: `linear-gradient(90deg, rgba(244, 207, 142, 0.78) ${pct}%, rgba(255,255,255,0.14) ${pct}%)`,
        }}
        onChange={(e) => onChange(parseFloat(e.target.value))}
      />
    </label>
  );
}
