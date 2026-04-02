import { useMemo, useRef, useEffect, useCallback } from 'react';
import {
  ResponsiveContainer, LineChart, Line, AreaChart, Area,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend, ReferenceLine,
} from 'recharts';
import { Panel, MetricCard, Badge, InfoBox, C as PC } from '../ui/Primitives.jsx';
import { computeVTOL, computeTotalWeight, computeAero } from '../../data/physics.js';

const C = { ...PC,
  accent:'#00c8f0', gold:'#f59e0b', green:'#10b981',
  red:'#ef4444', purple:'#8b5cf6', orange:'#f97316',
  surface:'#111622', s2:'#161d2e', border:'#1e2d47', bg:'#07090f',
  t2:'#94a3b8', t3:'#4a6080',
};
const TIP={contentStyle:{background:'#111622',border:'1px solid #1e2d47',borderRadius:5,fontFamily:'JetBrains Mono,monospace',fontSize:10},labelStyle:{color:C.accent},itemStyle:{color:C.t2}};
const AX={tick:{fill:C.t3,fontSize:9,fontFamily:'JetBrains Mono,monospace'},axisLine:{stroke:C.border},tickLine:{stroke:C.border}};

// ── VTOL Schematic Canvas ─────────────────────────────────────
function VTOLCanvas({ params, vtol }) {
  const ref = useRef(null);

  const draw = useCallback(() => {
    const c = ref.current; if (!c) return;
    const ctx = c.getContext('2d');
    const W=c.width, H=c.height;
    ctx.clearRect(0,0,W,H);
    ctx.fillStyle='#050810'; ctx.fillRect(0,0,W,H);

    // Grid
    ctx.strokeStyle='rgba(30,45,71,0.4)'; ctx.lineWidth=0.5;
    for(let x=0;x<W;x+=40){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,H);ctx.stroke();}
    for(let y=0;y<H;y+=40){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(W,y);ctx.stroke();}

    const cfg = params.vtol_config;
    const cx=W/2, cy=H/2;

    if (cfg === 'quadplane') drawQuadplane(ctx, cx, cy, params, W, H);
    else if (cfg === 'tiltrotor') drawTiltrotor(ctx, cx, cy, params, W, H);
    else drawTailsitter(ctx, cx, cy, params, W, H);
  }, [params]);

  useEffect(()=>{
    const c=ref.current; if(!c) return;
    const ro=new ResizeObserver(()=>{ c.width=c.offsetWidth; c.height=c.offsetHeight; draw(); });
    ro.observe(c); return()=>ro.disconnect();
  },[draw]);

  return <canvas ref={ref} style={{display:'block',width:'100%',height:'100%'}}/>;
}

function drawQuadplane(ctx, cx, cy, p, W, H) {
  const S = Math.min(W,H)*0.32;
  // Fixed wing fuselage
  ctx.fillStyle='rgba(0,200,240,0.07)'; ctx.strokeStyle=C.accent; ctx.lineWidth=2;
  ctx.beginPath(); ctx.ellipse(cx,cy,18,S*0.75,0,0,Math.PI*2); ctx.fill(); ctx.stroke();
  // Wings
  [-1,1].forEach(d=>{
    ctx.fillStyle='rgba(0,200,240,0.11)'; ctx.strokeStyle=C.accent; ctx.lineWidth=1.4;
    ctx.beginPath();
    ctx.moveTo(cx+d*16,cy-18); ctx.lineTo(cx+d*S*0.92,cy-20); ctx.lineTo(cx+d*S*0.92,cy-2); ctx.lineTo(cx+d*16,cy+8);
    ctx.closePath(); ctx.fill(); ctx.stroke();
  });
  // 4 VTOL rotors at wing positions
  const rotor_positions = [
    [cx-S*0.6,cy-16],[cx-S*0.3,cy-18],
    [cx+S*0.3,cy-18],[cx+S*0.6,cy-16],
  ];
  rotor_positions.forEach(([rx,ry])=>{
    const rd = p.vtol_rotor_diameter_m*S*1.5;
    ctx.strokeStyle=C.green; ctx.lineWidth=2.5; ctx.fillStyle='rgba(16,185,129,0.12)';
    ctx.beginPath(); ctx.arc(rx,ry,rd,0,Math.PI*2); ctx.fill(); ctx.stroke();
    // Rotor X arms
    ctx.strokeStyle='rgba(16,185,129,0.5)'; ctx.lineWidth=1;
    ctx.beginPath(); ctx.moveTo(rx-rd*0.7,ry-rd*0.7); ctx.lineTo(rx+rd*0.7,ry+rd*0.7); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(rx+rd*0.7,ry-rd*0.7); ctx.lineTo(rx-rd*0.7,ry+rd*0.7); ctx.stroke();
    // Arrows (downwash)
    ctx.strokeStyle='rgba(16,185,129,0.4)'; ctx.lineWidth=1; ctx.setLineDash([2,3]);
    ctx.beginPath(); ctx.moveTo(rx,ry+rd); ctx.lineTo(rx,ry+rd+16); ctx.stroke();
    ctx.setLineDash([]);
  });
  // Pusher prop (FW)
  ctx.strokeStyle='rgba(0,200,240,0.5)'; ctx.lineWidth=2.5;
  const ey=cy-S*0.82;
  ctx.beginPath(); ctx.ellipse(cx,ey,5,S*0.18,0,0,Math.PI*2); ctx.stroke();
  ctx.beginPath(); ctx.ellipse(cx,ey,S*0.18,5,0,0,Math.PI*2); ctx.stroke();
  // Label
  ctx.fillStyle='rgba(16,185,129,0.6)'; ctx.font='10px JetBrains Mono,monospace';
  ctx.fillText('QUADPLANE CONFIG',W*0.5-60,20);
  ctx.fillStyle='rgba(0,200,240,0.4)'; ctx.font='9px JetBrains Mono,monospace';
  ctx.fillText(`${p.vtol_rotor_count} lift rotors  ·  1 pusher motor`,W*0.5-75,35);
}

