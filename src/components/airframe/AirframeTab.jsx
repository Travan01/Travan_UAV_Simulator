import { useRef, useEffect, useState, useCallback } from 'react';
import { Panel, MetricCard, SectionLabel, Badge, C as PC } from '../ui/Primitives.jsx';
import { computeGeometry, computeTotalWeight, computeBatteryWeight, computeAero, computeCriticalSpeeds, checkCompliance } from '../../data/physics.js';

const C = { ...PC,
  accent:'#00c8f0', orange:'#ff6b35', green:'#10b981',
  gold:'#f59e0b', red:'#ef4444', surface:'#111622', s2:'#161d2e',
  border:'#1e2d47', bg:'#07090f', bg2:'#0c1018', t2:'#94a3b8', t3:'#4a6080',
};

// ── Canvas drawing helpers ─────────────────────────────────────
function drawGrid(ctx, W, H) {
  ctx.strokeStyle = 'rgba(30,45,71,0.5)'; ctx.lineWidth = 0.5;
  for (let x = 0; x < W; x += 40) { ctx.beginPath(); ctx.moveTo(x,0); ctx.lineTo(x,H); ctx.stroke(); }
  for (let y = 0; y < H; y += 40) { ctx.beginPath(); ctx.moveTo(0,y); ctx.lineTo(W,y); ctx.stroke(); }
}

function labelDim(ctx, x, y, text, color = 'rgba(0,200,240,0.55)') {
  ctx.fillStyle = color; ctx.font = '9px JetBrains Mono, monospace';
  ctx.fillText(text, x, y);
}

function drawTopView(ctx, W, H, p, geo) {
  const cx = W/2, cy = H/2;
  const scale = Math.min(W, H) * 0.36 / geo.semispan;

  // Fuselage
  ctx.fillStyle = 'rgba(0,200,240,0.06)'; ctx.strokeStyle = C.accent; ctx.lineWidth = 1.8;
  ctx.beginPath(); ctx.ellipse(cx, cy, 18, scale * geo.semispan * 0.82, 0, 0, Math.PI*2);
  ctx.fill(); ctx.stroke();

  // Main Wing
  const ws = scale * geo.semispan;
  const rc = scale * p.root_chord_m * 0.6;
  const tc = scale * p.tip_chord_m  * 0.6;
  [-1,1].forEach(d => {
    ctx.fillStyle = 'rgba(0,200,240,0.11)'; ctx.strokeStyle = C.accent; ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(cx + d*16, cy - rc*0.35);
    ctx.lineTo(cx + d*ws, cy - tc*0.45);
    ctx.lineTo(cx + d*ws, cy + tc*0.55);
    ctx.lineTo(cx + d*16, cy + rc*0.65);
    ctx.closePath(); ctx.fill(); ctx.stroke();
  });

  // H-Stab
  const hs = scale * geo.hstab_semispan * 1.1;
  const hrc = scale * geo.hstab_rc * 0.55;
  const htc = scale * geo.hstab_tc * 0.55;
  [-1,1].forEach(d => {
    ctx.fillStyle = 'rgba(245,158,11,0.12)'; ctx.strokeStyle = C.gold; ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(cx + d*10, cy + scale * geo.semispan * 0.58);
    ctx.lineTo(cx + d*hs, cy + scale * geo.semispan * 0.58 - htc*0.4);
    ctx.lineTo(cx + d*hs, cy + scale * geo.semispan * 0.58 + htc*0.6);
    ctx.lineTo(cx + d*10, cy + scale * geo.semispan * 0.58 + hrc*0.6);
    ctx.closePath(); ctx.fill(); ctx.stroke();
  });

  // V-Stab
  ctx.fillStyle = 'rgba(16,185,129,0.1)'; ctx.strokeStyle = C.green; ctx.lineWidth = 1;
  ctx.fillRect(cx-5, cy + scale*geo.semispan*0.52, 10, scale*0.16);
  ctx.strokeRect(cx-5, cy + scale*geo.semispan*0.52, 10, scale*0.16);

  // Propeller
  const ey = cy - scale*geo.semispan*0.82;
  ctx.strokeStyle = 'rgba(0,200,240,0.5)'; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.ellipse(cx, ey, 7, scale*0.19, 0, 0, Math.PI*2); ctx.stroke();
  ctx.beginPath(); ctx.ellipse(cx, ey, scale*0.19, 7, 0, 0, Math.PI*2); ctx.stroke();

  // Span dim arrow
  ctx.strokeStyle = 'rgba(245,158,11,0.4)'; ctx.lineWidth = 0.7; ctx.setLineDash([3,3]);
  ctx.beginPath(); ctx.moveTo(cx-ws, cy - ws*0.3); ctx.lineTo(cx+ws, cy - ws*0.3); ctx.stroke();
  ctx.setLineDash([]);
  labelDim(ctx, cx-20, cy - ws*0.3 - 5, `SPAN: ${geo.full_span.toFixed(3)} m`, C.gold);
}

