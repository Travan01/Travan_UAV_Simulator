import { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import {
  ResponsiveContainer, LineChart, Line, XAxis, YAxis,
  CartesianGrid, Tooltip, ReferenceLine,
} from 'recharts';
import { Panel, MetricCard, ProgressBar, Badge, ActionButton, C as PC } from './ui/Primitives.jsx';
import { computeAero, computeEnvelope, computeTotalWeight } from '../data/physics.js';

const C = {
  ...PC,
  accent: '#00c8f0', gold: '#f59e0b', green: '#10b981',
  red: '#ef4444', purple: '#8b5cf6', orange: '#f97316',
  surface: '#111622', s2: '#161d2e', border: '#1e2d47',
  bg: '#07090f', bg2: '#0c1018', t2: '#94a3b8', t3: '#4a6080',
};

const TIP = {
  contentStyle: { background: '#111622', border: '1px solid #1e2d47', borderRadius: 5, fontFamily: 'JetBrains Mono,monospace', fontSize: 10 },
  labelStyle: { color: C.accent }, itemStyle: { color: C.t2 },
};
const AX = {
  tick: { fill: C.t3, fontSize: 9, fontFamily: 'JetBrains Mono,monospace' },
  axisLine: { stroke: C.border }, tickLine: { stroke: C.border },
};

// ── Flight Track Canvas ───────────────────────────────────────
function FlightCanvas({ sim, params }) {
  const ref = useRef(null);
  const trailRef = useRef([]);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const W = canvas.width = canvas.offsetWidth;
    const H = canvas.height = canvas.offsetHeight;

    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = '#050810';
    ctx.fillRect(0, 0, W, H);

    // Grid
    ctx.strokeStyle = 'rgba(30,45,71,0.4)'; ctx.lineWidth = 0.5;
    for (let x = 0; x < W; x += 40) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
    for (let y = 0; y < H; y += 40) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }

    // Compass rose
    const cx = W - 40, cy = 35;
    ctx.strokeStyle = 'rgba(0,200,240,0.25)'; ctx.lineWidth = 0.8;
    ctx.beginPath(); ctx.arc(cx, cy, 18, 0, Math.PI * 2); ctx.stroke();
    ['N','E','S','W'].forEach((d, i) => {
      const a = i * Math.PI / 2 - Math.PI / 2;
      const r = 22;
      ctx.fillStyle = d === 'N' ? C.accent : C.t3;
      ctx.font = `${d === 'N' ? 'bold ' : ''}9px JetBrains Mono,monospace`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(d, cx + Math.cos(a) * r, cy + Math.sin(a) * r);
    });

    if (!sim.running && sim.elapsed === 0) {
      // Show start prompt
      ctx.fillStyle = 'rgba(0,200,240,0.2)';
      ctx.font = '11px JetBrains Mono,monospace';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('Press ▶ FLY to start simulation', W / 2, H / 2);
      return;
    }

    // Update trail
    if (sim.running) {
      const x = 40 + (sim.distance * 1000 / Math.max(sim.distance * 1200, 200)) * (W - 80);
      const y = H / 2 + Math.sin(sim.elapsed * 0.3 + sim.bank * 0.03) * (H * 0.25);
      trailRef.current.push({ x, y, bat: sim.battery });
      if (trailRef.current.length > 400) trailRef.current.shift();
    }

    // Draw trail with battery-colored gradient
    const trail = trailRef.current;
    if (trail.length > 1) {
      for (let i = 1; i < trail.length; i++) {
        const t = i / trail.length;
        const alpha = t * 0.8;
        const batPct = trail[i].bat / 100;
        const r = Math.round((1 - batPct) * 239);
        const g = Math.round(batPct * 185 + (1 - batPct) * 68);
        ctx.strokeStyle = `rgba(${r},${g},240,${alpha})`;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(trail[i - 1].x, trail[i - 1].y);
        ctx.lineTo(trail[i].x, trail[i].y);
        ctx.stroke();
      }

      // UAV icon at head
      const head = trail[trail.length - 1];
      const prev = trail[trail.length - 2] || head;
      const angle = Math.atan2(head.y - prev.y, head.x - prev.x);

      ctx.save();
      ctx.translate(head.x, head.y);
      ctx.rotate(angle);
      ctx.fillStyle = C.accent;
      ctx.shadowColor = C.accent; ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.moveTo(14, 0); ctx.lineTo(-8, -5); ctx.lineTo(-5, 0); ctx.lineTo(-8, 5);
      ctx.closePath(); ctx.fill();
      ctx.restore();

      // Glow dot
      ctx.beginPath();
      ctx.arc(head.x, head.y, 3, 0, Math.PI * 2);
      ctx.fillStyle = C.accent; ctx.shadowBlur = 15;
      ctx.fill(); ctx.shadowBlur = 0;
    }

    // Info overlay
    ctx.fillStyle = 'rgba(0,200,240,0.5)';
    ctx.font = '10px JetBrains Mono,monospace';
    ctx.textAlign = 'left'; ctx.textBaseline = 'top';
    ctx.fillText(`${sim.distance.toFixed(2)} km`, 10, 8);
    ctx.fillText(`${sim.elapsed.toFixed(1)} min`, 10, 22);
    ctx.fillStyle = 'rgba(16,185,129,0.5)';
    ctx.fillText(`BAT: ${sim.battery.toFixed(0)}%`, 10, 36);

  }, [sim.running, sim.elapsed, sim.distance, sim.battery, sim.bank]);

  useEffect(() => {
    if (!sim.running) trailRef.current = [];
  }, [sim.running]);

  return (
    <canvas
      ref={ref}
      style={{ display: 'block', width: '100%', height: '100%' }}
    />
  );
}

