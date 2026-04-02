import { useMemo, useState } from 'react';
import { Panel, MetricCard, ComplianceRow, ActionButton, Badge, InfoBox, C as PC } from '../ui/Primitives.jsx';
import {
  computeGeometry, computeTotalWeight, computeBatteryWeight,
  computeAero, computeEnvelope, computeVTOL,
  computeCriticalSpeeds, checkCompliance,
} from '../../data/physics.js';

const C = { ...PC,
  accent:'#00c8f0', gold:'#f59e0b', green:'#10b981', red:'#ef4444',
  purple:'#8b5cf6', surface:'#111622', s2:'#161d2e', border:'#1e2d47',
  bg2:'#0c1018', t2:'#94a3b8', t3:'#4a6080',
};

const CRUISE_V = 17.91;

// ── PDF generation (jsPDF) ────────────────────────────────────
async function generatePDF(params, geo, aero, crits, vtol, compliance, totW, batW) {
  const { jsPDF } = await import('jspdf');
  await import('jspdf-autotable');

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const W = doc.internal.pageSize.getWidth();
  const H = doc.internal.pageSize.getHeight();

  // ── Helpers ──
  const col = (r,g,b) => doc.setTextColor(r,g,b);
  const font = (sz,style='normal') => { doc.setFontSize(sz); doc.setFont('helvetica',style); };
  const line = (y) => { doc.setDrawColor(30,45,71); doc.setLineWidth(0.3); doc.line(14,y,W-14,y); };
  const rect = (x,y,w,h,r=0,g=0,b=0,alpha=0.1) => {
    doc.setFillColor(r,g,b);
    doc.setDrawColor(r,g,b);
    doc.roundedRect(x,y,w,h,2,2,'F');
  };

  // ── Cover ──
  doc.setFillColor(7,9,15); doc.rect(0,0,W,H,'F');

  // Header band
  doc.setFillColor(0,200,240);
  doc.rect(0,0,W,2,'F');
  doc.setFillColor(0,200,240,0.06);
  doc.rect(0,2,W,42,'F');

  col(0,200,240); font(22,'bold');
  doc.text('TRAVAN UAV SIM', 14, 24);
  col(200,200,220); font(10,'normal');
  doc.text('AERODYNAMIC PERFORMANCE ANALYSIS REPORT', 14, 33);
  col(74,96,128); font(8);
  doc.text(`Generated: ${new Date().toLocaleString()}  ·  Configuration: ${params.vtol_config.toUpperCase()}`, 14, 42);

  // Accent line
  doc.setDrawColor(0,200,240); doc.setLineWidth(0.4); doc.line(14,48,W-14,48);

  // Key metrics boxes
  const metrics = [
    ['Cruise Speed', `${CRUISE_V} m/s`, [0,200,240]],
    ['Flight Time',  `${aero.flight_time_min.toFixed(1)} min`, [16,185,129]],
    ['Range',        `${aero.range_km.toFixed(1)} km`, [16,185,129]],
    ['MTOW',         `${totW.toFixed(3)} kg`, [245,158,11]],
    ['L/D Max',      `${crits.maxLDPt.ld.toFixed(2)}`, [245,158,11]],
    ['Stall Speed',  `${crits.V_stall.toFixed(2)} m/s`, [239,68,68]],
  ];
  const bw=29, bh=20, by=52;
  metrics.forEach(([lbl,val,[r,g,b]],i)=>{
    const bx=14+i*(bw+2);
    doc.setFillColor(17,22,34); doc.roundedRect(bx,by,bw,bh,1.5,1.5,'F');
    doc.setDrawColor(r,g,b,0.4); doc.roundedRect(bx,by,bw,bh,1.5,1.5,'S');
    doc.setDrawColor(r,g,b); doc.setLineWidth(0.8); doc.line(bx,by+1,bx,by+bh-1);
    col(r,g,b); font(12,'bold');
    doc.text(val,bx+bw/2,by+12,{align:'center'});
    col(74,96,128); font(6,'normal');
    doc.text(lbl,bx+bw/2,by+17,{align:'center'});
  });

  // ── Section: Mission Compliance ──
  let y=82;
  col(0,200,240); font(10,'bold'); doc.text('MISSION COMPLIANCE', 14, y); y+=4;
  line(y); y+=5;

  compliance.forEach(chk=>{
    const [r,g,b]=chk.pass?[16,185,129]:[239,68,68];
    doc.setFillColor(r,g,b,chk.pass?0.06:0.08);
    doc.roundedRect(14,y-3,W-28,8,1,1,'F');
    col(r,g,b); font(8,'bold'); doc.text(chk.pass?'✓':'✗',17,y+2);
    col(148,163,184); font(8,'normal'); doc.text(chk.req,24,y+2);
    col(r,g,b); font(8,'bold'); doc.text(chk.actual,W-30,y+2,{align:'right'});
    y+=10;
  });

  // ── Section: Airframe Geometry ──
  y+=4; col(0,200,240); font(10,'bold'); doc.text('AIRFRAME GEOMETRY', 14, y); y+=4;
  line(y); y+=6;

  const geomRows=[
    ['Wing Area',        `${geo.wing_area.toFixed(4)} m²`],
    ['Full Span',        `${geo.full_span.toFixed(4)} m`],
    ['Root Chord',       `${params.root_chord_m.toFixed(4)} m`],
    ['Tip Chord',        `${params.tip_chord_m.toFixed(4)} m`],
    ['Aspect Ratio',     `${params.aspect_ratio}`],
    ['Taper Ratio',      `${params.taper_ratio}`],
    ['Oswald Eff.',      `${params.oswald_efficiency}`],
    ['Wing Loading',     `${params.wing_loading_gdm2} g/dm²`],
    ['H-Stab Area',      `${geo.hstab_area.toFixed(4)} m²`],
    ['H-Stab Semispan',  `${geo.hstab_semispan.toFixed(4)} m`],
    ['V-Stab Area',      `${geo.vstab_area.toFixed(4)} m²`],
  ];
  doc.autoTable({
    startY: y, margin:{left:14,right:14},
    head:[['Parameter','Value']],
    body: geomRows,
    theme:'plain',
    headStyles:{fillColor:[17,22,34],textColor:[0,200,240],fontStyle:'bold',fontSize:8},
    bodyStyles:{fillColor:[11,16,24],textColor:[148,163,184],fontSize:8},
    alternateRowStyles:{fillColor:[17,22,34]},
    columnStyles:{0:{cellWidth:80},1:{cellWidth:60,halign:'right',textColor:[0,200,240]}},
  });
  y=doc.lastAutoTable.finalY+8;

  // ── Page 2 ──
  doc.addPage();
  doc.setFillColor(7,9,15); doc.rect(0,0,W,H,'F');
  doc.setFillColor(0,200,240); doc.rect(0,0,W,1.5,'F');
  y=14;

  // ── Aero performance ──
  col(0,200,240); font(10,'bold'); doc.text('AERODYNAMIC PERFORMANCE @ CRUISE', 14, y); y+=4;
  line(y); y+=6;

  const aeroRows=[
    ['Cruise Speed',         `${CRUISE_V} m/s`],
    ['Lift Coefficient CL',  aero.CL.toFixed(4)],
    ['Drag Coefficient CD',  aero.CD.toFixed(4)],
    ['CD0 (parasitic)',       aero.CD0.toFixed(4)],
    ['CDi (induced)',         aero.CDi.toFixed(4)],
    ['Lift Force',           `${aero.Lift.toFixed(2)} N`],
    ['Drag Force',           `${aero.Drag.toFixed(3)} N`],
    ['L/D Ratio',            aero.LD.toFixed(3)],
    ['Stall Speed',          `${crits.V_stall.toFixed(3)} m/s`],
    ['Stall Margin',         `${aero.stall_margin.toFixed(3)} m/s`],
    ['Flight Time',          `${aero.flight_time_min.toFixed(2)} min`],
    ['Range',                `${aero.range_km.toFixed(3)} km`],
    ['Propulsive Power',     `${aero.elec_power.toFixed(0)} W`],
    ['Current Draw',         `${aero.current.toFixed(2)} A`],
  ];
  doc.autoTable({
    startY:y, margin:{left:14,right:14},
    head:[['Parameter','Value at Cruise']],
    body:aeroRows,
    theme:'plain',
    headStyles:{fillColor:[17,22,34],textColor:[0,200,240],fontStyle:'bold',fontSize:8},
    bodyStyles:{fillColor:[11,16,24],textColor:[148,163,184],fontSize:8},
    alternateRowStyles:{fillColor:[17,22,34]},
    columnStyles:{0:{cellWidth:80},1:{cellWidth:60,halign:'right',textColor:[0,200,240]}},
  });
  y=doc.lastAutoTable.finalY+10;

  // ── Critical speeds ──
  col(245,158,11); font(10,'bold'); doc.text('CRITICAL SPEEDS', 14, y); y+=4;
  line(y); y+=6;

  const critRows=[
    ['Stall Speed',        `${crits.V_stall.toFixed(2)} m/s`],
    ['Min Power Speed',    `${crits.minPwrPt.spd.toFixed(2)} m/s`],
    ['Min Drag Speed',     `${crits.minDragPt.spd.toFixed(2)} m/s`],
    ['Max Endurance Speed',`${crits.maxFTPt.spd.toFixed(2)} m/s   → ${crits.maxFTPt.ft.toFixed(1)} min`],
    ['Max Range Speed',    `${crits.maxRngPt.spd.toFixed(2)} m/s   → ${crits.maxRngPt.rng.toFixed(2)} km`],
    ['Max L/D Speed',      `${crits.maxLDPt.spd.toFixed(2)} m/s   → L/D ${crits.maxLDPt.ld.toFixed(2)}`],
  ];
  doc.autoTable({
    startY:y, margin:{left:14,right:14},
    head:[['Critical Point','Value']],
    body:critRows,
    theme:'plain',
    headStyles:{fillColor:[17,22,34],textColor:[245,158,11],fontStyle:'bold',fontSize:8},
    bodyStyles:{fillColor:[11,16,24],textColor:[148,163,184],fontSize:8},
    alternateRowStyles:{fillColor:[17,22,34]},
    columnStyles:{0:{cellWidth:80},1:{cellWidth:80,halign:'right',textColor:[245,158,11]}},
  });
  y=doc.lastAutoTable.finalY+10;

  // ── VTOL ──
  col(16,185,129); font(10,'bold'); doc.text('VTOL PERFORMANCE', 14, y); y+=4;
  line(y); y+=6;

  const vtolRows=[
    ['Config',              params.vtol_config.toUpperCase()],
    ['Lift Rotors',         `${params.vtol_rotor_count}× Ø${params.vtol_rotor_diameter_m}m`],
    ['Hover Power',         `${vtol.P_total_hover.toFixed(0)} W`],
    ['Hover Current',       `${vtol.I_hover.toFixed(1)} A`],
    ['Hover Endurance',     `${vtol.hover_time_min.toFixed(1)} min`],
    ['Disk Loading',        `${vtol.disk_loading.toFixed(1)} N/m²`],
    ['Induced Velocity',    `${vtol.v_induced.toFixed(2)} m/s`],
    ['Figure of Merit',     vtol.figure_of_merit.toFixed(2)],
    ['Transition Speed',    `${params.vtol_transition_speed_ms} m/s`],
  ];
  doc.autoTable({
    startY:y, margin:{left:14,right:14},
    head:[['VTOL Parameter','Value']],
    body:vtolRows,
    theme:'plain',
    headStyles:{fillColor:[17,22,34],textColor:[16,185,129],fontStyle:'bold',fontSize:8},
    bodyStyles:{fillColor:[11,16,24],textColor:[148,163,184],fontSize:8},
    alternateRowStyles:{fillColor:[17,22,34]},
    columnStyles:{0:{cellWidth:80},1:{cellWidth:60,halign:'right',textColor:[16,185,129]}},
  });

  // Footer
  const pages = doc.getNumberOfPages();
  for(let i=1;i<=pages;i++){
    doc.setPage(i);
    col(30,50,70); font(7,'normal');
    doc.text(`Travan UAV Sim v2.0  ·  Page ${i} of ${pages}  ·  Confidential`,W/2,H-6,{align:'center'});
    doc.setDrawColor(30,50,70); doc.setLineWidth(0.2); doc.line(14,H-9,W-14,H-9);
  }

  return doc.output('arraybuffer');
}

