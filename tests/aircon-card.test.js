// Behaviour test for aircon-card (runs the real card in jsdom). Run: npm test
// Written from the spec (1.0.0 section 7, 1.1.0 delta section 6); each assertion names its case number.
const { JSDOM } = require("jsdom");
const fs = require("fs");
const path = require("path");
const assert = require("assert");
const { assertCancel } = require("./_harness");
const src = fs.readFileSync(path.join(__dirname, "..", "cards", "aircon-card", "aircon-card.js"), "utf8");
const dom = new JSDOM("<!doctype html><body></body>", { runScripts: "outside-only", pretendToBeVisual: true, url: "https://ha.local/lovelace/0" });
const { window } = dom;
window.eval(src);
assert(!window.customElements.get("aircon-card"), "waits for the app");
window.customElements.define("home-assistant", class extends window.HTMLElement {});
const { document } = window;
const tick = (ms = 0) => new Promise((r) => setTimeout(r, ms));
const flush = async () => { await tick(); await tick(); await tick(); };
const eq = (a, b, m) => assert.strictEqual(JSON.stringify(a), JSON.stringify(b), m); // cross-realm safe
// Status lines join their parts with "&nbsp;· ".
const text = (el) => el.textContent.replace(/ /g, " ");

// ---- Fixtures (real values, 4 Dec 2026) ----
const ENT = "input_text.greece_climate_control_state";
const HEAT_A = "automation.greece_aircon_heating_automation";
const COOL_A = "automation.greece_aircon_cooling_automation";
const T_IN = "sensor.ground_floor_living_room_temperature";
const H_IN = "sensor.ground_floor_living_room_humidity";
const T_OUT = "sensor.greece_outdoor_temperature";
const IR = "remote.greece_remote";
const TADO = "binary_sensor.su0450124544_connection_state";
const NOW = Date.parse("2026-12-04T08:56:30Z");
const LS_KEY = `aircon-card:last-mode:${ENT}`;
const st = (state, attributes = {}) => ({ entity_id: "", state: String(state), attributes });

function states(over = {}) {
  const s = {
    [ENT]: st("AC Off", { friendly_name: "Greece climate control state" }),
    [HEAT_A]: st("on", { friendly_name: "Greece aircon heating automation", last_triggered: "2026-12-04T08:56:00.396531+00:00" }),
    [COOL_A]: st("off", { friendly_name: "Greece aircon cooling automation", last_triggered: "2026-07-10T13:07:00.377831+00:00" }),
    [T_IN]: st("23.23", { unit_of_measurement: "°C", device_class: "temperature", friendly_name: "Living room temperature" }),
    [H_IN]: st("37.6", { unit_of_measurement: "%", device_class: "humidity", friendly_name: "Living room humidity" }),
    [T_OUT]: st("12.35", { unit_of_measurement: "°C", device_class: "temperature", friendly_name: "Outdoor temperature" }),
    [IR]: st("on", { friendly_name: "Greece remote" }),
    [TADO]: st("on", { friendly_name: "Living room connection state", device_class: "connectivity" }),
    "input_boolean.auto_dry": st("off", { friendly_name: "Auto dry" }),
  };
  for (const [k, v] of Object.entries(over)) {
    if (v === null) delete s[k];
    else s[k] = typeof v === "string" ? { ...s[k], state: v, attributes: { ...(s[k]?.attributes || {}) } } : v;
  }
  for (const [k, v] of Object.entries(s)) v.entity_id = k;
  return s;
}

// A callService that records all five arguments and resolves, rejects or stays unresolved.
const calls = [];
const pend = [];
let behave = "resolve";
let rejectWith = {};
function callService(...args) {
  calls.push(args);
  if (typeof behave === "function") return behave(args);
  if (behave === "resolve") return Promise.resolve();
  if (behave === "reject") return Promise.reject(rejectWith);
  return new Promise((res, rej) => pend.push({ res, rej }));
}
function hass(over = {}) {
  return {
    states: states(over),
    config: { time_zone: "Europe/London" },
    locale: { language: "en-GB", time_zone: "server" },
    entities: {},
    callService,
  };
}
// Exact five-argument comparison (JSON alone would turn undefined into null).
function callIs(c, want, m) {
  assert(c, `${m}: a call was made`);
  assert.strictEqual(c.length, 5, `${m}: five arguments, got ${c.length}: ${JSON.stringify(c)}`);
  for (let i = 0; i < 5; i++) {
    if (want[i] !== null && typeof want[i] === "object") eq(c[i], want[i], `${m}: argument ${i + 1}`);
    else assert.strictEqual(c[i], want[i], `${m}: argument ${i + 1}`);
  }
}
const OFF_CALL = ["script", "greece_aircon_turn_off", {}, undefined, false];

const CONFIRM_ON_H = "The aircon heats when the living room is cold and switches off once it is warm. It can override a setting you pick here.";
const CONFIRM_ON_C = "The aircon cools when the living room is warm and switches off once it has cooled down. It can override a setting you pick here.";
const CONFIRM_OFF = "The aircon stays as it is now until you change it.";
const CFG = {
  type: "custom:aircon-card",
  entity: ENT,
  name: "Aircon",
  icon: "mdi:air-conditioner",
  off: { state: "AC Off", action: "script.greece_aircon_turn_off" },
  modes: [
    {
      id: "heat", name: "Heat", active_name: "Heating", icon: "mdi:sun-thermometer", color: "orange",
      tiles: [
        { label: "21°", state: "21C Heating", action: "script.greece_aircon_heat_21c" },
        { label: "22°", state: "22C Heating", action: "script.greece_aircon_heat_22c" },
        { label: "23°", state: "23C Heating", action: "script.greece_aircon_heat_23c" },
        { label: "24°", state: "24C Heating", action: "script.greece_aircon_heat_24c_duplicate" },
        { label: "25°", state: "25C Heating", action: "script.greece_aircon_heat_25c" },
        { label: "25°", icon: "mdi:fan", name: "25° full fan", state: "25C Heating Full Fan", action: "script.greece_aircon_heat_25c_full_fan" },
      ],
    },
    {
      id: "cool", name: "Cool", active_name: "Cooling", icon: "mdi:snowflake", color: "blue",
      tiles: [
        { label: "22°", state: "22C Cooling", hidden: true },
        { label: "23°", state: "23C Cooling", hidden: true },
        { label: "24°", state: "24C Cooling", action: "script.greece_aircon_cool_24c" },
        { label: "25°", state: "25C Cooling", action: "script.greece_aircon_cool_25c" },
        { label: "26°", state: "26C Cooling", action: "script.greece_aircon_cool_26c" },
        { label: "27°", state: "27C Cooling", action: "script.greece_aircon_cool_27c" },
      ],
    },
  ],
  readings: [
    { entity: T_IN, name: "Inside" },
    { entity: H_IN, name: "Humidity" },
    { entity: T_OUT, name: "Outside" },
  ],
  automations: [
    { entity: HEAT_A, name: "Auto heat", mode: "heat", confirm_on: CONFIRM_ON_H, confirm_off: CONFIRM_OFF },
    { entity: COOL_A, name: "Auto cool", mode: "cool", confirm_on: CONFIRM_ON_C, confirm_off: CONFIRM_OFF },
  ],
  links: [
    { entity: IR, name: "IR blaster" },
    { entity: TADO, name: "Tado" },
  ],
  grid_options: { columns: "full" },
};
const clone = (o) => JSON.parse(JSON.stringify(o));
const LINKS_UP = "IR blaster online · Tado online";
// Variants of the house config.
const without = (...keys) => { const c = clone(CFG); keys.forEach((k) => delete c[k]); return c; };
const exclusive = (over = {}) => ({ ...clone(CFG), automations_exclusive: true, ...over });

