// ═══════════════════════════════════════════════════════════════
//  Travan UAV Sim — Physics Engine  v2.1
//  Robust aerodynamic, propulsion, and VTOL calculations
//  All inputs validated to prevent NaN / divide-by-zero crashes
// ═══════════════════════════════════════════════════════════════

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, isFinite(v) ? v : lo));
const safe  = (v, fallback = 0) => (isFinite(v) && !isNaN(v) ? v : fallback);

export const DEFAULT_UAV = {
  // ── Mission
  endurance_min:      30,
  range_km:            2,
  stall_margin_req:    2,
  min_airspeed:        5,

  // ── Payload
  payload_weight_kg:  0.787,
  payload_power_W:    0,

  // ── Airframe
  airframe_weight_kg: 2.0,
  avionics_power_W:   10,
  fuselage_drag_coeff:0.03,
  zero_lift_drag:     0.025,
  air_density:        1.204,

  // ── Main Wing
  wing_loading_gdm2:  134.5,
  aspect_ratio:       5.85,
  taper_ratio:        0.822,
  oswald_efficiency:  0.85,
  root_chord_m:       0.2248,
  tip_chord_m:        0.1848,
  max_CL:             1.2,

  // ── Horizontal Stabiliser
  hstab_vol_ratio:     0.36,
  hstab_moment_arm_m:  0.510,
  hstab_AR:            3.0,
  hstab_taper:         0.75,
  hstab_sweep_deg:     8.13,

  // ── Vertical Stabiliser
  vstab_vol_ratio:     0.030,
  vstab_moment_arm_m:  0.510,
  vstab_semispan_m:    0.100,
  vstab_taper:         0.75,

  // ── Battery / Propulsion
  battery_capacity_mAh: 5200,
  energy_density_Whkg:   150,
  cell_voltage_V:          3.7,
  cells_series:              4,
  num_batteries:             1,
  capacity_used_pct:        80,
  overall_efficiency_pct:   40,

  // ── Propeller
  prop_diameter_m:    0.254,
  prop_pitch_m:       0.114,
  num_blades:         2,
  motor_kv:           920,

  // ── VTOL
  vtol_config:              'quadplane',
  vtol_rotor_count:          4,
  vtol_rotor_diameter_m:     0.20,
  vtol_hover_efficiency:     0.72,
  vtol_transition_speed_ms:  15.0,
};

// ── Battery weight ─────────────────────────────────────────────
export function computeBatteryWeight(p) {
  const voltage    = clamp(p.cell_voltage_V, 3.0, 4.5) * clamp(p.cells_series, 1, 14);
  const energy_Wh  = (clamp(p.battery_capacity_mAh, 100, 100000) / 1000) * voltage * clamp(p.num_batteries, 1, 10);
  const density    = clamp(p.energy_density_Whkg, 50, 400);
  return safe(energy_Wh / density, 0.5);
}

// ── Total weight ───────────────────────────────────────────────
export function computeTotalWeight(p) {
  return clamp(p.airframe_weight_kg, 0.1, 50)
       + computeBatteryWeight(p)
       + clamp(p.payload_weight_kg, 0, 20);
}