// ── Artificial Horizon ────────────────────────────────────────
function ArtificialHorizon({ pitch = 0, roll = 0, size = 120 }) {
  const ref = useRef(null);

  useEffect(() => {
    const c = ref.current; if (!c) return;
    const ctx = c.getContext('2d');
    const r = size / 2;
    ctx.clearRect(0, 0, size, size);

    // Clip circle
    ctx.save();
    ctx.beginPath(); ctx.arc(r, r, r - 2, 0, Math.PI * 2); ctx.clip();

    // Sky/ground
    ctx.save();
    ctx.translate(r, r); ctx.rotate(roll * Math.PI / 180);
    const pitchOffset = pitch * 1.5;
    const skyGrad = ctx.createLinearGradient(0, -r, 0, pitchOffset);
    skyGrad.addColorStop(0, '#0a2040'); skyGrad.addColorStop(1, '#0d3060');
    ctx.fillStyle = skyGrad;
    ctx.fillRect(-r, -r, size, r + pitchOffset);

    const gndGrad = ctx.createLinearGradient(0, pitchOffset, 0, r);
    gndGrad.addColorStop(0, '#3d1a00'); gndGrad.addColorStop(1, '#1a0d00');
    ctx.fillStyle = gndGrad;
    ctx.fillRect(-r, pitchOffset, size, r);

    // Horizon line
    ctx.strokeStyle = '#e2e8f4'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(-r, pitchOffset); ctx.lineTo(r, pitchOffset); ctx.stroke();

    // Pitch ladder
    ctx.strokeStyle = 'rgba(226,232,244,0.4)'; ctx.lineWidth = 0.8;
    ctx.font = '7px JetBrains Mono,monospace'; ctx.fillStyle = 'rgba(226,232,244,0.5)';
    ctx.textAlign = 'left';
    [-20, -10, 10, 20].forEach(p => {
      const y = pitchOffset - p * 1.5;
      ctx.beginPath(); ctx.moveTo(-20, y); ctx.lineTo(20, y); ctx.stroke();
      ctx.fillText(`${p}`, 24, y + 3);
    });
    ctx.restore();
    ctx.restore();

    // Fixed aircraft symbol
    ctx.strokeStyle = C.accent; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(r - 30, r); ctx.lineTo(r - 10, r); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(r + 10, r); ctx.lineTo(r + 30, r); ctx.stroke();
    ctx.beginPath(); ctx.arc(r, r, 3, 0, Math.PI * 2);
    ctx.fillStyle = C.accent; ctx.fill();

    // Bezel
    ctx.beginPath(); ctx.arc(r, r, r - 2, 0, Math.PI * 2);
    ctx.strokeStyle = C.border; ctx.lineWidth = 2; ctx.stroke();

    // Roll indicator at top
    ctx.save(); ctx.translate(r, r);
    ctx.strokeStyle = 'rgba(0,200,240,0.4)'; ctx.lineWidth = 0.8;
    [-45, -30, -20, -10, 0, 10, 20, 30, 45].forEach(deg => {
      ctx.save(); ctx.rotate(deg * Math.PI / 180);
      ctx.beginPath(); ctx.moveTo(0, -(r - 8)); ctx.lineTo(0, -(r - 2)); ctx.stroke();
      ctx.restore();
    });
    ctx.save(); ctx.rotate(roll * Math.PI / 180);
    ctx.fillStyle = C.accent;
    ctx.beginPath(); ctx.moveTo(0, -(r - 4)); ctx.lineTo(-4, -(r - 14)); ctx.lineTo(4, -(r - 14)); ctx.closePath(); ctx.fill();
    ctx.restore(); ctx.restore();

    // Labels
    ctx.fillStyle = C.t3; ctx.font = '7px JetBrains Mono,monospace';
    ctx.textAlign = 'center';
    ctx.fillText('AHI', r, size - 3);
  }, [pitch, roll, size]);

  return (
    <canvas
      ref={ref}
      width={size} height={size}
      style={{ borderRadius: '50%', border: `1px solid ${C.border}` }}
    />
  );
}

