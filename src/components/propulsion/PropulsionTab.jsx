import { useMemo } from 'react';
import {
  ResponsiveContainer, LineChart, Line, XAxis, YAxis,
  CartesianGrid, Tooltip, ReferenceLine, Legend, AreaChart, Area,
} from 'recharts';
import { Panel, MetricCard, ProgressBar, Badge, C as PC } from '../ui/Primitives.jsx';
import { computeEnvelope, computePropulsion, computeCriticalSpeeds, computeTotalWeight, computeBatteryWeight } from '../../data/physics.js';

const C = { ...PC,
  accent:'#00c8f0', gold:'#f59e0b', green:'#10b981',
  red:'#ef4444', purple:'#8b5cf6', surface:'#111622',
  s2:'#161d2e', border:'#1e2d47', bg2:'#0c1018',
  t2:'#94a3b8', t3:'#4a6080',
};

const TIP = {
  contentStyle:{background:'#111622',border:'1px solid #1e2d47',borderRadius:5,fontFamily:'JetBrains Mono,monospace',fontSize:10},
  labelStyle:{color:C.accent}, itemStyle:{color:C.t2},
};
const AX = {
  tick:{fill:C.t3,fontSize:9,fontFamily:'JetBrains Mono,monospace'},
  axisLine:{stroke:C.border}, tickLine:{stroke:C.border},
};

function ChartCard({ title, height=200, children }) {
  return (
    <div style={{background:C.surface,border:`1px solid ${C.border}`,borderRadius:8,padding:'12px 14px'}}>
      <div style={{fontFamily:"'Orbitron',monospace",fontSize:9,letterSpacing:2,color:C.accent,textTransform:'uppercase',marginBottom:10}}>{title}</div>
      {children}
    </div>
  );
}