// ── Wing geometry derived from inputs ─────────────────────────
export function computeGeometry(p) {
  const rc  = clamp(p.root_chord_m, 0.05, 2.0);
  const tc  = clamp(p.tip_chord_m,  0.03, rc);
  const avg_chord = (rc + tc) / 2;

  // Wing area from weight & loading (W = q * S * CL at stall, simplified here)
  const W_kg      = computeTotalWeight(p);
  const loading   = clamp(p.wing_loading_gdm2, 10, 500); // g/dm²  = 0.1 N/m²? No: 1 g/dm² = 0.098 N/m²
  // Wing loading in SI: N/m²  =  (g/dm²) * 9.81 / 100
  const loading_Nm2 = loading * 9.81 / 100;
  const wing_area   = safe((W_kg * 9.81) / loading_Nm2, 0.24);

  const AR        = clamp(p.aspect_ratio, 1, 25);
  const semispan  = safe(Math.sqrt(AR * wing_area) / 2, 0.5);
  const full_span = semispan * 2;

  // H-stab
  const hstab_area     = safe(p.hstab_vol_ratio * wing_area * avg_chord / clamp(p.hstab_moment_arm_m, 0.1, 5), 0.03);
  const hstab_AR       = clamp(p.hstab_AR, 1, 10);
  const hstab_semispan = safe(Math.sqrt(hstab_AR * hstab_area) / 2, 0.15);
  const hstab_rc       = safe(2 * hstab_area / (hstab_semispan * 2 * (1 + clamp(p.hstab_taper, 0.3, 1))), 0.12);
  const hstab_tc       = hstab_rc * clamp(p.hstab_taper, 0.3, 1);

  // V-stab
  const vstab_area = safe(p.vstab_vol_ratio * wing_area * full_span / clamp(p.vstab_moment_arm_m, 0.1, 5), 0.017);

  return { avg_chord, wing_area, semispan, full_span, hstab_area, hstab_semispan, hstab_rc, hstab_tc, vstab_area };
}

// ── Core aerodynamics at a given airspeed ─────────────────────
export function computeAero(p, speed_ms) {
  const spd = clamp(speed_ms, 0.5, 100);
  const geo  = computeGeometry(p);
  const rho  = clamp(p.air_density, 0.8, 1.4);
  const W    = computeTotalWeight(p) * 9.81;
  const S    = geo.wing_area;
  const AR   = clamp(p.aspect_ratio, 1, 25);
  const e    = clamp(p.oswald_efficiency, 0.3, 1.0);
  const CLmax= clamp(p.max_CL, 0.5, 3.0);

  const q    = 0.5 * rho * spd * spd;

  // Stall speed
  const V_stall = safe(Math.sqrt((2 * W) / (rho * S * CLmax)), 8);

  // CL for level flight
  const CL = clamp(safe(W / (q * S), CLmax), 0, CLmax * 3);

  // Drag
  const CD0 = clamp(p.zero_lift_drag, 0.005, 0.15) + clamp(p.fuselage_drag_coeff, 0.005, 0.2) * 0.05;
  const CDi = safe((CL * CL) / (Math.PI * AR * e), 0);
  const CD  = CD0 + CDi;

  const Lift = safe(CL * q * S, W);
  const Drag = safe(CD * q * S, 0.1);
  const LD   = safe(CL / CD, 1);

  // Power & current
  const voltage     = clamp(p.cell_voltage_V, 3, 4.5) * clamp(p.cells_series, 1, 14);
  const eta         = clamp(p.overall_efficiency_pct, 5, 95) / 100;
  const prop_power  = safe(Drag * spd, 0);
  const elec_power  = safe(prop_power / eta, 0) + clamp(p.avionics_power_W, 0, 200);
  const current     = safe(elec_power / voltage, 0);

  // Endurance & range
  const usable_mAh   = clamp(p.battery_capacity_mAh, 100, 100000)
                     * clamp(p.num_batteries, 1, 10)
                     * (clamp(p.capacity_used_pct, 10, 100) / 100);
  const usable_Ah    = usable_mAh / 1000;
  const flight_time_hr  = safe(usable_Ah / current * voltage / voltage, 0);
  // Simplified: energy / power_consumed
  const energy_Wh       = usable_Ah * voltage;
  const flight_time_hr2 = safe(energy_Wh / elec_power, 0);
  const flight_time_min = clamp(flight_time_hr2 * 60, 0, 1000);
  const range_km        = clamp(spd * flight_time_hr2 * 3.6, 0, 10000);

  const stall_margin = spd - V_stall;

  return {
    CL, CD, CD0, CDi, Lift, Drag, LD,
    prop_power, elec_power, current,
    flight_time_min, range_km,
    V_stall, stall_margin, q, W,
  };
}