function drawFrontView(ctx, W, H, p, geo) {
  const cx = W/2, cy = H/2 + 20;
  const scale = Math.min(W,H) * 0.36 / geo.semispan;
  const ws = scale * geo.semispan;

  ctx.fillStyle='rgba(0,200,240,0.06)'; ctx.strokeStyle=C.accent; ctx.lineWidth=1.8;
  ctx.beginPath(); ctx.ellipse(cx,cy,22,14,0,0,Math.PI*2); ctx.fill(); ctx.stroke();
  [-1,1].forEach(d=>{
    ctx.fillStyle='rgba(0,200,240,0.11)'; ctx.strokeStyle=C.accent; ctx.lineWidth=1.4;
    ctx.beginPath();
    ctx.moveTo(cx+d*20,cy); ctx.lineTo(cx+d*ws,cy-11); ctx.lineTo(cx+d*ws,cy+9); ctx.lineTo(cx+d*20,cy+5);
    ctx.closePath(); ctx.fill(); ctx.stroke();
  });
  const hs = scale*geo.hstab_semispan*1.1;
  [-1,1].forEach(d=>{
    ctx.fillStyle='rgba(245,158,11,0.12)'; ctx.strokeStyle=C.gold; ctx.lineWidth=1;
    ctx.beginPath();
    ctx.moveTo(cx+d*10,cy); ctx.lineTo(cx+d*hs,cy-5); ctx.lineTo(cx+d*hs,cy+5); ctx.lineTo(cx+d*10,cy+3);
    ctx.closePath(); ctx.fill(); ctx.stroke();
  });
  const vH = scale * p.vstab_semispan_m * 2.5;
  ctx.fillStyle='rgba(16,185,129,0.1)'; ctx.strokeStyle=C.green; ctx.lineWidth=1;
  ctx.beginPath(); ctx.moveTo(cx,cy); ctx.lineTo(cx-8,cy-vH); ctx.lineTo(cx+8,cy-vH); ctx.closePath();
  ctx.fill(); ctx.stroke();

  ctx.strokeStyle='rgba(0,200,240,0.5)'; ctx.lineWidth=3;
  ctx.beginPath(); ctx.moveTo(cx,cy-54); ctx.lineTo(cx,cy+54); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx-54,cy); ctx.lineTo(cx+54,cy); ctx.stroke();
  ctx.beginPath(); ctx.arc(cx,cy,8,0,Math.PI*2); ctx.stroke();

  labelDim(ctx, cx-ws, cy + scale*0.38, `← SPAN: ${geo.full_span.toFixed(3)} m →`);
}