function drawTiltrotor(ctx, cx, cy, p, W, H) {
  const S=Math.min(W,H)*0.3;
  // Fuselage
  ctx.fillStyle='rgba(0,200,240,0.07)'; ctx.strokeStyle=C.accent; ctx.lineWidth=2;
  ctx.beginPath(); ctx.ellipse(cx,cy,16,S*0.72,0,0,Math.PI*2); ctx.fill(); ctx.stroke();
  // Wings
  [-1,1].forEach(d=>{
    ctx.fillStyle='rgba(0,200,240,0.11)'; ctx.strokeStyle=C.accent; ctx.lineWidth=1.4;
    ctx.beginPath();
    ctx.moveTo(cx+d*14,cy-15); ctx.lineTo(cx+d*S*0.85,cy-17); ctx.lineTo(cx+d*S*0.85,cy-3); ctx.lineTo(cx+d*14,cy+6);
    ctx.closePath(); ctx.fill(); ctx.stroke();
  });
  // Tiltrotors at wingtips
  [-1,1].forEach(d=>{
    const tx=cx+d*S*0.85, ty=cy-12;
    const rd=p.vtol_rotor_diameter_m*S*1.6;
    // nacelle
    ctx.fillStyle='rgba(245,158,11,0.15)'; ctx.strokeStyle=C.gold; ctx.lineWidth=2;
    ctx.beginPath(); ctx.ellipse(tx,ty,6,12,0,0,Math.PI*2); ctx.fill(); ctx.stroke();
    // rotor disk (tilted)
    ctx.strokeStyle=C.green; ctx.lineWidth=2.5; ctx.fillStyle='rgba(16,185,129,0.12)';
    ctx.beginPath(); ctx.arc(tx,ty-14,rd,0,Math.PI*2); ctx.fill(); ctx.stroke();
    ctx.strokeStyle='rgba(16,185,129,0.5)'; ctx.lineWidth=1;
    ctx.beginPath(); ctx.moveTo(tx-rd,ty-14); ctx.lineTo(tx+rd,ty-14); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(tx,ty-14-rd); ctx.lineTo(tx,ty-14+rd); ctx.stroke();
    // tilt arrow
    ctx.strokeStyle='rgba(245,158,11,0.5)'; ctx.lineWidth=1; ctx.setLineDash([2,2]);
    ctx.beginPath(); ctx.arc(tx,ty,20,-Math.PI*0.9,-Math.PI*0.1); ctx.stroke();
    ctx.setLineDash([]);
  });
  ctx.fillStyle='rgba(16,185,129,0.6)'; ctx.font='10px JetBrains Mono,monospace';
  ctx.fillText('TILTROTOR CONFIG',W*0.5-58,20);
  ctx.fillStyle='rgba(245,158,11,0.5)'; ctx.font='9px JetBrains Mono,monospace';
  ctx.fillText('Wingtip nacelles — tilt 0°↔90°',W*0.5-72,35);
}