// ── Full speed envelope ────────────────────────────────────────
export function computeEnvelope(p) {
  const geo     = computeGeometry(p);
  const W       = computeTotalWeight(p) * 9.81;
  const rho     = clamp(p.air_density, 0.8, 1.4);
  const CLmax   = clamp(p.max_CL, 0.5, 3.0);
  const V_stall = safe(Math.sqrt((2 * W) / (rho * geo.wing_area * CLmax)), 8);
  const V_start = Math.max(3, V_stall * 0.85);
  const V_max   = 52;
  const steps   = 80;

  const data = [];
  for (let i = 0; i <= steps; i++) {
    const spd = V_start + (V_max - V_start) * (i / steps);
    const a   = computeAero(p, spd);
    data.push({
      spd:  +spd.toFixed(2),
      ft:   +Math.max(0, a.flight_time_min).toFixed(2),
      rng:  +Math.max(0, a.range_km).toFixed(2),
      pwr:  +a.elec_power.toFixed(1),
      drag: +a.Drag.toFixed(3),
      lift: +a.Lift.toFixed(3),
      cl:   +Math.min(a.CL, CLmax * 1.5).toFixed(4),
      cd:   +a.CD.toFixed(4),
      ld:   +Math.min(Math.max(a.LD, 0), 40).toFixed(2),
      cur:  +a.current.toFixed(2),
    });
  }
  return { data, V_stall };
}

// ── Critical speeds ────────────────────────────────────────────
export function computeCriticalSpeeds(p) {
  const env         = computeEnvelope(p);
  const minPwrPt    = env.data.reduce((a, b) => b.pwr  < a.pwr  ? b : a);
  const minDragPt   = env.data.reduce((a, b) => b.drag < a.drag ? b : a);
  const maxFTPt     = env.data.reduce((a, b) => b.ft   > a.ft   ? b : a);
  const maxRngPt    = env.data.reduce((a, b) => b.rng  > a.rng  ? b : a);
  const maxLDPt     = env.data.reduce((a, b) => b.ld   > a.ld   ? b : a);
  return { minPwrPt, minDragPt, maxFTPt, maxRngPt, maxLDPt, V_stall: env.V_stall };
}

// ── VTOL physics (actuator disk theory) ───────────────────────
export function computeVTOL(p) {
  const W_total  = computeTotalWeight(p) * 9.81;
  const rho      = clamp(p.air_density, 0.8, 1.4);
  const n        = clamp(p.vtol_rotor_count, 1, 12);
  const D        = clamp(p.vtol_rotor_diameter_m, 0.05, 2.0);
  const A_rotor  = Math.PI * (D / 2) ** 2;
  const A_total  = A_rotor * n;
  const eta      = clamp(p.vtol_hover_efficiency, 0.3, 0.99);
  const voltage  = clamp(p.cell_voltage_V, 3, 4.5) * clamp(p.cells_series, 1, 14);

  const T_per_rotor   = safe(W_total / n, 10);
  const v_induced     = safe(Math.sqrt(T_per_rotor / (2 * rho * A_rotor)), 5);
  const P_ideal_each  = T_per_rotor * v_induced;
  const P_actual_each = safe(P_ideal_each / eta, 50);
  const P_total_hover = P_actual_each * n;

  const I_hover       = safe(P_total_hover / voltage, 10);
  const usable_mAh    = clamp(p.battery_capacity_mAh, 100, 100000)
                      * clamp(p.num_batteries, 1, 10)
                      * (clamp(p.capacity_used_pct, 10, 100) / 100);
  const hover_time_min = safe((usable_mAh / 1000 / I_hover) * 60, 0);
  const disk_loading   = safe(W_total / A_total, 0);
  const figure_of_merit = eta;

  // Transition corridor (0 = full hover → 100 = full FW)
  const V_trans   = clamp(p.vtol_transition_speed_ms, 3, 50);
  const T_STEPS   = 30;
  const transition = [];
  for (let i = 0; i <= T_STEPS; i++) {
    const pct  = i / T_STEPS;
    const spd  = V_trans * pct;
    const P_vtol = P_total_hover * (1 - pct) ** 2;
    const P_fw   = spd > 2
      ? safe(computeAero(p, Math.max(spd, 4)).elec_power * pct, 0)
      : 0;
    transition.push({
      pct:        +(pct * 100).toFixed(1),
      spd:        +spd.toFixed(1),
      P_vtol:     +P_vtol.toFixed(0),
      P_fw:       +P_fw.toFixed(0),
      P_total:    +(P_vtol + P_fw).toFixed(0),
      tilt_angle: +((1 - pct) * 90).toFixed(1),
    });
  }

  return {
    T_per_rotor, v_induced, P_actual: P_actual_each,
    P_total_hover, I_hover, hover_time_min,
    disk_loading, figure_of_merit,
    V_trans, transition, n_rotors: n, A_rotor, A_total,
  };
}

