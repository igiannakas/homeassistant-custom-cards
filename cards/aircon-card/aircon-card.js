/*
 * Aircon card – https://github.com/igiannakas/homeassistant-custom-cards
 *
 * An IR-controlled aircon driven by scripts, in one card. The aircon tells Home Assistant nothing
 * back: a helper (input_text, input_select or sensor) holds the text the last script wrote
 * ("23C Heating", "AC Off") and every setting is a script. So the card:
 *
 *   - shows what the helper says in words ("Aircon · Heating 23°"), the circle in the mode's
 *     colour (grey while off), and under it whether what the aircon depends on is connected
 *     ("IR blaster online · Tado online", the offline part in red, each part its own tap
 *     target) – or, without such links, what the automations are doing ("Auto heat on");
 *   - has a Heat / Cool selector that swaps the rows of setting tiles (it sends nothing); each
 *     row starts with Off, lit teal while the aircon is off;
 *   - always sends Off, whatever it believes (the remote may have been used), and sends a lit
 *     tile again when tapped (to re-sync after IR drift); nothing on it is ever disabled;
 *   - shows a tap's target at once with "Sending…", and goes back with a message if the script
 *     fails;
 *   - ends with the room's readings (each opens its more-info) and the automations as pills that
 *     ask before turning one on or off (hold a pill for its more-info). With
 *     automations_exclusive, turning one on switches the others off first, and two found on
 *     anyway turn red.
 *
 * Exact text only: a tile is lit when the helper's text equals its `state`; numbers are never
 * parsed out of the text. See cards/aircon-card/README.md for every option.
 */

const AIR_VERSION = "1.1.0";
const AIR_TAG = "aircon-card";

// A segment the user picked stays picked this long after their last tap on a segment or tile.
const PICK_MS = 120000;
// After a script finished, its target stays shown this long while the helper catches up.
const PENDING_GRACE_MS = 3000;
// A pill held this long opens its automation's more-info instead of asking.
const HOLD_MS = 500;
// Tile row geometry, shared by the CSS and the fit check so the two can't drift.
const TILE_GAP = 8;
const TILE_SIDE = 10;
const TILE_SIDE_TIGHT = 6;

const NAMED = ["red", "pink", "purple", "deep-purple", "indigo", "blue", "light-blue", "cyan", "teal", "green", "light-green",
  "lime", "yellow", "amber", "orange", "deep-orange", "brown", "grey", "blue-grey"];
const FALLBACK = { cyan: "#00bcd4", blue: "#2196f3", purple: "#9c27b0", amber: "#ffc107", red: "#f44336", orange: "#ff9800",
  teal: "#009688", green: "#4caf50", grey: "#9e9e9e", "light-blue": "#03a9f4", indigo: "#3f51b5", "deep-purple": "#673ab7" };