export default function PropulsionTab({ params }) {
  const env     = useMemo(()=>computeEnvelope(params),    [params]);
  const prop    = useMemo(()=>computePropulsion(params),  [params]);
  const crits   = useMemo(()=>computeCriticalSpeeds(params),[params]);
  const totW    = computeTotalWeight(params);
  const batW    = computeBatteryWeight(params);

  const voltage   = params.cell_voltage_V * params.cells_series;
  const massFrac  = (batW / totW * 100).toFixed(1);

  const vCruise = crits.maxFTPt.spd;

  return (
    <div style={{padding:12,display:'flex',flexDirection:'column',gap:10,height:'100%',overflow:'auto'}}>

      {/* Key propulsion metrics */}
      <div style={{display:'grid',gridTemplateColumns:'repeat(6,1fr)',gap:8}}>
        <MetricCard label="Pack Voltage"    value={`${voltage.toFixed(1)} V`}          color={C.gold}   size="sm"/>
        <MetricCard label="Battery Mass"    value={`${batW.toFixed(3)} kg`}             color={C.accent} size="sm"/>
        <MetricCard label="Energy Total"    value={`${prop.energy_Wh.toFixed(1)} Wh`}  color={C.green}  size="sm"/>
        <MetricCard label="Usable Energy"   value={`${prop.usable_Wh.toFixed(1)} Wh`}  color={C.green}  size="sm"/>
        <MetricCard label="Static Thrust"   value={`${prop.T_static.toFixed(2)} N`}    color={C.red}    size="sm"/>
        <MetricCard label="RPM @ Load"      value={`${prop.rpm_loaded.toFixed(0)}`}     color={C.purple} size="sm"/>
      </div>

      {/* Charts row 1 */}
      <div style={{display:'grid',gridTemplateColumns:'1fr 1fr 1fr',gap:10}}>
        <ChartCard title="Power Required vs Airspeed">
          <ResponsiveContainer width="100%" height={190}>
            <AreaChart data={env.data} margin={{top:4,right:4,bottom:4,left:0}}>
              <defs>
                <linearGradient id="pwrGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={C.gold} stopOpacity={0.25}/>
                  <stop offset="95%" stopColor={C.gold} stopOpacity={0}/>
                </linearGradient>
              </defs>
              <CartesianGrid stroke={C.border} strokeDasharray="3 3" opacity={0.5}/>
              <XAxis dataKey="spd" {...AX} label={{value:'m/s',position:'insideBottomRight',offset:-2,fill:C.t3,fontSize:8}}/>
              <YAxis {...AX}/>
              <Tooltip {...TIP}/>
              <ReferenceLine x={vCruise} stroke={C.accent} strokeDasharray="4 3" strokeWidth={1}/>
              <ReferenceLine x={crits.minPwrPt.spd} stroke={C.green} strokeDasharray="4 3" strokeWidth={1}
                label={{value:`Pmin`,fill:C.green,fontSize:8,fontFamily:'JetBrains Mono'}}/>
              <Area dataKey="pwr" name="Power (W)" stroke={C.gold} fill="url(#pwrGrad)" strokeWidth={2} dot={false}/>
            </AreaChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="Current Draw vs Airspeed">
          <ResponsiveContainer width="100%" height={190}>
            <AreaChart data={env.data} margin={{top:4,right:4,bottom:4,left:0}}>
              <defs>
                <linearGradient id="curGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={C.purple} stopOpacity={0.25}/>
                  <stop offset="95%" stopColor={C.purple} stopOpacity={0}/>
                </linearGradient>
              </defs>
              <CartesianGrid stroke={C.border} strokeDasharray="3 3" opacity={0.5}/>
              <XAxis dataKey="spd" {...AX}/>
              <YAxis {...AX}/>
              <Tooltip {...TIP}/>
              <ReferenceLine x={vCruise} stroke={C.accent} strokeDasharray="4 3" strokeWidth={1}/>
              <Area dataKey="cur" name="Current (A)" stroke={C.purple} fill="url(#curGrad)" strokeWidth={2} dot={false}/>
            </AreaChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="Throttle Curve">
          <ResponsiveContainer width="100%" height={190}>
            <LineChart data={prop.throttle_curve} margin={{top:4,right:4,bottom:4,left:0}}>
              <CartesianGrid stroke={C.border} strokeDasharray="3 3" opacity={0.5}/>
              <XAxis dataKey="thr" {...AX} label={{value:'%',position:'insideBottomRight',offset:-2,fill:C.t3,fontSize:8}}/>
              <YAxis {...AX}/>
              <Tooltip {...TIP}/>
              <Legend wrapperStyle={{fontFamily:'JetBrains Mono,monospace',fontSize:9,color:C.t3}}/>
              <Line dataKey="P" name="Power (W)"  stroke={C.gold}   strokeWidth={2} dot={false}/>
              <Line dataKey="T" name="Thrust (N)" stroke={C.red}    strokeWidth={2} dot={false}/>
              <Line dataKey="I" name="Current (A)" stroke={C.purple} strokeWidth={2} dot={false} strokeDasharray="5 3"/>
            </LineChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>

      {/* Charts row 2 */}
      <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:10}}>
        <ChartCard title="Flight Time & Range vs Airspeed">
          <ResponsiveContainer width="100%" height={180}>
            <LineChart data={env.data} margin={{top:4,right:4,bottom:4,left:0}}>
              <CartesianGrid stroke={C.border} strokeDasharray="3 3" opacity={0.5}/>
              <XAxis dataKey="spd" {...AX}/>
              <YAxis yAxisId="ft" {...AX} orientation="left"/>
              <YAxis yAxisId="rng" {...AX} orientation="right"/>
              <Tooltip {...TIP}/>
              <Legend wrapperStyle={{fontFamily:'JetBrains Mono,monospace',fontSize:9,color:C.t3}}/>
              <ReferenceLine x={crits.maxFTPt.spd}  yAxisId="ft" stroke={C.accent} strokeDasharray="4 3" strokeWidth={1}/>
              <ReferenceLine x={crits.maxRngPt.spd} yAxisId="rng" stroke={C.green} strokeDasharray="4 3" strokeWidth={1}/>
              <Line yAxisId="ft"  dataKey="ft"  name="Flight Time (min)" stroke={C.accent} strokeWidth={2} dot={false}/>
              <Line yAxisId="rng" dataKey="rng" name="Range (km)"        stroke={C.green}  strokeWidth={2} dot={false}/>
            </LineChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="Drag Polar (CL vs CD)">
          <ResponsiveContainer width="100%" height={180}>
            <LineChart data={env.data.filter(d=>d.cl<3)} margin={{top:4,right:4,bottom:4,left:0}}>
              <CartesianGrid stroke={C.border} strokeDasharray="3 3" opacity={0.5}/>
              <XAxis dataKey="cd" name="CD" {...AX} label={{value:'CD',position:'insideBottomRight',offset:-2,fill:C.t3,fontSize:8}}/>
              <YAxis dataKey="cl" {...AX} label={{value:'CL',angle:-90,position:'insideLeft',fill:C.t3,fontSize:8}}/>
              <Tooltip {...TIP} formatter={(v,n,p)=>[p.payload?.cl?.toFixed(3),'CL']}/>
              <ReferenceLine y={params.max_CL} stroke={C.red} strokeDasharray="3 3" strokeWidth={1} label={{value:'CLmax',fill:C.red,fontSize:8}}/>
              <Line dataKey="cl" stroke={C.accent} strokeWidth={2} dot={false} name="Polar"/>
            </LineChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>

      {/* Battery health bars */}
      <Panel title="Battery System" accent={C.green}>
        <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:16}}>
          <div style={{display:'flex',flexDirection:'column',gap:8}}>
            <ProgressBar label="Mass Fraction" value={parseFloat(massFrac)} max={50} color={parseFloat(massFrac)>35?C.gold:C.green} showPct/>
            <ProgressBar label="Capacity Used" value={params.capacity_used_pct} max={100} color={C.accent} showPct/>
            <ProgressBar label="Propulsion η" value={params.overall_efficiency_pct} max={100} color={C.green} showPct/>
          </div>
          <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:6}}>
            {[
              [`${params.cells_series}S Config`, `${voltage.toFixed(1)} V`, C.gold],
              [`${params.battery_capacity_mAh} mAh`, 'Capacity', C.accent],
              [`${params.energy_density_Whkg} Wh/kg`, 'Energy Density', C.green],
              [`${params.num_batteries}× pack`, 'Parallel', C.t2],
            ].map(([val,lbl,col])=>(
              <div key={lbl} style={{background:C.s2,border:`1px solid ${C.border}`,borderRadius:5,padding:'7px 10px',borderLeft:`2px solid ${col}`}}>
                <div style={{fontFamily:"'JetBrains Mono',monospace",fontSize:13,color:col}}>{val}</div>
                <div style={{fontSize:9,color:C.t3,marginTop:2}}>{lbl}</div>
              </div>
            ))}
          </div>
        </div>
      </Panel>

    </div>
  );
}
