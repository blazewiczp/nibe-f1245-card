/*
 * NIBE F1245 Card: ground-source adaptation of nibe-heatpump-card
 * https://github.com/supersonical/nibe-heatpump-card  (MIT, (c) 2026 supersonical)
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy of this software
 * and associated documentation files (the "Software"), to deal in the Software without restriction,
 * including without limitation the rights to use, copy, modify, merge, publish, distribute,
 * sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions: The above copyright notice and this
 * permission notice shall be included in all copies or substantial portions of the Software.
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND.
 */
const CARD_VERSION = "1.2.0";

const DEFAULT_ENTITIES = {
  status: "sensor.nibe_f1245_6_r_prio_eb100",
  alarm: "sensor.boiler_room_nibe_f1245_6_r_alarm_code",
  outdoor_temp: "sensor.boiler_room_nibe_f1245_6_r_outdoor_temperature",
  compressor_state: "sensor.boiler_room_nibe_f1245_6_r_compressor_state_43427",
  compressor_starts: "sensor.boiler_room_nibe_f1245_6_r_compressor_starts_ep14_43416",
  compressor_hours: "sensor.boiler_room_nibe_f1245_6_r_compressor_run_time",
  power: "sensor.boiler_room_nibe_f1245_6_r_nibe_heat_pump_power",
  cop: "sensor.boiler_room_nibe_f1245_6_r_nibe_cop_heating",
  house_temp: "sensor.boiler_room_nibe_f1245_6_r_room_temperature",
  brine_in: "sensor.boiler_room_nibe_f1245_6_r_brine_in",
  brine_out: "sensor.boiler_room_nibe_f1245_6_r_brine_out",
  brine_pump: "sensor.boiler_room_nibe_f1245_6_r_brine_pump_speed",
  supply_line: "sensor.boiler_room_nibe_f1245_6_r_supply_line",
  return_line: "sensor.boiler_room_nibe_f1245_6_r_return_line",
  hm_pump: "sensor.boiler_room_nibe_f1245_6_r_hm_pump_speed",
  hot_water_top: "sensor.boiler_room_nibe_f1245_6_r_hot_water_top",
  hot_water_charging: "sensor.boiler_room_nibe_f1245_6_r_hot_water_charging",
  degree_minutes: "number.boiler_room_nibe_f1245_6_r_degree_minutes",
};

const ENTITY_LABELS = {
  status: "Priority (Prio EB100)",
  alarm: "Alarm code",
  outdoor_temp: "Outdoor temperature (BT1)",
  compressor_state: "Compressor state (43427)",
  compressor_starts: "Compressor starts",
  compressor_hours: "Compressor run time",
  power: "Power consumption",
  cop: "COP heating",
  house_temp: "Room temperature",
  brine_in: "Brine in (BT10)",
  brine_out: "Brine out (BT11)",
  brine_pump: "Brine pump speed",
  supply_line: "Supply line (BT2)",
  return_line: "Return line (BT3)",
  hm_pump: "Heating medium pump speed",
  hot_water_top: "Hot water top (BT7)",
  hot_water_charging: "Hot water charging (BT6)",
  degree_minutes: "Degree minutes",
};

const esc = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

/** Map a temperature to a cold→hot color. */
function tempColor(t, lo = 20, hi = 60) {
  if (t == null || isNaN(t)) return "#5b6b8c";
  const p = clamp((t - lo) / (hi - lo));
  const hue = (200 + p * 175) % 360; // cyan → violet → magenta → red-orange (skips green)
  return `hsl(${hue}, 95%, ${60 - p * 2}%)`;
}

/** Brine runs much colder than the house loop: deep blue → cyan → teal. */
function brineColor(t) {
  if (t == null || isNaN(t)) return "#5b6b8c";
  const p = clamp((t + 5) / 17);
  return `hsl(${230 - p * 65}, 90%, 62%)`;
}

/** Compressor state register 43427: text from the integration, or the raw number. */
const COMPRESSOR = {
  stopped: { label: "Stopped", step: 0 }, 20: { label: "Stopped", step: 0 },
  starting: { label: "Starting", step: 1 }, 40: { label: "Starting", step: 1 },
  running: { label: "Running", step: 2 }, 60: { label: "Running", step: 2 },
  stopping: { label: "Stopping", step: 3 }, 100: { label: "Stopping", step: 3 },
};

/* ---------------------------------- icons --------------------------------- */
const ICON = {
  sun: `<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4.2"/><g stroke-linecap="round"><path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M5.3 18.7l1.6-1.6M17.1 6.9l1.6-1.6"/></g></svg>`,
  bolt: `<svg viewBox="0 0 24 24"><path d="M13 2 4.5 13.5H11L10 22l8.5-11.5H12z" stroke-linejoin="round"/></svg>`,
  spark: `<svg viewBox="0 0 24 24"><path d="M12 3v4M12 17v4M3 12h4M17 12h4M6.3 6.3l2.5 2.5M15.2 15.2l2.5 2.5M6.3 17.7l2.5-2.5M15.2 8.8l2.5-2.5" stroke-linecap="round"/></svg>`,
  home: `<svg viewBox="0 0 24 24"><path d="M3.5 11 12 4l8.5 7M6 9.5V20h12V9.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M10 20v-5h4v5"/></svg>`,
  curve: `<svg viewBox="0 0 24 24"><path d="M3 20h18M3 20V4" stroke-linecap="round"/><path d="M5 17c4-1 7-4 9-8s4-5 6-5" stroke-linecap="round"/></svg>`,
  drop: `<svg viewBox="0 0 24 24"><path d="M12 3s6 6.6 6 11a6 6 0 0 1-12 0c0-4.4 6-11 6-11z" stroke-linejoin="round"/></svg>`,
  ground: `<svg viewBox="0 0 24 24"><path d="M3 8h18" stroke-linecap="round"/><path d="M8 3v13a4 4 0 0 0 8 0V3" stroke-linecap="round"/></svg>`,
  compressor: `<svg viewBox="0 0 24 24"><rect x="6" y="6" width="12" height="15" rx="6"/><path d="M9 6V3M15 6V3M4 21h16M9 12h6M9 15h6" stroke-linecap="round"/></svg>`,
  wave: `<svg viewBox="0 0 24 24"><path d="M3 9c2-2 4-2 6 0s4 2 6 0 4-2 6 0M3 15c2-2 4-2 6 0s4 2 6 0 4-2 6 0" stroke-linecap="round"/></svg>`,
};