const color = (c) => (!c ? `var(--grey-color, #9e9e9e)` : NAMED.includes(c) ? `var(--${c}-color, ${FALLBACK[c] || "#9e9e9e"})` : c);
const GREY = color("grey");
// Teal = you can tap or pick this: the Off tile while the aircon is off, the automation pills
// that are on, and the dialogs they open (design tokens → Colours).
const TEAL = color("teal");
// Red = a call for attention: a link that is offline, automations that clash.
const RED = color("red");
const tint = (c, p) => `color-mix(in srgb, ${c} ${p}%, transparent)`;
const tx = (c, p = 70) => `color-mix(in srgb, ${c} ${p}%, var(--primary-text-color))`;
const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const num = (v) => (v === null || v === undefined || v === "" || !isFinite(Number(v)) ? null : Number(v));
const fmt = (n, d = 0) => (n === null ? "–" : n.toLocaleString("en-GB", { minimumFractionDigits: d, maximumFractionDigits: d }));
const list = (v) => (v === undefined || v === null || v === "" ? [] : Array.isArray(v) ? v : [v]);
const isEntity = (v) => typeof v === "string" && /^[a-z_]+\.\w+$/.test(v);
const isAction = (v) => typeof v === "string" && /^[a-z_]+\.\w+$/.test(v);
const LIVE = (s) => s !== undefined && s !== null && s !== "unavailable" && s !== "unknown";
const AUTO_DOMAINS = ["automation", "input_boolean", "switch"];
// A link (the IR blaster, a sensor's connection) whose state reads like one of these is offline.
const LINK_DOWN = ["unavailable", "off", "not_home", "disconnected", "offline"];
/* "A", "A and B", "A, B and C". */
const andList = (names) => (names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`);

/* An element's laid-out width in CSS px: sub-pixel (a fit check never uses the rounded
   clientWidth – a 0.1px overflow still wraps) and untouched by transforms (the card editor's
   preview is scaled). jsdom has no layout, so the tests give `fallback` instead. */
const laidOut = (el, fallback) => {
  const w = parseFloat(getComputedStyle(el).width);
  return w > 0 ? w : fallback;
};

/* A reading with its unit, in the house formats: degrees to one decimal with the bare "°"
   ("23.2°"), whole numbers for %, ppm and W ("38%"), anything else at the entity's display
   precision ("1,013 hPa"). */
function readingValue(hass, id, v, unit) {
  if (unit && unit.startsWith("°")) return `${fmt(v, 1)}°`;
  if (unit === "%") return `${fmt(v, 0)}%`;
  if (unit === "ppm" || unit === "W") return `${fmt(v, 0)} ${unit}`;
  const p = hass.entities?.[id]?.display_precision;
  const d = typeof p === "number" ? p : Number.isInteger(v) ? 0 : 1;
  return unit ? `${fmt(v, d)} ${unit}` : fmt(v, d);
}

/* ---------- Config ---------- */

/* Check the config and normalise it once: lists, ids, default names and a lookup from state
   text to the tile it means. Throws an Error that says what to set. */
function normalise(config) {
  const c = config || {};
  if (!c.entity) throw new Error("Set entity: the helper that holds the aircon's state (e.g. input_text.aircon_state)");
  if (!isEntity(c.entity)) throw new Error(`entity: "${c.entity}" is not an entity id`);

  const off = c.off && typeof c.off === "object" ? c.off : {};
  const offStates = list(off.state).map(String);
  if (!offStates.length || !off.action)
    throw new Error("Set off: { state, action } – the state text that means off and the action that sends the off command");
  if (!isAction(off.action)) throw new Error(`off: action must be domain.service, got "${off.action}"`);

  if (!Array.isArray(c.modes) || !c.modes.length) throw new Error("Add modes: a list of { name, tiles } (e.g. Heat and Cool)");
  if (c.modes.length > 4) throw new Error("At most 4 modes fit the selector");

  const modes = c.modes.map((raw, i) => {
    const m = raw && typeof raw === "object" ? raw : {};
    if (m.name === undefined || m.name === null || String(m.name).trim() === "") throw new Error(`modes[${i}]: set name (e.g. Cool)`);
    const name = String(m.name);
    const M = `modes[${i}] (${name})`;
    if (!Array.isArray(m.tiles) || !m.tiles.length) throw new Error(`${M}: add tiles – a list of { label, state, action }`);
    const tiles = m.tiles.map((rt, j) => {
      const t = rt && typeof rt === "object" ? rt : {};
      const n = j + 1;
      if (t.label === undefined || t.label === null || String(t.label) === "") throw new Error(`${M} tile ${n}: set label (e.g. "23°")`);
      const label = String(t.label);
      const hidden = t.hidden === true;
      if (!hidden && !t.action) throw new Error(`${M} tile ${n} (${label}): set action (e.g. script.aircon_heat_23c)`);
      if (t.action !== undefined && !isAction(t.action))
        throw new Error(`${M} tile ${n} (${label}): action must be domain.service, got "${t.action}"`);
      return {
        index: j, label, name: t.name !== undefined && t.name !== null && String(t.name) !== "" ? String(t.name) : label,
        icon: t.icon ? String(t.icon) : "", states: list(t.state).map(String),
        action: t.action, data: t.data, target: t.target, hidden,
      };
    });
    return {
      id: m.id !== undefined && m.id !== null && String(m.id) !== "" ? String(m.id) : name.toLowerCase(),
      name, active: m.active_name ? String(m.active_name) : name, icon: m.icon ? String(m.icon) : "",
      color: color(m.color || "teal"), tiles,
    };
  });

  const seen = new Set();
  for (const m of modes) {
    if (seen.has(m.id)) throw new Error(`Two modes share the id "${m.id}"`);
    seen.add(m.id);
  }

  // Every state text means one thing, or the card can't tell which is on.
  const owner = new Map(offStates.map((s) => [s, "Off"]));
  const byState = new Map();
  const keys = new Map();
  for (const m of modes)
    for (const t of m.tiles) {
      const key = `${m.id}:${t.index}`;
      keys.set(key, { mode: m, tile: t });
      for (const s of t.states) {
        const who = `${m.name}: ${t.name}`;
        if (owner.has(s))
          throw new Error(`"${s}" is the state of both ${owner.get(s)} and ${who} – each needs its own state text, or the card can't tell which is on`);
        owner.set(s, who);
        byState.set(s, key);
      }
    }

  const readings = list(c.readings);
  if (readings.length > 4) throw new Error("At most 4 readings");
  const rd = readings.map((r, i) => {
    const o = typeof r === "string" ? { entity: r } : r || {};
    if (!isEntity(o.entity)) throw new Error(`readings[${i}]: "${o.entity ?? ""}" is not an entity id`);
    return { entity: o.entity, name: o.name ? String(o.name) : "" };
  });

  // What the aircon depends on (the IR blaster that sends, the sensor that measures).
  const links = list(c.links);
  if (links.length > 4) throw new Error("At most 4 links");
  const lk = links.map((l, i) => {
    const o = typeof l === "string" ? { entity: l } : l || {};
    if (!isEntity(o.entity)) throw new Error(`links[${i}]: "${o.entity ?? ""}" is not an entity id`);
    return { entity: o.entity, name: o.name ? String(o.name) : "" };
  });

  const autos = list(c.automations);
  if (autos.length > 3) throw new Error("At most 3 automations");
  const ids = modes.map((m) => m.id);
  const au = autos.map((a, i) => {
    const o = typeof a === "string" ? { entity: a } : a || {};
    if (!isEntity(o.entity)) throw new Error(`automations[${i}]: "${o.entity ?? ""}" is not an entity id`);
    if (!AUTO_DOMAINS.includes(o.entity.split(".")[0])) throw new Error(`automations[${i}]: use an automation, input_boolean or switch`);
    if (o.mode !== undefined && o.mode !== null && !ids.includes(String(o.mode)))
      throw new Error(`automations[${i}]: mode "${o.mode}" is not one of the modes (${ids.join(", ")})`);
    return {
      entity: o.entity, name: o.name ? String(o.name) : "", mode: o.mode !== undefined && o.mode !== null ? String(o.mode) : null,
      confirm_on: o.confirm_on ? String(o.confirm_on) : "", confirm_off: o.confirm_off ? String(o.confirm_off) : "",
    };
  });

  if (c.automations_exclusive !== undefined && c.automations_exclusive !== null && typeof c.automations_exclusive !== "boolean")
    throw new Error("automations_exclusive must be true or false");

  return {
    entity: c.entity,
    name: c.name !== undefined && c.name !== null && String(c.name) !== "" ? String(c.name) : "Aircon",
    icon: c.icon ? String(c.icon) : "mdi:air-conditioner",
    off: { states: offStates, action: off.action, data: off.data, target: off.target, label: off.label ? String(off.label) : "Off" },
    modes, byState, keys, readings: rd, links: lk, automations: au, exclusive: c.automations_exclusive === true,
  };
}

/* ---------- State model ---------- */

/* What a state text means: unavailable, off, a tile (run) or anything else (other). Exact
   string equality only. */
function classify(cfg, raw) {
  if (raw === null || !LIVE(raw)) return { kind: "unavailable" };
  if (cfg.off.states.includes(raw)) return { kind: "off" };
  const key = cfg.byState.get(raw);
  if (key) return { kind: "run", key, ...cfg.keys.get(key) };
  return { kind: "other", raw };
}

/* What a tap aims for: "off" or "<mode>:<tile index>". */
function target(cfg, key) {
  if (key === "off") return { kind: "off" };
  const hit = cfg.keys.get(key);
  return hit ? { kind: "run", key, ...hit } : { kind: "other", raw: "" };
}