function mount(cfg = CFG, over = {}, now = NOW, { keepStore = false } = {}) {
  if (!keepStore) window.localStorage.clear();
  const card = document.createElement("aircon-card");
  card._now = () => now;
  const ev = [];
  card.addEventListener("hass-more-info", (e) => ev.push(["more-info", e.detail.entityId]));
  card.addEventListener("hass-notification", (e) => ev.push(["notification", e.detail.message]));
  document.body.appendChild(card);
  card.setConfig(cfg);
  card.hass = hass(over);
  card.ev = ev;
  return card;
}
const q = (c, s) => c.shadowRoot.querySelector(s);
const qa = (c, s) => [...c.shadowRoot.querySelectorAll(s)];
const nm = (c) => text(q(c, ".nm"));
const sc = (c) => text(q(c, ".sc"));
const lk = (c) => text(q(c, ".lk"));
const badLinks = (c) => qa(c, ".ln.bad").map((b) => b.dataset.l);
const css = (c) => [...c.shadowRoot.querySelectorAll("style")].map((x) => x.textContent).join("\n");
const lit = (c) => qa(c, ".tile.on").map((b) => b.dataset.k);
const tab = (c) => qa(c, '.seg [role="tab"]').filter((b) => b.getAttribute("aria-selected") === "true").map((b) => b.dataset.m);
const shown = (c) => qa(c, ".tiles").filter((p) => !p.hidden).map((p) => p.dataset.m);
const shapeCss = (c) => (q(c, ".shape").getAttribute("style") || "") + " " + (q(c, ".shape ha-icon")?.getAttribute("style") || "");
const tile = (c, k, m) => q(c, m ? `.tiles[data-m="${m}"] [data-k="${k}"]` : `[data-k="${k}"]`);
const labels = (c, m) => qa(c, `.tiles[data-m="${m}"] .tile`).map((b) => b.querySelector(".l").textContent);
const pills = (c) => qa(c, ".foot .pill");
const dialog = () => document.querySelector("aircon-confirm-dialog");
const reset = () => { calls.length = 0; pend.length = 0; behave = "resolve"; rejectWith = {}; };
const notes = (c) => c.ev.filter((e) => e[0] === "notification").map((e) => e[1]);
function throwsMsg(fn, want, m) {
  let err = null;
  try { fn(); } catch (e) { err = e; }
  assert(err, `${m}: throws`);
  if (want instanceof RegExp) assert(want.test(err.message), `${m}: message ${JSON.stringify(err.message)} matches ${want}`);
  else assert.strictEqual(err.message, want, m);
}

