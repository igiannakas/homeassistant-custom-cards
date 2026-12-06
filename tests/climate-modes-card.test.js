// Behaviour test for climate-modes-card (runs the real card in jsdom). Run: npm test
const { JSDOM } = require("jsdom");
const fs = require("fs");
const path = require("path");
const assert = require("assert");
const { assertCancel } = require("./_harness");
const src = fs.readFileSync(path.join(__dirname, "..", "cards", "climate-modes-card", "climate-modes-card.js"), "utf8");
const dom = new JSDOM("<!doctype html><body></body>", { runScripts: "outside-only", pretendToBeVisual: true, url: "https://ha.local/lovelace/0" });
const { window } = dom;
window.eval(src);
assert(!window.customElements.get("climate-modes-card"), "waits for the app");
window.customElements.define("home-assistant", class extends window.HTMLElement {});
const { document } = window;
const tick = (ms = 0) => new Promise((r) => setTimeout(r, ms));
const eq = (a, b, m) => assert.strictEqual(JSON.stringify(a), JSON.stringify(b), m);
// Status lines join their parts with "&nbsp;· " (the dot stays with the part before it).
const text = (el) => el.textContent.replace(/\u00a0/g, " ");

const calls = [];
const TH = ["climate.a", "climate.b", "climate.c", "climate.d"];
function hass(presets, extra = {}) {
  const states = {};
  TH.forEach((id, i) => (states[id] = { entity_id: id, state: "heat", attributes: { preset_mode: presets[i] } }));
  for (const [k, v] of Object.entries(extra)) states[k] = { entity_id: k, state: v, attributes: {} };
  return { states, callService: async (...a) => calls.push(a) };
}
const run = (s) => ({ action: "perform-action", perform_action: s, target: {} });
const cfg = {
  title: "Heating",
  icon: "mdi:radiator",
  icon_color: "orange",
  thermostats: TH,
  modes: [
    { name: "Off", icon: "mdi:radiator-off", color: "cyan", preset: "frost_protection", tap_action: run("script.heating_mode_frost_protection") },
    { name: "Away", icon: "mdi:home-export-outline", color: "blue", preset: "away", tap_action: { action: "navigate", navigation_path: "#away-all" } },
    { name: "Night", icon: "mdi:weather-night", color: "purple", preset: "eco", tap_action: run("script.heating_mode_eco") },
    { name: "Day", icon: "mdi:weather-sunny", color: "amber", preset: "comfort", tap_action: run("script.heating_mode_comfort") },
    { name: "Boost", icon: "mdi:fire", color: "red", preset: "boost", tap_action: { action: "navigate", navigation_path: "#boost-all" } },
  ],
};