function drawTailsitter(ctx, cx, cy, p, W, H) {
  const S=Math.min(W,H)*0.3;
  // Aircraft oriented vertically (hover mode)
  // Fuselage vertical
  ctx.fillStyle='rgba(0,200,240,0.07)'; ctx.strokeStyle=C.accent; ctx.lineWidth=2;
  ctx.beginPath();
  ctx.moveTo(cx-12,cy+S*0.7); ctx.lineTo(cx+12,cy+S*0.7); ctx.lineTo(cx+8,cy-S*0.4); ctx.lineTo(cx-8,cy-S*0.4);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  // Wings become vertical stabilizers
  [-1,1].forEach(d=>{
    ctx.fillStyle='rgba(245,158,11,0.1)'; ctx.strokeStyle=C.gold; ctx.lineWidth=1.2;
    ctx.beginPath();
    ctx.moveTo(cx+d*10,cy); ctx.lineTo(cx+d*S*0.75,cy+10); ctx.lineTo(cx+d*S*0.75,cy+30); ctx.lineTo(cx+d*10,cy+20);
    ctx.closePath(); ctx.fill(); ctx.stroke();
  });
  // Front rotor (top when hovering)
  const rd=p.vtol_rotor_diameter_m*S*1.8;
  ctx.strokeStyle=C.green; ctx.lineWidth=3; ctx.fillStyle='rgba(16,185,129,0.12)';
  ctx.beginPath(); ctx.arc(cx,cy-S*0.4-18,rd,0,Math.PI*2); ctx.fill(); ctx.stroke();
  ctx.strokeStyle='rgba(16,185,129,0.6)'; ctx.lineWidth=1.5;
  ctx.beginPath(); ctx.moveTo(cx-rd,cy-S*0.4-18); ctx.lineTo(cx+rd,cy-S*0.4-18); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx,cy-S*0.4-18-rd); ctx.lineTo(cx,cy-S*0.4-18+rd); ctx.stroke();
  // Arrows down (thrust)
  ctx.strokeStyle='rgba(16,185,129,0.4)'; ctx.lineWidth=1; ctx.setLineDash([2,3]);
  for(let dx of [-rd*0.5,0,rd*0.5]){
    ctx.beginPath(); ctx.moveTo(cx+dx,cy-S*0.4-18+rd+5); ctx.lineTo(cx+dx,cy-S*0.4-18+rd+25); ctx.stroke();
  }
  ctx.setLineDash([]);
  ctx.fillStyle='rgba(16,185,129,0.6)'; ctx.font='10px JetBrains Mono,monospace';
  ctx.fillText('TAILSITTER CONFIG',W*0.5-62,20);
  ctx.fillStyle='rgba(0,200,240,0.4)'; ctx.font='9px JetBrains Mono,monospace';
  ctx.fillText('Hover on tail — nose-up to cruise',W*0.5-78,35);
}

