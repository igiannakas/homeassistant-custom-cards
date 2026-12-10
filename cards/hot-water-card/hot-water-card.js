/*
 * Hot water card – https://github.com/igiannakas/homeassistant-custom-cards
 *
 * The Roomstat hot water controller (water_heater.roomstat_hot_water) and the boiler statistics
 * that go with it, in one card:
 *
 *   - the face: what hot water is doing and when it last filled, a warning when the controller
 *     needs you, today's condensing against not by what the boiler was heating (rooms, hot water,
 *     together), the last overlay verdict (did joining a room's heat-up help?) and four numbers
 *     (starts, cut-outs, hot water gas, saved today);
 *   - one tap anywhere on the face opens a sheet with three tabs – Hot water, Gas (with a box for
 *     typing the gas meter reading) and Controller – and, at the foot of every tab, Heat now (Stop
 *     while a run of Roomstat's own is on) and Full cycle, each asking first.
 *
 * Every figure comes from an entity or attribute that exists; nothing is worked out that the
 * entities do not give. A missing value reads "–". See cards/hot-water-card/README.md.
 */

const HWC_VERSION = "1.1.0";
const HWC_TAG = "hot-water-card";

// How often the minutes of a running run and the age of the pipe sensors are worked out again.
const TICK_MS = 15000;
// A tap on the backdrop right after the sheet opens is the finger lifting from the tap that opened it.
const SHEET_GUARD_MS = 350;

const GREY = "var(--grey-color, #9e9e9e)";
const TEAL = "var(--teal-color, #009688)";
const GREEN = "var(--green-color, #4caf50)";
const AMBER = "var(--amber-color, #ffc107)";
const ORANGE = "var(--orange-color, #ff9800)";
const RED = "var(--red-color, #f44336)";
const tint = (c, p) => `color-mix(in srgb, ${c} ${p}%, transparent)`;
const tx = (c, p = 70) => `color-mix(in srgb, ${c} ${p}%, var(--primary-text-color))`;
const N = (a) => `rgba(var(--rgb-primary-text-color, 33,33,33), ${a})`;
const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const num = (v) => (v === null || v === undefined || v === "" || typeof v === "boolean" || !isFinite(Number(v)) ? null : Number(v));
const fmt = (n, d = 0) => (n === null ? "–" : n.toLocaleString("en-GB", { minimumFractionDigits: d, maximumFractionDigits: d }));
const str = (v) => (typeof v === "string" && v.trim() !== "" ? v.trim() : null);
const isEntity = (v) => typeof v === "string" && /^[a-z_]+\.\w+$/.test(v);
const LIVE = (s) => s !== undefined && s !== null && s !== "unavailable" && s !== "unknown";
const human = (k) => {
  const t = String(k ?? "").replace(/_/g, " ").trim();
  return t ? t.charAt(0).toUpperCase() + t.slice(1) : "–";
};
const span = (t) => `<span class="p">${esc(t)}</span>`;
// A line of parts: each part unbreakable, joined with a dot that stays with the part before it.
// A part given as a list is a clause that may break between its own pieces ("next 14:00," + "may start from 13:00").
const joinParts = (parts) =>
  parts
    .filter((p) => p !== null && p !== undefined && p !== "")
    .map((p) => (Array.isArray(p) ? p.map(span).join(" ") : typeof p === "object" ? `<span class="p ${p.cls}">${esc(p.t)}</span>` : span(p)))
    .join("&nbsp;· ");