(async () => {
  await tick();
  const Card = window.customElements.get("climate-modes-card");
  assert(Card);
  assert.throws(() => new Card().setConfig({}));
  const form = JSON.stringify(Card.getConfigForm().schema);
  for (const k of ["title", "icon", "thermostats", "switch", "modes"]) assert(form.includes(`"name":"${k}"`), k);

  const card = document.createElement("climate-modes-card");
  document.body.appendChild(card);
  card.setConfig(cfg);
  card.hass = hass(Array(4).fill("frost_protection"));
  const r = card.shadowRoot;
  const modes = () => [...r.querySelectorAll(".mode")];
  eq(modes().map((m) => m.querySelector(".name").textContent), ["Off", "Away", "Night", "Day", "Boost"]);
  eq(modes().map((m) => m.classList.contains("on")), [true, false, false, false, false]);
  assert.strictEqual(r.querySelector(".title").textContent, "Heating");
  assert.strictEqual(text(r.querySelector(".status")), "All rooms · Off");
  assert(modes()[0].getAttribute("style").includes("--cyan-color"));
  // The summary sits under the title (two-line label), its parts unbreakable.
  assert(r.querySelector(".label > .lt > .title + .status"), "title and summary in one text block");
  assert.strictEqual(r.querySelector(".status").innerHTML, '<span class="p">All rooms</span>&nbsp;· <span class="p">Off</span>');
  assert(!r.querySelector(".lt").classList.contains("one"));
  // icon_color set: the header icon keeps the user's colour.
  assert(r.querySelector(".label > ha-icon").style.color.includes("--orange-color"));

  // Rooms on different presets → nothing highlighted, "Mixed".
  card.hass = hass(["eco", "eco", "comfort", "eco"]);
  eq(modes().map((m) => m.classList.contains("on")), [false, false, false, false, false]);
  assert.strictEqual(text(r.querySelector(".status")), "Mixed");
  card.hass = hass(Array(4).fill("eco"));
  assert(modes()[2].classList.contains("on"));
  assert.strictEqual(text(r.querySelector(".status")), "All rooms · Night");

  // Taps: scripts run straight away; Away / Boost open their confirmation pop-ups (hash).
  const navs = [];
  window.addEventListener("location-changed", () => navs.push(window.location.hash));
  modes()[0].click();
  modes()[3].click();
  modes()[1].click();
  modes()[4].click();
  await tick();
  eq(calls.splice(0), [["script", "heating_mode_frost_protection", {}, {}], ["script", "heating_mode_comfort", {}, {}]]);
  eq(navs, ["#away-all", "#boost-all"]);

  // Entity + state modes and a label-row switch (the later cooling card).
  const cool = document.createElement("climate-modes-card");
  document.body.appendChild(cool);
  cool.setConfig({
    title: "Cooling", icon: "mdi:snowflake", icon_color: "blue", switch: "automation.ac",
    modes: [
      { name: "Off", icon: "mdi:snowflake-off", color: "grey", active: { entity: "input_number.ac", state: ["0", "0.0"] }, tap_action: run("script.ac_off") },
      { name: "Low", icon: "mdi:fan-speed-1", color: "blue", active: { entity: "input_number.ac", state: "1.0" }, tap_action: run("script.ac_low") },
    ],
  });
  cool.hass = hass(Array(4).fill("eco"), { "input_number.ac": "1.0", "automation.ac": "on" });
  const cr = cool.shadowRoot;
  eq([...cr.querySelectorAll(".mode")].map((m) => m.classList.contains("on")), [false, true]);
  assert(cr.querySelector(".switch").classList.contains("on"));
  assert(cr.querySelector(".switch").getAttribute("style").includes("--teal-color"), "a switch is teal unless switch_color is set");
  // No thermostats: the summary is just the active mode's name.
  assert.strictEqual(text(cr.querySelector(".status")), "Low");
  assert.strictEqual(cr.querySelector(".switch .swl").textContent, "Automatic");
  cr.querySelector(".switch").click();
  await tick();
  eq(calls.pop(), ["homeassistant", "turn_off", { entity_id: "automation.ac" }]);

  // Heating with a summer-mode switch: status and switch side by side; tap opens the pop-up.
  const h2 = document.createElement("climate-modes-card");
  document.body.appendChild(h2);
  h2.setConfig({ ...cfg, switch: "input_boolean.summer", switch_name: "Summer", switch_color: "amber",
    switch_tap_action: { action: "navigate", navigation_path: "#summer-mode" } });
  h2.hass = hass(Array(4).fill("frost_protection"), { "input_boolean.summer": "on" });
  const hr = h2.shadowRoot;
  assert.strictEqual(text(hr.querySelector(".status")), "All rooms · Off");
  assert.strictEqual(hr.querySelector(".switch .swl").textContent, "Summer");
  assert(hr.querySelector(".switch").classList.contains("on"));
  hr.querySelector(".switch").click();
  await tick();
  assert.strictEqual(navs.pop(), "#summer-mode");
  assert.strictEqual(calls.length, 0, "no direct toggle when a tap action is set");

  // A failing service shows a toast instead of throwing.
  let toast = null;
  card.addEventListener("hass-notification", (e) => (toast = e.detail.message));
  card.hass = { ...hass(Array(4).fill("eco")), callService: async () => { throw new Error("Summer mode is on"); } };
  modes()[2].click();
  await tick();
  assert.strictEqual(toast, "Summer mode is on");

  // Built-in confirmation: a dialog in the card's own look, texts rendered as templates,
  // cancel does nothing, confirm runs the action. No pop-up card needed.
  calls.length = 0;
  const rendered = [];
  const conn = { subscribeMessage: (cb, msg) => { rendered.push(msg.template); setTimeout(() => cb({ result: msg.template.replace(/\{\{\s*'([^']*)'\s*\}\}/g, "$1").replace(/\{\{.*?\}\}/g, "21") }), 0); return Promise.resolve(() => {}); } };
  const cc = document.createElement("climate-modes-card");
  document.body.appendChild(cc);
  cc.setConfig({ ...cfg, modes: [
    { name: "Boost", icon: "mdi:fire", color: "red", preset: "boost",
      tap_action: { ...run("script.heating_mode_boost"), confirmation: { title: "Boost heating", subject: "All rooms", text: "Every room heats to {{ x }} °C for 30 minutes." } } },
    { name: "Day", icon: "mdi:weather-sunny", color: "amber", preset: "comfort", tap_action: { ...run("script.heating_mode_comfort"), confirmation: true } },
  ], switch: "input_boolean.summer", switch_name: "Summer", switch_color: "amber",
    switch_tap_action: { action: "toggle", confirmation: { title: "{{ 'Turn off' }} summer mode", text: "Locks every thermostat." } } });
  cc.hass = { ...hass(Array(4).fill("eco"), { "input_boolean.summer": "off" }), connection: conn };
  const cm = () => [...cc.shadowRoot.querySelectorAll(".mode")];
  cm()[0].click();
  await tick(); await tick();
  let dlg = document.querySelector("cmc-confirm-dialog");
  assert(dlg, "asks first");
  const dt = dlg.shadowRoot.textContent;
  assert(dt.includes("Boost heating") && dt.includes("Every room heats to 21 °C"), dt);
  // Reference layout: one glyph, the text under the title, a rule above the buttons; the old
  // subject line (and its second glyph) is gone – with a text, the subject isn't shown at all.
  const ds = dlg.shadowRoot;
  assert.strictEqual(assertCancel(ds, "mode dialog"), ds.querySelector(".cancel"), "Cancel is the way out");
  assert(!dt.includes("All rooms"), "no subject line");
  assert(!ds.querySelector(".body, .primary, .secondary"));
  assert.strictEqual(ds.querySelectorAll(".dialog > .row").length, 1);
  assert.strictEqual(ds.querySelectorAll(".row .glyph ha-icon").length, 1, "no second glyph");
  assert.strictEqual(ds.querySelector(".text").textContent, "Every room heats to 21 °C for 30 minutes.");
  const dcss = ds.querySelector("style").textContent;
  assert(/\.buttons \{[^}]*border-top: 1px solid/.test(dcss) && !/17px/.test(dcss));
  assert(dlg.shadowRoot.querySelector(".confirm").getAttribute("style").includes("--red-color"));
  assert.strictEqual(rendered.length, 1, "only template strings go to the server");
  dlg.shadowRoot.querySelector(".cancel").click();
  await tick();
  assert(!document.querySelector("cmc-confirm-dialog"));
  assert.strictEqual(calls.length, 0, "cancel runs nothing");
  cm()[0].click();
  await tick(); await tick();
  cm()[0].click(); // a second tap while asking opens no second dialog
  await tick(); await tick();
  assert.strictEqual(document.querySelectorAll("cmc-confirm-dialog").length, 1);
  document.querySelector("cmc-confirm-dialog").shadowRoot.querySelector(".confirm").click();
  await tick();
  eq(calls.pop(), ["script", "heating_mode_boost", {}, {}]);
  // confirmation: true uses the tile's name.
  cm()[1].click();
  await tick(); await tick();
  dlg = document.querySelector("cmc-confirm-dialog");
  assert.strictEqual(dlg.shadowRoot.querySelector(".title").textContent, "Day");
  assert(!dlg.shadowRoot.querySelector(".text"), "confirmation: true → no text line");
  window.dispatchEvent(new window.KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
  document.dispatchEvent(new window.KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
  await tick();
  assert(!document.querySelector("cmc-confirm-dialog"), "Escape cancels");
  assert.strictEqual(calls.length, 0);
  // The switch asks too, then toggles its own entity.
  cc.shadowRoot.querySelector(".switch").click();
  await tick(); await tick();
  dlg = document.querySelector("cmc-confirm-dialog");
  assert.strictEqual(dlg.shadowRoot.querySelector(".title").textContent, "Turn off summer mode");
  assert(dlg.shadowRoot.querySelector(".confirm").getAttribute("style").includes("--amber-color"));
  dlg.shadowRoot.querySelector(".confirm").click();
  await tick();
  eq(calls.pop(), ["homeassistant", "toggle", { entity_id: "input_boolean.summer" }]);

  // status: activity – the label row says what the heating is doing, and the icon follows.
  const ac = document.createElement("climate-modes-card");
  document.body.appendChild(ac);
  ac.setConfig({ ...cfg, title: "Heating controls", status: "activity", switch: "input_boolean.summer", switch_name: "Summer",
    lock: { entity: "input_boolean.summer", text: "Summer · heating locked", icon: "mdi:weather-sunny", color: "amber" },
    names: { "climate.d": "Study" } });
  const th = (actions, summer = "off") => {
    const h = hass(Array(4).fill("comfort"), { "input_boolean.summer": summer });
    TH.forEach((id, i) => { h.states[id].attributes.hvac_action = actions[i]; h.states[id].attributes.friendly_name = ["Living Room Thermostat", "Master Bedroom Thermostat", "Second Bedroom Thermostat", "Study Thermostat"][i]; });
    return h;
  };
  ac.hass = th(["heating", "idle", "idle", "heating"]);
  const ar = ac.shadowRoot;
  const icon = () => ar.querySelector(".label > ha-icon");
  assert.strictEqual(ar.querySelector(".title").textContent, "Heating controls");
  assert.strictEqual(text(ar.querySelector(".status")), "Heating · Living Room, Study", "friendly names without 'Thermostat'; names override");
  assert.strictEqual(ar.querySelector(".status").innerHTML, '<span class="p">Heating</span>&nbsp;· <span class="p">Living Room</span>, <span class="p">Study</span>');
  assert.strictEqual(icon().getAttribute("icon"), "mdi:radiator");
  assert(icon().style.color.includes("--orange-color"), icon().style.color);
  assert(ar.querySelector(".modes .mode.on"), "the tiles still show the mode");
  const keep = ar.querySelector(".status");
  ac.hass = th(["idle", "idle", "idle", "idle"]);
  assert.strictEqual(ar.querySelector(".status"), keep, "updated in place");
  assert.strictEqual(keep.textContent, "Idle");
  assert(icon().style.color.includes("--grey-color"));
  ac.hass = th(["heating", "idle", "idle", "idle"], "on");
  assert.strictEqual(text(keep), "Summer · heating locked", "the lock wins");
  assert.strictEqual(icon().getAttribute("icon"), "mdi:weather-sunny");
  assert(icon().style.color.includes("--amber-color"));
  ac.hass = th(["heating", "idle", "idle", "idle"]);
  assert.strictEqual(icon().getAttribute("icon"), "mdi:radiator", "icon comes back");
  assert.strictEqual(text(keep), "Heating · Living Room");

  // A flag tile (active: {attribute, state}) glows on its own, next to the active mode.
  const fc = document.createElement("climate-modes-card");
  document.body.appendChild(fc);
  fc.setConfig({ ...cfg, modes: [...cfg.modes, { name: "Schedule", icon: "mdi:calendar-sync", color: "green",
    active: { attribute: "schedule_override_active", state: [false] }, tap_action: run("script.resume") }] });
  const fh = (override) => { const h = hass(Array(4).fill("comfort")); TH.forEach((id, i) => (h.states[id].attributes.schedule_override_active = override[i])); return h; };
  fc.hass = fh([false, false, false, false]);
  const on = () => [...fc.shadowRoot.querySelectorAll(".mode")].filter((b) => b.classList.contains("on")).map((b) => b.textContent.trim());
  eq(on(), ["Day", "Schedule"], "following the schedule: the mode and the flag both glow");
  fc.hass = fh([false, true, false, false]);
  eq(on(), ["Day"], "one room overridden: the flag goes out");
  assert.strictEqual(text(fc.shadowRoot.querySelector(".status")), "All rooms · Day", "the flag never becomes the mode");
  fc.setConfig({ ...fc._config, lock: { entity: "input_boolean.summer" } });
  const lh = fh([false, false, false, false]); lh.states["input_boolean.summer"] = { state: "on", attributes: {} };
  fc.hass = lh;
  eq(on(), ["Day"], "no schedule flag while summer mode locks the rooms");

  // icon_tap_action: the label icon becomes a tap target (filled circle) and navigates.
  const ic = document.createElement("climate-modes-card");
  document.body.appendChild(ic);
  ic.setConfig({ ...cfg, icon_tap_action: { action: "navigate", navigation_path: "/lovelace/climate" } });
  ic.hass = hass(Array(4).fill("eco"));
  const ti = ic.shadowRoot.querySelector(".label > ha-icon");
  assert(ti.classList.contains("tap") && ti.getAttribute("role") === "button");
  ti.click();
  await tick();
  navs.pop();
  assert.strictEqual(window.location.pathname, "/lovelace/climate");
  assert(!card.shadowRoot.querySelector(".label > ha-icon.tap"), "no tap target without icon_tap_action");
  // header_tap_action: title and status open it too; the switch keeps its own job.
  const hc2 = document.createElement("climate-modes-card");
  document.body.appendChild(hc2);
  hc2.setConfig({ ...cfg, status: "activity", switch: "input_boolean.summer", header_tap_action: { action: "navigate", navigation_path: "/lovelace/heat" } });
  hc2.hass = hass(Array(4).fill("eco"), { "input_boolean.summer": "off" });
  for (const sel of [".title", ".status", ".label > ha-icon"]) {
    window.history.replaceState(null, "", "/lovelace/0");
    hc2.shadowRoot.querySelector(sel).click();
    await tick();
    assert.strictEqual(window.location.pathname, "/lovelace/heat", sel);
  }
  calls.length = 0;
  window.history.replaceState(null, "", "/lovelace/0");
  hc2.shadowRoot.querySelector(".switch").click();
  await tick();
  assert.strictEqual(window.location.pathname, "/lovelace/0", "the switch does not navigate");
  eq(calls.pop(), ["homeassistant", "turn_on", { entity_id: "input_boolean.summer" }]);

  // Colours (design tokens → Colours). Without icon_color the header icon takes the active
  // mode's colour; with no state colour it would be grey, but a tappable header icon (a tinted
  // circle) is never grey – it shows teal.
  const dc = document.createElement("climate-modes-card");
  document.body.appendChild(dc);
  const { icon_color, ...noColour } = cfg;
  dc.setConfig({ ...noColour, modes: [...cfg.modes.slice(0, 4).map((m, i) => (i === 0 ? { ...m, color: "grey" } : m)),
    { name: "Plain", icon: "mdi:help", preset: "plain", tap_action: { ...run("script.plain"), confirmation: { subject: "All rooms" } } }],
    header_tap_action: { action: "navigate", navigation_path: "/lovelace/heat", confirmation: true } });
  dc.hass = hass(Array(4).fill("eco"));
  const dr = dc.shadowRoot;
  const head = () => dr.querySelector(".label > ha-icon").style.color;
  assert(head().includes("--purple-color"), "the active mode's colour: " + head());
  dc.hass = hass(["eco", "away", "eco", "eco"]);
  assert(head().includes("--teal-color"), "mixed → teal (a tap target is never grey)");
  dc.hass = hass(Array(4).fill("frost_protection"));
  assert(head().includes("--teal-color"), "Off (grey) → teal on a tappable header");
  // A tile with no colour of its own glows teal when it is the mode ("what you picked" – grey
  // wouldn't show), the header is teal, and it asks in teal; its old subject stands in for
  // the missing text.
  dc.hass = hass(Array(4).fill("plain"));
  const plain = dr.querySelectorAll(".mode")[4];
  assert(plain.getAttribute("style").includes("--teal-color") && plain.classList.contains("on"));
  assert(head().includes("--teal-color"));
  plain.click();
  await tick(); await tick();
  dlg = document.querySelector("cmc-confirm-dialog");
  assert(dlg.shadowRoot.querySelector(".confirm").getAttribute("style").includes("--teal-color"), "uncoloured tile → teal dialog");
  assert.strictEqual(dlg.shadowRoot.querySelector(".text").textContent, "All rooms", "subject is the text when there is none");
  dlg.shadowRoot.querySelector(".cancel").click();
  await tick();
  // A grey tile (Off) asks in teal too: a filled grey button would look disabled.
  const grey = document.createElement("climate-modes-card");
  document.body.appendChild(grey);
  grey.setConfig({ ...cfg, modes: [{ name: "Away", icon: "mdi:home-export-outline", color: "grey", preset: "away",
    tap_action: { ...run("script.away"), confirmation: { title: "Away mode", text: "Every room drops to its away temperature." } } }] });
  grey.hass = hass(Array(4).fill("away"));
  assert(grey.shadowRoot.querySelector(".mode").getAttribute("style").includes("--teal-color"), "a grey mode glows teal when active");
  grey.shadowRoot.querySelector(".mode").click();
  await tick(); await tick();
  dlg = document.querySelector("cmc-confirm-dialog");
  assert(dlg.shadowRoot.querySelector(".confirm").getAttribute("style").includes("--teal-color"), "grey tile → teal dialog");
  dlg.shadowRoot.querySelector(".cancel").click();
  await tick();
  // The header's dialog takes the header icon's colour; while it is grey, teal.
  dc.hass = hass(Array(4).fill("eco"));
  dr.querySelector(".label > ha-icon").click();
  await tick(); await tick();
  dlg = document.querySelector("cmc-confirm-dialog");
  assert(dlg.shadowRoot.querySelector(".confirm").getAttribute("style").includes("--purple-color"), "header dialog = header icon colour");
  dlg.shadowRoot.querySelector(".cancel").click();
  await tick();
  dc.hass = hass(["eco", "away", "eco", "eco"]);
  dr.querySelector(".label .title").click();
  await tick(); await tick();
  dlg = document.querySelector("cmc-confirm-dialog");
  assert(dlg.shadowRoot.querySelector(".confirm").getAttribute("style").includes("--teal-color"), "grey header → teal dialog");
  dlg.shadowRoot.querySelector(".cancel").click();
  await tick();
  // A lock without its own colour is grey (an off state, not a warning).
  const lc = document.createElement("climate-modes-card");
  document.body.appendChild(lc);
  lc.setConfig({ ...cfg, status: "activity", lock: { entity: "input_boolean.summer", text: "Summer · heating locked" } });
  lc.hass = hass(Array(4).fill("eco"), { "input_boolean.summer": "on" });
  assert(lc.shadowRoot.querySelector(".label > ha-icon").style.color.includes("--grey-color"), "lock default grey");
  assert.strictEqual(lc.shadowRoot.querySelector(".status").innerHTML, '<span class="p">Summer</span>&nbsp;· <span class="p">heating locked</span>');
  // No summary → the title alone, 1px low to centre on the icon.
  const one = document.createElement("climate-modes-card");
  document.body.appendChild(one);
  one.setConfig({ title: "Cooling", icon: "mdi:snowflake", modes: [{ name: "Off", active: { entity: "input_number.ac", state: "0" } }] });
  one.hass = hass([], { "input_number.ac": "2" });
  assert(one.shadowRoot.querySelector(".lt").classList.contains("one"));
  assert.strictEqual(one.shadowRoot.querySelector(".status").textContent, "");

  // Failures: Home Assistant's message (above), else "Couldn't <what you tried>." with names.
  const toasts = [];
  card.addEventListener("hass-notification", (e) => toasts.push(e.detail.message));
  card.hass = { ...hass(Array(4).fill("eco")), callService: async () => { throw {}; } };
  modes()[2].click();
  await tick();
  const sc = document.createElement("climate-modes-card");
  document.body.appendChild(sc);
  sc.setConfig({ ...cfg, switch: "input_boolean.summer", switch_name: "Summer" });
  sc.addEventListener("hass-notification", (e) => toasts.push(e.detail.message));
  const sh = hass(Array(4).fill("eco"), { "input_boolean.summer": "on" });
  sh.states["input_boolean.summer"].attributes.friendly_name = "Summer mode";
  sc.hass = { ...sh, callService: async () => { throw {}; } };
  sc.shadowRoot.querySelector(".switch").click();
  await tick();
  eq(toasts, ["Couldn't switch to Night.", "Couldn't turn Summer mode off."]);

  // Mode tiles: names never cut and never below 12px. One row at equal widths while every tile
  // fits; else one row with the tight phone spacing (6px sides) if every tile fits at its own
  // width; else even, balanced rows; a name wraps only when it is wider than the whole card.
  // jsdom has no layout, so the measurements are given here (name widths: one for all, or one each).
  // Result: [columns (0 = one flex row), names wrap, tight spacing].
  const def = (el, k, v) => Object.defineProperty(el, k, { value: v, configurable: true });
  const fr = fc.shadowRoot;
  const fitAt = (W, nameW = 50) => {
    const box = fr.querySelector(".modes");
    def(box, "clientWidth", W);
    box.querySelectorAll(".name").forEach((n, i) => def(n, "scrollWidth", Array.isArray(nameW) ? nameW[i] : nameW));
    fc._fitModes();
    return [box.classList.contains("fit") ? Number(box.style.getPropertyValue("--cols")) : 0, box.classList.contains("wrap"),
      box.classList.contains("tight")];
  };
  // Six tiles, 50px names → 70px each (roomy), 62px (tight).
  eq(fitAt(500), [0, false, false], "all six fit: one flex row, roomy");
  eq(fitAt(400), [3, false, false], "five would fit: 3 + 3, not 5 + 1");
  eq(fitAt(300), [3, false, false], "three per row");
  eq(fitAt(200), [2, false, false]);
  eq(fitAt(60), [1, true, false], "one column; only then does a name wrap");
  eq(fitAt(64), [1, false, true], "one column: tight sides when that keeps the name whole");
  eq(fitAt(460, 60), [3, false, false], "longer names → fewer per row");
  eq(fitAt(500, 60), [0, false, true], "equal widths don't fit, but every tile does at its own width: one tight row");
  // The heating card's own names (Off, Away, Night, Day, Boost, Schedule; 12px / 500): roomy, equal
  // widths need 6 × 70.75 + 40 = 464.5px; tight, each its own: 5 × 48 + 62.75 + 40 = 342.75px.
  const heat = [19.25, 31.5, 32.25, 24, 33.25, 50.75];
  eq(fitAt(401.3, heat), [0, false, true], "iPhone 17 Pro Max (440pt screen): one row");
  eq(fitAt(342.75, heat), [0, false, true], "fits exactly");
  eq(fitAt(342.7, heat), [3, false, false], "a fraction over: 3 + 3 (no slack, no rounding)");
  eq(fitAt(500, heat), [0, false, false], "wider again: roomy, equal widths, tight dropped");
  // The real layout has the last word: if the flex row wrapped after all, balanced rows.
  const tiles = fr.querySelectorAll(".mode");
  def(tiles[tiles.length - 1], "offsetTop", 80);
  eq(fitAt(401.3, heat), [3, false, false], "layout disagreed: 3 + 3, tight dropped");
  delete tiles[tiles.length - 1].offsetTop;
  eq(fitAt(401.3, heat), [0, false, true]);
  const css = fr.querySelector("style").textContent;
  assert(/\.modes\.tight \.mode \{ padding: 11px 6px; \}/.test(css), "tight phone spacing: 6px sides");
  assert(!/text-overflow:\s*ellipsis|line-clamp/.test(css), "no clipped text");
  assert(!/font-size: (1[01]|11\.5)px|@container/.test(css), "names never shrink below 12px");
  assert(/\.modes \{ display: flex; flex-wrap: wrap; gap: 8px; \}/.test(css) && /\.mode \{[^}]*flex: 1 1 0; min-width: max-content;/.test(css), "CSS default: a flex row that wraps");
  assert(/\.mode \{[^}]*padding: 11px 10px;/.test(css), "tile padding 11px 10px");
  assert(/\.mode\.on \{ background: color-mix\(in srgb, var\(--c\) 10%, transparent\)/.test(css), "active tint 10%");
  assert(/\.status \.p \{ white-space: nowrap; \}/.test(css));

  // Boiler line (optional `boiler`): what the boiler is doing, under the label row.
  {
    const B = { entity: "sensor.boiler_status", calling: "sensor.boiler_calling", flow: "sensor.boiler_flow_temperature",
      return: "sensor.boiler_return_temperature", short_cycling: "binary_sensor.boiler_short_cycling" };
    const fresh = new Date(Date.now() - 60000).toISOString();
    const bh = ({ status, calling = "None", flow = "65.04", ret = "56.6", sc = "off", actions = ["idle", "idle", "idle", "idle"], updated = fresh, summer = "off" }) => {
      const h = th(actions, summer);
      const put = (id, state, extra = {}) => (h.states[id] = { entity_id: id, state, attributes: {}, last_updated: updated, last_changed: updated, ...extra });
      if (status !== undefined) put(B.entity, status);
      put(B.calling, calling);
      put(B.flow, flow);
      put(B.return, ret);
      put(B.short_cycling, sc);
      return h;
    };
    const live = { ...cfg, title: "Heating controls", status: "activity", switch: "input_boolean.summer", switch_name: "Summer",
      lock: { entity: "input_boolean.summer", text: "Summer · heating locked", icon: "mdi:weather-sunny" }, boiler: B };

    // No boiler config: the card exactly as before – no line, the label row keeps its 8px.
    assert(!ar.querySelector(".boiler"), "no boiler line without boiler config");
    assert(!ar.querySelector(".label").classList.contains("with-boiler"));
    const bcss = ar.querySelector("style").textContent;
    assert(/\.label \{ display: flex; align-items: center; gap: 10px; min-height: 40px; padding: 0 0 8px; \}/.test(bcss), "label row unchanged");
    assert(/\.label\.with-boiler \{ padding-bottom: 0; \}/.test(bcss));
    assert(/\.boiler \{ display: block; margin-top: -2px; padding: 0 0 8px 46px; font-size: 12px; line-height: 16px; letter-spacing: \.4px;/.test(bcss),
      "the boiler line: 12px secondary text on the title's line (36 + 10px), 8px above the tiles");
    assert(/\.boiler \.p \{ white-space: nowrap; \}/.test(bcss), "parts stay whole");

    const bc = document.createElement("climate-modes-card");
    document.body.appendChild(bc);
    bc.addEventListener("hass-more-info", (e) => calls.push(["more-info", e.detail.entityId]));
    bc.setConfig(live);
    bc.hass = bh({ status: "idle" });
    const br = bc.shadowRoot;
    const line = () => br.querySelector(".boiler");
    // What is on screen: hidden parts (and the dot that goes with them) left out.
    const shownText = (n) => (n.nodeType === 3 ? n.textContent : n.hidden ? "" : [...n.childNodes].map(shownText).join(""));
    const said = () => shownText(line()).replace(/\u00a0/g, " ").replace(/\s+/g, " ").trim();
    const visible = () => [...line().querySelectorAll(".o")].filter((o) => !o.hidden).map((o) => o.className.replace("o ", ""));

    // Firing on hot water, no room heating: flow → return, rounded, both their own sensors.
    bc.hass = bh({ status: "firing", calling: "Hot water" });
    assert(br.querySelector(".label").classList.contains("with-boiler"));
    assert.strictEqual(line().previousElementSibling, br.querySelector(".label"), "right under the label row");
    assert.strictEqual(line().nextElementSibling, br.querySelector(".modes"), "above the tiles");
    assert.strictEqual(text(br.querySelector(".status")), "Idle");
    assert.strictEqual(said(), "Boiler firing · Hot water · 65° → 57°");
    eq(visible(), ["bcl", "bt"]);
    const st = line().querySelector(".bs .bv");
    assert(st.style.color.includes("--orange-color"), "firing is heat at work: orange text");
    assert.strictEqual(line().dataset.state, "firing");

    // Firing for one room the label row already names: not said twice.
    bc.hass = bh({ status: "firing", calling: "Living Room", actions: ["heating", "idle", "idle", "idle"] });
    assert.strictEqual(text(br.querySelector(".status")), "Heating · Living Room");
    assert.strictEqual(said(), "Boiler firing · 65° → 57°", "Living Room is already in the label row");
    // …but a zone the label row doesn't name (Tado's view, e.g. the hall) and hot water are.
    bc.hass = bh({ status: "firing", calling: "Hot water, Living Room, Hall", actions: ["heating", "idle", "idle", "idle"] });
    assert.strictEqual(said(), "Boiler firing · Hot water, Hall · 65° → 57°");
    assert.strictEqual(line().querySelector(".bcl .bv").innerHTML, '<span class="n">Hot water</span>, <span class="n">Hall</span>', "names stay whole, wrap between them");

    // Paused while short cycling: the interesting case – the room heats, the burner waits.
    const keepSt = line().querySelector(".bs .bv");
    const keepFlow = line().querySelector('[data-k="flow"]');
    bc.hass = bh({ status: "paused", calling: "Hot water, Living Room", sc: "on", flow: "66.2", ret: "64.4", actions: ["heating", "idle", "idle", "idle"] });
    assert.strictEqual(said(), "Boiler paused · short cycling · Hot water · 66° → 64°");
    assert.strictEqual(line().querySelector(".bs .bv"), keepSt, "updated in place");
    assert.strictEqual(line().querySelector('[data-k="flow"]'), keepFlow, "the temperature taps stay on the same node");
    assert.strictEqual(keepSt.style.color, "", "paused is quiet: no colour of its own");
    assert(/\.boiler \.sc \{ color: color-mix\(in srgb, var\(--amber-color, #ffc107\) 70%, var\(--primary-text-color\)\); \}/.test(bcss),
      "short cycling is an early warning (amber), not red");
    assert(!/\.boiler[^}]*--red-color/.test(bcss), "nothing red on the boiler line");

    // Starting: something calls, the burner hasn't lit yet – no temperatures (no water moving).
    bc.hass = bh({ status: "starting", calling: "Hot water" });
    assert.strictEqual(said(), "Boiler starting · Hot water");
    // Idle: nothing else to say; short cycling and calling never shown while idle.
    bc.hass = bh({ status: "idle", calling: "Living Room", sc: "on" });
    assert.strictEqual(said(), "Boiler idle");
    eq(visible(), []);

    // Unavailable sensors degrade quietly.
    bc.hass = bh({ status: "unavailable", calling: "unavailable", flow: "unavailable", ret: "unavailable", sc: "unavailable" });
    assert.strictEqual(said(), "Boiler sensor offline");
    assert.strictEqual(line().dataset.state, "offline");
    bc.hass = bh({ status: undefined });
    assert.strictEqual(said(), "Boiler sensor offline", "missing entity");
    bc.hass = bh({ status: "firing", calling: "unknown", flow: "unavailable", ret: "57.2" });
    assert.strictEqual(said(), "Boiler firing · – → 57°", "one temperature missing: a dash");
    bc.hass = bh({ status: "paused", flow: "unknown", ret: "unavailable" });
    assert.strictEqual(said(), "Boiler paused", "no temperatures at all: left out");
    // A plain on/off sensor works too.
    bc.hass = bh({ status: "on", calling: "Hot water" });
    assert.strictEqual(said(), "Boiler firing · Hot water · 65° → 57°");
    bc.hass = bh({ status: "off" });
    assert.strictEqual(said(), "Boiler idle");

    // Stale readings (the sensor reports on change, at least every 10 min): age only once old.
    bc.hass = bh({ status: "firing", calling: "Hot water", updated: new Date(Date.now() - 14 * 60000).toISOString() });
    assert.strictEqual(said(), "Boiler firing · Hot water · 65° → 57°", "14 min: not stale yet");
    bc.hass = bh({ status: "firing", calling: "Hot water", updated: new Date(Date.now() - 23 * 60000).toISOString() });
    assert.strictEqual(said(), "Boiler firing · Hot water · 65° → 57° · 23 min ago");
    bc.setConfig({ ...live, boiler: { ...B, stale_minutes: 30 } });
    bc.hass = bh({ status: "firing", calling: "Hot water", updated: new Date(Date.now() - 23 * 60000).toISOString() });
    assert.strictEqual(said(), "Boiler firing · Hot water · 65° → 57°", "stale_minutes moves the threshold");
    bc.setConfig(live);

    // Summer lock: the label row says so, the boiler line still says what the boiler does (hot water).
    bc.hass = bh({ status: "firing", calling: "Hot water", summer: "on" });
    assert.strictEqual(text(br.querySelector(".status")), "Summer · heating locked");
    assert.strictEqual(said(), "Boiler firing · Hot water · 65° → 57°");

    // Every value opens its own sensor.
    bc.hass = bh({ status: "paused", calling: "Hot water", sc: "on" });
    calls.length = 0;
    for (const k of ["entity", "short_cycling", "calling", "flow", "return"]) {
      const n = line().querySelector(`[data-k="${k}"]`);
      assert.strictEqual(n.tagName, "BUTTON", `${k} is a button`);
      n.click();
    }
    eq(calls.splice(0), ["sensor.boiler_status", "binary_sensor.boiler_short_cycling", "sensor.boiler_calling",
      "sensor.boiler_flow_temperature", "sensor.boiler_return_temperature"].map((id) => ["more-info", id]));
    line().click();
    eq(calls.splice(0), [], "the gaps between values do nothing");

    // With a header link, the boiler line is part of the header: plain text, one tap target.
    const hb = document.createElement("climate-modes-card");
    document.body.appendChild(hb);
    hb.addEventListener("hass-more-info", (e) => calls.push(["more-info", e.detail.entityId]));
    hb.setConfig({ ...live, header_tap_action: { action: "navigate", navigation_path: "/lovelace/climate" } });
    hb.hass = bh({ status: "firing", calling: "Hot water" });
    const hl = hb.shadowRoot.querySelector(".boiler");
    assert(hl.classList.contains("tap"));
    assert(!hl.querySelector("button"), "no buttons inside the header link");
    const before = window.location.pathname;
    hl.querySelector('[data-k="flow"]').click();
    await tick();
    assert.strictEqual(window.location.pathname, "/lovelace/climate", "the line follows the header link");
    window.history.pushState(null, "", before);
    eq(calls.splice(0), []);

    // Without a label row the line starts on the content edge.
    const nb = document.createElement("climate-modes-card");
    document.body.appendChild(nb);
    nb.setConfig({ modes: cfg.modes, thermostats: TH, boiler: B });
    nb.hass = bh({ status: "idle" });
    assert(nb.shadowRoot.querySelector(".boiler.flush"));
    assert(!nb.shadowRoot.querySelector(".label"));

    // The editor: an optional Boiler section with entity pickers.
    const bform = Card.getConfigForm();
    const sec = bform.schema.find((s) => s.name === "boiler");
    assert.strictEqual(sec.type, "expandable");
    const fields = JSON.stringify(sec.schema);
    for (const k of ["entity", "calling", "flow", "return", "short_cycling", "stale_minutes"]) assert(fields.includes(`"name":"${k}"`), k);
    for (const k of ["entity", "calling", "flow", "return", "short_cycling", "stale_minutes"]) assert(bform.computeLabel({ name: k }) !== k, `${k} labelled`);
  }

  // Hot water (optional `hot_water`, 1.7.0): the activity line also says when the cylinder heats.
  {
    const HW = { entity: "binary_sensor.roomstat_hot_water_calling" };
    const B = { entity: "sensor.boiler_status", calling: "sensor.boiler_calling", flow: "sensor.boiler_flow_temperature",
      return: "sensor.boiler_return_temperature" };
    const base = { ...cfg, title: "Heating controls", status: "activity", switch: "input_boolean.summer", switch_name: "Summer",
      lock: { entity: "input_boolean.summer", text: "Summer · heating locked", icon: "mdi:weather-sunny" } };
    const NAMES = ["Living Room Thermostat", "Master Bedroom Thermostat", "Second Bedroom Thermostat", "Study Thermostat"];
    // actions: hvac_action per thermostat; hw: [state] or undefined (entity missing).
    const world = ({ actions = ["idle", "idle", "idle", "idle"], hw, hwId = HW.entity, summer = "off", boiler = {} } = {}) => {
      const h = hass(Array(4).fill("comfort"), { "input_boolean.summer": summer });
      TH.forEach((id, i) => { h.states[id].attributes.hvac_action = actions[i]; h.states[id].attributes.friendly_name = NAMES[i]; });
      if (hw !== undefined) h.states[hwId] = { entity_id: hwId, state: hw, attributes: {} };
      const fresh = new Date(Date.now() - 60000).toISOString();
      const put = (id, v) => (h.states[id] = { entity_id: id, state: String(v), attributes: {}, last_updated: fresh });
      if (boiler.status !== undefined) put(B.entity, boiler.status);
      if (boiler.calling !== undefined) put(B.calling, boiler.calling);
      if (boiler.flow !== undefined) put(B.flow, boiler.flow);
      if (boiler.ret !== undefined) put(B.return, boiler.ret);
      return h;
    };
    const mk = (config, h) => {
      const c = document.createElement("climate-modes-card");
      document.body.appendChild(c);
      c.setConfig(config);
      c.hass = h;
      return c;
    };
    const said = (c) => text(c.shadowRoot.querySelector(".status"));
    // What is on screen of the boiler line: hidden parts (and the dot that goes with them) left out.
    const shown = (n) => (n.nodeType === 3 ? n.textContent : n.hidden ? "" : [...n.childNodes].map(shown).join(""));
    const boilerOf = (c) => shown(c.shadowRoot.querySelector(".boiler")).replace(/\u00a0/g, " ").replace(/\s+/g, " ").trim();
    const rooms = ["heating", "idle", "idle", "idle"];

    // 1. Rooms and hot water: hot water is last, in the same names part (it wraps like a room).
    const c1 = mk({ ...base, hot_water: HW }, world({ actions: ["heating", "idle", "idle", "heating"], hw: "on" }));
    assert.strictEqual(said(c1), "Heating · Living Room, Study, Hot water");
    assert.strictEqual(c1.shadowRoot.querySelector(".status").innerHTML,
      '<span class="p">Heating</span>&nbsp;· <span class="p">Living Room</span>, <span class="p">Study</span>, <span class="p">Hot water</span>');
    assert(c1.shadowRoot.querySelector(".label > ha-icon").style.color.includes("--orange-color"), "heating colour");
    assert.strictEqual(c1.shadowRoot.querySelector(".label").dataset.activity, "heating");
    // 2. Only the hot water: heating, in the heating colour; no room is named.
    const c2 = mk({ ...base, hot_water: HW }, world({ hw: "on" }));
    assert.strictEqual(said(c2), "Heating · Hot water");
    assert.strictEqual(c2.shadowRoot.querySelector(".label").dataset.activity, "heating");
    assert(c2.shadowRoot.querySelector(".label > ha-icon").style.color.includes("--orange-color"));
    assert.strictEqual(c2.shadowRoot.querySelector(".label > ha-icon").getAttribute("icon"), "mdi:radiator");
    // 3. Not heating, missing, unavailable, unknown: exactly as today.
    for (const [hw, rm, want] of [["off", rooms, "Heating · Living Room"], ["off", [], "Idle"], [undefined, [], "Idle"],
      ["unavailable", [], "Idle"], ["unknown", [], "Idle"], ["unavailable", rooms, "Heating · Living Room"], ["", [], "Idle"]]) {
      const c = mk({ ...base, hot_water: HW }, world({ actions: rm.length ? rm : undefined, hw }));
      assert.strictEqual(said(c), want, `hot water ${JSON.stringify(hw)} → ${want}`);
      assert(!/hot water/i.test(said(c)));
      c.remove();
    }
    // A hot_water block without an entity, or not an object, is no hot water and no error.
    for (const bad of [{}, { entity: "" }, { entity: 7 }, "binary_sensor.x", null, [], { name: "Cylinder", state: "on" }]) {
      const c = mk({ ...base, hot_water: bad }, world({ hw: "on" }));
      assert.strictEqual(said(c), "Idle", `ignored: ${JSON.stringify(bad)}`);
      c.remove();
    }
    // A config without hot_water, and one whose entity is missing, render byte for byte alike.
    for (const actions of [rooms, ["idle", "idle", "idle", "idle"]]) {
      const plain = mk(base, world({ actions, hw: "on" }));
      const none = mk({ ...base, hot_water: HW }, world({ actions }));
      assert.strictEqual(none.shadowRoot.innerHTML, plain.shadowRoot.innerHTML, "no hot water heating: the card is as before");
      plain.remove();
      none.remove();
    }
    const mode = mk({ ...cfg, hot_water: HW }, world({ hw: "on" }));
    const mode0 = mk(cfg, world({ hw: "on" }));
    assert.strictEqual(mode.shadowRoot.innerHTML, mode0.shadowRoot.innerHTML, "status: mode (default) ignores hot_water");
    assert.strictEqual(said(mode), "All rooms · Day");
    const modeBoiler = mk({ ...cfg, hot_water: HW, boiler: B }, world({ hw: "on", boiler: { status: "firing", calling: "Hot water", flow: 65, ret: 57 } }));
    assert.strictEqual(boilerOf(modeBoiler), "Boiler firing · Hot water · 65° → 57°", "status: mode keeps the boiler's own name");

    // Custom name, escaped; the default when blank.
    assert.strictEqual(said(mk({ ...base, hot_water: { ...HW, name: "Cylinder" } }, world({ actions: rooms, hw: "on" }))), "Heating · Living Room, Cylinder");
    assert.strictEqual(said(mk({ ...base, hot_water: { ...HW, name: "  " } }, world({ hw: "on" }))), "Heating · Hot water");
    const evil = mk({ ...base, hot_water: { ...HW, name: '<img src=x onerror="alert(1)">&"\'' } }, world({ actions: rooms, hw: "on" }));
    assert(!evil.shadowRoot.querySelector(".status img"), "a hostile name is text, not markup");
    assert.strictEqual(said(evil), `Heating · Living Room, <img src=x onerror="alert(1)">&"'`);
    assert(evil.shadowRoot.querySelector(".status").innerHTML.includes("&lt;img src=x onerror=\"alert(1)\"&gt;&amp;"));
    const evilLocked = mk({ ...base, hot_water: { ...HW, name: "<b>x</b>" } }, world({ hw: "on", summer: "on" }));
    assert(!evilLocked.shadowRoot.querySelector(".status b"), "escaped in the locked line too");

    // Custom states: one, a list, a comma list, a boolean (YAML turns a bare `on` into true), and the default.
    const heatWith = (state, hw) => said(mk({ ...base, hot_water: { ...HW, ...(state === undefined ? {} : { state }) } }, world({ hw })));
    assert.strictEqual(heatWith("heating", "heating"), "Heating · Hot water");
    assert.strictEqual(heatWith("heating", "on"), "Idle", "a custom state replaces the defaults");
    assert.strictEqual(heatWith(["firing", "pump_on"], "pump_on"), "Heating · Hot water");
    assert.strictEqual(heatWith(["firing", "pump_on"], "firing"), "Heating · Hot water");
    assert.strictEqual(heatWith(["firing", "pump_on"], "off"), "Idle");
    assert.strictEqual(heatWith("firing, pump_on", "pump_on"), "Heating · Hot water", "a comma list from the editor's text field");
    assert.strictEqual(heatWith("Firing", "FIRING"), "Heating · Hot water", "case-insensitive");
    assert.strictEqual(heatWith(true, "on"), "Heating · Hot water", "YAML `state: on` is true");
    assert.strictEqual(heatWith(false, "off"), "Heating · Hot water");
    assert.strictEqual(heatWith(undefined, "heat"), "Heating · Hot water", "default: heat (a water heater)");
    assert.strictEqual(heatWith(undefined, "heating"), "Heating · Hot water", "default: heating");
    assert.strictEqual(heatWith(undefined, "on"), "Heating · Hot water");
    assert.strictEqual(heatWith(undefined, "eco"), "Idle", "a water heater in eco is not heating");
    assert.strictEqual(heatWith([], "on"), "Heating · Hot water", "an empty list is the default");
    assert.strictEqual(heatWith("unavailable", "unavailable"), "Idle", "unavailable never counts");
    assert.strictEqual(heatWith(["unknown"], "unknown"), "Idle");

    // 4. The short form (used when the full line doesn't fit): rooms are counted, the hot water kept.
    const squeeze = (c, W = 100, scroll = 300) => {
      const status = c.shadowRoot.querySelector(".status");
      def(status, "clientWidth", W);
      def(status, "scrollWidth", scroll);
      c.hass = c._hass;
      return status;
    };
    const s1 = mk({ ...base, hot_water: HW }, world({ actions: ["heating", "idle", "idle", "heating"], hw: "on" }));
    assert.strictEqual(said(s1), "Heating · Living Room, Study, Hot water", "fits: names");
    squeeze(s1);
    assert.strictEqual(said(s1), "Heating · 2 rooms, hot water");
    const s2 = mk({ ...base, hot_water: HW }, world({ actions: rooms, hw: "on" }));
    squeeze(s2);
    assert.strictEqual(said(s2), "Heating · 1 room, hot water");
    assert.strictEqual(s2.shadowRoot.querySelector(".status").innerHTML,
      '<span class="p">Heating</span>&nbsp;· <span class="p">1 room</span>, <span class="p">hot water</span>', "the two stay separate unbreakable parts");
    const s3 = mk({ ...base, hot_water: HW }, world({ hw: "on" }));
    squeeze(s3);
    assert.strictEqual(said(s3), "Heating · Hot water", "hot water alone has no shorter form");
    const s4 = mk({ ...base, hot_water: { ...HW, name: "Cylinder" } }, world({ actions: rooms, hw: "on" }));
    squeeze(s4);
    assert.strictEqual(said(s4), "Heating · 1 room, Cylinder", "a name of your own is kept as written");
    const s5 = mk({ ...base, hot_water: HW }, world({ actions: ["heating", "heating", "idle", "idle"] }));
    squeeze(s5);
    assert.strictEqual(said(s5), "Heating · 2 rooms", "no hot water: the short form is as before");
    // The short form follows the hot water as it comes and goes while the line is tight.
    const s6 = mk({ ...base, hot_water: HW }, world({ actions: rooms, hw: "off" }));
    squeeze(s6);
    assert.strictEqual(said(s6), "Heating · 1 room");
    s6.hass = world({ actions: rooms, hw: "on" });
    assert.strictEqual(said(s6), "Heating · 1 room, hot water");
    s6.hass = world({ actions: rooms, hw: "off" });
    assert.strictEqual(said(s6), "Heating · 1 room");

    // 5. A lock: one more part; the lock's icon and colour stay.
    const lk = mk({ ...base, hot_water: HW }, world({ actions: rooms, hw: "on", summer: "on" }));
    assert.strictEqual(said(lk), "Summer · heating locked · Hot water heating");
    assert.strictEqual(lk.shadowRoot.querySelector(".status").innerHTML,
      '<span class="p">Summer</span>&nbsp;· <span class="p">heating locked</span>&nbsp;· <span class="p">Hot water heating</span>');
    assert.strictEqual(lk.shadowRoot.querySelector(".label > ha-icon").getAttribute("icon"), "mdi:weather-sunny");
    assert(lk.shadowRoot.querySelector(".label > ha-icon").style.color.includes("--grey-color"), "grey stays");
    assert.strictEqual(lk.shadowRoot.querySelector(".label").dataset.activity, "locked");
    assert.strictEqual(said(mk({ ...base, hot_water: { ...HW, name: "Cylinder" } }, world({ hw: "on", summer: "on" }))),
      "Summer · heating locked · Cylinder heating");
    assert.strictEqual(said(mk({ ...base, hot_water: HW }, world({ hw: "off", summer: "on" }))), "Summer · heating locked");
    assert.strictEqual(said(mk({ ...base, hot_water: HW }, world({ summer: "on" }))), "Summer · heating locked", "entity missing");
    assert.strictEqual(said(mk({ ...base, hot_water: HW }, world({ hw: "unavailable", summer: "on" }))), "Summer · heating locked");
    const lc2 = mk({ ...base, lock: { ...base.lock, color: "amber" }, hot_water: HW }, world({ hw: "on", summer: "on" }));
    assert(lc2.shadowRoot.querySelector(".label > ha-icon").style.color.includes("--amber-color"), "the lock's own colour stays");

    // 7. The boiler line doesn't repeat what the label row says.
    const firing = { status: "firing", flow: 65, ret: 57 };
    const b1 = mk({ ...base, hot_water: HW, boiler: B }, world({ actions: rooms, hw: "on", boiler: { ...firing, calling: "Hot water, Living Room" } }));
    assert.strictEqual(said(b1), "Heating · Living Room, Hot water");
    assert.strictEqual(boilerOf(b1), "Boiler firing · 65° → 57°", "both names are on the label row: not repeated");
    const b2 = mk({ ...base, hot_water: HW, boiler: B }, world({ hw: "on", boiler: { ...firing, calling: "Hot water" } }));
    assert.strictEqual(boilerOf(b2), "Boiler firing · 65° → 57°", "hot water only: not repeated");
    const b3 = mk({ ...base, hot_water: HW, boiler: B }, world({ actions: rooms, hw: "on", boiler: { ...firing, calling: "hot water, Living Room, Hallway" } }));
    assert.strictEqual(boilerOf(b3), "Boiler firing · Hallway · 65° → 57°", "another caller is still shown (case-insensitive match)");
    const b4 = mk({ ...base, hot_water: HW, boiler: B }, world({ hw: "on", summer: "on", boiler: { ...firing, calling: "Hot water" } }));
    assert.strictEqual(said(b4), "Summer · heating locked · Hot water heating");
    assert.strictEqual(boilerOf(b4), "Boiler firing · 65° → 57°", "locked: the label row says Hot water heating, so the line doesn't");
    const b5 = mk({ ...base, hot_water: HW, boiler: B }, world({ hw: "on", summer: "on", boiler: { ...firing, calling: "Hot water, Study" } }));
    assert.strictEqual(boilerOf(b5), "Boiler firing · Study · 65° → 57°", "locked: other callers still shown");
    const b6 = mk({ ...base, hot_water: HW, boiler: B }, world({ hw: "off", summer: "on", boiler: { ...firing, calling: "Hot water" } }));
    assert.strictEqual(boilerOf(b6), "Boiler firing · Hot water · 65° → 57°", "locked, hot water not heating on our entity: the boiler's word stays (as before)");
    const b7 = mk({ ...base, boiler: B }, world({ hw: "on", boiler: { ...firing, calling: "Hot water" } }));
    assert.strictEqual(boilerOf(b7), "Boiler firing · Hot water · 65° → 57°", "no hot_water config: as before");
    const b8 = mk({ ...base, hot_water: { ...HW, name: "Cylinder" }, boiler: B }, world({ hw: "on", boiler: { ...firing, calling: "Hot water" } }));
    assert.strictEqual(boilerOf(b8), "Boiler firing · Hot water · 65° → 57°", "a different name on the label row: the boiler's own word stays");
    // The dedupe follows the hot water as it comes and goes, in place.
    const b9 = mk({ ...base, hot_water: HW, boiler: B }, world({ hw: "off", boiler: { ...firing, calling: "Hot water" } }));
    assert.strictEqual(said(b9), "Idle");
    assert.strictEqual(boilerOf(b9), "Boiler firing · Hot water · 65° → 57°");
    b9.hass = world({ hw: "on", boiler: { ...firing, calling: "Hot water" } });
    assert.strictEqual(boilerOf(b9), "Boiler firing · 65° → 57°");
    b9.hass = world({ hw: "off", boiler: { ...firing, calling: "Hot water" } });
    assert.strictEqual(boilerOf(b9), "Boiler firing · Hot water · 65° → 57°");

    // 8. Re-render only when something changed: the hot water entity alone moves the line, in place.
    const r8 = mk({ ...base, hot_water: HW }, world({ actions: rooms, hw: "off" }));
    const st8 = r8.shadowRoot.querySelector(".status");
    let writes = 0;
    const origSet = Object.getOwnPropertyDescriptor(window.Element.prototype, "innerHTML");
    Object.defineProperty(st8, "innerHTML", { configurable: true, get() { return origSet.get.call(this); }, set(v) { writes++; origSet.set.call(this, v); } });
    r8.hass = world({ actions: rooms, hw: "off" });
    r8.hass = world({ actions: rooms, hw: "unavailable" });
    assert.strictEqual(writes, 0, "same line: not written again");
    r8.hass = world({ actions: rooms, hw: "on" });
    assert.strictEqual(writes, 1, "the hot water alone changed: one write");
    assert.strictEqual(r8.shadowRoot.querySelector(".status"), st8, "same node");
    assert.strictEqual(text(st8), "Heating · Living Room, Hot water");
    r8.hass = world({ actions: rooms, hw: "on" });
    r8.hass = world({ actions: rooms, hw: "heat" });
    assert.strictEqual(writes, 1, "another state that still means heating: nothing written");
    r8.hass = world({ actions: rooms, hw: "off" });
    assert.strictEqual(writes, 2);
    assert.strictEqual(text(st8), "Heating · Living Room");

    // 10. No new tap target: the line follows the header's action, as before.
    const t10 = mk({ ...base, hot_water: HW, header_tap_action: { action: "navigate", navigation_path: "/lovelace/heat" } }, world({ actions: rooms, hw: "on" }));
    const sl = t10.shadowRoot.querySelector(".status");
    assert(sl.classList.contains("tap"));
    assert.strictEqual(sl.querySelectorAll("button, [role=button], [data-e], a").length, 0, "the hot water part is plain text");
    const t10b = mk({ ...base, hot_water: HW }, world({ actions: rooms, hw: "on" }));
    t10b.shadowRoot.querySelector(".status").click();
    await tick();
    eq(calls.splice(0), [], "without a header action the status line does nothing");

    // 9. The editor: an optional Hot water section next to the Boiler one, with its own texts.
    const form = Card.getConfigForm();
    const names = form.schema.map((x) => x.name);
    assert.strictEqual(names.indexOf("hot_water"), names.indexOf("boiler") + 1, "right after the Boiler block");
    const hsec = form.schema.find((x) => x.name === "hot_water");
    assert.strictEqual(hsec.type, "expandable");
    assert.strictEqual(hsec.title, "Hot water (optional)");
    const flat = (sch) => sch.flatMap((x) => (x.schema ? flat(x.schema) : [x]));
    const hf = flat(hsec.schema);
    eq(hf.map((x) => x.name), ["entity", "name", "state"]);
    eq(hf[0].selector.entity.domain, ["binary_sensor", "sensor", "water_heater", "switch", "input_boolean"]);
    assert(hf[1].selector.text && hf[2].selector.text);
    for (const f of hf) {
      assert(form.computeLabel(f) !== f.name, `${f.name} labelled`);
      assert(form.computeHelper(f), `${f.name} has a helper`);
    }
    assert(/hot water/i.test(form.computeLabel(hf[0])) && !/boiler/i.test(form.computeLabel(hf[0])), "its entity is not labelled as the boiler's");
    const bsec = flat(form.schema.find((x) => x.name === "boiler").schema).find((x) => x.name === "entity");
    assert(/boiler/i.test(form.computeLabel(bsec)), "the boiler's entity keeps its own label");
    assert(/boiler/i.test(form.computeHelper(bsec)));
    // setConfig is as tolerant as for the boiler: nothing about hot_water can throw.
    for (const bad of [{}, "x", 7, null, []]) {
      const c = document.createElement("climate-modes-card");
      c.setConfig({ ...base, hot_water: bad });
    }
  }

  console.log("ALL CLIMATE-MODES TESTS PASSED");
  process.exit(0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