/* Does the helper already say what the tap aimed for? */
function reached(cfg, key, raw) {
  if (raw === null) return false;
  if (key === "off") return cfg.off.states.includes(raw);
  return !!cfg.keys.get(key)?.tile.states.includes(raw);
}

/* Without links: what the automations are doing ("Auto heat on", "Manual control"). */
function autoSummary(hass, cfg, names) {
  const parts = [];
  cfg.automations.forEach((a, i) => {
    const s = hass.states[a.entity];
    if (!s || !LIVE(s.state)) parts.push(`${names[i]} unavailable`);
    else if (s.state === "on") parts.push(`${names[i]} on`);
  });
  return parts.length ? parts : ["Manual control"];
}

/* A link's verdict: not found or offline (red), status unknown (quiet: not an alarm), online. */
function linkPart(hass, l) {
  const s = hass.states[l.entity];
  const name = l.name || s?.attributes?.friendly_name || l.entity;
  if (!s) return { text: `${name} not found`, tone: "gone" };
  const v = String(s.state).toLowerCase();
  if (LINK_DOWN.includes(v)) return { text: `${name} offline`, tone: "down" };
  if (v === "unknown") return { text: `${name} status unknown`, tone: "wait" };
  return { text: `${name} online`, tone: "up" };
}

/*
 * The card's whole view of the aircon, as plain values. ui = { pending, pick, lastMode }: the
 * tap in flight (shown as if it had happened), the segment the user picked (only while fresh)
 * and the last mode seen running on this device.
 */
function model(hass, cfg, ui) {
  const S = hass.states;
  const ent = S[cfg.entity];
  const raw = ent ? String(ent.state ?? "") : null;
  const real = classify(cfg, raw);
  const shown = ui.pending ? target(cfg, ui.pending.key) : real;

  let word;
  let col = GREY;
  let lit = null;
  if (shown.kind === "unavailable") word = "Unavailable";
  else if (shown.kind === "off") {
    word = "Off";
    lit = "off";
  } else if (shown.kind === "run") {
    word = `${shown.mode.active} ${shown.tile.name}`;
    col = shown.mode.color;
    lit = shown.tile.hidden ? null : shown.key;
  } else word = shown.raw || "Unknown";
  const running = shown.kind === "run" ? shown.mode.id : null;

  const ids = cfg.modes.map((m) => m.id);
  const names = cfg.automations.map((a) => a.name || S[a.entity]?.attributes?.friendly_name || a.entity);
  let tab = ui.pick && ids.includes(ui.pick) ? ui.pick : running;
  if (!tab) {
    const byAuto = new Set(cfg.automations.filter((a) => a.mode && S[a.entity]?.state === "on").map((a) => a.mode));
    if (byAuto.size === 1) tab = [...byAuto][0];
  }
  if (!tab && ui.lastMode && ids.includes(ui.lastMode)) tab = ui.lastMode;
  if (!tab) tab = ids[0];

  // Exclusive automations found on together (switched outside the card): a call for attention.
  const onNames = names.filter((_, i) => S[cfg.automations[i].entity]?.state === "on");
  const clash = cfg.exclusive && onNames.length >= 2;
  const links = cfg.links.map((l) => linkPart(hass, l));
  const sending = !!ui.pending && !ui.pending.settled;
  // Status line, first rule that applies. With links, the automations stay on their pills.
  let status;
  if (sending) status = { parts: ["Sending…"], bad: false };
  else if (clash) status = { parts: [`${andList(onNames)} ${onNames.length === 2 ? "both" : "all"} on`], bad: true };
  else if (cfg.links.length || !cfg.automations.length) status = { parts: [], bad: false };
  else status = { parts: autoSummary(hass, cfg, names), bad: false };

  const readings = cfg.readings.map((r) => {
    const s = S[r.entity];
    const a = s?.attributes || {};
    const v = s && LIVE(s.state) ? num(s.state) : null;
    return {
      v: v === null ? "–" : readingValue(hass, r.entity, v, a.unit_of_measurement),
      l: r.name || { temperature: "Temperature", humidity: "Humidity" }[a.device_class] || a.friendly_name || r.entity,
    };
  });

  const pills = cfg.automations.map((a, i) => {
    const s = S[a.entity];
    const live = !!s && LIVE(s.state);
    const on = live && s.state === "on";
    return { live, on, clash: clash && on, icon: on ? "mdi:robot" : "mdi:robot-off", text: `${names[i]} ${!live ? "unavailable" : on ? "on" : "off"}` };
  });

  return {
    kind: shown.kind, word, color: col, lit, running, tab, status, links, showLinks: !sending, clash, readings, pills, names,
    // The mode to remember for this device: only a real run state, never a tap still in flight.
    seen: !ui.pending && real.kind === "run" ? real.mode.id : null,
  };
}

/* ---------- Confirm dialog (Bubble look, as on the climate modes card) ---------- */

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
  /* The text sits under the title, starting on its line (8 + 42px glyph + 6px gap). One glyph,
     no subject line: the dialog opens from the card's own tile or switch. */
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
  button.dismiss { background: rgba(var(--rgb-primary-text-color, 33,33,33), .1); color: var(--primary-text-color); }
  button.dismiss .glyph { background: rgba(var(--rgb-primary-text-color, 33,33,33), .08); }
  button.dismiss .glyph ha-icon { color: var(--primary-text-color); }
  button:focus-visible { outline: 2px solid var(--primary-color); outline-offset: 2px; }
  button:active { filter: brightness(.92); }
  @keyframes fade { from { opacity: 0; } }
  @keyframes pop { from { opacity: 0; transform: scale(.94); } }
