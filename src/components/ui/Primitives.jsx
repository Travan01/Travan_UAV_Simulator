// ── Shared UI components ──────────────────────────────────────
import { useState } from 'react';

const C = {
  bg:      '#07090f',
  bg2:     '#0c1018',
  surface: '#111622',
  s2:      '#161d2e',
  border:  '#1e2d47',
  b2:      '#243550',
  cyan:    '#00c8f0',
  amber:   '#f59e0b',
  green:   '#10b981',
  red:     '#ef4444',
  purple:  '#8b5cf6',
  text:    '#e2e8f4',
  t2:      '#94a3b8',
  t3:      '#4a6080',
};

export { C };

// ── Panel ─────────────────────────────────────────────────────
export function Panel({ title, accent = C.cyan, children, style = {}, actions }) {
  return (
    <div style={{
      background: C.surface, border: `1px solid ${C.border}`,
      borderRadius: 8, overflow: 'hidden', ...style,
    }}>
      {title && (
        <div style={{
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          padding: '9px 14px',
          background: `linear-gradient(90deg, ${accent}14 0%, transparent 100%)`,
          borderBottom: `1px solid ${C.border}`,
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <div style={{ width: 3, height: 14, background: accent, borderRadius: 2 }} />
            <span style={{ fontFamily: "'Orbitron',monospace", fontSize: 9, letterSpacing: 2, color: accent, textTransform: 'uppercase' }}>
              {title}
            </span>
          </div>
          {actions && <div style={{ display: 'flex', gap: 6 }}>{actions}</div>}
        </div>
      )}
      <div style={{ padding: 14 }}>{children}</div>
    </div>
  );
}

// ── Section label ─────────────────────────────────────────────
export function SectionLabel({ children, color = C.t3 }) {
  return (
    <div style={{
      fontFamily: "'JetBrains Mono',monospace",
      fontSize: 9, letterSpacing: 2, color,
      textTransform: 'uppercase', margin: '12px 0 6px',
      display: 'flex', alignItems: 'center', gap: 8,
    }}>
      <div style={{ flex: 1, height: 1, background: C.border }} />
      {children}
      <div style={{ flex: 1, height: 1, background: C.border }} />
    </div>
  );
}

// ── Number input row ──────────────────────────────────────────
export function InputRow({ label, value, onChange, min, max, step = 0.001, unit = '', decimals = 3, tooltip }) {
  const [focused, setFocused] = useState(false);
  const numVal = typeof value === 'number' ? value : parseFloat(value);

  return (
    <div style={{
      display: 'grid', gridTemplateColumns: '1fr auto auto',
      alignItems: 'center', gap: 6,
      padding: '5px 0',
      borderBottom: `1px solid rgba(30,45,71,0.5)`,
    }} title={tooltip}>
      <span style={{ fontSize: 11, color: focused ? C.cyan : C.t2, transition: 'color 0.15s' }}>{label}</span>
      <input
        type="number"
        value={numVal}
        min={min} max={max} step={step}
        onChange={e => onChange(parseFloat(e.target.value))}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        style={{
          width: 80, padding: '3px 6px', textAlign: 'right',
          fontSize: 11, fontFamily: "'JetBrains Mono',monospace",
          color: C.cyan, background: C.bg2,
          border: `1px solid ${focused ? C.cyan : C.border}`,
          borderRadius: 4,
          boxShadow: focused ? '0 0 0 2px rgba(0,200,240,0.1)' : 'none',
        }}
      />
      <span style={{ fontSize: 10, color: C.t3, width: 40, textAlign: 'left' }}>{unit}</span>
    </div>
  );
}

// ── Select row ────────────────────────────────────────────────
export function SelectRow({ label, value, onChange, options }) {
  return (
    <div style={{
      display: 'grid', gridTemplateColumns: '1fr auto',
      alignItems: 'center', gap: 6,
      padding: '5px 0', borderBottom: `1px solid rgba(30,45,71,0.5)`,
    }}>
      <span style={{ fontSize: 11, color: C.t2 }}>{label}</span>
      <select
        value={value}
        onChange={e => onChange(e.target.value)}
        style={{
          padding: '3px 8px', fontSize: 11, color: C.cyan,
          background: C.bg2, border: `1px solid ${C.border}`,
          borderRadius: 4, minWidth: 120,
        }}
      >
        {options.map(([val, lbl]) => <option key={val} value={val}>{lbl}</option>)}
      </select>
    </div>
  );
}

// ── Metric card ───────────────────────────────────────────────
export function MetricCard({ label, value, unit, color = C.cyan, sub, size = 'md' }) {
  const fontSize = size === 'lg' ? 28 : size === 'sm' ? 16 : 22;
  return (
    <div style={{
      background: C.s2, border: `1px solid ${C.border}`,
      borderRadius: 6, padding: '10px 12px',
      borderLeft: `3px solid ${color}`,
    }}>
      <div style={{ fontFamily: "'JetBrains Mono',monospace", fontSize: 9, color: C.t3, letterSpacing: 1.5, textTransform: 'uppercase', marginBottom: 4 }}>
        {label}
      </div>
      <div style={{ fontFamily: "'JetBrains Mono',monospace", fontSize, color, lineHeight: 1 }}>
        {typeof value === 'number' ? value.toFixed(value < 10 ? 3 : value < 100 ? 2 : 1) : value}
        {unit && <span style={{ fontSize: fontSize * 0.45, color: C.t3, marginLeft: 4 }}>{unit}</span>}
      </div>
      {sub && <div style={{ fontSize: 9, color: C.t3, marginTop: 4 }}>{sub}</div>}
    </div>
  );
}

// ── Progress bar ──────────────────────────────────────────────
export function ProgressBar({ value, max, color = C.cyan, label, showPct = false }) {
  const pct = Math.min(100, (value / max) * 100);
  return (
    <div>
      {label && (
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, color: C.t2, marginBottom: 3 }}>
          <span>{label}</span>
          {showPct && <span style={{ color, fontFamily: "'JetBrains Mono',monospace" }}>{pct.toFixed(0)}%</span>}
        </div>
      )}
      <div style={{ height: 5, background: C.border, borderRadius: 3, overflow: 'hidden' }}>
        <div style={{
          height: '100%', width: `${pct}%`, background: color,
          borderRadius: 3, transition: 'width 0.5s ease',
          boxShadow: `0 0 8px ${color}60`,
        }} />
      </div>
    </div>
  );
}

