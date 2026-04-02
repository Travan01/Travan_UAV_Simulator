import { useState, useMemo, useCallback } from 'react';
import { DEFAULT_UAV, computeAero, computeCriticalSpeeds, computeTotalWeight, computeBatteryWeight } from './data/physics.js';
import InputSidebar    from './components/InputSidebar.jsx';
import AirframeTab     from './components/airframe/AirframeTab.jsx';
import PropulsionTab   from './components/propulsion/PropulsionTab.jsx';
import VTOLTab         from './components/vtol/VTOLTab.jsx';
import ReportTab       from './components/report/ReportTab.jsx';
import SimulationTab   from './components/SimulationTab.jsx';
import { StatusDot, Badge } from './components/ui/Primitives.jsx';

const C = {
  bg:'#07090f', bg2:'#0c1018', surface:'#111622', border:'#1e2d47',
  accent:'#00c8f0', gold:'#f59e0b', green:'#10b981', red:'#ef4444',
  t2:'#94a3b8', t3:'#4a6080',
};

const TABS = [
  { id:'simulation', label:'Live Sim',    icon:'🎮' },
  { id:'airframe',   label:'Airframe',    icon:'✈' },
  { id:'propulsion', label:'Propulsion',  icon:'⚡' },
  { id:'vtol',       label:'VTOL',        icon:'▲' },
  { id:'report',     label:'Report',      icon:'📄' },
];

const CRUISE_V = 17.91;