// ── Speedometer arc gauge ─────────────────────────────────────
function ArcGauge({ value, min, max, label, unit, color = C.accent, size = 110 }) {
  const ref = useRef(null);
  useEffect(() => {
    const c = ref.current; if (!c) return;
    const ctx = c.getContext('2d');
    const W = c.width = size, H = c.height = size;
    ctx.clearRect(0, 0, W, H);
    const cx = W / 2, cy = H * 0.58;
    const R = W * 0.38;
    const startA = Math.PI * 0.75, endA = Math.PI * 2.25;
    const pct = Math.min(1, Math.max(0, (value - min) / (max - min)));
    const valA = startA + pct * (endA - startA);

    // Track
    ctx.strokeStyle = C.border; ctx.lineWidth = 6; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(cx, cy, R, startA, endA); ctx.stroke();

    // Fill
    if (pct > 0) {
      const grad = ctx.createLinearGradient(0, 0, W, 0);
      grad.addColorStop(0, `${color}80`); grad.addColorStop(1, color);
      ctx.strokeStyle = grad; ctx.lineWidth = 6; ctx.lineCap = 'round';
      ctx.shadowColor = color; ctx.shadowBlur = 8;
      ctx.beginPath(); ctx.arc(cx, cy, R, startA, valA); ctx.stroke();
      ctx.shadowBlur = 0;
    }

    // Tick marks
    ctx.strokeStyle = 'rgba(74,96,128,0.5)'; ctx.lineWidth = 1;
    for (let i = 0; i <= 10; i++) {
      const a = startA + (i / 10) * (endA - startA);
      const r1 = R - 8, r2 = R - (i % 5 === 0 ? 14 : 10);
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
      ctx.lineTo(cx + Math.cos(a) * r2, cy + Math.sin(a) * r2);
      ctx.stroke();
    }

    // Value text
    ctx.fillStyle = color;
    ctx.font = `bold ${size * 0.2}px JetBrains Mono,monospace`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(typeof value === 'number' ? value.toFixed(value < 10 ? 2 : 1) : value, cx, cy + 2);

    // Unit
    ctx.fillStyle = C.t3; ctx.font = `${size * 0.09}px JetBrains Mono,monospace`;
    ctx.fillText(unit, cx, cy + size * 0.18);

    // Label
    ctx.fillStyle = C.t3; ctx.font = `${size * 0.08}px JetBrains Mono,monospace`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
    ctx.fillText(label.toUpperCase(), cx, H - 2);
  }, [value, min, max, label, unit, color, size]);

  return <canvas ref={ref} width={size} height={size} style={{ display: 'block' }} />;
}