// ── Badge ─────────────────────────────────────────────────────
export function Badge({ children, color = C.cyan, size = 'sm' }) {
  return (
    <span style={{
      display: 'inline-flex', alignItems: 'center', gap: 4,
      padding: size === 'sm' ? '2px 8px' : '4px 12px',
      borderRadius: 20,
      background: `${color}18`,
      border: `1px solid ${color}40`,
      color,
      fontFamily: "'JetBrains Mono',monospace",
      fontSize: size === 'sm' ? 9 : 11,
      letterSpacing: 0.5,
      whiteSpace: 'nowrap',
    }}>
      {children}
    </span>
  );
}

// ── StatusDot ─────────────────────────────────────────────────
export function StatusDot({ color = C.green, pulse = true }) {
  return (
    <div style={{
      width: 8, height: 8, borderRadius: '50%', background: color,
      animation: pulse ? 'pulse-dot 2s infinite' : 'none',
      boxShadow: `0 0 6px ${color}`,
    }} />
  );
}

// ── ComplianceRow ─────────────────────────────────────────────
export function ComplianceRow({ req, actual, pass }) {
  const color = pass ? C.green : C.red;
  return (
    <div style={{
      display: 'grid', gridTemplateColumns: '1fr 1fr auto',
      alignItems: 'center', gap: 8,
      padding: '6px 10px', borderRadius: 5,
      background: `${color}08`,
      border: `1px solid ${color}25`,
      marginBottom: 4,
    }}>
      <span style={{ fontSize: 11, color: C.t2 }}>{req}</span>
      <span style={{ fontFamily: "'JetBrains Mono',monospace", fontSize: 11, color }}>{actual}</span>
      <span style={{ fontSize: 14, color }}>{pass ? '✓' : '✗'}</span>
    </div>
  );
}