// ── ReportTab UI ──────────────────────────────────────────────
export default function ReportTab({ params }) {
  const [generating, setGenerating] = useState(false);
  const [status, setStatus] = useState(null);

  const geo        = useMemo(()=>computeGeometry(params), [params]);
  const totW       = useMemo(()=>computeTotalWeight(params), [params]);
  const batW       = useMemo(()=>computeBatteryWeight(params), [params]);
  const aero       = useMemo(()=>computeAero(params, CRUISE_V), [params]);
  const crits      = useMemo(()=>computeCriticalSpeeds(params), [params]);
  const vtol       = useMemo(()=>computeVTOL(params), [params]);
  const compliance = useMemo(()=>checkCompliance(params, aero, crits), [params, aero, crits]);

  const passCount = compliance.filter(c=>c.pass).length;

  async function handleGenerate() {
    setGenerating(true); setStatus(null);
    try {
      const buf = await generatePDF(params, geo, aero, crits, vtol, compliance, totW, batW);
      const filename = `Travan_UAV_Report_${Date.now()}.pdf`;

      if (window.electronAPI) {
        const res = await window.electronAPI.savePDF({ buffer: Array.from(new Uint8Array(buf)), filename });
        setStatus(res.success ? { ok:true, msg:`Saved: ${res.filePath}` } : { ok:false, msg:'Save cancelled' });
      } else {
        // Browser fallback
        const blob = new Blob([buf], {type:'application/pdf'});
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href=url; a.download=filename; a.click();
        URL.revokeObjectURL(url);
        setStatus({ ok:true, msg:'PDF downloaded' });
      }
    } catch(e) {
      setStatus({ ok:false, msg:`Error: ${e.message}` });
    } finally {
      setGenerating(false);
    }
  }

  return (
    <div style={{padding:12,display:'flex',flexDirection:'column',gap:10,height:'100%',overflow:'auto'}}>

      {/* Report preview header */}
      <div style={{background:'#0a0e18',border:`1px solid ${C.border}`,borderRadius:8,padding:'16px 20px',display:'flex',alignItems:'center',justifyContent:'space-between'}}>
        <div>
          <div style={{fontFamily:"'Orbitron',monospace",fontSize:14,color:C.accent,letterSpacing:3,marginBottom:4}}>TRAVAN UAV SIM</div>
          <div style={{fontSize:11,color:C.t2}}>Performance Analysis Report · {new Date().toLocaleDateString()}</div>
          <div style={{display:'flex',gap:8,marginTop:8}}>
            <Badge color={passCount===compliance.length?C.green:C.red}>{passCount}/{compliance.length} Requirements Met</Badge>
            <Badge color={C.accent}>{params.vtol_config.toUpperCase()} Config</Badge>
            <Badge color={C.gold}>{totW.toFixed(3)} kg MTOW</Badge>
          </div>
        </div>
        <ActionButton onClick={handleGenerate} disabled={generating} variant="success" icon="📄">
          {generating ? 'Generating...' : 'Export PDF Report'}
        </ActionButton>
      </div>

      {status && (
        <InfoBox color={status.ok?C.green:C.red}>{status.msg}</InfoBox>
      )}

      {/* Report sections preview */}
      <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:10}}>

        {/* Compliance */}
        <Panel title="Mission Compliance Summary" accent={passCount===compliance.length?C.green:C.red}>
          {compliance.map((c,i)=>(
            <ComplianceRow key={i} req={c.req} actual={c.actual} pass={c.pass}/>
          ))}
        </Panel>

        {/* Aero summary */}
        <Panel title="Aerodynamic Summary @ Cruise" accent={C.accent}>
          <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:6}}>
            <MetricCard label="L/D"         value={aero.LD}              color={C.gold}   size="sm"/>
            <MetricCard label="CL"          value={aero.CL}              color={C.accent} size="sm"/>
            <MetricCard label="CD"          value={aero.CD}              color={C.t2}     size="sm" decimals={4}/>
            <MetricCard label="Stall Margin" value={`${aero.stall_margin.toFixed(2)} m/s`} color={aero.stall_margin>2?C.green:C.red} size="sm"/>
            <MetricCard label="Flight Time" value={`${aero.flight_time_min.toFixed(1)} min`} color={C.green} size="sm"/>
            <MetricCard label="Range"       value={`${aero.range_km.toFixed(2)} km`}      color={C.green}  size="sm"/>
          </div>
        </Panel>
      </div>

      {/* Critical speeds */}
      <Panel title="Critical Speed Summary" accent={C.gold}>
        <div style={{display:'grid',gridTemplateColumns:'repeat(6,1fr)',gap:8}}>
          {[
            ['Stall',      crits.V_stall.toFixed(2),   'm/s', C.red],
            ['Min Power',  crits.minPwrPt.spd.toFixed(2), 'm/s', C.green],
            ['Min Drag',   crits.minDragPt.spd.toFixed(2),'m/s', C.gold],
            ['Max Endur.', crits.maxFTPt.spd.toFixed(2),  'm/s', C.accent],
            ['Max Range',  crits.maxRngPt.spd.toFixed(2), 'm/s', C.accent],
            ['Max L/D',    crits.maxLDPt.spd.toFixed(2),  'm/s', C.purple],
          ].map(([lbl,val,unit,col])=>(
            <MetricCard key={lbl} label={lbl} value={`${val} ${unit}`} color={col} size="sm"/>
          ))}
        </div>
      </Panel>

      {/* VTOL summary */}
      <Panel title="VTOL Summary" accent={C.green}>
        <div style={{display:'grid',gridTemplateColumns:'repeat(5,1fr)',gap:8}}>
          <MetricCard label="Config"        value={params.vtol_config}                     color={C.green}  size="sm"/>
          <MetricCard label="Hover Power"   value={`${vtol.P_total_hover.toFixed(0)} W`}   color={C.red}    size="sm"/>
          <MetricCard label="Hover Time"    value={`${vtol.hover_time_min.toFixed(1)} min`} color={C.green}  size="sm"/>
          <MetricCard label="Disk Loading"  value={`${vtol.disk_loading.toFixed(1)} N/m²`} color={C.gold}   size="sm"/>
          <MetricCard label="Transition V"  value={`${params.vtol_transition_speed_ms} m/s`} color={C.accent} size="sm"/>
        </div>
      </Panel>

      {/* Weight breakdown */}
      <Panel title="Weight Breakdown" accent={C.amber}>
        <div style={{display:'grid',gridTemplateColumns:'repeat(4,1fr)',gap:8}}>
          <MetricCard label="Airframe"    value={`${params.airframe_weight_kg.toFixed(3)} kg`} color={C.accent} size="sm" sub={`${(params.airframe_weight_kg/totW*100).toFixed(1)}% of MTOW`}/>
          <MetricCard label="Battery"     value={`${batW.toFixed(3)} kg`}                       color={C.green}  size="sm" sub={`${(batW/totW*100).toFixed(1)}% of MTOW`}/>
          <MetricCard label="Payload"     value={`${params.payload_weight_kg.toFixed(3)} kg`}   color={C.gold}   size="sm" sub={`${(params.payload_weight_kg/totW*100).toFixed(1)}% of MTOW`}/>
          <MetricCard label="MTOW"        value={`${totW.toFixed(3)} kg`}                        color={C.red}    size="sm" size="md"/>
        </div>
      </Panel>

    </div>
  );
}