/* ---------------------------------- styles -------------------------------- */
const STYLES = `
:host {
  --nh-bg1: #070b17;
  --nh-bg2: #0d1630;
  --nh-panel: rgba(120, 170, 255, 0.055);
  --nh-border: rgba(120, 180, 255, 0.14);
  --nh-text: #e8f1ff;
  --nh-dim: #7d90b5;
  --nh-faint: #43557a;
  --nh-cyan: #38e1ff;
  --nh-hot: #ff7a3d;
  --nh-cold: #4da3ff;
  --nh-good: #3dffb0;
  --nh-accent: var(--nh-cyan);
  display: block;
}
ha-card {
  display: block;
  overflow: hidden;
  border-radius: var(--ha-card-border-radius, 22px);
  border: 1px solid var(--nh-border);
  background:
    radial-gradient(120% 70% at 85% -10%, color-mix(in srgb, var(--nh-accent) 22%, transparent), transparent 60%),
    radial-gradient(90% 60% at -10% 110%, rgba(77, 163, 255, 0.14), transparent 60%),
    linear-gradient(160deg, var(--nh-bg2), var(--nh-bg1));
  color: var(--nh-text);
  font-family: var(--ha-font-family-body, Inter, "Segoe UI", Roboto, system-ui, sans-serif);
  font-variant-numeric: tabular-nums;
  transition: background 0.8s ease;
}
.wrap { position: relative; padding: 18px; display: grid; gap: 14px; }
.wrap[data-mode="heating"]  { --nh-accent: #ff8a3d; }
.wrap[data-mode="hotwater"] { --nh-accent: #ff4d8d; }
.wrap[data-mode="cooling"]  { --nh-accent: #38e1ff; }
.wrap[data-mode="off"]      { --nh-accent: #6b7a99; }
.grid-bg {
  position: absolute; inset: 0; pointer-events: none; opacity: 0.5;
  background-image:
    linear-gradient(var(--nh-border) 1px, transparent 1px),
    linear-gradient(90deg, var(--nh-border) 1px, transparent 1px);
  background-size: 28px 28px;
  mask-image: radial-gradient(ellipse at 50% 0%, #000 10%, transparent 75%);
  -webkit-mask-image: radial-gradient(ellipse at 50% 0%, #000 10%, transparent 75%);
}
button { all: unset; cursor: pointer; box-sizing: border-box; }
button:focus-visible { outline: 2px solid var(--nh-accent); outline-offset: 2px; border-radius: 10px; }
svg { display: block; }
.ico svg, .chip svg { width: 100%; height: 100%; fill: none; stroke: currentColor; stroke-width: 1.7; }
small { font-size: 0.55em; font-weight: 500; color: var(--nh-dim); margin-left: 2px; letter-spacing: 0; }
.lbl { font-size: 10px; letter-spacing: 0.16em; text-transform: uppercase; color: var(--nh-dim); font-weight: 600; }
.unavail { opacity: 0.45; }

/* header */
header { position: relative; display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
.brand { display: flex; align-items: center; gap: 12px; min-width: 0; }
.logo {
  width: 38px; height: 38px; border-radius: 12px; display: grid; place-items: center;
  background: linear-gradient(140deg, color-mix(in srgb, var(--nh-accent) 35%, transparent), transparent);
  border: 1px solid color-mix(in srgb, var(--nh-accent) 45%, transparent);
  box-shadow: 0 0 18px color-mix(in srgb, var(--nh-accent) 35%, transparent);
  color: var(--nh-accent);
}
.logo svg { width: 22px; height: 22px; fill: none; stroke: currentColor; stroke-width: 1.7; }
.title { font-size: 17px; font-weight: 700; letter-spacing: 0.02em; }
.sub { font-size: 10px; letter-spacing: 0.22em; color: var(--nh-dim); margin-top: 2px; display: flex; align-items: center; gap: 6px; }
.live { width: 6px; height: 6px; border-radius: 50%; background: var(--nh-good); box-shadow: 0 0 8px var(--nh-good); animation: blink 2s ease-in-out infinite; }
.chips { display: flex; gap: 8px; flex-wrap: wrap; }
.chip {
  display: inline-flex; align-items: center; gap: 8px; padding: 7px 12px; border-radius: 999px;
  background: var(--nh-panel); border: 1px solid var(--nh-border);
  font-size: 13px; font-weight: 600; backdrop-filter: blur(6px);
  transition: border-color 0.3s, background 0.3s;
}
.chip:hover { border-color: color-mix(in srgb, var(--nh-accent) 60%, transparent); }
.chip .ico { width: 16px; height: 16px; color: #ffc24d; }
.chip.status { border-color: color-mix(in srgb, var(--nh-accent) 55%, transparent); background: color-mix(in srgb, var(--nh-accent) 14%, transparent); }
.dot { width: 8px; height: 8px; border-radius: 50%; background: var(--nh-accent); box-shadow: 0 0 10px var(--nh-accent); }
.wrap:not([data-mode="off"]) .dot { animation: pulse 1.8s ease-out infinite; }

/* hero */
.hero { position: relative; display: grid; grid-template-columns: minmax(150px, 0.9fr) 1.1fr; gap: 14px; align-items: stretch; }
.panel {
  position: relative; background: var(--nh-panel); border: 1px solid var(--nh-border);
  border-radius: 18px; backdrop-filter: blur(8px);
}
.comp { --c: #6b7a99; display: grid; place-content: center; justify-items: center; gap: 8px; padding: 14px; text-align: center; transition: border-color .3s; }
.comp[data-step="1"], .comp[data-step="3"] { --c: #ffd84d; }
.comp[data-step="2"] { --c: #3dffb0; }
.c-orb {
  width: 84px; height: 84px; border-radius: 50%; display: grid; place-items: center; color: var(--c);
  border: 2px solid color-mix(in srgb, var(--c) 60%, transparent);
  background: radial-gradient(circle, color-mix(in srgb, var(--c) 22%, transparent), transparent 70%);
  transition: color .5s, border-color .5s;
}
.c-orb svg { width: 44px; height: 44px; fill: none; stroke: currentColor; stroke-width: 1.4; }
.comp[data-step="1"] .c-orb, .comp[data-step="3"] .c-orb { animation: breathe 1.2s ease-in-out infinite; }
.comp[data-step="2"] .c-orb { animation: breathe 3s ease-in-out infinite; }
.c-state { font-size: 24px; font-weight: 700; line-height: 1.1; color: var(--c); }
.c-steps { display: grid; grid-template-columns: repeat(4, 22px); gap: 4px; }
.c-steps i { height: 4px; border-radius: 4px; background: rgba(120, 170, 255, 0.12); }
.c-steps i.on { background: var(--c); box-shadow: 0 0 8px var(--c); }
.c-meta { display: flex; gap: 6px; flex-wrap: wrap; justify-content: center; font-size: 12px; }
.c-meta button { padding: 2px 6px; border-radius: 8px; color: var(--nh-dim); }
.c-meta button:hover { background: rgba(120, 170, 255, 0.08); }
.stats { display: grid; gap: 10px; grid-template-rows: repeat(3, 1fr); }
.stat { display: grid; grid-template-columns: 38px 1fr; align-items: center; gap: 12px; padding: 10px 14px; transition: border-color .3s, transform .2s; }
.stat:hover, .tile:hover, .comp:hover, .dm:hover { border-color: color-mix(in srgb, var(--nh-accent) 50%, transparent); }
.stat .ico {
  width: 38px; height: 38px; padding: 9px; box-sizing: border-box; border-radius: 12px;
  background: rgba(120, 170, 255, 0.08); color: var(--nh-cyan);
}
.stat.power .ico { color: #ffd84d; }
.stat.cop .ico { color: var(--nh-good); }
.stat.house .ico { color: #b78bff; }
.s-val { font-size: 22px; font-weight: 700; line-height: 1.1; }
.bar { height: 4px; border-radius: 4px; background: rgba(120, 170, 255, 0.1); margin-top: 6px; overflow: hidden; }
.bar > i { display: block; height: 100%; width: 0; border-radius: 4px; background: linear-gradient(90deg, #ff4d6d, #ffd84d, var(--nh-good)); transition: width 1s ease; box-shadow: 0 0 8px var(--nh-good); }

/* alarm overlay */
.alarm {
  position: absolute; z-index: 5; left: 50%; top: 50%; transform: translate(-50%, -50%);
  width: min(88%, 380px); display: grid; justify-items: center; gap: 8px; padding: 22px 18px; text-align: center;
  border-radius: 20px; border: 3px solid #ff2d2d; background: #b00012; color: #fff;
  box-shadow: 0 0 0 100vmax rgba(90, 0, 10, 0.4), 0 0 40px #ff2d2d;
  animation: alarm 1.2s ease-in-out infinite;
}
.alarm[hidden] { display: none; }
.alarm:focus-visible { outline: 3px solid #fff; border-radius: 20px; }
.alarm svg { width: 54px; height: 54px; fill: none; stroke: currentColor; stroke-width: 2; }
.a-title { font-size: 24px; font-weight: 800; letter-spacing: .12em; }
.a-text { font-size: 17px; font-weight: 600; line-height: 1.3; overflow-wrap: anywhere; }
.a-hint { font-size: 10px; letter-spacing: .16em; text-transform: uppercase; opacity: .8; }
@keyframes alarm { 50% { border-color: #fff; box-shadow: 0 0 0 100vmax rgba(90, 0, 10, 0.4), 0 0 70px #ff2d2d; } }

/* degree minutes */
.dm { display: grid; gap: 8px; padding: 12px 16px; }
.dm-head { display: flex; justify-content: space-between; align-items: baseline; }
.dm-val { font-size: 20px; font-weight: 700; }
.dm-scale { position: relative; height: 8px; border-radius: 8px; background: rgba(120, 170, 255, 0.14); }
.dm-zone, .dm-line, .dm-mark { position: absolute; top: 0; bottom: 0; }
.dm-zone.add { left: 0; background: rgba(255, 77, 109, 0.55); border-radius: 8px 0 0 8px; }
.dm-zone.comp-zone { background: rgba(61, 255, 176, 0.3); }
.dm-line { width: 2px; top: -3px; bottom: -3px; background: var(--nh-text); opacity: .6; }
.dm-mark { top: 50%; bottom: auto; width: 14px; height: 14px; border-radius: 50%; background: #fff; box-shadow: 0 0 10px #fff; transform: translate(-50%, -50%); transition: left 1s ease; }
.dm-mark[hidden] { display: none; }
.dm-keys { position: relative; height: 12px; font-size: 9px; letter-spacing: .08em; color: var(--nh-dim); }
.dm-keys span { position: absolute; transform: translateX(-50%); white-space: nowrap; }
.dm-hint { font-size: 12px; color: var(--nh-dim); }

/* hydronic flow */
.flow { padding: 12px 12px 8px; }
.flow-head { display: flex; justify-content: space-between; align-items: center; padding: 0 4px 4px; }
.schem { position: relative; aspect-ratio: 400 / 210; }
.schem svg { position: absolute; inset: 0; width: 100%; height: 100%; }
.pipe-base { stroke: rgba(120, 170, 255, 0.1); stroke-width: 8; stroke-linecap: round; fill: none; }
.pipe { stroke-width: 3; stroke-linecap: round; fill: none; stroke-dasharray: 7 11; opacity: 0.35; }
.wrap.brine-on .pipe.brine { opacity: 1; animation: flow var(--nh-brine-dur, 2s) linear infinite; filter: drop-shadow(0 0 4px currentColor); }
.wrap.heat-on .pipe.heat { opacity: 1; animation: flow var(--nh-heat-dur, 2s) linear infinite; filter: drop-shadow(0 0 4px currentColor); }
.unit { fill: rgba(120, 170, 255, 0.07); stroke: var(--nh-border); stroke-width: 1.2; }
.unit-acc { stroke: var(--nh-accent); stroke-width: 1.6; fill: none; }
.soil { fill: rgba(150, 110, 80, 0.14); }
.surface { stroke: rgba(190, 150, 110, 0.55); stroke-width: 1.5; }
.house-glow { fill: color-mix(in srgb, var(--nh-accent) 18%, transparent); }
.tag {
  position: absolute; transform: translate(-50%, -50%); display: grid; justify-items: center; gap: 1px;
  padding: 4px 9px; border-radius: 10px; background: rgba(7, 11, 23, 0.75);
  border: 1px solid var(--nh-border); backdrop-filter: blur(6px); white-space: nowrap;
}
.tag .t-val { font-size: 15px; font-weight: 700; }
.tag .lbl { font-size: 8.5px; }
.tag:hover { border-color: var(--nh-accent); }

/* duo */
.tile { padding: 14px; display: grid; gap: 10px; align-content: start; transition: border-color .3s; }
.tile-head { display: flex; align-items: center; gap: 8px; }
.tile-head .ico { width: 18px; height: 18px; color: var(--nh-cyan); }
.tank-wrap { display: grid; grid-template-columns: 54px 1fr; gap: 14px; align-items: center; }
.tank {
  position: relative; height: 112px; border-radius: 27px; overflow: hidden;
  border: 1.5px solid var(--nh-border); background: rgba(120, 170, 255, 0.05);
}
.tank-fill {
  position: absolute; left: 0; right: 0; bottom: 0; height: 0;
  background: linear-gradient(to top, var(--nh-tank-bot, #4da3ff), var(--nh-tank-top, #ff7a3d));
  transition: height 1.2s ease; box-shadow: 0 0 22px var(--nh-tank-top, #ff7a3d);
}
.tank-fill::before {
  content: ""; position: absolute; left: -50%; top: -6px; width: 200%; height: 12px;
  background: radial-gradient(circle at 10px -4px, transparent 9px, rgba(255,255,255,.35) 10px) 0 0 / 20px 12px repeat-x;
  animation: waveX 3s linear infinite; opacity: .6;
}
.tank::after { content: ""; position: absolute; inset: 6px 10px auto auto; width: 6px; height: 40%; border-radius: 4px; background: rgba(255,255,255,.12); }
.bubbles i { position: absolute; bottom: -8px; width: 5px; height: 5px; border-radius: 50%; background: rgba(255,255,255,.5); opacity: 0; }
.wrap[data-mode="hotwater"] .bubbles i { animation: bubble 2.6s ease-in infinite; }
.bubbles i:nth-child(1) { left: 25%; animation-delay: 0s; }
.bubbles i:nth-child(2) { left: 55%; animation-delay: .9s; }
.bubbles i:nth-child(3) { left: 40%; animation-delay: 1.7s; }
.readings { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
.reading { display: grid; gap: 2px; padding: 4px 6px; border-radius: 10px; }
.reading:hover { background: rgba(120, 170, 255, 0.06); }
.r-val { font-size: 20px; font-weight: 700; display: flex; align-items: center; gap: 8px; }
.r-val .sw { width: 8px; height: 8px; border-radius: 50%; flex: none; }

/* footer */
footer { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
.pill {
  min-width: 0; display: flex; align-items: center; justify-content: space-between; gap: 10px;
  padding: 10px 14px; border-radius: 14px; background: var(--nh-panel); border: 1px solid var(--nh-border);
}
.pill:hover { border-color: color-mix(in srgb, var(--nh-accent) 50%, transparent); }
.pill .l { display: flex; align-items: center; gap: 8px; }
.pill .ico { width: 18px; height: 18px; color: var(--nh-accent); }
.pill .p-val { font-size: 16px; font-weight: 700; }
.ver { font-size: 9px; color: var(--nh-faint); letter-spacing: .15em; align-self: center; margin-left: auto; }

@keyframes breathe { 50% { box-shadow: 0 0 24px color-mix(in srgb, var(--c) 60%, transparent); } }
@keyframes spin { to { transform: rotate(360deg); } }
@keyframes flow { to { stroke-dashoffset: -36; } }
@keyframes blink { 50% { opacity: .3; } }
@keyframes pulse { 0% { box-shadow: 0 0 0 0 color-mix(in srgb, var(--nh-accent) 70%, transparent); } 100% { box-shadow: 0 0 0 9px transparent; } }
@keyframes waveX { to { transform: translateX(20px); } }
@keyframes bubble { 0% { transform: translateY(0); opacity: 0; } 20% { opacity: .8; } 100% { transform: translateY(-110px); opacity: 0; } }

@media (max-width: 460px) {
  .pill { padding: 10px; gap: 6px; }
  .pill .ico { display: none; }
  .hero { grid-template-columns: 1fr; }
}
@media (prefers-reduced-motion: reduce) {
  *, *::before { animation: none !important; transition: none !important; }
}
`;