// ── Main VTOLTab ──────────────────────────────────────────────
export default function VTOLTab({ params }) {
  const vtol = useMemo(()=>computeVTOL(params), [params]);
  const W    = computeTotalWeight(params);
  const fwAero = computeAero(params, params.vtol_transition_speed_ms);

  const cfgLabels = {
    quadplane:  'Quadplane',
    tiltrotor:  'Tiltrotor',
    tailsitter: 'Tailsitter',
  };

  return (
    <div style={{padding:12,display:'flex',flexDirection:'column',gap:10,height:'100%',overflow:'auto'}}>

      {/* Config header */}
      <div style={{display:'flex',alignItems:'center',gap:12,background:'#0c1018',border:`1px solid ${C.border}`,borderRadius:8,padding:'10px 16px'}}>
        <Badge color={C.green} size="sm">▲ {cfgLabels[params.vtol_config]}</Badge>
        <span style={{fontSize:11,color:C.t2}}>{params.vtol_rotor_count} lift rotors · Ø{params.vtol_rotor_diameter_m.toFixed(2)}m · Transition @ {params.vtol_transition_speed_ms}m/s</span>
        <div style={{flex:1}}/>
        <Badge color={C.accent}>{W.toFixed(3)} kg MTOW</Badge>
      </div>

      <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:10}}>

        {/* VTOL schematic */}
        <div style={{background:'radial-gradient(ellipse at center,#0a1520,#050810)',border:`1px solid ${C.border}`,borderRadius:8,position:'relative',minHeight:280}}>
          <VTOLCanvas params={params} vtol={vtol}/>
        </div>

        {/* Hover performance */}
        <Panel title="Hover Performance" accent={C.green}>
          <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:8,marginBottom:10}}>
            <MetricCard label="Hover Power"     value={`${vtol.P_total_hover.toFixed(0)} W`}     color={C.red}    size="sm"/>
            <MetricCard label="Hover Current"   value={`${vtol.I_hover.toFixed(1)} A`}            color={C.gold}   size="sm"/>
            <MetricCard label="Hover Endurance" value={`${vtol.hover_time_min.toFixed(1)} min`}   color={C.green}  size="sm"/>
            <MetricCard label="Disk Loading"    value={`${vtol.disk_loading.toFixed(1)} N/m²`}    color={C.accent} size="sm"/>
            <MetricCard label="Induced Vel."    value={`${vtol.v_induced.toFixed(2)} m/s`}        color={C.t2}     size="sm"/>
            <MetricCard label="Figure of Merit" value={vtol.figure_of_merit.toFixed(2)}           color={C.purple} size="sm"/>
          </div>
          <InfoBox color={C.green}>
            Each of {vtol.n_rotors} rotors produces <strong>{vtol.T_per_rotor.toFixed(1)} N</strong> thrust.
            Total disk area: {vtol.A_total.toFixed(4)} m².
            Ideal hover power: {(vtol.P_actual * vtol.n_rotors / vtol.figure_of_merit).toFixed(0)} W.
          </InfoBox>
        </Panel>
      </div>

      {/* Transition corridor chart */}
      <Panel title="VTOL → Fixed-Wing Transition Corridor" accent={C.gold}>
        <ResponsiveContainer width="100%" height={200}>
          <AreaChart data={vtol.transition} margin={{top:4,right:4,bottom:4,left:0}}>
            <defs>
              <linearGradient id="vtolGrad" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor={C.green} stopOpacity={0.3}/>
                <stop offset="100%" stopColor={C.green} stopOpacity={0}/>
              </linearGradient>
              <linearGradient id="fwGrad" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor={C.accent} stopOpacity={0}/>
                <stop offset="100%" stopColor={C.accent} stopOpacity={0.3}/>
              </linearGradient>
            </defs>
            <CartesianGrid stroke={C.border} strokeDasharray="3 3" opacity={0.5}/>
            <XAxis dataKey="pct" {...AX} label={{value:'Transition %',position:'insideBottomRight',offset:-4,fill:C.t3,fontSize:8}}/>
            <YAxis {...AX} label={{value:'Power (W)',angle:-90,position:'insideLeft',fill:C.t3,fontSize:8}}/>
            <Tooltip {...TIP}/>
            <Legend wrapperStyle={{fontFamily:'JetBrains Mono,monospace',fontSize:9,color:C.t3}}/>
            <Area dataKey="P_vtol"  name="VTOL Lift Power (W)"    stroke={C.green}  fill="url(#vtolGrad)" strokeWidth={2} dot={false}/>
            <Area dataKey="P_fw"    name="Fixed-Wing Power (W)"   stroke={C.accent} fill="url(#fwGrad)"   strokeWidth={2} dot={false}/>
            <Line dataKey="P_total" name="Total Power (W)"        stroke={C.red}    strokeWidth={2.5}     dot={false}/>
          </AreaChart>
        </ResponsiveContainer>
      </Panel>

      {/* Tilt angle + speed */}
      <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:10}}>
        <Panel title="Tilt Angle Through Transition" accent={C.amber}>
          <ResponsiveContainer width="100%" height={160}>
            <LineChart data={vtol.transition} margin={{top:4,right:4,bottom:4,left:0}}>
              <CartesianGrid stroke={C.border} strokeDasharray="3 3" opacity={0.5}/>
              <XAxis dataKey="pct" {...AX}/>
              <YAxis {...AX}/>
              <Tooltip {...TIP}/>
              <Line dataKey="tilt_angle" name="Tilt Angle (°)" stroke={C.gold} strokeWidth={2} dot={false}/>
            </LineChart>
          </ResponsiveContainer>
        </Panel>
        <Panel title="Airspeed Through Transition" accent={C.accent}>
          <ResponsiveContainer width="100%" height={160}>
            <LineChart data={vtol.transition} margin={{top:4,right:4,bottom:4,left:0}}>
              <CartesianGrid stroke={C.border} strokeDasharray="3 3" opacity={0.5}/>
              <XAxis dataKey="pct" {...AX}/>
              <YAxis {...AX}/>
              <Tooltip {...TIP}/>
              <ReferenceLine y={params.vtol_transition_speed_ms} stroke={C.accent} strokeDasharray="4 3" strokeWidth={1}/>
              <Line dataKey="spd" name="Airspeed (m/s)" stroke={C.accent} strokeWidth={2} dot={false}/>
            </LineChart>
          </ResponsiveContainer>
        </Panel>
      </div>
    </div>
  );
}