function drawSideView(ctx, W, H, p, geo) {
  const cx=W/2, cy=H/2+10;
  const sc = Math.min(W,H) * 0.32;

  ctx.fillStyle='rgba(0,200,240,0.06)'; ctx.strokeStyle=C.accent; ctx.lineWidth=1.8;
  ctx.beginPath();
  ctx.moveTo(cx-sc,cy-14); ctx.bezierCurveTo(cx-sc*0.5,cy-25,cx+sc*0.4,cy-18,cx+sc,cy-7);
  ctx.bezierCurveTo(cx+sc,cy+10,cx+sc*0.5,cy+16,cx-sc*0.3,cy+16);
  ctx.bezierCurveTo(cx-sc*0.6,cy+12,cx-sc,cy+7,cx-sc,cy-14);
  ctx.closePath(); ctx.fill(); ctx.stroke();

  const wc = sc * (geo.avg_chord / geo.semispan) * 1.4;
  ctx.fillStyle='rgba(0,200,240,0.15)'; ctx.strokeStyle=C.accent; ctx.lineWidth=1.4;
  ctx.fillRect(cx-sc*0.18, cy-20, wc, 9); ctx.strokeRect(cx-sc*0.18, cy-20, wc, 9);

  const hc = sc * (geo.hstab_rc / geo.semispan) * 1.1;
  ctx.fillStyle='rgba(245,158,11,0.15)'; ctx.strokeStyle=C.gold; ctx.lineWidth=1;
  ctx.fillRect(cx+sc*0.52, cy-4, hc, 5); ctx.strokeRect(cx+sc*0.52, cy-4, hc, 5);

  ctx.fillStyle='rgba(16,185,129,0.1)'; ctx.strokeStyle=C.green; ctx.lineWidth=1;
  ctx.beginPath();
  ctx.moveTo(cx+sc*0.52,cy); ctx.lineTo(cx+sc*0.7,cy-sc*0.4); ctx.lineTo(cx+sc*0.88,cy);
  ctx.closePath(); ctx.fill(); ctx.stroke();

  ctx.strokeStyle='rgba(0,200,240,0.45)'; ctx.lineWidth=1.5;
  ctx.beginPath(); ctx.ellipse(cx-sc,cy-4,4,sc*0.27,0,0,Math.PI*2); ctx.stroke();

  ctx.strokeStyle='rgba(245,158,11,0.35)'; ctx.lineWidth=0.8; ctx.setLineDash([3,3]);
  ctx.beginPath(); ctx.moveTo(cx-sc*0.18,cy+34); ctx.lineTo(cx+sc*0.7,cy+34); ctx.stroke();
  ctx.setLineDash([]);
  labelDim(ctx, cx+sc*0.1, cy+45, `Tail arm: ${p.hstab_moment_arm_m} m`, C.gold);
}