/* -------------------------------- template -------------------------------- */
function template(c) {
  const v = (k) => `<span data-v="${k}">—</span>`;
  return `
<ha-card>
  <div class="wrap" data-mode="idle">
    <div class="grid-bg"></div>

    <button class="alarm" data-e="alarm" role="alert" hidden>
      <svg viewBox="0 0 24 24"><path d="M12 3 2 21h20L12 3z" stroke-linejoin="round"/><path d="M12 10v5M12 18v.1" stroke-linecap="round"/></svg>
      <span class="a-title" data-alarm-title>ALARM</span>
      <span class="a-text" data-alarm-text></span>
      <span class="a-hint">Tap for details</span>
    </button>

    <header>
      <div class="brand">
        <div class="logo">${ICON.ground}</div>
        <div>
          <div class="title">${esc(c.title)}</div>
          <div class="sub"><span class="live"></span>LIVE TELEMETRY</div>
        </div>
      </div>
      <div class="chips">
        <button class="chip status" data-e="status" title="Status"><span class="dot"></span>${v("status")}</button>
        <button class="chip" data-e="outdoor_temp" title="Outdoor temperature"><span class="ico">${ICON.sun}</span>${v("outdoor_temp")}</button>
      </div>
    </header>

    <section class="hero">
      <button class="panel comp" data-e="compressor_state" data-step="-1" title="Compressor state">
        <span class="c-orb">${ICON.compressor}</span>
        <span class="lbl">Compressor</span>
        <span class="c-state" data-comp>—</span>
        <span class="c-steps"><i></i><i></i><i></i><i></i></span>
      </button>

      <div class="stats">
        <button class="panel stat power" data-e="power" title="Power used">
          <span class="ico">${ICON.bolt}</span>
          <div><div class="lbl">Power used</div><div class="s-val">${v("power")}</div></div>
        </button>
        <button class="panel stat cop" data-e="cop" title="Performance (COP)">
          <span class="ico">${ICON.spark}</span>
          <div><div class="lbl">Performance · COP</div><div class="s-val">${v("cop")}</div><div class="bar"><i data-bar="cop"></i></div></div>
        </button>
        <button class="panel stat house" data-e="house_temp" title="Room temperature">
          <span class="ico">${ICON.home}</span>
          <div><div class="lbl">Room temp</div><div class="s-val">${v("house_temp")}</div></div>
        </button>
      </div>
    </section>

    <div class="c-meta">
      <button data-e="compressor_starts">Starts ${v("compressor_starts")}</button>
      <button data-e="compressor_hours">Run time ${v("compressor_hours")}</button>
    </div>

    <button class="panel dm" data-e="degree_minutes" title="Degree minutes">
      <span class="dm-head"><span class="lbl">Degree minutes</span><span class="dm-val">${v("degree_minutes")}</span></span>
      <span class="dm-scale">
        <i class="dm-zone add"></i><i class="dm-zone comp-zone"></i>
        <i class="dm-line" data-dm-line="start"></i><i class="dm-line" data-dm-line="add"></i>
        <i class="dm-mark" data-dm-mark hidden></i>
      </span>
      <span class="dm-keys"><span data-dm-key="add"></span><span data-dm-key="start"></span></span>
      <span class="dm-hint" data-dm-hint>—</span>
    </button>

    <section class="panel flow">
      <div class="flow-head"><span class="lbl">Ground loop</span><span class="lbl">Heating loop</span></div>
      <div class="schem">
        <svg viewBox="0 0 400 210" preserveAspectRatio="xMidYMid meet">
          <rect class="soil" x="0" y="172" width="136" height="38" rx="6"/>
          <path class="surface" d="M0 172 H136"/>
          <!-- brine: pump -> borehole -> pump -->
          <path class="pipe-base" d="M168 120 H48 V190 Q48 202 37 202 Q26 202 26 190 V60 H168"/>
          <path class="pipe brine" data-pipe="brine_out" d="M168 120 H48 V190 Q48 202 37 202"/>
          <path class="pipe brine" data-pipe="brine_in" d="M37 202 Q26 202 26 190 V60 H168"/>
          <!-- heating medium -->
          <path class="pipe-base" d="M232 60 H324"/>
          <path class="pipe-base" d="M324 120 H232"/>
          <path class="pipe heat" data-pipe="supply" d="M232 60 H324"/>
          <path class="pipe heat" data-pipe="return" d="M324 120 H232"/>
          <!-- heat pump unit -->
          <rect class="unit" x="168" y="30" width="64" height="142" rx="10"/>
          <rect class="unit-acc" x="168" y="30" width="64" height="142" rx="10" opacity=".35"/>
          <rect class="unit" x="178" y="42" width="44" height="22" rx="4"/>
          <g stroke="rgba(120,170,255,.25)" stroke-width="1.5" stroke-linecap="round">
            <path d="M182 146 H218"/><path d="M182 153 H218"/><path d="M182 160 H206"/>
          </g>
          <!-- house -->
          <path class="house-glow" d="M326 74 L356 46 L386 74 V138 H326 Z"/>
          <path d="M318 76 L356 40 L394 76" fill="none" stroke="var(--nh-accent)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>
          <rect class="unit" x="326" y="72" width="60" height="66" rx="4"/>
          <g fill="none" stroke="rgba(232,241,255,.55)" stroke-width="1.4" stroke-linecap="round">
            <path d="M338 92 v30 M346 92 v30 M354 92 v30 M362 92 v30 M370 92 v30"/>
            <path d="M334 92 H374 M334 122 H374"/>
          </g>
        </svg>
        <button class="tag" data-e="brine_in" style="left:27%; top:14%" title="In · BT10">
          <span class="lbl">In · BT10</span><span class="t-val">${v("brine_in")}</span>
        </button>
        <button class="tag" data-e="brine_pump" style="left:27%; top:43%" title="Brine pump">
          <span class="lbl">Brine pump</span><span class="t-val">${v("brine_pump")}</span>
        </button>
        <button class="tag" data-e="brine_out" style="left:27%; top:71.5%" title="Out · BT11">
          <span class="lbl">Out · BT11</span><span class="t-val">${v("brine_out")}</span>
        </button>
        <button class="tag" data-e="supply_line" style="left:70%; top:14%" title="Supply · BT2">
          <span class="lbl">Supply · BT2</span><span class="t-val">${v("supply_line")}</span>
        </button>
        <button class="tag" data-e="hm_pump" style="left:70%; top:43%" title="HM pump">
          <span class="lbl">HM pump</span><span class="t-val">${v("hm_pump")}</span>
        </button>
        <button class="tag" data-e="return_line" style="left:70%; top:71.5%" title="Return · BT3">
          <span class="lbl">Return · BT3</span><span class="t-val">${v("return_line")}</span>
        </button>
      </div>
    </section>

    <section class="panel tile">
      <div class="tile-head"><span class="ico">${ICON.drop}</span><span class="lbl">Hot water</span></div>
      <div class="tank-wrap">
        <div class="tank"><div class="tank-fill"></div><div class="bubbles"><i></i><i></i><i></i></div></div>
        <div class="readings">
          <button class="reading" data-e="hot_water_top" title="Hot water top (BT7)">
            <span class="lbl">Top · BT7</span>
            <span class="r-val"><span class="sw" data-sw="hot_water_top"></span>${v("hot_water_top")}</span>
          </button>
          <button class="reading" data-e="hot_water_charging" title="Hot water charging (BT6)">
            <span class="lbl">Charging · BT6</span>
            <span class="r-val"><span class="sw" data-sw="hot_water_charging"></span>${v("hot_water_charging")}</span>
          </button>
        </div>
      </div>
    </section>

    <footer>
      <button class="pill" data-e="supply_line" title="Heating loop: supply minus return">
        <span class="l"><span class="ico">${ICON.wave}</span><span class="lbl">Heating ΔT</span></span>
        <span class="p-val" data-loopdelta>—</span>
      </button>
      <button class="pill" data-e="brine_in" title="Ground loop: brine in minus brine out">
        <span class="l"><span class="ico">${ICON.ground}</span><span class="lbl">Brine ΔT</span></span>
        <span class="p-val" data-brinedelta>—</span>
      </button>
    </footer>
  </div>
</ha-card>`;
}