/* 45 min, 1 h 23 min, 3 h, 2 d (design rule: a space, short units). */
function dur(ms) {
  const m = Math.max(0, Math.floor(ms / 60000));
  if (m < 1) return "<1 min";
  if (m < 60) return `${m} min`;
  if (m < 1440) return m % 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m / 60} h`;
  return `${Math.floor(m / 1440)} d`;
}

/* Under a pound in pence ("13p", "0p", a part of a penny "0.5p"), from a pound as money ("£1.23"). */
function money(pounds) {
  const v = num(pounds);
  if (v === null) return "–";
  const p = Math.abs(v) * 100;
  const sign = v < 0 ? "-" : "";
  if (p >= 99.5) return `${sign}£${(p / 100).toFixed(2)}`;
  if (p > 0 && p < 1) return `${sign}${fmt(p, 1)}p`;
  return `${sign}${Math.round(p)}p`;
}
const kwh = (v) => (v === null ? "–" : v === 0 ? "0 kWh" : `${fmt(v, 1)} kWh`);
const mins = (v) => (v === null ? "–" : v > 0 && v < 1 ? "<1 min" : `${fmt(v, 0)} min`);
const short = (n) => (Number.isInteger(n) ? fmt(n, 0) : fmt(n, 1));
const shortN = (n) => (n === null ? "–" : short(n));
const plural = (n, w) => `${short(n)} ${w}${n === 1 ? "" : "s"}`;
const ts = (v) => {
  const t = typeof v === "string" ? Date.parse(v) : NaN;
  return Number.isFinite(t) ? t : null;
};

/* Times in the user's language, 24-hour or 12-hour choice and time zone (the profile's), as the other cards do. */
function timeTools(hass) {
  const lang = hass.locale?.language || "en-GB";
  const f = hass.locale?.time_format;
  const hourCycle = f === "24" ? "h23" : f === "12" ? "h12" : undefined;
  const timeZone = hass.locale?.time_zone === "server" ? hass.config?.time_zone : undefined;
  const hmF = new Intl.DateTimeFormat(lang, { hour: hourCycle === "h23" ? "2-digit" : "numeric", minute: "2-digit", hourCycle, timeZone });
  const dayF = new Intl.DateTimeFormat("en-CA", { year: "numeric", month: "2-digit", day: "2-digit", timeZone });
  const wdF = new Intl.DateTimeFormat(lang, { weekday: "short", timeZone });
  const dmF = new Intl.DateTimeFormat(lang, { day: "numeric", month: "short", timeZone });
  const fullF = new Intl.DateTimeFormat(lang, { weekday: "short", day: "numeric", month: "short", timeZone });
  const hm = (ms) => hmF.format(new Date(ms));
  return {
    hm,
    // A moment near now: the time today, "Tue 18:10" within a week either side, "4 Oct 18:10" further away.
    when(ms, now) {
      if (dayF.format(new Date(ms)) === dayF.format(new Date(now))) return hm(ms);
      const near = Math.abs(now - ms) / 864e5 < 6.5;
      return `${near ? wdF.format(new Date(ms)) : dmF.format(new Date(ms))} ${hm(ms)}`;
    },
    // Always with its date: "Sat 5 Dec 07:52".
    full: (ms) => `${fullF.format(new Date(ms))} ${hm(ms)}`,
  };
}

/* ---------- Config ---------- */

/* The sensors derived from the water heater's own name: water_heater.roomstat_hot_water gives
   sensor.roomstat_hot_water_* (the controller), sensor.roomstat_boiler_* and sensor.roomstat_gas_*. */
function defaultEntities(entity) {
  const slug = entity.split(".")[1];
  const prefix = slug.replace(/_hot_water$/, "");
  const hw = (k) => `sensor.${slug}_${k}`;
  const boiler = (k) => `sensor.${prefix}_boiler_${k}`;
  const gas = (k) => `sensor.${prefix}_gas_${k}`;
  return {
    problem: `binary_sensor.${slug}_problem`,
    last_reheat: hw("last_reheat"),
    gas_saving: hw("gas_saving_today"),
    burn_room_condensing: boiler("burn_room_condensing_today"),
    burn_room_non_condensing: boiler("burn_room_non_condensing_today"),
    burn_hot_water_condensing: boiler("burn_hot_water_condensing_today"),
    burn_hot_water_non_condensing: boiler("burn_hot_water_non_condensing_today"),
    burn_joint_condensing: boiler("burn_joint_condensing_today"),
    burn_joint_non_condensing: boiler("burn_joint_non_condensing_today"),
    condensing_share: boiler("condensing_share_today"),
    starts: boiler("starts_today"),
    cut_outs: boiler("cut_outs_today"),
    longest_burn: boiler("longest_burn_today"),
    shared_share: boiler("hot_water_shared_share_today"),
    gas_hot_water: boiler("gas_hot_water_today"),
    gas_total: boiler("gas_today"),
    overlay_last: boiler("overlay_last"),
    overlay_cut_outs: boiler("overlay_cut_outs_avoided"),
    overlay_starts: boiler("overlay_starts_avoided"),
    overlay_kwh: boiler("overlay_kwh_saved"),
    gas_meter: gas("meter"),
    gas_interval: gas("measured_last_interval"),
  };
}

/* Check the config and normalise it once. Throws an Error that says what to set. */
function normalise(config) {
  const c = config || {};
  const entity = c.entity === undefined || c.entity === null || c.entity === "" ? "water_heater.roomstat_hot_water" : c.entity;
  if (!isEntity(entity)) throw new Error(`entity: "${entity}" is not an entity id`);
  if (!entity.startsWith("water_heater.")) throw new Error(`entity: "${entity}" is not a water heater (the Roomstat hot water entity, water_heater.roomstat_hot_water)`);
  if (c.title !== undefined && c.title !== null && typeof c.title !== "string") throw new Error("title must be text");
  const pick = (key, domain, fallback) => {
    const v = c[key] === undefined || c[key] === null || c[key] === "" ? fallback : c[key];
    if (!isEntity(v)) throw new Error(`${key}: "${v}" is not an entity id`);
    if (!v.startsWith(`${domain}.`)) throw new Error(`${key}: "${v}" must be a ${domain} entity`);
    return v;
  };
  const e = defaultEntities(entity);
  if (c.entities !== undefined && c.entities !== null) {
    if (typeof c.entities !== "object" || Array.isArray(c.entities)) throw new Error("entities must be a map of name: entity id");
    for (const [k, v] of Object.entries(c.entities)) {
      if (!(k in e)) throw new Error(`entities: unknown name "${k}" (use ${Object.keys(e).join(", ")})`);
      if (v === undefined || v === null || v === "") continue;
      if (!isEntity(v)) throw new Error(`entities.${k}: "${v}" is not an entity id`);
      e[k] = v;
    }
  }
  return {
    entity,
    title: str(c.title) || "Hot water",
    meter: pick("meter_entity", "input_number", "input_number.gas_meter_reading"),
    nowButton: pick("now_button", "button", "button.roomstat_hot_water_now"),
    fullButton: pick("full_cycle_button", "button", "button.roomstat_hot_water_full_cycle_now"),
    stopButton: pick("stop_button", "button", "button.roomstat_hot_water_stop"),
    pipes: pick("pipe_entity", "sensor", "sensor.kitchen_boiler_temperature_lp_wakes"),
    e,
  };
}

/* ---------- Words ---------- */

const RUNNING = ["calling", "heating", "buffer_trial", "full_cycle", "timed"];
const OFF_PHASES = ["off", "vacation", "tado_off"];
const WHY_NOT = {
  off: "Hot water is switched off here, so it can't run now.",
  vacation: "Hot water is on vacation: no runs until someone is home.",
  tado_off: "Hot water is switched off in the Tado app. End that off first.",
};
// What kind of run it is, in the status line and in the sentence about the last fill.
const KIND = {
  anchor: ["scheduled run", "in a scheduled run"],
  early: ["early run", "in an early run"],
  join: ["joined a room", "joined to a room's heat-up"],
  buffer: ["buffer run", "in a buffer run"],
  manual: ["run by hand", "in a run started by hand"],
  full_cycle: ["full cycle", "in a full cycle"],
  arrival: ["arrival run", "in an arrival run"],
  vacation_return: ["vacation return", "in the vacation return run"],
  timed: ["timed run", "in a timed run"],
  outside: ["heat from outside", "heat that started outside Roomstat"],
};
// Why the last run stopped: short (the face), and as the start of a sentence (the sheet).
const STOP = {
  already_full: ["already full", "Stopped: the cylinder was already full"],
  efficient: ["efficient stop", "Stopped at the efficient point"],
  cut_out: ["first cut-out", "Stopped at the first cut-out"],
  call_ended: ["call ended", "Stopped when the call ended"],
  cap: ["75 min cap", "Stopped at the 75 min cap"],
  no_flame: ["no flame", "Ended: the boiler did not fire"],
  buffer_failed: ["buffer failed", "Ended: the buffer attempt did not help"],
  buffer_no_relight: ["buffer, no relight", "Ended: the buffer attempt, no relight"],
  full_cycle_done: ["full cycle done", "Stopped: the full cycle is done"],
  full_cycle_cap: ["full cycle cap", "Stopped at the full cycle's time limit"],
  mode_off: ["switched off", "Ended: hot water was switched off"],
  vacation: ["vacation", "Ended: vacation started"],
  sensors_stale: ["pipe sensors silent", "Ended: the pipe sensors went silent"],
  command_failed: ["command failed", "Ended: a command to Tado failed"],
  watchdog: ["watchdog", "Ended by the watchdog"],
  timed_done: ["timed run done", "Stopped: the timed run is done"],
};
// Warnings: [colour, plain sentence, short name]. Red for what needs you now, amber for what can wait.
const WARN = {
  no_flame: ["red", "The boiler did not fire when hot water was switched on. Check its display.", "No flame"],
  switch_on_failed: ["red", "The hot water switch-on could not be sent to Tado.", "Switch-on not sent"],
  switch_on_unconfirmed: ["red", "Tado never showed the hot water switch-on.", "Switch-on not shown"],
  switch_on_not_taken: ["red", "Tado did not take the hot water switch-on. Trying again.", "Switch-on not taken"],
  switch_on_limit: ["red", "Too many switch-on tries for this run. It ends by its own rules.", "Switch-on tries used up"],
  stop_failed: ["red", "Handing hot water back to Tado could not be sent.", "Hand-back not sent"],
  stop_unconfirmed: ["red", "Tado never showed the hand-back, so hot water may still be on.", "Hand-back not shown"],
  runs_failing: ["red", "Several hot water runs in a row did not start.", "Runs failing"],
  commands_failing: ["red", "Commands to Tado keep failing.", "Commands failing"],
  stalled: ["red", "The hot water controller has stalled.", "Stalled"],
  no_reheat: ["red", "The cylinder has not been reheated for 12 hours.", "No reheat for 12 h"],
  statistics_failing: ["red", "The boiler statistics are failing to update.", "Statistics failing"],
  sensors_stale: ["red", "The pipe sensors are silent, so hot water runs on fixed timers.", "Pipe sensors silent"],
  full_cycle_overdue: ["amber", "The weekly full cycle is overdue.", "Full cycle overdue"],
  overlay_sensor: ["amber", "Roomstat cannot read the Tado hot water overlay.", "Overlay sensor"],
};
const TIMED_WARN = ["amber", "Hot water runs on fixed timers until the pipe sensors report again.", "Timed runs"];

/* ---------- The card's whole view of the hot water, as plain values ---------- */

function model(hass, cfg, now) {
  const S = hass.states || {};
  const T = timeTools(hass);
  const wh = S[cfg.entity];
  const a = wh && wh.attributes && typeof wh.attributes === "object" ? wh.attributes : {};
  const link = !wh ? "gone" : wh.state === "unavailable" || wh.state === undefined || wh.state === null ? "down" : "ok";
  const phase = link === "ok" ? str(a.phase) || (wh.state === "off" ? "off" : "idle") : null;
  const sv = (key) => {
    const s = S[cfg.e[key]];
    return s && LIVE(s.state) ? s : null;
  };
  const sn = (key) => num(sv(key)?.state);
  const sa = (key) => (S[cfg.e[key]]?.attributes && typeof S[cfg.e[key]].attributes === "object" ? S[cfg.e[key]].attributes : {});

  const running = RUNNING.includes(phase);
  const fullCycle = phase === "full_cycle" || (running && a.run_full_cycle === true);
  const kind = str(a.run_kind);
  const startedMs = ts(a.run_first_burn_started_at) ?? ts(a.run_started);
  const runMin = running && startedMs !== null ? dur(now - startedMs) : null;

  // ---- Warnings ----
  const warnings = [];
  const seen = new Set();
  const add = (key) => {
    if (seen.has(key)) return;
    seen.add(key);
    const w = WARN[key];
    warnings.push(w ? { key, tone: w[0], text: w[1], short: w[2] } : { key, tone: "red", text: `${human(key)}.`, short: human(key) });
  };
  const list = Array.isArray(a.warnings) ? a.warnings.filter((k) => typeof k === "string" && k) : [];
  list.forEach(add);
  const problem = S[cfg.e.problem];
  const reason = str(problem?.attributes?.reason);
  if (reason) reason.split(",").map((k) => k.trim()).filter(Boolean).forEach(add);
  else if (problem?.state === "on" && !list.length) {
    warnings.push({ key: "problem", tone: "red", text: "Roomstat reports a hot water problem.", short: "Problem" });
  }
  const fallback = str(a.fallback);
  if ((fallback || phase === "timed") && !seen.has("sensors_stale")) {
    warnings.push({ key: "timed", tone: TIMED_WARN[0], text: TIMED_WARN[1], short: TIMED_WARN[2] });
  }
  warnings.sort((x, y) => (x.tone === y.tone ? 0 : x.tone === "red" ? -1 : 1));
  const worst = warnings.some((w) => w.tone === "red") ? "red" : warnings.length ? "amber" : null;

  // ---- The last fill ----
  const lastMs = ts(a.last_reheat_at);
  const lastS = sa("last_reheat");
  const store = num(lastS.store_estimate_c);
  // After a buffer run the cylinder can be hotter than the estimate: it is then a floor, never an exact figure.
  const storeMin = a.store_estimate_is_minimum === true || a.store_estimate_is_minimum === "true";
  const stop = str(a.last_reheat_stop_reason);
  const lastParts =
    lastMs === null
      ? ["No reheat yet"]
      : [`Filled ${T.when(lastMs, now)}`, store === null ? null : storeMin ? `${fmt(Math.round(store))}° or more` : `about ${fmt(Math.round(store))}°`, stop ? (STOP[stop] || [human(stop).toLowerCase()])[0] : null];

  // ---- Header lines ----
  const nextMs = ts(a.next_run_at);
  const earlyMs = ts(a.next_run_early_from);
  const word = (t) => ({ t, cls: running ? "hot" : "" });
  let l1;
  if (link === "gone") l1 = ["Not found"];
  else if (link === "down") l1 = ["Not available"];
  else if (phase === "off") l1 = ["Off"];
  else if (phase === "vacation") l1 = ["Vacation"];
  else if (phase === "tado_off") l1 = ["Off in the Tado app"];
  else if (phase === "idle") {
    l1 = ["Idle"];
    if (nextMs !== null) {
      const nx = `next ${T.when(nextMs, now)}`;
      if (earlyMs !== null && earlyMs < nextMs) l1.push([`${nx},`, earlyMs <= now ? "may start now" : `may start from ${T.when(earlyMs, now)}`]);
      else l1.push(nx);
    }
  } else if (phase === "calling") l1 = fullCycle ? [word("Full cycle"), "switching on"] : [word("Switching on")];
  else if (phase === "heating" && !fullCycle) l1 = [word("Heating"), kind ? (KIND[kind] || [human(kind).toLowerCase()])[0] : null, runMin];
  else if (fullCycle) l1 = [word("Full cycle"), runMin];
  else if (phase === "buffer_trial") l1 = [word("Buffer trial"), runMin];
  else if (phase === "timed") l1 = [word("Timed run"), runMin];
  else l1 = [human(phase)];

  const fill = num(a.fill_gauge_pct);
  const fillPct = fill === null ? null : Math.max(0, Math.min(100, fill));
  let l2;
  if (link !== "ok") l2 = [];
  else if ((phase === "heating" || phase === "full_cycle" || phase === "buffer_trial") && !(phase === "heating" && kind === "outside")) {
    l2 = [fillPct === null ? null : `Fill about ${fmt(Math.round(fillPct))}%`, fullCycle ? "reaches 59–60°" : "stops at the first cut-out", fullCycle ? "test the bath by hand" : null];
    if (fillPct === null) l2[1] = l2[1].charAt(0).toUpperCase() + l2[1].slice(1);
  } else if (fullCycle) l2 = ["Reaches 59–60°", "test the bath by hand"];
  else l2 = lastParts;

  const color =
    link !== "ok" || OFF_PHASES.includes(phase) ? GREY : worst === "red" ? RED : worst === "amber" ? AMBER : running ? ORANGE : TEAL;
  const icon =
    link !== "ok" || phase === "off" || phase === "tado_off" ? "mdi:water-boiler-off" : phase === "vacation" ? "mdi:airplane" : worst ? "mdi:water-boiler-alert" : "mdi:water-boiler";

  // ---- Condensing today ----
  const loads = [["Rooms", "room"], ["Hot water", "hot_water"], ["Together", "joint"]].map(([name, k]) => {
    const on = sn(`burn_${k}_condensing`);
    const off = sn(`burn_${k}_non_condensing`);
    return { name, on: on === null ? 0 : Math.max(0, on), off: off === null ? 0 : Math.max(0, off), known: on !== null || off !== null };
  });
  const total = loads.reduce((s, l) => s + l.on + l.off, 0);
  const anyKnown = loads.some((l) => l.known);
  const onTotal = loads.reduce((s, l) => s + l.on, 0);
  let share = sn("condensing_share");
  if (anyKnown && total === 0) share = null;
  else if (share === null && total > 0) share = (100 * onTotal) / total;

  // ---- The overlay's last verdict ----
  const ov = overlay(sv("overlay_last"), T, now);

  // ---- The four numbers ----
  const saved = sv("gas_saving");
  const pounds = num(saved?.attributes?.pounds);
  const savedKwh = num(saved?.state);
  const stats = [
    [fmt(sn("starts"), 0), "Starts"],
    [fmt(sn("cut_outs"), 0), "Cut-outs"],
    [kwh(sn("gas_hot_water")), "Hot water gas"],
    [pounds !== null ? money(pounds) : savedKwh !== null ? kwh(savedKwh) : "–", "Saved today"],
  ];

  // ---- The buttons ----
  const gone = (id) => !S[id] || S[id].state === "unavailable";
  const why = link !== "ok" ? "Hot water is not available." : OFF_PHASES.includes(phase) ? WHY_NOT[phase] : null;
  // Stop takes Heat now's place only while Roomstat says its own run can be stopped (a real true:
  // an older Roomstat has no such attribute, and then the foot is as it always was).
  const canStop = link === "ok" && a.run_can_stop === true && !gone(cfg.stopButton);
  const buttons = {
    now: { disabled: !!why || gone(cfg.nowButton), why: why || (gone(cfg.nowButton) ? "The Hot water now button is not available." : null) },
    full: { disabled: !!why || gone(cfg.fullButton), why: why || (gone(cfg.fullButton) ? "The Full cycle now button is not available." : null) },
    stop: { shown: canStop, disabled: !canStop, why: null },
  };

  return {
    link, phase, running, fullCycle, color, icon, worst, warnings,
    l1: joinParts(l1), l2: joinParts(l2), fill: running && fillPct !== null && link === "ok" ? fillPct : null,
    loads, share, ov, stats, buttons,
    sheet: sheetModel(hass, cfg, T, now, { a, S, sv, sn, sa, lastMs, store, storeMin, stop, kind, warnings, fallback, phase, ov, pounds, savedKwh, link }),
  };
}

/* The last overlay verdict: did hot water joining a room's heat-up help? The sensor's state starts
   with the verdict ("Overlay helped: 3 cut-outs vs 10, condensing 45 % vs 20 %"), its attributes
   carry the event. */
function overlay(s, T, now) {
  if (!s) return { cls: "none", icon: "mdi:information-outline", color: GREY, line: `<span class="p">No room heat-up judged yet</span>`, sentence: "No room heat-up judged yet." };
  const state = String(s.state);
  const at = s.attributes && typeof s.attributes === "object" ? s.attributes : {};
  const [headRaw, ...restParts] = state.split(":");
  const rest = restParts.join(":").trim();
  const h = headRaw.trim();
  const cls = /^overlay helped/i.test(h) ? "helped" : /^no better/i.test(h) ? "nobetter" : /^worse/i.test(h) ? "worse" : /^alone/i.test(h) ? "alone" : /^too short/i.test(h) ? "short" : "other";
  const room = str(at.room) || (at.kind === "buffer" ? "Buffer attempt" : null);
  const startMs = ts(at.start);
  const where = [room, startMs === null ? null : T.when(startMs, now)].filter(Boolean).join(" ");
  const cuts = num(at.cut_outs);
  const base = num(at.baseline_cut_outs);
  const callMin = num(at.call_min);
  let what = null;
  if (cls === "alone") what = cuts === null ? null : `${plural(cuts, "cut-out")}, no hot water`;
  else if (cls === "short") what = cuts === null ? null : `${plural(cuts, "cut-out")} in ${fmt(callMin, 0)} min of call`;
  else if (cuts !== null && base !== null) what = `${plural(cuts, "cut-out")} against ${short(base)} ${at.kind === "buffer" ? "expected" : "alone"}`;
  if (what === null && rest) what = rest;
  const late = /land(?:ed|ing) (\d+) min later/.exec(rest);
  if (what !== null && late) what += `, landing ${late[1]} min later`;
  const c = /condensing\s+(\d+(?:\.\d+)?)\s*%\s+vs\s+(\d+(?:\.\d+)?)\s*%/i.exec(state);
  const cond = cls === "helped" && c ? `condensing ${fmt(Number(c[1]), 0)}% against ${fmt(Number(c[2]), 0)}%` : null;
  const icon = { helped: "mdi:check-circle", nobetter: "mdi:minus-circle-outline", worse: "mdi:alert-circle" }[cls] || "mdi:information-outline";
  const color = cls === "helped" ? GREEN : cls === "worse" ? RED : GREY;
  const word = { helped: "Helped", nobetter: "No better", worse: "Worse", alone: "Alone", short: "Too short to judge" }[cls] || h;
  return {
    cls, icon, color,
    line: `<b>${esc(cls === "helped" ? "Overlay helped" : word)}</b>${where ? `&nbsp;· ${span(where)}` : ""}${what ? `&nbsp;· ${span(what)}` : ""}`,
    sentence: `<span class="v ${cls}">${esc(word)}</span>${where ? ` · ${esc(where)}` : ""}${what ? `: ${esc(what)}` : ""}${cond ? `, ${esc(cond)}` : ""}.`,
  };
}

/* What the sheet shows, as plain values and ready-made lines. */
function sheetModel(hass, cfg, T, now, x) {
  const { a, S, sv, sn, sa } = x;
  const tile = (v, l) => [v, l];
  const stored = x.store === null ? "–" : `${fmt(Math.round(x.store), 0)}°`;
  const firstBurn = num(a.last_reheat_first_burn_min);

  // Hot water tab
  const filled = [
    tile(x.lastMs === null ? "–" : T.when(x.lastMs, now), "Filled"),
    tile(stored, x.storeMin ? "Store, at least" : "Store, about"),
    tile(firstBurn === null ? "–" : mins(firstBurn), "First burn"),
  ];
  const lastKind = KIND[str(a.last_reheat_kind)];
  const filledHint =
    x.lastMs === null
      ? "No reheat yet."
      : `${x.stop ? (STOP[x.stop] ? esc(STOP[x.stop][1]).replace("first cut-out", "<b>first cut-out</b>") : esc(`Stopped: ${human(x.stop).toLowerCase()}`)) : "Filled"}${lastKind ? `, ${esc(lastKind[1])}` : ""}. Hot water used since then is not seen.${
        x.storeMin && x.store !== null ? " After a buffer run the cylinder can be hotter than the estimate, up to 60–65°: test bath water by hand." : ""}`;
  const ovTiles = [
    tile(shortN(sn("overlay_cut_outs")), "Cut-outs avoided"),
    tile(shortN(sn("overlay_starts")), "Starts avoided"),
    tile(kwh(sn("overlay_kwh")), "Saved"),
  ];

  // Gas tab
  const weekKwh = num(sa("gas_saving").week_kwh);
  const weekPounds = num(sa("gas_saving").week_pounds);
  const gasTiles = [
    tile(kwh(sn("gas_hot_water")), "Hot water"),
    tile(kwh(sn("gas_total")), "All gas"),
    tile(kwh(x.savedKwh), x.pounds === null ? "Saved" : `Saved · ${money(x.pounds)}`),
  ];
  const gasHint = `The saving is an estimate against the old Tado schedule.${
    weekKwh !== null ? ` This week: <b>${esc(kwh(weekKwh))}${weekPounds !== null ? ` · ${esc(money(weekPounds))}` : ""}</b>.` : ""}`;
  const meterNow = sn("gas_meter");
  const iv = sv("gas_interval");
  const ivA = sa("gas_interval");
  const ivKwh = num(iv?.state);
  const from = ts(ivA.from);
  const to = ts(ivA.to);
  const ratio = num(ivA.ratio);
  const meterHint =
    `Last: <b>${meterNow === null ? "–" : `${fmt(meterNow, 3)} m³`}</b>.` +
    (ivKwh === null
      ? ""
      : ` That interval measured <b>${esc(kwh(ivKwh))}</b>${from !== null && to !== null ? ` (${esc(T.when(from, now))}–${esc(T.hm(to))})` : ""}${ratio === null ? "" : `, ${fmt(ratio, 2)} × the estimate`}.`) +
    " Don't read the meter while the hob is on.";
  const glue = (h) => h.replace(/ (kWh|m³)/g, "&nbsp;$1");

  // Controller tab
  const boilerTiles = [
    tile(fmt(sn("starts"), 0), "Starts"),
    tile(fmt(sn("cut_outs"), 0), "Cut-outs"),
    tile(mins(sn("longest_burn")), "Longest burn"),
    tile(sn("shared_share") === null ? "–" : `${fmt(sn("shared_share"), 0)}%`, "Shared"),
  ];
  const lastFull = ts(a.last_full_cycle_at);
  const nextFull = ts(a.next_full_cycle_at);
  const fullRows = [
    ["Last", lastFull === null ? "–" : T.full(lastFull)],
    ["Next", nextFull === null ? "–" : T.full(nextFull)],
    ["Pending", a.full_cycle_pending === true ? "Yes" : "No"],
  ];
  const cmd = a.last_tado_command && typeof a.last_tado_command === "object" ? a.last_tado_command : null;
  let cmdText = "No command yet";
  if (cmd) {
    const at = ts(cmd.at);
    const action = { timer_on: "Switched on", auto: "Handed back" }[cmd.action] || human(cmd.action);
    const outcome = { ok: "ok", not_sent: "not sent", unknown: "no answer" }[cmd.outcome] || (cmd.ok === false ? "failed" : cmd.ok === true ? "ok" : null);
    cmdText = [at === null ? action : `${action} ${T.hm(at)}`, outcome].filter(Boolean).join(" · ");
  }
  const pipe = S[cfg.pipes];
  let pipeText = "–";
  if (pipe) {
    if (pipe.state === "unavailable") pipeText = "Not reporting";
    else {
      const at = ts(pipe.last_reported) ?? ts(pipe.last_updated);
      pipeText = at === null ? "–" : now - at < 60000 ? "Just now" : `${dur(now - at)} ago`;
    }
  }
  const buffer = num(a.buffer_attempts_today);
  const lockout = ts(a.buffer_lockout_until);
  const bufferText = buffer === null ? "–" : `${fmt(buffer, 0)}${lockout !== null && lockout > now ? ` · next possible ${T.when(lockout, now)}` : ""}`;
  const ctlRows = [
    ["Tado", cmdText],
    ["Tado calls today", fmt(num(a.tado_calls_today), 0)],
    ["Pipe sensors", pipeText],
    ["Buffer runs today", bufferText],
    ["Fallback", x.fallback ? (x.fallback === "timed" ? "Timed runs" : human(x.fallback)) : "Not in use"],
    ["Warnings", x.warnings.length ? x.warnings.map((w) => w.short).join(", ") : "No warnings"],
  ];
  return { filled, filledHint, ovTiles, ovSentence: x.ov.sentence, gasTiles, gasHint: glue(gasHint), meterHint: glue(meterHint), meterNow, boilerTiles, fullRows, ctlRows };
}

/* A meter reading typed in: "27548.310", "27,548.310" or "27548,310" → a number, else null. */
function parseReading(raw) {
  let t = String(raw ?? "").replace(/\s/g, "");
  if (/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(t)) t = t.replace(/,/g, "");
  else if (/^\d+,\d+$/.test(t)) t = t.replace(",", ".");
  return /^\d+(\.\d+)?$/.test(t) ? Math.round(Number(t) * 1000) / 1000 : null;
}

/* ---------- Confirm dialog (Bubble look, as on the other cards) ---------- */

const DIALOG_CSS = `
  /* Icons centre their glyph with flex. As a plain block, ha-icon lays its glyph out on a text line
     and it sits 0.4–3px low (design rule: glyphs are centred on their row, measured). */
  ha-icon { display: inline-flex; align-items: center; justify-content: center; }
  ha-icon[hidden] { display: none; }
  :host { position: fixed; inset: 0; z-index: 9999; display: flex; align-items: center; justify-content: center;
    font-family: var(--ha-font-family-body, Roboto, sans-serif); }
  .backdrop { position: absolute; inset: 0; background: rgba(0,0,0,.32); backdrop-filter: blur(6px);
    -webkit-backdrop-filter: blur(6px); animation: fade 160ms ease-out; }
  .dialog { position: relative; box-sizing: border-box; width: min(400px, calc(100vw - 32px)); padding: 25px 18px 18px;
    border-radius: 32px; color: var(--primary-text-color);
    background: color-mix(in srgb, var(--card-background-color, #fff) 94%, transparent);
    backdrop-filter: blur(20px); -webkit-backdrop-filter: blur(20px); box-shadow: 0 12px 40px rgba(0,0,0,.25);
    animation: pop 180ms cubic-bezier(.2,.9,.3,1.2); }
  .row { display: flex; align-items: center; gap: 6px; padding-left: 8px; }
  .glyph { flex: 0 0 42px; height: 42px; display: flex; align-items: center; justify-content: center; border-radius: 50%; }
  .glyph ha-icon { --mdc-icon-size: 24px; }
  .title { font-size: 20px; line-height: 26px; font-weight: 600; }
  /* The text sits under the title, starting on its line (8 + 42px glyph + 6px gap). */
  .text { margin: 12px 0 0 56px; font-size: 15px; line-height: 21px; color: var(--secondary-text-color); }
  .buttons { margin-top: 20px; padding-top: 20px; border-top: 1px solid var(--divider-color, rgba(0,0,0,.12)); display: grid; gap: 8px; }
  button { all: unset; box-sizing: border-box; display: flex; align-items: center; gap: 10px; height: 56px; padding-left: 10px;
    border-radius: 28px; cursor: pointer; font-size: 16px; font-weight: 600;
    background: rgba(var(--rgb-primary-text-color, 33,33,33), .07); color: var(--primary-text-color); }
  button .glyph { flex-basis: 36px; height: 36px; background: color-mix(in srgb, var(--grey-color, #9e9e9e) 20%, transparent); }
  button .glyph ha-icon { --mdc-icon-size: 22px; color: var(--grey-color, #9e9e9e); }
  button.confirm { color: #fff; }
  button.confirm .glyph { background: rgba(255,255,255,.2); }
  button.confirm .glyph ha-icon { color: #fff; }
  /* Cancel – it only dismisses the confirmation – is full size like the confirm button, in a plain
     light grey: quiet beside the coloured choice, never black text on a mid grey (design tokens → Dialogs). */
  .dismiss { background: rgba(var(--rgb-primary-text-color, 33,33,33), .1); color: var(--primary-text-color); }
  .dismiss .glyph { background: rgba(var(--rgb-primary-text-color, 33,33,33), .08); }
  .dismiss .glyph ha-icon { color: var(--primary-text-color); }
  button:focus-visible { outline: 2px solid var(--primary-color); outline-offset: 2px; }
  button:active { filter: brightness(.92); }
  @keyframes fade { from { opacity: 0; } }
  @keyframes pop { from { opacity: 0; transform: scale(.94); } }
`;

/* Resolves true (confirm) or false (cancel). The dialog takes the colour of the control that opened it. */
function confirmDialog({ title, icon, color, text, confirmLabel }) {
  return new Promise((resolve) => {
    const host = document.createElement("hot-water-confirm-dialog");
    const root = host.attachShadow({ mode: "open" });
    root.innerHTML = `<style>${DIALOG_CSS}</style><div class="backdrop"></div>
      <div class="dialog" role="dialog" aria-modal="true" aria-label="${esc(title)}">
        <div class="row"><div class="glyph" style="background:${tint(color, 20)}"><ha-icon icon="${esc(icon)}" style="color:${color}"></ha-icon></div>
          <div class="title">${esc(title)}</div></div>
        <div class="text">${esc(text)}</div>
        <div class="buttons">
          <button class="confirm" style="background:${color}"><span class="glyph"><ha-icon icon="${esc(icon)}"></ha-icon></span>${esc(confirmLabel)}</button>
          <button class="cancel dismiss"><span class="glyph"><ha-icon icon="mdi:close"></ha-icon></span>Cancel</button>
        </div></div>`;
    const done = (ok) => {
      document.removeEventListener("keydown", onKey, true);
      host.remove();
      resolve(ok);
    };
    const onKey = (e) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        done(false);
      }
    };
    root.querySelector(".backdrop").addEventListener("click", () => done(false));
    root.querySelector(".cancel").addEventListener("click", () => done(false));
    root.querySelector(".confirm").addEventListener("click", () => done(true));
    document.addEventListener("keydown", onKey, true);
    document.body.appendChild(host);
    root.querySelector(".confirm").focus();
  });
}

/* The actions at the foot of the sheet, and what asking first says. A text may depend on the run. */
const ACTIONS = {
  now: {
    title: "Hot water now", icon: "mdi:water-boiler", label: "Heat now", sheetIcon: "mdi:water-boiler",
    text: "Heats the cylinder now and stops at the first cut-out, at about 54°.",
    done: "Asked for hot water now.", failed: "Couldn't start hot water now",
  },
  full: {
    title: "Full cycle now", icon: "mdi:water-thermometer", label: "Run full cycle", sheetIcon: "mdi:water-thermometer",
    text: "Heats the cylinder to 59–60°, which takes about an hour. Test the bath water by hand before the baby's bath.",
    done: "Asked for a full cycle.", failed: "Couldn't start the full cycle",
  },
  stop: {
    title: "Stop hot water", icon: "mdi:stop-circle-outline", label: "Stop", sheetIcon: "mdi:stop-circle-outline", color: RED,
    text: (m) =>
      m.fullCycle
        ? "Ends the full cycle now. It stays pending, and the next scheduled run will be the full cycle."
        : "Ends this run now. The next scheduled run comes at its usual time; press Heat now if you need hot water before then.",
    done: "Asked hot water to stop.", failed: "Couldn't stop hot water",
  },
};

/* ---------- Card ---------- */

const CSS = `
  /* Icons centre their glyph with flex. As a plain block, ha-icon lays its glyph out on a text line
     and it sits 0.4–3px low (design rule: glyphs are centred on their row, measured). */
  ha-icon { display: inline-flex; align-items: center; justify-content: center; }
  ha-icon[hidden] { display: none; }
  [hidden] { display: none !important; }
  :host { display: block; }
  /* Spacing follows Mushroom and the climate cards: content starts 10px from the card's edge. */
  ha-card { padding: 10px; cursor: pointer; -webkit-tap-highlight-color: transparent; }
  ha-card:active { filter: brightness(.97); }
  ha-card:focus-visible { outline: 2px solid var(--primary-color); outline-offset: -2px; }
  /* Ten pixels between the card's blocks. */
  .body { display: grid; grid-template-columns: minmax(0, 1fr); gap: 10px; }
  .body > * { min-width: 0; }
  /* Label row: 36px icon circle, title at edge + 46, two status lines under it. */
  .head { display: flex; align-items: center; gap: 10px; min-height: 40px; }
  .shape { flex: 0 0 36px; width: 36px; height: 36px; border-radius: 50%; display: flex; align-items: center; justify-content: center;
    background: color-mix(in srgb, currentColor 20%, transparent); transition: color 180ms; }
  .shape ha-icon { --mdc-icon-size: 24px; }
  .txt { flex: 1; min-width: 0; }
  .txt > span { display: block; }
  .title { font-size: 14px; line-height: 20px; font-weight: 500; letter-spacing: .1px; color: var(--primary-text-color); overflow-wrap: break-word; }
  .status { font-size: 12px; line-height: 16px; letter-spacing: .4px; color: var(--secondary-text-color); }
  .status:empty { display: none; }
  .p { white-space: nowrap; }
  .hot { color: ${tx(ORANGE, 80)}; }
  /* A run's progress: a 4px bar under the status lines. */
  .fill { height: 4px; border-radius: 2px; margin-top: 5px; background: ${N(0.08)}; overflow: hidden; }
  .fill i { display: block; height: 100%; border-radius: 2px; background: ${ORANGE}; transition: width 400ms; }
  /* Message rows: tinted 10% in their colour, text at 85%. */
  .msgs { display: grid; gap: 6px; }
  .msgs:empty { display: none; }
  .msg { display: flex; align-items: center; gap: 8px; min-height: 30px; box-sizing: border-box; padding: 6px 10px; border-radius: 10px;
    font-size: 12px; line-height: 16px; letter-spacing: .3px; }
  .msg ha-icon { --mdc-icon-size: 16px; flex: none; }
  .msg > span { text-wrap: balance; }
  .msg.red { background: ${tint(RED, 10)}; color: ${tx(RED, 85)}; }
  .msg.red ha-icon { color: ${RED}; }
  .msg.amber { background: ${tint(AMBER, 12)}; color: ${tx(AMBER, 70)}; }
  .msg.amber ha-icon { color: ${AMBER}; }
  .msg.quiet { background: ${N(0.04)}; color: var(--secondary-text-color); }
  .msg.quiet b { font-weight: 500; color: var(--primary-text-color); }
  /* Condensing today: minutes condensing against not, by what the boiler was heating. */
  .k { display: flex; align-items: center; justify-content: space-between; gap: 8px; font-size: 12px; line-height: 16px; font-weight: 500;
    letter-spacing: .4px; color: var(--secondary-text-color); }
  .k .lg { display: inline-flex; align-items: center; gap: 4px; font-size: 11px; font-weight: 400; white-space: nowrap; }
  .k .lg i { width: 8px; height: 8px; border-radius: 2px; margin-left: 6px; }
  .k .lg i.g { background: ${tint(GREEN, 30)}; }
  .k .lg i.n { background: ${N(0.08)}; }
  .cond { display: grid; gap: 6px; }
  .rowb { display: grid; grid-template-columns: 62px minmax(0, 1fr); align-items: center; gap: 8px; }
  .rn { font-size: 12px; line-height: 16px; font-weight: 500; letter-spacing: .2px; color: var(--primary-text-color); white-space: nowrap; }
  .bar { position: relative; display: flex; height: 28px; border-radius: 6px; overflow: hidden; background: ${N(0.05)}; }
  .b { box-sizing: border-box; display: flex; align-items: center; justify-content: center; overflow: hidden; white-space: nowrap; min-width: 0;
    font-size: 12px; line-height: 16px; font-weight: 500; letter-spacing: .2px; }
  .b + .b { border-left: 2px solid var(--card-background-color, #fff); }
  .b.on { background: ${tint(GREEN, 30)}; color: ${tx(GREEN, 45)}; }
  .b.off { background: ${N(0.08)}; color: var(--secondary-text-color); }
  .b.z { display: none; }
  .b.nl > span { visibility: hidden; }
  .nil { position: absolute; inset: 0; display: none; align-items: center; justify-content: center; font-size: 12px; line-height: 16px; color: var(--secondary-text-color); }
  .bar.empty .nil { display: flex; }
  /* The numbers, split by straight 1px dividers. */
  .stats { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); text-align: center; }
  .stats > div { display: grid; align-content: start; min-width: 0; border-left: 1px solid var(--divider-color, rgba(0,0,0,.12)); }
  .stats > div:first-child { border-left: none; }
  .stats b { font-size: 14px; line-height: 20px; font-weight: 500; color: var(--primary-text-color); white-space: nowrap; }
  .stats span { font-size: 11px; line-height: 14px; letter-spacing: .4px; color: var(--secondary-text-color); overflow-wrap: break-word; padding: 0 4px; }
`;

/* The sheet (Bubble look): the confirm dialog's frame, tabs as on the robot vacuum card, the
   heating schedule card's sections, and the vacuum's actions below a rule. */
const SHEET_CSS = `
  ${DIALOG_CSS}
  /* The sheet is the dialog's frame, made to scroll: only the content scrolls, the actions stay at the foot. */
  .dialog { display: flex; flex-direction: column; max-height: calc(100vh - 32px); max-height: calc(100dvh - 32px); }
  .row { flex: none; }
  .glyph { transition: color 180ms; }
  .text .p { white-space: nowrap; }
  .text .hot { color: ${tx(ORANGE, 80)}; }
  /* A sheet closes with a round ✕ at the right of its title row (design tokens → Dialogs). */
  .x { all: unset; box-sizing: border-box; flex: 0 0 42px; width: 42px; height: 42px; margin-left: auto; border-radius: 50%;
    display: flex; align-items: center; justify-content: center; cursor: pointer; color: var(--primary-text-color);
    background: rgba(var(--rgb-primary-text-color, 33,33,33), .1); -webkit-tap-highlight-color: transparent; }
  .x ha-icon { --mdc-icon-size: 24px; }
  .x:active { filter: brightness(.92); }
  .x:focus-visible { outline: 2px solid var(--primary-color); outline-offset: 2px; }
  /* Only the content scrolls: the two actions stay at the foot. */
  .scroll { flex: 1 1 auto; min-height: 0; overflow-y: auto; overscroll-behavior: contain; }
  .foot { flex: none; }
  /* Tabs: a segmented selector, 32px segments in a 38px track. */
  .tabs { margin-top: 18px; }
  .seg { display: flex; gap: 2px; padding: 3px; border-radius: 12px; background: ${N(0.05)}; }
  .seg button { all: unset; box-sizing: border-box; flex: 1 1 0; min-width: 0; min-height: 32px; padding: 0 6px; border-radius: 9px; cursor: pointer;
    display: flex; align-items: center; justify-content: center; gap: 4px; text-align: center; font-size: 13px; line-height: 16px; font-weight: 500;
    color: var(--secondary-text-color); -webkit-tap-highlight-color: transparent; }
  .seg button[aria-selected="true"] { background: var(--card-background-color, #fff); color: var(--primary-text-color); box-shadow: 0 1px 3px rgba(0,0,0,.15); }
  .seg button:active { filter: brightness(.92); }
  .seg button:focus-visible { outline: 2px solid var(--primary-color); outline-offset: 1px; }
  /* Sections: a 12px caption, a block of numbers or lines, a 13px hint. */
  .sec { margin-top: 18px; display: grid; grid-template-columns: minmax(0, 1fr); gap: 8px; }
  .sec > * { min-width: 0; }
  .sec .k { display: flex; align-items: center; justify-content: space-between; gap: 8px; font-size: 12px; line-height: 16px; font-weight: 500;
    letter-spacing: .4px; color: var(--secondary-text-color); padding: 0 2px; }
  .blk { display: grid; gap: 8px; padding: 10px; border-radius: 16px; background: ${N(0.05)}; }
  .hint { overflow-wrap: anywhere; font-size: 13px; line-height: 18px; color: var(--secondary-text-color); padding: 0 2px; }
  .hint b { font-weight: 500; color: var(--primary-text-color); }
  .hint .v { font-weight: 500; }
  .hint .v.helped { color: ${tx(GREEN, 75)}; }
  .hint .v.worse { color: ${tx(RED, 85)}; }
  .hint.bad { color: ${tx(RED, 85)}; }
  .stats { display: grid; grid-template-columns: repeat(var(--n, 3), minmax(0, 1fr)); text-align: center; }
  .stats > div { display: grid; align-content: start; min-width: 0; border-left: 1px solid var(--divider-color, rgba(0,0,0,.12)); }
  .stats > div:first-child { border-left: none; }
  .stats b { font-size: 16px; line-height: 22px; font-weight: 600; white-space: nowrap; font-variant-numeric: tabular-nums; }
  .stats span { font-size: 12px; line-height: 16px; letter-spacing: .4px; color: var(--secondary-text-color); overflow-wrap: break-word; padding: 0 4px; }
  .kv { display: grid; grid-template-columns: auto minmax(0, 1fr); column-gap: 12px; row-gap: 6px; font-size: 15px; line-height: 21px; }
  .kv span { color: var(--secondary-text-color); }
  .kv b { font-weight: 500; text-align: right; overflow-wrap: anywhere; }
  /* The meter box: a 56px sheet row used as a field, with a 30px chip to save. */
  .field { min-width: 0; display: flex; align-items: center; gap: 10px; height: 56px; padding: 0 12px 0 10px; border-radius: 28px; background: ${N(0.07)}; }
  .field .glyph { flex-basis: 36px; height: 36px; background: ${tint(TEAL, 20)}; }
  .field .glyph ha-icon { --mdc-icon-size: 22px; color: ${TEAL}; }
  .field input { all: unset; box-sizing: border-box; flex: 1; min-width: 0; font-size: 16px; line-height: 22px; font-weight: 600;
    font-variant-numeric: tabular-nums; color: var(--primary-text-color); caret-color: ${TEAL}; }
  .field input::placeholder { color: var(--secondary-text-color); font-weight: 400; opacity: 1; }
  .field:focus-within { box-shadow: inset 0 0 0 2px ${tint(TEAL, 55)}; }
  .field .u { font-size: 15px; color: var(--secondary-text-color); }
  .chip { all: unset; box-sizing: border-box; display: inline-flex; align-items: center; justify-content: center; gap: 6px; height: 30px; padding: 0 12px 0 8px;
    border-radius: 15px; cursor: pointer; white-space: nowrap; font-size: 12px; font-weight: 600; letter-spacing: .2px;
    background: ${tint(TEAL, 18)}; color: ${tx(TEAL, 70)}; -webkit-tap-highlight-color: transparent; }
  .chip ha-icon { --mdc-icon-size: 16px; color: ${TEAL}; }
  .chip[disabled] { opacity: .45; cursor: default; }
  .chip:active { filter: brightness(.92); }
  .chip:focus-visible { outline: 2px solid var(--primary-color); outline-offset: 2px; }
  /* Actions below a rule: 56px rows, the main one filled. */
  .buttons.two { grid-template-columns: 1fr 1fr; }
  .buttons button.cta { color: #fff; background: ${ORANGE}; }
  .buttons button.cta .glyph { background: rgba(255,255,255,.2); }
  .buttons button.cta .glyph ha-icon { color: #fff; }
  /* Stop, in Heat now's place while a run is on: filled like it, in red (a stop, not a go). */
  .buttons button.stop { color: #fff; background: ${RED}; }
  .buttons button.stop .glyph { background: rgba(255,255,255,.2); }
  .buttons button.stop .glyph ha-icon { color: #fff; }
  .buttons button[hidden] { display: none; }
  .buttons button.act .glyph { background: ${tint(ORANGE, 20)}; }
  .buttons button.act .glyph ha-icon { color: ${ORANGE}; }
  .buttons button { white-space: nowrap; }
  .buttons button[disabled] { opacity: .45; cursor: default; }
  .note { margin: 14px 2px 0; font-size: 13px; line-height: 18px; color: var(--secondary-text-color); }
  .note.bad { color: ${tx(RED, 85)}; }
`;

/* Ink alignment (design rule): every line of a text block starts on the title's vertical line,
   measured on ink rather than boxes – a leading "1" or "A" has its own side bearing. */
const INK = { ctx: undefined };
const inkCtx = () => {
  if (INK.ctx === undefined) INK.ctx = /jsdom/i.test(navigator.userAgent) ? null : document.createElement("canvas").getContext("2d");
  return INK.ctx;
};
const inkVisible = (el) => !el.hidden && getComputedStyle(el).display !== "none";
function inkLead(el) {
  for (const n of el.childNodes) {
    if (n.nodeType === 3) {
      if (n.textContent.trim()) return n;
    } else if (n.nodeType === 1 && inkVisible(n)) {
      const r = inkLead(n);
      if (r) return r;
    }
  }
  return null;
}
function inkText(node) {
  const ctx = inkCtx();
  if (!ctx) return null;
  const cs = getComputedStyle(node.parentElement);
  ctx.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
  return -ctx.measureText(node.textContent.trim()[0]).actualBoundingBoxLeft;
}
function inkAlign(root) {
  for (const b of root.querySelectorAll(".txt")) {
    const lines = [...b.children].filter(inkVisible);
    const t = lines.length > 1 ? inkLead(lines[0]) : null;
    if (!t) continue;
    const ref = inkText(t);
    if (ref === null) return;
    for (const line of lines.slice(1)) {
      const lead = inkLead(line);
      if (!lead) continue;
      const px = ref - inkText(lead);
      const v = Math.abs(px) > 0.2 ? `${px.toFixed(2)}px` : "";
      if (line.style.marginLeft !== v) line.style.marginLeft = v;
    }
  }
}

/* An element's laid-out width in CSS px: sub-pixel, untouched by transforms. jsdom has no layout,
   so the tests get `fallback`. */
const laidOut = (el, fallback) => {
  const w = parseFloat(getComputedStyle(el).width);
  return w > 0 ? w : fallback;
};

// Compare with the string last written, never with innerHTML (the browser never serialises it back the same).
const setHtml = (n, h) => {
  if (n && n._h !== h) {
    n.innerHTML = h;
    n._h = h;
  }
};
const setText = (n, t) => {
  if (n && n.textContent !== t) n.textContent = t;
};
const setAttr = (n, k, v) => {
  if (n && n.getAttribute(k) !== v) n.setAttribute(k, v);
};

const statsHtml = (tiles) => tiles.map(([v, l]) => `<div><b>${esc(v)}</b><span>${esc(l)}</span></div>`).join("");
const kvHtml = (rows) => rows.map(([l, v]) => `<span>${esc(l)}</span><b>${esc(v)}</b>`).join("");

class HotWaterCard extends HTMLElement {
  static getStubConfig() {
    return { entity: "water_heater.roomstat_hot_water" };
  }

  static getConfigForm() {
    return {
      schema: [
        { name: "entity", required: true, selector: { entity: { domain: "water_heater" } } },
        { name: "title", selector: { text: {} } },
        { name: "meter_entity", selector: { entity: { domain: "input_number" } } },
        { type: "grid", name: "", schema: [
          { name: "now_button", selector: { entity: { domain: "button" } } },
          { name: "full_cycle_button", selector: { entity: { domain: "button" } } },
          { name: "stop_button", selector: { entity: { domain: "button" } } },
        ] },
        { name: "pipe_entity", selector: { entity: { domain: "sensor" } } },
        { name: "entities", selector: { object: {} } },
      ],
      computeLabel: (s) =>
        ({
          entity: "Roomstat hot water (water heater)",
          title: "Title",
          meter_entity: "Gas meter reading helper",
          now_button: "Hot water now button",
          full_cycle_button: "Full cycle now button",
          stop_button: "Stop button",
          pipe_entity: "A pipe sensor (shows how long ago it reported)",
          entities: "Other sensors",
        })[s.name] ?? s.name,
      computeHelper: (s) =>
        ({
          entities: "Only to override a sensor the card derives from the water heater's name: { condensing_share: sensor.x, gas_total: sensor.y, … }",
        })[s.name],
    };
  }

  setConfig(config) {
    this._config = normalise(config);
    this._built = false;
    this._closeSheet();
    if (this._hass) this._render();
  }

  set hass(hass) {
    this._hass = hass;
    this._render();
  }

  getCardSize() {
    return 6;
  }

  getGridOptions() {
    return { columns: "full", rows: "auto" };
  }

  connectedCallback() {
    // The minutes of a running run and the pipe sensors' age move with the clock, not with a state.
    clearInterval(this._timer);
    this._timer = setInterval(() => this._render(), TICK_MS);
    if (this._hass) this._render();
  }

  disconnectedCallback() {
    clearInterval(this._timer);
    this._timer = null;
    this._ro?.disconnect();
    this._ro = null;
    this._built = false;
    this._closeSheet();
  }

  _now() {
    return Date.now();
  }

  /* ---------- The face ---------- */

  _build() {
    const root = this.shadowRoot || this.attachShadow({ mode: "open" });
    this._ro?.disconnect();
    this._ro = null;
    root.innerHTML = `<style>${CSS}</style><ha-card role="button" tabindex="0" aria-haspopup="dialog" aria-label="${esc(this._config.title)} details"><div class="body">
      <div class="head"><div class="shape"><ha-icon></ha-icon></div>
        <div class="txt"><span class="title"></span><span class="status s1"></span><span class="status s2"></span><div class="fill" hidden><i></i></div></div></div>
      <div class="msgs"></div>
      <div class="cond">
        <div class="k"><span class="ck">Condensing today</span><span class="lg"><i class="g"></i>condensing<i class="n"></i>not</span></div>
        ${["Rooms", "Hot water", "Together"]
          .map((n) => `<div class="rowb"><span class="rn">${n}</span><div class="bar"><div class="b on"><span></span></div><div class="b off"><span></span></div><span class="nil">–</span></div></div>`)
          .join("")}
      </div>
      <div class="msg quiet ov"><ha-icon></ha-icon><span class="ovt"></span></div>
      <div class="stats">${"<div><b></b><span></span></div>".repeat(4)}</div>
    </div></ha-card>`;
    root.querySelector(".title").textContent = this._config.title;
    const card = root.querySelector("ha-card");
    card.addEventListener("click", () => this._openSheet());
    card.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        this._openSheet();
      }
    });
    // The bars' labels are fitted to their segments: again when the card resizes and once the font has loaded.
    if (typeof ResizeObserver !== "undefined") {
      this._ro = new ResizeObserver(() => this._fitBars());
      this._ro.observe(card);
    }
    document.fonts?.ready?.then(() => {
      this._fitBars();
      if (this.shadowRoot) inkAlign(this.shadowRoot);
    });
    this._built = true;
  }

  _render() {
    if (!this._config || !this._hass) return;
    if (!this._built) this._build();
    const root = this.shadowRoot;
    const m = model(this._hass, this._config, this._now());
    this._m = m;

    const shape = root.querySelector(".shape");
    if (shape.style.color !== m.color) shape.style.color = m.color;
    setAttr(root.querySelector(".shape ha-icon"), "icon", m.icon);
    setHtml(root.querySelector(".s1"), m.l1);
    setHtml(root.querySelector(".s2"), m.l2);
    const fill = root.querySelector(".fill");
    fill.hidden = m.fill === null;
    if (m.fill !== null) {
      const w = `${m.fill}%`;
      if (fill.firstElementChild.style.width !== w) fill.firstElementChild.style.width = w;
    }
    setHtml(
      root.querySelector(".msgs"),
      m.warnings.map((w) => `<div class="msg ${w.tone}" role="alert"><ha-icon icon="${w.tone === "red" ? "mdi:alert-circle" : "mdi:alert"}"></ha-icon><span>${esc(w.text)}</span></div>`).join(""),
    );
    setText(root.querySelector(".ck"), `Condensing today · ${m.share === null ? "–" : `${fmt(Math.round(m.share))}%`}`);
    root.querySelectorAll(".rowb").forEach((row, i) => {
      const l = m.loads[i];
      const bar = row.querySelector(".bar");
      const [on, off] = bar.querySelectorAll(".b");
      const empty = l.on + l.off === 0;
      bar.classList.toggle("empty", empty);
      for (const [seg, v, word] of [[on, l.on, "condensing"], [off, l.off, "not condensing"]]) {
        seg.style.flex = `${v} 1 0`;
        seg.classList.toggle("z", empty || v === 0);
        setText(seg.firstElementChild, mins(v));
        setAttr(seg, "title", `${mins(v)} ${word}`);
      }
    });
    const ov = root.querySelector(".ov");
    const oi = ov.querySelector("ha-icon");
    setAttr(oi, "icon", m.ov.icon);
    if (oi.style.color !== m.ov.color) oi.style.color = m.ov.color;
    setHtml(ov.querySelector(".ovt"), m.ov.line);
    root.querySelectorAll(".stats > div").forEach((d, i) => {
      setText(d.querySelector("b"), m.stats[i][0]);
      setText(d.querySelector("span"), m.stats[i][1]);
    });

    this._fitBars();
    if (!this._inkQueued) {
      this._inkQueued = true;
      requestAnimationFrame(() => {
        this._inkQueued = false;
        if (this.shadowRoot) inkAlign(this.shadowRoot);
      });
    }
    if (this._sheet) this._paintSheet();
  }

  /* A segment whose label would not fit hides it (the label keeps its space, so it can be measured
     again), rather than overflow. Without layout (tests) a segment under 12% of the bar hides it. */
  _fitBars() {
    const root = this.shadowRoot;
    if (!root) return;
    root.querySelectorAll(".bar").forEach((bar) => {
      const segs = [...bar.querySelectorAll(".b")];
      const vals = segs.map((s) => Number.parseFloat(s.style.flexGrow) || 0);
      const total = vals.reduce((a, b) => a + b, 0);
      const W = laidOut(bar, 0);
      segs.forEach((s, i) => {
        const label = s.firstElementChild;
        const frac = total ? vals[i] / total : 0;
        const lw = label.getBoundingClientRect().width;
        const hide = W && lw ? frac * W < lw + 12 : frac < 0.12;
        s.classList.toggle("nl", hide);
      });
    });
  }

  /* ---------- The sheet ---------- */

  _openSheet() {
    if (this._sheet || !this._built) return;
    const cfg = this._config;
    const host = document.createElement("hot-water-card-sheet");
    const root = host.attachShadow({ mode: "open" });
    const sec = (cap, inner) => `<div class="sec"><div class="k"><span>${cap}</span></div>${inner}</div>`;
    const blk = (s) => `<div class="blk"><div class="stats" data-s="${s}"></div></div>`;
    const kv = (s) => `<div class="blk"><div class="kv" data-s="${s}"></div></div>`;
    const TABS = [["hot", "Hot water"], ["gas", "Gas"], ["ctl", "Controller"]];
    root.innerHTML = `<style>${SHEET_CSS}</style><div class="backdrop"></div>
      <div class="dialog" role="dialog" aria-modal="true" aria-label="${esc(cfg.title)}">
        <div class="row"><div class="glyph"><ha-icon></ha-icon></div><div class="title">${esc(cfg.title)}</div>
          <button class="x" aria-label="Close"><ha-icon icon="mdi:close"></ha-icon></button></div>
        <div class="scroll">
          <div class="text" data-s="text"></div>
          <div class="tabs"><div class="seg" role="tablist" aria-label="Details">${TABS.map(
            ([k, l], i) => `<button role="tab" id="hwt-${k}" data-t="${k}" aria-controls="hwp-${k}" aria-selected="${i === 0}" tabindex="${i === 0 ? 0 : -1}">${l}</button>`,
          ).join("")}</div></div>
          <div role="tabpanel" id="hwp-hot" aria-labelledby="hwt-hot" data-p="hot">
            ${sec("Last filled", `<div class="blk"><div class="stats" data-s="filled"></div></div><div class="hint" data-s="filledHint"></div>`)}
            ${sec("Overlay: hot water joined to a room's heat-up", `${blk("ovTiles")}<div class="hint" data-s="ovHint"></div>`)}
          </div>
          <div role="tabpanel" id="hwp-gas" aria-labelledby="hwt-gas" data-p="gas" hidden>
            ${sec("Gas today", `${blk("gasTiles")}<div class="hint" data-s="gasHint"></div>`)}
            ${sec("Gas meter reading", `<div class="field"><span class="glyph"><ha-icon icon="mdi:meter-gas"></ha-icon></span>
              <input type="text" inputmode="decimal" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Meter reading" aria-label="Gas meter reading in cubic metres">
              <span class="u">m³</span><button class="chip save" type="button"><ha-icon icon="mdi:check"></ha-icon>Save</button></div>
              <div class="hint res" data-s="meterRes" role="status" hidden></div><div class="hint" data-s="meterHint"></div>`)}
          </div>
          <div role="tabpanel" id="hwp-ctl" aria-labelledby="hwt-ctl" data-p="ctl" hidden>
            ${sec("Boiler today", `<div class="blk"><div class="stats" data-s="boilerTiles" style="--n:4"></div></div>`)}
            ${sec("Weekly full cycle (59–60°)", kv("fullRows"))}
            ${sec("Controller", kv("ctlRows"))}
          </div>
        </div>
        <div class="foot"><div class="note" data-s="note" role="status" hidden></div>
          <div class="buttons two"><button class="stop" data-a="stop" type="button" hidden><span class="glyph"><ha-icon icon="${ACTIONS.stop.sheetIcon}"></ha-icon></span>Stop</button>
            <button class="cta" data-a="now" type="button"><span class="glyph"><ha-icon icon="${ACTIONS.now.sheetIcon}"></ha-icon></span>Heat now</button>
            <button class="act" data-a="full" type="button"><span class="glyph"><ha-icon icon="${ACTIONS.full.sheetIcon}"></ha-icon></span>Full cycle</button></div></div>
      </div>`;
    const onKey = (e) => {
      // A confirmation open over the sheet takes Escape for itself.
      if (e.key === "Escape" && !this._asking) {
        e.stopPropagation();
        this._closeSheet();
      }
    };
    root.querySelector(".backdrop").addEventListener("click", () => {
      if (this._now() - this._sheet.openedAt >= SHEET_GUARD_MS) this._closeSheet();
    });
    root.querySelector(".x").addEventListener("click", () => this._closeSheet());
    const seg = root.querySelector(".seg");
    seg.addEventListener("click", (e) => {
      const b = e.target.closest("[data-t]");
      if (b) this._tab(b.dataset.t, false);
    });
    seg.addEventListener("keydown", (e) => {
      const keys = TABS.map(([k]) => k);
      const at = keys.indexOf(this._sheet.tab);
      const to = { ArrowRight: (at + 1) % keys.length, ArrowLeft: (at + keys.length - 1) % keys.length, Home: 0, End: keys.length - 1 }[e.key];
      if (to === undefined) return;
      e.preventDefault();
      this._tab(keys[to], true);
    });
    root.querySelectorAll("[data-a]").forEach((b) => b.addEventListener("click", () => this._ask(b.dataset.a)));
    const input = root.querySelector(".field input");
    root.querySelector(".save").addEventListener("click", () => this._saveMeter());
    input.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        this._saveMeter();
      }
    });
    document.addEventListener("keydown", onKey, true);
    document.body.appendChild(host);
    this._sheet = { host, root, onKey, tab: "hot", openedAt: this._now(), stop: false, note: "", noteBad: false, meter: "", meterBad: false, saving: false };
    this._paintSheet();
    root.querySelector(".x").focus();
  }

  _closeSheet() {
    const sh = this._sheet;
    if (!sh) return;
    document.removeEventListener("keydown", sh.onKey, true);
    sh.host.remove();
    this._sheet = null;
  }

  _tab(key, focus) {
    const sh = this._sheet;
    if (!sh) return;
    sh.tab = key;
    this._paintSheet();
    if (focus) sh.root.querySelector(`[data-t="${key}"]`).focus();
  }

  _paintSheet() {
    const sh = this._sheet;
    const m = this._m;
    if (!sh || !m) return;
    const root = sh.root;
    const d = (s) => root.querySelector(`[data-s="${s}"]`);
    const g = root.querySelector(".glyph");
    if (g.style.background !== tint(m.color, 20)) g.style.background = tint(m.color, 20);
    const gi = g.querySelector("ha-icon");
    setAttr(gi, "icon", m.icon);
    if (gi.style.color !== m.color) gi.style.color = m.color;
    setHtml(d("text"), m.l1);
    root.querySelectorAll("[data-t]").forEach((b) => {
      const on = b.dataset.t === sh.tab;
      setAttr(b, "aria-selected", String(on));
      setAttr(b, "tabindex", on ? "0" : "-1");
    });
    root.querySelectorAll("[data-p]").forEach((p) => {
      p.hidden = p.dataset.p !== sh.tab;
    });
    const s = m.sheet;
    setHtml(d("filled"), statsHtml(s.filled));
    setHtml(d("filledHint"), s.filledHint);
    setHtml(d("ovTiles"), statsHtml(s.ovTiles));
    setHtml(d("ovHint"), s.ovSentence);
    setHtml(d("gasTiles"), statsHtml(s.gasTiles));
    setHtml(d("gasHint"), s.gasHint);
    setHtml(d("meterHint"), s.meterHint);
    const res = d("meterRes");
    res.hidden = !sh.meter;
    setText(res, sh.meter);
    res.classList.toggle("bad", sh.meterBad);
    root.querySelector(".save").disabled = sh.saving;
    setHtml(d("boilerTiles"), statsHtml(s.boilerTiles));
    setHtml(d("fullRows"), kvHtml(s.fullRows));
    setHtml(d("ctlRows"), kvHtml(s.ctlRows));

    // The actions: disabled, with the reason shown, while the service would refuse. Stop stands in
    // Heat now's place while a run can be stopped; the swap waits while a question is open, so the
    // foot never changes under the confirmation it was asked from.
    for (const k of ["now", "full", "stop"]) {
      const b = root.querySelector(`[data-a="${k}"]`);
      const off = m.buttons[k].disabled;
      if (b.disabled !== off) b.disabled = off;
      setAttr(b, "aria-disabled", String(off));
    }
    if (!this._asking) sh.stop = m.buttons.stop.shown;
    const swap = [[root.querySelector('[data-a="stop"]'), sh.stop], [root.querySelector('[data-a="now"]'), !sh.stop]];
    const moveFocus = swap.some(([b, shown]) => !shown && !b.hidden && root.activeElement === b);
    for (const [b, shown] of swap) if (b.hidden === shown) b.hidden = !shown;
    // The keyboard stays on the foot's first action when it changes under it.
    if (moveFocus) swap.find(([, shown]) => shown)[0].focus();
    const why = (sh.stop ? null : m.buttons.now.why) || m.buttons.full.why;
    const note = d("note");
    const text = why || sh.note;
    note.hidden = !text;
    setText(note, text || "");
    note.classList.toggle("bad", !!why || sh.noteBad);
  }

  /* ---------- Actions ---------- */

  async _ask(k) {
    const m = this._m;
    const A = ACTIONS[k];
    if (!m || m.buttons[k].disabled || this._asking) return;
    this._asking = true;
    let ok;
    try {
      const text = typeof A.text === "function" ? A.text(m) : A.text;
      ok = await confirmDialog({ title: A.title, icon: A.icon, color: A.color || ORANGE, text, confirmLabel: A.label });
    } finally {
      this._asking = false;
    }
    // A swap held back while the question was open happens now.
    if (this._sheet) this._paintSheet();
    if (!ok) return;
    const id = { now: this._config.nowButton, full: this._config.fullButton, stop: this._config.stopButton }[k];
    const sh = this._sheet;
    // A run that ended while Stop was being confirmed has nothing left to stop: say so rather than
    // press a button the controller would refuse. (Heat now and Full cycle still press: the
    // controller refuses what it must, with its reason.)
    if (k === "stop" && !this._m?.buttons.stop.shown) {
      if (sh) {
        sh.note = "Not stopped: the run had already ended.";
        sh.noteBad = false;
        this._paintSheet();
      }
      return;
    }
    try {
      await this._hass.callService("button", "press", { entity_id: id }, undefined, false);
      if (this._sheet === sh && sh) {
        sh.note = A.done;
        sh.noteBad = false;
      }
    } catch (err) {
      const msg = `${A.failed}: ${err?.message || "it did not work"}`;
      if (this._sheet === sh && sh) {
        sh.note = msg;
        sh.noteBad = true;
      }
      this._notify(msg);
    }
    if (this._sheet) this._paintSheet();
  }

  async _saveMeter() {
    const sh = this._sheet;
    if (!sh || sh.saving) return;
    const hass = this._hass;
    const cfg = this._config;
    const input = sh.root.querySelector(".field input");
    const say = (text, bad) => {
      sh.meter = text;
      sh.meterBad = bad;
      this._paintSheet();
    };
    const raw = input.value.trim();
    if (!raw) return say("Type the meter reading first.", true);
    const v = parseReading(raw);
    if (v === null) return say("That is not a number. Type the meter's digits, like 27548.310.", true);
    const helper = hass.states[cfg.meter];
    if (!helper || helper.state === "unavailable") return say("The gas meter helper is not available.", true);
    const last = num(hass.states[cfg.e.gas_meter]?.state);
    if (last !== null && v < last) return say(`That is below the last reading, ${fmt(last, 3)} m³. A meter only counts up.`, true);
    const lo = num(helper.attributes?.min);
    const hi = num(helper.attributes?.max);
    if ((lo !== null && v < lo) || (hi !== null && v > hi)) return say(`The meter helper takes ${fmt(lo ?? 0, 0)} to ${fmt(hi ?? 0, 0)}.`, true);
    sh.saving = true;
    this._paintSheet();
    try {
      await hass.callService("input_number", "set_value", { entity_id: cfg.meter, value: v }, undefined, false);
      if (this._sheet === sh) {
        input.value = "";
        sh.saving = false;
        say(`Saved ${fmt(v, 3)} m³.`, false);
      }
    } catch (err) {
      if (this._sheet === sh) {
        sh.saving = false;
        say(`Couldn't save the reading: ${err?.message || "it did not work"}`, true);
      }
      this._notify(`Couldn't save the gas meter reading: ${err?.message || "it did not work"}`);
    }
  }

  _notify(message) {
    this.dispatchEvent(new CustomEvent("hass-notification", { detail: { message }, bubbles: true, composed: true }));
  }
}

async function registerHotWaterCard() {
  await window.customElements.whenDefined("home-assistant");
  const registry = window.customElements;
  if (registry.get(HWC_TAG)) return; // loaded twice (an old /local copy and HACS) is harmless
  registry.define(HWC_TAG, HotWaterCard);
  window.customCards = window.customCards || [];
  window.customCards.push({
    type: HWC_TAG,
    name: "Hot water",
    description: "The Roomstat hot water controller and boiler statistics: state, last fill, condensing today, the overlay's verdict, gas, and Heat now (Stop while a run is on) / Full cycle.",
  });
  console.info(`%c HOT-WATER-CARD %c ${HWC_VERSION} `, "background:#ff9800;color:#fff", "");
}

registerHotWaterCard();