function drawIso(ctx, W, H, p, geo, angle) {
  const a = angle * Math.PI/180;
  const cosA=Math.cos(a), sinA=Math.sin(a);
  const S = Math.min(W,H)*0.27;
  const cx=W/2, cy=H/2+20;

  const proj = (x,y,z) => {
    const rx=x*cosA-z*sinA, rz=x*sinA+z*cosA;
    return [cx+rx-rz*0.28, cy-y*0.88-rz*0.2];
  };

  const fLen=S*1.65;
  const fSlots=24;
  ctx.strokeStyle=C.accent; ctx.lineWidth=1.6;
  for (let side of [-1,1]) {
    ctx.beginPath();
    for (let i=0;i<=fSlots;i++){
      const t=i/fSlots, z=(t-0.5)*fLen;
      const r=t<0.12?t*9:t>0.88?(1-t)*9:9;
      const [px,py]=proj(0,0,z);
      if(i===0)ctx.moveTo(px,py-r*side); else ctx.lineTo(px,py-r*side);
    }
    ctx.stroke();
  }

  [-1,1].forEach(d=>{
    const ws=S*(geo.semispan/geo.semispan);
    const rc=S*(p.root_chord_m/geo.semispan)*0.52;
    const tc=S*(p.tip_chord_m/geo.semispan)*0.52;
    const verts=[[d*12,0,-8],[d*ws*0.9,0,4],[d*ws*0.9,0,rc],[d*12,0,rc+tc*0.3]];
    ctx.fillStyle='rgba(0,200,240,0.13)'; ctx.strokeStyle=C.accent; ctx.lineWidth=1.3;
    ctx.beginPath();
    verts.forEach(([x,y,z],i)=>{ const [px,py]=proj(x,y,z); if(i===0)ctx.moveTo(px,py); else ctx.lineTo(px,py); });
    ctx.closePath(); ctx.fill(); ctx.stroke();
  });

  [-1,1].forEach(d=>{
    const hs=S*(geo.hstab_semispan/geo.semispan)*1.05;
    const hc=S*(geo.hstab_rc/geo.semispan)*0.45;
    const verts=[[d*10,0,S*0.68],[d*hs,0,S*0.73],[d*hs,0,S*0.73+hc],[d*10,0,S*0.68+hc+4]];
    ctx.fillStyle='rgba(245,158,11,0.13)'; ctx.strokeStyle=C.gold; ctx.lineWidth=1;
    ctx.beginPath();
    verts.forEach(([x,y,z],i)=>{ const [px,py]=proj(x,y,z); if(i===0)ctx.moveTo(px,py); else ctx.lineTo(px,py); });
    ctx.closePath(); ctx.fill(); ctx.stroke();
  });

  const vstab=[[0,0,S*0.64],[0,S*0.19,S*0.70],[0,S*0.19,S*0.79],[0,0,S*0.83]];
  ctx.fillStyle='rgba(16,185,129,0.12)'; ctx.strokeStyle=C.green; ctx.lineWidth=1;
  ctx.beginPath();
  vstab.forEach(([x,y,z],i)=>{ const [px,py]=proj(x,y,z); if(i===0)ctx.moveTo(px,py); else ctx.lineTo(px,py); });
  ctx.closePath(); ctx.fill(); ctx.stroke();

  const [pcx,pcy]=proj(0,0,-S*0.86);
  ctx.strokeStyle='rgba(0,200,240,0.55)'; ctx.lineWidth=2.5;
  ctx.beginPath(); ctx.moveTo(pcx,pcy-30); ctx.lineTo(pcx,pcy+30); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(pcx-30,pcy); ctx.lineTo(pcx+30,pcy); ctx.stroke();
  ctx.beginPath(); ctx.arc(pcx,pcy,6,0,Math.PI*2); ctx.fillStyle=C.accent; ctx.fill();

  ctx.fillStyle='rgba(0,200,240,0.45)'; ctx.font='9px JetBrains Mono,monospace';
  const [wx,wy]=proj(S*0.45,0,5); ctx.fillText('WING',wx+3,wy);
  ctx.fillStyle='rgba(245,158,11,0.6)'; const [hx,hy]=proj(S*0.18,0,S*0.76); ctx.fillText('H-STAB',hx+3,hy);
  ctx.fillStyle='rgba(16,185,129,0.6)'; const [vx,vy]=proj(0,S*0.19,S*0.71); ctx.fillText('V-STAB',vx+3,vy);
}

// ── AirframeCanvas ────────────────────────────────────────────
function AirframeCanvas({ view, params }) {
  const ref = useRef(null);
  const autoRef = useRef(null);
  const angleRef = useRef(30);
  const geo = computeGeometry(params);

  const draw = useCallback(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const W=canvas.width, H=canvas.height;
    ctx.clearRect(0,0,W,H);
    ctx.fillStyle='#050810'; ctx.fillRect(0,0,W,H);
    drawGrid(ctx,W,H);
    if      (view==='top')   drawTopView(ctx,W,H,params,geo);
    else if (view==='front') drawFrontView(ctx,W,H,params,geo);
    else if (view==='side')  drawSideView(ctx,W,H,params,geo);
    else                     drawIso(ctx,W,H,params,geo,angleRef.current);
  }, [view, params, geo]);

  useEffect(() => {
    const c=ref.current; if(!c) return;
    const ro=new ResizeObserver(()=>{ c.width=c.offsetWidth; c.height=c.offsetHeight; draw(); });
    ro.observe(c); return ()=>ro.disconnect();
  }, [draw]);

  useEffect(() => {
    if(view==='auto'){
      autoRef.current=setInterval(()=>{ angleRef.current=(angleRef.current+0.5)%360; draw(); },30);
    } else { clearInterval(autoRef.current); angleRef.current=30; draw(); }
    return ()=>clearInterval(autoRef.current);
  }, [view, draw]);

  return <canvas ref={ref} style={{display:'block',width:'100%',height:'100%'}}/>;
}