// ── Propulsion analysis ────────────────────────────────────────
export function computePropulsion(p) {
  const voltage    = clamp(p.cell_voltage_V, 3, 4.5) * clamp(p.cells_series, 1, 14);
  const cap_mAh    = clamp(p.battery_capacity_mAh, 100, 100000) * clamp(p.num_batteries, 1, 10);
  const energy_Wh  = (cap_mAh / 1000) * voltage;
  const bat_weight = computeBatteryWeight(p);
  const usable_Wh  = energy_Wh * (clamp(p.capacity_used_pct, 10, 100) / 100);

  const D          = clamp(p.prop_diameter_m, 0.05, 2.0);
  const A          = Math.PI * (D / 2) ** 2;
  const rho        = clamp(p.air_density, 0.8, 1.4);
  const kv         = clamp(p.motor_kv, 50, 10000);
  const rpm_no_load= kv * voltage;
  const rpm_loaded = rpm_no_load * 0.80;
  const rps        = rpm_loaded / 60;
  const Ct         = 0.09;
  const T_static   = safe(Ct * rho * rps * rps * D ** 4, 5);

  const throttle_curve = [];
  for (let thr = 0; thr <= 100; thr += 5) {
    const t   = thr / 100;
    const P   = t * t * voltage * (cap_mAh / 1000) * 0.85;
    const T   = T_static * t * t;
    const I   = safe(P / voltage, 0);
    throttle_curve.push({
      thr,
      P:   +P.toFixed(1),
      T:   +T.toFixed(2),
      I:   +I.toFixed(2),
    });
  }

  return { voltage, energy_Wh, bat_weight, usable_Wh, rpm_no_load, rpm_loaded, T_static, throttle_curve, prop_area: A };
}

// ── Compliance checker ─────────────────────────────────────────
export function checkCompliance(p, cruiseAero, critSpeeds) {
  const geo  = computeGeometry(p);
  const totW = computeTotalWeight(p);
  return [
    { req: `Endurance ≥ ${p.endurance_min} min`,        actual: `${cruiseAero.flight_time_min.toFixed(1)} min`,   pass: cruiseAero.flight_time_min >= p.endurance_min },
    { req: `Range ≥ ${p.range_km} km`,                  actual: `${cruiseAero.range_km.toFixed(2)} km`,           pass: cruiseAero.range_km >= p.range_km },
    { req: `Stall margin ≥ ${p.stall_margin_req} m/s`,  actual: `${cruiseAero.stall_margin.toFixed(2)} m/s`,      pass: cruiseAero.stall_margin >= p.stall_margin_req },
    { req: 'L/D ≥ 8',                                   actual: cruiseAero.LD.toFixed(2),                         pass: cruiseAero.LD >= 8 },
    { req: `CL ≤ CLmax (${p.max_CL})`,                  actual: cruiseAero.CL.toFixed(3),                         pass: cruiseAero.CL <= p.max_CL },
    { req: 'Wing span ≤ 3 m',                            actual: `${geo.full_span.toFixed(3)} m`,                  pass: geo.full_span <= 3 },
    { req: 'MTOW ≤ 5 kg',                                actual: `${totW.toFixed(3)} kg`,                          pass: totW <= 5 },
  ];
}