export default function App() {
  const [params, setParams] = useState({ ...DEFAULT_UAV });
  const [tab, setTab]       = useState('simulation');
  const [sidebarOpen, setSidebarOpen] = useState(true);

  const cruiseAero = useMemo(() => computeAero(params, CRUISE_V), [params]);
  const crits      = useMemo(() => computeCriticalSpeeds(params), [params]);
  const totW       = useMemo(() => computeTotalWeight(params), [params]);

  const handleReset = useCallback(() => setParams({ ...DEFAULT_UAV }), []);

  const handleSave = useCallback(async () => {
    const filename = 'travan_uav_config.json';
    if (window.electronAPI) {
      await window.electronAPI.saveConfig({ data: params, filename });
    } else {
      const blob = new Blob([JSON.stringify(params, null, 2)], { type:'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a'); a.href=url; a.download=filename; a.click();
      URL.revokeObjectURL(url);
    }
  }, [params]);

  const handleLoad = useCallback(async () => {
    if (window.electronAPI) {
      const res = await window.electronAPI.loadConfig();
      if (res.success) setParams({ ...DEFAULT_UAV, ...res.data });
    } else {
      const input = document.createElement('input');
      input.type='file'; input.accept='.json';
      input.onchange = e => {
        const file = e.target.files[0]; if (!file) return;
        const reader = new FileReader();
        reader.onload = ev => {
          try { setParams({ ...DEFAULT_UAV, ...JSON.parse(ev.target.result) }); } catch {}
        };
        reader.readAsText(file);
      };
      input.click();
    }
  }, []);

  const stallMarginOk = cruiseAero.stall_margin >= params.stall_margin_req;
  const flightTimeOk  = cruiseAero.flight_time_min >= params.endurance_min;
  const nominal       = stallMarginOk && flightTimeOk;

  return (
    <div style={{ display:'flex', flexDirection:'column', height:'100vh', background:C.bg, overflow:'hidden' }}>

      {/* ── TOP HEADER ── */}
      <header style={{
        display:'flex', alignItems:'center', justifyContent:'space-between',
        padding:'0 20px', height:52, flexShrink:0,
        background:'linear-gradient(90deg,#060a12 0%,#0d1828 50%,#060a12 100%)',
        borderBottom:`1px solid ${C.border}`,
        boxShadow:'0 2px 24px rgba(0,200,240,0.06)',
      }}>
        {/* Logo */}
        <div style={{ display:'flex', alignItems:'center', gap:12 }}>
          <div style={{
            fontFamily:"'Orbitron',monospace", fontSize:17, fontWeight:800,
            color:C.accent, letterSpacing:4,
            textShadow:'0 0 24px rgba(0,200,240,0.35)',
          }}>TRAVAN</div>
          <div style={{ width:1, height:24, background:C.border }}/>
          <div>
            <div style={{ fontFamily:"'Sora',sans-serif", fontSize:10, color:C.t3, letterSpacing:1, lineHeight:1 }}>UAV SIM</div>
            <div style={{ fontFamily:"'JetBrains Mono',monospace", fontSize:8, color:'#2a4060', letterSpacing:1 }}>v2.0</div>
          </div>
        </div>

        {/* Live telemetry */}
        <div style={{ display:'flex', gap:24, alignItems:'center' }}>
          {[
            ['STALL V',  `${crits.V_stall.toFixed(2)} m/s`,                      C.red],
            ['ENDURANCE',`${cruiseAero.flight_time_min.toFixed(1)} min`,          flightTimeOk ? C.green : C.red],
            ['RANGE',    `${cruiseAero.range_km.toFixed(2)} km`,                  C.green],
            ['L/D',      `${cruiseAero.LD.toFixed(2)}`,                           C.gold],
            ['MTOW',     `${totW.toFixed(3)} kg`,                                 C.accent],
            ['STALL Δ',  `${cruiseAero.stall_margin.toFixed(2)} m/s`,            stallMarginOk ? C.green : C.red],
          ].map(([lbl,val,col]) => (
            <div key={lbl} style={{ textAlign:'center' }}>
              <div style={{ fontFamily:"'JetBrains Mono',monospace", fontSize:15, color:col, lineHeight:1 }}>{val}</div>
              <div style={{ fontSize:8, color:C.t3, letterSpacing:1.5, textTransform:'uppercase', marginTop:2 }}>{lbl}</div>
            </div>
          ))}
        </div>

        {/* Status + toggle */}
        <div style={{ display:'flex', alignItems:'center', gap:10 }}>
          <div style={{
            display:'flex', alignItems:'center', gap:7,
            padding:'5px 13px', borderRadius:20,
            background: nominal ? 'rgba(16,185,129,0.08)' : 'rgba(239,68,68,0.08)',
            border:`1px solid ${nominal ? 'rgba(16,185,129,0.3)' : 'rgba(239,68,68,0.3)'}`,
            fontFamily:"'Orbitron',monospace", fontSize:9, letterSpacing:1.5,
            color: nominal ? C.green : C.red,
          }}>
            <StatusDot color={nominal ? C.green : C.red}/>
            {nominal ? 'NOMINAL' : 'CHECK PARAMS'}
          </div>
          <button onClick={() => setSidebarOpen(s => !s)} style={{
            padding:'6px 13px', border:`1px solid ${C.border}`, borderRadius:5,
            background:'transparent', color:C.t2, cursor:'pointer',
            fontFamily:"'JetBrains Mono',monospace", fontSize:10,
            transition:'all .15s',
          }}>{sidebarOpen ? '◀ HIDE' : '▶ INPUTS'}</button>
        </div>
      </header>

      {/* ── TAB BAR ── */}
      <div style={{
        display:'flex', background:C.bg2,
        borderBottom:`1px solid ${C.border}`, flexShrink:0,
      }}>
        {TABS.map(t => {
          const isActive = tab === t.id;
          return (
            <button key={t.id} onClick={() => setTab(t.id)} style={{
              padding:'10px 22px', border:'none', background:'transparent',
              color: isActive ? C.accent : C.t3,
              fontFamily:"'Sora',sans-serif", fontSize:12, fontWeight: isActive ? 600 : 400,
              letterSpacing:0.5, cursor:'pointer',
              borderBottom:`2px solid ${isActive ? C.accent : 'transparent'}`,
              borderRight:`1px solid ${C.border}`,
              display:'flex', alignItems:'center', gap:7,
              transition:'all .15s',
            }}>
              <span style={{ fontSize:14 }}>{t.icon}</span>
              {t.label}
            </button>
          );
        })}
        <div style={{ flex:1 }}/>
      </div>

      {/* ── BODY ── */}
      <div style={{ flex:1, display:'flex', overflow:'hidden' }}>

        {/* Input sidebar */}
        {sidebarOpen && (
          <div style={{
            width:278, flexShrink:0,
            borderRight:`1px solid ${C.border}`,
            background:C.bg2,
            display:'flex', flexDirection:'column', overflow:'hidden',
          }}>
            <InputSidebar
              params={params}
              setParams={setParams}
              onReset={handleReset}
              onSave={handleSave}
              onLoad={handleLoad}
            />
          </div>
        )}

        {/* Tab content */}
        <div style={{ flex:1, overflow:'hidden', display:'flex', flexDirection:'column' }}>
          <div className="fade-in" key={tab} style={{ flex:1, overflow:'auto' }}>
            {tab === 'simulation' && <SimulationTab params={params} />}
            {tab === 'airframe'   && <AirframeTab   params={params} />}
            {tab === 'propulsion' && <PropulsionTab  params={params} />}
            {tab === 'vtol'       && <VTOLTab        params={params} />}
            {tab === 'report'     && <ReportTab      params={params} />}
          </div>
        </div>
      </div>
    </div>
  );
}