// ── Main AirframeTab ──────────────────────────────────────────
const VIEWS = ['iso','top','front','side','auto'];
const CRUISE_V = 17.91;

export default function AirframeTab({ params }) {
  const [view, setView] = useState('iso');

  const geo    = computeGeometry(params);
  const totW   = computeTotalWeight(params);
  const batW   = computeBatteryWeight(params);
  const cruiseAero  = computeAero(params, CRUISE_V);
  const critSpeeds  = computeCriticalSpeeds(params);
  const compliance  = checkCompliance(params, cruiseAero, critSpeeds);
  const voltage     = params.cell_voltage_V * params.cells_series;

  const passCnt = compliance.filter(c=>c.pass).length;

  return (
    <div style={{ display:'grid', gridTemplateColumns:'1fr 280px', gridTemplateRows:'auto 1fr', gap:10, padding:12, height:'100%', overflow:'hidden' }}>

      {/* 3D Canvas Panel */}
      <div style={{ background:'radial-gradient(ellipse at center,#0a1520,#050810)', border:`1px solid ${C.border}`, borderRadius:8, position:'relative', minHeight:340 }}>
        <div style={{ position:'absolute', top:10, left:14, zIndex:2 }}>
          <div style={{ fontFamily:"'Orbitron',monospace", fontSize:9, letterSpacing:2, color:C.t3 }}>3D AIRFRAME VIEW</div>
        </div>

        {/* HUD overlay */}
        <div style={{ position:'absolute', top:8, right:12, zIndex:2, fontFamily:"'JetBrains Mono',monospace", fontSize:10, color:'rgba(0,200,240,0.6)', textAlign:'right', lineHeight:1.8 }}>
          <div>AR = {params.aspect_ratio.toFixed(2)}</div>
          <div>λ = {params.taper_ratio.toFixed(3)}</div>
          <div>S = {geo.wing_area.toFixed(4)} m²</div>
          <div>b = {geo.full_span.toFixed(3)} m</div>
        </div>

        <div style={{ position:'absolute', inset:0 }}>
          <AirframeCanvas view={view} params={params}/>
        </div>

        {/* View selector */}
        <div style={{ position:'absolute', bottom:10, left:'50%', transform:'translateX(-50%)', display:'flex', gap:5, zIndex:2 }}>
          {VIEWS.map(v=>(
            <button key={v} onClick={()=>setView(v)} style={{
              padding:'4px 10px', border:`1px solid ${view===v?C.accent:C.border}`,
              borderRadius:4, background:view===v?'rgba(0,200,240,0.12)':'rgba(10,14,24,0.85)',
              color:view===v?C.accent:C.t3,
              fontFamily:"'JetBrains Mono',monospace", fontSize:9, cursor:'pointer',
              transition:'all .18s',
            }}>{v.toUpperCase()}</button>
          ))}
        </div>
      </div>

      {/* Right column - geometry + compliance */}
      <div style={{ display:'flex', flexDirection:'column', gap:10, overflow:'auto' }}>
        <Panel title="Geometry Results" accent={C.accent}>
          <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:6}}>
            <MetricCard label="Wing Area"   value={geo.wing_area}   unit="m²"  size="sm" color={C.accent}/>
            <MetricCard label="Full Span"   value={geo.full_span}   unit="m"   size="sm" color={C.accent}/>
            <MetricCard label="Semispan"    value={geo.semispan}    unit="m"   size="sm"/>
            <MetricCard label="Avg Chord"   value={geo.avg_chord}   unit="m"   size="sm"/>
            <MetricCard label="H-Stab Area" value={geo.hstab_area}  unit="m²"  size="sm" color={C.gold}/>
            <MetricCard label="V-Stab Area" value={geo.vstab_area}  unit="m²"  size="sm" color={C.green}/>
          </div>
        </Panel>

        <Panel title="Mass Budget" accent={C.amber}>
          {[
            ['Airframe', params.airframe_weight_kg, C.accent],
            ['Battery',  batW, C.green],
            ['Payload',  params.payload_weight_kg, C.gold],
            ['TOTAL',    totW, C.red],
          ].map(([lbl,val,col])=>(
            <div key={lbl} style={{display:'flex',justifyContent:'space-between',alignItems:'center',padding:'4px 0',borderBottom:`1px solid rgba(30,45,71,0.4)`}}>
              <span style={{fontSize:11,color:C.t2}}>{lbl}</span>
              <Badge color={col}>{val.toFixed(3)} kg</Badge>
            </div>
          ))}
        </Panel>

        <Panel title={`Compliance ${passCnt}/${compliance.length}`} accent={passCnt===compliance.length?C.green:C.red}>
          {compliance.map((c,i)=>(
            <div key={i} style={{display:'flex',justifyContent:'space-between',alignItems:'center',padding:'4px 6px',marginBottom:3,borderRadius:4,background:c.pass?'rgba(16,185,129,0.06)':'rgba(239,68,68,0.06)',border:`1px solid ${c.pass?'rgba(16,185,129,0.2)':'rgba(239,68,68,0.2)'}`}}>
              <span style={{fontSize:10,color:C.t2,flex:1}}>{c.req}</span>
              <span style={{fontFamily:"'JetBrains Mono',monospace",fontSize:10,color:c.pass?C.green:C.red,marginLeft:8}}>{c.actual}</span>
              <span style={{marginLeft:6,fontSize:12,color:c.pass?C.green:C.red}}>{c.pass?'✓':'✗'}</span>
            </div>
          ))}
        </Panel>
      </div>

      {/* Bottom row - aero results strip */}
      <div style={{ gridColumn:'1/-1', display:'grid', gridTemplateColumns:'repeat(8,1fr)', gap:8 }}>
        {[
          ['Cruise CL',  cruiseAero.CL.toFixed(3),  '', C.accent],
          ['Cruise CD',  cruiseAero.CD.toFixed(4),  '', C.t2],
          ['L/D',        cruiseAero.LD.toFixed(2),  '', C.gold],
          ['Lift',       cruiseAero.Lift.toFixed(1),'N', C.accent],
          ['Drag',       cruiseAero.Drag.toFixed(2),'N', C.t2],
          ['Stall V',    critSpeeds.V_stall.toFixed(2),'m/s', C.red],
          ['Flight Time',cruiseAero.flight_time_min.toFixed(1),'min', C.green],
          ['Range',      cruiseAero.range_km.toFixed(2),'km', C.green],
        ].map(([lbl,val,unit,col])=>(
          <div key={lbl} style={{background:C.s2,border:`1px solid ${C.border}`,borderRadius:6,padding:'8px 10px',borderLeft:`2px solid ${col}`}}>
            <div style={{fontFamily:"'JetBrains Mono',monospace",fontSize:8,color:C.t3,letterSpacing:1,textTransform:'uppercase',marginBottom:3}}>{lbl}</div>
            <div style={{fontFamily:"'JetBrains Mono',monospace",fontSize:16,color:col}}>{val}<span style={{fontSize:9,color:C.t3,marginLeft:3}}>{unit}</span></div>
          </div>
        ))}
      </div>
    </div>
  );
}