(async () => {
  await tick();
  const Card = window.customElements.get("aircon-card");
  assert(Card, "aircon-card registered after home-assistant is defined");

  // ---- Case 1: validation messages ----
  const bad = (mut, want, m) => {
    const c = clone(CFG);
    mut(c);
    throwsMsg(() => new Card().setConfig(c), want, `case 1 ${m}`);
  };
  throwsMsg(() => new Card().setConfig({}), "Set entity: the helper that holds the aircon's state (e.g. input_text.aircon_state)", "case 1 setConfig({})");
  assert.doesNotThrow(() => new Card().setConfig(clone(CFG)), "case 1: the house config is valid");
  bad((c) => (c.entity = "Greece state"), /: "Greece state" is not an entity id$/, "bad entity id");
  bad((c) => (c.readings[1].entity = "humidity"), /: "humidity" is not an entity id$/, "bad reading entity id");
  bad((c) => (c.automations[0].entity = "Auto heat"), /: "Auto heat" is not an entity id$/, "bad automation entity id");
  const OFF_MSG = "Set off: { state, action } – the state text that means off and the action that sends the off command";
  bad((c) => delete c.off, OFF_MSG, "no off");
  bad((c) => delete c.off.action, OFF_MSG, "off without action");
  bad((c) => delete c.off.state, OFF_MSG, "off without state");
  const MODES_MSG = "Add modes: a list of { name, tiles } (e.g. Heat and Cool)";
  bad((c) => delete c.modes, MODES_MSG, "no modes");
  bad((c) => (c.modes = []), MODES_MSG, "empty modes");
  bad((c) => (c.modes = "heat"), MODES_MSG, "modes not a list");
  bad((c) => {
    c.automations = [];
    for (const n of ["Dry", "Fan", "Auto"]) c.modes.push({ name: n, tiles: [{ label: n, state: n, action: "script.x_" + n.toLowerCase() }] });
  }, "At most 4 modes fit the selector", "five modes");
  bad((c) => delete c.modes[1].name, "modes[1]: set name (e.g. Cool)", "mode without name");
  bad((c) => delete c.modes[1].tiles, "modes[1] (Cool): add tiles – a list of { label, state, action }", "mode without tiles");
  bad((c) => (c.modes[1].tiles = []), "modes[1] (Cool): add tiles – a list of { label, state, action }", "mode with empty tiles");
  bad((c) => delete c.modes[0].tiles[0].label, /^modes\[0\] \(Heat\) tile \d+: set label \(e\.g\. "23°"\)$/, "tile without label");
  bad((c) => delete c.modes[0].tiles[0].action, /^modes\[0\] \(Heat\) tile \d+ \(21°\): set action \(e\.g\. script\.aircon_heat_23c\)$/, "visible tile without action");
  assert.doesNotThrow(() => { const c = clone(CFG); delete c.modes[1].tiles[0].action; new Card().setConfig(c); }, "case 1: a hidden tile needs no action");
  bad((c) => (c.modes[0].tiles[2].action = "greece_aircon_heat_23c"), /: action must be domain\.service, got "greece_aircon_heat_23c"$/, "tile action not domain.service");
  bad((c) => (c.off.action = "turn off"), /: action must be domain\.service, got "turn off"$/, "off action not domain.service");
  bad((c) => (c.modes[1].id = "heat"), 'Two modes share the id "heat"', "duplicate mode ids");
  bad((c) => (c.modes[0].tiles[5].state = "25C Heating"),
    "\"25C Heating\" is the state of both Heat: 25° and Heat: 25° full fan – each needs its own state text, or the card can't tell which is on",
    "duplicate state (real 25C Heating collision)");
  bad((c) => (c.modes[1].tiles[5].state = "AC Off"), /^"AC Off" is the state of both .+ and .+ – each needs its own state text, or the card can't tell which is on$/, "tile state equal to off.state");
  bad((c) => c.readings.push({ entity: "sensor.a" }, { entity: "sensor.b" }), "At most 4 readings", "five readings");
  bad((c) => c.automations.push({ entity: "switch.a" }, { entity: "switch.b" }), "At most 3 automations", "four automations");
  bad((c) => (c.automations[0].entity = "light.living_room"), "automations[0]: use an automation, input_boolean or switch", "automation domain");
  assert.doesNotThrow(() => { const c = clone(CFG); c.automations[0].entity = "input_boolean.x"; c.automations[1].entity = "switch.y"; new Card().setConfig(c); }, "case 1: input_boolean and switch allowed");
  bad((c) => (c.automations[0].mode = "dry"), /^automations\[0\]: mode "dry" is not one of the modes \(heat.*cool\)$/, "unknown automation mode");
  // 1.1.0: poll_minutes is gone; any value is ignored without an error.
  for (const pm of [1, 0, "soon"]) assert.doesNotThrow(() => { const c = clone(CFG); c.automations[0].poll_minutes = pm; new Card().setConfig(c); }, `case 1: poll_minutes ${JSON.stringify(pm)} ignored`);
  bad((c) => c.links.push({ entity: "sensor.a" }, { entity: "sensor.b" }, { entity: "sensor.c" }), "At most 4 links", "five links");
  bad((c) => (c.links = [{ entity: "x" }]), 'links[0]: "x" is not an entity id', "bad link entity id");
  assert.doesNotThrow(() => { const c = clone(CFG); c.links = [IR, TADO]; new Card().setConfig(c); }, "case 1: a string link is shorthand for { entity }");

  // ---- Case 2: config form and stub ----
  const form = JSON.stringify(Card.getConfigForm().schema);
  for (const k of ["entity", "name", "icon", "off", "modes", "readings", "links", "automations", "automations_exclusive"]) assert(form.includes(`"name":"${k}"`), `case 2: form lists ${k}`);
  assert(form.indexOf('"name":"links"') > form.indexOf('"name":"readings"'), "case 2: links after readings");
  assert(form.indexOf('"name":"automations_exclusive"') > form.indexOf('"name":"automations"'), "case 55: automations_exclusive after automations");
  assert.doesNotThrow(() => new Card().setConfig(Card.getStubConfig()), "case 2: getStubConfig() passes setConfig");

  // ---- Cases 3–9: rendering when off ----
  const c = mount();
  assert.strictEqual(nm(c), "Aircon · Off", "case 3: name line");
  assert(shapeCss(c).includes("--grey-color"), "case 3: shape grey: " + shapeCss(c));
  assert.strictEqual(sc(c), "", "case 4: .sc empty with links");
  assert.strictEqual(lk(c), LINKS_UP, "case 4: links line");
  assert(!q(c, ".lk").hidden, "case 4: .lk shown");
  assert(/^<button[^>]*>IR blaster online<\/button>&nbsp;· <button[^>]*>Tado online<\/button>$/.test(q(c, ".lk").innerHTML), "case 4: two buttons joined by &nbsp;· : " + q(c, ".lk").innerHTML);
  const lns = [...q(c, ".lk").children];
  eq(lns.map((b) => [b.tagName, b.classList.contains("p"), b.classList.contains("ln"), b.dataset.l]), [["BUTTON", true, true, "0"], ["BUTTON", true, true, "1"]], "case 4: button.p.ln with data-l 0, 1");
  assert.strictEqual(q(c, ".lk").getAttribute("role"), "group", "case 4: .lk role=group");
  assert.strictEqual(q(c, ".lk").getAttribute("aria-label"), "Connections", "case 4: .lk aria-label");
  eq(badLinks(c), [], "case 4: no .bad");
  assert(!q(c, ".bad"), "case 4: nothing .bad anywhere");
  assert(!q(c, ".txt").classList.contains("one"), "case 4: not .one with links");
  assert.strictEqual(q(c, '.seg [data-m="heat"]').getAttribute("aria-selected"), "true", "case 5: Heat tab selected");
  assert.strictEqual(q(c, '.seg [data-m="cool"]').getAttribute("aria-selected"), "false", "case 5: Cool tab not selected");
  assert.strictEqual(q(c, '.tiles[data-m="cool"]').hidden, true, "case 5: cool panel hidden");
  assert.strictEqual(q(c, '.tiles[data-m="heat"]').hidden, false, "case 5: heat panel shown");
  assert.strictEqual(q(c, ".seg").getAttribute("role"), "tablist", "case 5: tablist");
  assert.strictEqual(q(c, '.tiles[data-m="heat"]').getAttribute("role"), "tabpanel", "case 5: tabpanel");
  eq(labels(c, "heat"), ["Off", "21°", "22°", "23°", "24°", "25°", "25°"], "case 6: heat labels");
  const heatTiles = qa(c, '.tiles[data-m="heat"] .tile');
  assert(heatTiles[6].querySelector('ha-icon[icon="mdi:fan"]'), "case 6: full-fan tile has the fan icon");
  assert(!heatTiles.slice(0, 6).some((b) => b.querySelector("ha-icon")), "case 6: only the full-fan tile has an icon");
  eq(heatTiles.map((b) => b.dataset.k), ["off", "heat:0", "heat:1", "heat:2", "heat:3", "heat:4", "heat:5"], "case 6: data-k");
  assert.strictEqual(heatTiles[6].getAttribute("aria-label"), "Heat 25° full fan", "case 6: full-fan aria-label");
  assert.strictEqual(heatTiles[3].getAttribute("aria-label"), "Heat 23°", "case 6: tile aria-label");
  assert.strictEqual(heatTiles[0].getAttribute("aria-label"), "Turn off", "case 6: Off aria-label");
  assert(heatTiles.every((b) => b.tagName === "BUTTON"), "case 6: tiles are buttons");
  eq(lit(c), ["off", "off"], "case 7: only Off lit (on every panel)");
  eq(heatTiles.map((b) => b.getAttribute("aria-pressed")), ["true", "false", "false", "false", "false", "false", "false"], "case 7: aria-pressed");
  assert((heatTiles[0].getAttribute("style") || "").includes("--teal-color"), "case 7: Off tile teal");
  const cells = qa(c, ".stats > button");
  eq(cells.map((b) => b.dataset.e), [T_IN, H_IN, T_OUT], "case 8: reading entities");
  eq(cells.map((b) => b.querySelector("span").textContent), ["Inside", "Humidity", "Outside"], "case 8: reading labels");
  assert.strictEqual(cells[0].querySelector("b").textContent, "23.2°", "case 8: inside temperature");
  assert.strictEqual(cells[1].querySelector("b").textContent, "38%", "case 8: humidity");
  assert(/^12\.[34]°$/.test(cells[2].querySelector("b").textContent), "case 8: outdoor to one decimal: " + cells[2].querySelector("b").textContent);
  const [ph, pc] = pills(c);
  assert.strictEqual(ph.querySelector("span").textContent, "Auto heat on", "case 9: heat pill text");
  assert(ph.classList.contains("on"), "case 9: heat pill on");
  assert.strictEqual(ph.querySelector("ha-icon").getAttribute("icon"), "mdi:robot", "case 9: heat pill robot");
  assert.strictEqual(ph.getAttribute("aria-pressed"), "true", "case 9: heat pill pressed");
  assert.strictEqual(pc.querySelector("span").textContent, "Auto cool off", "case 9: cool pill text");
  assert(!pc.classList.contains("on"), "case 9: cool pill not on");
  assert.strictEqual(pc.querySelector("ha-icon").getAttribute("icon"), "mdi:robot-off", "case 9: cool pill robot-off");
  assert.strictEqual(pc.getAttribute("aria-pressed"), "false", "case 9: cool pill not pressed");
  // Readings: missing / unavailable / non-numeric → "–", the cell stays a button (section 2).
  c.hass = hass({ [T_OUT]: "unavailable", [H_IN]: "n/a" });
  assert.strictEqual(qa(c, ".stats > button")[2].querySelector("b").textContent, "–", "case 8: unavailable reading → –");
  assert.strictEqual(qa(c, ".stats > button")[1].querySelector("b").textContent, "–", "case 8: non-numeric reading → –");
  assert.strictEqual(qa(c, ".stats > button")[2].tagName, "BUTTON", "case 8: the cell stays a button");
  c.hass = hass({ [T_OUT]: null });
  assert.strictEqual(qa(c, ".stats > button")[2].querySelector("b").textContent, "–", "case 8: missing reading → –");
  c.remove();

  // ---- Cases 10–15: state transitions ----
  const s = mount();
  s.hass = hass({ [ENT]: "23C Heating" });
  assert.strictEqual(nm(s), "Aircon · Heating 23°", "case 10: header");
  assert(shapeCss(s).includes("--orange-color"), "case 10: shape orange: " + shapeCss(s));
  eq(lit(s), ["heat:2"], "case 10: only heat:2 lit, Off not lit");
  assert.strictEqual(tile(s, "heat:2").getAttribute("aria-pressed"), "true", "case 10: heat:2 pressed");
  assert.strictEqual(tile(s, "off", "heat").getAttribute("aria-pressed"), "false", "case 10: Off not pressed");
  assert((q(s, '.tiles[data-m="heat"]').getAttribute("style") || "").includes("--orange-color"), "case 10: heat panel --c orange");
  eq(tab(s), ["heat"], "case 10: Heat tab");
  s.hass = hass({ [ENT]: "25C Heating Full Fan" });
  assert.strictEqual(nm(s), "Aircon · Heating 25° full fan", "case 11: header");
  eq(lit(s), ["heat:5"], "case 11: only the fan tile lit");
  s.hass = hass({ [ENT]: "26C Cooling" });
  eq(tab(s), ["cool"], "case 12: Cool tab");
  eq(shown(s), ["cool"], "case 12: cool panel shown, heat hidden");
  assert(shapeCss(s).includes("--blue-color"), "case 12: shape blue: " + shapeCss(s));
  assert.strictEqual(nm(s), "Aircon · Cooling 26°", "case 12: header");
  eq(labels(s, "cool"), ["Off", "24°", "25°", "26°", "27°"], "case 12: cool labels (hidden tiles not drawn)");
  eq(qa(s, '.tiles[data-m="cool"] .tile').map((b) => b.dataset.k), ["off", "cool:2", "cool:3", "cool:4", "cool:5"], "case 12: data-k uses config index");
  eq(lit(s), ["cool:4"], "case 12: 26° lit");
  s.hass = hass({ [ENT]: "22C Cooling" });
  assert.strictEqual(nm(s), "Aircon · Cooling 22°", "case 13: hidden tile header");
  assert(shapeCss(s).includes("--blue-color"), "case 13: blue");
  eq(tab(s), ["cool"], "case 13: Cool tab");
  eq(lit(s), [], "case 13: no tile lit");
  s.remove();
  const d = mount(); // Off, Auto heat on → Heat tab
  d.hass = hass({ [ENT]: "Dry mode" });
  assert.strictEqual(nm(d), "Aircon · Dry mode", "case 14: raw text");
  assert(shapeCss(d).includes("--grey-color"), "case 14: grey");
  eq(lit(d), [], "case 14: nothing lit");
  eq(tab(d), ["heat"], "case 14: tab unchanged");
  d.hass = hass({ [ENT]: "" });
  assert.strictEqual(nm(d), "Aircon · Unknown", "case 14: empty text → Unknown");
  for (const [label, over] of [["unavailable", { [ENT]: "unavailable" }], ["unknown", { [ENT]: "unknown" }], ["missing", { [ENT]: null }]]) {
    d.hass = hass(over);
    assert.strictEqual(nm(d), "Aircon · Unavailable", `case 15 ${label}: header`);
    assert(shapeCss(d).includes("--grey-color"), `case 15 ${label}: grey`);
    eq(lit(d), [], `case 15 ${label}: nothing lit`);
    assert(qa(d, ".tile").every((b) => !b.disabled && !b.hasAttribute("aria-disabled")), `case 15 ${label}: tiles not disabled`);
  }
  d.remove();

  // ---- Cases 16–20: tab logic ----
  let t = mount(CFG, { [HEAT_A]: "off", [COOL_A]: "on" });
  eq(tab(t), ["cool"], "case 16: only Auto cool on → Cool");
  t.remove();
  window.localStorage.clear();
  window.localStorage.setItem(LS_KEY, "cool");
  t = mount(CFG, { [COOL_A]: "on" }, NOW, { keepStore: true });
  eq(tab(t), ["cool"], "case 17: both on + stored cool → Cool");
  t.remove();
  window.localStorage.setItem(LS_KEY, "cool");
  t = mount(CFG, { [HEAT_A]: "off" }, NOW, { keepStore: true });
  eq(tab(t), ["cool"], "case 17: both off + stored cool → Cool");
  t.remove();
  t = mount(CFG, { [HEAT_A]: "off" });
  eq(tab(t), ["heat"], "case 17: both off, nothing stored → first mode");
  t.remove();
  window.localStorage.setItem(LS_KEY, "dry");
  t = mount(CFG, { [HEAT_A]: "off" }, NOW, { keepStore: true });
  eq(tab(t), ["heat"], "case 17: stored mode that no longer exists is ignored");
  t.remove();

  t = mount();
  assert.strictEqual(window.localStorage.getItem(LS_KEY), null, "case 18: off state writes nothing");
  t.hass = hass({ [ENT]: "26C Cooling" });
  assert(/^"?cool"?$/.test(window.localStorage.getItem(LS_KEY) || ""), "case 18: run state writes cool: " + window.localStorage.getItem(LS_KEY));
  t.hass = hass({ [ENT]: "22C Heating" });
  assert(/^"?heat"?$/.test(window.localStorage.getItem(LS_KEY) || ""), "case 18: run state writes heat");
  t.hass = hass();
  window.localStorage.clear();
  reset();
  behave = "hold";
  tile(t, "cool:3").click();
  await flush();
  assert.strictEqual(window.localStorage.getItem(LS_KEY), null, "case 18: a pending target is not stored");
  pend.splice(0).forEach((p) => p.res());
  reset();
  await flush();
  t.remove();

  t = mount(CFG, { [ENT]: "23C Heating" });
  eq(tab(t), ["heat"], "case 19: heating → Heat");
  q(t, '.seg [data-m="cool"]').click();
  await flush();
  eq(tab(t), ["cool"], "case 19: Cool selected");
  eq(shown(t), ["cool"], "case 19: cool panel shown");
  eq(qa(t, ".tiles:not([hidden]) .tile.on").map((b) => b.dataset.k), [], "case 19: the shown Cool panel has nothing lit while heating");
  assert.strictEqual(calls.length, 0, "case 19: a segment sends nothing");
  t._now = () => NOW + 119000;
  t._render();
  eq(tab(t), ["cool"], "case 19: pick still fresh at 119 s");
  t._now = () => NOW + 121000;
  t._render();
  eq(tab(t), ["heat"], "case 19: pick expired after 120 s → Heat");
  eq(shown(t), ["heat"], "case 19: heat panel back");
  t._now = () => NOW;
  q(t, '.seg [data-m="cool"]').click();
  await flush();
  t.remove();
  document.body.appendChild(t);
  t._render();
  eq(tab(t), ["heat"], "case 19: pick cleared in disconnectedCallback");
  t.remove();

  t = mount();
  const heatTab = q(t, '.seg [data-m="heat"]');
  const coolTab = q(t, '.seg [data-m="cool"]');
  assert.strictEqual(heatTab.getAttribute("tabindex"), "0", "case 20: selected tab tabindex 0");
  assert.strictEqual(coolTab.getAttribute("tabindex"), "-1", "case 20: other tab tabindex -1");
  const key = (el, k) => el.dispatchEvent(new window.KeyboardEvent("keydown", { key: k, bubbles: true, composed: true, cancelable: true }));
  heatTab.focus();
  key(heatTab, "ArrowRight");
  await flush();
  eq(tab(t), ["cool"], "case 20: ArrowRight → Cool");
  eq(shown(t), ["cool"], "case 20: ArrowRight shows the cool panel");
  assert.strictEqual(coolTab.getAttribute("tabindex"), "0", "case 20: roving tabindex follows");
  assert.strictEqual(heatTab.getAttribute("tabindex"), "-1", "case 20: roving tabindex leaves Heat");
  assert.strictEqual(t.shadowRoot.activeElement, coolTab, "case 20: focus moves to Cool");
  key(coolTab, "ArrowLeft");
  await flush();
  eq(tab(t), ["heat"], "case 20: ArrowLeft → Heat");
  key(heatTab, "End");
  await flush();
  eq(tab(t), ["cool"], "case 20: End → Cool");
  key(coolTab, "Home");
  await flush();
  eq(tab(t), ["heat"], "case 20: Home → Heat");
  assert.strictEqual(calls.length, 0, "case 20: keys send nothing");
  t.remove();

  // ---- Case 21 (1.1.0): status line without links – automations, no time part ----
  const NL = without("links");
  const rows = [
    ["heat on, cool off", {}, "Auto heat on"],
    ["heat off, cool on", { [HEAT_A]: "off", [COOL_A]: "on" }, "Auto cool on"],
    ["both on", { [COOL_A]: "on" }, "Auto heat on · Auto cool on"],
    ["both off", { [HEAT_A]: "off" }, "Manual control"],
    ["heat unavailable", { [HEAT_A]: "unavailable" }, "Auto heat unavailable"],
    ["heat missing", { [HEAT_A]: null }, "Auto heat unavailable"],
    ["heat on, cool unavailable", { [COOL_A]: "unavailable" }, "Auto heat on · Auto cool unavailable"],
  ];
  for (const later of [0, 40 * 60000]) {
    for (const [label, over, want] of rows) {
      const r = mount(NL, over, NOW + later);
      assert.strictEqual(sc(r), want, `case 21 ${label}${later ? " at +40 min" : ""}`);
      assert(!q(r, ".lk"), `case 21 ${label}: no .lk without links`);
      assert(!r.shadowRoot.querySelector(".warn"), `case 21 ${label}: no .warn anywhere`);
      assert(!q(r, ".sc").classList.contains("bad"), `case 21 ${label}: no .bad`);
      r.remove();
    }
  }
  const r21 = mount(NL);
  assert.strictEqual(q(r21, ".sc").innerHTML, '<span class="p">Auto heat on</span>', "case 21: one .p part");
  r21._now = () => NOW + 40 * 60000;
  r21._render();
  assert.strictEqual(sc(r21), "Auto heat on", "case 21: the same card 40 min later, no time");
  assert(!/\.sc\.warn/.test(css(r21)), "case 21: the CSS has no .sc.warn");
  r21.remove();

  // ---- Case 22: no automations ----
  const na = mount(without("automations", "links"));
  assert.strictEqual(q(na, ".sc").textContent, "", "case 22: .sc empty");
  assert(!q(na, ".lk"), "case 22: no .lk");
  assert(q(na, ".txt").classList.contains("one"), "case 22: .txt.one");
  assert(!q(na, ".foot"), "case 22: no .foot");
  assert.strictEqual(nm(na), "Aircon · Off", "case 22: header still there");
  assert(/\.txt\.one \.nm \{ position: relative; top: 1px; \}/.test(css(na)), "case 22: the 1px title nudge in CSS");
  na.remove();
  const la = mount(without("automations"));
  assert.strictEqual(lk(la), LINKS_UP, "case 22: links without automations → links line");
  assert(!q(la, ".lk").hidden, "case 22: .lk shown");
  assert(!q(la, ".txt").classList.contains("one"), "case 22: links → not .one");
  assert(!q(la, ".foot"), "case 22: links without automations → no .foot");
  assert.strictEqual(sc(la), "", "case 22: .sc empty with links");
  la.remove();

  // ---- Case 23: a tile sends at once ----
  reset();
  const a = mount();
  tile(a, "heat:2").click();
  await flush();
  assert.strictEqual(calls.length, 1, "case 23: one call");
  callIs(calls[0], ["script", "greece_aircon_heat_23c", {}, undefined, false], "case 23: heat 23 call");
  assert(!dialog(), "case 23: no dialog");
  a.remove();
  // Cool tiles too, and tile data/target are passed on.
  reset();
  const dt = clone(CFG);
  dt.modes[1].tiles[2].data = { speed: "low" };
  dt.modes[1].tiles[2].target = { entity_id: "remote.ac" };
  const a2 = mount(dt);
  tile(a2, "cool:2").click();
  await flush();
  callIs(calls[0], ["script", "greece_aircon_cool_24c", { speed: "low" }, { entity_id: "remote.ac" }, false], "case 23: data and target passed");
  a2.remove();

  // ---- Case 24: Off always sends ----
  const offCases = [
    ["already AC Off", {}],
    ["unavailable", { [ENT]: "unavailable" }],
    ["missing", { [ENT]: null }],
    ["other text", { [ENT]: "Dry mode" }],
    ["running", { [ENT]: "23C Heating" }],
  ];
  for (const [label, over] of offCases) {
    reset();
    const o = mount(CFG, over);
    tile(o, "off", "heat").click();
    await flush();
    assert.strictEqual(calls.length, 1, `case 24 ${label}: one call`);
    callIs(calls[0], OFF_CALL, `case 24 ${label}`);
    assert(!dialog(), `case 24 ${label}: no dialog`);
    o.remove();
  }
  reset();
  behave = "hold";
  const o2 = mount();
  tile(o2, "heat:2").click();
  await flush();
  tile(o2, "off", "heat").click();
  await flush();
  assert.strictEqual(calls.length, 2, "case 24: Off sends while another tile's call is unresolved");
  callIs(calls[1], OFF_CALL, "case 24 while a tile is in flight");
  tile(o2, "off", "heat").click();
  await flush();
  assert.strictEqual(calls.length, 3, "case 24: Off twice while its own call is unresolved → two Off calls");
  callIs(calls[2], OFF_CALL, "case 24 second Off in flight");
  tile(o2, "off", "cool").click();
  await flush();
  assert.strictEqual(calls.length, 4, "case 24: Off from the Cool panel sends too");
  callIs(calls[3], OFF_CALL, "case 24 Off from the Cool panel");
  pend.splice(0).forEach((p) => p.res());
  await flush();
  o2.remove();
  reset();
  const o3 = mount(CFG, { [ENT]: "26C Cooling" });
  tile(o3, "off", "cool").click();
  await flush();
  tile(o3, "off", "heat").click();
  await flush();
  assert.strictEqual(calls.length, 2, "case 24: both panels' Off send");
  calls.forEach((x, i) => callIs(x, OFF_CALL, `case 24 panel Off ${i}`));
  o3.remove();

  // ---- Case 25: the lit tile sends again ----
  reset();
  const l = mount(CFG, { [ENT]: "23C Heating" });
  tile(l, "heat:2").click();
  await flush();
  assert.strictEqual(calls.length, 1, "case 25: lit tile sends");
  callIs(calls[0], ["script", "greece_aircon_heat_23c", {}, undefined, false], "case 25");
  tile(l, "heat:2").click();
  await flush();
  assert.strictEqual(calls.length, 2, "case 25: and again once resolved");
  l.remove();

  // ---- Case 26: repeat tap while its own call is unresolved ----
  reset();
  behave = "hold";
  const r26 = mount();
  tile(r26, "heat:2").click();
  await flush();
  tile(r26, "heat:2").click();
  await flush();
  assert.strictEqual(calls.length, 1, "case 26: second tap on the same in-flight tile ignored");
  tile(r26, "heat:3").click();
  await flush();
  assert.strictEqual(calls.length, 2, "case 26: another tile still sends");
  callIs(calls[1], ["script", "greece_aircon_heat_24c_duplicate", {}, undefined, false], "case 26 other tile");
  pend.splice(0).forEach((p) => p.res());
  await flush();
  tile(r26, "heat:2").click();
  await flush();
  assert.strictEqual(calls.length, 3, "case 26: once its call is done, the tile sends again");
  pend.splice(0).forEach((p) => p.res());
  await flush();
  r26.remove();

  // ---- Case 27: optimistic display ----
  reset();
  behave = "hold";
  const p = mount();
  tile(p, "heat:2").click();
  await flush();
  eq(lit(p), ["heat:2"], "case 27: pending tile lit, Off not lit");
  assert.strictEqual(nm(p), "Aircon · Heating 23°", "case 27: header shows the target");
  assert(shapeCss(p).includes("--orange-color"), "case 27: target colour");
  assert.strictEqual(sc(p), "Sending…", "case 27: Sending…");
  assert(q(p, ".lk").hidden, "case 27: .lk hidden while sending");
  assert(!q(p, ".sc").classList.contains("bad"), "case 27: Sending… never .bad");
  p.hass = hass(); // entity still AC Off while the call is in flight
  assert.strictEqual(nm(p), "Aircon · Heating 23°", "case 27: target held while in flight");
  assert.strictEqual(sc(p), "Sending…", "case 27: still Sending…");
  pend.shift().res();
  await flush();
  p.hass = hass({ [ENT]: "23C Heating" });
  assert.strictEqual(nm(p), "Aircon · Heating 23°", "case 27: resolved + matching state");
  assert.strictEqual(sc(p), "", "case 27: resolved → .sc empty");
  assert(!q(p, ".lk").hidden, "case 27: resolved → .lk shown");
  assert.strictEqual(lk(p), LINKS_UP, "case 27: resolved → links line");
  p.hass = hass(); // a later change (e.g. the automation) shows at once: pending was cleared
  assert.strictEqual(nm(p), "Aircon · Off", "case 27: pending cleared on match");
  eq(lit(p), ["off", "off"], "case 27: Off lit again");
  // Resolve without the state arriving: target held for PENDING_GRACE_MS (3 s), then the entity.
  tile(p, "heat:3").click();
  await flush();
  pend.shift().res();
  await flush();
  assert.strictEqual(nm(p), "Aircon · Heating 24°", "case 27: settled, target held in grace");
  assert.notStrictEqual(sc(p), "Sending…", "case 27: settled → not Sending…");
  await tick(3200);
  assert.strictEqual(nm(p), "Aircon · Off", "case 27: grace over → entity state");
  eq(lit(p), ["off", "off"], "case 27: grace over → Off lit");
  // Reject {}: revert at once, default message.
  p.ev.length = 0;
  tile(p, "heat:2").click();
  await flush();
  pend.shift().rej({});
  await flush();
  assert.strictEqual(nm(p), "Aircon · Off", "case 27: reject reverts at once");
  eq(lit(p), ["off", "off"], "case 27: reject → Off lit");
  assert.strictEqual(sc(p), "", "case 27: reject → .sc empty");
  assert(!q(p, ".lk").hidden, "case 27: reject → .lk shown");
  assert.strictEqual(lk(p), LINKS_UP, "case 27: reject → links line");
  eq(notes(p), ["Couldn't set the aircon to Heating 23°."], "case 27: default failure message, once");
  // Reject with a message.
  p.ev.length = 0;
  tile(p, "heat:2").click();
  await flush();
  pend.shift().rej(new Error("Remote offline"));
  await flush();
  eq(notes(p), ["Remote offline"], "case 27: HA's message");
  // Full-fan tile uses its long name.
  p.ev.length = 0;
  tile(p, "heat:5").click();
  await flush();
  pend.shift().rej({});
  await flush();
  eq(notes(p), ["Couldn't set the aircon to Heating 25° full fan."], "case 27: long name in the error");
  // Off failure.
  p.ev.length = 0;
  tile(p, "off", "heat").click();
  await flush();
  pend.shift().rej({});
  await flush();
  eq(notes(p), ["Couldn't turn the aircon off."], "case 27: Off failure message");
  assert(!notes(p).some((n) => /script\.|input_text\./.test(n)), "case 27: never an entity id");
  // A newer tap replaces pending; the stale call's completion does not touch it.
  p.ev.length = 0;
  tile(p, "heat:2").click();
  await flush();
  tile(p, "heat:3").click();
  await flush();
  const [first, second] = pend.splice(0);
  first.rej({});
  await flush();
  assert.strictEqual(nm(p), "Aircon · Heating 24°", "case 27: stale rejection ignored, newer target kept");
  assert.strictEqual(sc(p), "Sending…", "case 27: newer still sending");
  second.res();
  await flush();
  p.hass = hass({ [ENT]: "24C Heating" });
  assert.strictEqual(nm(p), "Aircon · Heating 24°", "case 27: newer settles");
  p.remove();
  // Off pending: optimistic Off.
  reset();
  behave = "hold";
  const po = mount(CFG, { [ENT]: "23C Heating" });
  tile(po, "off", "heat").click();
  await flush();
  assert.strictEqual(nm(po), "Aircon · Off", "case 27: pending Off shows Off");
  eq(lit(po), ["off", "off"], "case 27: pending Off lights Off");
  assert.strictEqual(sc(po), "Sending…", "case 27: pending Off Sending…");
  pend.splice(0).forEach((x) => x.res());
  await flush();
  po.remove();
  reset();

  // ---- Case 28: more-info ----
  const m = mount();
  qa(m, ".stats > button").forEach((b) => b.click());
  q(m, ".open").click();
  await flush();
  eq(m.ev, [["more-info", T_IN], ["more-info", H_IN], ["more-info", T_OUT], ["more-info", ENT]], "case 28: readings in order, then the header");
  assert.strictEqual(calls.length, 0, "case 28: no service calls");
  assert.strictEqual(q(m, ".open").tagName, "BUTTON", "case 28: header is a button");
  assert.strictEqual(q(m, ".open").children.length, 0, "case 28: .open is an empty overlay");
  assert.strictEqual(qa(m, "button button").length, 0, "case 28: no button inside a button");
  assert.strictEqual(q(m, ".open").getAttribute("aria-label"), "Aircon details", "case 28: .open aria-label");
  assert(q(m, ".head > .open") && q(m, ".head > .shape") && q(m, ".head > .txt"), "case 28: .open, .shape and .txt are siblings in .head");
  m.remove();

  // ---- Case 29: automation pills ask first ----
  reset();
  const w = mount();
  let [heatPill, coolPill] = pills(w);
  heatPill.click();
  await flush();
  let dlg = dialog();
  assert(dlg, "case 29: aircon-confirm-dialog opened");
  let ds = dlg.shadowRoot;
  assertCancel(ds, "case 29 automation dialog");
  assert.strictEqual(ds.querySelector(".title").textContent, "Turn off Auto heat", "case 29: title");
  assert.strictEqual(ds.querySelector(".text").textContent, CONFIRM_OFF, "case 29: confirm_off text");
  assert.strictEqual(ds.querySelector(".confirm").textContent.trim(), "Turn off", "case 29: confirm label");
  assert((ds.querySelector(".confirm").getAttribute("style") || "").includes("--teal-color"), "case 29: confirm teal");
  assert(ds.querySelector('ha-icon[icon="mdi:robot"]'), "case 29: robot icon");
  const role = ds.querySelector('[role="dialog"]');
  assert(role && role.getAttribute("aria-modal") === "true", "case 29: role=dialog aria-modal");
  assert.strictEqual(ds.activeElement, ds.querySelector(".confirm"), "case 29: focus starts on Confirm");
  heatPill.click(); // one dialog at a time
  await flush();
  assert.strictEqual(document.querySelectorAll("aircon-confirm-dialog").length, 1, "case 29: one dialog at a time");
  ds.querySelector(".dismiss").click();
  await flush();
  assert(!dialog(), "case 29: Cancel closes");
  assert.strictEqual(calls.length, 0, "case 29: Cancel sends nothing");
  assert.strictEqual(w.shadowRoot.activeElement, heatPill, "case 29: focus back on the pill");
  heatPill.click();
  await flush();
  dialog().shadowRoot.querySelector(".confirm").click();
  await flush();
  assert(!dialog(), "case 29: Confirm closes");
  assert.strictEqual(calls.length, 1, "case 29: one call");
  callIs(calls[0], ["automation", "turn_off", { entity_id: HEAT_A }, undefined, false], "case 29 turn_off");
  reset();
  coolPill.click();
  await flush();
  ds = dialog().shadowRoot;
  assert.strictEqual(ds.querySelector(".title").textContent, "Turn on Auto cool", "case 29: off pill title");
  assert.strictEqual(ds.querySelector(".text").textContent, CONFIRM_ON_C, "case 29: confirm_on text");
  assert.strictEqual(ds.querySelector(".confirm").textContent.trim(), "Turn on", "case 29: Turn on label");
  assert((ds.querySelector(".confirm").getAttribute("style") || "").includes("--teal-color"), "case 29: Turn on teal");
  assert(ds.querySelector('ha-icon[icon="mdi:robot"]'), "case 29: robot icon turning on");
  ds.querySelector(".confirm").click();
  await flush();
  callIs(calls[0], ["automation", "turn_on", { entity_id: COOL_A }, undefined, false], "case 29 turn_on");
  reset();
  heatPill.click();
  await flush();
  document.dispatchEvent(new window.KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
  await flush();
  assert(!dialog(), "case 29: Escape cancels");
  heatPill.click();
  await flush();
  dialog().shadowRoot.querySelector(".backdrop").click();
  await flush();
  assert(!dialog(), "case 29: backdrop cancels");
  assert.strictEqual(calls.length, 0, "case 29: Escape and backdrop send nothing");
  // Failure toast.
  w.ev.length = 0;
  behave = "reject";
  heatPill.click();
  await flush();
  dialog().shadowRoot.querySelector(".confirm").click();
  await flush();
  eq(notes(w), ["Couldn't turn Auto heat off."], "case 29: failure toast");
  reset();
  w.remove();
  // Default texts.
  const dflt = clone(CFG);
  dflt.automations.forEach((x) => { delete x.confirm_on; delete x.confirm_off; });
  const w2 = mount(dflt);
  pills(w2)[0].click();
  await flush();
  assert.strictEqual(dialog().shadowRoot.querySelector(".text").textContent, "Auto heat stops until you turn it back on.", "case 29: default confirm_off");
  dialog().shadowRoot.querySelector(".dismiss").click();
  await flush();
  pills(w2)[1].click();
  await flush();
  assert.strictEqual(dialog().shadowRoot.querySelector(".text").textContent, "Auto cool runs again.", "case 29: default confirm_on");
  dialog().shadowRoot.querySelector(".dismiss").click();
  await flush();
  assert.strictEqual(calls.length, 0, "case 29: defaults, cancelled");
  w2.remove();

  // ---- Case 30: hold a pill → more-info ----
  reset();
  const h = mount();
  const hp = pills(h)[0];
  const P = (type) => new window.MouseEvent(type, { bubbles: true, composed: true, cancelable: true, button: 0 });
  hp.dispatchEvent(P("pointerdown"));
  await tick(550);
  hp.dispatchEvent(P("pointerup"));
  hp.click();
  await flush();
  eq(h.ev, [["more-info", HEAT_A]], "case 30: hold opens more-info for the automation");
  assert(!dialog(), "case 30: no dialog after a hold");
  assert.strictEqual(calls.length, 0, "case 30: no call after a hold");
  const cm = P("contextmenu");
  hp.dispatchEvent(cm);
  assert(cm.defaultPrevented, "case 30: contextmenu blocked on the pill");
  hp.click(); // the next plain tap asks again
  await flush();
  assert(dialog(), "case 30: a later tap still asks");
  dialog().shadowRoot.querySelector(".dismiss").click();
  await flush();
  // A short press is a tap, not a hold.
  h.ev.length = 0;
  hp.dispatchEvent(P("pointerdown"));
  await tick(100);
  hp.dispatchEvent(P("pointerup"));
  hp.click();
  await flush();
  eq(h.ev, [], "case 30: short press → no more-info");
  assert(dialog(), "case 30: short press → dialog");
  dialog().shadowRoot.querySelector(".dismiss").click();
  await flush();
  h.remove();

  // ---- Case 31: unavailable automation ----
  reset();
  const u = mount(CFG, { [HEAT_A]: "unavailable" });
  const up = pills(u)[0];
  assert(up.disabled, "case 31: pill disabled");
  assert.strictEqual(up.querySelector("span").textContent, "Auto heat unavailable", "case 31: pill text");
  up.click();
  await flush();
  assert(!dialog(), "case 31: no dialog");
  assert.strictEqual(calls.length, 0, "case 31: no call");
  u.hass = hass({ [HEAT_A]: null });
  assert(pills(u)[0].disabled, "case 31: missing automation → disabled");
  u.hass = hass();
  assert(!pills(u)[0].disabled, "case 31: back → enabled");
  u.remove();

  // ---- Case 32: stable nodes ----
  const sb = mount();
  const keep = [tile(sb, "heat:2"), tile(sb, "off", "cool"), qa(sb, ".stats > button")[1], pills(sb)[0], q(sb, ".open"), q(sb, '.seg [data-m="cool"]'), q(sb, '.tiles[data-m="cool"]'), q(sb, '.ln[data-l="0"]'), q(sb, '.ln[data-l="1"]')];
  const same = () => [tile(sb, "heat:2"), tile(sb, "off", "cool"), qa(sb, ".stats > button")[1], pills(sb)[0], q(sb, ".open"), q(sb, '.seg [data-m="cool"]'), q(sb, '.tiles[data-m="cool"]'), q(sb, '.ln[data-l="0"]'), q(sb, '.ln[data-l="1"]')];
  assert(keep.every(Boolean), "case 32: all nodes found");
  sb.hass = sb.hass;
  sb.hass = hass();
  same().forEach((n, i) => assert.strictEqual(n, keep[i], `case 32: node ${i} kept on the same hass`));
  sb.hass = hass({ [ENT]: "26C Cooling", [HEAT_A]: "off", [COOL_A]: "on", [T_IN]: "24.1", [IR]: "unavailable" });
  same().forEach((n, i) => assert.strictEqual(n, keep[i], `case 32: node ${i} kept on a changed hass`));
  assert.strictEqual(nm(sb), "Aircon · Cooling 26°", "case 32: changed hass rendered");
  assert.strictEqual(lk(sb), "IR blaster offline · Tado online", "case 32: link change rendered in place");
  sb.hass = hass({ [TADO]: null });
  same().forEach((n, i) => assert.strictEqual(n, keep[i], `case 32: node ${i} kept across a link going missing`));
  sb.remove();

  // ---- Case 33: options ----
  const one = clone(CFG);
  one.modes = [one.modes[0]];
  one.automations = [one.automations[0]];
  const o1 = mount(one);
  assert(!q(o1, ".seg"), "case 33: one mode → no selector");
  eq(shown(o1), ["heat"], "case 33: one mode → its panel shown");
  o1.remove();
  const nr = clone(CFG);
  delete nr.readings;
  const o4 = mount(nr);
  assert(!q(o4, ".stats"), "case 33: no readings → no .stats");
  o4.remove();
  const nr2 = clone(CFG);
  nr2.readings = [];
  const o5 = mount(nr2);
  assert(!q(o5, ".stats"), "case 33: empty readings → no .stats");
  o5.remove();
  const cu = clone(CFG);
  cu.name = "Living room AC";
  cu.icon = "mdi:hvac";
  cu.off.label = "Stop";
  const o6 = mount(cu);
  assert(nm(o6).startsWith("Living room AC · "), "case 33: custom name: " + nm(o6));
  assert.strictEqual(q(o6, ".shape ha-icon").getAttribute("icon"), "mdi:hvac", "case 33: custom icon");
  eq(qa(o6, '[data-k="off"] .l').map((x) => x.textContent), ["Stop", "Stop"], "case 33: custom off.label on every panel");
  o6.remove();
  const df = clone(CFG);
  delete df.name;
  delete df.icon;
  const o7 = mount(df);
  assert(nm(o7).startsWith("Aircon · "), "case 33: default name Aircon");
  assert.strictEqual(q(o7, ".shape ha-icon").getAttribute("icon"), "mdi:air-conditioner", "case 33: default icon");
  o7.remove();
  // Fallback of 8a: the full-fan tile without state is lit only while pending.
  const ns = clone(CFG);
  delete ns.modes[0].tiles[5].state;
  reset();
  behave = "hold";
  const o8 = mount(ns, { [ENT]: "25C Heating" });
  eq(lit(o8), ["heat:4"], "case 33: stateless tile not lit; 25C Heating lights plain 25°");
  tile(o8, "heat:5").click();
  await flush();
  eq(lit(o8), ["heat:5"], "case 33: stateless tile lit while pending");
  assert.strictEqual(nm(o8), "Aircon · Heating 25° full fan", "case 33: pending header uses the long name");
  pend.shift().rej({});
  await flush();
  eq(lit(o8), ["heat:4"], "case 33: stateless tile unlit after the call fails");
  o8.remove();
  reset();

  // ======== 1.1.0: connections (cases 35–43) ========
  // ---- Case 35: IR unavailable ----
  let k = mount(CFG, { [IR]: "unavailable" });
  assert.strictEqual(lk(k), "IR blaster offline · Tado online", "case 35: line");
  eq(badLinks(k), ["0"], "case 35: only the first link .bad");
  assert.strictEqual(nm(k), "Aircon · Off", "case 35: header unchanged");
  assert(shapeCss(k).includes("--grey-color"), "case 35: shape still grey");
  assert.strictEqual(sc(k), "", "case 35: .sc empty");
  k.remove();
  // ---- Case 36: which states count as offline ----
  for (const v of ["off", "not_home", "disconnected", "offline", "OFF"]) {
    k = mount(CFG, { [IR]: v });
    assert.strictEqual(lk(k), "IR blaster offline · Tado online", `case 36: "${v}" → offline`);
    eq(badLinks(k), ["0"], `case 36: "${v}" → .bad`);
    k.remove();
  }
  for (const v of ["home", "connected", "21.85"]) {
    k = mount(CFG, { [IR]: v });
    assert.strictEqual(lk(k), LINKS_UP, `case 36: "${v}" → online`);
    eq(badLinks(k), [], `case 36: "${v}" → no .bad`);
    k.remove();
  }
  // ---- Case 37: both down ----
  k = mount(CFG, { [IR]: "unavailable", [TADO]: "off" });
  assert.strictEqual(lk(k), "IR blaster offline · Tado offline", "case 37: line");
  eq(badLinks(k), ["0", "1"], "case 37: two .bad");
  k.remove();
  // ---- Case 38: entity missing ----
  k = mount(CFG, { [IR]: null });
  assert.strictEqual(lk(k), "IR blaster not found · Tado online", "case 38: line");
  eq(badLinks(k), ["0"], "case 38: .bad on the first");
  k.remove();
  // ---- Case 39: unknown is not an alarm ----
  k = mount(CFG, { [TADO]: "unknown" });
  assert.strictEqual(lk(k), "IR blaster online · Tado status unknown", "case 39: line");
  eq(badLinks(k), [], "case 39: no .bad");
  k.remove();
  // ---- Case 40: default names ----
  k = mount({ ...clone(CFG), links: [{ entity: IR }, { entity: "binary_sensor.gone_link" }] });
  assert.strictEqual(lk(k), "Greece remote online · binary_sensor.gone_link not found", "case 40: friendly name, else the id");
  eq(badLinks(k), ["1"], "case 40: missing → .bad");
  k.remove();
  k = mount({ ...clone(CFG), links: [IR] });
  assert.strictEqual(lk(k), "Greece remote online", "case 40: string shorthand uses the friendly name");
  k.remove();
  // ---- Case 41: link taps ----
  reset();
  k = mount();
  qa(k, ".ln").forEach((b) => b.click());
  await flush();
  eq(k.ev, [["more-info", IR], ["more-info", TADO]], "case 41: each link opens its more-info, in order");
  assert.strictEqual(calls.length, 0, "case 41: no service call");
  k.ev.length = 0;
  q(k, ".open").click();
  await flush();
  eq(k.ev, [["more-info", ENT]], "case 41: .open → the state helper only");
  k.remove();
  k = mount(CFG, { [IR]: null });
  q(k, '.ln[data-l="0"]').click();
  await flush();
  eq(k.ev, [["more-info", IR]], "case 41: a missing link still fires more-info");
  assert.strictEqual(q(k, '.ln[data-l="0"]').getAttribute("aria-label") || q(k, '.ln[data-l="0"]').textContent, "IR blaster not found", "case 41: accessible name is the text");
  k.remove();
  // ---- Case 42: controls stay enabled while a link is down ----
  reset();
  k = mount(CFG, { [IR]: "unavailable" });
  assert(qa(k, ".tile").every((b) => !b.disabled && !b.hasAttribute("aria-disabled")), "case 42: no tile or Off disabled");
  tile(k, "off", "heat").click();
  await flush();
  tile(k, "heat:2").click();
  await flush();
  assert.strictEqual(calls.length, 2, "case 42: both sent");
  callIs(calls[0], OFF_CALL, "case 42 Off");
  callIs(calls[1], ["script", "greece_aircon_heat_23c", {}, undefined, false], "case 42 heat:2");
  reset();
  behave = "reject";
  rejectWith = new Error("Remote offline");
  k.ev.length = 0;
  tile(k, "heat:3").click();
  await flush();
  eq(notes(k), ["Remote offline"], "case 42: HA's message");
  reset();
  k.remove();
  // ---- Case 43: with links, automations are on the pills only ----
  k = mount(CFG, { [COOL_A]: "on" });
  assert(!/Auto/.test(sc(k) + " " + lk(k)), "case 43: no automation on the line: " + sc(k) + " | " + lk(k));
  eq(pills(k).map((b) => b.querySelector("span").textContent), ["Auto heat on", "Auto cool on"], "case 43: pills");
  assert(!qa(k, ".pill.clash").length, "case 43: no clash without the option");
  k.remove();

  // ======== 1.1.0: exclusive automations (cases 44–55) ========
  const confirmIn = async () => { dialog().shadowRoot.querySelector(".confirm").click(); await flush(); };
  const dlgText = () => dialog().shadowRoot.querySelector(".text").textContent;
  const dlgTitle = () => dialog().shadowRoot.querySelector(".title").textContent;
  // ---- Case 44: turning cool on turns heat off first ----
  reset();
  behave = "hold";
  let x = mount(exclusive());
  pills(x)[1].click();
  await flush();
  assert.strictEqual(dlgTitle(), "Turn on Auto cool", "case 44: title");
  assert.strictEqual(dlgText(), CONFIRM_ON_C + " Auto heat is switched off.", "case 44: text names the other");
  assert.strictEqual(dialog().shadowRoot.querySelector(".confirm").textContent.trim(), "Turn on", "case 44: label");
  assert((dialog().shadowRoot.querySelector(".confirm").getAttribute("style") || "").includes("--teal-color"), "case 44: teal");
  await confirmIn();
  assert.strictEqual(calls.length, 1, "case 44: one call while the turn-off is unresolved");
  callIs(calls[0], ["automation", "turn_off", { entity_id: HEAT_A }, undefined, false], "case 44 turn_off first");
  eq(pills(x).map((b) => b.querySelector("span").textContent), ["Auto heat on", "Auto cool off"], "case 44: pills not optimistic");
  pend.shift().res();
  await flush();
  assert.strictEqual(calls.length, 2, "case 44: then the turn-on");
  callIs(calls[1], ["automation", "turn_on", { entity_id: COOL_A }, undefined, false], "case 44 turn_on second");
  pend.splice(0).forEach((y) => y.res());
  await flush();
  assert.strictEqual(calls.length, 2, "case 44: two calls in all");
  x.remove();
  // The others are read again after the dialog closes.
  reset();
  x = mount(exclusive());
  pills(x)[1].click();
  await flush();
  x.hass = hass({ [HEAT_A]: "off" });
  await confirmIn();
  assert.strictEqual(calls.length, 1, "case 44: heat went off while asking → only the turn-on");
  callIs(calls[0], ["automation", "turn_on", { entity_id: COOL_A }, undefined, false], "case 44 second reading");
  x.remove();
  // ---- Case 45: nothing else on ----
  reset();
  x = mount(exclusive(), { [HEAT_A]: "off" });
  pills(x)[0].click();
  await flush();
  assert.strictEqual(dlgText(), CONFIRM_ON_H, "case 45: text unchanged");
  await confirmIn();
  assert.strictEqual(calls.length, 1, "case 45: one call");
  callIs(calls[0], ["automation", "turn_on", { entity_id: HEAT_A }, undefined, false], "case 45 turn_on");
  x.remove();
  // ---- Case 46: turning off is unchanged ----
  reset();
  x = mount(exclusive());
  pills(x)[0].click();
  await flush();
  assert.strictEqual(dlgTitle(), "Turn off Auto heat", "case 46: title");
  assert.strictEqual(dlgText(), CONFIRM_OFF, "case 46: text");
  await confirmIn();
  assert.strictEqual(calls.length, 1, "case 46: one call");
  callIs(calls[0], ["automation", "turn_off", { entity_id: HEAT_A }, undefined, false], "case 46 turn_off");
  assert(!calls.some((y) => y[1] === "turn_on"), "case 46: no turn_on");
  x.remove();
  // ---- Case 47: the turn-off fails ----
  for (const [err, want] of [[{}, "Couldn't turn Auto heat off. Auto cool stays off."], [new Error("Boom"), "Boom Auto cool stays off."]]) {
    reset();
    behave = "reject";
    rejectWith = err;
    x = mount(exclusive());
    pills(x)[1].click();
    await flush();
    await confirmIn();
    assert.strictEqual(calls.length, 1, `case 47: stops after the failed turn-off (${want})`);
    callIs(calls[0], ["automation", "turn_off", { entity_id: HEAT_A }, undefined, false], "case 47 turn_off");
    eq(notes(x), [want], "case 47: toast");
    x.remove();
  }
  // ---- Case 48: the turn-on fails after the turn-off ----
  reset();
  behave = (a) => (a[1] === "turn_on" ? Promise.reject({}) : Promise.resolve());
  x = mount(exclusive());
  pills(x)[1].click();
  await flush();
  await confirmIn();
  await flush();
  assert.strictEqual(calls.length, 2, "case 48: two calls");
  callIs(calls[0], ["automation", "turn_off", { entity_id: HEAT_A }, undefined, false], "case 48 turn_off");
  callIs(calls[1], ["automation", "turn_on", { entity_id: COOL_A }, undefined, false], "case 48 turn_on");
  eq(notes(x), ["Couldn't turn Auto cool on. Auto heat is now off."], "case 48: toast");
  x.remove();
  // ---- Case 49: option absent ----
  reset();
  x = mount(CFG);
  pills(x)[1].click();
  await flush();
  assert.strictEqual(dlgText(), CONFIRM_ON_C, "case 49: text unchanged");
  await confirmIn();
  assert.strictEqual(calls.length, 1, "case 49: one call");
  callIs(calls[0], ["automation", "turn_on", { entity_id: COOL_A }, undefined, false], "case 49 turn_on only");
  x.remove();
  // ---- Case 50: default confirm_on plus the sentence ----
  reset();
  const c50 = exclusive();
  c50.automations.forEach((y) => delete y.confirm_on);
  x = mount(c50);
  pills(x)[1].click();
  await flush();
  assert.strictEqual(dlgText(), "Auto cool runs again. Auto heat is switched off.", "case 50: text");
  dialog().shadowRoot.querySelector(".dismiss").click();
  await flush();
  assert.strictEqual(calls.length, 0, "case 50: cancelled");
  x.remove();
  // ---- Case 51: three automations ----
  const three = exclusive();
  three.automations.push({ entity: "input_boolean.auto_dry", name: "Auto dry" });
  reset();
  x = mount(three, { [HEAT_A]: "off", [COOL_A]: "on", "input_boolean.auto_dry": "on" });
  pills(x)[0].click();
  await flush();
  assert(dlgText().endsWith(" Auto cool and Auto dry are switched off."), "case 51: text: " + dlgText());
  assert.strictEqual(dlgText(), CONFIRM_ON_H + " Auto cool and Auto dry are switched off.", "case 51: full text");
  await confirmIn();
  await flush();
  assert.strictEqual(calls.length, 3, "case 51: three calls");
  callIs(calls[0], ["automation", "turn_off", { entity_id: COOL_A }, undefined, false], "case 51 off cool");
  callIs(calls[1], ["input_boolean", "turn_off", { entity_id: "input_boolean.auto_dry" }, undefined, false], "case 51 off dry");
  callIs(calls[2], ["automation", "turn_on", { entity_id: HEAT_A }, undefined, false], "case 51 on heat");
  x.remove();
  reset();
  x = mount(three, { [HEAT_A]: "off", [COOL_A]: "on", "input_boolean.auto_dry": "unavailable" });
  pills(x)[0].click();
  await flush();
  assert.strictEqual(dlgText(), CONFIRM_ON_H + " Auto cool is switched off.", "case 51: unavailable other not named");
  await confirmIn();
  await flush();
  assert.strictEqual(calls.length, 2, "case 51: unavailable other not called");
  callIs(calls[0], ["automation", "turn_off", { entity_id: COOL_A }, undefined, false], "case 51 off cool only");
  callIs(calls[1], ["automation", "turn_on", { entity_id: HEAT_A }, undefined, false], "case 51 on heat after");
  x.remove();
  // ---- Case 52: clash with links ----
  x = mount(exclusive(), { [COOL_A]: "on" });
  assert.strictEqual(sc(x), "Auto heat and Auto cool both on", "case 52: clash text");
  assert(q(x, ".sc").classList.contains("bad"), "case 52: .sc.bad");
  assert.strictEqual(lk(x), LINKS_UP, "case 52: links line kept");
  assert(!q(x, ".lk").hidden, "case 52: .lk shown");
  for (const [i, name] of [[0, "Auto heat"], [1, "Auto cool"]]) {
    const b = pills(x)[i];
    assert(b.classList.contains("on") && b.classList.contains("clash"), `case 52: ${name} .on.clash`);
    assert.strictEqual(b.getAttribute("aria-pressed"), "true", `case 52: ${name} pressed`);
    assert.strictEqual(b.querySelector("span").textContent, `${name} on`, `case 52: ${name} text`);
    assert.strictEqual(b.querySelector("ha-icon").getAttribute("icon"), "mdi:robot", `case 52: ${name} icon`);
  }
  x.remove();
  x = mount(three, { [COOL_A]: "on", "input_boolean.auto_dry": "on" });
  assert.strictEqual(sc(x), "Auto heat, Auto cool and Auto dry all on", "case 52: three on");
  assert(q(x, ".sc").classList.contains("bad"), "case 52: three on .bad");
  assert.strictEqual(qa(x, ".pill.clash").length, 3, "case 52: three clash pills");
  x.remove();
  x = mount(exclusive());
  assert(!qa(x, ".pill.clash").length && !q(x, ".sc").classList.contains("bad"), "case 52: one on → no clash");
  x.remove();
  // ---- Case 53: clash without links; option false ----
  x = mount(exclusive({ links: undefined }), { [COOL_A]: "on" });
  assert.strictEqual(sc(x), "Auto heat and Auto cool both on", "case 53: clash replaces the summary");
  assert(q(x, ".sc").classList.contains("bad"), "case 53: .bad");
  x.remove();
  x = mount(without("links"), { [COOL_A]: "on" });
  assert.strictEqual(sc(x), "Auto heat on · Auto cool on", "case 53: option false → summary");
  assert(!q(x, ".sc").classList.contains("bad"), "case 53: option false → no .bad");
  assert(!qa(x, ".pill.clash").length, "case 53: option false → no .clash");
  x.remove();
  // ---- Case 54: fixing a clash from the card ----
  reset();
  x = mount(exclusive(), { [COOL_A]: "on" });
  pills(x)[0].click();
  await flush();
  assert.strictEqual(dlgTitle(), "Turn off Auto heat", "case 54: title");
  await confirmIn();
  assert.strictEqual(calls.length, 1, "case 54: one call");
  callIs(calls[0], ["automation", "turn_off", { entity_id: HEAT_A }, undefined, false], "case 54 turn_off");
  reset();
  behave = "hold";
  tile(x, "heat:2").click();
  await flush();
  assert.strictEqual(sc(x), "Sending…", "case 54: Sending… takes over the clash");
  assert(!q(x, ".sc").classList.contains("bad"), "case 54: Sending… without .bad");
  pend.splice(0).forEach((y) => y.res());
  await flush();
  reset();
  x.remove();
  // ---- Case 55: validation ----
  throwsMsg(() => new Card().setConfig({ ...clone(CFG), automations_exclusive: "yes" }), "automations_exclusive must be true or false", "case 55: not a boolean");
  assert.doesNotThrow(() => new Card().setConfig({ ...clone(CFG), automations_exclusive: true, automations: [clone(CFG.automations[0])] }), "case 55: one automation accepted");
  assert.doesNotThrow(() => new Card().setConfig({ ...clone(CFG), automations_exclusive: false }), "case 55: false accepted");

  console.log("ALL AIRCON TESTS PASSED");
  process.exit(0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