/* ---------------------------------- card ---------------------------------- */
class NibeF1245Card extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
  }

  static getStubConfig() {
    return { title: "NIBE F1245", entities: { ...DEFAULT_ENTITIES } };
  }

  static getConfigElement() {
    return document.createElement("nibe-f1245-card-editor");
  }

  setConfig(config) {
    if (!config) throw new Error("Invalid configuration");
    this._config = {
      title: "NIBE F1245",
      max_cop: 6,
      dm_start: -120,
      dm_add_diff: 400,
      ...config,
      entities: { ...DEFAULT_ENTITIES, ...(config.entities || {}) },
    };
    this._build();
    if (this._hass) this._update();
  }

  set hass(hass) {
    this._hass = hass;
    if (!this._built) this._build();
    this._update();
  }

  getCardSize() {
    return 9;
  }

  getGridOptions() {
    return { columns: 12, min_columns: 6, rows: "auto" };
  }

  _build() {
    if (!this._config) return;
    this.shadowRoot.innerHTML = `<style>${STYLES}</style>${template(this._config)}`;
    this.shadowRoot.querySelectorAll("[data-e]").forEach((el) =>
      el.addEventListener("click", () => this._moreInfo(el.dataset.e))
    );
    this._$ = (s) => this.shadowRoot.querySelector(s);
    this._$$ = (s) => this.shadowRoot.querySelectorAll(s);
    this._built = true;
  }

  _moreInfo(key) {
    const entityId = this._config.entities[key];
    if (!entityId) return;
    const ev = new Event("hass-more-info", { bubbles: true, composed: true });
    ev.detail = { entityId };
    this.dispatchEvent(ev);
  }

  _read(key) {
    const id = this._config.entities[key];
    const s = id && this._hass && this._hass.states[id];
    if (!s || s.state === "unavailable" || s.state === "unknown") return { ok: false };
    const num = parseFloat(s.state);
    return { ok: true, s, num: isNaN(num) ? null : num, unit: s.attributes.unit_of_measurement || "" };
  }

  _fmt(r, dec = 1) {
    if (!r.ok) return "—";
    if (r.num == null) {
      const txt = this._hass.formatEntityState ? this._hass.formatEntityState(r.s) : r.s.state;
      return esc(txt);
    }
    const n = r.num.toFixed(dec);
    return `${esc(n)}${r.unit ? `<small>${esc(r.unit)}</small>` : ""}`;
  }

  _set(key, dec) {
    const r = this._read(key);
    this._$$(`[data-v="${key}"]`).forEach((el) => {
      el.innerHTML = this._fmt(r, dec);
      el.classList.toggle("unavail", !r.ok);
    });
    const sw = this._$(`[data-sw="${key}"]`);
    if (sw) {
      const col = tempColor(r.num);
      sw.style.background = col;
      sw.style.boxShadow = `0 0 8px ${col}`;
    }
    return r;
  }

  _update() {
    if (!this._built || !this._hass) return;
    const c = this._config;
    const wrap = this._$(".wrap");

    const status = this._set("status");
    this._set("outdoor_temp", 1);
    const dm = this._set("degree_minutes", 0);
    this._set("power", this._read("power").num >= 100 ? 0 : 2);
    const cop = this._set("cop", 2);
    this._set("house_temp", 1);
    this._set("compressor_starts", 0);
    this._set("compressor_hours", 0);
    const hwTop = this._set("hot_water_top", 1);
    const hwChg = this._set("hot_water_charging", 1);
    const sup = this._set("supply_line", 1);
    const ret = this._set("return_line", 1);
    const bIn = this._set("brine_in", 1);
    const bOut = this._set("brine_out", 1);
    const brinePump = this._set("brine_pump", 0);
    const hmPump = this._set("hm_pump", 0);

    // alarm overlay: the sensor's state is the alarm text, the number is in the alarm_code attribute
    const alarm = this._read("alarm");
    const code = alarm.ok ? Number(alarm.s.attributes.alarm_code ?? alarm.s.state) : NaN;
    const text = alarm.ok ? String(alarm.s.state) : "";
    const active = alarm.ok && (Number.isNaN(code) ? !/^(no alarm|inget larm)$/i.test(text) : code !== 0);
    this._$(".alarm").hidden = !active;
    if (active) {
      this._$("[data-alarm-title]").textContent = Number.isNaN(code) ? "ALARM" : `ALARM ${code}`;
      this._$("[data-alarm-text]").textContent = String(code) === text ? "" : text;
    }

    // mode from priority text
    const st = status.ok ? String(status.s.state).toLowerCase() : "";
    let mode = "idle";
    if (/hot ?water|varmvatten|brauchwasser|warmwasser|dhw|vv/.test(st)) mode = "hotwater";
    else if (/cool|kyl/.test(st)) mode = "cooling";
    else if (/heat|pool|värme|heiz/.test(st)) mode = "heating";
    else if (/^off$|^av$|^aus$|stop/.test(st)) mode = "off";
    wrap.dataset.mode = mode;

    // compressor state
    const comp = this._read("compressor_state");
    const raw = comp.ok ? String(comp.s.state).toLowerCase() : "";
    const info = COMPRESSOR[raw];
    const step = info ? info.step : -1;
    this._$(".comp").dataset.step = step;
    this._$("[data-comp]").textContent = info ? info.label : comp.ok ? comp.s.state : "—";
    this._$$(".c-steps i").forEach((el, i) => el.classList.toggle("on", i === step));

    // degree minutes: the scale runs from below the add. heat threshold up to +100
    // same numbers as pump menu 4.9.3: the add. heat value is a difference below compressor start
    const start = Number(c.dm_start), add = start - Math.abs(Number(c.dm_add_diff));
    const min = add - 140, max = 100;
    const pos = (x) => `${(clamp((x - min) / (max - min)) * 100).toFixed(1)}%`;
    this._$(".dm-zone.add").style.width = pos(add);
    const zone = this._$(".dm-zone.comp-zone");
    zone.style.left = pos(add);
    zone.style.width = `calc(${pos(start)} - ${pos(add)})`;
    for (const [k, x, label] of [["start", start, "START"], ["add", add, "ADD. HEAT"]]) {
      this._$(`[data-dm-line="${k}"]`).style.left = pos(x);
      const key = this._$(`[data-dm-key="${k}"]`);
      key.style.left = pos(x);
      key.textContent = `${label} ${x}`;
    }
    const mark = this._$("[data-dm-mark]");
    mark.hidden = dm.num == null;
    if (dm.num != null) mark.style.left = pos(dm.num);
    let hint = "—";
    if (dm.num != null) {
      if (dm.num <= add) hint = "Past the additional heat threshold";
      else if (step === 1 || step === 2) hint = "Compressor working off the heat deficit";
      else if (dm.num <= start) hint = "Past the compressor start point";
      else hint = `${Math.round(dm.num - start)} to go until compressor start`;
    }
    this._$("[data-dm-hint]").textContent = hint;

    // COP bar
    const copBar = this._$('[data-bar="cop"]');
    copBar.style.width = `${(clamp((cop.num || 0) / c.max_cop) * 100).toFixed(1)}%`;

    // pipes: each loop follows its own circulation pump (%)
    const loop = (cls, prop, pct) => {
      const p = pct || 0;
      wrap.classList.toggle(cls, p > 0);
      if (p > 0) wrap.style.setProperty(prop, `${clamp(60 / p, 0.6, 8).toFixed(2)}s`);
    };
    loop("brine-on", "--nh-brine-dur", brinePump.num);
    loop("heat-on", "--nh-heat-dur", hmPump.num);
    const paint = (name, col) => {
      const el = this._$(`[data-pipe="${name}"]`);
      el.style.stroke = col;
      el.style.color = col;
    };
    paint("supply", tempColor(sup.num, 20, 55));
    paint("return", tempColor(ret.num, 20, 55));
    paint("brine_in", brineColor(bIn.num));
    paint("brine_out", brineColor(bOut.num));
    const delta = (sel, a, b) => {
      this._$(sel).innerHTML =
        a.num != null && b.num != null ? `${(a.num - b.num).toFixed(1)}<small>${esc(a.unit || "°C")}</small>` : "—";
    };
    delta("[data-loopdelta]", sup, ret);
    delta("[data-brinedelta]", bIn, bOut);

    // tank
    const top = hwTop.num, chg = hwChg.num;
    const ref = top != null ? top : chg;
    const fill = this._$(".tank-fill");
    fill.style.height = `${(clamp(((ref ?? 15) - 15) / (60 - 15)) * 100).toFixed(1)}%`;
    fill.style.setProperty("--nh-tank-top", tempColor(top));
    fill.style.setProperty("--nh-tank-bot", tempColor(chg != null ? chg : top));

  }
}