// ── Divider ───────────────────────────────────────────────────
export function Divider({ label }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 10, margin: '10px 0' }}>
      <div style={{ flex: 1, height: 1, background: C.border }} />
      {label && <span style={{ fontSize: 9, color: C.t3, letterSpacing: 1.5, textTransform: 'uppercase', fontFamily: "'JetBrains Mono',monospace" }}>{label}</span>}
      <div style={{ flex: 1, height: 1, background: C.border }} />
    </div>
  );
}

// ── Tooltip-style info box ────────────────────────────────────
export function InfoBox({ children, color = C.cyan }) {
  return (
    <div style={{
      background: `${color}0d`, border: `1px solid ${color}30`,
      borderRadius: 5, padding: '8px 10px',
      fontSize: 11, color: C.t2, lineHeight: 1.6,
    }}>
      {children}
    </div>
  );
}

// ── Tab bar ───────────────────────────────────────────────────
export function TabBar({ tabs, active, onChange }) {
  return (
    <div style={{ display: 'flex', gap: 2, padding: '0 20px', background: C.bg2, borderBottom: `1px solid ${C.border}` }}>
      {tabs.map(({ id, label, icon }) => {
        const isActive = active === id;
        return (
          <button key={id} onClick={() => onChange(id)} style={{
            padding: '10px 18px', border: 'none', background: 'transparent',
            color: isActive ? C.cyan : C.t3,
            fontFamily: "'Sora',sans-serif", fontSize: 12, fontWeight: isActive ? 600 : 400,
            letterSpacing: 0.5, cursor: 'pointer',
            borderBottom: `2px solid ${isActive ? C.cyan : 'transparent'}`,
            transition: 'all 0.18s',
            display: 'flex', alignItems: 'center', gap: 6,
          }}>
            {icon && <span style={{ fontSize: 14 }}>{icon}</span>}
            {label}
          </button>
        );
      })}
    </div>
  );
}

// ── Action button ─────────────────────────────────────────────
export function ActionButton({ children, onClick, variant = 'primary', disabled = false, icon }) {
  const styles = {
    primary: { bg: 'linear-gradient(135deg,#0070b8,#00a0d8)', color: '#fff', border: 'none', shadow: '0 0 20px rgba(0,200,240,0.25)' },
    danger:  { bg: 'linear-gradient(135deg,#7f1d1d,#dc2626)', color: '#fff', border: 'none', shadow: '0 0 16px rgba(239,68,68,0.25)' },
    ghost:   { bg: 'transparent', color: C.t2, border: `1px solid ${C.border}`, shadow: 'none' },
    success: { bg: 'linear-gradient(135deg,#065f46,#059669)', color: '#fff', border: 'none', shadow: '0 0 16px rgba(16,185,129,0.2)' },
  };
  const s = styles[variant] || styles.primary;
  return (
    <button onClick={onClick} disabled={disabled} style={{
      display: 'flex', alignItems: 'center', gap: 6,
      padding: '8px 18px', border: s.border, borderRadius: 6,
      background: s.bg, color: s.color,
      fontFamily: "'Sora',sans-serif", fontSize: 12, fontWeight: 600,
      boxShadow: s.shadow, cursor: disabled ? 'not-allowed' : 'pointer',
      opacity: disabled ? 0.5 : 1,
    }}>
      {icon && <span>{icon}</span>}
      {children}
    </button>
  );
}