// ── Main SimulationTab ────────────────────────────────────────
export default function SimulationTab({ params }) {
  const [speed, setSpeed]       = useState(17.9);
  const [alt, setAlt]           = useState(120);
  const [throttle, setThrottle] = useState(65);
  const [bank, setBank]         = useState(0);
  const [pitch, setPitch]       = useState(2);
  const [running, setRunning]   = useState(false);
  const [battery, setBattery]   = useState(80);
  const [elapsed, setElapsed]   = useState(0);
  const [distance, setDistance] = useState(0);
  const [altHistory, setAltHistory] = useState([]);

  const rafRef = useRef(null);
  const lastTs = useRef(null);
  const stateRef = useRef({ speed, throttle, battery: 80, elapsed: 0, distance: 0 });

  // Sync stateRef
  useEffect(() => { stateRef.current.speed = speed; }, [speed]);
  useEffect(() => { stateRef.current.throttle = throttle; }, [throttle]);

  const aero = useMemo(() => computeAero(params, speed), [params, speed]);
  const voltage = params.cell_voltage_V * params.cells_series;

  const tick = useCallback((ts) => {
    if (!lastTs.current) lastTs.current = ts;
    const dtMs = Math.min(ts - lastTs.current, 100);
    lastTs.current = ts;
    const dtMin = dtMs / 60000;
    const { speed: spd, throttle: thr } = stateRef.current;

    const curAero = computeAero(params, spd);
    const cur = curAero.current * (thr / 65);
    const drain = (cur / (params.battery_capacity_mAh * params.num_batteries)) * 100 * dtMin;

    stateRef.current.battery = Math.max(0, stateRef.current.battery - drain);
    stateRef.current.elapsed += dtMin;
    stateRef.current.distance += (spd / 1000) * (dtMin * 60);

    setBattery(stateRef.current.battery);
    setElapsed(stateRef.current.elapsed);
    setDistance(stateRef.current.distance);
    setAltHistory(h => {
      const newPt = { t: parseFloat(stateRef.current.elapsed.toFixed(2)), alt: alt + Math.sin(stateRef.current.elapsed * 0.4) * 8 };
      return [...h.slice(-120), newPt];
    });

    if (stateRef.current.battery <= 0) { stopFlight(); return; }
    rafRef.current = requestAnimationFrame(tick);
  }, [params, alt]);

  const startFlight = useCallback(() => {
    stateRef.current = { speed, throttle, battery: 80, elapsed: 0, distance: 0 };
    setBattery(80); setElapsed(0); setDistance(0); setAltHistory([]);
    setRunning(true);
    lastTs.current = null;
    rafRef.current = requestAnimationFrame(tick);
  }, [speed, throttle, tick]);

  const stopFlight = useCallback(() => {
    setRunning(false);
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    lastTs.current = null;
  }, []);

  useEffect(() => () => { if (rafRef.current) cancelAnimationFrame(rafRef.current); }, []);

  const stallMargin = aero.stall_margin;
  const stallColor  = stallMargin < 1 ? C.red : stallMargin < 3 ? C.gold : C.green;

  const sim = { running, battery, elapsed, distance, bank, speed };

  return (
    <div style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 10, height: '100%', overflow: 'hidden' }}>

      {/* Top row: instruments + flight track */}
      <div style={{ display: 'grid', gridTemplateColumns: '460px 1fr', gap: 10, minHeight: 220 }}>

        {/* Flight instruments panel */}
        <Panel title="Flight Instruments" accent={C.accent}>
          <div style={{ display: 'flex', gap: 16, alignItems: 'flex-start' }}>
            <ArtificialHorizon pitch={pitch} roll={bank} size={130} />
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8 }}>
              <ArcGauge value={speed}   min={0}  max={42}  label="Airspeed" unit="m/s"  color={C.accent} size={100}/>
              <ArcGauge value={alt}     min={0}  max={500} label="Altitude" unit="m"    color={C.gold}   size={100}/>
              <ArcGauge value={throttle}min={0}  max={100} label="Throttle" unit="%"    color={C.purple} size={100}/>
              <ArcGauge value={aero.elec_power} min={0} max={1000} label="Power" unit="W" color={C.orange} size={100}/>
              <ArcGauge value={battery} min={0}  max={100} label="Battery"  unit="%"    color={battery > 40 ? C.green : battery > 20 ? C.gold : C.red} size={100}/>
              <ArcGauge value={stallMargin} min={-2} max={10} label="Stall Δ" unit="m/s" color={stallColor} size={100}/>
            </div>
          </div>
        </Panel>

        {/* Flight track */}
        <div style={{ background: 'radial-gradient(ellipse at 30% 50%,#0a1520,#050810)', border: `1px solid ${C.border}`, borderRadius: 8, overflow: 'hidden', position: 'relative', minHeight: 200 }}>
          <div style={{ position: 'absolute', top: 8, left: 12, zIndex: 2 }}>
            <span style={{ fontFamily: "'Orbitron',monospace", fontSize: 9, letterSpacing: 2, color: C.t3 }}>LIVE FLIGHT TRACK</span>
          </div>
          <FlightCanvas sim={sim} params={params} />
        </div>
      </div>

      {/* Control sliders */}
      <Panel title="Flight Controls" accent={C.purple}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5,1fr) auto', gap: 16, alignItems: 'center' }}>
          {[
            ['Airspeed', speed, setSpeed, 4, 42, 0.5, 'm/s'],
            ['Altitude', alt, setAlt, 10, 500, 5, 'm'],
            ['Throttle', throttle, setThrottle, 0, 100, 1, '%'],
            ['Bank Angle', bank, setBank, -45, 45, 1, '°'],
            ['Pitch', pitch, setPitch, -15, 20, 0.5, '°'],
          ].map(([label, val, setter, min, max, step, unit]) => (
            <div key={label} style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, color: C.t2 }}>
                <span>{label}</span>
                <span style={{ color: C.accent, fontFamily: "'JetBrains Mono',monospace" }}>{val.toFixed(1)} {unit}</span>
              </div>
              <input type="range" min={min} max={max} step={step} value={val}
                onChange={e => setter(parseFloat(e.target.value))} />
            </div>
          ))}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <button onClick={running ? stopFlight : startFlight} style={{
              padding: '9px 20px', border: 'none', borderRadius: 6, cursor: 'pointer',
              fontFamily: "'Orbitron',monospace", fontSize: 11, fontWeight: 700,
              letterSpacing: 1.5, textTransform: 'uppercase',
              background: running
                ? 'linear-gradient(135deg,#7f1d1d,#dc2626)'
                : 'linear-gradient(135deg,#0c4a6e,#0284c7)',
              color: '#fff',
              boxShadow: running ? '0 0 16px rgba(239,68,68,0.3)' : '0 0 16px rgba(0,200,240,0.3)',
            }}>
              {running ? '■ STOP' : '▶ FLY'}
            </button>
            <button onClick={() => { setSpeed(17.9); setAlt(120); setThrottle(65); setBank(0); setPitch(2); }} style={{
              padding: '6px 12px', border: `1px solid ${C.border}`, borderRadius: 5,
              background: 'transparent', color: C.t2,
              fontFamily: "'JetBrains Mono',monospace", fontSize: 10, cursor: 'pointer',
            }}>RESET</button>
          </div>
        </div>
      </Panel>

      {/* Bottom row: live data + altitude profile */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, flex: 1 }}>

        {/* Live telemetry */}
        <Panel title="Live Telemetry" accent={C.green}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: 6 }}>
            {[
              ['CL', aero.CL.toFixed(3), C.accent],
              ['CD', aero.CD.toFixed(4), C.t2],
              ['L/D', aero.LD.toFixed(2), C.gold],
              ['Lift', `${aero.Lift.toFixed(1)} N`, C.accent],
              ['Drag', `${aero.Drag.toFixed(2)} N`, C.t2],
              ['Power', `${aero.elec_power.toFixed(0)} W`, C.orange],
              ['Current', `${aero.current.toFixed(2)} A`, C.purple],
              ['Stall V', `${aero.V_stall.toFixed(2)} m/s`, C.red],
            ].map(([lbl, val, col]) => (
              <div key={lbl} style={{ background: C.s2, border: `1px solid ${C.border}`, borderRadius: 5, padding: '7px 9px', borderLeft: `2px solid ${col}` }}>
                <div style={{ fontFamily: "'JetBrains Mono',monospace", fontSize: 8, color: C.t3, letterSpacing: 1, textTransform: 'uppercase', marginBottom: 3 }}>{lbl}</div>
                <div style={{ fontFamily: "'JetBrains Mono',monospace", fontSize: 14, color: col }}>{val}</div>
              </div>
            ))}
          </div>
          <div style={{ marginTop: 10, display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 8, padding: '8px 0', borderTop: `1px solid ${C.border}` }}>
            <div style={{ textAlign: 'center' }}>
              <div style={{ fontFamily: "'JetBrains Mono',monospace", fontSize: 20, color: C.green }}>{elapsed.toFixed(1)}</div>
              <div style={{ fontSize: 9, color: C.t3 }}>ELAPSED MIN</div>
            </div>
            <div style={{ textAlign: 'center' }}>
              <div style={{ fontFamily: "'JetBrains Mono',monospace", fontSize: 20, color: C.accent }}>{distance.toFixed(2)}</div>
              <div style={{ fontSize: 9, color: C.t3 }}>DISTANCE KM</div>
            </div>
            <div style={{ textAlign: 'center' }}>
              <div style={{ fontFamily: "'JetBrains Mono',monospace", fontSize: 20, color: battery > 40 ? C.green : battery > 20 ? C.gold : C.red }}>{battery.toFixed(0)}</div>
              <div style={{ fontSize: 9, color: C.t3 }}>BATTERY %</div>
            </div>
          </div>
          <ProgressBar value={battery} max={100} color={battery > 40 ? C.green : battery > 20 ? C.gold : C.red} label="Battery Level" showPct />
        </Panel>

        {/* Altitude profile */}
        <Panel title="Altitude Profile" accent={C.gold}>
          <ResponsiveContainer width="100%" height={190}>
            <LineChart data={altHistory} margin={{ top: 4, right: 4, bottom: 4, left: 0 }}>
              <CartesianGrid stroke={C.border} strokeDasharray="3 3" opacity={0.5} />
              <XAxis dataKey="t" {...AX} label={{ value: 'min', position: 'insideBottomRight', offset: -2, fill: C.t3, fontSize: 8 }} />
              <YAxis {...AX} domain={['auto', 'auto']} />
              <Tooltip {...TIP} />
              <Line dataKey="alt" name="Altitude (m)" stroke={C.gold} strokeWidth={2} dot={false} isAnimationActive={false} />
            </LineChart>
          </ResponsiveContainer>
        </Panel>
      </div>
    </div>
  );
}
