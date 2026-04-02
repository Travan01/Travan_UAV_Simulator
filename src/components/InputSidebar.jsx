import { Panel, InputRow, SelectRow, SectionLabel, ActionButton, Divider } from './ui/Primitives.jsx';
import { DEFAULT_UAV } from '../data/physics.js';

const C = { cyan:'#00c8f0', amber:'#f59e0b', green:'#10b981', t2:'#94a3b8', t3:'#4a6080', border:'#1e2d47', surface:'#111622', bg2:'#0c1018' };

export default function InputSidebar({ params, setParams, onReset, onSave, onLoad }) {
  const set = (key) => (val) => setParams(p => ({ ...p, [key]: val }));

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden' }}>
      {/* Header */}
      <div style={{ padding: '12px 14px', borderBottom: `1px solid ${C.border}`, background: '#0a0e18' }}>
        <div style={{ fontFamily: "'Orbitron',monospace", fontSize: 11, color: C.cyan, letterSpacing: 2 }}>DESIGN INPUTS</div>
        <div style={{ fontSize: 10, color: C.t3, marginTop: 2 }}>Edit parameters — simulation updates live</div>
      </div>

      {/* Scrollable inputs */}
      <div style={{ flex: 1, overflowY: 'auto', padding: '10px 14px' }}>

        <SectionLabel>Mission Requirements</SectionLabel>
        <InputRow label="Endurance" value={params.endurance_min} onChange={set('endurance_min')} min={5} max={120} step={1} unit="min" />
        <InputRow label="Range" value={params.range_km} onChange={set('range_km')} min={0.5} max={50} step={0.5} unit="km" />
        <InputRow label="Stall Margin" value={params.stall_margin_req} onChange={set('stall_margin_req')} min={1} max={10} step={0.5} unit="m/s" />

        <SectionLabel>Payload</SectionLabel>
        <InputRow label="Payload Weight" value={params.payload_weight_kg} onChange={set('payload_weight_kg')} min={0} max={3} step={0.01} unit="kg" />
        <InputRow label="Payload Power" value={params.payload_power_W} onChange={set('payload_power_W')} min={0} max={50} step={1} unit="W" />

        <SectionLabel>Airframe</SectionLabel>
        <InputRow label="Airframe Mass" value={params.airframe_weight_kg} onChange={set('airframe_weight_kg')} min={0.5} max={10} step={0.05} unit="kg" />
        <InputRow label="Avionics Power" value={params.avionics_power_W} onChange={set('avionics_power_W')} min={1} max={50} step={1} unit="W" />
        <InputRow label="Fuselage Cd" value={params.fuselage_drag_coeff} onChange={set('fuselage_drag_coeff')} min={0.01} max={0.15} step={0.005} unit="" tooltip="Fuselage drag coefficient" />
        <InputRow label="CD0 (zero-lift)" value={params.zero_lift_drag} onChange={set('zero_lift_drag')} min={0.01} max={0.08} step={0.001} unit="" />
        <InputRow label="Air Density" value={params.air_density} onChange={set('air_density')} min={0.9} max={1.3} step={0.001} unit="kg/m³" />

        <SectionLabel>Main Wing</SectionLabel>
        <InputRow label="Wing Loading" value={params.wing_loading_gdm2} onChange={set('wing_loading_gdm2')} min={30} max={300} step={1} unit="g/dm²" tooltip="Higher = smaller wing, faster stall" />
        <InputRow label="Aspect Ratio" value={params.aspect_ratio} onChange={set('aspect_ratio')} min={2} max={20} step={0.1} unit="" tooltip="Span²/Area — higher = more efficient" />
        <InputRow label="Taper Ratio" value={params.taper_ratio} onChange={set('taper_ratio')} min={0.3} max={1.0} step={0.01} unit="" />
        <InputRow label="Oswald Eff." value={params.oswald_efficiency} onChange={set('oswald_efficiency')} min={0.5} max={0.99} step={0.01} unit="" tooltip="Span efficiency factor (0.7–0.9 typical)" />
        <InputRow label="Root Chord" value={params.root_chord_m} onChange={set('root_chord_m')} min={0.05} max={0.8} step={0.005} unit="m" />
        <InputRow label="Tip Chord" value={params.tip_chord_m} onChange={set('tip_chord_m')} min={0.03} max={0.6} step={0.005} unit="m" />
        <InputRow label="Max CL" value={params.max_CL} onChange={set('max_CL')} min={0.8} max={2.5} step={0.05} unit="" tooltip="Max lift coefficient (depends on airfoil)" />

        <SectionLabel>H-Stabilizer</SectionLabel>
        <InputRow label="Volume Ratio" value={params.hstab_vol_ratio} onChange={set('hstab_vol_ratio')} min={0.2} max={0.7} step={0.01} unit="" tooltip="Typical 0.3–0.5" />
        <InputRow label="Moment Arm" value={params.hstab_moment_arm_m} onChange={set('hstab_moment_arm_m')} min={0.2} max={2.0} step={0.01} unit="m" />
        <InputRow label="Aspect Ratio" value={params.hstab_AR} onChange={set('hstab_AR')} min={2} max={8} step={0.1} unit="" />
        <InputRow label="Taper Ratio" value={params.hstab_taper} onChange={set('hstab_taper')} min={0.3} max={1.0} step={0.05} unit="" />
        <InputRow label="TE Sweep" value={params.hstab_sweep_deg} onChange={set('hstab_sweep_deg')} min={0} max={30} step={0.5} unit="°" />

        <SectionLabel>V-Stabilizer</SectionLabel>
        <InputRow label="Volume Ratio" value={params.vstab_vol_ratio} onChange={set('vstab_vol_ratio')} min={0.01} max={0.1} step={0.005} unit="" tooltip="Typical 0.02–0.06" />
        <InputRow label="Moment Arm" value={params.vstab_moment_arm_m} onChange={set('vstab_moment_arm_m')} min={0.2} max={2.0} step={0.01} unit="m" />
        <InputRow label="Semispan" value={params.vstab_semispan_m} onChange={set('vstab_semispan_m')} min={0.05} max={0.5} step={0.01} unit="m" />

        <SectionLabel>Battery</SectionLabel>
        <InputRow label="Capacity" value={params.battery_capacity_mAh} onChange={set('battery_capacity_mAh')} min={500} max={30000} step={100} unit="mAh" />
        <InputRow label="Energy Density" value={params.energy_density_Whkg} onChange={set('energy_density_Whkg')} min={80} max={300} step={5} unit="Wh/kg" />
        <InputRow label="Cell Voltage" value={params.cell_voltage_V} onChange={set('cell_voltage_V')} min={3.0} max={4.2} step={0.05} unit="V" />
        <InputRow label="Cells in Series" value={params.cells_series} onChange={set('cells_series')} min={2} max={12} step={1} unit="S" />
        <InputRow label="Num Batteries" value={params.num_batteries} onChange={set('num_batteries')} min={1} max={4} step={1} unit="" />
        <InputRow label="Capacity Used" value={params.capacity_used_pct} onChange={set('capacity_used_pct')} min={50} max={95} step={1} unit="%" />
        <InputRow label="Prop. Efficiency" value={params.overall_efficiency_pct} onChange={set('overall_efficiency_pct')} min={20} max={80} step={1} unit="%" />

        <SectionLabel>Propeller</SectionLabel>
        <InputRow label="Diameter" value={params.prop_diameter_m} onChange={set('prop_diameter_m')} min={0.1} max={1.0} step={0.01} unit="m" />
        <InputRow label="Pitch" value={params.prop_pitch_m} onChange={set('prop_pitch_m')} min={0.05} max={0.5} step={0.01} unit="m" />
        <InputRow label="Num Blades" value={params.num_blades} onChange={set('num_blades')} min={2} max={6} step={1} unit="" />
        <InputRow label="Motor KV" value={params.motor_kv} onChange={set('motor_kv')} min={100} max={3000} step={10} unit="rpm/V" />

        <SectionLabel>VTOL Configuration</SectionLabel>
        <SelectRow
          label="VTOL Type"
          value={params.vtol_config}
          onChange={set('vtol_config')}
          options={[
            ['quadplane',  'Quadplane (Fixed + 4 rotors)'],
            ['tiltrotor',  'Tiltrotor (V-22 style)'],
            ['tailsitter', 'Tailsitter (Hover on tail)'],
          ]}
        />
        <InputRow label="Lift Rotors" value={params.vtol_rotor_count} onChange={set('vtol_rotor_count')} min={2} max={8} step={1} unit="" />
        <InputRow label="Rotor Diameter" value={params.vtol_rotor_diameter_m} onChange={set('vtol_rotor_diameter_m')} min={0.1} max={0.5} step={0.01} unit="m" />
        <InputRow label="Hover Efficiency" value={params.vtol_hover_efficiency} onChange={set('vtol_hover_efficiency')} min={0.5} max={0.95} step={0.01} unit="" />
        <InputRow label="Transition Speed" value={params.vtol_transition_speed_ms} onChange={set('vtol_transition_speed_ms')} min={5} max={30} step={0.5} unit="m/s" />

        <div style={{ height: 20 }} />
      </div>

      {/* Footer actions */}
      <div style={{
        padding: '10px 14px', borderTop: `1px solid ${C.border}`,
        background: '#0a0e18', display: 'flex', gap: 6, flexWrap: 'wrap',
      }}>
        <ActionButton onClick={onReset} variant="ghost" icon="↺">Reset</ActionButton>
        <ActionButton onClick={onSave}  variant="ghost" icon="💾">Save</ActionButton>
        <ActionButton onClick={onLoad}  variant="ghost" icon="📂">Load</ActionButton>
      </div>
    </div>
  );
}