`;

/* Confirm dialog in the Bubble Card look, the same layout as every card's: a title row with one
   glyph, the text under the title, then Confirm / Cancel below a rule. In the colour of the
   control that opened it. Resolves true (confirm) or false (cancel). */
function confirmDialog({ title, icon, color: col, text, confirmLabel }) {
  return new Promise((resolve) => {
    const host = document.createElement("aircon-confirm-dialog");
    const root = host.attachShadow({ mode: "open" });
    root.innerHTML = `<style>${DIALOG_CSS}</style><div class="backdrop"></div>
      <div class="dialog" role="dialog" aria-modal="true" aria-label="${esc(title)}">
        <div class="row"><div class="glyph" style="background:${tint(col, 20)}"><ha-icon icon="${esc(icon)}" style="color:${col}"></ha-icon></div>
          <div class="title">${esc(title)}</div></div>
        ${text ? `<div class="text">${esc(text)}</div>` : ""}
        <div class="buttons">
          <button class="confirm" style="background:${col}"><span class="glyph"><ha-icon icon="${esc(icon)}"></ha-icon></span>${esc(confirmLabel)}</button>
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


/* ---------- Card ---------- */

const CSS = `
  /* Icons centre their glyph with flex. As a plain block, ha-icon lays its glyph out on a text line
     and it sits 0.4–3px low (design rule: glyphs are centred on their row, measured). */
  ha-icon { display: inline-flex; align-items: center; justify-content: center; }
  ha-icon[hidden] { display: none; }
  :host { display: block; }
  /* Spacing follows Mushroom: content starts 10px from the card's outer edge. Mushroom's content
     overlaps the border, so the content moves out by the border width – a negative margin, never
     calc(10px - border) on the padding (a theme's bare 0 makes such a calc invalid). */
  ha-card { padding: 10px; }
  .wrap { margin: 0 calc(-1 * var(--ha-card-border-width, 1px)); }
  /* Header: circle and text on one centre line. The whole row opens the aircon's more-info through
     a stretched, empty button laid over it (.open), so the link buttons on the status line can sit
     above it as tap targets of their own – no button inside a button. */
  .head { position: relative; isolation: isolate; display: flex; align-items: center; gap: 10px; }
  .open { all: unset; position: absolute; inset: 0; z-index: 1; border-radius: 18px; cursor: pointer; -webkit-tap-highlight-color: transparent; }
  .shape { flex: 0 0 36px; width: 36px; height: 36px; border-radius: 50%; display: flex; align-items: center; justify-content: center;
    transition: background-color 180ms; }
  .shape ha-icon { --mdc-icon-size: 24px; transition: color 180ms; }
  .txt { flex: 1; min-width: 0; }
  .txt > span { display: block; }
  /* Never cut off: the name wraps, and the state moves to the next line whole, the dot staying
     with the name. */
  .nm { font-size: 14px; line-height: 20px; font-weight: 500; letter-spacing: .1px; color: var(--primary-text-color); overflow-wrap: break-word; }
  /* top: 1px – optical centring: alone, a 20px line box sits ~1px high against the circle. */
  .txt.one .nm { position: relative; top: 1px; }
  .nm .st { font-weight: 400; color: var(--secondary-text-color); white-space: nowrap; }
  .sc { font-size: 12px; line-height: 16px; letter-spacing: .4px; color: var(--secondary-text-color); }
  .sc:empty { display: none; }
  .sc .p { white-space: nowrap; }
  /* The connections the aircon depends on, each its own tap target; the part that is offline is red. */
  .lk { display: block; font-size: 12px; line-height: 16px; letter-spacing: .4px; color: var(--secondary-text-color); }
  .lk[hidden] { display: none; }
  .ln { all: unset; position: relative; z-index: 2; white-space: nowrap; cursor: pointer; border-radius: 4px; -webkit-tap-highlight-color: transparent; }
  /* 30px tall to the finger (the chip tier) without moving the line. */
  .ln::after { content: ""; position: absolute; inset: -4px 0 -10px; }
  .ln.bad, .sc.bad { color: ${tx(RED, 85)}; }
  /* Mode selector: 32px segments in a 38px track. */
  .seg { display: flex; gap: 2px; padding: 3px; border-radius: 12px; background: rgba(var(--rgb-primary-text-color, 33,33,33), .05); margin-top: 10px; }
  .seg button { all: unset; box-sizing: border-box; flex: 1 1 0; min-width: 0; min-height: 32px; padding: 0 6px; border-radius: 9px; cursor: pointer;
    display: flex; align-items: center; justify-content: center; gap: 6px; text-align: center;
    font-size: 12px; line-height: 16px; font-weight: 500; letter-spacing: .2px; color: var(--secondary-text-color);
    overflow-wrap: break-word; -webkit-tap-highlight-color: transparent; --mdc-icon-size: 16px; }
  .seg button[aria-selected="true"] { background: var(--card-background-color, #fff); color: var(--primary-text-color); box-shadow: 0 1px 3px rgba(0,0,0,.15); }
  /* Setting tiles: one row, equal widths while every label fits; then the tight phone spacing
     (.tight); only then even, balanced rows (.fit, e.g. 4 + 3). Labels are never cut. */
  .tiles { display: flex; flex-wrap: wrap; gap: ${TILE_GAP}px; margin-top: 8px; }
  .tiles.fit { display: grid; grid-template-columns: repeat(var(--cols, 4), minmax(0, 1fr)); grid-auto-rows: 1fr; }
  .tiles[hidden] { display: none; }
  .tile { all: unset; box-sizing: border-box; flex: 1 1 0; min-width: max-content; display: flex; align-items: center; justify-content: center;
    padding: 11px ${TILE_SIDE}px; border-radius: 10px; cursor: pointer; background: rgba(var(--rgb-primary-text-color, 33,33,33), .04);
    font-size: 14px; line-height: 20px; font-weight: 500; color: var(--primary-text-color);
    -webkit-tap-highlight-color: transparent; transition: background-color 180ms; }
  .tiles.tight .tile { padding: 11px ${TILE_SIDE_TIGHT}px; }
  .tiles.fit .tile { min-width: 0; }
  .c { display: inline-flex; align-items: center; gap: 4px; white-space: nowrap; }
  .tile ha-icon { --mdc-icon-size: 16px; color: ${GREY}; }
  /* The setting in force glows in its mode's colour (Off in teal). */
  .tile.on { background: color-mix(in srgb, var(--c) 10%, transparent); color: color-mix(in srgb, var(--c) 80%, var(--primary-text-color)); }
  .tile.on ha-icon { color: var(--c); }
  /* The room's readings, split by straight 1px dividers; each opens its own more-info. */
  .stats { display: grid; grid-template-columns: repeat(var(--n, 3), minmax(0, 1fr)); margin: 10px 0 0; text-align: center; }
  .stats > button { all: unset; box-sizing: border-box; display: grid; min-width: 0; cursor: pointer; text-align: center;
    border-left: 1px solid var(--divider-color, rgba(0,0,0,.12)); -webkit-tap-highlight-color: transparent; }
  .stats > button:first-child { border-left: none; }
  .stats b { font-size: 14px; line-height: 20px; font-weight: 500; color: var(--primary-text-color); white-space: nowrap; }
  .stats span { font-size: 11px; line-height: 14px; letter-spacing: .4px; color: var(--secondary-text-color); overflow-wrap: break-word; padding: 0 4px; }
  /* The automations: primary pills, equal while they fit, a longer label wraps as a whole pill. */
  .foot { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 10px; }
  .pill { all: unset; box-sizing: border-box; flex: 1 1 0; min-width: max-content; height: 36px; border-radius: 18px; padding: 0 14px 0 10px;
    display: flex; align-items: center; justify-content: center; gap: 6px; cursor: pointer;
    font-size: 13px; font-weight: 600; letter-spacing: .2px; white-space: nowrap;
    background: rgba(var(--rgb-primary-text-color, 33,33,33), .05); color: var(--secondary-text-color);
    -webkit-tap-highlight-color: transparent; -webkit-user-select: none; user-select: none; }
  .pill ha-icon { --mdc-icon-size: 18px; color: ${GREY}; }
  .pill.on { background: ${tint(TEAL, 18)}; color: ${tx(TEAL, 70)}; }
  .pill.on ha-icon { color: ${TEAL}; }
  /* Exclusive automations found on together: a call for attention. */
  .pill.clash { background: ${tint(RED, 18)}; color: ${tx(RED, 70)}; }
  .pill.clash ha-icon { color: ${RED}; }
  .pill[disabled] { opacity: .45; cursor: default; }
  /* Press feedback without moving anything, so taps near an edge still land. */
  .head:has(.open:active), .ln:active, .seg button:active, .tile:active, .stats > button:active, .pill:not([disabled]):active { filter: brightness(.92); }
  .open:focus-visible, .seg button:focus-visible, .tile:focus-visible, .stats > button:focus-visible, .pill:focus-visible {
    outline: 2px solid var(--primary-color); outline-offset: 1px; }
  .ln:focus-visible { outline: 2px solid var(--primary-color); outline-offset: 2px; }
`;