/* --------------------------------- editor --------------------------------- */
const EDITOR_SCHEMA = [
  { name: "title", label: "Title", selector: { text: {} } },
  {
    type: "grid",
    name: "",
    schema: [
      { name: "dm_start", label: "Start compressor (menu 4.9.3)", selector: { number: { min: -1000, max: 0, mode: "box" } } },
      { name: "dm_add_diff", label: "Start diff additional heat (menu 4.9.3)", selector: { number: { min: 0, max: 2000, mode: "box" } } },
      { name: "max_cop", label: "Max COP (bar scale)", selector: { number: { min: 2, max: 10, step: 0.5, mode: "box" } } },
    ],
  },
  ...Object.keys(DEFAULT_ENTITIES).map((k) => ({
    name: `entity_${k}`,
    label: ENTITY_LABELS[k],
    selector: { entity: { domain: k === "degree_minutes" ? ["number", "sensor", "input_number"] : undefined } },
  })),
];

class NibeF1245CardEditor extends HTMLElement {
  setConfig(config) {
    this._config = config;
    this._render();
  }

  set hass(hass) {
    this._hass = hass;
    this._render();
  }

  _render() {
    if (!this._hass || !this._config) return;
    if (!this._form) {
      this._form = document.createElement("ha-form");
      this._form.computeLabel = (s) => s.label || s.name;
      this._form.addEventListener("value-changed", (ev) => this._changed(ev.detail.value));
      this.appendChild(this._form);
    }
    const data = {
      title: this._config.title ?? "NIBE F1245",
      max_cop: this._config.max_cop ?? 6,
      dm_start: this._config.dm_start ?? -120,
      dm_add_diff: this._config.dm_add_diff ?? 400,
    };
    const ents = { ...DEFAULT_ENTITIES, ...(this._config.entities || {}) };
    for (const k of Object.keys(DEFAULT_ENTITIES)) data[`entity_${k}`] = ents[k];
    this._form.hass = this._hass;
    this._form.data = data;
    this._form.schema = EDITOR_SCHEMA.map((s) =>
      s.selector && s.selector.entity && !s.selector.entity.domain ? { ...s, selector: { entity: {} } } : s
    );
  }

  _changed(value) {
    const entities = {};
    for (const k of Object.keys(DEFAULT_ENTITIES)) {
      const v = value[`entity_${k}`];
      if (v) entities[k] = v;
    }
    const config = {
      ...this._config,
      title: value.title,
      max_cop: value.max_cop,
      dm_start: value.dm_start,
      dm_add_diff: value.dm_add_diff,
      entities,
    };
    this._config = config;
    this.dispatchEvent(new CustomEvent("config-changed", { detail: { config }, bubbles: true, composed: true }));
  }
}

if (!customElements.get("nibe-f1245-card")) customElements.define("nibe-f1245-card", NibeF1245Card);
if (!customElements.get("nibe-f1245-card-editor")) customElements.define("nibe-f1245-card-editor", NibeF1245CardEditor);

window.customCards = window.customCards || [];
if (!window.customCards.some((c) => c.type === "nibe-f1245-card")) {
  window.customCards.push({
    type: "nibe-f1245-card",
    name: "NIBE F1245 Card",
    description: "Live overview of a NIBE F1245 ground-source heat pump: compressor, COP, ground and heating loops, hot water.",
    preview: true,
  });
}

console.info(`NIBE-F1245-CARD v${CARD_VERSION}`);