/* Ink alignment (design rule): every line of a text block starts on the title's vertical line,
   measured on ink rather than boxes – a leading "1" or "A" has its own side bearing. */
const INK = { ctx: undefined };
const inkCtx = () => {
  if (INK.ctx === undefined)
    INK.ctx = /jsdom/i.test(navigator.userAgent) ? null : document.createElement("canvas").getContext("2d");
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

class AirconCard extends HTMLElement {
  static getStubConfig() {
    return {
      entity: "input_text.aircon_state",
      off: { state: "Off", action: "script.aircon_turn_off" },
      modes: [{ name: "Heat", active_name: "Heating", icon: "mdi:sun-thermometer", color: "orange",
        tiles: [{ label: "23°", state: "23C Heating", action: "script.aircon_heat_23c" }] }],
    };
  }

  static getConfigForm() {
    return {
      schema: [
        { name: "entity", required: true, selector: { entity: { domain: ["input_text", "input_select", "sensor"] } } },
        { type: "grid", name: "", schema: [
          { name: "name", selector: { text: {} } },
          { name: "icon", selector: { icon: {} } },
        ] },
        { name: "off", selector: { object: {} } },
        { name: "modes", selector: { object: {} } },
        { name: "readings", selector: { object: {} } },
        { name: "links", selector: { object: {} } },
        { name: "automations", selector: { object: {} } },
        { name: "automations_exclusive", selector: { boolean: {} } },
      ],
      computeLabel: (s) =>
        ({
          entity: "State helper",
          name: "Name",
          icon: "Icon",
          off: "Off (state and action)",
          modes: "Modes and their tiles",
          readings: "Readings",
          links: "Connections",
          automations: "Automations",
          automations_exclusive: "Only one automation on at a time",
        })[s.name] ?? s.name,
      computeHelper: (s) =>
        ({
          off: "{ state, action }",
          modes: "One entry per side: name, active_name, icon, color, tiles: [{ label, state, action, icon, name, hidden }]",
          readings: "Up to 4: { entity, name }",
          links: "Up to 4 things the aircon depends on: { entity, name }",
          automations: "{ entity, name, mode, confirm_on, confirm_off }",
        })[s.name],
    };
  }

  setConfig(config) {
    this._config = normalise(config);
    this._built = false;
    this._pick = null;
    this._pickAt = 0;
    this._pending = null;
    this._flight = new Map();
    this._seq = (this._seq || 0) + 1;
    if (this._hass) this._render();
  }

  set hass(hass) {
    this._hass = hass;
    this._render();
  }

  getCardSize() {
    return 5;
  }

  getGridOptions() {
    return { columns: "full", rows: "auto" };
  }

  connectedCallback() {
    // A picked segment lapses after PICK_MS even when no state changes to render the card.
    clearInterval(this._timer);
    this._timer = setInterval(() => this._render(), 30000);
    if (this._hass) this._render();
  }

  disconnectedCallback() {
    clearInterval(this._timer);
    this._timer = null;
    this._pick = null;
  }

  _now() {
    return Date.now();
  }

  _build() {
    const root = this.shadowRoot || this.attachShadow({ mode: "open" });
    const c = this._config;
    this._ro?.disconnect();
    this._ro = null;
    this._tab = undefined;
    // Element ids for the tab / panel pairs; a mode id may hold characters an id can't.
    const used = new Set();
    const domId = c.modes.map((m, i) => {
      let d = m.id.replace(/[^A-Za-z0-9_-]/g, "-") || String(i);
      if (used.has(d)) d = `${d}-${i}`;
      used.add(d);
      return d;
    });
    const many = c.modes.length > 1;
    const offTile = `<button class="tile off" data-k="off" aria-pressed="false" aria-label="Turn off" style="--c: ${TEAL}">` +
      `<span class="c"><span class="l">${esc(c.off.label)}</span></span></button>`;
    const panel = (m, i) =>
      `<div class="tiles" ${many ? `role="tabpanel" id="panel-${domId[i]}" aria-labelledby="tab-${domId[i]}"` : `role="group" aria-label="${esc(m.name)}"`}` +
      ` data-m="${esc(m.id)}" style="--c: ${esc(m.color)}"${i ? " hidden" : ""}>${offTile}` +
      m.tiles
        .filter((t) => !t.hidden)
        .map((t) => `<button class="tile" data-k="${esc(`${m.id}:${t.index}`)}" aria-pressed="false" aria-label="${esc(`${m.name} ${t.name}`)}">` +
          `<span class="c">${t.icon ? `<ha-icon icon="${esc(t.icon)}"></ha-icon>` : ""}<span class="l">${esc(t.label)}</span></span></button>`)
        .join("") +
      `</div>`;
    root.innerHTML = `<style>${CSS}</style><ha-card><div class="wrap">
      <div class="head">
        <button class="open" aria-label="${esc(`${c.name} details`)}"></button>
        <span class="shape"><ha-icon icon="${esc(c.icon)}"></ha-icon></span>
        <span class="txt"><span class="nm"></span><span class="sc"></span>${c.links.length ? `<span class="lk" role="group" aria-label="Connections">${c.links
          .map((l, i) => `<button class="p ln" data-l="${i}"></button>`)
          .join("&nbsp;· ")}</span>` : ""}</span>
      </div>
      ${many ? `<div class="seg" role="tablist" aria-label="Mode">${c.modes
        .map((m, i) => `<button role="tab" id="tab-${domId[i]}" data-m="${esc(m.id)}" aria-controls="panel-${domId[i]}" aria-selected="${i ? "false" : "true"}" tabindex="${i ? "-1" : "0"}">` +
          `${m.icon ? `<ha-icon icon="${esc(m.icon)}"></ha-icon>` : ""}<span>${esc(m.name)}</span></button>`)
        .join("")}</div>` : ""}
      ${c.modes.map(panel).join("")}
      ${c.readings.length ? `<div class="stats" style="--n:${c.readings.length}">${c.readings
        .map((r) => `<button data-e="${esc(r.entity)}"><b></b><span></span></button>`)
        .join("")}</div>` : ""}
      ${c.automations.length ? `<div class="foot">${c.automations
        .map((a, i) => `<button class="pill" data-a="${i}" aria-pressed="false"><ha-icon></ha-icon><span></span></button>`)
        .join("")}</div>` : ""}
    </div></ha-card>`;

    const card = root.querySelector("ha-card");
    card.addEventListener("click", (e) => this._click(e));
    root.querySelector(".seg")?.addEventListener("keydown", (e) => this._tabKey(e));
    const foot = root.querySelector(".foot");
    if (foot) this._bindHold(foot);
    // The tiles are fitted to their labels: again when the card resizes and once the font has loaded.
    if (typeof ResizeObserver !== "undefined") {
      this._ro = new ResizeObserver(() => this._fit());
      this._ro.observe(root.querySelector(".wrap"));
    }
    document.fonts?.ready?.then(() => this._fit());
    this._built = true;
  }

  _render() {
    if (!this._config || !this._hass) return;
    if (!this._built) this._build();
    const hass = this._hass;
    const cfg = this._config;
    const root = this.shadowRoot;
    const now = this._now();

    // A finished tap is done once the helper says what it aimed for.
    const p = this._pending;
    if (p && p.settled) {
      const ent = hass.states[cfg.entity];
      if (reached(cfg, p.key, ent ? String(ent.state ?? "") : null)) this._pending = null;
    }
    if (this._pick && now - this._pickAt > PICK_MS) this._pick = null;
    const store = `aircon-card:last-mode:${cfg.entity}`;
    let lastMode = null;
    try {
      lastMode = window.localStorage?.getItem(store) ?? null;
    } catch (e) {
      lastMode = null; // storage blocked (private mode): the tab falls back to the first mode
    }
    const m = model(hass, cfg, { pending: this._pending, pick: this._pick, lastMode });
    this._m = m;
    if (m.seen && m.seen !== lastMode) {
      try {
        window.localStorage?.setItem(store, m.seen);
      } catch (e) {
        /* Storage blocked: nothing to remember on this device. */
      }
    }

    // Only touch what changed, so a tap is never lost mid-update. Compare with the string last
    // written – innerHTML never serialises back to exactly the same text.
    const set = (n, v) => {
      if (n && n._h !== v) {
        n.innerHTML = v;
        n._h = v;
      }
    };
    const text = (n, v) => {
      if (n && n.textContent !== v) n.textContent = v;
    };
    const attr = (n, k, v) => {
      if (n.getAttribute(k) !== v) n.setAttribute(k, v);
    };

    const shape = root.querySelector(".shape");
    const bg = tint(m.color, 20);
    if (shape.style.background !== bg) shape.style.background = bg;
    const ic = shape.querySelector("ha-icon");
    if (ic.style.color !== m.color) ic.style.color = m.color;
    set(root.querySelector(".nm"), `${esc(cfg.name)}<span class="st">&nbsp;· ${esc(m.word)}</span>`);
    const sc = root.querySelector(".sc");
    set(sc, m.status.parts.map((x) => `<span class="p">${esc(x)}</span>`).join("&nbsp;· "));
    sc.classList.toggle("bad", m.status.bad);
    const lk = root.querySelector(".lk");
    if (lk) {
      if (lk.hidden !== !m.showLinks) lk.hidden = !m.showLinks;
      lk.querySelectorAll(".ln").forEach((b, i) => {
        text(b, m.links[i].text);
        b.classList.toggle("bad", m.links[i].tone === "down" || m.links[i].tone === "gone");
      });
    }
    root.querySelector(".txt").classList.toggle("one", !m.status.parts.length && !lk);

    root.querySelectorAll(".seg [role='tab']").forEach((b) => {
      const sel = b.dataset.m === m.tab;
      attr(b, "aria-selected", String(sel));
      attr(b, "tabindex", sel ? "0" : "-1");
    });
    root.querySelectorAll(".tiles").forEach((box) => {
      const hide = box.dataset.m !== m.tab;
      if (box.hidden !== hide) box.hidden = hide;
    });
    root.querySelectorAll(".tile").forEach((b) => {
      const on = b.dataset.k === m.lit;
      b.classList.toggle("on", on);
      attr(b, "aria-pressed", String(on));
    });

    root.querySelectorAll(".stats > button").forEach((b, i) => {
      text(b.querySelector("b"), m.readings[i].v);
      text(b.querySelector("span"), m.readings[i].l);
    });

    root.querySelectorAll(".foot .pill").forEach((b, i) => {
      const s = m.pills[i];
      b.classList.toggle("on", s.on);
      b.classList.toggle("clash", s.clash);
      attr(b, "aria-pressed", String(s.on));
      if (b.disabled !== !s.live) b.disabled = !s.live;
      const pi = b.querySelector("ha-icon");
      if (pi.getAttribute("icon") !== s.icon) pi.setAttribute("icon", s.icon);
      text(b.querySelector("span"), s.text);
    });

    // A hidden panel can't be measured: fit the tiles again whenever another one shows.
    if (m.tab !== this._tab) {
      this._tab = m.tab;
      this._fit();
    }

    if (!this._inkQueued) {
      this._inkQueued = true;
      requestAnimationFrame(() => {
        this._inkQueued = false;
        if (this.shadowRoot) inkAlign(this.shadowRoot);
      });
    }
  }

  /* ---------- Tile fit ---------- */

  _fit() {
    this.shadowRoot?.querySelectorAll(".tiles").forEach((box) => {
      if (!box.hidden) this._fitTiles(box);
    });
  }

  /* Setting tiles: every label whole, never smaller. A tile needs its content (icon and label)
     plus its sides. In order:
       1. one row at equal widths, roomy sides;
       2. one row with the tight phone spacing, if every tile then fits at its own width (the
          flex row shares out the rest) – checked in the real layout too, since a fraction of a
          pixel decides whether a flex row wraps;
       3. even rows, as balanced as they can be (4 + 3, not 6 + 1);
       4. one column, tight if the widest only fits that way.
     Without layout (tests), the CSS default stays: one flex row that wraps a tile rather than
     squeezing its label. */
  _fitTiles(box) {
    const W = laidOut(box, box.clientWidth);
    const content = [...box.querySelectorAll(".tile .c")];
    if (!W || !content.length) return;
    const text = content.map((c) => laidOut(c, c.scrollWidth));
    if (text.some((w) => !w)) return;
    const tiles = (side) => text.map((w) => w + 2 * side);
    const roomy = tiles(TILE_SIDE);
    const tight = tiles(TILE_SIDE_TIGHT);
    const n = text.length;
    const gaps = TILE_GAP * (n - 1);
    const widest = Math.max(...roomy);
    const rows = () => {
      const fit = Math.max(1, Math.floor((W + TILE_GAP) / (widest + TILE_GAP)));
      if (fit > 1) return { cols: Math.ceil(n / Math.ceil(n / fit)), tight: false };
      return { cols: 1, tight: widest > W };
    };
    let layout;
    if (n * widest + gaps <= W) layout = { cols: 0, tight: false };
    else if (tight.reduce((s, w) => s + w, 0) + gaps <= W) layout = { cols: 0, tight: true };
    else layout = rows();
    this._layoutTiles(box, layout);
    if (layout.cols === 0 && layout.tight && !this._oneRow(box)) this._layoutTiles(box, rows());
  }

  _layoutTiles(box, { cols, tight }) {
    box.classList.toggle("fit", cols > 0);
    if (cols && box.style.getPropertyValue("--cols") !== String(cols)) box.style.setProperty("--cols", String(cols));
    box.classList.toggle("tight", tight);
  }

  /* Did the flex row really keep every tile on one line? (Reading offsetTop lays the card out.) */
  _oneRow(box) {
    const t = box.querySelectorAll(".tile");
    return t.length < 2 || t[t.length - 1].offsetTop === t[0].offsetTop;
  }

  /* ---------- Interaction ---------- */

  _click(e) {
    const t = e.target;
    const pill = t.closest(".pill");
    if (pill) {
      // The click that ends a hold only finishes the gesture: the more-info is already open.
      if (this._held) {
        this._held = false;
        return;
      }
      if (!pill.disabled) this._toggleAuto(Number(pill.dataset.a), pill);
      return;
    }
    const tile = t.closest(".tile");
    if (tile) return this._tapTile(tile);
    const tab = t.closest(".seg [role='tab']");
    if (tab) return this._select(tab.dataset.m);
    const cell = t.closest(".stats > button");
    if (cell) return this._more(cell.dataset.e);
    const link = t.closest(".ln");
    if (link) return this._more(this._config.links[Number(link.dataset.l)]?.entity);
    if (t.closest(".open")) this._more(this._config.entity);
  }

  /* A segment only shows that mode's tiles; it sends nothing. */
  _select(id) {
    this._pick = id;
    this._pickAt = this._now();
    this._render();
  }

  /* Tablist keys: arrows, Home and End move and select (roving tabindex). */
  _tabKey(e) {
    const tabs = [...this.shadowRoot.querySelectorAll(".seg [role='tab']")];
    const i = tabs.indexOf(e.target.closest("[role='tab']"));
    if (i < 0) return;
    const j = { ArrowLeft: i - 1, ArrowRight: i + 1, Home: 0, End: tabs.length - 1 }[e.key];
    if (j === undefined) return;
    e.preventDefault();
    const next = tabs[(j + tabs.length) % tabs.length];
    this._select(next.dataset.m);
    next.focus();
  }

  /* Off always sends: whatever the card believes, and even while other calls are in flight – the
     remote may have been used, and Off is the way out. A setting tile sends even when it is lit
     (re-sync after IR drift); only a second tap on a tile whose own call is still running is
     ignored. The target shows at once with "Sending…" and goes back if the script fails. */
  async _tapTile(btn) {
    const cfg = this._config;
    const key = btn.dataset.k;
    const hit = key === "off" ? null : cfg.keys.get(key);
    if (key !== "off" && (!hit || this._flight.has(key))) return;
    const def = hit ? hit.tile : cfg.off;
    const what = hit ? `set the aircon to ${hit.mode.active} ${hit.tile.name}` : "turn the aircon off";
    // The panel the tap came from stays shown while the state catches up.
    this._pick = btn.closest(".tiles").dataset.m;
    this._pickAt = this._now();
    this._fire("haptic", "light");
    const id = ++this._seq;
    this._pending = { key, id, settled: false };
    if (hit) this._flight.set(key, id);
    this._render();
    const [domain, service] = def.action.split(".");
    try {
      await this._hass.callService(domain, service, { ...(def.data || {}) }, def.target, false);
    } catch (err) {
      if (this._flight.get(key) === id) this._flight.delete(key);
      if (this._pending?.id === id) {
        this._pending = null;
        this._render();
      }
      this._notify(err?.message || `Couldn't ${what}.`);
      return;
    }
    if (this._flight.get(key) === id) this._flight.delete(key);
    if (this._pending?.id !== id) return; // a newer tap took over
    this._pending = { ...this._pending, settled: true };
    setTimeout(() => {
      if (this._pending?.id === id) {
        this._pending = null;
        this._render();
      }
    }, PENDING_GRACE_MS);
    this._render();
  }

  /* An automation pill asks first, teal both ways (like the pill); the on/off decision is read
     again once the dialog closes, in case it changed meanwhile. With automations_exclusive,
     turning one on first turns off every other configured automation that is on – each call
     awaited before the next, so the two never run together – and the dialog names them.
     Turning one off never turns another on. Pills are never optimistic: they follow the states. */
  async _toggleAuto(i, pill) {
    const cfg = this._config;
    const a = cfg.automations[i];
    if (!a || this._asking) return;
    const s = this._hass.states[a.entity];
    if (!s || !LIVE(s.state)) return;
    const on = s.state === "on";
    const name = this._autoName(i);
    const others = on ? [] : this._othersOn(i);
    const switched = others.length
      ? ` ${andList(others.map((j) => this._autoName(j)))} ${others.length === 1 ? "is" : "are"} switched off.`
      : "";
    this._asking = true;
    let ok = false;
    try {
      ok = await confirmDialog({
        title: `Turn ${on ? "off" : "on"} ${name}`,
        icon: "mdi:robot",
        color: TEAL,
        text: on ? a.confirm_off || `${name} stops until you turn it back on.` : `${a.confirm_on || `${name} runs again.`}${switched}`,
        confirmLabel: on ? "Turn off" : "Turn on",
      });
    } finally {
      this._asking = false;
      pill.focus();
    }
    if (!ok) return;
    const now = this._hass.states[a.entity];
    if (!now || !LIVE(now.state)) return;
    const domain = (id) => id.split(".")[0];
    if (now.state === "on") {
      try {
        await this._hass.callService(domain(a.entity), "turn_off", { entity_id: a.entity }, undefined, false);
      } catch (err) {
        this._notify(err?.message || `Couldn't turn ${name} off.`);
      }
      return;
    }
    // Read again: the calls switch off what is on now, not what the dialog named.
    const off = this._othersOn(i);
    for (const j of off) {
      const id = cfg.automations[j].entity;
      try {
        await this._hass.callService(domain(id), "turn_off", { entity_id: id }, undefined, false);
      } catch (err) {
        this._notify(`${err?.message || `Couldn't turn ${this._autoName(j)} off.`} ${name} stays off.`);
        return;
      }
    }
    try {
      await this._hass.callService(domain(a.entity), "turn_on", { entity_id: a.entity }, undefined, false);
    } catch (err) {
      const msg = err?.message || `Couldn't turn ${name} on.`;
      this._notify(off.length ? `${msg} ${andList(off.map((j) => this._autoName(j)))} ${off.length === 1 ? "is" : "are"} now off.` : msg);
    }
  }

  /* With automations_exclusive: the other configured automations that are on, in config order
     (an unavailable one is neither named nor called). */
  _othersOn(i) {
    const cfg = this._config;
    if (!cfg.exclusive) return [];
    return cfg.automations.map((_, j) => j).filter((j) => j !== i && this._hass.states[cfg.automations[j].entity]?.state === "on");
  }

  /* An automation's name on its pill and in messages: never an entity id unless it has no other. */
  _autoName(i) {
    const a = this._config.automations[i];
    return a.name || this._hass.states[a.entity]?.attributes?.friendly_name || a.entity;
  }

  /* Hold an automation pill for its more-info (a tap asks, then toggles it). */
  _bindHold(box) {
    let timer = null;
    const cancel = () => {
      clearTimeout(timer);
      timer = null;
    };
    box.addEventListener("pointerdown", (e) => {
      const b = e.target.closest(".pill");
      if (!b || b.disabled || (e.button !== undefined && e.button !== 0)) return;
      this._held = false;
      cancel();
      timer = setTimeout(() => {
        timer = null;
        this._held = true;
        this._more(this._config.automations[Number(b.dataset.a)]?.entity);
      }, HOLD_MS);
    });
    ["pointerup", "pointercancel", "pointerleave"].forEach((t) => box.addEventListener(t, cancel));
    box.addEventListener("contextmenu", (e) => e.target.closest(".pill") && e.preventDefault());
    box.addEventListener("touchend", (e) => this._held && e.preventDefault());
  }

  _more(id) {
    if (id) this._fire("hass-more-info", { entityId: id });
  }

  _notify(message) {
    this._fire("hass-notification", { message });
  }

  _fire(type, detail) {
    this.dispatchEvent(new CustomEvent(type, { detail, bubbles: true, composed: true }));
  }
}

async function registerAirconCard() {
  await window.customElements.whenDefined("home-assistant");
  const registry = window.customElements;
  if (registry.get(AIR_TAG)) return; // loaded twice (an old /local copy and HACS) is harmless
  registry.define(AIR_TAG, AirconCard);
  window.customCards = window.customCards || [];
  window.customCards.push({
    type: AIR_TAG,
    name: "Aircon",
    description: "An IR aircon driven by scripts: state, Heat / Cool settings with an Off that always sends, room readings and its automations.",
  });
  console.info(`%c AIRCON-CARD %c ${AIR_VERSION} `, "background:#ff9800;color:#fff", "");
}

registerAirconCard();
