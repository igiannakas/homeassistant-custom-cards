/*
 * Home Assistant custom cards – https://github.com/igiannakas/homeassistant-custom-cards
 * Built from the cards folder by scripts/build.js – edit the cards, not this file.
 * action-card, air-quality-card, aircon-card, appliance-alert-card, appliance-card, bin-day-card, climate-modes-card, enclosure-filter-card, energy-summary-card, heating-schedule-card, home-status-card, hot-water-card, insights-card, mmu-lanes-card, printer-status-card, printer-temps-card, robot-vacuum-card, room-lights-card, vacuum-maintenance-card, weather-presence-card
 */

/* ===== action-card 1.0.0 ===== */
(() => {
/*
 * Action card – https://github.com/igiannakas/homeassistant-custom-cards
 *
 * One row that does one thing, and can ask first. It looks like a Mushroom template card at one
 * row (a round tinted icon, a primary and a secondary line, each cut with an ellipsis), so it can
 * stand in for one without the dashboard changing shape. A tap runs its tap_action – a script or
 * any other action, a view, a link, more-info or a toggle – and with `confirmation` it runs only
 * after Confirm in the same confirm dialog as every card of this set (texts may be templates).
 *
 * primary, secondary, icon and color may be Jinja templates, rendered by Home Assistant over one
 * render_template subscription each (plain strings open none). Home Assistant renders a template
 * again whenever an entity it reads changes, and once a minute when it uses now(), so a countdown
 * keeps ticking.
 *
 * Taps that can't be meant are dropped: while the confirmation is open or the action's call is on
 * its way, and for a moment after the card appears – in its place a moment ago there may have been
 * another card (Lovelace visibility swaps two tiles when the action flips a helper), and the second
 * tap of a double tap on that one must not open this one. See cards/action-card/README.md.
 */

const AC_VERSION = "1.0.0";
const AC_TAG = "action-card";

const NAMED = ["red", "pink", "purple", "deep-purple", "indigo", "blue", "light-blue", "cyan", "teal", "green", "light-green",
  "lime", "yellow", "amber", "orange", "deep-orange", "brown", "grey", "blue-grey"];
const FALLBACK = { cyan: "#00bcd4", blue: "#2196f3", purple: "#9c27b0", amber: "#ffc107", red: "#f44336", orange: "#ff9800",
  teal: "#009688", green: "#4caf50", grey: "#9e9e9e", "light-blue": "#03a9f4", indigo: "#3f51b5", "deep-purple": "#673ab7",
  pink: "#e91e63", "light-green": "#8bc34a", lime: "#cddc39", yellow: "#ffeb3b", "deep-orange": "#ff5722", brown: "#795548",
  "blue-grey": "#607d8b" };
// The theme's own colours, as Mushroom also accepts them.
const THEMED = { primary: "var(--primary-color)", accent: "var(--accent-color)", disabled: "var(--disabled-color, #bdbdbd)",
  white: "#fff", black: "#000" };
/* A colour name (grey, orange…, gray as grey) as the theme's variable, a theme name (primary,
   accent, disabled) or any CSS colour as it is. Empty: none. */
const color = (c) => {
  const s = String(c ?? "").trim();
  if (!s) return "";
  const n = s.toLowerCase() === "gray" ? "grey" : s.toLowerCase();
  if (NAMED.includes(n)) return `var(--${n}-color, ${FALLBACK[n] || "#9e9e9e"})`;
  return THEMED[n] || s;
};
const GREY = color("grey");
// Teal = you can tap / pick this (design tokens → Colours). A tile without a colour of its own is
// teal; a grey tile keeps its grey on the face (that is its state) but asks in teal, as a filled
// grey Confirm button would read as disabled – the same rule as the climate modes card.
const TEAL = color("teal");
const askColor = (c) => (!c || c === GREY ? TEAL : c);
const tint = (c, p) => `color-mix(in srgb, ${c} ${p}%, transparent)`;
const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const isObj = (v) => !!v && typeof v === "object" && !Array.isArray(v);
const isTemplate = (v) => typeof v === "string" && /\{[{%#]/.test(v);
// A template's error as one short plain line: no template source, no Jinja.
const plainError = (e) => {
  let m = String(e?.message ?? e ?? "").replace(/\s+/g, " ").trim();
  m = m.replace(/\s+when rendering\s+'[\s\S]*$/, "").replace(/\s*[{][{%#][\s\S]*$/, "").trim();
  return m.length > 160 ? `${m.slice(0, 157)}…` : m;
};

/* How long taps are ignored after the card appears. A double tap's second tap comes within the
   platform's double-tap time of the first (Android 300 ms, iOS about 350 ms, Windows' default
   500 ms), and the card it was meant for can be swapped for this one in between: the first tap's
   action flips a helper and Lovelace's visibility shows this card in the same spot. 600 ms covers
   the slowest of those with room to spare, and is still shorter than anyone needs to see a card
   that has just appeared, read it and decide to tap it. */
const APPEAR_GUARD_MS = 600;

const ACTIONS = ["perform-action", "call-service", "navigate", "url", "more-info", "toggle", "none"];
const SERVICE_RE = /^[a-z0-9_]+\.[a-z0-9_]+$/;

/* The tap action, checked once in setConfig so a mistake shows as the card's config error. */
function checkAction(a, entity) {
  if (!isObj(a)) throw new Error("Add a tap_action, e.g. { action: perform-action, perform_action: script.my_script }");
  if (!ACTIONS.includes(a.action)) {
    throw new Error(`tap_action: unknown action "${a.action ?? ""}" (use ${ACTIONS.join(", ")})`);
  }
  if (a.action === "perform-action" || a.action === "call-service") {
    const svc = String(a.perform_action ?? a.service ?? "").trim();
    if (!SERVICE_RE.test(svc)) {
      throw new Error(`tap_action: perform_action must be domain.service, e.g. script.turn_on (got "${svc}")`);
    }
    for (const k of ["target", "data", "service_data"]) {
      if (a[k] !== undefined && a[k] !== null && !isObj(a[k])) throw new Error(`tap_action: ${k} must be a mapping`);
    }
  }
  if (a.action === "navigate" && !String(a.navigation_path ?? "").trim()) throw new Error("tap_action: navigate needs a navigation_path");
  if (a.action === "url" && !String(a.url_path ?? "").trim()) throw new Error("tap_action: url needs a url_path");
  if ((a.action === "more-info" || a.action === "toggle") && !(a.entity || entity)) {
    throw new Error(`tap_action: ${a.action} needs an entity (on the action or the card)`);
  }
  const c = a.confirmation;
  if (c !== undefined && c !== null && typeof c !== "boolean" && !isObj(c)) {
    throw new Error("tap_action: confirmation must be true or a mapping (title, text, confirm_label…)");
  }
}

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
     no subject line: the dialog opens from the card itself. */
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

/* Render a Home Assistant template once (the confirmation's texts may be templates). */
function renderTemplate(hass, tpl) {
  const t = String(tpl ?? "");
  if (!/\{[{%]/.test(t) || !hass?.connection?.subscribeMessage) return Promise.resolve(t);
  return new Promise((resolve) => {
    let finished = false;
    let unsub;
    const finish = (v) => {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      Promise.resolve(unsub).then((u) => typeof u === "function" && u()).catch(() => {});
      resolve(String(v ?? ""));
    };
    const timer = setTimeout(() => finish(""), 4000);
    unsub = hass.connection.subscribeMessage((msg) => finish(msg?.result), { type: "render_template", template: t, report_errors: false });
    Promise.resolve(unsub).catch(() => finish(""));
  });
}

/* Confirm dialog in the Bubble Card look, the same layout as every card's: a title row with one
   glyph, the text under the title, then Confirm / Cancel below a rule. In the colour of the card
   that opened it. Resolves true (confirm) or false (cancel). */
function confirmDialog({ title, icon, color: col, text, confirmLabel }) {
  return new Promise((resolve) => {
    const host = document.createElement("action-card-confirm-dialog");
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

const CSS = `
  /* Icons centre their glyph with flex. As a plain block, ha-icon lays its glyph out on a text line
     and it sits 0.4–3px low (design rule: glyphs are centred on their row, measured). */
  ha-icon { display: inline-flex; align-items: center; justify-content: center; }
  ha-icon[hidden] { display: none; }
  :host { display: block; height: 100%; }
  /* One grid row (56px) like a Mushroom template card at rows: 1, the border included; in a
     masonry view the same 56px as its least. */
  ha-card { box-sizing: border-box; height: 100%; min-height: 56px; display: flex; flex-direction: column; overflow: hidden; }
  /* The whole card is the button. Content 10px from the card's outer edge like Mushroom: the row
     moves out by the border width with a negative margin (a theme's bare 0 border width only makes
     the margin invalid, and its fallback 0 is then right). */
  .row { flex: 1; box-sizing: border-box; display: flex; align-items: center; gap: 10px; padding: 0 10px;
    margin: 0 calc(-1 * var(--ha-card-border-width, 1px)); min-width: 0; outline: none;
    -webkit-tap-highlight-color: transparent; }
  .row.tap { cursor: pointer; }
  .row.tap:active { filter: brightness(.92); }
  .row.tap:focus-visible { box-shadow: inset 0 0 0 2px var(--primary-color); border-radius: var(--ha-card-border-radius, 12px); }
  /* Mushroom's shape: a 36px circle, the icon's colour at 20% behind a 24px glyph – the tap signal,
     so only while the card does something (design tokens → Icon shape). The colour is --c. */
  .shape { flex: 0 0 36px; width: 36px; height: 36px; border-radius: 50%; display: flex; align-items: center; justify-content: center;
    color: var(--c, ${GREY}); transition: background-color 180ms, color 180ms; }
  .row.tap .shape { background: color-mix(in srgb, var(--c, ${GREY}) 20%, transparent); }
  .shape ha-icon { --mdc-icon-size: 24px; color: inherit; }
  /* Primary 14px / 500 and secondary 12px / 400 like Mushroom's two lines. Each stays on one line
     and ends in an ellipsis when it doesn't fit, as a Mushroom row does: the card is one grid row
     high and must not grow. */
  .txt { flex: 1; min-width: 0; display: flex; flex-direction: column; }
  .txt > span { display: block; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .primary { font-size: 14px; line-height: 20px; font-weight: 500; letter-spacing: .1px; color: var(--primary-text-color); }
  .secondary { font-size: 12px; line-height: 16px; font-weight: 400; letter-spacing: .4px; color: var(--secondary-text-color); }
  .txt > span[hidden] { display: none; }
  /* A template that failed says so in its line, quietly; the reason is its tooltip. */
  .txt > span.err { color: color-mix(in srgb, var(--red-color, #f44336) 85%, var(--primary-text-color)); }
`;

/* Ink alignment (design rule): the secondary line starts on the primary line's first letter,
   measured on ink rather than boxes. */
const INK = { ctx: undefined };
const inkCtx = () => {
  if (INK.ctx === undefined)
    INK.ctx = /jsdom/i.test(navigator.userAgent) ? null : document.createElement("canvas").getContext("2d");
  return INK.ctx;
};
function inkFirst(el) {
  const t = el.textContent.trim();
  const ctx = inkCtx();
  if (!t || !ctx) return null;
  const cs = getComputedStyle(el);
  // Measured at 100px and scaled: canvas reports the bounding box in whole pixels, which at 12–14px
  // is a whole pixel of error.
  const size = parseFloat(cs.fontSize) || 14;
  ctx.font = `${cs.fontStyle} ${cs.fontWeight} 100px ${cs.fontFamily}`;
  return (-ctx.measureText(t[0]).actualBoundingBoxLeft * size) / 100;
}
function inkAlign(primary, secondary) {
  if (!primary || !secondary || secondary.hidden) return;
  const a = inkFirst(primary);
  const b = inkFirst(secondary);
  const px = a === null || b === null ? 0 : a - b;
  const v = Math.abs(px) > 0.2 ? `${px.toFixed(2)}px` : "";
  if (secondary.style.marginLeft !== v) secondary.style.marginLeft = v;
}

/* The fields that may be templates, each its own subscription. */
const FIELDS = ["primary", "secondary", "icon", "color"];

/* The visual editor's texts. */
const LABELS = {
  entity: "Entity (optional: the default for toggle and more-info, and for active_color)",
  primary: "Primary line",
  secondary: "Secondary line",
  icon: "Icon",
  color: "Icon colour",
  active_color: "Icon colour while the entity is on (optional)",
  tap_action: "Tap",
};
const HELPERS = {
  primary: "Plain text or a template.",
  secondary: "Plain text or a template, e.g. a countdown with now().",
  icon: "mdi:… or a template.",
  color: "grey, orange, teal… (or any CSS colour), or a template. Default teal.",
  tap_action: "To ask first, add confirmation: {title, text, confirm_label} to the action in YAML.",
};

class ActionCard extends HTMLElement {
  static getStubConfig() {
    return {
      icon: "mdi:gesture-tap",
      color: "teal",
      primary: "Run script",
      secondary: "Asks first",
      tap_action: { action: "perform-action", perform_action: "script.turn_on", target: {}, confirmation: true },
    };
  }

  static getConfigForm() {
    return {
      schema: [
        { name: "entity", selector: { entity: {} } },
        { name: "primary", selector: { template: {} } },
        { name: "secondary", selector: { template: {} } },
        { type: "grid", name: "", schema: [
          { name: "icon", selector: { template: {} } },
          { name: "color", selector: { template: {} } },
        ] },
        { name: "active_color", selector: { ui_color: {} } },
        { name: "tap_action", selector: { ui_action: {} } },
      ],
      computeLabel: (s) => LABELS[s.name] ?? s.name,
      computeHelper: (s) => HELPERS[s.name],
    };
  }

  constructor() {
    super();
    // One entry per field: its config text, what it shows, an error, and its subscription.
    this._f = Object.fromEntries(FIELDS.map((k) => [k, { tpl: undefined, value: "", error: "", refused: false, unsub: null, gen: 0 }]));
    this._shownAt = 0;
    this._busy = false;
  }

  setConfig(config) {
    if (!isObj(config)) throw new Error("Invalid configuration");
    if (config.entity !== undefined && config.entity !== null && config.entity !== "" && typeof config.entity !== "string") {
      throw new Error("entity must be an entity id");
    }
    checkAction(config.tap_action, config.entity);
    for (const k of FIELDS) {
      const v = config[k];
      if (v !== undefined && v !== null && typeof v !== "string" && typeof v !== "number") throw new Error(`${k} must be text or a template`);
    }
    this._config = { ...config };
    // A field whose text changed starts again: its old subscription closes, and a template shows
    // nothing until its first answer – never its raw Jinja. An unchanged one keeps what it shows.
    for (const k of FIELDS) {
      const f = this._f[k];
      const tpl = config[k] === undefined || config[k] === null ? "" : String(config[k]);
      if (tpl === f.tpl) continue;
      this._close(f);
      f.tpl = tpl;
      f.error = "";
      f.refused = false;
      f.answered = false;
      f.value = isTemplate(tpl) ? "" : tpl;
    }
    this._built = false;
    this._sync();
  }

  set hass(hass) {
    this._hass = hass;
    this._sync();
  }

  get hass() {
    return this._hass;
  }

  getCardSize() {
    return 1;
  }

  getGridOptions() {
    return { columns: 6, rows: 1, min_columns: 4, min_rows: 1, max_rows: 1 };
  }

  connectedCallback() {
    this._connected = true;
    this._appeared();
    // Lovelace may also hide a card in place (display: none) rather than take it out of the page:
    // the card coming back into view – no size, then a size – counts as appearing too.
    if (typeof ResizeObserver !== "undefined" && !this._ro) {
      this._ro = new ResizeObserver((entries) => {
        const r = entries[entries.length - 1]?.contentRect;
        const seen = !!r && r.width > 0 && r.height > 0;
        if (seen && this._seen === false) this._appeared();
        this._seen = seen;
      });
      this._ro.observe(this);
    }
    this._sync();
  }

  disconnectedCallback() {
    this._connected = false;
    this._ro?.disconnect();
    this._ro = null;
    this._seen = undefined;
    // Back on the page, a template Home Assistant refused is asked for again (once).
    for (const k of FIELDS) {
      this._close(this._f[k]);
      this._f[k].refused = false;
    }
  }

  _appeared() {
    this._shownAt = Date.now();
  }

  /* One place decides what must be running: the DOM for the config, and a subscription for each
     template field while the card is on the page and has Home Assistant. */
  _sync() {
    if (!this._config) return;
    if (!this._built) this._build();
    if (this._connected && this._hass) {
      const conn = this._hass.connection;
      if (conn !== this._conn) {
        // A new connection (Home Assistant reconnected): every subscription opens again on it.
        this._conn = conn;
        for (const k of FIELDS) {
          this._close(this._f[k]);
          this._f[k].refused = false;
        }
      }
      // A refused template is not asked for again on every state change, only after a new
      // connection, a new config or the card coming back on the page.
      for (const k of FIELDS) {
        const f = this._f[k];
        if (isTemplate(f.tpl) && !f.unsub && !f.refused) this._subscribe(k);
      }
    }
    this._render();
  }

  _build() {
    const root = this.shadowRoot || this.attachShadow({ mode: "open" });
    root.innerHTML = `<style>${CSS}</style><ha-card>
      <div class="row"><div class="shape"><ha-icon></ha-icon></div>
        <div class="txt"><span class="primary"></span><span class="secondary"></span></div></div></ha-card>`;
    const row = root.querySelector(".row");
    row.addEventListener("click", () => this._tap());
    row.addEventListener("keydown", (e) => {
      if ((e.key === "Enter" || e.key === " ") && e.target === row) {
        e.preventDefault();
        this._tap();
      }
    });
    this._row = row;
    this._built = true;
    document.fonts?.ready?.then(() => this._ink());
  }

  /* ----- templates ----- */

  _close(f) {
    f.gen++;
    const u = f.unsub;
    f.unsub = null;
    if (u) Promise.resolve(u).then((fn) => typeof fn === "function" && fn()).catch(() => {});
  }

  _subscribe(k) {
    const f = this._f[k];
    this._close(f);
    const conn = this._hass?.connection;
    if (typeof conn?.subscribeMessage !== "function") {
      this._fail(k, "Home Assistant's connection is not available");
      return;
    }
    const gen = f.gen;
    const c = this._config;
    const msg = {
      type: "render_template",
      template: f.tpl,
      variables: { entity: c.entity || "", user: this._hass.user?.name || "" },
      strict: false,
      report_errors: true,
    };
    let p;
    try {
      p = conn.subscribeMessage((m) => f.gen === gen && this._onMessage(k, m), msg);
    } catch (e) {
      this._fail(k, plainError(e) || "Home Assistant refused the template");
      return;
    }
    f.unsub = p;
    Promise.resolve(p).catch((e) => f.gen === gen && this._fail(k, plainError(e) || "Home Assistant refused the template"));
  }

  _onMessage(k, m) {
    if (!isObj(m)) return;
    const f = this._f[k];
    if (m.error !== undefined && m.result === undefined) {
      // Home Assistant also relays log lines about a template that still renders: only an error is one.
      const level = String(m.level || "ERROR").toUpperCase();
      if (level === "ERROR" || level === "CRITICAL") this._fail(k, plainError(m.error) || "The template failed", false);
      return;
    }
    if (m.result === undefined) return;
    f.error = "";
    f.answered = true;
    f.value = m.result === null ? "" : typeof m.result === "object" ? JSON.stringify(m.result) : String(m.result);
    this._render();
  }

  /* A field that could not be rendered. close: whether its subscription is over (a refusal) – a
     render error keeps it open, as Home Assistant renders again when the entities change. */
  _fail(k, reason, close = true) {
    const f = this._f[k];
    if (close) {
      this._close(f);
      f.refused = true;
    }
    f.error = reason || "The template failed";
    f.value = "";
    if (this._warned !== `${k}:${f.error}`) {
      this._warned = `${k}:${f.error}`;
      console.warn(`action-card: the ${k} template could not be rendered: ${f.error}`);
    }
    this._render();
  }

  /* ----- face ----- */

  _shown(k) {
    return String(this._f[k].value ?? "").trim();
  }

  /* The colour as shown: active_color while the entity is on, else the color, else teal while
     the card does something and grey when it doesn't. */
  _color() {
    const c = this._config;
    const s = c.entity ? this._hass?.states?.[c.entity]?.state : undefined;
    if (c.active_color && s === "on") return color(c.active_color);
    const own = this._f.color.error ? "" : color(this._shown("color"));
    return own || (this._tappable() ? TEAL : GREY);
  }

  _tappable() {
    return this._config.tap_action?.action !== "none";
  }

  _render() {
    if (!this._built || !this.shadowRoot) return;
    const root = this.shadowRoot;
    const row = this._row;
    const tap = this._tappable();
    row.classList.toggle("tap", tap);
    const set = (n, a, v) => n.getAttribute(a) !== v && n.setAttribute(a, v);
    if (tap) {
      set(row, "role", "button");
      set(row, "tabindex", "0");
    } else {
      row.removeAttribute("role");
      row.removeAttribute("tabindex");
    }
    const icon = root.querySelector(".shape ha-icon");
    const ic = this._f.icon.error ? "mdi:alert-circle-outline" : this._shown("icon");
    if (ic) set(icon, "icon", ic);
    else if (icon.hasAttribute("icon")) icon.removeAttribute("icon");
    const col = this._color();
    if (row._c !== col) {
      row.style.setProperty("--c", col);
      row._c = col;
    }
    const line = (k) => {
      const n = root.querySelector(`.${k}`);
      const f = this._f[k];
      const text = f.error ? "Template error" : this._shown(k);
      if (n.textContent !== text) n.textContent = text;
      n.classList.toggle("err", !!f.error);
      if (f.error) set(n, "title", f.error);
      else if (n.hasAttribute("title")) n.removeAttribute("title");
      return { n, text, f };
    };
    const p = line("primary");
    const s = line("secondary");
    // An empty secondary line goes, and the primary line centres alone. A template still waiting
    // for its first answer keeps its line, so the row doesn't jump when the answer comes.
    const waiting = isTemplate(s.f.tpl) && !s.f.error && !s.text && !s.f.answered;
    const hide = !s.text && !waiting;
    if (s.n.hidden !== hide) s.n.hidden = hide;
    const name = p.text || (this._config.entity && this._hass?.states?.[this._config.entity]?.attributes?.friendly_name) || "";
    if (tap) set(row, "aria-label", String(name || "Action"));
    else if (row.hasAttribute("aria-label")) row.removeAttribute("aria-label");
    this._ink();
  }

  _ink() {
    if (!this.shadowRoot || typeof requestAnimationFrame !== "function" || this._inkQueued) return;
    this._inkQueued = true;
    requestAnimationFrame(() => {
      this._inkQueued = false;
      const r = this.shadowRoot;
      if (r) inkAlign(r.querySelector(".primary"), r.querySelector(".secondary"));
    });
  }

  /* ----- the tap ----- */

  async _tap() {
    const c = this._config;
    const a = c?.tap_action;
    if (!a || a.action === "none" || !this._hass) return;
    // Taps that can't be meant: one while the confirmation is open or the call is on its way (no
    // double fire), and one that lands just after the card appeared in place of another.
    if (this._busy) return;
    if (Date.now() - this._shownAt < APPEAR_GUARD_MS) return;
    this._busy = true;
    try {
      this._fire("haptic", "light");
      if (a.confirmation && !(await this._confirm(a.confirmation))) return;
      await this._run(a);
    } finally {
      this._busy = false;
    }
  }

  /* Ask first. confirmation: true, or {title, icon, text, confirm_label} – every text may be a
     template, rendered when it opens. Defaults come from the card as it shows now: its primary
     line and its icon, in its colour (teal for a grey card). The older subject is no line of its
     own: it stands in for the text when there is none; subject_icon is ignored. */
  async _confirm(conf) {
    const o = conf === true ? {} : conf || {};
    const [title, icon, subject, text, label] = await Promise.all(
      [o.title, o.icon, o.subject, o.text, o.confirm_label].map((v) => (v ? renderTemplate(this._hass, v) : Promise.resolve(""))),
    );
    const name = title.trim() || this._shown("primary") || "Are you sure?";
    return confirmDialog({
      title: name,
      icon: icon.trim() || (this._f.icon.error ? "" : this._shown("icon")) || "mdi:help-circle-outline",
      color: askColor(this._color()),
      text: text.trim() || subject.trim(),
      confirmLabel: label.trim() || name,
    });
  }

  /* What the action does, and what a failure says you tried. */
  async _run(a) {
    const c = this._config;
    const entity = a.entity || c.entity;
    const states = this._hass.states || {};
    const named = (id) => states[id]?.attributes?.friendly_name || "";
    let what = "do that";
    try {
      if (a.action === "navigate") {
        const path = String(a.navigation_path);
        if (a.navigation_replace) history.replaceState(null, "", path);
        else history.pushState(null, "", path);
        this._fire("location-changed", { replace: !!a.navigation_replace });
      } else if (a.action === "url") {
        window.open(String(a.url_path), "_blank", "noopener,noreferrer");
      } else if (a.action === "more-info") {
        this._fire("hass-more-info", { entityId: entity });
      } else if (a.action === "toggle") {
        what = `toggle ${named(entity) || this._shown("primary") || "that"}`;
        await this._hass.callService("homeassistant", "toggle", { entity_id: entity }, undefined, false);
      } else {
        const svc = String(a.perform_action || a.service).trim();
        const [domain, service] = svc.split(".");
        // A script called by its own name is named by its friendly name; anything else by the card.
        what = `run ${named(svc) || this._shown("primary") || "that"}`;
        const target = isObj(a.target) && Object.keys(a.target).length ? a.target : undefined;
        await this._hass.callService(domain, service, { ...(a.data || a.service_data || {}) }, target, false);
      }
    } catch (err) {
      // Home Assistant rejects with { code, message }; a bare string is a message too.
      const why = plainError(typeof err === "string" ? err : err?.message ?? "");
      this._fire("hass-notification", { message: why ? `Couldn't ${what}: ${why}` : `Couldn't ${what}.` });
    }
  }

  _fire(type, detail) {
    this.dispatchEvent(new CustomEvent(type, { detail, bubbles: true, composed: true }));
  }
}

async function registerActionCard() {
  await window.customElements.whenDefined("home-assistant");
  const registry = window.customElements;
  if (registry.get(AC_TAG)) return;
  registry.define(AC_TAG, ActionCard);
  window.customCards = window.customCards || [];
  window.customCards.push({
    type: AC_TAG,
    name: "Action",
    description: "A one-row tile that runs a script or any action, and can ask first in the card set's confirm dialog.",
  });
  console.info(`%c ACTION-CARD %c ${AC_VERSION} `, "background:#009688;color:#fff", "");
}

registerActionCard();
})();

/* ===== air-quality-card 1.3.4 ===== */
(() => {
/*
 * Air quality card – https://github.com/igiannakas/homeassistant-custom-cards
 *
 * Every room's air in one card: a label row that sums up the house under its title, and
 * a tile per room with its status (Excellent / Elevated / Poor / Ventilate) and its key
 * readings – CO₂, VOC and every PM size always, plus whatever else is causing trouble.
 * Readings that are out of range take their level's colour; a room that needs a
 * window opened glows red. Tap a reading for its own sensor, anywhere else on a room
 * for its own air-quality dashboard.
 * See cards/air-quality-card/README.md for every option.
 */

const AQC_VERSION = "1.3.4";
const AQC_TAG = "air-quality-card";

const C = {
  green: "var(--green-color, #4caf50)",
  amber: "var(--amber-color, #ffc107)",
  orange: "var(--orange-color, #ff9800)",
  red: "var(--red-color, #f44336)",
  grey: "var(--grey-color, #9e9e9e)",
};
// The words differ by level, not just the colour: Poor (orange, the step before red) and
// Ventilate (red, a call for attention: open a window), whatever the cause.
const TIERS = [
  { color: C.green, icon: "mdi:leaf", word: "Excellent" },
  { color: C.amber, icon: "mdi:information-outline", word: "Elevated" },
  { color: C.orange, icon: "mdi:alert-outline", word: "Poor" },
  { color: C.red, icon: "mdi:window-open-variant", word: "Ventilate" },
];
// Readable text versions of the tier colours (amber text on white is too faint).
const TEXT = [
  "color-mix(in srgb, var(--green-color, #4caf50) 75%, var(--primary-text-color))",
  "color-mix(in srgb, var(--amber-color, #ffc107) 70%, var(--primary-text-color))",
  "color-mix(in srgb, var(--orange-color, #ff9800) 80%, var(--primary-text-color))",
  "color-mix(in srgb, var(--red-color, #f44336) 85%, var(--primary-text-color))",
];

/*
 * Pollutants: sensor suffix (with `prefix`), default thresholds [elevated, poor, ventilate]
 * (null = that level is skipped), label, icon, decimals, unit, and whether it is always shown.
 */
const POLLUTANTS = {
  co2: { suffix: "co2", t: [800, null, 1000], label: "CO₂", digits: 0, unit: "ppm", always: true },
  voc: { suffix: "voc_index", t: [150, 250, 400], label: "VOC", digits: 0, always: true },
  // Particles: always shown, each with its size class as the label, on a line of their own.
  pm1: { suffix: "pm1", t: [12, null, 36], label: "PM1", digits: 1, unit: "", always: true, pm: true },
  pm2_5: { suffix: "pm2_5", t: [12, null, 36], label: "PM2.5", digits: 1, unit: "", always: true, pm: true },
  pm4: { suffix: "pm4", t: [17, null, 51], label: "PM4", digits: 1, unit: "", always: true, pm: true },
  pm10: { suffix: "pm10", t: [17, null, 51], label: "PM10", digits: 1, unit: "", always: true, pm: true },
  nox: { suffix: "nox_index", t: [20, 150, 300], label: "NOx", digits: 0 },
};
const ORDER = ["co2", "voc", "nox", "pm1", "pm2_5", "pm4", "pm10"];

const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const num = (v) => (v === null || v === undefined || v === "" || !isFinite(Number(v)) ? null : Number(v));
const fmt = (n, d = 0) => (n === null ? "–" : n.toLocaleString("en-GB", { minimumFractionDigits: d, maximumFractionDigits: d }));
const tint = (c, p) => `color-mix(in srgb, ${c} ${p}%, transparent)`;

function level(value, t) {
  if (value === null) return 0;
  if (t[2] !== null && t[2] !== undefined && value >= t[2]) return 3;
  if (t[1] !== null && t[1] !== undefined && value >= t[1]) return 2;
  if (t[0] !== null && t[0] !== undefined && value >= t[0]) return 1;
  return 0;
}

/* Everything one tile shows. */
function roomModel(hass, room, thresholds = {}) {
  const readings = [];
  for (const key of ORDER) {
    const p = POLLUTANTS[key];
    const id = room[key] || (room.prefix ? `${room.prefix}${p.suffix}` : null);
    if (!id || !hass.states[id]) continue;
    const value = num(hass.states[id].state);
    readings.push({ key, id, value, level: level(value, thresholds[key] || p.t), ...p });
  }
  const worst = readings.reduce((m, r) => Math.max(m, r.level), 0);
  const tier = { ...TIERS[worst] };
  // Always CO₂, VOC and every PM size; NOx only while it is the cause.
  const shown = readings.filter((r) => r.always || (worst > 0 && r.level === worst));
  return { name: room.name || "Room", worst, tier, readings: shown, missing: !readings.length };
}

const CSS = `
  /* Icons centre their glyph with flex. As a plain block, ha-icon lays its glyph out on a text line
     and it sits 0.4–3px low (design rule: glyphs are centred on their row, measured). */
  ha-icon { display: inline-flex; align-items: center; justify-content: center; }
  ha-icon[hidden] { display: none; }
  :host { display: block; }
  ha-card { padding: 10px; }
  /* Spacing follows Mushroom: everything inside the card starts 10px from its edge (card padding).
     Two-line label row, the same on every card: a 24px icon in a 36px slot (where the glyph of a
     36px Mushroom icon sits; it shows the house's level, so it takes that colour, and it isn't
     tappable, so no circle), the 14px / 500 title at edge + 46 and the summary under it on the
     same vertical line (ink-aligned, free to wrap). */
  .label { display: flex; align-items: center; gap: 10px; min-height: 40px; padding: 0 0 8px; }
  .slot { flex: 0 0 36px; height: 36px; display: flex; align-items: center; justify-content: center; }
  .slot ha-icon { --mdc-icon-size: 24px; }
  .lt { flex: 1; min-width: 0; }
  .t { font-size: 14px; line-height: 20px; font-weight: 500; letter-spacing: .1px; color: var(--primary-text-color); overflow-wrap: break-word; }
  .lt.one .t { position: relative; top: 1px; } /* alone, a 20px line reads ~1px high next to the icon */
  .s { font-size: 12px; line-height: 16px; letter-spacing: .4px; color: var(--secondary-text-color); }
  .s:empty { display: none; }
  /* The summary wraps only between its parts: a room name never splits. */
  .s .p { white-space: nowrap; }
  /* Room tiles: \`columns\` even columns (two by default), on a phone too. A tile is one tap
     target – it opens the room's air quality dashboard, which has every detail. A name too long
     for its tile wraps rather than being cut. */
  .rooms { display: grid; grid-template-columns: repeat(var(--cols, 2), minmax(0, 1fr)); grid-auto-rows: 1fr; gap: 8px;
    container: rooms / inline-size; }
  .room { all: unset; box-sizing: border-box; min-width: 0; display: flex; align-items: center; gap: 10px; padding: 11px 10px;
    min-height: 58px; border-radius: 10px; cursor: pointer; background: rgba(var(--rgb-primary-text-color, 33,33,33), .04);
    -webkit-tap-highlight-color: transparent; transition: background-color 180ms; container-type: inline-size; }
  /* A room that needs a window opened glows red, like a lit room glows on the lights card. */
  .room.alarm { background: ${tint(C.red, 10)}; }
  .shape { flex: 0 0 36px; width: 36px; height: 36px; border-radius: 50%; display: flex; align-items: center; justify-content: center;
    transition: background-color 180ms; }
  .shape ha-icon { --mdc-icon-size: 24px; transition: color 180ms; }
  .txt { flex: 1; min-width: 0; }
  .nm { font-size: 14px; line-height: 20px; font-weight: 500; letter-spacing: .1px; color: var(--primary-text-color); overflow-wrap: break-word; }
  .m { font-size: 12px; line-height: 16px; letter-spacing: .4px; color: var(--secondary-text-color); }
  /* Status, CO₂ and VOC: wrap between readings, never inside one. */
  .row { display: flex; flex-wrap: wrap; column-gap: 7px; }
  /* Particle sizes as a tidy grid: four across when they fit, else 2×2 (PM1 PM2.5 / PM4 PM10),
     else one per line – chosen from the measured readings (_fitPm), so nothing ever runs past the
     tile. PM is always µg/m³, so the values go without the unit. */
  .row.pm { display: grid; grid-template-columns: max-content; justify-items: start; column-gap: 10px; }
  /* Particle size class as a small label in front of each PM value. */
  /* Labels and units are the same size as the values, only lighter. Every reading keeps its unit. */
  .k { margin-right: 3px; color: color-mix(in srgb, var(--secondary-text-color) 70%, transparent); }
  .v.hot .k { color: inherit; }
  /* One type style for the whole block: same size and weight; colour alone marks a problem. */
  .st { white-space: nowrap; }
  .v { display: inline-flex; align-items: center; gap: 2px; white-space: nowrap; }
  .v ha-icon { --mdc-icon-size: 14px; color: color-mix(in srgb, var(--secondary-text-color) 55%, transparent); }
  .v small { font-size: inherit; color: color-mix(in srgb, var(--secondary-text-color) 70%, transparent); }
  .v.hot small { color: inherit; }
  .room:active { filter: brightness(.92); }
  .room:focus-visible { outline: 2px solid var(--primary-color); outline-offset: 1px; }
  /* Phone width: 8px tile sides (the shape–text gap stays 10px, so names stay at edge + 46). When
     a room's name, or its CO₂ and VOC, would still need a second line, every tile takes the room
     lights' tight phone spacing – 6px sides, 6px gap – if that keeps it on one: "CO₂ 526 ppm  VOC
     119" is a few px too wide for a 430–440px phone's tile, and one taller tile makes every tile
     taller. Text sizes never change. */
  @container rooms (max-width: 400px) { .room { padding: 11px 8px; } }
  .tight .room { padding: 11px 6px; gap: 6px; }
  /* Status and gases on one line only when all fit; else the status alone, the gases together. */
  .split .row:not(.pm) .st { flex-basis: 100%; }
`;

/* Ink alignment (design rule): every line of a text block starts on the title's vertical line,
   measured on ink rather than boxes. A reading icon's glyph has its own side bearing inside its
   box (the thermometer 4px, the water drop 3.5px) and so does a leading "1"; each gets the
   margin that puts its ink under the title's first letter. The margin depends only on the glyph,
   not on where it sits, so it holds when a line wraps. */
const INK = { ctx: undefined, units: new Map() };
const inkCtx = () => {
  if (INK.ctx === undefined)
    INK.ctx = /jsdom/i.test(navigator.userAgent) ? null : document.createElement("canvas").getContext("2d");
  return INK.ctx;
};
const inkVisible = (el) => !el.hidden && getComputedStyle(el).display !== "none";
// The first thing drawn in el: a text node or an ha-icon.
function inkLead(el) {
  for (const n of el.childNodes) {
    if (n.nodeType === 3) {
      if (n.textContent.trim()) return { text: n };
    } else if (n.nodeType === 1 && inkVisible(n)) {
      if (n.localName === "ha-icon") return { icon: n };
      const r = inkLead(n);
      if (r) return r;
    }
  }
  return null;
}
// Left side bearing (px) of a text node's first character, in its own font.
function inkText(node) {
  const ctx = inkCtx();
  if (!ctx) return null;
  const cs = getComputedStyle(node.parentElement);
  ctx.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
  return -ctx.measureText(node.textContent.trim()[0]).actualBoundingBoxLeft;
}
// Left side bearing (px) of an icon's glyph; null until the icon has loaded.
function inkIcon(hi) {
  const svg = hi.shadowRoot?.querySelector("ha-svg-icon")?.shadowRoot?.querySelector("svg");
  if (!svg) return null;
  const name = hi.getAttribute("icon") || "";
  let u = INK.units.get(name);
  if (u === undefined) {
    let b;
    try {
      b = (svg.querySelector("g") || svg).getBBox();
    } catch (e) {
      return null;
    }
    if (!b.width) return null;
    u = b.x / (svg.viewBox?.baseVal?.width || 24);
    if (name) INK.units.set(name, u);
  }
  return u * (parseFloat(getComputedStyle(svg).width) || 0);
}
const inkSet = (el, px) => {
  const v = Math.abs(px) > 0.2 ? `${px.toFixed(2)}px` : "";
  if (el.style.marginLeft !== v) el.style.marginLeft = v;
};
// Align every block (title line first, then its lines); false while an icon is still loading.
function inkAlign(blocks) {
  let done = true;
  for (const b of blocks) {
    const lines = [...b.children].filter(inkVisible);
    const t = lines.length > 1 ? inkLead(lines[0]) : null;
    if (!t || !t.text) continue;
    const ref = inkText(t.text);
    if (ref === null) return true; // no canvas (tests): leave the layout alone
    for (const line of lines.slice(1)) {
      for (const hi of line.querySelectorAll(".v > ha-icon")) {
        const l = inkIcon(hi);
        if (l === null) done = false;
        else inkSet(hi, ref - l);
      }
      const lead = inkLead(line);
      if (lead && lead.text) inkSet(line, ref - inkText(lead.text));
    }
  }
  return done;
}
// Re-align after a render, once per frame; retries while icons load, then calls after().
function inkSchedule(host, selector, after) {
  if (host._inkQueued) return;
  host._inkQueued = true;
  requestAnimationFrame(() => {
    host._inkQueued = false;
    const root = host.shadowRoot;
    if (!root) return;
    const done = inkAlign(root.querySelectorAll(selector));
    if (after) after();
    host._inkTries = done ? 0 : (host._inkTries || 0) + 1;
    if (!done && host._inkTries < 20) setTimeout(() => inkSchedule(host, selector, after), 150);
  });
}

class AirQualityCard extends HTMLElement {
  static getStubConfig() {
    return { title: "Air quality", rooms: [] };
  }

  static getConfigForm() {
    const sensor = { entity: { domain: "sensor" } };
    return {
      schema: [
        { type: "grid", name: "", schema: [
          { name: "title", selector: { text: {} } },
          { name: "columns", selector: { number: { min: 1, max: 4, mode: "box" } } },
        ] },
        { name: "rooms", selector: { object: {
          multiple: true,
          label_field: "name",
          description_field: "prefix",
          fields: {
            name: { label: "Name", required: true, selector: { text: {} } },
            prefix: { label: "Sensor prefix (e.g. sensor.study_air_quality_)", selector: { text: {} } },
            navigation_path: { label: "Tap goes to", selector: { navigation: {} } },
            co2: { label: "CO₂ (if not found by the prefix)", selector: sensor },
            pm2_5: { label: "PM2.5", selector: sensor },
            voc: { label: "VOC index", selector: sensor },
            pm1: { label: "PM1", selector: sensor },
            pm4: { label: "PM4", selector: sensor },
            pm10: { label: "PM10", selector: sensor },
            nox: { label: "NOx index", selector: sensor },
          },
        } } },
        { name: "thresholds", selector: { object: {} } },
      ],
      computeLabel: (s) =>
        ({ title: "Title", columns: "Tiles per row (at most)", rooms: "Rooms", thresholds: "Thresholds (YAML)" })[s.name] ?? s.name,
      computeHelper: (s) =>
        ({
          columns: "Default 2. Fewer when a room name or reading wouldn't fit.",
          rooms: "With a prefix, the card finds <prefix>co2, pm1, pm2_5, pm4, pm10, voc_index and nox_index by itself.",
          thresholds: "Per pollutant: [elevated, poor, ventilate]; null skips a level. E.g. co2: [800, null, 1000]",
        })[s.name],
    };
  }

  setConfig(config) {
    if (!config || !Array.isArray(config.rooms)) throw new Error("Add a list of rooms");
    this._config = { ...config, rooms: config.rooms.filter(Boolean) };
    this._built = false;
    if (this._hass) this._render();
  }

  set hass(hass) {
    this._hass = hass;
    this._render();
  }

  getCardSize() {
    return 1 + Math.ceil((this._config?.rooms?.length || 0) / 2) * 1.5;
  }

  getGridOptions() {
    return { columns: "full", rows: "auto" };
  }

  _cols() {
    return Math.max(1, Math.min(4, Number(this._config.columns) || 2));
  }

  _build() {
    const root = this.shadowRoot || this.attachShadow({ mode: "open" });
    const c = this._config;
    root.innerHTML = `<style>${CSS}</style><ha-card>
      <div class="label"><div class="slot"><ha-icon icon="mdi:leaf"></ha-icon></div>
        <div class="lt"><div class="t">${esc(c.title ?? "Air quality")}</div><div class="s"></div></div></div>
      <div class="rooms" style="--cols:${this._cols()}">
        ${c.rooms
          .map((r, i) => `<button class="room" data-i="${i}"><span class="shape"><ha-icon></ha-icon></span>
            <span class="txt"><div class="nm"></div><div class="m"></div></span></button>`)
          .join("")}
      </div></ha-card>`;
    root.querySelectorAll(".room").forEach((b) =>
      b.addEventListener("click", (e) => {
        // The whole tile opens the room's dashboard (every detail is there); without one, CO₂.
        const room = c.rooms[Number(b.dataset.i)];
        if (room.navigation_path) {
          history.pushState(null, "", room.navigation_path);
          this._fire("location-changed", { replace: false });
        } else {
          const id = room.co2 || (room.prefix ? `${room.prefix}co2` : null);
          if (id) this._fire("hass-more-info", { entityId: id });
        }
      }),
    );
    this._built = true;
    if (typeof ResizeObserver !== "undefined") {
      this._ro = new ResizeObserver(() => this._fit());
      this._ro.observe(root.querySelector(".rooms"));
    }
    this.ownerDocument.fonts?.ready?.then(() => this._fit());
  }

  /* The particle grid per tile: 4 across, else 2×2 (never 3 + 1), else one per line – from the
     readings' natural widths against the space the tile has. Without a layout nothing changes. */
  /* Fit the tiles to what they hold, the same for every tile (equal rows), read from where the
     text actually lands – not from adding up rounded widths, which missed a VOC 0.4px too wide:
     - the status and the gases share a line only when every tile's fit on one; otherwise the
       status gets its own line and CO₂ and VOC the next ("Excellent" / "CO₂ 526 ppm  VOC 119") –
       never a ragged split with VOC left on its own;
     - the tight phone spacing (6px sides, 6px gap) whenever that puts a wrapped name or CO₂ / VOC
       line back on one line, so no tile – and with equal rows no row – grows a line for a few px;
     - then each particle grid.
     Font sizes never change; a line that doesn't fit even then wraps between readings. */
  _fit() {
    const root = this.shadowRoot;
    const card = root?.querySelector("ha-card");
    if (!card || !card.isConnected) return;
    const rooms = [...root.querySelectorAll(".room")];
    const lines = (els) => new Set(els.map((e) => Math.round(e.getBoundingClientRect().top))).size;
    const wrapped = (el) => !!el && el.getBoundingClientRect().height > (parseFloat(getComputedStyle(el).lineHeight) || 20) * 1.5;
    const gasesOf = (t) => [...(t.querySelector(".row:not(.pm)")?.children || [])].filter((c) => !c.classList.contains("st"));
    // Tiles where something meant for one line takes two.
    const broken = () => rooms.filter((t) => wrapped(t.querySelector(".nm")) || (gasesOf(t).length > 1 && lines(gasesOf(t)) > 1)).length;
    // Does every tile's status and gases fit on one line?
    const shared = () => rooms.every((t) => {
      const row = t.querySelector(".row:not(.pm)");
      return !row || lines([...row.children]) === 1;
    });
    card.classList.remove("tight", "split");
    card.classList.toggle("split", !shared());
    const before = broken();
    if (before) {
      card.classList.add("tight");
      if (broken() >= before) card.classList.remove("tight"); // no help: keep the roomy sides
      else if (card.classList.contains("split")) {
        card.classList.remove("split");
        card.classList.toggle("split", !shared());
      }
    }
    this._fitPm();
  }

  _fitPm() {
    for (const pm of this.shadowRoot?.querySelectorAll(".row.pm") || []) {
      const avail = pm.parentElement?.clientWidth;
      if (!avail) continue;
      const ws = [...pm.children].map((c) => c.getBoundingClientRect().width);
      const gap = parseFloat(getComputedStyle(pm).columnGap) || 0;
      const across = (k) => (k - 1) * gap + Array.from({ length: k }, (_, j) => Math.max(0, ...ws.filter((_, i) => i % k === j))).reduce((a, b) => a + b, 0);
      const tries = ws.length === 4 ? [4, 2] : Array.from({ length: Math.max(0, ws.length - 1) }, (_, i) => ws.length - i);
      const k = tries.find((x) => across(x) <= avail + 0.5) || 1;
      const v = k > 1 ? `repeat(${k}, max-content)` : "";
      if (pm.style.gridTemplateColumns !== v) pm.style.gridTemplateColumns = v;
    }
  }

  connectedCallback() {
    if (this._ro) this._ro.observe(this.shadowRoot.querySelector(".rooms"));
  }

  disconnectedCallback() {
    this._ro?.disconnect();
  }

  _render() {
    // Ink-align the tiles and the label row; re-fit the particle grids when a reading changed.
    inkSchedule(this, ".txt, .lt", () => {
      if (!this._pmDirty) return;
      this._pmDirty = false;
      this._fit();
    });
    if (!this._config || !this._hass) return;
    if (!this._built) this._build();
    const root = this.shadowRoot;
    const models = this._config.rooms.map((r) => roomModel(this._hass, r, this._config.thresholds));

    models.forEach((m, i) => {
      const el = root.querySelectorAll(".room")[i];
      el.classList.toggle("alarm", m.worst === 3);
      const shape = el.querySelector(".shape");
      shape.style.backgroundColor = tint(m.tier.color, 20);
      const icon = shape.querySelector("ha-icon");
      if (icon.getAttribute("icon") !== m.tier.icon) icon.setAttribute("icon", m.tier.icon);
      icon.style.color = m.tier.color;
      const nm = el.querySelector(".nm");
      if (nm.textContent !== m.name) nm.textContent = m.name;
      el.setAttribute("aria-label", `${m.name}: ${m.tier.word}`);
      // Only touch the DOM when something changed, so a tap is never lost mid-update.
      // CO₂ keeps its unit (ppm); particle sizes are always µg/m³ and go without it.
      const one = (r) => {
        const v = fmt(r.value, r.digits);
        const hot = r.level > 0;
        const head = r.icon ? `<ha-icon icon="${r.icon}"${hot ? ` style="color:${TIERS[r.level].color}"` : ""}></ha-icon>` : `<span class="k">${r.label}</span>`;
        return `<span class="v${hot ? " hot" : ""}" title="${esc(r.label)}"${hot ? ` style="color:${TEXT[r.level]}"` : ""}>${head}${v}${r.unit ? `<small> ${r.unit}</small>` : ""}</span>`;
      };
      const gases = m.readings.filter((r) => !r.pm).map(one).join("");
      const pms = m.readings.filter((r) => r.pm).map(one).join("");
      const html =
        `<div class="row"><span class="st" style="color:${TEXT[m.worst]}">${m.missing ? "No sensors" : esc(m.tier.word)}</span>${gases}</div>` +
        (pms ? `<div class="row pm">${pms}</div>` : "");
      const mEl = el.querySelector(".m");
      if (mEl.dataset.h !== html) {
        mEl.innerHTML = html;
        mEl.dataset.h = html;
        this._pmDirty = true;
      }
    });

    // The house in a few words, under the title: the rooms at the worst level by name
    // ("Ventilate Living Room", "Poor in Study, Bedroom"), or a count while only elevated.
    // Each room name is an unbreakable part; the line wraps only between them.
    const worst = models.reduce((a, m) => Math.max(a, m.worst), 0);
    let parts = ["All excellent"];
    if (worst >= 2) {
      const lead = worst === 3 ? "Ventilate" : "Poor in";
      parts = models.filter((m) => m.worst === worst).map((m, i) => (i ? m.name : `${lead} ${m.name}`));
    } else if (worst === 1) {
      const n = models.filter((m) => m.worst === 1).length;
      parts = [`${n} ${n === 1 ? "room" : "rooms"} elevated`];
    }
    const sum = parts.map((p) => `<span class="p">${esc(p)}</span>`).join(", ");
    const sumEl = root.querySelector(".s");
    if (sumEl._h !== sum) {
      sumEl.innerHTML = sum;
      sumEl._h = sum;
    }
    root.querySelector(".lt").classList.toggle("one", !sum);
    // The label icon shows the house's level, so it takes that colour.
    const lab = root.querySelector(".slot ha-icon");
    const lt = TIERS[worst];
    if (lab.getAttribute("icon") !== lt.icon) lab.setAttribute("icon", lt.icon);
    lab.style.color = lt.color;
  }


  _fire(type, detail) {
    this.dispatchEvent(new CustomEvent(type, { detail, bubbles: true, composed: true }));
  }
}

async function registerAirQualityCard() {
  await window.customElements.whenDefined("home-assistant");
  const registry = window.customElements;
  if (registry.get(AQC_TAG)) return;
  registry.define(AQC_TAG, AirQualityCard);
  window.customCards = window.customCards || [];
  window.customCards.push({
    type: AQC_TAG,
    name: "Air quality",
    description: "Every room's air quality in one card: status, key readings, and a red glow when a room needs ventilating.",
  });
  console.info(`%c AIR-QUALITY-CARD %c ${AQC_VERSION} `, "background:#4caf50;color:#fff", "");
}

registerAirQualityCard();
})();

/* ===== aircon-card 1.1.0 ===== */
(() => {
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
})();

/* ===== appliance-alert-card 1.4.0 ===== */
(() => {
/*
 * Appliance alert card – an appliance that needs you (a water tank to empty), at the top of its page.
 *
 *   type: custom:appliance-alert-card
 *   entity: input_boolean.clothes_dryer_tank_alert
 *   since: input_datetime.clothes_dryer_tank_full_since
 *   name: Clothes dryer
 *
 * The card shows only while `entity` is on, and takes no room otherwise: it hides itself the way
 * Home Assistant's conditional cards do, so the section closes up around it (in the dashboard
 * editor it stays visible, as a preview). An automation turns the entity on when the appliance
 * stops with its plug on, and off again the next time the appliance runs.
 *
 * One row, on one centre line: the glyph (red, a call for attention; decorative, so no circle),
 * the title naming the appliance ("Clothes dryer tank full", as the phone push says) with
 * "Since 20:34 · please empty it" under it (the time from `since`, ink-aligned with the title),
 * and the Clear pill, which turns the entity off at once (clearing an alert is benign, so no
 * dialog). Only the glyph and the stop time are red; the card keeps the theme's own background.
 * The pill stays beside the message while both fit on one line and moves to a full-width row of
 * its own when they don't (measured, not a breakpoint).
 */

const AAC_VERSION = "1.4.0";
const AAC_TAG = "appliance-alert-card";

const C = {
  teal: "var(--teal-color, #009688)",
  red: "var(--red-color, #f44336)",
};
const tx =(c, p = 70) => `color-mix(in srgb, ${c} ${p}%, var(--primary-text-color))`;
const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const LIVE = (s) => s && s !== "unavailable" && s !== "unknown";
/* The defaults are a water-tank alert: "<name> tank full", then "Since 20:34 · please empty it". */
const DEFAULT_MESSAGE = "Water tank full";
const DEFAULT_HINT = "please empty it";
const DEFAULT_ICON = "mdi:water-alert";
const DEFAULT_CLEAR = "Clear";

/* Clock parts of a moment in a time zone (undefined = the browser's). */
function zoned(ms, tz) {
  const parts = {};
  for (const p of new Intl.DateTimeFormat("en-GB", {
    timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).formatToParts(new Date(ms)))
    parts[p.type] = p.value;
  return { day: `${parts.year}-${parts.month}-${parts.day}`, hm: `${parts.hour}:${parts.minute}` };
}

/* "20:34" today, "Thu 20:34" within the week, "4 Oct" before that (as the appliance card). */
function when(ms, now, tz) {
  const a = zoned(ms, tz);
  if (a.day === zoned(now, tz).day) return a.hm;
  const days = (now - ms) / 864e5;
  if (days < 6.5) return `${new Intl.DateTimeFormat("en-GB", { weekday: "short", timeZone: tz }).format(new Date(ms))} ${a.hm}`;
  return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: tz }).format(new Date(ms));
}

/* A line that starts with the hint (no time to put before it) starts with a capital. */
const sentence = (s) => s.charAt(0).toUpperCase() + s.slice(1);

/* The moment a `since` entity holds: an input_datetime's timestamp attribute (its state is local
   time without a zone), else a timestamp sensor's or datetime entity's ISO state. */
function momentOf(s) {
  if (!s || !LIVE(s.state)) return null;
  const ts = Number(s.attributes?.timestamp);
  if (s.attributes?.has_date && Number.isFinite(ts)) return ts * 1000;
  const t = Date.parse(s.state);
  return Number.isFinite(t) && /[zZ]|[+-]\d\d:?\d\d$/.test(s.state) ? t : null;
}

/* The card's whole view: everything the DOM shows, as plain values.
   Title: `message` if set, else "<name> tank full" (as the phone push), else "Water tank full".
   Line under it: "Since <time> · <hint>". The hint defaults to "please empty it" for the default
   title; your own `message` has no hint unless you set one. */
function model(hass, cfg, now) {
  const s = hass.states[cfg.entity];
  const active = s?.state === "on";
  const tz = hass.locale?.time_zone === "server" ? hass.config?.time_zone : undefined;
  const at = cfg.since ? momentOf(hass.states[cfg.since]) : null;
  const name = String(cfg.name ?? "").trim();
  const title = cfg.message || (name ? `${name} tank full` : DEFAULT_MESSAGE);
  const hint = String(cfg.hint ?? (cfg.message ? "" : DEFAULT_HINT)).trim();
  const since = at !== null && at <= now + 60000 ? `Since ${when(at, now, tz)}` : "";
  return {
    active,
    title,
    icon: cfg.icon || DEFAULT_ICON,
    clear: cfg.clear_label || DEFAULT_CLEAR,
    sub: since && hint ? `${since} · ${hint}` : since || (hint ? sentence(hint) : ""),
    alertName: s?.attributes?.friendly_name || cfg.entity,
  };
}

const CSS = `
  /* Icons centre their glyph with flex. As a plain block, ha-icon lays its glyph out on a text line
     and it sits 0.4–3px low (design rule: glyphs are centred on their row, measured). */
  ha-icon { display: inline-flex; align-items: center; justify-content: center; }
  :host { display: block; }
  :host([hidden]) { display: none; }
  /* A single-block card: content 10px from the sides like Mushroom, 12px top and bottom for air.
     No red highlight on the card: it sits on the theme's card background like its neighbours, and
     the red glyph and red stop time carry the alert. */
  ha-card { padding: 12px 10px; container-type: inline-size; }
  /* One centre line: glyph, text block and pill.
     Mushroom measures its 10px from the card's outer edge (its content overlaps the border), so the
     row moves out by the border width. A negative margin, never calc(10px - border) on the padding:
     themes set --ha-card-border-width to a bare 0 (the home view's does), which makes such a calc
     invalid and the padding drop to 0. Here the same 0 only makes the margin invalid, and a margin's
     fallback, 0, is right for a card without a border. */
  .wrap { display: flex; align-items: center; gap: 10px; margin: 0 calc(-1 * var(--ha-card-border-width, 1px)); }
  .head { flex: 1; min-width: 0; display: flex; align-items: center; gap: 10px; }
  /* Mushroom-sized slot: a 24px glyph in 36px, so it sits where a Mushroom shape's glyph does and the
     message starts at edge + 46. Decorative (the pill is the only action), so no circle. */
  .slot { flex: 0 0 36px; height: 36px; display: flex; align-items: center; justify-content: center; }
  .slot ha-icon { --mdc-icon-size: 24px; color: ${C.red}; }
  .txt { flex: 1; min-width: 0; }
  .txt > span { display: block; }
  /* Never cut off: the message wraps. */
  .nm { font-size: 14px; line-height: 20px; font-weight: 500; letter-spacing: .1px; color: var(--primary-text-color); overflow-wrap: break-word; }
  .txt.one .nm { position: relative; top: 1px; } /* alone, a 20px line reads ~1px high next to the glyph */
  .sc { font-size: 12px; line-height: 16px; letter-spacing: .4px; color: ${tx(C.red, 85)}; }
  .sc:empty { display: none; }
  /* Primary pill (36px = the icon slot), neutral, its icon teal: you can tap it. */
  .pill { all: unset; box-sizing: border-box; flex: none; display: inline-flex; align-items: center; justify-content: center; gap: 6px;
    height: 36px; padding: 0 14px 0 10px; border-radius: 18px; cursor: pointer; white-space: nowrap;
    font-size: 13px; font-weight: 600; letter-spacing: .2px; color: var(--primary-text-color);
    background: rgba(var(--rgb-primary-text-color, 33,33,33), .05); -webkit-tap-highlight-color: transparent; }
  .pill ha-icon { --mdc-icon-size: 18px; color: ${C.teal}; }
  .pill[aria-disabled="true"] { opacity: .45; cursor: default; }
  /* When message and pill don't fit on one line (measured in _fit()), the pill takes a full-width
     row under the message, which then has the whole width. */
  .wrap.stacked { flex-wrap: wrap; row-gap: 8px; }
  .wrap.stacked .head { flex: 1 1 100%; }
  .wrap.stacked .pill { flex: 1 1 100%; }
  .pill:active { filter: brightness(.92); }
  .pill:focus-visible { outline: 2px solid var(--primary-color); outline-offset: 1px; }
`;

/* Ink alignment (design rule): every line of a text block starts on the title's vertical line,
   measured on ink rather than boxes – a leading "S" or "1" has its own side bearing. */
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

class ApplianceAlertCard extends HTMLElement {
  static getStubConfig(hass) {
    const ids = Object.keys(hass?.states || {});
    const alert = ids.find((e) => e.startsWith("input_boolean.") && /alert|full/.test(e)) || ids.find((e) => e.startsWith("input_boolean."));
    return { entity: alert || "input_boolean.example_tank_alert" };
  }

  static getConfigForm() {
    return {
      schema: [
        { name: "entity", required: true, selector: { entity: { domain: ["input_boolean", "switch"] } } },
        { name: "since", selector: { entity: { domain: ["input_datetime", "sensor", "datetime"] } } },
        { name: "name", selector: { text: {} } },
        { type: "grid", name: "", schema: [
          { name: "message", selector: { text: {} } },
          { name: "hint", selector: { text: {} } },
          { name: "icon", selector: { icon: {} } },
          { name: "clear_label", selector: { text: {} } },
        ] },
      ],
      computeLabel: (s) =>
        ({
          entity: "Alert (shown while on)",
          since: "Full since",
          name: "Appliance",
          message: "Title",
          hint: "What to do",
          icon: "Icon",
          clear_label: "Button label",
        })[s.name] ?? s.name,
      computeHelper: (s) =>
        ({
          entity: "Clear turns it off. Usually an input_boolean that an automation turns on.",
          since: "An input_datetime (or timestamp sensor) with when the appliance stopped.",
          name: 'Named in the title: "Clothes dryer tank full".',
          message: `Replaces the whole title. Default: "<appliance> tank full", or "${DEFAULT_MESSAGE}" without one.`,
          hint: `After the time. Default: "${DEFAULT_HINT}" (none with your own title).`,
          clear_label: `Default: "${DEFAULT_CLEAR}".`,
        })[s.name],
    };
  }

  setConfig(config) {
    if (!config?.entity) throw new Error("Set entity: the alert to show while on (e.g. input_boolean.clothes_dryer_tank_alert)");
    this._config = { ...config };
    this._built = false;
    this._pending = false;
    if (this._hass) this._render();
  }

  set hass(hass) {
    this._hass = hass;
    this._render();
  }

  /* Home Assistant sets this in the dashboard editor: the card shows there even while the alert is off. */
  set preview(v) {
    this._preview = !!v;
    this._render();
  }

  get preview() {
    return !!this._preview;
  }

  getCardSize() {
    return 1;
  }

  getGridOptions() {
    return { columns: "full", rows: "auto" };
  }

  connectedCallback() {
    // "Since 20:34" becomes "Since Thu 20:34" after midnight.
    clearInterval(this._timer);
    this._timer = setInterval(() => this._render(), 60000);
    this._observe();
    if (this._hass) this._render();
  }

  disconnectedCallback() {
    clearInterval(this._timer);
    this._timer = null;
    this._ro?.disconnect();
  }

  _now() {
    return Date.now();
  }

  _build() {
    const root = this.shadowRoot || this.attachShadow({ mode: "open" });
    root.innerHTML = `<style>${CSS}</style><ha-card>
      <div class="wrap" role="alert">
        <div class="head"><span class="slot"><ha-icon></ha-icon></span><span class="txt"><span class="nm"></span><span class="sc"></span></span></div>
        <button class="pill"><ha-icon icon="mdi:check"></ha-icon><span></span></button>
      </div></ha-card>`;
    root.querySelector(".pill").addEventListener("click", () => this._clear());
    this._built = true;
    this._observe();
    this.ownerDocument.fonts?.ready?.then(() => this._fit());
  }

  _render() {
    if (!this._config || !this._hass) return;
    if (!this._built) this._build();
    const root = this.shadowRoot;
    const m = model(this._hass, this._config, this._now());
    this._m = m;

    // Shown while the alert is on (and always in the editor). Hidden the way conditional cards
    // are: Home Assistant's card wrapper reads `hidden` and drops the card from the section.
    const show = m.active || this.preview;
    if (this.hidden !== !show) {
      this.hidden = !show;
      this.dispatchEvent(new CustomEvent("card-visibility-changed", { detail: { value: show } }));
    }
    if (!m.active) this._pending = false;

    // Only touch what changed, so a tap is never lost mid-update. Compare with the string last
    // written – innerHTML never serialises back to exactly the same text.
    const set = (sel, v) => {
      const n = root.querySelector(sel);
      if (n && n._h !== v) {
        n.innerHTML = v;
        n._h = v;
      }
    };
    const ic = root.querySelector(".slot ha-icon");
    if (ic.getAttribute("icon") !== m.icon) ic.setAttribute("icon", m.icon);
    set(".nm", esc(m.title));
    // In the editor while the alert is off, the line under the title says when the card shows.
    const sub = m.active ? m.sub : `Shows while ${m.alertName} is on`;
    set(".sc", esc(sub));
    root.querySelector(".txt").classList.toggle("one", !sub);
    set(".pill span", esc(m.clear));
    const pill = root.querySelector(".pill");
    const off = !m.active || this._pending;
    if (pill.getAttribute("aria-disabled") !== String(off)) pill.setAttribute("aria-disabled", String(off));

    if (!this._inkQueued) {
      this._inkQueued = true;
      requestAnimationFrame(() => {
        this._inkQueued = false;
        if (!this.shadowRoot) return;
        inkAlign(this.shadowRoot);
        this._fit();
      });
    }
  }

  /* Re-check the layout whenever the card's width changes (rotation, sidebar, column count). */
  _observe() {
    const wrap = this.shadowRoot?.querySelector(".wrap");
    if (!wrap || typeof ResizeObserver === "undefined") return;
    this._ro = this._ro || new ResizeObserver(() => this._fit());
    this._ro.disconnect();
    this._ro.observe(wrap);
  }

  /* Does the pill need its own row? Not while the glyph, the message on one line (and the line
     under it) and the pill at its natural width all fit in the row. Natural widths, so the answer
     is the same whichever layout is showing (no flip-flop). */
  static stacks(available, head, gap, pill) {
    return head + gap + pill > available + 0.5;
  }

  _fit() {
    const root = this.shadowRoot;
    const wrap = root?.querySelector(".wrap");
    if (!wrap || !wrap.clientWidth) return; // not laid out (hidden)
    const range = this.ownerDocument.createRange();
    const contentW = (node) => (range.selectNodeContents(node), range.getBoundingClientRect().width);
    const px = (el, prop) => parseFloat(getComputedStyle(el)[prop]) || 0;
    const nm = root.querySelector(".nm");
    nm.style.whiteSpace = "nowrap";
    const text = Math.max(contentW(nm), contentW(root.querySelector(".sc")));
    nm.style.whiteSpace = "";
    const headEl = root.querySelector(".head");
    const head = root.querySelector(".slot").offsetWidth + px(headEl, "columnGap") + text;
    const p = root.querySelector(".pill");
    const pill = contentW(p) + px(p, "paddingLeft") + px(p, "paddingRight");
    wrap.classList.toggle("stacked", ApplianceAlertCard.stacks(wrap.clientWidth, head, px(wrap, "columnGap"), pill));
  }

  /* Clear turns the alert off at once. The pill rests until the state changes or the call fails. */
  async _clear() {
    const m = this._m;
    if (!m?.active || this._pending) return;
    const id = this._config.entity;
    const domain = id.split(".")[0];
    this._pending = true;
    this._render();
    try {
      await this._hass.callService(["input_boolean", "switch"].includes(domain) ? domain : "homeassistant", "turn_off", { entity_id: id });
    } catch (err) {
      this._pending = false;
      this._render();
      this.dispatchEvent(new CustomEvent("hass-notification", { detail: { message: err?.message || `Couldn't clear ${m.alertName}.` }, bubbles: true, composed: true }));
    }
  }
}

async function registerApplianceAlertCard() {
  await window.customElements.whenDefined("home-assistant");
  if (window.customElements.get(AAC_TAG)) return;
  window.customElements.define(AAC_TAG, ApplianceAlertCard);
  window.customCards = window.customCards || [];
  window.customCards.push({
    type: AAC_TAG,
    name: "Appliance alert",
    description: "An appliance that needs you (a water tank to empty): shown only while its alert is on, with a Clear button.",
  });
  console.info(`%c APPLIANCE-ALERT-CARD %c ${AAC_VERSION} `, "background:#f44336;color:#fff", "");
}

registerApplianceAlertCard();
})();

/* ===== appliance-card 1.2.0 ===== */
(() => {
/*
 * Appliance card – a plug-powered appliance (dehumidifier, air purifier, dryer…) in one card.
 *
 *   type: custom:appliance-card
 *   entity: switch.dehumidifier
 *   name: Bedroom Dehumidifier
 *   power: sensor.dehumidifier_power
 *   energy: sensor.dehumidifier_energy_today
 *   reading: { entity: sensor.bedroom_air_quality_humidity, name: Humidity }
 *   navigation_path: /lovelace/dehumidifier
 *   schedule:
 *     turn_on:  { automation: automation.dehumidifier_on, above: input_number.dehumidifier_on_above,
 *                 from: input_datetime.dehumidifier_on_from, until: input_datetime.dehumidifier_on_until }
 *     turn_off: { automation: automation.dehumidifier_off, at: input_datetime.dehumidifier_off_at }
 *     presence: input_boolean.home_master
 *
 * Head row: the icon circle (orange while on – power, like a lit room – grey while off),
 * "Name · Running" and, under it, what the automation does next, read from the same helpers the
 * automation uses ("On at 17:30", "Off at 09:00", "On above 62% · from 21:15"; an off time with a
 * date counts down: "Off in 11 h 54 min · at 19:45", or "Paused · 2 h 27 min left" while the
 * automation holds the countdown), so the card can't disagree with it. At the end, the
 * power pill, as on the printer card: "On | 252 W" (orange) while on, "Off" while off. The left
 * half switches the plug at once, the watts open the power sensor.
 * Below: the reading, how long it has been on (or since when it is off), today's energy and cost,
 * split by straight dividers. Anywhere but the pill opens the appliance's own dashboard.
 */

const AC_VERSION = "1.2.0";
const AC_TAG = "appliance-card";

const C = {
  grey: "var(--grey-color, #9e9e9e)",
  orange: "var(--orange-color, #ff9800)",
};
const tint = (c, p) => `color-mix(in srgb, ${c} ${p}%, transparent)`;
const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const num = (v) => (v === null || v === undefined || v === "" || !isFinite(Number(v)) ? null : Number(v));
const fmt = (n, d = 0) => (n === null ? "–" : n.toLocaleString("en-GB", { minimumFractionDigits: d, maximumFractionDigits: d }));
const isEntity = (v) => typeof v === "string" && /^[a-z_]+\.\w+$/.test(v);
const LIVE = (s) => s && s !== "unavailable" && s !== "unknown";

/* 45 min, 1 h 23 min, 3 h, 2 d (design rule: a space, short units). */
function dur(ms) {
  const m = Math.max(0, Math.floor(ms / 60000));
  if (m < 1) return "<1 min";
  if (m < 60) return `${m} min`;
  if (m < 1440) return m % 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m / 60} h`;
  return `${Math.floor(m / 1440)} d`;
}

/* Clock parts of a moment in a time zone (undefined = the browser's). */
function zoned(ms, tz) {
  const parts = {};
  for (const p of new Intl.DateTimeFormat("en-GB", {
    timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).formatToParts(new Date(ms)))
    parts[p.type] = p.value;
  return { day: `${parts.year}-${parts.month}-${parts.day}`, min: Number(parts.hour) * 60 + Number(parts.minute), hm: `${parts.hour}:${parts.minute}` };
}

/* A moment near now, past or future: "07:00" on the same day, "Tue 18:10" within a week either
   side, "4 Oct" further away. */
function clock(ms, now, tz) {
  const a = zoned(ms, tz);
  if (a.day === zoned(now, tz).day) return a.hm;
  const days = Math.abs(now - ms) / 864e5;
  const opts = days < 6.5 ? { weekday: "short" } : { day: "numeric", month: "short" };
  const d = new Intl.DateTimeFormat("en-GB", { ...opts, timeZone: tz }).format(new Date(ms));
  return days < 6.5 ? `${d} ${a.hm}` : d;
}

/* A time helper (input_datetime "21:15:00") or a literal "21:15" → minutes and "21:15". */
function timeOf(hass, v) {
  const raw = isEntity(v) ? hass.states[v]?.state : v;
  const m = /^(\d{1,2}):(\d{2})/.exec(String(raw ?? ""));
  if (!m) return null;
  return { min: Number(m[1]) * 60 + Number(m[2]), hm: `${m[1].padStart(2, "0")}:${m[2]}` };
}

/* A dated moment → epoch ms: an input_datetime with a date and a time (read through its timestamp
   attribute; the state is local time with no zone), or a timestamp sensor (ISO state). Anything
   else – a time-only helper, a literal, unavailable – is null and left to timeOf. */
function momentOf(hass, v) {
  const s = isEntity(v) ? hass.states[v] : null;
  if (!s || !LIVE(s.state)) return null;
  const a = s.attributes || {};
  if (v.startsWith("input_datetime.")) return a.has_date && a.has_time && num(a.timestamp) !== null ? num(a.timestamp) * 1000 : null;
  if (a.device_class === "timestamp") {
    const t = Date.parse(s.state);
    return Number.isFinite(t) ? t : null;
  }
  return null;
}

/* A value with its unit: "62%", "21.4°", "612 ppm"; µg/m³ is left out (the label says PM2.5).
   Home Assistant spells it with a Greek mu (μg/m³); some integrations use the micro sign. */
const PER_M3 = (unit) => unit === "μg/m³" || unit === "µg/m³";
function withUnit(v, unit) {
  if (!unit || PER_M3(unit)) return v;
  return unit === "%" || unit.startsWith("°") ? `${v}${unit}` : `${v} ${unit}`;
}

/* Decimals for a reading, by the house formats first – whole numbers for %, ppm, µg/m³ and W
   ("52%", not the sensor's 52.43), one for degrees – else the entity's display precision, else 1. */
function decimals(hass, id, unit) {
  if (unit === "%" || unit === "ppm" || unit === "W" || PER_M3(unit)) return 0;
  if (unit && unit.startsWith("°")) return 1;
  const p = hass.entities?.[id]?.display_precision;
  return typeof p === "number" ? p : unit ? 1 : 0;
}

/* A threshold: an input_number / number / sensor entity, or a plain number; unit from the entity,
   else the reading's. */
function threshold(hass, v, fallbackUnit) {
  const s = isEntity(v) ? hass.states[v] : null;
  const n = num(s ? s.state : v);
  if (n === null) return null;
  const unit = s?.attributes?.unit_of_measurement ?? fallbackUnit;
  return withUnit(fmt(n, Number.isInteger(n) ? 0 : 1), unit);
}

/* Someone home: an input_boolean / binary_sensor on, a person or device tracker at home, a zone with people in it. */
function present(hass, id) {
  const s = hass.states[id]?.state;
  if (!LIVE(s)) return true; // unknown presence never hides the schedule
  if (id.startsWith("zone.")) return Number(s) > 0;
  return s === "on" || s === "home";
}

function kwh(s) {
  const v = num(s?.state);
  if (v === null) return null;
  const u = s.attributes?.unit_of_measurement;
  return u === "Wh" ? v / 1000 : u === "MWh" ? v * 1000 : v;
}

function money(v, currency) {
  if (v === null || !currency) return null;
  try {
    return new Intl.NumberFormat("en-GB", { style: "currency", currency }).format(v);
  } catch (e) {
    return `${v.toFixed(2)} ${currency}`;
  }
}

/* Costs (design rule): under a pound in pence – "7p", under a penny "0.5p" – and from a pound up
   as money, "£1.23"; the same for cents in euros and dollars. Other currencies always as money. */
const MINOR = { GBP: "p", EUR: "c", USD: "¢" };
function cost(v, currency) {
  if (v === null || v === undefined || !Number.isFinite(v) || !currency) return null;
  const unit = MINOR[currency];
  // Rounded to the penny first, so 99.5p reads £1.00 (never "100p", nor £0.99 from 0.995).
  const q = Math.round(Math.abs(v) * 100);
  if (!unit || q >= 100) return money((v < 0 ? -q : q) / 100, currency);
  const c = v * 100;
  return `${c > 0 && c < 0.95 ? c.toFixed(1) : Math.round(c)}${unit}`;
}

/* The price per kWh: the card's own setting, else the grid price in the Energy settings. */
async function findPrice(hass, cfg) {
  if (isEntity(cfg.price)) return { entity: cfg.price };
  if (num(cfg.price) !== null) return { value: num(cfg.price) };
  try {
    const prefs = await hass.callWS({ type: "energy/get_prefs" });
    const flows = [];
    for (const src of prefs.energy_sources || []) {
      if (src.type !== "grid") continue;
      if (src.stat_energy_from) flows.push(src);
      for (const f of src.flow_from || []) flows.push(f);
    }
    const f = flows[0];
    if (f?.entity_energy_price) return { entity: f.entity_energy_price };
    if (typeof f?.number_energy_price === "number") return { value: f.number_energy_price };
  } catch (e) {
    /* Energy not set up, or no permission: the cost is left out. */
  }
  return null;
}

/*
 * When the current on (or off) run began, from the history. Unavailable and unknown don't break a
 * run (a restart makes the plug unavailable for a moment, and its last_changed would claim it has
 * only just switched), and neither does a flick shorter than a minute (on and straight off again):
 * "Off since 07:00", not "since the 3 seconds at 17:04". The first row is the oldest we have – the
 * state at the window's start, or the oldest the recorder kept – so a run that begins there
 * started at least that long ago (`open`).
 */
const FLICK_MS = 60000;
function runStart(rows, current) {
  // On/off segments, oldest first, with neighbours of the same state merged.
  const seg = [];
  for (const r of rows || []) {
    if (r.s !== "on" && r.s !== "off") continue;
    const t = (r.lc ?? r.lu) * 1000;
    if (!seg.length || seg[seg.length - 1].s !== r.s) seg.push({ s: r.s, t });
  }
  // Drop flicks (any but the current run), then merge again.
  const kept = [];
  seg.forEach((g, i) => {
    const next = seg[i + 1];
    if (next && next.t - g.t < FLICK_MS && i > 0) return;
    if (kept.length && kept[kept.length - 1].s === g.s) return;
    kept.push(g);
  });
  const last = kept[kept.length - 1];
  if (!last || last.s !== current) return null;
  return { t: last.t, open: kept.length === 1 && last === seg[0] };
}

/*
 * The line under the name: what the automation does next, built from the helpers it uses.
 * While on: the turn_off rule ("Off at 09:00"); while off: the turn_on rule ("On at 17:30",
 * "On above 62% · from 21:15", "… · until 06:50" inside the window). An `at` with a date is a
 * moment, so the line counts down to it: "Off in 11 h 54 min · at 19:45" ("Off now" once it has
 * passed and the automation is about to act). "Schedule off" when the rule's automation (or the
 * toggle that enables it) is off; "Paused while away" when it only runs with someone home;
 * "Paused · 2 h 27 min left" while the rule's `paused` entity is on (the time left is `at` minus
 * `paused_since`, both moments; plain "Paused" when either can't be read).
 * Time-of-day helpers are read in the server's zone (`tz`), where the automation runs; a dated
 * moment is shown in the user's (`shownTz`), like every other time on the card.
 */
function ruleLine(hass, cfg, isOn, now, tz, shownTz) {
  const sch = cfg.schedule;
  const rule = sch && (isOn ? sch.turn_off : sch.turn_on);
  if (!rule) return [];
  if (rule.automation && hass.states[rule.automation]?.state !== "on") return ["Schedule off"];
  if (!isOn && sch.presence && !present(hass, sch.presence)) return ["Paused while away"];
  if (rule.paused && hass.states[rule.paused]?.state === "on") {
    // The countdown is on hold (a dryer with a full tank): the time it had left when it stopped
    // stays fixed until the automation resumes it and moves the moment later.
    const when = rule.at ? momentOf(hass, rule.at) : null;
    const since = rule.paused_since ? momentOf(hass, rule.paused_since) : null;
    return when !== null && since !== null && when > since ? ["Paused", `${dur(when - since)} left`] : ["Paused"];
  }
  if (rule.text) return String(rule.text).split(" · ");
  const unit = cfg.reading?.entity ? hass.states[cfg.reading.entity]?.attributes?.unit_of_measurement : undefined;
  let head = isOn ? "Off" : "On";
  let any = false;
  const above = rule.above !== undefined ? threshold(hass, rule.above, unit) : null;
  const below = rule.below !== undefined ? threshold(hass, rule.below, unit) : null;
  const when = rule.at ? momentOf(hass, rule.at) : null;
  const at = rule.at && when === null ? timeOf(hass, rule.at) : null;
  if (above) (head += ` above ${above}`), (any = true);
  if (below) (head += ` below ${below}`), (any = true);
  if (at) (head += ` at ${at.hm}`), (any = true);
  const parts = [];
  if (when !== null) {
    if (when > now) {
      head += ` in ${dur(when - now)}`;
      parts.push(`at ${clock(when, now, shownTz)}`);
    } else head += " now";
    any = true;
  }
  const from = rule.from ? timeOf(hass, rule.from) : null;
  const until = rule.until ? timeOf(hass, rule.until) : null;
  if (from && until) {
    const t = zoned(now, tz).min;
    const inside = from.min <= until.min ? t >= from.min && t < until.min : t >= from.min || t < until.min;
    parts.push(inside ? `until ${until.hm}` : `from ${from.hm}`);
    any = true;
  }
  return any ? [head, ...parts] : [];
}

/* The card's whole view of the appliance: everything the DOM shows, as plain values. */
function model(hass, cfg, now, run, price) {
  const S = hass.states;
  const sw = S[cfg.entity];
  const state = sw?.state;
  const live = LIVE(state);
  const isOn = state === "on";
  const name = cfg.name || sw?.attributes?.friendly_name || cfg.entity;
  const ps = cfg.power ? S[cfg.power] : null;
  const watts = ps && LIVE(ps.state) ? num(ps.state) : null;
  const idleBelow = num(cfg.idle_below) ?? 2;
  const word = !live ? "Unavailable" : !isOn ? "Off" : watts !== null && watts < idleBelow ? "Idle" : cfg.power ? "Running" : "On";
  // Under the browser's or the server's zone, as the user set in their profile.
  const tz = hass.locale?.time_zone === "server" ? hass.config?.time_zone : undefined;
  const serverTz = hass.config?.time_zone;

  const stats = [];
  const r = cfg.reading;
  if (r?.entity) {
    const rs = S[r.entity];
    const unit = rs?.attributes?.unit_of_measurement;
    const v = rs && LIVE(rs.state) ? num(rs.state) : null;
    const label = r.name || { humidity: "Humidity", temperature: "Temperature", pm25: "PM2.5", pm10: "PM10", carbon_dioxide: "CO₂" }[rs?.attributes?.device_class] || rs?.attributes?.friendly_name || r.entity;
    stats.push({ v: v === null ? "–" : withUnit(fmt(v, decimals(hass, r.entity, unit)), unit), l: label });
  }
  if (live) {
    if (!run) stats.push({ v: "–", l: isOn ? "On for" : "Off since" });
    else if (run.open) stats.push({ v: `${Math.max(1, Math.floor((now - run.t) / 864e5))} d+`, l: isOn ? "On for" : "Off for" });
    else if (isOn) stats.push({ v: dur(now - run.t), l: "On for" });
    else stats.push({ v: clock(run.t, now, tz), l: "Off since" });
  }
  if (cfg.energy) {
    const k = kwh(S[cfg.energy]);
    stats.push({ v: k === null ? "–" : `${k === 0 ? "0" : fmt(k, k < 10 ? 2 : k < 100 ? 1 : 0)} kWh`, l: "Today" });
    const p = price ? (price.entity ? num(S[price.entity]?.state) : price.value) : null;
    const spent = k !== null && p !== null && p !== undefined ? cost(k * p, hass.config?.currency) : null;
    if (spent) stats.push({ v: spent, l: "Today's cost" });
  }

  return {
    live, isOn, name, word, watts,
    icon: cfg.icon || sw?.attributes?.icon || "mdi:power-plug",
    // The circle shows the state: on is power (orange, as a lit room and the pill), off is grey.
    color: isOn ? C.orange : C.grey,
    rule: live ? ruleLine(hass, cfg, isOn, now, serverTz, tz) : [],
    stats,
  };
}

const CSS = `
  /* Icons centre their glyph with flex. As a plain block, ha-icon lays its glyph out on a text line
     and it sits 0.4–3px low (design rule: glyphs are centred on their row, measured). */
  ha-icon { display: inline-flex; align-items: center; justify-content: center; }
  ha-icon[hidden] { display: none; }
  :host { display: block; }
  /* Spacing follows Mushroom: content starts 10px from the card edge, the name at edge + 46. */
  ha-card { padding: 10px; container-type: inline-size; cursor: pointer; -webkit-tap-highlight-color: transparent; }
  /* One centre line: circle, text block and pill. */
  .head { display: flex; align-items: center; gap: 10px; }
  /* The circle and the text are one button (the keyboard's way to the dashboard); a tap anywhere
     but the pill goes there too. */
  .open { all: unset; box-sizing: border-box; flex: 1; min-width: 0; display: flex; align-items: center; gap: 10px;
    cursor: pointer; border-radius: 18px; -webkit-tap-highlight-color: transparent; }
  .shape { flex: 0 0 36px; width: 36px; height: 36px; border-radius: 50%; display: flex; align-items: center; justify-content: center;
    transition: background-color 180ms; }
  .shape ha-icon { --mdc-icon-size: 24px; transition: color 180ms; }
  .txt { flex: 1; min-width: 0; }
  .txt > span { display: block; }
  /* Never cut off: the name wraps, and the state word moves to the next line whole, the dot
     staying with the name. */
  .nm { font-size: 14px; line-height: 20px; font-weight: 500; letter-spacing: .1px; color: var(--primary-text-color); overflow-wrap: break-word; }
  .nm .st { font-weight: 400; color: var(--secondary-text-color); white-space: nowrap; }
  .sc { font-size: 12px; line-height: 16px; letter-spacing: .4px; color: var(--secondary-text-color); }
  .sc:empty { display: none; }
  .sc .p { white-space: nowrap; }
  /* The power pill, as on the printer card: the plug half switches, the watts open the sensor. */
  .pill { flex: none; display: inline-flex; align-items: stretch; height: 36px; border-radius: 18px;
    font-size: 13px; font-weight: 600; letter-spacing: .2px; white-space: nowrap; cursor: default;
    background: rgba(var(--rgb-primary-text-color, 33,33,33), .05); color: var(--secondary-text-color); }
  .pill[hidden], .pill button[hidden] { display: none; }
  .pill button { all: unset; box-sizing: border-box; display: inline-flex; align-items: center; gap: 6px; cursor: pointer;
    -webkit-tap-highlight-color: transparent; }
  .pill .tog { padding: 0 12px 0 10px; }
  .pill .tog:has(+ .w[hidden]) { padding-right: 14px; }
  .pill .w { padding: 0 14px 0 10px; border-left: 1px solid color-mix(in srgb, currentColor 25%, transparent); }
  .pill ha-icon { --mdc-icon-size: 18px; color: ${C.grey}; }
  .pill.on { background: ${tint(C.orange, 18)}; color: color-mix(in srgb, ${C.orange} 70%, var(--primary-text-color)); }
  .pill.on ha-icon { color: ${C.orange}; }
  /* Today's numbers, split by straight 1px dividers (as on the printer card). */
  .stats { display: grid; grid-template-columns: repeat(var(--n, 4), minmax(0, 1fr)); margin: 10px 0 0; text-align: center; }
  .stats:empty { display: none; }
  .stats > div { display: grid; align-content: start; min-width: 0; border-left: 1px solid var(--divider-color, rgba(0,0,0,.12)); }
  .stats > div:first-child { border-left: none; }
  .stats b { font-size: 14px; line-height: 20px; font-weight: 500; color: var(--primary-text-color); white-space: nowrap; }
  .stats span { font-size: 11px; line-height: 14px; letter-spacing: .4px; color: var(--secondary-text-color); overflow-wrap: break-word; padding: 0 4px; }
  .open:active, .pill button:active, .stats:active { filter: brightness(.92); }
  .open:focus-visible, .pill button:focus-visible { outline: 2px solid var(--primary-color); outline-offset: 1px; }
`;

/* Ink alignment (design rule): every line of a text block starts on the title's vertical line,
   measured on ink rather than boxes – a leading "1" or "O" has its own side bearing. */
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

class ApplianceCard extends HTMLElement {
  static getStubConfig(hass) {
    const sw = Object.keys(hass?.states || {}).find((e) => e.startsWith("switch."));
    return { entity: sw || "switch.example" };
  }

  static getConfigForm() {
    return {
      schema: [
        { name: "entity", required: true, selector: { entity: { domain: ["switch", "input_boolean", "fan", "light", "humidifier"] } } },
        { type: "grid", name: "", schema: [
          { name: "name", selector: { text: {} } },
          { name: "icon", selector: { icon: {} } },
        ] },
        { type: "grid", name: "", schema: [
          { name: "power", selector: { entity: { domain: "sensor", device_class: "power" } } },
          { name: "energy", selector: { entity: { domain: "sensor", device_class: "energy" } } },
        ] },
        { name: "reading", type: "grid", schema: [
          { name: "entity", selector: { entity: { domain: "sensor" } } },
          { name: "name", selector: { text: {} } },
        ] },
        { type: "grid", name: "", schema: [
          { name: "navigation_path", selector: { navigation: {} } },
          { name: "price", selector: { text: {} } },
        ] },
        { name: "idle_below", selector: { number: { min: 0, max: 100, step: 0.5, mode: "box", unit_of_measurement: "W" } } },
        { name: "schedule", selector: { object: {} } },
      ],
      computeLabel: (s) =>
        ({
          entity: "Plug or switch",
          name: "Name",
          icon: "Icon",
          power: "Power (W)",
          energy: "Energy today (kWh)",
          reading: "Reading",
          navigation_path: "Tap opens",
          price: "Price per kWh (or a sensor)",
          idle_below: "Idle below",
          schedule: "Schedule (YAML)",
        })[s.name] ?? s.name,
      computeHelper: (s) =>
        ({
          reading: "Shown first in the numbers, e.g. the room's humidity.",
          price: "Leave empty to use the grid price from Settings → Energy.",
          idle_below: "On but drawing less than this shows as Idle (default 2 W).",
          schedule:
            "turn_on / turn_off: { automation, at, above, below, from, until, text, paused, paused_since } – the helpers the automation uses (an `at` with a date counts down; `paused` on holds it); presence: who must be home. See the README.",
        })[s.name],
    };
  }

  setConfig(config) {
    if (!config?.entity) throw new Error("Set entity: the appliance's plug or switch (e.g. switch.dehumidifier)");
    this._config = { ...config };
    this._built = false;
    this._price = undefined;
    this._runKey = null;
    this._run = null;
    if (this._hass) this._render();
  }

  set hass(hass) {
    this._hass = hass;
    this._render();
  }

  getCardSize() {
    return 2;
  }

  getGridOptions() {
    return { columns: "full", rows: "auto" };
  }

  connectedCallback() {
    // Durations ("On for 45 min") and the rule's window move with the clock.
    clearInterval(this._timer);
    this._timer = setInterval(() => this._render(), 30000);
    if (this._hass) this._render();
  }

  disconnectedCallback() {
    clearInterval(this._timer);
    this._timer = null;
  }

  _now() {
    return Date.now();
  }

  _build() {
    const root = this.shadowRoot || this.attachShadow({ mode: "open" });
    root.innerHTML = `<style>${CSS}</style><ha-card>
      <div class="head">
        <button class="open"><span class="shape"><ha-icon></ha-icon></span><span class="txt"><span class="nm"></span><span class="sc"></span></span></button>
        <div class="pill"><button class="tog"><ha-icon></ha-icon><span></span></button><button class="w"><span></span></button></div>
      </div>
      <div class="stats"></div></ha-card>`;
    root.querySelector("ha-card").addEventListener("click", (e) => {
      if (!e.target.closest(".pill")) this._open();
    });
    root.querySelector(".tog").addEventListener("click", () => this._toggle());
    root.querySelector(".w").addEventListener("click", () => this._more(this._config.power));
    this._built = true;
  }

  _render() {
    if (!this._config || !this._hass) return;
    if (!this._built) this._build();
    const hass = this._hass;
    const cfg = this._config;
    const root = this.shadowRoot;
    const now = this._now();
    this._loadRun();
    if (cfg.energy && this._price === undefined) {
      this._price = null;
      findPrice(hass, cfg).then((p) => {
        this._price = p;
        this._render();
      });
    }
    const m = model(hass, cfg, now, this._run, this._price);
    this._m = m;

    // Only touch what changed, so a tap is never lost mid-update. Compare with the string last
    // written – innerHTML never serialises back to exactly the same text.
    const set = (sel, v) => {
      const n = root.querySelector(sel);
      if (n && n._h !== v) {
        n.innerHTML = v;
        n._h = v;
      }
    };
    const shape = root.querySelector(".shape");
    const bg = tint(m.color, 20);
    if (shape.style.background !== bg) shape.style.background = bg;
    const ic = shape.querySelector("ha-icon");
    if (ic.getAttribute("icon") !== m.icon) ic.setAttribute("icon", m.icon);
    if (ic.style.color !== m.color) ic.style.color = m.color;
    set(".nm", `${esc(m.name)}<span class="st">&nbsp;· ${esc(m.word)}</span>`);
    set(".sc", m.rule.map((p, i) => `<span class="p">${esc(p)}${i < m.rule.length - 1 ? "&nbsp;·" : ""}</span>`).join(" "));

    const pill = root.querySelector(".pill");
    pill.hidden = !m.live;
    pill.classList.toggle("on", m.isOn);
    const tog = pill.querySelector(".tog");
    const plugIcon = m.isOn ? "mdi:power-plug" : "mdi:power-plug-off";
    const ti = tog.querySelector("ha-icon");
    if (ti.getAttribute("icon") !== plugIcon) ti.setAttribute("icon", plugIcon);
    set(".tog span", m.isOn ? "On" : "Off");
    tog.setAttribute("aria-pressed", String(m.isOn));
    tog.setAttribute("aria-label", `${m.name} plug`);
    const w = pill.querySelector(".w");
    const showW = m.isOn && m.watts !== null;
    if (w.hidden !== !showW) w.hidden = !showW;
    set(".w span", showW ? `${fmt(m.watts)} W` : "");

    const stats = root.querySelector(".stats");
    stats.style.setProperty("--n", String(m.stats.length || 1));
    set(".stats", m.stats.map((s) => `<div><b>${esc(s.v)}</b><span>${esc(s.l)}</span></div>`).join(""));

    if (!this._inkQueued) {
      this._inkQueued = true;
      requestAnimationFrame(() => {
        this._inkQueued = false;
        if (this.shadowRoot) inkAlign(this.shadowRoot);
      });
    }
  }

  /* Look up when the current on/off run began, once per state change. */
  async _loadRun() {
    const hass = this._hass;
    const id = this._config.entity;
    const s = hass.states[id];
    if (!s || !["on", "off"].includes(s.state) || typeof hass.callWS !== "function") return;
    const key = `${s.state}|${s.last_changed}`;
    if (this._runKey === key) return;
    this._runKey = key;
    this._run = null;
    try {
      const from = this._now() - 10 * 864e5;
      const res = await hass.callWS({
        type: "history/history_during_period", start_time: new Date(from).toISOString(), entity_ids: [id],
        minimal_response: true, no_attributes: true, significant_changes_only: false,
      });
      if (this._runKey !== key) return;
      this._run = runStart(res?.[id], s.state);
    } catch (e) {
      this._run = null; // no history (recorder off, no permission): the cell shows "–"
    }
    this._render();
  }

  _open() {
    const path = this._config.navigation_path;
    if (path) {
      history.pushState(null, "", path);
      this.dispatchEvent(new CustomEvent("location-changed", { detail: { replace: false }, bubbles: true, composed: true }));
    } else {
      this._more(this._config.entity);
    }
  }

  _more(id) {
    if (id) this.dispatchEvent(new CustomEvent("hass-more-info", { detail: { entityId: id }, bubbles: true, composed: true }));
  }

  /* The plug switches at once, both ways (as the old toggle did). */
  _toggle() {
    const m = this._m;
    if (!m?.live) return;
    const id = this._config.entity;
    const [domain] = id.split(".");
    this._call(domain, m.isOn ? "turn_off" : "turn_on", { entity_id: id }, `turn ${m.name} ${m.isOn ? "off" : "on"}`);
  }

  /* HA's own message when it has one, else "Couldn't <what you tried>." – never an entity id. */
  async _call(domain, service, data, what) {
    try {
      await this._hass.callService(domain, service, data);
    } catch (err) {
      this.dispatchEvent(new CustomEvent("hass-notification", { detail: { message: err?.message || `Couldn't ${what}.` }, bubbles: true, composed: true }));
    }
  }
}

async function registerApplianceCard() {
  await window.customElements.whenDefined("home-assistant");
  if (window.customElements.get(AC_TAG)) return;
  window.customElements.define(AC_TAG, ApplianceCard);
  window.customCards = window.customCards || [];
  window.customCards.push({
    type: AC_TAG,
    name: "Appliance",
    description: "A plug-powered appliance: state, what its automation does next, a power pill, and today's reading, run time, energy and cost.",
  });
  console.info(`%c APPLIANCE-CARD %c ${AC_VERSION} `, "background:#ff9800;color:#fff", "");
}

registerApplianceCard();
})();

/* ===== bin-day-card 1.1.0 ===== */
(() => {
/*
 * Bin day card – which bins go out, the evening before and on collection day, at the top of the home view.
 *
 *   type: custom:bin-day-card
 *   calendar: calendar.bin_collections
 *   tonight_from: input_datetime.bins_tonight_alert_from
 *   today_from: input_datetime.bins_today_alert_from
 *   tonight_done: input_datetime.bins_tonight_alert_done_for
 *   today_done: input_datetime.bins_today_alert_done_for
 *   bins:
 *     - match: Food
 *       icon: mdi:food-apple
 *       color: green
 *     - match: Refuse
 *       icon: mdi:trash-can
 *       color: brown
 *
 * The collections come from a calendar: one all-day event per bin, as the Waste Collection Schedule
 * integration makes them (a Local Calendar with repeating events works the same way). Two alerts,
 * each a row like the appliance alert card's:
 *
 * - "Take the bins out tonight" from `tonight_from` (default 18:00) on the evening before a
 *   collection, and after midnight "Take the bins out now", until the collection-day alert takes
 *   over. Red glyph: something to do now.
 * - "Bins to be collected today" from `today_from` (default 07:00, when the lorry starts) until the
 *   end of collection day. Amber glyph: a heads-up.
 *
 * Under the title, the bins collected, each with its glyph in the bin's own colour (brown refuse,
 * black recycling…), then a Done pill. Done stores that collection's date in the alert's own date
 * helper, so the alert stays away on every phone until the next collection. The two alerts have
 * separate helpers: Done on one never hides the other.
 *
 * The card shows only while an alert is due and takes no room otherwise: it hides itself the way
 * Home Assistant's conditional cards do (in the dashboard editor it stays visible, with the next
 * collection). The glyph is decorative, so no circle; only the glyph carries the colour, and the
 * card keeps the theme's own background.
 */

const BDC_VERSION = "1.1.0";
const BDC_TAG = "bin-day-card";

const C = {
  teal: "var(--teal-color, #009688)",
  red: "var(--red-color, #f44336)",
  amber: "var(--amber-color, #ffc107)",
  grey: "var(--grey-color, #9e9e9e)",
};
const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const LIVE = (s) => s && s !== "unavailable" && s !== "unknown";

const DEFAULT_ICON = "mdi:trash-can";
const DEFAULT_FROM = "18:00"; //     the evening alert starts, the day before
const DEFAULT_DAY_FROM = "07:00"; // the collection-day alert takes over
const TONIGHT_TITLE = "Take the bins out tonight";
const MORNING_TITLE = "Take the bins out now"; // the same alert after midnight
const TODAY_TITLE = "Bins to be collected today";
const DONE_LABEL = "Done";
const DAY = 864e5;
const REFRESH = 30 * 60e3; // re-read the calendar every half hour,
const RETRY = 5 * 60e3; //    and five minutes after a failed read
const AHEAD = 16; //          days read ahead: the next fortnightly collection, for the editor preview

/* Home Assistant's named colours (the colour picker's), with the theme variable each one follows.
   Black follows the text colour, so a black bin stays visible on a dark theme. */
const NAMED = {
  red: "#f44336", pink: "#e91e63", purple: "#926bc7", "deep-purple": "#6e41ab", indigo: "#3f51b5",
  blue: "#2196f3", "light-blue": "#03a9f4", cyan: "#00bcd4", teal: "#009688", green: "#4caf50",
  "light-green": "#8bc34a", lime: "#cddc39", yellow: "#ffeb3b", amber: "#ffc107", orange: "#ff9800",
  "deep-orange": "#ff6f22", brown: "#795548", grey: "#9e9e9e", "blue-grey": "#607d8b",
  "light-grey": "#bdbdbd", "dark-grey": "#606060", white: "#ffffff", disabled: "#bdbdbd",
};
/* A bin colour as CSS – only values that are safe inside a style attribute, else null. */
function binColor(c) {
  const v = String(c ?? "").trim().toLowerCase();
  if (!v) return null;
  if (v === "black") return "var(--primary-text-color)";
  if (v === "primary" || v === "accent") return `var(--${v}-color)`;
  if (NAMED[v]) return `var(--${v}-color, ${NAMED[v]})`;
  if (/^#[0-9a-f]{3,8}$/.test(v) || /^(rgb|rgba|hsl|hsla)\([\d\s.,%/]+\)$/.test(v)) return v;
  return null;
}

/* What a collection looks like when the config doesn't say: by the words in its name. Order
   matters ("Garden waste" is garden, "Glass recycling" is glass). */
const KINDS = [
  [/food|kitchen|caddy|organic|compost|bio/i, "mdi:food-apple", "green"],
  [/garden|green waste|yard|grass/i, "mdi:leaf", "green"],
  [/glass|bottle/i, "mdi:bottle-wine", "cyan"],
  [/recycl/i, "mdi:recycle", "blue"],
  [/paper|card/i, "mdi:newspaper-variant-outline", "blue"],
  [/refuse|general|rubbish|residual|landfill|waste|trash|garbage/i, "mdi:trash-can", "grey"],
];
const kindOf = (s) => KINDS.find(([re]) => re.test(s)) || [null, "mdi:trash-can-outline", "grey"];

/* The bins of one day, from the calendar's event names: each matched to the first configured bin
   whose `match` it contains (any case), in the config's order; anything unmatched still shows,
   under its own name, after them. Never hidden – an unexpected collection is still a collection. */
function resolveBins(summaries, cfgBins) {
  const out = [];
  summaries.forEach((summary, n) => {
    const s = String(summary ?? "").trim();
    if (!s) return;
    const i = cfgBins.findIndex((b) => s.toLowerCase().includes(String(b.match).trim().toLowerCase()));
    const b = i >= 0 ? cfgBins[i] : {};
    const [, icon, color] = kindOf(s);
    const name = String(b.name ?? "").trim() || s;
    if (out.some((x) => x.name === name)) return;
    out.push({
      name,
      icon: String(b.icon ?? "").trim() || icon,
      color: binColor(b.color) || binColor(color),
      order: i >= 0 ? i : cfgBins.length + n,
    });
  });
  return out.sort((a, b) => a.order - b.order);
}

/* Clock parts of a moment in a time zone (undefined = the browser's): the day and minutes since midnight. */
function zoned(ms, tz) {
  const p = {};
  for (const x of new Intl.DateTimeFormat("en-GB", {
    timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).formatToParts(new Date(ms)))
    p[x.type] = x.value;
  return { day: `${p.year}-${p.month}-${p.day}`, min: Number(p.hour) * 60 + Number(p.minute) };
}
/* A calendar day plus n days (calendar arithmetic, so clock changes don't matter). */
function addDays(day, n) {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}
/* "Wed 21 Oct" for a calendar day. */
function dayLabel(day) {
  const [y, m, d] = day.split("-").map(Number);
  return new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" }).format(
    new Date(Date.UTC(y, m - 1, d)),
  );
}
/* The day an event falls on: an all-day event's date, or a timed event's start in the home's time zone. */
function eventDay(ev, tz) {
  const s = ev?.start;
  if (typeof s?.date === "string" && /^\d{4}-\d{2}-\d{2}/.test(s.date)) return s.date.slice(0, 10);
  const t = Date.parse(s?.dateTime ?? "");
  return Number.isFinite(t) ? zoned(t, tz).day : null;
}
/* Minutes since midnight from "18:00", or from a time entity (input_datetime with a time, time.*). */
function minutesOf(v, hass) {
  const parse = (str) => {
    const m = /(?:^|[\sT])(\d{1,2}):(\d{2})(?::\d{2})?$/.exec(String(str ?? "").trim());
    return m && +m[1] < 24 && +m[2] < 60 ? +m[1] * 60 + +m[2] : null;
  };
  const lit = parse(v);
  if (lit !== null) return lit;
  const s = hass.states[v];
  if (!s || !LIVE(s.state)) return null;
  const { hour, minute } = s.attributes || {};
  if (Number.isFinite(hour) && Number.isFinite(minute) && s.attributes.has_time !== false) return hour * 60 + minute;
  return parse(s.state);
}
/* The date a Done helper holds ("2026-10-21"), or null. */
function dayOf(s) {
  const m = s && LIVE(s.state) ? /^(\d{4}-\d{2}-\d{2})/.exec(s.state) : null;
  return m ? m[1] : null;
}

/* The card's whole view: which alerts are due, as plain values. */
function model(hass, cfg, events, now) {
  const tz = hass.locale?.time_zone === "server" ? hass.config?.time_zone : undefined;
  const z = zoned(now, tz);
  const today = z.day;
  const tomorrow = addDays(today, 1);
  const cfgBins = Array.isArray(cfg.bins) ? cfg.bins.filter((b) => b && String(b.match ?? "").trim()) : [];
  const byDay = new Map();
  for (const ev of events || []) {
    const d = eventDay(ev, tz);
    if (!d || d < today) continue;
    if (!byDay.has(d)) byDay.set(d, []);
    byDay.get(d).push(ev.summary);
  }
  const binsOn = (d) => resolveBins(byDay.get(d) || [], cfgBins);
  const doneFor = (entity) => (entity ? dayOf(hass.states[entity]) : null);
  // A time from its helper or literal, else the default (also while the helper is unavailable).
  const timeOf = (v, def) => minutesOf(v ?? def, hass) ?? minutesOf(def, hass);
  const tonightFrom = timeOf(cfg.tonight_from, DEFAULT_FROM);
  const todayFrom = timeOf(cfg.today_from, DEFAULT_DAY_FROM);
  const todayBins = binsOn(today);
  const tomorrowBins = binsOn(tomorrow);
  const rows = [];

  // Take the bins out: from the evening before (18:00) through the night, until the collection-day
  // alert takes over (07:00) – "tonight" before midnight, "now" after it. One Done covers both
  // halves (it stores the collection's date). After midnight it is today's collection; the evening
  // alert for tomorrow's (collections on two days in a row) waits until this one is over.
  if (!cfg.today_only) {
    const done = cfg.tonight_done || null;
    if (todayBins.length && z.min < todayFrom && doneFor(done) !== today)
      rows.push({ key: "tonight", title: cfg.morning_title || MORNING_TITLE, day: today, bins: todayBins, done });
    else if (tomorrowBins.length && z.min >= tonightFrom && doneFor(done) !== tomorrow)
      rows.push({ key: "tonight", title: cfg.tonight_title || TONIGHT_TITLE, day: tomorrow, bins: tomorrowBins, done });
  }
  // Collection day, from the time the lorry starts until midnight.
  if (todayBins.length && z.min >= todayFrom && doneFor(cfg.today_done) !== today)
    rows.push({ key: "today", title: cfg.today_title || TODAY_TITLE, day: today, bins: todayBins, done: cfg.today_done || null });

  // The next collection, for the editor preview.
  const nextDay = [...byDay.keys()].sort().find((d) => binsOn(d).length);
  return { rows, today, next: nextDay ? { day: nextDay, bins: binsOn(nextDay) } : null };
}

/* The bins as a status line: each an unbreakable glyph + name, joined so the dot stays with the bin
   before it. Colours come from binColor(), so they are safe in the style attribute. */
const binsHtml = (bins) =>
  bins
    .map((b) => `<span class="v"><ha-icon icon="${esc(b.icon)}" style="color:${b.color || C.grey}"></ha-icon>${esc(b.name)}</span>`)
    .join("&nbsp;· ");

const CSS = `
  /* Icons centre their glyph with flex. As a plain block, ha-icon lays its glyph out on a text line
     and it sits 0.4–3px low (design rule: glyphs are centred on their row, measured). */
  ha-icon { display: inline-flex; align-items: center; justify-content: center; }
  :host { display: block; }
  :host([hidden]) { display: none; }
  /* A single-block card: content 10px from the sides like Mushroom, 12px top and bottom for air.
     The theme's own card background: the glyph carries the colour. */
  ha-card { padding: 12px 10px; container-type: inline-size; }
  .rows { display: flex; flex-direction: column; gap: 12px; }
  /* One centre line per alert: glyph, text block and pill.
     Mushroom measures its 10px from the card's outer edge (its content overlaps the border), so the
     row moves out by the border width. A negative margin, never calc(10px - border) on the padding:
     themes set --ha-card-border-width to a bare 0 (the home view's does), which makes such a calc
     invalid and the padding drop to 0. Here the same 0 only makes the margin invalid, and a margin's
     fallback, 0, is right for a card without a border. */
  .wrap { display: flex; align-items: center; gap: 10px; margin: 0 calc(-1 * var(--ha-card-border-width, 1px)); }
  .wrap[hidden], .pill[hidden] { display: none; }
  .head { flex: 1; min-width: 0; display: flex; align-items: center; gap: 10px; }
  /* Mushroom-sized slot: a 24px glyph in 36px, so it sits where a Mushroom shape's glyph does and the
     title starts at edge + 46. Decorative (the pill is the only action), so no circle. */
  .slot { flex: 0 0 36px; height: 36px; display: flex; align-items: center; justify-content: center; }
  .slot ha-icon { --mdc-icon-size: 24px; color: ${C.grey}; }
  .wrap.tonight .slot ha-icon { color: ${C.red}; } /* something to do now */
  .wrap.today .slot ha-icon { color: ${C.amber}; } /* a heads-up */
  .txt { flex: 1; min-width: 0; }
  .txt > span { display: block; }
  /* Never cut off: the title wraps, and the bins wrap between bins. */
  .nm { font-size: 14px; line-height: 20px; font-weight: 500; letter-spacing: .1px; color: var(--primary-text-color); overflow-wrap: break-word; }
  .txt.one .nm { position: relative; top: 1px; } /* alone, a 20px line reads ~1px high next to the glyph */
  .sc { font-size: 12px; line-height: 16px; letter-spacing: .4px; color: var(--secondary-text-color); }
  .sc:empty { display: none; }
  /* A bin: its glyph in the bin's own colour, then its name, never split. Top-aligned in the 16px
     line so glyph and name sit on the same centre as the dots between bins. */
  .v { display: inline-flex; align-items: center; gap: 2px; height: 16px; vertical-align: top; white-space: nowrap; }
  .v ha-icon { --mdc-icon-size: 14px; }
  /* Primary pill (36px = the icon slot), neutral, its icon teal: you can tap it. */
  .pill { all: unset; box-sizing: border-box; flex: none; display: inline-flex; align-items: center; justify-content: center; gap: 6px;
    height: 36px; padding: 0 14px 0 10px; border-radius: 18px; cursor: pointer; white-space: nowrap;
    font-size: 13px; font-weight: 600; letter-spacing: .2px; color: var(--primary-text-color);
    background: rgba(var(--rgb-primary-text-color, 33,33,33), .05); -webkit-tap-highlight-color: transparent; }
  .pill ha-icon { --mdc-icon-size: 18px; color: ${C.teal}; }
  .pill[aria-disabled="true"] { opacity: .45; cursor: default; }
  /* When the text and the pill don't fit on one line (measured in _fit()), the pill takes a
     full-width row under the text, which then has the whole width. */
  .wrap.stacked { flex-wrap: wrap; row-gap: 8px; }
  .wrap.stacked .head { flex: 1 1 100%; }
  .wrap.stacked .pill { flex: 1 1 100%; }
  .pill:active { filter: brightness(.92); }
  .pill:focus-visible { outline: 2px solid var(--primary-color); outline-offset: 1px; }
`;

/* Ink alignment (design rule): every line of a text block starts on the title's vertical line,
   measured on ink rather than boxes. A bin's glyph has its own side bearing inside its 14px box and
   so does a leading letter; each gets the margin that puts its ink under the title's first letter.
   The margin depends only on the glyph, not on where it sits, so it holds when the line wraps. */
const INK = { ctx: undefined, units: new Map() };
const inkCtx = () => {
  if (INK.ctx === undefined)
    INK.ctx = /jsdom/i.test(navigator.userAgent) ? null : document.createElement("canvas").getContext("2d");
  return INK.ctx;
};
const inkVisible = (el) => !el.hidden && getComputedStyle(el).display !== "none";
// The first thing drawn in el: a text node or an ha-icon.
function inkLead(el) {
  for (const n of el.childNodes) {
    if (n.nodeType === 3) {
      if (n.textContent.trim()) return { text: n };
    } else if (n.nodeType === 1 && inkVisible(n)) {
      if (n.localName === "ha-icon") return { icon: n };
      const r = inkLead(n);
      if (r) return r;
    }
  }
  return null;
}
// Left side bearing (px) of a text node's first character, in its own font.
function inkText(node) {
  const ctx = inkCtx();
  if (!ctx) return null;
  const cs = getComputedStyle(node.parentElement);
  ctx.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
  return -ctx.measureText(node.textContent.trim()[0]).actualBoundingBoxLeft;
}
// Left side bearing (px) of an icon's glyph; null until the icon has loaded.
function inkIcon(hi) {
  const svg = hi.shadowRoot?.querySelector("ha-svg-icon")?.shadowRoot?.querySelector("svg");
  if (!svg) return null;
  const name = hi.getAttribute("icon") || "";
  let u = INK.units.get(name);
  if (u === undefined) {
    let b;
    try {
      b = (svg.querySelector("g") || svg).getBBox();
    } catch (e) {
      return null;
    }
    if (!b.width) return null;
    u = b.x / (svg.viewBox?.baseVal?.width || 24);
    if (name) INK.units.set(name, u);
  }
  return u * (parseFloat(getComputedStyle(svg).width) || 0);
}
const inkSet = (el, px) => {
  const v = Math.abs(px) > 0.2 ? `${px.toFixed(2)}px` : "";
  if (el.style.marginLeft !== v) el.style.marginLeft = v;
};
// Align every block (title line first, then its lines); false while an icon is still loading.
function inkAlign(blocks) {
  let done = true;
  for (const b of blocks) {
    const lines = [...b.children].filter(inkVisible);
    const t = lines.length > 1 ? inkLead(lines[0]) : null;
    if (!t || !t.text) continue;
    const ref = inkText(t.text);
    if (ref === null) return true; // no canvas (tests): leave the layout alone
    for (const line of lines.slice(1)) {
      for (const hi of line.querySelectorAll(".v > ha-icon")) {
        const l = inkIcon(hi);
        if (l === null) done = false;
        else inkSet(hi, ref - l);
      }
      const lead = inkLead(line);
      if (lead && lead.text) inkSet(line, ref - inkText(lead.text));
    }
  }
  return done;
}
// Re-align after a render, once per frame; retries while icons load, then calls after().
function inkSchedule(host, selector, after) {
  if (host._inkQueued) return;
  host._inkQueued = true;
  requestAnimationFrame(() => {
    host._inkQueued = false;
    const root = host.shadowRoot;
    if (!root) return;
    const done = inkAlign(root.querySelectorAll(selector));
    if (after) after();
    host._inkTries = done ? 0 : (host._inkTries || 0) + 1;
    if (!done && host._inkTries < 20) setTimeout(() => inkSchedule(host, selector, after), 150);
  });
}

const KEYS = ["tonight", "today", "info"];
const DONE_DOMAIN = "input_datetime";

class BinDayCard extends HTMLElement {
  static getStubConfig(hass) {
    const ids = Object.keys(hass?.states || {}).filter((e) => e.startsWith("calendar."));
    return { calendar: ids.find((e) => /bin|waste|refuse|recycl|collection/.test(e)) || ids[0] || "calendar.bin_collections" };
  }

  static getConfigForm() {
    return {
      schema: [
        { name: "calendar", required: true, selector: { entity: { domain: "calendar" } } },
        { type: "grid", name: "", schema: [
          { name: "tonight_from", selector: { entity: { domain: ["input_datetime", "time"] } } },
          { name: "today_from", selector: { entity: { domain: ["input_datetime", "time"] } } },
          { name: "tonight_done", selector: { entity: { domain: DONE_DOMAIN } } },
          { name: "today_done", selector: { entity: { domain: DONE_DOMAIN } } },
          { name: "today_only", selector: { boolean: {} } },
        ] },
        { name: "bins", selector: { object: {
          multiple: true,
          label_field: "match",
          description_field: "name",
          fields: {
            match: { label: "Calendar text", required: true, selector: { text: {} } },
            name: { label: "Name", selector: { text: {} } },
            icon: { label: "Icon", selector: { icon: {} } },
            color: { label: "Colour", selector: { ui_color: {} } },
          },
        } } },
        { type: "grid", name: "", schema: [
          { name: "tonight_title", selector: { text: {} } },
          { name: "morning_title", selector: { text: {} } },
          { name: "today_title", selector: { text: {} } },
          { name: "icon", selector: { icon: {} } },
        ] },
      ],
      computeLabel: (s) =>
        ({
          calendar: "Collections calendar",
          tonight_from: "Evening alert from",
          today_from: "Collection-day alert from",
          tonight_done: "Done helper – evening alert",
          today_done: "Done helper – collection day",
          today_only: "Only on collection day",
          bins: "Bins",
          tonight_title: "Evening title",
          morning_title: "After-midnight title",
          today_title: "Collection day title",
          icon: "Icon",
        })[s.name] ?? s.name,
      computeHelper: (s) =>
        ({
          calendar: "One all-day event per bin, e.g. from Waste Collection Schedule.",
          tonight_from: `A time helper; ${DEFAULT_FROM} without one.`,
          today_from: `A time helper; ${DEFAULT_DAY_FROM} without one. Until then the evening alert stays up.`,
          tonight_done: "A date helper. Done stores the collection's date in it. Without one there is no Done.",
          today_done: "A date helper of its own, so Done on one alert doesn't hide the other.",
          bins: "How each collection shows: the text its calendar event contains, and the bin's name, icon and colour.",
          tonight_title: `Default: "${TONIGHT_TITLE}".`,
          morning_title: `The evening alert after midnight. Default: "${MORNING_TITLE}".`,
          today_title: `Default: "${TODAY_TITLE}".`,
        })[s.name],
    };
  }

  setConfig(config) {
    const cal = config?.calendar;
    if (typeof cal !== "string" || !cal.startsWith("calendar."))
      throw new Error("Set calendar: the calendar with your bin collections (e.g. calendar.bin_collections)");
    for (const k of ["tonight_done", "today_done"])
      if (config[k] !== undefined && !(typeof config[k] === "string" && config[k].startsWith(`${DONE_DOMAIN}.`)))
        throw new Error(`${k} must be an input_datetime with a date (it stores the collection Done was pressed for)`);
    if (config.tonight_done && config.tonight_done === config.today_done)
      throw new Error("Use two different helpers for tonight_done and today_done, so Done on one alert doesn't hide the other");
    if (config.bins !== undefined && !(Array.isArray(config.bins) && config.bins.every((b) => b && typeof b === "object" && String(b.match ?? "").trim())))
      throw new Error("bins is a list, each with match: the text its calendar event contains (e.g. Food)");
    if (this._config?.calendar !== cal) {
      this._events = null;
      this._error = null;
      this._fetchedAt = 0;
      this._calState = undefined;
    }
    this._config = { ...config };
    this._pending = {};
    if (this._hass) {
      this._maybeFetch();
      this._render();
    }
  }

  set hass(hass) {
    this._hass = hass;
    this._maybeFetch();
    this._render();
  }

  /* Home Assistant sets this in the dashboard editor: the card shows there even with nothing due. */
  set preview(v) {
    this._preview = !!v;
    this._render();
  }

  get preview() {
    return !!this._preview;
  }

  getCardSize() {
    return 1;
  }

  getGridOptions() {
    return { columns: "full", rows: "auto" };
  }

  connectedCallback() {
    // The alerts change at the evening time and at midnight; the calendar is re-read every half hour.
    clearInterval(this._timer);
    this._timer = setInterval(() => {
      this._maybeFetch();
      this._render();
    }, 60e3);
    this._observe();
    if (this._hass) {
      this._maybeFetch();
      this._render();
    }
  }

  disconnectedCallback() {
    clearInterval(this._timer);
    this._timer = null;
    this._ro?.disconnect();
  }

  _now() {
    return Date.now();
  }

  /* Read the calendar when there is nothing yet, when its entity changes (a collection day starts,
     the integration fetched new dates), on a new day, and every half hour. */
  _maybeFetch() {
    const hass = this._hass;
    const cal = this._config?.calendar;
    if (!hass || !cal || this._loading) return;
    const st = hass.states[cal];
    if (!st) return; // the preview says so
    const now = this._now();
    const tz = hass.locale?.time_zone === "server" ? hass.config?.time_zone : undefined;
    const day = zoned(now, tz).day;
    const due =
      this._fetchedAt === 0 ||
      st !== this._calState ||
      day !== this._fetchedDay ||
      now - this._fetchedAt >= (this._error ? RETRY : REFRESH);
    if (!due) return;
    this._calState = st;
    this._fetch(cal, now, day);
  }

  async _fetch(cal, now, day) {
    this._loading = true;
    const q = new URLSearchParams({ start: new Date(now - DAY).toISOString(), end: new Date(now + AHEAD * DAY).toISOString() });
    try {
      const events = await this._hass.callApi("GET", `calendars/${encodeURIComponent(cal)}?${q}`);
      if (this._config?.calendar !== cal) return; // the config moved on meanwhile
      this._events = Array.isArray(events) ? events : [];
      this._error = null;
    } catch (err) {
      if (this._config?.calendar !== cal) return;
      this._error = err?.message || err?.body?.message || "Couldn't read the calendar.";
    } finally {
      this._loading = false;
      if (this._config?.calendar === cal) {
        this._fetchedAt = now;
        this._fetchedDay = day;
      }
      this._maybeFetch(); // a calendar set while this read was out
      this._render();
    }
  }

  _build() {
    const root = this.shadowRoot || this.attachShadow({ mode: "open" });
    const row = (k) => `<div class="wrap ${k}" data-k="${k}" role="${k === "info" ? "status" : "alert"}" hidden>
        <div class="head"><span class="slot"><ha-icon icon="${DEFAULT_ICON}"></ha-icon></span><span class="txt"><span class="nm"></span><span class="sc"></span></span></div>
        <button class="pill" hidden><ha-icon icon="mdi:check"></ha-icon><span>${DONE_LABEL}</span></button>
      </div>`;
    root.innerHTML = `<style>${CSS}</style><ha-card><div class="rows">${KEYS.map(row).join("")}</div></ha-card>`;
    this._rows = {};
    for (const k of KEYS) {
      const el = root.querySelector(`.wrap.${k}`);
      this._rows[k] = el;
      el.querySelector(".pill").addEventListener("click", () => this._done(k));
    }
    this._built = true;
    this._observe();
    this.ownerDocument.fonts?.ready?.then(() => this._fit());
  }

  _render() {
    if (!this._config || !this._hass) return;
    if (!this._built) this._build();
    const m = model(this._hass, this._config, this._events, this._now());
    this._m = m;

    // Shown while an alert is due (and always in the editor). Hidden the way conditional cards
    // are: Home Assistant's card wrapper reads `hidden` and drops the card from the section.
    const show = m.rows.length > 0 || this.preview;
    if (this.hidden !== !show) {
      this.hidden = !show;
      this.dispatchEvent(new CustomEvent("card-visibility-changed", { detail: { value: show } }));
    }

    // Only touch what changed, so a tap is never lost mid-update. Compare with the string last
    // written – innerHTML never serialises back to exactly the same text.
    const set = (el, sel, v) => {
      const n = el.querySelector(sel);
      if (n._h !== v) {
        n.innerHTML = v;
        n._h = v;
      }
    };
    const toggle = (el, hide) => {
      if (el.hidden !== hide) el.hidden = hide;
    };
    const icon = this._config.icon || DEFAULT_ICON;
    const views = Object.fromEntries(m.rows.map((r) => [r.key, r]));
    if (this.preview && !m.rows.length) views.info = this._info(m);

    for (const k of KEYS) {
      const el = this._rows[k];
      const r = views[k];
      if (!r) {
        toggle(el, true);
        this._pending[k] = false;
        continue;
      }
      toggle(el, false);
      const ic = el.querySelector(".slot ha-icon");
      if (ic.getAttribute("icon") !== icon) ic.setAttribute("icon", icon);
      set(el, ".nm", esc(r.title));
      set(el, ".sc", r.sub ?? binsHtml(r.bins));
      el.querySelector(".txt").classList.toggle("one", !(r.sub ?? r.bins.length));
      const pill = el.querySelector(".pill");
      toggle(pill, !r.done);
      const off = String(!!this._pending[k]);
      if (pill.getAttribute("aria-disabled") !== off) pill.setAttribute("aria-disabled", off);
    }

    inkSchedule(this, ".txt", () => this._fit());
  }

  /* The editor's row while nothing is due: when the card shows, and the next collection (or why
     there is none). */
  _info(m) {
    const cal = this._config.calendar;
    const st = this._hass.states[cal];
    const name = st?.attributes?.friendly_name || cal;
    let sub;
    if (!st) sub = esc(`${cal} not found`);
    else if (this._error && !this._events) sub = esc(`Couldn't read ${name}: ${this._error}`);
    else if (!this._events) sub = "Reading the calendar…";
    else if (!m.next) sub = esc(`No collections in ${name} in the next ${AHEAD - 1} days`);
    else sub = `Next ${esc(dayLabel(m.next.day))}&nbsp;· ${binsHtml(m.next.bins)}`;
    return { title: "Shows the evening before and on bin day", sub, done: null };
  }

  /* Re-check the layout whenever the card's width changes (rotation, sidebar, column count). */
  _observe() {
    const rows = this.shadowRoot?.querySelector(".rows");
    if (!rows || typeof ResizeObserver === "undefined") return;
    this._ro = this._ro || new ResizeObserver(() => this._fit());
    this._ro.disconnect();
    this._ro.observe(rows);
  }

  /* Does the pill need its own row? Not while the glyph, the title and the bins each on one line,
     and the pill at its natural width all fit in the row. Natural widths, so the answer is the
     same whichever layout is showing (no flip-flop). Exact, sub-pixel widths: the browser wraps a
     line that is 0.1px too wide, so any tolerance here would let the bins wrap beside the pill
     ("Garden" alone on a second line at 360px) instead of giving the pill its own row. */
  static stacks(available, head, gap, pill) {
    return head + gap + pill > available + 0.01;
  }

  _fit() {
    const root = this.shadowRoot;
    if (!root || !this._rows) return;
    const range = this.ownerDocument.createRange();
    const contentW = (node) => (range.selectNodeContents(node), range.getBoundingClientRect().width);
    const px = (el, prop) => parseFloat(getComputedStyle(el)[prop]) || 0;
    for (const wrap of Object.values(this._rows)) {
      const available = wrap.getBoundingClientRect().width; // not clientWidth: that is rounded
      if (wrap.hidden || !available) continue; // not laid out
      const p = wrap.querySelector(".pill");
      if (p.hidden) {
        wrap.classList.remove("stacked");
        continue;
      }
      const nm = wrap.querySelector(".nm");
      const sc = wrap.querySelector(".sc");
      nm.style.whiteSpace = sc.style.whiteSpace = "nowrap";
      const text = Math.max(contentW(nm), contentW(sc) + (parseFloat(sc.style.marginLeft) || 0));
      nm.style.whiteSpace = sc.style.whiteSpace = "";
      const headEl = wrap.querySelector(".head");
      const head = wrap.querySelector(".slot").offsetWidth + px(headEl, "columnGap") + text;
      const pill = contentW(p) + px(p, "paddingLeft") + px(p, "paddingRight");
      wrap.classList.toggle("stacked", BinDayCard.stacks(available, head, px(wrap, "columnGap"), pill));
    }
  }

  /* Done stores the collection's date in the alert's own helper: that alert stays away for this
     collection, everywhere, and comes back for the next one. The pill rests until the state changes
     or the call fails. */
  async _done(key) {
    const r = this._m?.rows.find((x) => x.key === key);
    if (!r?.done || this._pending[key]) return;
    this._pending[key] = true;
    this._render();
    try {
      await this._hass.callService(DONE_DOMAIN, "set_datetime", { entity_id: r.done, date: r.day }, undefined, false);
    } catch (err) {
      this._pending[key] = false;
      this._render();
      this.dispatchEvent(
        new CustomEvent("hass-notification", { detail: { message: err?.message || `Couldn't mark "${r.title}" as done.` }, bubbles: true, composed: true }),
      );
    }
  }
}

async function registerBinDayCard() {
  await window.customElements.whenDefined("home-assistant");
  if (window.customElements.get(BDC_TAG)) return;
  window.customElements.define(BDC_TAG, BinDayCard);
  window.customCards = window.customCards || [];
  window.customCards.push({
    type: BDC_TAG,
    name: "Bin day",
    description: "Which bins go out: the evening before and on collection day, from a collections calendar, each alert with its own Done.",
  });
  console.info(`%c BIN-DAY-CARD %c ${BDC_VERSION} `, "background:#795548;color:#fff", "");
}

registerBinDayCard();
})();

/* ===== climate-modes-card 1.7.0 ===== */
(() => {
/*
 * Climate modes card – https://github.com/igiannakas/homeassistant-custom-cards
 *
 * Whole-house shortcuts in one card: a label row (icon, title, what the rooms are
 * on under the title, or a switch) and a row of mode tiles. A tile glows in its colour
 * while it is the active mode, and the label icon takes that colour (grey when nothing is
 * on). Made for heating presets across several thermostats, and just as happy with any
 * entity + state (e.g. an aircon speed helper). Any tap action can ask first: add
 * `confirmation` and the card shows its own confirm dialog (Bubble Card look, texts may be
 * templates), so no pop-up card is needed. With `status: activity` the label row shows what
 * the heating is doing instead of the mode: which rooms are calling for heat, Idle, or a
 * lock (e.g. summer mode) – and the icon follows. Tile names are never cut: the tiles stay in
 * one row while every name fits – with the tighter phone spacing if that is what it takes –
 * and only then wrap into balanced rows. With `boiler`, a line under the label row says what
 * the boiler is doing ("Boiler firing · Hot water · 65° → 57°"), read from sensors that work
 * it out in Home Assistant. With `hot_water` (1.7.0) the `status: activity` line also says
 * when the hot water cylinder is heating ("Heating · Living Room, Hot water", or "Heating ·
 * Hot water" on its own; under a lock "Summer · heating locked · Hot water heating"), read
 * from one entity and a list of states that mean "heating"; `status: mode` is unchanged.
 * See cards/climate-modes-card/README.md for every option.
 */

const CMC_VERSION = "1.7.0";
const CMC_TAG = "climate-modes-card";

const NAMED = ["red", "pink", "purple", "deep-purple", "indigo", "blue", "light-blue", "cyan", "teal", "green", "light-green",
  "lime", "yellow", "amber", "orange", "deep-orange", "brown", "grey", "blue-grey"];
const FALLBACK = { cyan: "#00bcd4", blue: "#2196f3", purple: "#9c27b0", amber: "#ffc107", red: "#f44336", orange: "#ff9800",
  teal: "#009688", green: "#4caf50", grey: "#9e9e9e", "light-blue": "#03a9f4", indigo: "#3f51b5", "deep-purple": "#673ab7" };
const color = (c) => (!c ? `var(--grey-color, #9e9e9e)` : NAMED.includes(c) ? `var(--${c}-color, ${FALLBACK[c] || "#9e9e9e"})` : c);
const GREY = color("grey");
// Teal = you can tap / pick this (design tokens → Colours): the switch is teal when on unless it
// has a colour of its own, and a tile or switch without a state colour of its own – none, or
// grey (Off, Away) – asks in teal: a filled grey button would read as disabled. (Such a tile
// glows teal when it is the mode – see pickColor.)
const TEAL = color("teal");
// The active tile glows in its mode's colour; a mode without a state colour of its own (none, or
// grey – Off, Away) glows teal instead, as "what you picked", or nothing would show it's active.
const pickColor = (c) => (!c || c === "grey" || c === "gray" ? TEAL : color(c));
const askColor = (m) => {
  const c = m?.color ? color(m.color) : TEAL;
  return c === GREY ? TEAL : c;
};
const tint = (c, p) => `color-mix(in srgb, ${c} ${p}%, transparent)`;
// Coloured text is mixed toward the text colour so it stays readable (design tokens → Colours).
const ink = (c, p) => `color-mix(in srgb, ${c} ${p}%, var(--primary-text-color))`;
// Mode tile geometry, shared by the CSS and the fit check in _fitModes so the two can't drift:
// the icon circle, the space between tiles, and a tile's sides – roomy, or the tight phone
// spacing (6px, as the room lights and air quality cards use) when that keeps the tiles in one row.
const SHAPE = 36;
const TILE_GAP = 8;
const TILE_SIDE = 10;
const TILE_SIDE_TIGHT = 6;
/* An element's laid-out width in CSS px: sub-pixel (a fit check never uses the rounded
   clientWidth – a 0.1px overflow still wraps) and untouched by transforms (the card editor's
   preview is scaled). jsdom has no layout, so the tests give `fallback` instead. */
const laidOut = (el, fallback) => {
  const w = parseFloat(getComputedStyle(el).width);
  return w > 0 ? w : fallback;
};
const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const list = (v) => (v === undefined || v === null || v === "" ? [] : Array.isArray(v) ? v : [v]);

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

/* Render a Home Assistant template once (titles and texts may be templates). */
function renderTemplate(hass, tpl) {
  const t = String(tpl ?? "");
  if (!/\{[{%]/.test(t) || !hass?.connection?.subscribeMessage) return Promise.resolve(t);
  return new Promise((resolve) => {
    let finished = false;
    let unsub;
    const finish = (v) => {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      Promise.resolve(unsub).then((u) => typeof u === "function" && u()).catch(() => {});
      resolve(String(v ?? ""));
    };
    const timer = setTimeout(() => finish(""), 4000);
    unsub = hass.connection.subscribeMessage((msg) => finish(msg?.result), { type: "render_template", template: t, report_errors: false });
    Promise.resolve(unsub).catch(() => finish(""));
  });
}

/* Confirm dialog in the Bubble Card look, the same layout as every card's: a title row with one
   glyph, the text under the title, then Confirm / Cancel below a rule. In the colour of the
   control that opened it. Resolves true (confirm) or false (cancel). */
function confirmDialog({ title, icon, color: col, text, confirmLabel }) {
  return new Promise((resolve) => {
    const host = document.createElement("cmc-confirm-dialog");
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

/* The hot water cylinder (optional `hot_water`: { entity, name, state }): is it heating, and what
   the line calls it. `state` is one state or a list (a comma-separated string works too, as the
   editor's text field gives one); default on / heat / heating. YAML turns a bare `on` into true,
   so a boolean reads as on / off. A missing entity, or one that is unavailable or unknown, is
   simply not heating – never an error. Returns null when the card has no hot water entity. */
const HW_NAME = "Hot water";
const HW_STATES = ["on", "heat", "heating"];
function hotWater(hass, hw) {
  if (!hw || typeof hw !== "object" || typeof hw.entity !== "string" || !hw.entity) return null;
  const name = String(hw.name ?? "").trim() || HW_NAME;
  const want = list(hw.state)
    .map((v) => (v === true ? "on" : v === false ? "off" : String(v)))
    .flatMap((v) => v.split(","))
    .map((v) => v.trim().toLowerCase())
    .filter(Boolean);
  const now = String(hass.states[hw.entity]?.state ?? "").toLowerCase();
  return { name, on: !NOTHING.includes(now) && (want.length ? want : HW_STATES).includes(now) };
}

/* What the heating is doing: locked (e.g. summer mode), rooms and / or the hot water calling for
   heat, or idle. The text comes in parts (a list inside a part is joined with commas): the line
   wraps only between them. `shown` is what the line already names, which the boiler line doesn't
   repeat. */
function activity(hass, cfg) {
  const lock = cfg.lock;
  const hw = hotWater(hass, cfg.hot_water);
  if (lock?.entity && hass.states[lock.entity]?.state === "on") {
    // Grey by default: a lock (summer mode) is an off state, not a warning. Hot water still
    // heats in summer – that is normal, so it is one more part and the lock keeps its colour.
    const text = String(lock.text || "Locked");
    const parts = text.split(/\s+·\s+/);
    if (hw?.on) parts.push(`${hw.name} heating`);
    return { kind: "locked", parts, shown: hw?.on ? [hw.name] : [], icon: lock.icon || cfg.icon, color: color(lock.color || "grey") };
  }
  const calling = list(cfg.thermostats).filter((id) => hass.states[id]?.attributes?.hvac_action === "heating");
  if (calling.length || hw?.on) {
    const rooms = calling.map((id) => cfg.names?.[id] || String(hass.states[id]?.attributes?.friendly_name || id).replace(/\s+thermostat$/i, ""));
    const names = hw?.on ? [...rooms, hw.name] : rooms;
    // The short form counts the rooms and keeps the hot water by name ("1 room, hot water"); with
    // only the hot water there is nothing shorter than its name.
    const shortWater = hw?.name === HW_NAME ? "hot water" : hw?.name;
    const count = `${calling.length} room${calling.length > 1 ? "s" : ""}`;
    return {
      kind: "heating", parts: ["Heating", names], shown: names,
      ...(calling.length ? { short: ["Heating", hw?.on ? [count, shortWater] : count] } : {}),
      icon: cfg.icon, color: color(cfg.icon_color || "orange"),
    };
  }
  return { kind: "idle", parts: ["Idle"], shown: [], icon: cfg.icon, color: GREY };
}

/* The boiler line (optional `boiler`): what the burner is doing, worked out in Home Assistant
   (a status sensor: firing / paused / starting / idle, or a plain on/off sensor), what is calling
   for heat, whether it is short cycling, and the flow and return temperatures while water moves.
   `heating`: the room names the label row already shows ("Heating · Living Room"), which the
   line doesn't repeat. Returns null when the card has no boiler. */
const BOILER_STATES = { firing: "firing", paused: "paused", starting: "starting", idle: "idle", on: "firing", off: "idle" };
const NOTHING = ["", "none", "unknown", "unavailable"];
const BOILER_STALE_MIN = 15;
// "45 min", "3 h", "2 d" – a space and short units, like every card.
function ago(ms) {
  const m = Math.max(0, Math.round(ms / 60000));
  if (m < 60) return `${m} min`;
  if (m < 1440) return `${Math.floor(m / 60)} h`;
  return `${Math.floor(m / 1440)} d`;
}
const reading = (s) => {
  const v = s && !NOTHING.includes(String(s.state).toLowerCase()) ? Number(s.state) : NaN;
  return Number.isFinite(v) ? v : null;
};
function boilerLine(hass, b, heating = [], now = Date.now()) {
  if (!b?.entity) return null;
  const st = hass.states[b.entity];
  const state = BOILER_STATES[String(st?.state ?? "").toLowerCase()] || (st && !NOTHING.includes(String(st.state).toLowerCase()) ? String(st.state) : null);
  // Firing is heat at work (orange); every other state is quiet. Short cycling is an early
  // warning (amber), never red: the boiler protects itself, nothing is broken.
  const word = state ? `Boiler ${state}` : "Boiler sensor offline";
  const col = state === "firing" ? ink(color("orange"), 80) : null;
  const sc = !!state && state !== "idle" && hass.states[b.short_cycling]?.state === "on";
  const shown = new Set(heating.map((n) => String(n).toLowerCase()));
  const cs = hass.states[b.calling]?.state;
  const calling = !state || state === "idle" || NOTHING.includes(String(cs ?? "").toLowerCase()) ? []
    : String(cs).split(",").map((n) => n.trim()).filter((n) => n && !shown.has(n.toLowerCase()));
  // Temperatures only while water moves through the boiler (firing or paused); at rest they are
  // just the pipes cooling. A reading the sensor hasn't changed for a while gets its age.
  const fs = hass.states[b.flow];
  const rs = hass.states[b.return];
  const flow = reading(fs);
  const ret = reading(rs);
  const water = (state === "firing" || state === "paused") && (flow !== null || ret !== null);
  let age = "";
  if (water) {
    const t = Math.max(...[fs, rs].filter(Boolean).map((s) => Date.parse(s.last_updated || s.last_changed) || 0));
    const stale = Number(b.stale_minutes) > 0 ? Number(b.stale_minutes) : BOILER_STALE_MIN;
    if (t > 0 && now - t >= stale * 60000) age = `${ago(now - t)} ago`;
  }
  return {
    state, word, col, sc, calling,
    flow: water ? (flow === null ? "–" : `${Math.round(flow)}°`) : "",
    ret: water ? (ret === null ? "–" : `${Math.round(ret)}°`) : "",
    age,
  };
}

/* "All rooms · Night" as HTML: each part unbreakable, joined so the dot stays with the part
   before it (design tokens → Status lines). */
const partsHtml = (parts) =>
  parts
    .map((p) => (Array.isArray(p) ? p.map((n) => `<span class="p">${esc(n)}</span>`).join(", ") : `<span class="p">${esc(p)}</span>`))
    .join("&nbsp;· ");

/* Which mode is on? A preset all thermostats share, or a mode's own entity + state. */
/* A flag tile glows on its own, next to the active mode: active: {attribute, state} is on
   when every thermostat's attribute is one of state (e.g. schedule_override_active: false
   → the rooms follow their schedule). */
function flagOn(hass, cfg, m) {
  if (!m.active?.attribute) return false;
  const th = list(cfg.thermostats).map((id) => hass.states[id]).filter(Boolean);
  const want = list(m.active.state).map(String);
  return th.length > 0 && th.every((s) => want.includes(String(s.attributes?.[m.active.attribute])));
}

function activeIndex(hass, cfg) {
  const modes = cfg.modes || [];
  const th = list(cfg.thermostats).map((id) => hass.states[id]).filter(Boolean);
  const presets = th.map((s) => s.attributes?.preset_mode);
  const allSame = presets.length && presets.every((p) => p === presets[0]);
  return modes.findIndex((m) => {
    if (m.active?.attribute) return false; // a flag tile (see flagOn), never "the" mode
    if (m.active?.entity) {
      const s = hass.states[m.active.entity];
      return !!s && list(m.active.state).map(String).includes(String(s.state));
    }
    return m.preset !== undefined && allSame && presets[0] === m.preset;
  });
}

const CSS = `
  /* Icons centre their glyph with flex. As a plain block, ha-icon lays its glyph out on a text line
     and it sits 0.4–3px low (design rule: glyphs are centred on their row, measured). */
  ha-icon { display: inline-flex; align-items: center; justify-content: center; }
  ha-icon[hidden] { display: none; }
  :host { display: block; }
  ha-card { padding: 10px; }
  /* Spacing follows Mushroom: everything inside the card starts 10px from its edge (card padding).
     Label row: 40px high (room for the 24px switch). The icon is Mushroom-sized (24px) and sits where
     the glyph of a 36px Mushroom icon would, so it lines up with the icons of Mushroom, Tado and
     All lights cards and the title starts where theirs do. Only a tappable icon gets the filled circle. */
  .label { display: flex; align-items: center; gap: 10px; min-height: 40px; padding: 0 0 8px; } /* 10px gap: titles at edge + 46, like Mushroom */
  .label > ha-icon:first-child { flex: 0 0 36px; height: 36px; display: flex; align-items: center; justify-content: center; --mdc-icon-size: 24px; }
  /* header_tap_action: icon, title and status line all open it; the icon keeps a filled circle in
     its own colour – the tap-target convention. The switch keeps its own action. */
  .label .title.tap, .label .status.tap { cursor: pointer; -webkit-tap-highlight-color: transparent; }
  .label > ha-icon.tap { width: 36px; border-radius: 50%; cursor: pointer; background: color-mix(in srgb, currentColor 20%, transparent);
    -webkit-tap-highlight-color: transparent; }
  .label > ha-icon.tap:active { filter: brightness(.92); }
  .label > ha-icon.tap:focus-visible { outline: 2px solid var(--primary-color); outline-offset: 1px; }
  /* Card label row: same on every card – a 24px icon in a 36px slot, a 14px / 500 title (like
     Mushroom names) and, under the title, the summary (12px, free to wrap between its parts).
     The icon and the switch are centred on the two lines. */
  .lt { flex: 1; min-width: 0; }
  .title { display: block; font-size: 14px; line-height: 20px; font-weight: 500; letter-spacing: .1px; color: var(--primary-text-color);
    overflow-wrap: break-word; }
  /* top: 1px – optical centring: alone, a 20px line box sits ~1px high against an icon of the same height. */
  .lt.one .title { position: relative; top: 1px; }
  .status { display: block; font-size: 12px; line-height: 16px; letter-spacing: .4px; color: var(--secondary-text-color); }
  .status:empty { display: none; }
  .status .p { white-space: nowrap; }
  .status.measure { white-space: nowrap; }
  /* Switch after the label; padded so the whole label + switch is an easy tap target. */
  .switch { all: unset; flex: none; margin: -6px -4px -6px 4px; padding: 6px 4px 6px 10px; display: inline-flex; align-items: center; gap: 8px;
    cursor: pointer; border-radius: 16px; font-size: 12px; font-weight: 500; letter-spacing: .4px; color: var(--secondary-text-color);
    white-space: nowrap; -webkit-tap-highlight-color: transparent; }
  /* Label-row switch: 40×24, the same on every card. */
  .sw { flex: none; width: 40px; height: 24px; border-radius: 12px; position: relative; background: var(--disabled-color, #bdbdbd); transition: background-color 160ms; }
  .sw::after { content: ""; position: absolute; top: 2px; left: 2px; width: 20px; height: 20px; border-radius: 50%; background: #fff;
    box-shadow: 0 1px 2px rgba(0,0,0,.25); transition: transform 160ms; }
  .switch.on .sw { background: var(--sw-color); }
  .switch.on .sw::after { transform: translateX(16px); }
  /* Boiler line: a third line under the title and its summary, on the title's line (36px icon slot
     + 10px gap), but free of the switch's column so it stays one line on a phone. It sits right under
     the summary (the label row's 2px of slack taken back) and the tiles keep their 8px below. Parts
     wrap only between each other: each is unbreakable, the dot stays with the part before it. */
  .label.with-boiler { padding-bottom: 0; }
  .boiler { display: block; margin-top: -2px; padding: 0 0 8px 46px; font-size: 12px; line-height: 16px; letter-spacing: .4px;
    color: var(--secondary-text-color); }
  .boiler.flush { margin-top: 0; padding-left: 0; }
  .boiler .p { white-space: nowrap; }
  .boiler .p.names { white-space: normal; }
  .boiler .n { white-space: nowrap; }
  .boiler [hidden] { display: none; }
  .boiler .bv { all: unset; color: inherit; cursor: pointer; border-radius: 4px; -webkit-tap-highlight-color: transparent; }
  .boiler .bv:focus-visible { outline: 2px solid var(--primary-color); outline-offset: 1px; }
  .boiler.tap { cursor: pointer; -webkit-tap-highlight-color: transparent; }
  .boiler .sc { color: ${ink(color("amber"), 70)}; }
  /* Mode tiles: one row, equal widths while every name fits; a longer name takes the width it
     needs. If equal widths don't fit, the tiles keep one row with the tight phone spacing (.tight,
     6px sides) when every name still fits that way – the flex row keeps them as even as the names
     allow. Only then does the card lay them out in even, balanced rows (.fit: e.g. 3 + 3 rather
     than 5 + 1). Names are never cut and never shrink. */
  .modes { display: flex; flex-wrap: wrap; gap: ${TILE_GAP}px; }
  .modes.fit { display: grid; grid-template-columns: repeat(var(--cols, 3), minmax(0, 1fr)); }
  .mode { all: unset; box-sizing: border-box; flex: 1 1 0; min-width: max-content; display: flex; flex-direction: column; align-items: center; gap: 6px;
    padding: 11px ${TILE_SIDE}px; border-radius: 10px; cursor: pointer; background: rgba(var(--rgb-primary-text-color, 33,33,33), .04);
    -webkit-tap-highlight-color: transparent; transition: background-color 180ms; }
  .modes.fit .mode { min-width: 0; }
  .modes.tight .mode { padding: 11px ${TILE_SIDE_TIGHT}px; }
  .shape { width: ${SHAPE}px; height: ${SHAPE}px; border-radius: 50%; display: flex; align-items: center; justify-content: center;
    background: ${tint(GREY, 20)}; transition: background-color 180ms; }
  .shape ha-icon { --mdc-icon-size: 24px; color: ${GREY}; transition: color 180ms; }
  /* 12px like every other card's second line; the icon carries the tile. A name wraps only if it
     is wider than the whole card on its own. */
  .name { font-size: 12px; line-height: 16px; font-weight: 500; letter-spacing: .2px; color: var(--primary-text-color);
    white-space: nowrap; text-align: center; }
  .modes.wrap .name { white-space: normal; overflow-wrap: break-word; }
  /* Active tile glow: its colour at 10%, the icon circle at 20%. */
  .mode.on { background: color-mix(in srgb, var(--c) 10%, transparent); }
  .mode.on .shape { background: color-mix(in srgb, var(--c) 20%, transparent); }
  .mode.on .shape ha-icon { color: var(--c); }
  /* Press feedback without moving anything, so taps near the edge still land. */
  .mode:active, .switch:active { filter: brightness(.92); }
  .mode:focus-visible, .switch:focus-visible { outline: 2px solid var(--primary-color); outline-offset: 1px; }
`;

/* Ink alignment (design rule): the summary under the title starts on the title's vertical line,
   measured on ink rather than boxes (a leading "1" or "A" has its own side bearing). */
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
      if (n.textContent.trim()) return { text: n };
    } else if (n.nodeType === 1 && inkVisible(n)) {
      if (n.localName === "ha-icon") return { icon: n };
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
const inkSet = (el, px) => {
  const v = Math.abs(px) > 0.2 ? `${px.toFixed(2)}px` : "";
  if (el.style.marginLeft !== v) el.style.marginLeft = v;
};
function inkAlign(blocks) {
  for (const b of blocks) {
    const lines = [...b.children].filter(inkVisible);
    const t = lines.length > 1 ? inkLead(lines[0]) : null;
    if (!t || !t.text) continue;
    const ref = inkText(t.text);
    if (ref === null) return;
    for (const line of lines.slice(1)) {
      const lead = inkLead(line);
      if (lead && lead.text) inkSet(line, ref - inkText(lead.text));
    }
  }
}
/* A line outside the title's block (the boiler line) starts on the title's first letter too. */
function inkAlignTo(title, line) {
  if (!title || !line || !inkVisible(line)) return;
  const t = inkLead(title);
  const l = inkLead(line);
  if (!t?.text || !l?.text) return;
  const ref = inkText(t.text);
  if (ref !== null) inkSet(line, ref - inkText(l.text));
}
function inkSchedule(host, selector, extra) {
  if (host._inkQueued) return;
  host._inkQueued = true;
  requestAnimationFrame(() => {
    host._inkQueued = false;
    if (!host.shadowRoot) return;
    inkAlign(host.shadowRoot.querySelectorAll(selector));
    extra?.();
  });
}

/* The visual editor's texts. */
const LABELS = {
  title: "Title",
  icon: "Icon",
  icon_color: "Icon colour (default: the active mode's colour, grey when none)",
  thermostats: "Thermostats (a mode is active when all share its preset)",
  switch: "Switch in the label row (optional)",
  switch_name: "Switch label (default Automatic)",
  switch_tap_action: "Switch tap (default: toggle)",
  header_tap_action: "Header tap – icon, title and status (optional, e.g. open the climate view)",
  status: "Label row shows",
  modes: "Modes",
  entity: "Boiler status (firing / paused / starting / idle, or on / off)",
  calling: "What is calling (e.g. Hot water, Living Room)",
  flow: "Flow temperature",
  return: "Return temperature",
  short_cycling: "Short cycling (on / off)",
  stale_minutes: "Show the temperatures' age after (default 15 min)",
};
const HELPERS = {
  modes: "One entry per tile: name, icon, color, preset (or active: {entity, state} / {attribute, state}) and tap_action.",
  switch: "Shown after the title, e.g. summer mode or an automatic-aircon automation. Teal when on unless switch_color is set.",
  switch_tap_action: "Add confirmation: {title, text} in YAML to ask first.",
  lock: "With activity: {entity, text, icon, color} – e.g. summer mode: Summer · heating locked (grey unless color is set).",
  entity: "Adds a line under the title: Boiler firing · Hot water · 65° → 57°. Leave empty for no boiler line.",
  calling: "A comma-separated list, or None. Rooms the label row already names are not repeated.",
  flow: "Shown while the boiler fires or pauses, as flow → return.",
};
const HW_LABELS = {
  entity: "Hot water entity (on while the cylinder heats)",
  name: "Name (default Hot water)",
  state: "States that mean heating (default on, heat, heating)",
};
const HW_HELPERS = {
  entity: "With status: activity, adds Hot water to the label row: Heating · Living Room, Hot water. A binary sensor, a water heater, a switch or a helper. Leave empty for none.",
  name: "How the line names it, e.g. Cylinder. Also what the boiler line leaves out, so use the same word as the boiler's calling list.",
  state: "One state, or a comma-separated list (in YAML a list). Unavailable and unknown never count.",
};

class ClimateModesCard extends HTMLElement {
  static getStubConfig() {
    return { title: "Heating", icon: "mdi:radiator", thermostats: [], modes: [] };
  }

  static getConfigForm() {
    return {
      schema: [
        { type: "grid", name: "", schema: [
          { name: "title", selector: { text: {} } },
          { name: "icon", selector: { icon: {} } },
        ] },
        { name: "icon_color", selector: { ui_color: {} } },
        { name: "thermostats", selector: { entity: { domain: "climate", multiple: true } } },
        { type: "grid", name: "", schema: [
          { name: "switch", selector: { entity: { domain: ["automation", "input_boolean", "switch"] } } },
          { name: "switch_name", selector: { text: {} } },
        ] },
        { name: "switch_tap_action", selector: { ui_action: {} } },
        { name: "header_tap_action", selector: { ui_action: {} } },
        { name: "status", selector: { select: { mode: "dropdown", options: [
          { value: "mode", label: "The active mode (All rooms · Day)" },
          { value: "activity", label: "What the heating is doing (Heating · Study / Idle)" },
        ] } } },
        { name: "lock", selector: { object: {} } },
        { type: "expandable", name: "boiler", title: "Boiler (optional)", icon: "mdi:water-boiler", schema: [
          { name: "entity", selector: { entity: { domain: ["sensor", "binary_sensor"] } } },
          { name: "calling", selector: { entity: { domain: "sensor" } } },
          { type: "grid", name: "", schema: [
            { name: "flow", selector: { entity: { domain: "sensor", device_class: "temperature" } } },
            { name: "return", selector: { entity: { domain: "sensor", device_class: "temperature" } } },
          ] },
          { name: "short_cycling", selector: { entity: { domain: "binary_sensor" } } },
          { name: "stale_minutes", selector: { number: { min: 1, max: 120, step: 1, mode: "box", unit_of_measurement: "min" } } },
        ] },
        { type: "expandable", name: "hot_water", title: "Hot water (optional)", icon: "mdi:water-thermometer", schema: [
          { name: "entity", section: "hot_water", selector: { entity: { domain: ["binary_sensor", "sensor", "water_heater", "switch", "input_boolean"] } } },
          { type: "grid", name: "", schema: [
            { name: "name", section: "hot_water", selector: { text: {} } },
            { name: "state", section: "hot_water", selector: { text: {} } },
          ] },
        ] },
        { name: "modes", selector: { object: {} } },
      ],
      // The hot water section reuses the boiler's field name `entity`, so it is told apart by its marker.
      computeLabel: (s) =>
        (s.section === "hot_water" ? HW_LABELS : LABELS)[s.name] ?? s.name,
      computeHelper: (s) =>
        (s.section === "hot_water" ? HW_HELPERS : HELPERS)[s.name],
    };
  }

  setConfig(config) {
    if (!config || !Array.isArray(config.modes)) throw new Error("Add a list of modes");
    this._config = { ...config };
    this._built = false;
    if (this._hass) this._render();
  }

  set hass(hass) {
    this._hass = hass;
    this._render();
  }

  getCardSize() {
    return 2;
  }

  getGridOptions() {
    return { columns: "full", rows: "auto" };
  }

  _build() {
    const root = this.shadowRoot || this.attachShadow({ mode: "open" });
    const c = this._config;
    this._ro?.disconnect();
    this._ro = null;
    this._statusKey = undefined;
    const label = !!(c.title || c.icon);
    root.innerHTML = `<style>${CSS}</style><ha-card>
      ${label ? `<div class="label${c.boiler?.entity ? " with-boiler" : ""}"><ha-icon icon="${esc(c.icon || "mdi:thermostat")}"${this._headerAction() ? ` class="tap" role="button" tabindex="0" aria-label="${esc(c.title || "Open")}"` : ""}></ha-icon>
        <div class="lt"><span class="title">${esc(c.title || "")}</span><span class="status"></span></div>
        ${c.switch ? `<button class="switch" role="switch" style="--sw-color:${c.switch_color ? color(c.switch_color) : TEAL}"><span class="swl"></span><span class="sw"></span></button>` : ""}</div>` : ""}
      ${c.boiler?.entity ? this._boilerHtml(label) : ""}
      <div class="modes">
        ${c.modes
          .map((m, i) => `<button class="mode" data-i="${i}" style="--c:${pickColor(m.color)}" aria-pressed="false">
            <span class="shape"><ha-icon icon="${esc(m.icon || "mdi:thermostat")}"></ha-icon></span><span class="name">${esc(m.name || "")}</span></button>`)
          .join("")}
      </div></ha-card>`;
    root.querySelectorAll(".mode").forEach((b) =>
      b.addEventListener("click", () => {
        const m = c.modes[Number(b.dataset.i)];
        this._tap(m, `switch to ${m.name || "that mode"}`);
      }),
    );
    root.querySelector(".switch")?.addEventListener("click", () => this._toggleSwitch());
    const tapIcon = root.querySelector(".label > ha-icon.tap");
    if (tapIcon) {
      // The header's dialog takes the header icon's colour as it is now (teal while it is grey:
      // then it is just a tap target with no state colour of its own).
      const go = () =>
        this._tap({ name: c.title, icon: tapIcon.getAttribute("icon"), col: this._headColor && this._headColor !== GREY ? this._headColor : TEAL,
          tap_action: this._headerAction() });
      tapIcon.addEventListener("click", go);
      tapIcon.addEventListener("keydown", (e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), go()));
      root.querySelectorAll(".label .title, .label .status, .boiler").forEach((n) => { n.classList.add("tap"); n.addEventListener("click", go); });
    } else {
      // Without a header link every part of the boiler line opens its own sensor.
      root.querySelector(".boiler")?.addEventListener("click", (e) => {
        const k = e.target.closest?.("[data-k]")?.dataset.k;
        const id = k && c.boiler[k];
        if (id) this._fire("hass-more-info", { entityId: id });
      });
    }
    // Names and the status line are measured: again when the card resizes and once the font has loaded.
    if (typeof ResizeObserver !== "undefined") {
      this._ro = new ResizeObserver(() => {
        this._fitModes();
        this._fitStatus();
      });
      root.querySelectorAll(".modes, .label").forEach((n) => this._ro.observe(n));
    }
    document.fonts?.ready?.then(() => {
      this._fitModes();
      this._fitStatus();
    });
    this._built = true;
  }

  /* header_tap_action (icon_tap_action is the older name for the same thing). */
  _headerAction() {
    return this._config.header_tap_action || this._config.icon_tap_action;
  }

  /* The boiler line, built once: the state, then the optional parts, each behind its own
     separator so a hidden part takes its dot with it. Each value is a button that opens its
     sensor – unless the header is a link, which the whole line then follows (plain spans). */
  _boilerHtml(label) {
    const tag = label && this._headerAction() ? "span" : "button";
    const v = (k, cls = "", t = "") => `<${tag} class="bv${cls}" data-k="${k}">${t}</${tag}>`;
    const opt = (cls, inner, p = "p") => `<span class="o ${cls}" hidden><span class="sep">&nbsp;· </span><span class="${p}">${inner}</span></span>`;
    return `<div class="boiler${label ? "" : " flush"}">` +
      `<span class="p bs">${v("entity")}</span>` +
      opt("bsc", v("short_cycling", " sc", "short cycling")) +
      opt("bcl", v("calling"), "p names") +
      opt("bt", `${v("flow")} → ${v("return")}`) +
      opt("bage", "") +
      "</div>";
  }

  /* Write only what changed, so a tap never lands on a replaced node. */
  _renderBoiler() {
    const row = this.shadowRoot.querySelector(".boiler");
    if (!row) return;
    // What the label row already names (rooms, the hot water), so the line doesn't repeat it.
    const heating = this._status?.shown || [];
    const b = boilerLine(this._hass, this._config.boiler, heating);
    const q = (s) => row.querySelector(s);
    const text = (n, t) => n.textContent !== t && (n.textContent = t);
    const show = (n, on) => n.hidden !== !on && (n.hidden = !on);
    const st = q(".bs .bv");
    text(st, b.word);
    // Compared with what was last written: the browser serialises color-mix() its own way.
    if (st._col !== (b.col || "")) {
      st.style.color = b.col || "";
      st._col = b.col || "";
    }
    row.dataset.state = b.state || "offline";
    show(q(".bsc"), b.sc);
    show(q(".bcl"), b.calling.length > 0);
    const names = b.calling.map((n) => `<span class="n">${esc(n)}</span>`).join(", ");
    const cl = q(".bcl .bv");
    if (cl._h !== names) {
      cl.innerHTML = names;
      cl._h = names;
    }
    show(q(".bt"), !!b.flow);
    text(q('.bt [data-k="flow"]'), b.flow);
    text(q('.bt [data-k="return"]'), b.ret);
    show(q(".bage"), !!b.age);
    text(q(".bage .p"), b.age);
  }

  _render() {
    if (!this._config || !this._hass) return;
    if (!this._built) this._build();
    inkSchedule(this, ".lt", () => inkAlignTo(this.shadowRoot.querySelector(".label .title"), this.shadowRoot.querySelector(".boiler:not(.flush)")));
    const hass = this._hass;
    const root = this.shadowRoot;
    const c = this._config;
    const active = activeIndex(hass, c);
    root.querySelectorAll(".mode").forEach((b, i) => {
      // A flag (e.g. "on schedule") means nothing while a lock such as summer mode holds the rooms.
      const locked = c.lock?.entity && hass.states[c.lock.entity]?.state === "on";
      const on = i === active || (!locked && flagOn(hass, c, c.modes[i]));
      b.classList.toggle("on", on);
      b.setAttribute("aria-pressed", String(on));
    });
    const status = root.querySelector(".status");
    const ic = root.querySelector(".label > ha-icon");
    if (status && c.status === "activity") {
      // The header says what the heating is doing; the tiles below already show the mode.
      const a = activity(hass, c);
      const icon = a.icon || "mdi:thermostat";
      if (ic.getAttribute("icon") !== icon) ic.setAttribute("icon", icon);
      this._headColor = a.color;
      root.querySelector(".label").dataset.activity = a.kind;
      this._status = a;
    } else if (status) {
      // The active mode, under the title. The icon takes the active mode's colour – grey when
      // nothing is on – unless icon_color fixes it.
      const n = list(c.thermostats).length;
      const parts = !n ? (active >= 0 ? [c.modes[active].name] : [])
        : active >= 0 ? [n > 1 ? "All rooms" : "On", c.modes[active].name] : ["Mixed"];
      this._headColor = c.icon_color ? color(c.icon_color) : active >= 0 ? color(c.modes[active].color) : GREY;
      this._status = { parts: parts.filter(Boolean) };
    }
    // A tappable header icon sits in a tinted circle – the tap signal – and a tap target is never
    // grey: with no state colour of its own (idle, locked, Off) it is teal (design tokens → Colours).
    const shown = ic?.classList.contains("tap") && this._headColor === GREY ? TEAL : this._headColor;
    if (ic && ic.style.color !== shown) ic.style.color = shown;
    this._fitStatus();
    this._renderBoiler();
    const sw = root.querySelector(".switch");
    if (sw) {
      const s = hass.states[c.switch];
      const on = s?.state === "on";
      sw.classList.toggle("on", on);
      sw.setAttribute("aria-checked", String(on));
      const label = c.switch_name ?? "Automatic";
      if (sw.querySelector(".swl").textContent !== label) sw.querySelector(".swl").textContent = label;
    }
  }

  /* The summary under the title. Room names when they fit on one line, otherwise "Heating · 3
     rooms" (re-checked when the card resizes); either way it wraps only between its parts. */
  _fitStatus() {
    const status = this.shadowRoot?.querySelector(".status");
    const a = this._status;
    if (!status || !a) return;
    const full = partsHtml(a.parts);
    let html = full;
    if (a.short && status.clientWidth) {
      const key = `${full}|${status.clientWidth}`;
      if (key === this._statusKey) html = this._statusHtml;
      else {
        if (status._h !== full) {
          status.innerHTML = full;
          status._h = full;
        }
        status.classList.add("measure");
        if (status.scrollWidth > status.clientWidth) html = partsHtml(a.short);
        status.classList.remove("measure");
        this._statusKey = key;
        this._statusHtml = html;
      }
    }
    if (status._h !== html) {
      status.innerHTML = html;
      status._h = html;
    }
    status.parentElement.classList.toggle("one", !html);
  }

  /* Mode tiles: every name whole, never under 12px. A tile needs its name (at least the icon
     circle) plus its sides. In order:
       1. one row at equal widths, roomy sides;
       2. one row with the tight phone spacing, if every tile then fits at its own width (the
          flex row shares out the rest, so the tiles stay as even as the names allow) – checked
          in the real layout too, since a fraction of a pixel decides whether a flex row wraps;
       3. even rows, as balanced as they can be (3 + 3, not 5 + 1);
       4. one column, tight if that keeps the widest name whole; only a name wider than the
          card on its own wraps.
     Without layout (tests), the CSS default stays: one flex row that wraps a tile rather than
     squeezing its name. */
  _fitModes() {
    const box = this.shadowRoot?.querySelector(".modes");
    if (!box) return;
    const W = laidOut(box, box.clientWidth);
    const names = [...box.querySelectorAll(".mode .name")];
    if (!W || !names.length) return;
    box.classList.remove("wrap");
    const text = names.map((nm) => laidOut(nm, nm.scrollWidth));
    const tiles = (side) => text.map((w) => Math.max(SHAPE, w) + 2 * side);
    const roomy = tiles(TILE_SIDE);
    const tight = tiles(TILE_SIDE_TIGHT);
    const n = names.length;
    const gaps = TILE_GAP * (n - 1);
    const widest = Math.max(...roomy);
    const rows = () => {
      const fit = Math.max(1, Math.floor((W + TILE_GAP) / (widest + TILE_GAP)));
      if (fit > 1) return { cols: Math.ceil(n / Math.ceil(n / fit)), tight: false, wrap: false };
      const tightFits = Math.max(...tight) <= W;
      return { cols: 1, tight: widest > W && tightFits, wrap: !tightFits };
    };
    let layout;
    if (n * widest + gaps <= W) layout = { cols: 0, tight: false, wrap: false };
    else if (tight.reduce((s, w) => s + w, 0) + gaps <= W) layout = { cols: 0, tight: true, wrap: false };
    else layout = rows();
    this._layoutModes(box, layout);
    if (layout.cols === 0 && layout.tight && !this._oneRow(box)) this._layoutModes(box, rows());
  }

  _layoutModes(box, { cols, tight, wrap }) {
    box.classList.toggle("fit", cols > 0);
    if (cols && box.style.getPropertyValue("--cols") !== String(cols)) box.style.setProperty("--cols", String(cols));
    box.classList.toggle("tight", tight);
    box.classList.toggle("wrap", wrap);
  }

  /* Did the flex row really keep every tile on one line? (Reading offsetTop lays the card out.) */
  _oneRow(box) {
    const t = box.querySelectorAll(".mode");
    return t.length < 2 || t[t.length - 1].offsetTop === t[0].offsetTop;
  }

  /* what: what a failure message says you tried ("Couldn't switch to Night."). */
  async _tap(mode, what = "do that") {
    const a = mode?.tap_action;
    if (!a || a.action === "none") return;
    this._fire("haptic", "light");
    if (a.confirmation && !(await this._confirm(mode, a.confirmation))) return;
    try {
      if (a.action === "navigate") {
        history.pushState(null, "", a.navigation_path);
        this._fire("location-changed", { replace: false });
      } else if (a.action === "more-info") {
        this._fire("hass-more-info", { entityId: a.entity || mode.active?.entity });
      } else if (a.action === "toggle") {
        await this._hass.callService("homeassistant", "toggle", { entity_id: a.entity || mode.active?.entity });
      } else if (a.action === "perform-action" || a.action === "call-service") {
        const [domain, service] = String(a.perform_action || a.service).split(".");
        await this._hass.callService(domain, service, { ...(a.data || a.service_data || {}) }, a.target);
      }
    } catch (err) {
      this._fire("hass-notification", { message: err?.message || `Couldn't ${what}.` });
    }
  }

  /* Ask first. confirmation: true, or {title, icon, text, confirm_label}; every text may be a
     template. Defaults come from the tile (name, icon). The colour is the control's own: the
     tile's colour (teal for a tile without one, or a grey one), the switch's, or the header
     icon's. The older subject is no longer a line of its own: it stands in for the text when
     there is none. */
  async _confirm(mode, conf) {
    if (this._asking) return false;
    this._asking = true;
    try {
      const o = conf === true ? {} : conf || {};
      const [title, icon, subject, text, label] = await Promise.all(
        [o.title, o.icon, o.subject, o.text, o.confirm_label].map((v) => (v ? renderTemplate(this._hass, v) : Promise.resolve(""))),
      );
      const name = title.trim() || mode.name || "Are you sure?";
      return await confirmDialog({
        title: name,
        icon: icon.trim() || mode.icon || "mdi:help-circle-outline",
        color: mode.col || askColor(mode),
        text: text.trim() || subject.trim(),
        confirmLabel: label.trim() || name,
      });
    } finally {
      this._asking = false;
    }
  }

  async _toggleSwitch() {
    const c = this._config;
    const id = c.switch;
    const on = this._hass.states[id]?.state === "on";
    // For messages: the switch's friendly name, never its entity id.
    const name = this._hass.states[id]?.attributes?.friendly_name || c.switch_name || "the switch";
    const what = `turn ${name} ${on ? "off" : "on"}`;
    if (c.switch_tap_action) {
      return this._tap({
        name: c.switch_name ?? "Automatic", color: c.switch_color, icon: c.icon,
        active: { entity: id }, tap_action: c.switch_tap_action,
      }, what);
    }
    this._fire("haptic", "light");
    try {
      await this._hass.callService("homeassistant", on ? "turn_off" : "turn_on", { entity_id: id });
    } catch (err) {
      this._fire("hass-notification", { message: err?.message || `Couldn't ${what}.` });
    }
  }

  _fire(type, detail) {
    this.dispatchEvent(new CustomEvent(type, { detail, bubbles: true, composed: true }));
  }
}

async function registerClimateModesCard() {
  await window.customElements.whenDefined("home-assistant");
  const registry = window.customElements;
  if (registry.get(CMC_TAG)) return;
  registry.define(CMC_TAG, ClimateModesCard);
  window.customCards = window.customCards || [];
  window.customCards.push({
    type: CMC_TAG,
    name: "Climate modes",
    description: "Whole-house mode tiles (heating presets, aircon speeds…) with the active one highlighted.",
  });
  console.info(`%c CLIMATE-MODES-CARD %c ${CMC_VERSION} `, "background:#ff9800;color:#fff", "");
}

registerClimateModesCard();
})();

/* ===== enclosure-filter-card 1.2.2 ===== */
(() => {
/*
 * Enclosure filter card – https://github.com/igiannakas/homeassistant-custom-cards
 *
 * A printer enclosure's filter / vent (e.g. a StealthMax): the vent position as a
 * segmented selector (a tap moves the selection at once; it falls back if Home Assistant
 * doesn't confirm), intake and exhaust side by side (temperature, humidity, VOC, VOC with
 * manual calibration), the summary under the title, and any extra readings (e.g. the delta),
 * each with its unit, as a small line. Tap any value for its own more-info.
 * See cards/enclosure-filter-card/README.md for every option.
 */

const EFC_VERSION = "1.2.2";
const EFC_TAG = "enclosure-filter-card";
const PENDING_MS = 45000; // how long a vent move shows before Home Assistant confirms it

const C = {
  grey: "var(--grey-color, #9e9e9e)",
  green: "var(--green-color, #4caf50)",
  amber: "var(--amber-color, #ffc107)",
  orange: "var(--orange-color, #ff9800)",
  red: "var(--red-color, #f44336)",
};
// VOC index tiers (Sensirion), same as the air quality card: [colour, readable text colour].
const VOC = [
  [C.green, "color-mix(in srgb, var(--green-color, #4caf50) 75%, var(--primary-text-color))"],
  [C.amber, "color-mix(in srgb, var(--amber-color, #ffc107) 70%, var(--primary-text-color))"],
  [C.orange, "color-mix(in srgb, var(--orange-color, #ff9800) 80%, var(--primary-text-color))"],
  [C.red, "color-mix(in srgb, var(--red-color, #f44336) 85%, var(--primary-text-color))"],
];
const vocLevel = (v) => (v === null ? 0 : v >= 400 ? 3 : v >= 250 ? 2 : v >= 150 ? 1 : 0);
const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const num = (v) => (v === null || v === undefined || v === "" || !isFinite(Number(v)) ? null : Number(v));
const fmt = (n, d = 0) => (n === null ? "–" : n.toLocaleString("en-GB", { minimumFractionDigits: d, maximumFractionDigits: d }));

/* A reading with its unit, as the cards write them: "48%", "21.4°" (no C), "612 ppm". */
function withUnit(text, unit) {
  const u = String(unit || "").trim();
  if (!u || text === "–") return text;
  if (u === "%") return `${text}%`;
  if (/^°[CF]?$/.test(u)) return `${text}°`;
  return `${text} ${u}`;
}

/* "0" → Closed, "100" → Open, numbers as they are. */
function optionLabel(o) {
  if (String(o) === "0") return "Closed";
  if (String(o) === "100") return "Open";
  return String(o);
}

const CSS = `
  /* Icons centre their glyph with flex. As a plain block, ha-icon lays its glyph out on a text line
     and it sits 0.4–3px low (design rule: glyphs are centred on their row, measured). */
  ha-icon { display: inline-flex; align-items: center; justify-content: center; }
  ha-icon[hidden] { display: none; }
  :host { display: block; }
  ha-card { padding: 10px; }
  /* Spacing follows Mushroom: everything inside the card starts 10px from its edge (card padding).
     Two-line label row, the same on every card: a 24px icon in a 36px slot (where the glyph of a
     Mushroom icon sits), the 14px / 500 title at edge + 46 and the 12px summary under it on the
     same vertical line (ink-aligned, free to wrap). The icon is decorative: grey, no circle. */
  .label { display: flex; align-items: center; gap: 10px; min-height: 40px; padding: 0 0 8px; }
  .slot { flex: 0 0 36px; height: 36px; display: flex; align-items: center; justify-content: center; }
  .slot ha-icon { --mdc-icon-size: 24px; color: ${C.grey}; }
  .lt { flex: 1; min-width: 0; }
  .t { font-size: 14px; line-height: 20px; font-weight: 500; letter-spacing: .1px; color: var(--primary-text-color); overflow-wrap: break-word; }
  .lt.one .t { position: relative; top: 1px; } /* alone, a 20px line reads ~1px high next to the icon */
  .s { display: block; font-size: 12px; line-height: 16px; letter-spacing: .4px; color: var(--secondary-text-color); }
  .s:empty { display: none; }
  /* Summary parts stay whole; the line wraps only between them. */
  .p { white-space: nowrap; }
  .vent { display: flex; align-items: center; gap: 10px; margin: 0 0 10px; }
  .vl { flex: none; font-size: 12px; line-height: 16px; letter-spacing: .4px; color: var(--secondary-text-color); }
  /* Segmented selector (32px segments in a 38px track), as on the robot vacuum card. A label too
     long for its segment wraps (the segment grows), never cut; a single word is never split. */
  .seg { flex: 1; min-width: 0; display: flex; gap: 2px; padding: 3px; border-radius: 12px; background: rgba(var(--rgb-primary-text-color, 33,33,33), .05); }
  .opt { all: unset; box-sizing: border-box; flex: 1 1 0; min-width: min-content; min-height: 32px; padding: 0 6px; border-radius: 9px; cursor: pointer;
    display: flex; align-items: center; justify-content: center; text-align: center; font-size: 12px; line-height: 16px; font-weight: 500;
    color: var(--secondary-text-color); overflow-wrap: break-word; -webkit-tap-highlight-color: transparent; }
  .opt.on { background: var(--card-background-color, #fff); color: var(--primary-text-color); box-shadow: 0 1px 3px rgba(0,0,0,.15); }
  .io { display: flex; align-items: stretch; gap: 8px; }
  .side { box-sizing: border-box; flex: 1; min-width: 0; padding: 11px 10px; border-radius: 10px; cursor: pointer;
    background: rgba(var(--rgb-primary-text-color, 33,33,33), .04); display: grid; gap: 1px; -webkit-tap-highlight-color: transparent; }
  .vals { display: flex; flex-wrap: wrap; gap: 1px 10px; }
  .h { font-size: 14px; line-height: 20px; font-weight: 500; letter-spacing: .1px; color: var(--primary-text-color); overflow-wrap: break-word; }
  .v, .x { all: unset; box-sizing: border-box; display: inline-flex; align-items: center; gap: 2px; font-size: 12px; line-height: 16px;
    letter-spacing: .4px; color: var(--secondary-text-color); white-space: nowrap; cursor: pointer; border-radius: 4px;
    -webkit-tap-highlight-color: transparent; }
  /* An extra reading's name may wrap on a narrow card; its value and unit stay together. */
  .x { display: block; white-space: normal; overflow-wrap: break-word; }
  .v:active, .x:active { filter: brightness(.85); }
  .v:focus-visible, .x:focus-visible { outline: 2px solid var(--primary-color); outline-offset: 1px; }
  .v ha-icon { --mdc-icon-size: 14px; color: color-mix(in srgb, var(--secondary-text-color) 55%, transparent); }
  .arrow { align-self: center; --mdc-icon-size: 20px; color: color-mix(in srgb, var(--secondary-text-color) 45%, transparent); }
  .extra { display: flex; flex-wrap: wrap; gap: 2px 12px; padding: 10px 0 0; }
  .extra:empty { display: none; }
  .opt:active, .side:active { filter: brightness(.92); }
  .opt:focus-visible, .side:focus-visible { outline: 2px solid var(--primary-color); outline-offset: 1px; }
`;

/* Ink alignment (design rule): every line of a text block starts on the title's vertical line,
   measured on ink rather than boxes. A reading icon's glyph has its own side bearing inside its
   box (the thermometer 4px, the water drop 3.5px) and so does a leading "1"; each gets the
   margin that puts its ink under the title's first letter. The margin depends only on the glyph,
   not on where it sits, so it holds when a line wraps. */
const INK = { ctx: undefined, units: new Map() };
const inkCtx = () => {
  if (INK.ctx === undefined)
    INK.ctx = /jsdom/i.test(navigator.userAgent) ? null : document.createElement("canvas").getContext("2d");
  return INK.ctx;
};
const inkVisible = (el) => !el.hidden && getComputedStyle(el).display !== "none";
// The first thing drawn in el: a text node or an ha-icon.
function inkLead(el) {
  for (const n of el.childNodes) {
    if (n.nodeType === 3) {
      if (n.textContent.trim()) return { text: n };
    } else if (n.nodeType === 1 && inkVisible(n)) {
      if (n.localName === "ha-icon") return { icon: n };
      const r = inkLead(n);
      if (r) return r;
    }
  }
  return null;
}
// Left side bearing (px) of a text node's first character, in its own font.
function inkText(node) {
  const ctx = inkCtx();
  if (!ctx) return null;
  const cs = getComputedStyle(node.parentElement);
  ctx.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
  return -ctx.measureText(node.textContent.trim()[0]).actualBoundingBoxLeft;
}
// Left side bearing (px) of an icon's glyph; null until the icon has loaded.
function inkIcon(hi) {
  const svg = hi.shadowRoot?.querySelector("ha-svg-icon")?.shadowRoot?.querySelector("svg");
  if (!svg) return null;
  const name = hi.getAttribute("icon") || "";
  let u = INK.units.get(name);
  if (u === undefined) {
    let b;
    try {
      b = (svg.querySelector("g") || svg).getBBox();
    } catch (e) {
      return null;
    }
    if (!b.width) return null;
    u = b.x / (svg.viewBox?.baseVal?.width || 24);
    if (name) INK.units.set(name, u);
  }
  return u * (parseFloat(getComputedStyle(svg).width) || 0);
}
const inkSet = (el, px) => {
  const v = Math.abs(px) > 0.2 ? `${px.toFixed(2)}px` : "";
  if (el.style.marginLeft !== v) el.style.marginLeft = v;
};
// Align every block (title line first, then its lines); false while an icon is still loading.
function inkAlign(blocks) {
  let done = true;
  for (const b of blocks) {
    const lines = [...b.children].filter(inkVisible);
    const t = lines.length > 1 ? inkLead(lines[0]) : null;
    if (!t || !t.text) continue;
    const ref = inkText(t.text);
    if (ref === null) return true; // no canvas (tests): leave the layout alone
    for (const line of lines.slice(1)) {
      for (const hi of line.querySelectorAll(".v > ha-icon")) {
        const l = inkIcon(hi);
        if (l === null) done = false;
        else inkSet(hi, ref - l);
      }
      const lead = inkLead(line);
      if (lead && lead.text) inkSet(line, ref - inkText(lead.text));
    }
  }
  return done;
}
// Re-align after a render, once per frame; retries while icons load, then calls after().
function inkSchedule(host, selector, after) {
  if (host._inkQueued) return;
  host._inkQueued = true;
  requestAnimationFrame(() => {
    host._inkQueued = false;
    const root = host.shadowRoot;
    if (!root) return;
    const done = inkAlign(root.querySelectorAll(selector));
    if (after) after();
    host._inkTries = done ? 0 : (host._inkTries || 0) + 1;
    if (!done && host._inkTries < 20) setTimeout(() => inkSchedule(host, selector, after), 150);
  });
}

class EnclosureFilterCard extends HTMLElement {
  static getStubConfig() {
    return { title: "Filter", intake: {}, exhaust: {} };
  }

  static getConfigForm() {
    const side = (name, title) => ({
      type: "expandable", name, title, schema: [
        { name: "temperature", selector: { entity: { domain: "sensor" } } },
        { name: "humidity", selector: { entity: { domain: "sensor" } } },
        { name: "voc", selector: { entity: { domain: "sensor" } } },
        { name: "voc_manual", selector: { entity: { domain: "sensor" } } },
      ],
    });
    return {
      schema: [
        { name: "title", selector: { text: {} } },
        { name: "vent", selector: { entity: { domain: ["select", "input_select"] } } },
        side("intake", "Intake"),
        side("exhaust", "Exhaust"),
        { name: "details", selector: { object: {} } },
      ],
      computeLabel: (s) =>
        ({ title: "Title", vent: "Vent position (select)", temperature: "Temperature", humidity: "Humidity", voc: "VOC index", voc_manual: "VOC index (manual calibration)", details: "Extra readings (optional)" })[s.name] ?? s.name,
      computeHelper: (s) => ({ details: "List of {entity, name}, shown as one small line." })[s.name],
    };
  }

  setConfig(config) {
    if (!config) throw new Error("Missing configuration");
    this._config = { intake: {}, exhaust: {}, ...config };
    this._built = false;
    this._pending = {};
    if (this._hass) this._render();
  }

  set hass(hass) {
    this._hass = hass;
    this._render();
  }

  getCardSize() {
    return 3;
  }

  getGridOptions() {
    return { columns: "full", rows: "auto" };
  }

  disconnectedCallback() {
    clearTimeout(this._pendTimer);
  }

  /* A vent move shown before Home Assistant confirms it (like the vacuum's floor switch): the
     pressed segment moves at once; the real state takes over once it matches, or after 45 s. */
  _pend(k, v) {
    this._pending[k] = { v, t: Date.now() };
  }
  _shown(k, actual) {
    const p = this._pending[k];
    if (!p) return actual;
    if (p.v === actual || Date.now() - p.t > PENDING_MS) {
      delete this._pending[k];
      return actual;
    }
    return p.v;
  }

  _options() {
    const s = this._hass.states[this._config.vent];
    return (s?.attributes?.options || []).filter((o) => isFinite(Number(o)));
  }

  _build() {
    const root = this.shadowRoot || this.attachShadow({ mode: "open" });
    const opts = this._config.vent ? this._options() : [];
    const side = (k, title) => `<div class="side ${k}" role="button" tabindex="0"><div class="h">${esc(title)}</div><div class="vals"></div></div>`;
    root.innerHTML = `<style>${CSS}</style><ha-card>
      <div class="label"><div class="slot"><ha-icon icon="mdi:air-filter"></ha-icon></div>
        <div class="lt"><div class="t">${esc(this._config.title ?? "Filter")}</div><span class="s"></span></div></div>
      ${opts.length ? `<div class="vent"><span class="vl">Vent</span><div class="seg" role="group" aria-label="Vent">
        ${opts.map((o) => `<button class="opt" data-o="${esc(o)}" aria-pressed="false">${esc(optionLabel(o))}</button>`).join("")}</div></div>` : ""}
      <div class="io">${side("in", this._config.intake_name || "Intake")}<ha-icon class="arrow" icon="mdi:arrow-right-thick"></ha-icon>${side("out", this._config.exhaust_name || "Exhaust")}</div>
      <div class="extra"></div></ha-card>`;
    root.querySelectorAll(".opt").forEach((b) => b.addEventListener("click", () => this._select(b.dataset.o)));
    // A value opens its own sensor; the rest of a side opens its VOC (or temperature).
    const sideMore = (el) => {
      const c = el.classList.contains("in") ? this._config.intake : this._config.exhaust;
      return c.voc || c.temperature;
    };
    const open = (e) => {
      const v = e.target.closest("[data-e]");
      const sd = e.target.closest(".side");
      this._more(v ? v.dataset.e : sd && sideMore(sd));
    };
    root.querySelector(".io").addEventListener("click", open);
    root.querySelector(".extra").addEventListener("click", open);
    root.querySelector(".io").addEventListener("keydown", (e) => {
      if ((e.key === "Enter" || e.key === " ") && e.target.classList.contains("side")) {
        e.preventDefault();
        open(e);
      }
    });
    this._built = true;
  }

  _side(cfg) {
    const st = (id) => (id ? num(this._hass.states[id]?.state) : undefined);
    const t = st(cfg.temperature);
    const h = st(cfg.humidity);
    const v = st(cfg.voc);
    const vm = st(cfg.voc_manual);
    const parts = [];
    const btn = (id, style, icon, iconStyle, text) =>
      `<button class="v" data-e="${esc(id)}"${style ? ` style="${style}"` : ""}><ha-icon icon="${icon}"${iconStyle ? ` style="${iconStyle}"` : ""}></ha-icon>${text}</button>`;
    if (t !== undefined) parts.push(btn(cfg.temperature, "", "mdi:thermometer", "", t === null ? "–" : `${t.toFixed(1)}°`));
    if (h !== undefined) parts.push(btn(cfg.humidity, "", "mdi:water-percent", "", h === null ? "–" : `${Math.round(h)}%`));
    // A VOC tier colours a known reading only; an unknown one stays the quiet reading grey.
    const voc = (id, val, label) => {
      const [c, tc] = val === null ? ["", ""] : VOC[vocLevel(val)];
      parts.push(btn(id, tc ? `color:${tc}` : "", "mdi:spray", c ? `color:${c}` : "", `${label} ${fmt(val)}`));
    };
    if (v !== undefined) voc(cfg.voc, v, "VOC");
    if (vm !== undefined) voc(cfg.voc_manual, vm, "VOC (manual)");
    return { html: parts.join(""), voc: v };
  }

  _render() {
    inkSchedule(this, ".side, .lt");
    if (!this._config || !this._hass) return;
    if (!this._built) this._build();
    const root = this.shadowRoot;
    // Only touch the DOM when something changed, so a tap is never lost mid-update.
    const set = (n, v) => {
      // Compared with what was last written: innerHTML never serialises back to the same string
      // (and ink alignment adds margins), which rewrote the readings on every update.
      if (n && n._h !== v) {
        n.innerHTML = v;
        n._h = v;
      }
    };
    const vent = this._shown("vent", this._hass.states[this._config.vent]?.state);
    if (!this._pending.vent) clearTimeout(this._pendTimer);
    root.querySelectorAll(".opt").forEach((b) => {
      const on = b.dataset.o === vent;
      b.classList.toggle("on", on);
      if (b.getAttribute("aria-pressed") !== String(on)) b.setAttribute("aria-pressed", String(on));
    });
    const a = this._side(this._config.intake);
    const b = this._side(this._config.exhaust);
    set(root.querySelector(".side.in .vals"), a.html);
    set(root.querySelector(".side.out .vals"), b.html);
    // The summary, under the title: each part whole, the line breaking only between parts.
    const sum = [
      vent && !isFinite(Number(vent)) ? `Vent: ${vent}` : "",
      a.voc != null && b.voc != null ? `VOC ${fmt(a.voc)} → ${fmt(b.voc)}` : "",
    ].filter(Boolean).map((p) => `<span class="p">${esc(p)}</span>`).join("&nbsp;· ");
    set(root.querySelector(".s"), sum);
    root.querySelector(".lt").classList.toggle("one", !sum);
    const extra = (this._config.details || [])
      .map((d) => (typeof d === "string" ? { entity: d } : d))
      .filter((d) => this._hass.states[d.entity])
      .map((d) => {
        const st = this._hass.states[d.entity];
        const n = num(st.state);
        const name = d.name || st.attributes.friendly_name || d.entity;
        const value = n === null
          ? (["unknown", "unavailable"].includes(st.state) ? "–" : st.state)
          : withUnit(fmt(n, Math.abs(n) < 100 && n % 1 ? 1 : 0), st.attributes.unit_of_measurement);
        return `<button class="x" data-e="${esc(d.entity)}">${esc(name)} <span class="p">${esc(value)}</span></button>`;
      })
      .join("");
    set(root.querySelector(".extra"), extra);
  }

  /* The pressed segment moves at once; it falls back at once if Home Assistant refuses, else
     when the 45 s are up without the vent's state agreeing. */
  async _select(option) {
    const id = this._config.vent;
    const [domain] = id.split(".");
    this._pend("vent", option);
    this._render();
    clearTimeout(this._pendTimer);
    this._pendTimer = setTimeout(() => this._render(), PENDING_MS + 50);
    try {
      await this._hass.callService(domain === "input_select" ? "input_select" : "select", "select_option", { entity_id: id, option });
    } catch (err) {
      delete this._pending.vent;
      this._render();
      this.dispatchEvent(new CustomEvent("hass-notification", { detail: { message: err?.message || "Couldn't move the vent." }, bubbles: true, composed: true }));
    }
  }

  _more(entityId) {
    if (entityId) this.dispatchEvent(new CustomEvent("hass-more-info", { detail: { entityId }, bubbles: true, composed: true }));
  }
}

async function registerEnclosureFilterCard() {
  await window.customElements.whenDefined("home-assistant");
  const registry = window.customElements;
  if (registry.get(EFC_TAG)) return;
  registry.define(EFC_TAG, EnclosureFilterCard);
  window.customCards = window.customCards || [];
  window.customCards.push({
    type: EFC_TAG,
    name: "Enclosure filter",
    description: "Printer enclosure filter / vent: vent position, intake vs exhaust temperature, humidity and VOC.",
  });
  console.info(`%c ENCLOSURE-FILTER-CARD %c ${EFC_VERSION} `, "background:#009688;color:#fff", "");
}

registerEnclosureFilterCard();
})();

/* ===== energy-summary-card 1.4.1 ===== */
(() => {
/*
 * Energy summary card – https://github.com/igiannakas/homeassistant-custom-cards
 *
 * One compact row: power now, and energy used today, yesterday and this month
 * so far, each with what it costs. Tap a number for its sensor; tap anywhere else
 * for the full Energy dashboard.
 * Totals come from Home Assistant's long-term statistics, so they match the
 * Energy dashboard; today and the month also add what the meter has counted
 * since the latest 5-minute statistics, so they tick live instead of lagging.
 * The price comes from the Energy settings unless you set one.
 * See cards/energy-summary-card/README.md for every option.
 */

const ESC_VERSION = "1.4.1";
const ESC_TAG = "energy-summary-card";
const REFRESH_MS = 120000;

// Teal = you can tap this: the circle is the card's tap target (the user's reference teal).
const TEAL = "var(--teal-color, #009688)";
const tint = (c, p) => `color-mix(in srgb, ${c} ${p}%, transparent)`;
const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const num = (v) => (v === null || v === undefined || v === "" || !isFinite(Number(v)) ? null : Number(v));
// Numbers with the user's digit grouping: 1,235 · 12.3 · 1,204.
const fmt = (n, d, locale) => n.toLocaleString(locale || "en-GB", { minimumFractionDigits: d, maximumFractionDigits: d });

/* 616 W · 1,235 W · 12.3 kW */
function power(w, locale) {
  if (w === null) return ["–", "W"];
  return Math.abs(w) >= 10000 ? [fmt(w / 1000, 1, locale), "kW"] : [fmt(Math.round(w) || 0, 0, locale), "W"];
}

/* 7.99 · 86.6 · 1,204 kWh – about three significant figures. */
function energy(kwh, locale) {
  if (kwh === null) return ["–", "kWh"];
  const a = Math.abs(kwh);
  return [fmt(kwh, a < 10 ? 2 : a < 100 ? 1 : 0, locale), "kWh"];
}

/* The sensor's state in kWh, whatever energy unit it reports. */
function kwhState(s) {
  const v = num(s?.state);
  if (v === null) return null;
  const u = s.attributes?.unit_of_measurement;
  return u === "Wh" ? v / 1000 : u === "MWh" ? v * 1000 : v;
}

/*
 * What the meter has counted since the statistics stop (the end of the latest
 * 5-minute block, when it read `anchor`). A meter that has dropped by more than
 * 10% was reset – a daily meter at midnight – so everything it shows is new;
 * that is the same rule Home Assistant's statistics use.
 */
function sinceStats(live, anchor) {
  if (live === null || anchor === null) return 0;
  if (live < anchor * 0.9) return live;
  return Math.max(0, live - anchor);
}

function money(v, currency, locale) {
  if (v === null || !currency) return "";
  try {
    return new Intl.NumberFormat(locale || "en-GB", { style: "currency", currency }).format(v);
  } catch (e) {
    return `${v.toFixed(2)} ${currency}`;
  }
}

/* Costs (design rule): under a pound in pence – "7p", under a penny "0.5p" – and from a pound up
   as money, "£1.23"; the same for cents in euros and dollars. Other currencies always as money. */
const MINOR = { GBP: "p", EUR: "c", USD: "¢" };
function cost(v, currency, locale) {
  if (v === null || v === undefined || !Number.isFinite(v) || !currency) return "";
  const unit = MINOR[currency];
  // Rounded to the penny first, so 99.5p reads £1.00 (never "100p", nor £0.99 from 0.995).
  const q = Math.round(Math.abs(v) * 100);
  if (!unit || q >= 100) return money((v < 0 ? -q : q) / 100, currency, locale);
  const c = v * 100;
  return `${c > 0 && c < 0.95 ? c.toFixed(1) : Math.round(c)}${unit}`;
}

/* Running cost of the current draw, the same way: "15p/h", "0.2p/h", "£1.20/h". */
function perHour(v, currency, locale) {
  const c = cost(v, currency, locale);
  return c ? `${c}/h` : "";
}

/* The price per kWh: the card's own setting, else the grid source in the Energy settings. */
async function findPrice(hass, cfg) {
  if (typeof cfg.price === "string" && /^[a-z_]+\.\w+/.test(cfg.price)) return { entity: cfg.price };
  if (num(cfg.price) !== null) return { value: num(cfg.price) };
  try {
    const prefs = await hass.callWS({ type: "energy/get_prefs" });
    const flows = [];
    for (const src of prefs.energy_sources || []) {
      if (src.type !== "grid") continue;
      if (src.stat_energy_from) flows.push(src); // current format
      for (const f of src.flow_from || []) flows.push(f); // older format
    }
    const f = flows.find((x) => x.stat_energy_from === cfg.energy) || flows[0];
    if (!f) return null;
    if (f.entity_energy_price) return { entity: f.entity_energy_price };
    if (typeof f.number_energy_price === "number") return { value: f.number_energy_price };
  } catch (e) {
    /* Energy not set up, or no permission – costs are just left out. */
  }
  return null;
}

const CSS = `
  /* Icons centre their glyph with flex. As a plain block, ha-icon lays its glyph out on a text line
     and it sits 0.4–3px low (design rule: glyphs are centred on their row, measured). */
  ha-icon { display: inline-flex; align-items: center; justify-content: center; }
  ha-icon[hidden] { display: none; }
  :host { display: block; }
  ha-card { container-type: inline-size; cursor: pointer; -webkit-tap-highlight-color: transparent; }
  /* Spacing follows Mushroom: content starts 10px from the card edge, the first text at edge + 46
     (36px circle + 10px gap), on every screen. */
  .row { display: flex; align-items: center; gap: 10px; padding: 12px 10px; }
  .shape { flex: 0 0 36px; width: 36px; height: 36px; border-radius: 50%; display: flex; align-items: center; justify-content: center; }
  .shape ha-icon { --mdc-icon-size: 24px; } /* same as Mushroom / tile card icons */
  /* The numbers are never cut: equal widths while all four fit, a longer one takes what it needs,
     and only when a row can't hold them does one move to a second row. Each stat has a divider
     and 10px (--pl) before its text; the block is pulled left by that much, and the 1px clip on
     its left edge hides the divider of whichever stat starts a row – so the first text of every
     row lines up at edge + 46. */
  .stats { --pl: 10px; flex: 1; min-width: 0; display: flex; flex-wrap: wrap; row-gap: 8px;
    margin-left: calc(-1px - var(--pl)); clip-path: inset(-12px -12px -12px 1px); }
  .stat { box-sizing: border-box; flex: 1 1 0; min-width: max-content; padding: 0 6px 0 var(--pl);
    border-left: 1px solid var(--divider-color, rgba(0,0,0,.12)); }
  /* Captions under the numbers: 11px. */
  .k { font-size: 11px; line-height: 14px; font-weight: 500; letter-spacing: .02em; color: var(--secondary-text-color); }
  /* Text matches Mushroom / tile cards: values 14px medium in the primary colour (no colour on
     values), costs 12px regular in the secondary colour. The whole card is one tap target: it
     opens the Energy dashboard, which has every detail. */
  .v { font-size: 14px; line-height: 20px; font-weight: 500; letter-spacing: .1px; color: var(--primary-text-color); white-space: nowrap; }
  .v small { font-size: 11px; font-weight: 400; color: var(--secondary-text-color); margin-left: 2px; }
  .c { font-size: 12px; line-height: 16px; letter-spacing: .4px; color: var(--secondary-text-color); }
  .c:empty::before { content: "\\00a0"; }
  ha-card:active { filter: brightness(.92); }
  ha-card:focus-visible { outline: 2px solid var(--primary-color); outline-offset: 1px; }
  /* Phone width: a little less air between the numbers, so all four still fit on one row more often. */
  @container (max-width: 400px) {
    .stats { --pl: 8px; }
    .stat { padding-right: 4px; }
  }
`;

/* Ink alignment (design rule): every line of a text block starts on the title's vertical line,
   measured on ink rather than boxes. A reading icon's glyph has its own side bearing inside its
   box (the thermometer 4px, the water drop 3.5px) and so does a leading "1"; each gets the
   margin that puts its ink under the title's first letter. The margin depends only on the glyph,
   not on where it sits, so it holds when a line wraps. */
const INK = { ctx: undefined, units: new Map() };
const inkCtx = () => {
  if (INK.ctx === undefined)
    INK.ctx = /jsdom/i.test(navigator.userAgent) ? null : document.createElement("canvas").getContext("2d");
  return INK.ctx;
};
const inkVisible = (el) => !el.hidden && getComputedStyle(el).display !== "none";
// The first thing drawn in el: a text node or an ha-icon.
function inkLead(el) {
  for (const n of el.childNodes) {
    if (n.nodeType === 3) {
      if (n.textContent.trim()) return { text: n };
    } else if (n.nodeType === 1 && inkVisible(n)) {
      if (n.localName === "ha-icon") return { icon: n };
      const r = inkLead(n);
      if (r) return r;
    }
  }
  return null;
}
// Left side bearing (px) of a text node's first character, in its own font.
function inkText(node) {
  const ctx = inkCtx();
  if (!ctx) return null;
  const cs = getComputedStyle(node.parentElement);
  ctx.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
  return -ctx.measureText(node.textContent.trim()[0]).actualBoundingBoxLeft;
}
// Left side bearing (px) of an icon's glyph; null until the icon has loaded.
function inkIcon(hi) {
  const svg = hi.shadowRoot?.querySelector("ha-svg-icon")?.shadowRoot?.querySelector("svg");
  if (!svg) return null;
  const name = hi.getAttribute("icon") || "";
  let u = INK.units.get(name);
  if (u === undefined) {
    let b;
    try {
      b = (svg.querySelector("g") || svg).getBBox();
    } catch (e) {
      return null;
    }
    if (!b.width) return null;
    u = b.x / (svg.viewBox?.baseVal?.width || 24);
    if (name) INK.units.set(name, u);
  }
  return u * (parseFloat(getComputedStyle(svg).width) || 0);
}
const inkSet = (el, px) => {
  const v = Math.abs(px) > 0.2 ? `${px.toFixed(2)}px` : "";
  if (el.style.marginLeft !== v) el.style.marginLeft = v;
};
// Align every block (title line first, then its lines); false while an icon is still loading.
function inkAlign(blocks) {
  let done = true;
  for (const b of blocks) {
    const lines = [...b.children].filter(inkVisible);
    const t = lines.length > 1 ? inkLead(lines[0]) : null;
    if (!t || !t.text) continue;
    const ref = inkText(t.text);
    if (ref === null) return true; // no canvas (tests): leave the layout alone
    for (const line of lines.slice(1)) {
      for (const hi of line.querySelectorAll(".v > ha-icon")) {
        const l = inkIcon(hi);
        if (l === null) done = false;
        else inkSet(hi, ref - l);
      }
      const lead = inkLead(line);
      if (lead && lead.text) inkSet(line, ref - inkText(lead.text));
    }
  }
  return done;
}
// Re-align after a render, once per frame; retries while icons load, then calls after().
function inkSchedule(host, selector, after) {
  if (host._inkQueued) return;
  host._inkQueued = true;
  requestAnimationFrame(() => {
    host._inkQueued = false;
    const root = host.shadowRoot;
    if (!root) return;
    const done = inkAlign(root.querySelectorAll(selector));
    if (after) after();
    host._inkTries = done ? 0 : (host._inkTries || 0) + 1;
    if (!done && host._inkTries < 20) setTimeout(() => inkSchedule(host, selector, after), 150);
  });
}

class EnergySummaryCard extends HTMLElement {
  static getStubConfig(hass) {
    const ids = Object.keys(hass?.states || {});
    const by = (unit) => ids.find((id) => id.startsWith("sensor.") && hass.states[id].attributes?.unit_of_measurement === unit);
    return { power: by("W") || "", energy: by("kWh") || "", navigation_path: "/energy" };
  }

  static getConfigForm() {
    return {
      schema: [
        { name: "power", required: true, selector: { entity: { domain: "sensor", device_class: "power" } } },
        { name: "energy", required: true, selector: { entity: { domain: "sensor", device_class: "energy" } } },
        { type: "grid", name: "", schema: [
          { name: "price", selector: { number: { min: 0, step: 0.0001, mode: "box" } } },
          { name: "icon", selector: { icon: {} } },
        ] },
        { name: "navigation_path", selector: { navigation: {} } },
      ],
      computeLabel: (s) =>
        ({ power: "Power now", energy: "Energy (kWh)", price: "Price per kWh (optional)", icon: "Icon", navigation_path: "Tap goes to" })[s.name] ?? s.name,
      computeHelper: (s) =>
        ({
          energy: "Today, yesterday and this month come from this sensor's statistics, like the Energy dashboard.",
          price: "Leave empty to use the grid price from Settings → Energy.",
        })[s.name],
    };
  }

  setConfig(config) {
    if (!config?.power && !config?.energy) throw new Error("Set power and/or energy");
    this._config = { ...config };
    this._built = false;
    this._totals = { today: null, yesterday: null, month: null, anchor: null };
    this._price = undefined;
    this._fetchedAt = 0;
    if (this._hass) {
      this._refresh();
      this._render();
    }
  }

  set hass(hass) {
    const first = !this._hass;
    this._hass = hass;
    if (first || Date.now() - this._fetchedAt > REFRESH_MS) this._refresh();
    this._render();
  }

  getCardSize() {
    return 1;
  }

  getGridOptions() {
    return { columns: "full", rows: "auto" };
  }

  connectedCallback() {
    this._timer = setInterval(() => this._hass && this._refresh(), REFRESH_MS);
  }

  disconnectedCallback() {
    clearInterval(this._timer);
  }

  async _refresh() {
    this._fetchedAt = Date.now();
    const hass = this._hass;
    const id = this._config?.energy;
    if (!hass || !id) return;
    if (this._price === undefined) this._price = await findPrice(hass, this._config);
    const units = { energy: "kWh" };
    const change = async (calendar) => {
      try {
        const r = await hass.callWS({ type: "recorder/statistic_during_period", statistic_id: id, calendar, types: ["change"], units });
        return num(r?.change);
      } catch (e) {
        return null;
      }
    };
    // Where the statistics stop: the latest 5-minute block and what the meter read at its end.
    const tail = async () => {
      try {
        const r = await hass.callWS({
          type: "recorder/statistics_during_period",
          start_time: new Date(Date.now() - 3600000).toISOString(),
          statistic_ids: [id],
          period: "5minute",
          types: ["state"],
          units,
        });
        const rows = r?.[id] || [];
        const last = rows[rows.length - 1];
        return last && num(last.state) !== null ? { end: last.end, state: num(last.state) } : null;
      } catch (e) {
        return null;
      }
    };
    const before = await tail();
    let [today, yesterday, month] = await Promise.all([
      change({ period: "day" }),
      change({ period: "day", offset: -1 }),
      change({ period: "month" }),
    ]);
    const after = await tail();
    // A block landed mid-refresh: read today and the month again so they end where `after` does.
    if (before?.end !== after?.end) [today, month] = await Promise.all([change({ period: "day" }), change({ period: "month" })]);
    this._totals = { today, yesterday, month, anchor: after ? after.state : null };
    this._render();
  }

  _priceValue() {
    const p = this._price;
    if (!p) return null;
    if (p.entity) return num(this._hass.states[p.entity]?.state);
    return num(p.value);
  }

  _build() {
    const root = this.shadowRoot || this.attachShadow({ mode: "open" });
    const stat = (key) => `<div class="stat ${key}"><div class="k"></div><div class="v"></div><div class="c"></div></div>`;
    root.innerHTML = `<style>${CSS}</style>
      <ha-card role="button" tabindex="0"><div class="row">
        <div class="shape" style="background:${tint(TEAL, 20)}"><ha-icon style="color:${TEAL}"></ha-icon></div>
        <div class="stats">${["now", "today", "yesterday", "month"].map(stat).join("")}</div>
      </div></ha-card>`;
    const card = root.querySelector("ha-card");
    // One tap target: anywhere on the card opens the Energy dashboard (or the power sensor).
    card.addEventListener("click", () => this._tap());
    card.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        this._tap();
      }
    });
    this._built = true;
  }

  _render() {
    inkSchedule(this, ".stat");
    if (!this._config || !this._hass) return;
    if (!this._built) this._build();
    const hass = this._hass;
    const root = this.shadowRoot;
    const currency = hass.config?.currency;
    const locale = hass.locale?.language || hass.language;
    const price = this._priceValue();
    const costOf = (kwh) => (kwh === null || price === null ? "" : cost(kwh * price, currency, locale));
    const w = num(hass.states[this._config.power]?.state);
    const month = new Date().toLocaleDateString(locale || "en-GB", { month: "long" });
    // Today and the month run live: statistics up to the latest block, plus the meter since then.
    const extra = sinceStats(kwhState(hass.states[this._config.energy]), this._totals.anchor);
    const live = (v) => (v === null ? null : v + extra);
    const today = live(this._totals.today);
    const monthSoFar = live(this._totals.month);
    const rows = {
      now: ["Now", power(w, locale), w === null || price === null ? "" : perHour((w / 1000) * price, currency, locale)],
      today: ["Today", energy(today, locale), costOf(today)],
      yesterday: ["Yesterday", energy(this._totals.yesterday, locale), costOf(this._totals.yesterday)],
      month: [month.charAt(0).toUpperCase() + month.slice(1), energy(monthSoFar, locale), costOf(monthSoFar)],
    };
    root.querySelector(".shape ha-icon").setAttribute("icon", this._config.icon || "mdi:home-lightning-bolt");
    for (const [key, [label, [value, unit], money_]] of Object.entries(rows)) {
      const el = root.querySelector(`.stat.${key}`);
      el.style.display = key === "now" ? (this._config.power ? "" : "none") : this._config.energy ? "" : "none";
      // Only touch the DOM when something changed, so a tap is never lost mid-update.
      const v = `${esc(value)}<small>${esc(unit)}</small>`;
      const k = el.querySelector(".k");
      const vv = el.querySelector(".v");
      const c = el.querySelector(".c");
      if (k.textContent !== label) k.textContent = label;
      if (vv._h !== v) {
        vv.innerHTML = v;
        vv._h = v;
      }
      if (c.textContent !== money_) c.textContent = money_;
    }
  }

  _tap() {
    const path = this._config.navigation_path;
    if (path) {
      history.pushState(null, "", path);
      this._fire("location-changed", { replace: false });
    } else this._more(this._config.power || this._config.energy);
  }

  _more(entityId) {
    if (entityId) this._fire("hass-more-info", { entityId });
  }

  _fire(type, detail) {
    this.dispatchEvent(new CustomEvent(type, { detail, bubbles: true, composed: true }));
  }
}

async function registerEnergySummaryCard() {
  await window.customElements.whenDefined("home-assistant");
  const registry = window.customElements;
  if (registry.get(ESC_TAG)) return;
  registry.define(ESC_TAG, EnergySummaryCard);
  window.customCards = window.customCards || [];
  window.customCards.push({
    type: ESC_TAG,
    name: "Energy summary",
    description: "Power now plus today, yesterday and this month, with costs, in one compact row.",
  });
  console.info(`%c ENERGY-SUMMARY-CARD %c ${ESC_VERSION} `, "background:#009688;color:#fff", "");
}

registerEnergySummaryCard();
})();

/* ===== heating-schedule-card 1.1.0 ===== */
(() => {
/*
 * Heating schedule card – https://github.com/igiannakas/homeassistant-custom-cards
 *
 * Every room's heating day on one card, and an editor to change it.
 *
 *   type: custom:heating-schedule-card
 *   rooms:
 *     - climate: climate.living_room_thermostat
 *       schedule: input_select.living_room_heating_schedule
 *       name: Living Room        # optional, defaults to the area name
 *       icon: mdi:sofa           # optional, defaults to the area icon
 *
 * The schedules live in the Scheduler integration (nielsfaber/scheduler-component). Each room has
 * a schedule helper (an input_select or select whose options are modes: comfort, night, away,
 * frost_protection) that Scheduler sets at each change of the day, and the thermostat (e.g.
 * Roomstat) follows the helper. The card reads Scheduler's schedules over its websocket API, finds
 * the ones that set each room's helper, and draws each room's day as a 24-hour bar: a block per
 * mode in the mode's colour (Day amber, Night purple, Away blue, Off grey, the same colours as the
 * Heating controls card), with its icon and the room's temperature for that mode. A line marks
 * now. Under each room's name: the temperature now and its target, then what comes next ("Night
 * at 21:30") or why the room is not following the schedule (a mode set by hand, window open,
 * nobody home, summer lock), with a Resume button where it applies.
 *
 * Tap a room to edit its day: drag the dividers or step them in quarter hours, pick each block's
 * mode, add or remove a change. Choose which rooms get the times (rooms that share a schedule are
 * picked together; leave one out and it keeps its own times) and which days (every day, weekdays
 * or the weekend, or one day). Save works out the Scheduler changes – edit, split, add, merge or
 * remove schedules – and makes them with Scheduler's own services. When the days differ between
 * schedules, a day strip appears at the top to look at any day of the week.
 *
 * See cards/heating-schedule-card/README.md for every option.
 */

const HSC_VERSION = "1.1.0";
const HSC_TAG = "heating-schedule-card";

const NAMED = ["red", "pink", "purple", "deep-purple", "indigo", "blue", "light-blue", "cyan", "teal", "green", "light-green",
  "lime", "yellow", "amber", "orange", "deep-orange", "brown", "grey", "blue-grey"];
const FALLBACK = { red: "#f44336", pink: "#e91e63", purple: "#926bc7", "deep-purple": "#6e41ab", indigo: "#3f51b5", blue: "#2196f3",
  "light-blue": "#03a9f4", cyan: "#00bcd4", teal: "#009688", green: "#4caf50", "light-green": "#8bc34a", lime: "#cddc39",
  yellow: "#ffeb3b", amber: "#ffc107", orange: "#ff9800", "deep-orange": "#ff6f22", brown: "#795548", grey: "#9e9e9e",
  "blue-grey": "#607d8b" };
/* A colour name or CSS colour as CSS – only values that are safe inside a style attribute. */
function colorOf(c) {
  const v = String(c ?? "").trim().toLowerCase();
  if (NAMED.includes(v)) return `var(--${v}-color, ${FALLBACK[v]})`;
  if (/^#[0-9a-f]{3,8}$/.test(v) || /^(rgb|rgba|hsl|hsla)\([\d\s.,%/]+\)$/.test(v)) return v;
  return `var(--grey-color, ${FALLBACK.grey})`;
}
const C = { teal: colorOf("teal"), grey: colorOf("grey"), orange: colorOf("orange"), red: colorOf("red"), amber: colorOf("amber") };
const tint = (c, p) => `color-mix(in srgb, ${c} ${p}%, transparent)`;
/* Readable coloured text: mixed toward the text colour, so it reads on light and dark themes. */
const tx = (c, p) => `color-mix(in srgb, ${c} ${p}%, var(--primary-text-color))`;
const NEUTRAL = (a) => `rgba(var(--rgb-primary-text-color, 33,33,33), ${a})`;
const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const LIVE = (s) => s && s !== "unavailable" && s !== "unknown";
const num = (v) => (v === null || v === undefined || v === "" || !isFinite(Number(v)) ? null : Number(v));
/* 19.8 → "19.8", 20 → "20": temperatures as people say them. */
const deg = (v) => (v === null ? "–" : String(Math.round(v * 10) / 10));
const join = (parts) => parts.filter(Boolean).map((p) => `<span class="p">${p}</span>`).join("&nbsp;· ");
/* "“Living Room heating” lost its switch", "2 schedules lost their switches". */
const lostText = (ghosts) =>
  ghosts.length === 1 ? `“${ghosts[0].name || ghosts[0].entity}” lost its switch` : `${ghosts.length} schedules lost their switches`;
const listNames = (names) => (names.length < 2 ? names[0] || "" : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`);

/* ---------- Modes ---------- */

/* What each schedule helper option means. `preset` is the thermostat preset behind it (Roomstat
   calls Night "eco"), used for the temperature and for naming the preset a room is in now. */
const MODES = {
  comfort: { name: "Day", icon: "mdi:weather-sunny", color: "amber", preset: "comfort" },
  night: { name: "Night", icon: "mdi:weather-night", color: "purple", preset: "eco" },
  eco: { name: "Night", icon: "mdi:weather-night", color: "purple", preset: "eco" },
  away: { name: "Away", icon: "mdi:home-export-outline", color: "blue", preset: "away" },
  frost_protection: { name: "Off", icon: "mdi:radiator-off", color: "grey", preset: "frost_protection" },
};
/* Thermostat presets (preset_mode) by name, for "Off by hand". */
const PRESET_NAMES = { comfort: "Day", eco: "Night", away: "Away", frost_protection: "Off", boost: "Boost", none: "Manual", home: "Home",
  sleep: "Sleep", activity: "Activity" };
const PRESET_COLORS = { comfort: "amber", eco: "purple", away: "blue", frost_protection: "grey", boost: "red", none: "teal" };
const keyOf = (o) => String(o ?? "").trim().toLowerCase().replace(/[\s-]+/g, "_");
const capital = (s) => {
  const t = String(s ?? "").replace(/_/g, " ").trim();
  return t ? t[0].toUpperCase() + t.slice(1) : "–";
};

/* ---------- Days and times ---------- */

const DAYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];
const DAY_SHORT = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const DAY_LONG = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const ALL = 127; //      a set of days is a bit mask: bit 0 = Monday … bit 6 = Sunday
const WORKDAYS = 31;
const WEEKEND = 96;
const bit = (d) => 1 << d;
const bits = (m) => DAYS.reduce((n, _, i) => n + ((m >> i) & 1), 0);
const STEP = 15; //      minutes: times snap to quarter hours
const DAY_MIN = 1440;

/* Scheduler's weekdays list as a mask: daily, workday, weekend or mon…sun. Workday and weekend
   follow Monday–Friday here (Scheduler asks the workday sensor, which also knows the holidays). */
function maskOf(weekdays) {
  const list = Array.isArray(weekdays) && weekdays.length ? weekdays : ["daily"];
  let m = 0;
  for (const w of list) {
    if (w === "daily") m |= ALL;
    else if (w === "workday") m |= WORKDAYS;
    else if (w === "weekend") m |= WEEKEND;
    else if (DAYS.includes(w)) m |= bit(DAYS.indexOf(w));
  }
  return m || ALL;
}
const weekdaysOf = (m) => (m === ALL ? ["daily"] : DAYS.filter((_, i) => (m >> i) & 1));
/* "Every day", "Weekdays", "Weekend", "Saturday", "Mon–Wed, Fri". */
function daysLabel(m) {
  if (m === ALL) return "Every day";
  if (m === WORKDAYS) return "Weekdays";
  if (m === WEEKEND) return "Weekend";
  if (bits(m) === 1) return DAY_LONG[DAYS.findIndex((_, i) => (m >> i) & 1)];
  const runs = [];
  for (let i = 0; i < 7; i++) {
    if (!((m >> i) & 1)) continue;
    const last = runs[runs.length - 1];
    if (last && last[1] === i - 1) last[1] = i;
    else runs.push([i, i]);
  }
  return runs
    .map(([a, b]) => (b - a >= 2 ? `${DAY_SHORT[a]}–${DAY_SHORT[b]}` : b > a ? `${DAY_SHORT[a]}, ${DAY_SHORT[b]}` : DAY_SHORT[a]))
    .join(", ");
}

/* "on weekdays", "at the weekend", "on Saturday", "every day". */
const onDays = (m) =>
  m === ALL ? "every day" : m === WORKDAYS ? "on weekdays" : m === WEEKEND ? "at the weekend" : `on ${daysLabel(m)}`;

const pad = (n) => String(n).padStart(2, "0");
const hm = (m) => `${pad(Math.floor((((m % DAY_MIN) + DAY_MIN) % DAY_MIN) / 60))}:${pad((((m % DAY_MIN) + DAY_MIN) % DAY_MIN) % 60)}`;
const hms = (m) => `${hm(m)}:00`;
function parseClock(s) {
  const x = /^(\d{1,2}):(\d{2})(?::(\d{2}))?$/.exec(String(s ?? "").trim());
  if (!x || +x[1] > 23 || +x[2] > 59) return null;
  return +x[1] * 60 + +x[2];
}
const SUN_RE = /^(sunrise|sunset)([+-])(\d{1,2}):(\d{2})(?::\d{2})?$/;
/* A timeslot time: "06:00:00", or "sunrise+00:30" placed with today's sunrise. */
function parseTime(s, sun) {
  const c = parseClock(s);
  if (c !== null) return { min: c, fixed: true };
  const m = SUN_RE.exec(String(s ?? "").trim());
  if (!m || !sun || sun[m[1]] === null || sun[m[1]] === undefined) return null;
  const off = +m[3] * 60 + +m[4];
  return { min: (((sun[m[1]] + (m[2] === "+" ? off : -off)) % DAY_MIN) + DAY_MIN) % DAY_MIN, fixed: false };
}
/* Clock parts of a moment in a time zone: the day of the week (0 = Monday) and minutes since midnight. */
function zoned(ms, tz) {
  const p = {};
  for (const x of new Intl.DateTimeFormat("en-GB", {
    timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).formatToParts(new Date(ms)))
    p[x.type] = x.value;
  const dow = (new Date(Date.UTC(+p.year, +p.month - 1, +p.day)).getUTCDay() + 6) % 7;
  return { dow, min: Number(p.hour) * 60 + Number(p.minute) };
}

/* ---------- Programmes ---------- */

/* A room's day is a programme: blocks [{s, m}] from 00:00, each running until the next block's
   start (the last until midnight); m is a helper option, or null where nothing is scheduled. */
function compress(arr) {
  const out = [];
  for (let i = 0; i < DAY_MIN; i++) {
    const v = arr[i] ?? null;
    if (!out.length || out[out.length - 1].m !== v) out.push({ s: i, m: v });
  }
  return out;
}
/* Paint timeslots onto the day. A slot with a stop sets its value from start to stop (crossing
   midnight if stop is earlier); a slot without one is a trigger whose value holds until the next. */
function programOf(slots) {
  const arr = new Array(DAY_MIN);
  const fill = (a, b, v) => {
    for (let i = a; i < b; i++) arr[i] = v;
  };
  const trig = slots.filter((s) => s.stop === null).sort((a, b) => a.start - b.start);
  trig.forEach((t, i) => {
    const next = trig[(i + 1) % trig.length].start;
    const n = ((next - t.start - 1 + DAY_MIN) % DAY_MIN) + 1;
    for (let k = 0; k < n; k++) arr[(t.start + k) % DAY_MIN] = t.val;
  });
  for (const s of slots) {
    if (s.stop === null) continue;
    const end = s.stop === 0 ? DAY_MIN : s.stop;
    if (end > s.start) fill(s.start, end, s.val);
    else {
      fill(s.start, DAY_MIN, s.val);
      fill(0, s.stop, s.val);
    }
  }
  return compress(arr);
}
const ends = (prog) => prog.map((b, i) => (i < prog.length - 1 ? prog[i + 1].s : DAY_MIN));
const modeAt = (prog, min) => {
  let m = null;
  for (const b of prog || []) if (b.s <= min) m = b.m;
  return m;
};
/* Merge neighbours with the same mode and start at 00:00. */
function normProg(prog) {
  const out = [];
  for (const b of [...prog].sort((a, c) => a.s - c.s)) {
    if (out.length && out[out.length - 1].m === b.m) continue;
    out.push({ s: b.s, m: b.m });
  }
  if (out.length) out[0].s = 0;
  return out;
}
const sameProg = (a, b) => JSON.stringify(normProg(a || [])) === JSON.stringify(normProg(b || []));

/* ---------- Scheduler data ---------- */

const optionOf = (a) => a?.service_data?.option ?? a?.data?.option;
/* The room (its helper's entity id) an action sets, or null for any other action. */
function actionRoom(a, byEnt) {
  const e = a?.entity_id ?? a?.service_data?.entity_id;
  if (typeof e !== "string" || !byEnt.has(e)) return null;
  return a.service === `${e.split(".")[0]}.select_option` && optionOf(a) !== undefined ? e : null;
}
/* One Scheduler schedule as the card sees it: its days, each room's programme, and whether the
   card can rewrite its times without losing anything (plain: fixed times with a stop, no
   conditions, repeating, no date range, the same rooms in every slot). */
function parseSchedule(raw, byEnt, sun) {
  const slots = Array.isArray(raw.timeslots) ? raw.timeslots : [];
  let other = false;
  let plain = slots.length > 0;
  const vals = new Map();
  const times = slots.map((ts, i) => {
    const st = parseTime(ts.start, sun);
    const hasStop = ts.stop !== null && ts.stop !== undefined && ts.stop !== "";
    const sp = hasStop ? parseTime(ts.stop, sun) : null;
    if (!st || !hasStop || !sp || !st.fixed || !sp.fixed) plain = false;
    if (Array.isArray(ts.conditions) && ts.conditions.length) plain = false;
    for (const a of ts.actions || []) {
      const e = actionRoom(a, byEnt);
      if (!e) {
        other = true;
        continue;
      }
      if (!vals.has(e)) vals.set(e, new Array(slots.length).fill(undefined));
      vals.get(e)[i] = keyOf(optionOf(a));
    }
    return { start: st ? st.min : null, stop: sp ? sp.min : hasStop ? undefined : null };
  });
  if ((raw.repeat_type && raw.repeat_type !== "repeat") || raw.start_date || raw.end_date) plain = false;
  const rooms = new Map();
  for (const [e, v] of vals) {
    if (v.some((x) => x === undefined)) plain = false;
    rooms.set(e, programOf(times.map((t, i) => ({ ...t, val: v[i] })).filter((t) => t.start !== null && t.stop !== undefined)));
  }
  return {
    id: raw.schedule_id, entity: raw.entity_id, name: raw.name || "", mask: maskOf(raw.weekdays),
    enabled: raw.enabled !== false, plain, other, rooms, raw,
  };
}

/* Only what Scheduler's schema takes, in a fixed key order (empty conditions are refused). */
function sanitizeSlot(ts) {
  const out = { start: ts.start };
  if (ts.stop !== null && ts.stop !== undefined && ts.stop !== "") out.stop = ts.stop;
  const conds = Array.isArray(ts.conditions) ? ts.conditions : [];
  if (conds.length) {
    out.conditions = conds.map((c) => {
      const o = { entity_id: c.entity_id, value: c.value, match_type: c.match_type };
      if (c.attribute) o.attribute = c.attribute;
      return o;
    });
    if (ts.condition_type) out.condition_type = ts.condition_type;
    if (ts.track_conditions !== null && ts.track_conditions !== undefined) out.track_conditions = !!ts.track_conditions;
  }
  out.actions = (ts.actions || []).map((a) => {
    const o = {};
    if (a.entity_id) o.entity_id = a.entity_id;
    o.service = a.service;
    const data = a.service_data ?? a.data;
    if (data && typeof data === "object") o.service_data = data;
    return o;
  });
  return out;
}
/* Slots compared without caring about the order of the actions in them. */
const slotsSig = (slots) =>
  JSON.stringify(
    slots.map(sanitizeSlot).map((s) => ({ ...s, actions: [...s.actions].sort((a, b) => String(a.entity_id).localeCompare(String(b.entity_id))) })),
  );
/* A programme as Scheduler timeslots for these rooms. */
function buildSlots(prog, rooms) {
  const p = normProg(prog);
  const e = ends(p);
  return p.map((b, i) => ({
    start: hms(b.s),
    stop: hms(e[i] === DAY_MIN ? 0 : e[i]),
    actions: rooms.map((r) => ({ entity_id: r.schedule, service: `${r.schedule.split(".")[0]}.select_option`, service_data: { option: r.options?.[b.m] ?? b.m } })),
  }));
}
/* The slots with only (keep) or without (!keep) these rooms' actions; empty slots dropped. */
function filterRooms(slots, set, byEnt, keep) {
  return slots
    .map((ts) => ({ ...ts, actions: (ts.actions || []).filter((a) => set.has(actionRoom(a, byEnt)) === keep) }))
    .filter((ts) => ts.actions.length);
}
function genName(rooms, mask) {
  const who = listNames(rooms.map((r) => r.name)) || "Heating";
  return `${who} heating${mask === ALL ? "" : ` (${daysLabel(mask)})`}`;
}

/*
 * Save plan: give `prog` to every room in `targets` (helper entity ids) on every day in `days`,
 * and leave every other room-day as it is. Works schedule by schedule:
 *   - all of its rooms and all of its days are changing → its times are rewritten;
 *   - all of its rooms, some of its days → it keeps the other days;
 *   - some of its rooms → those rooms leave it (taking their old times for the days that don't
 *     change into a schedule of their own).
 * Whatever is still needed becomes new schedules, one per set of days. Schedules left with the
 * same rooms and the same times are merged.
 *
 * A schedule whose rooms or days change needs a new name, and it is replaced (a new schedule,
 * then the old one removed) rather than renamed: Scheduler renames by deleting the switch and
 * creating a new one, and since Scheduler 3.3.9 the new one is never created – the schedule
 * stays loaded with its old settings and no switch until Home Assistant restarts (16 Nov 2026).
 * So `name` is never sent with scheduler.edit.
 *
 * Returns the service calls in an order that never leaves a room-day without a schedule if a
 * call fails part way: adds, then edits (each after the switch-on of a schedule that is off),
 * then removes.
 */
function planSave(models, rooms, targets, days, prog) {
  const byEnt = new Map(rooms.map((r) => [r.schedule, r]));
  const inOrder = (set) => rooms.filter((r) => set.has(r.schedule));
  const items = models.map((s) => ({
    s, mask: s.mask, roomSet: new Set(s.rooms.keys()), slots: Array.isArray(s.raw.timeslots) ? s.raw.timeslots : [],
    plain: s.plain, other: s.other, touched: false, removed: false,
  }));
  const need = new Map([...targets].map((t) => [t, days]));
  for (const it of items) {
    const ra = new Set([...it.roomSet].filter((e) => targets.has(e)));
    const da = it.mask & days;
    if (!ra.size || !da) continue;
    const allRooms = ra.size === it.roomSet.size && !it.other;
    it.touched = true;
    if (allRooms && da === it.mask && it.plain) {
      it.slots = buildSlots(prog, inOrder(ra));
      for (const e of ra) need.set(e, need.get(e) & ~da);
    } else if (allRooms && da !== it.mask) {
      it.mask &= ~da;
    } else {
      const rest = it.mask & ~da;
      if (rest)
        items.push({ s: null, mask: rest, roomSet: new Set(ra), slots: filterRooms(it.slots, ra, byEnt, true), plain: it.plain, other: false,
          touched: true, removed: false });
      it.slots = filterRooms(it.slots, ra, byEnt, false);
      for (const e of ra) it.roomSet.delete(e);
      if (!it.slots.length) it.removed = true;
    }
  }
  const groups = new Map();
  for (const [e, m] of need) {
    if (!m) continue;
    if (!groups.has(m)) groups.set(m, new Set());
    groups.get(m).add(e);
  }
  for (const [m, set] of groups)
    items.push({ s: null, mask: m, roomSet: set, slots: buildSlots(prog, inOrder(set)), plain: true, other: false, touched: true, removed: false });

  // Merge schedules that now hold the same rooms and times on different days.
  const mergeable = (it) => !it.removed && it.plain && !it.other && it.roomSet.size > 0;
  const sig = (it) => `${[...it.roomSet].sort().join("|")}#${slotsSig(it.slots)}`;
  for (let again = true; again; ) {
    again = false;
    for (let i = 0; i < items.length && !again; i++)
      for (let j = i + 1; j < items.length && !again; j++) {
        const a = items[i];
        const b = items[j];
        if (!mergeable(a) || !mergeable(b) || !(a.touched || b.touched) || a.mask & b.mask || sig(a) !== sig(b)) continue;
        const [keep, drop] = !a.s && b.s ? [b, a] : a.s && b.s && bits(b.mask) > bits(a.mask) ? [b, a] : [a, b];
        keep.mask |= drop.mask;
        keep.touched = true;
        drop.removed = true;
        again = true;
      }
  }

  const adds = [];
  const edits = [];
  const removes = [];
  const add = (name, it, raw = {}) => {
    const data = { name, weekdays: weekdaysOf(it.mask), timeslots: it.slots.map(sanitizeSlot), repeat_type: raw.repeat_type || "repeat" };
    if (raw.start_date) data.start_date = raw.start_date;
    if (raw.end_date) data.end_date = raw.end_date;
    if (Array.isArray(raw.tags) && raw.tags.length) data.tags = [...raw.tags];
    adds.push({ domain: "scheduler", service: "add", data });
  };
  const remove = (s) => removes.push({ domain: "scheduler", service: "remove", data: { entity_id: s.entity }, name: s.name });
  for (const it of items) {
    if (!it.s) {
      if (!it.removed) add(genName(inOrder(it.roomSet), it.mask), it);
      continue;
    }
    if (it.removed) {
      if (it.touched) remove(it.s);
      continue;
    }
    if (!it.touched) continue;
    const daysChanged = it.mask !== it.s.mask;
    const slotsChanged = slotsSig(it.slots) !== slotsSig(it.s.raw.timeslots || []);
    const roomsChanged = it.roomSet.size !== it.s.rooms.size;
    const name = !it.other && (roomsChanged || daysChanged) ? genName(inOrder(it.roomSet), it.mask) : it.s.name;
    if (name !== it.s.name) {
      // Replaced, not renamed (see above). The new schedule runs, like any schedule saved here.
      add(name, it, it.s.raw);
      remove(it.s);
      continue;
    }
    if (!daysChanged && !slotsChanged) continue;
    const data = {};
    if (daysChanged) data.weekdays = weekdaysOf(it.mask);
    if (slotsChanged) data.timeslots = it.slots.map(sanitizeSlot);
    // Editing a schedule that is off turns it on: a schedule changed here is meant to run.
    if (!it.s.enabled) edits.push({ domain: "switch", service: "turn_on", data: { entity_id: it.s.entity }, name: it.s.name });
    edits.push({ domain: "scheduler", service: "edit", name: it.s.name,
      data: { entity_id: it.s.entity, ...data, start_date: it.s.raw.start_date ?? null, end_date: it.s.raw.end_date ?? null } });
  }
  return [...adds, ...edits, ...removes];
}

/* ---------- Styles ---------- */

const SEG_CSS = `
  .seg { display: flex; gap: 2px; padding: 3px; border-radius: 12px; background: ${NEUTRAL(0.05)}; }
  .seg button { all: unset; box-sizing: border-box; flex: 1 1 0; min-width: 0; min-height: 32px; padding: 0 6px; border-radius: 9px; cursor: pointer;
    display: flex; align-items: center; justify-content: center; gap: 4px; text-align: center; font-size: 12px; line-height: 16px; font-weight: 500;
    color: var(--secondary-text-color); overflow-wrap: break-word; -webkit-tap-highlight-color: transparent; }
  .seg button[aria-pressed="true"] { background: var(--card-background-color, #fff); color: var(--primary-text-color); box-shadow: 0 1px 3px rgba(0,0,0,.15); }
  .seg button:active { filter: brightness(.92); }
  .seg button:focus-visible { outline: 2px solid var(--primary-color); outline-offset: 1px; }
  .seg button ha-icon { --mdc-icon-size: 16px; }
  .seg[hidden] { display: none; }
`;

/* A day bar: blocks in their mode's colour, each labelled with what fits. */
const BAR_CSS = `
  .bar { position: relative; height: 28px; border-radius: 6px; overflow: hidden; background: ${NEUTRAL(0.05)}; }
  .b { position: absolute; top: 0; bottom: 0; box-sizing: border-box; display: flex; align-items: center; justify-content: center; gap: 3px;
    overflow: hidden; white-space: nowrap; font-size: 12px; line-height: 16px; font-weight: 500; letter-spacing: .2px; }
  .b + .b { border-left: 2px solid var(--card-background-color, #fff); }
  .b ha-icon { --mdc-icon-size: 14px; flex: none; }
  .b.none { background: ${NEUTRAL(0.04)}; color: var(--secondary-text-color); }
`;

const CSS = `
  /* Icons centre their glyph with flex. As a plain block, ha-icon lays its glyph out on a text line
     and it sits 0.4–3px low (design rule: glyphs are centred on their row, measured). */
  ha-icon { display: inline-flex; align-items: center; justify-content: center; }
  ha-icon[hidden] { display: none; }
  :host { display: block; }
  ha-card { padding: 10px; container-type: inline-size; }
  /* Label row, the same on every card: a 24px glyph in a 36px slot (decorative, so no circle), the
     title at edge + 46 like Mushroom, the summary under it. Moved out by the border width, as
     Mushroom's content overlaps the border (a margin, never a calc in the padding). */
  .label { display: flex; align-items: center; gap: 10px; min-height: 40px; padding: 0 0 8px; margin: 0 calc(-1 * var(--ha-card-border-width, 1px)); }
  .label > ha-icon { flex: 0 0 36px; height: 36px; --mdc-icon-size: 24px; color: ${C.grey}; }
  .lt { flex: 1; min-width: 0; }
  .lt > span { display: block; }
  .title { font-size: 14px; line-height: 20px; font-weight: 500; letter-spacing: .1px; color: var(--primary-text-color); overflow-wrap: break-word; }
  .lt.one .title { position: relative; top: 1px; } /* alone, a 20px line reads ~1px high next to the glyph */
  .status { font-size: 12px; line-height: 16px; letter-spacing: .4px; color: var(--secondary-text-color); }
  .status:empty { display: none; }
  .p { white-space: nowrap; }
  .days { margin: 0 0 10px; }
  .days button[aria-current="date"]:not([aria-pressed="true"]) { color: ${tx(C.teal, 75)}; }
  /* Hours over the bars, on the bars' own left and right edges (inside the tiles' 10px). */
  .axis { position: relative; height: 16px; margin: 0 10px 4px; font-size: 11px; line-height: 16px; letter-spacing: .4px; color: var(--secondary-text-color); }
  .axis span { position: absolute; top: 0; transform: translateX(-50%); }
  .axis span:first-child { transform: none; }
  .axis span:last-child { transform: translateX(-100%); }
  .rooms { display: grid; gap: 8px; }
  /* A tile per room; it glows orange while the room heats. */
  .room { box-sizing: border-box; min-width: 0; padding: 11px 10px; border-radius: 10px; cursor: pointer; background: ${NEUTRAL(0.04)};
    -webkit-tap-highlight-color: transparent; transition: background-color 180ms; }
  .room.heat { background: ${tint(C.orange, 10)}; }
  .head { display: flex; align-items: center; gap: 10px; }
  .shape { all: unset; box-sizing: border-box; flex: 0 0 36px; width: 36px; height: 36px; border-radius: 50%; display: flex; align-items: center;
    justify-content: center; cursor: pointer; background: color-mix(in srgb, currentColor 20%, transparent); -webkit-tap-highlight-color: transparent; }
  .shape ha-icon { --mdc-icon-size: 24px; }
  .txt { flex: 1; min-width: 0; }
  .txt > span { display: block; }
  .nm { font-size: 14px; line-height: 20px; font-weight: 500; letter-spacing: .1px; color: var(--primary-text-color); overflow-wrap: break-word; }
  .nm .link { --mdc-icon-size: 14px; height: 20px; margin-left: 4px; vertical-align: top; color: color-mix(in srgb, var(--secondary-text-color) 55%, transparent); }
  .sc { font-size: 12px; line-height: 16px; letter-spacing: .4px; color: var(--secondary-text-color); }
  .sc .v { all: unset; cursor: pointer; border-radius: 4px; white-space: nowrap; }
  .sc .warn { color: ${tx(C.amber, 70)}; }
  /* Primary pill (36px = the icon circle), neutral, its icon teal: you can tap it. */
  .pill { all: unset; box-sizing: border-box; flex: none; display: inline-flex; align-items: center; justify-content: center; gap: 6px;
    height: 36px; padding: 0 14px 0 10px; border-radius: 18px; cursor: pointer; white-space: nowrap;
    font-size: 13px; font-weight: 600; letter-spacing: .2px; color: var(--primary-text-color); background: ${NEUTRAL(0.05)};
    -webkit-tap-highlight-color: transparent; }
  .pill ha-icon { --mdc-icon-size: 18px; color: ${C.teal}; }
  .pill[hidden] { display: none; }
  .pill[aria-disabled="true"] { opacity: .45; cursor: default; }
  .room .bar { margin-top: 10px; }
  .bar.off { opacity: .45; }
  .now { position: absolute; top: 0; bottom: 0; width: 2px; margin-left: -1px; background: var(--primary-text-color);
    box-shadow: 0 0 0 1px var(--card-background-color, #fff); pointer-events: none; }
  .now[hidden] { display: none; }
  /* filter, never transform: scaling moves the hit area mid-tap. */
  .room:active, .pill:active, .shape:active, .sc .v:active { filter: brightness(.92); }
  .room:focus-visible, .pill:focus-visible, .shape:focus-visible, .sc .v:focus-visible { outline: 2px solid var(--primary-color); outline-offset: 1px; }
  ${SEG_CSS}
  ${BAR_CSS}
`;

/* The editor sheet (Bubble look). */
const SHEET_CSS = `
  ha-icon { display: inline-flex; align-items: center; justify-content: center; }
  ha-icon[hidden] { display: none; }
  :host { position: fixed; inset: 0; z-index: 9999; display: flex; align-items: center; justify-content: center;
    font-family: var(--ha-font-family-body, Roboto, sans-serif); }
  .backdrop { position: absolute; inset: 0; background: rgba(0,0,0,.32); backdrop-filter: blur(6px);
    -webkit-backdrop-filter: blur(6px); animation: fade 160ms ease-out; }
  .dialog { position: relative; box-sizing: border-box; width: min(400px, calc(100vw - 32px)); max-height: calc(100vh - 32px); overflow: auto;
    overscroll-behavior: contain; padding: 25px 18px 18px; border-radius: 32px; color: var(--primary-text-color);
    background: color-mix(in srgb, var(--card-background-color, #fff) 94%, transparent);
    backdrop-filter: blur(20px); -webkit-backdrop-filter: blur(20px); box-shadow: 0 12px 40px rgba(0,0,0,.25);
    animation: pop 180ms cubic-bezier(.2,.9,.3,1.2); }
  .row { display: flex; align-items: center; gap: 6px; padding-left: 8px; }
  .glyph { flex: 0 0 42px; height: 42px; display: flex; align-items: center; justify-content: center; border-radius: 50%; }
  .glyph ha-icon { --mdc-icon-size: 24px; }
  .tt { flex: 1; min-width: 0; padding-left: 4px; }
  .title { font-size: 20px; line-height: 26px; font-weight: 600; overflow-wrap: break-word; }
  .sub { font-size: 15px; line-height: 21px; color: var(--secondary-text-color); }
  /* The big bar: drag the dividers. */
  .ebar { position: relative; margin: 22px 8px 0; touch-action: none; }
  .ebar .bar { height: 44px; border-radius: 10px; }
  .h { all: unset; position: absolute; top: -6px; bottom: -6px; width: 24px; margin-left: -12px; display: flex; justify-content: center;
    cursor: ew-resize; touch-action: none; -webkit-tap-highlight-color: transparent; }
  .h::before { content: ""; width: 4px; border-radius: 2px; background: var(--primary-text-color); box-shadow: 0 0 0 2px var(--card-background-color, #fff); }
  .h:focus-visible::before { background: var(--primary-color); }
  .h.drag::before { width: 6px; }
  .eaxis { position: relative; height: 16px; margin: 6px 8px 0; font-size: 11px; line-height: 16px; letter-spacing: .4px; color: var(--secondary-text-color); }
  .eaxis span { position: absolute; top: 0; transform: translateX(-50%); }
  .eaxis span:first-child { transform: none; }
  .eaxis span:last-child { transform: translateX(-100%); }
  .blocks { margin-top: 14px; display: grid; gap: 4px; }
  .blk { display: grid; gap: 6px; padding: 10px; border-radius: 16px; background: ${NEUTRAL(0.05)}; }
  .tm { display: flex; align-items: center; gap: 4px; min-height: 30px; }
  .t { min-width: 52px; text-align: center; font-size: 16px; line-height: 22px; font-weight: 600; font-variant-numeric: tabular-nums; }
  .to { flex: 1; font-size: 15px; line-height: 21px; color: var(--secondary-text-color); font-variant-numeric: tabular-nums; padding-left: 4px; }
  .step, .del { all: unset; box-sizing: border-box; flex: none; width: 30px; height: 30px; border-radius: 15px; display: flex; align-items: center;
    justify-content: center; cursor: pointer; background: ${NEUTRAL(0.06)}; color: var(--primary-text-color); -webkit-tap-highlight-color: transparent; }
  .step ha-icon, .del ha-icon { --mdc-icon-size: 18px; }
  .step.first { visibility: hidden; }
  .del { background: none; color: var(--secondary-text-color); }
  .add { all: unset; box-sizing: border-box; margin-top: 8px; display: inline-flex; align-items: center; gap: 6px; height: 30px; padding: 0 12px 0 8px;
    border-radius: 15px; cursor: pointer; font-size: 12px; font-weight: 600; letter-spacing: .2px; background: ${NEUTRAL(0.05)};
    -webkit-tap-highlight-color: transparent; }
  .add ha-icon { --mdc-icon-size: 16px; color: ${C.teal}; }
  .sec { margin-top: 18px; display: grid; gap: 8px; }
  .sec[hidden] { display: none; }
  .k { font-size: 12px; line-height: 16px; font-weight: 500; letter-spacing: .4px; color: var(--secondary-text-color); padding-left: 2px; }
  .chips { display: flex; flex-wrap: wrap; gap: 8px; }
  .chip { all: unset; box-sizing: border-box; flex: 1 1 0; min-width: max-content; display: inline-flex; align-items: center; justify-content: center; gap: 6px;
    height: 30px; padding: 0 12px 0 8px; border-radius: 15px; cursor: pointer; white-space: nowrap; font-size: 12px; font-weight: 600; letter-spacing: .2px;
    color: var(--secondary-text-color); background: ${NEUTRAL(0.05)}; -webkit-tap-highlight-color: transparent; }
  .chip ha-icon { --mdc-icon-size: 16px; }
  .chip[aria-pressed="true"] { background: ${tint(C.teal, 18)}; color: ${tx(C.teal, 70)}; }
  .chip[aria-disabled="true"] { cursor: default; }
  .hint { font-size: 13px; line-height: 18px; color: var(--secondary-text-color); padding-left: 2px; }
  .hint:empty, .note:empty, .err:empty { display: none; }
  .note { margin-top: 16px; font-size: 13px; line-height: 18px; color: ${tx(C.amber, 70)}; padding-left: 2px; }
  .err { margin-top: 16px; font-size: 13px; line-height: 18px; color: ${tx(C.red, 85)}; padding-left: 2px; }
  .actions { margin-top: 20px; padding-top: 20px; border-top: 1px solid var(--divider-color, rgba(0,0,0,.12)); display: grid;
    grid-template-columns: 1fr 1fr; gap: 8px; }
  .act { all: unset; box-sizing: border-box; display: flex; align-items: center; gap: 10px; height: 56px; padding-left: 10px;
    border-radius: 28px; cursor: pointer; font-size: 16px; font-weight: 600; background: ${NEUTRAL(0.07)}; color: var(--primary-text-color);
    -webkit-tap-highlight-color: transparent; }
  .act .glyph { flex-basis: 36px; height: 36px; background: ${tint(C.grey, 20)}; }
  .act .glyph ha-icon { --mdc-icon-size: 22px; color: ${C.grey}; }
  .act.save { background: ${C.orange}; color: #fff; }
  .act.save .glyph { background: rgba(255,255,255,.2); }
  .act.save .glyph ha-icon { color: #fff; }
  /* Cancel – it only dismisses the confirmation – is full size like the confirm button, in a plain
     light grey: quiet beside the coloured choice, never black text on a mid grey (design tokens → Dialogs). */
  .act.dismiss { background: ${NEUTRAL(0.1)}; color: var(--primary-text-color); }
  .act.dismiss .glyph { background: ${NEUTRAL(0.08)}; }
  .act.dismiss .glyph ha-icon { color: var(--primary-text-color); }
  .act[aria-disabled="true"] { opacity: .6; cursor: default; }
  .step:active, .del:active, .add:active, .chip:active, .act:active { filter: brightness(.92); }
  .step:focus-visible, .del:focus-visible, .add:focus-visible, .chip:focus-visible, .act:focus-visible { outline: 2px solid var(--primary-color); outline-offset: 2px; }
  ${SEG_CSS}
  ${BAR_CSS}
  @keyframes fade { from { opacity: 0; } }
  @keyframes pop { from { opacity: 0; transform: scale(.94); } }
`;

/* Ink alignment (design rule): every line of a text block starts on the title's vertical line,
   measured on ink rather than boxes. A leading letter has its own side bearing; each line gets the
   margin that puts its first ink under the title's first letter. */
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
    } else if (n.nodeType === 1 && inkVisible(n) && n.localName !== "ha-icon") {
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
function inkAlign(blocks) {
  for (const b of blocks) {
    const lines = [...b.children].filter(inkVisible);
    const t = lines.length > 1 ? inkLead(lines[0]) : null;
    if (!t) continue;
    const ref = inkText(t);
    if (ref === null) return;
    for (const line of lines.slice(1)) {
      const lead = inkLead(line);
      if (!lead) continue;
      const v = ref - inkText(lead);
      const px = Math.abs(v) > 0.2 ? `${v.toFixed(2)}px` : "";
      if (line.style.marginLeft !== px) line.style.marginLeft = px;
    }
  }
}
function inkSchedule(host, selector) {
  if (host._inkQueued) return;
  host._inkQueued = true;
  requestAnimationFrame(() => {
    host._inkQueued = false;
    if (host.shadowRoot) inkAlign(host.shadowRoot.querySelectorAll(selector));
  });
}

/* ---------- Card ---------- */

class HeatingScheduleCard extends HTMLElement {
  static getStubConfig(hass) {
    const S = hass?.states || {};
    const helpers = Object.keys(S).filter((e) => /^(input_)?select\./.test(e));
    const rooms = Object.keys(S)
      .filter((e) => e.startsWith("climate.") && "schedule_preset" in (S[e].attributes || {}))
      .map((climate) => {
        const base = climate.split(".")[1].replace(/_thermostat$/, "");
        const schedule =
          helpers.find((h) => h.split(".")[1] === `${base}_heating_schedule`) ||
          helpers.find((h) => h.includes(base) && (S[h].attributes?.options || []).map(keyOf).includes("comfort"));
        return schedule ? { climate, schedule } : null;
      })
      .filter(Boolean);
    return { rooms: rooms.length ? rooms : [{ climate: "climate.living_room", schedule: "input_select.living_room_heating_schedule" }] };
  }

  static getConfigForm() {
    return {
      schema: [
        { name: "title", selector: { text: {} } },
        { name: "rooms", required: true, selector: { object: {
          multiple: true,
          label_field: "name",
          description_field: "climate",
          fields: {
            climate: { label: "Thermostat", required: true, selector: { entity: { domain: "climate" } } },
            schedule: { label: "Schedule helper", required: true, selector: { entity: { domain: ["input_select", "select"] } } },
            name: { label: "Name", selector: { text: {} } },
            icon: { label: "Icon", selector: { icon: {} } },
          },
        } } },
      ],
      computeLabel: (s) => ({ title: "Title", rooms: "Rooms" })[s.name] ?? s.name,
      computeHelper: (s) =>
        ({
          rooms:
            "Each room's thermostat and the helper Scheduler sets for it (options such as comfort, night, away, frost_protection). Name and icon default to the room's area.",
        })[s.name],
    };
  }

  setConfig(config) {
    const rooms = config?.rooms;
    if (!Array.isArray(rooms) || !rooms.length)
      throw new Error("Set rooms: a list of { climate: climate.x, schedule: input_select.x_heating_schedule }");
    const seen = new Set();
    for (const r of rooms) {
      if (!r || typeof r.climate !== "string" || !r.climate.startsWith("climate."))
        throw new Error("Each room needs climate: its thermostat (a climate entity)");
      if (typeof r.schedule !== "string" || !/^(input_)?select\./.test(r.schedule))
        throw new Error(`${r.climate}: set schedule – the input_select (or select) Scheduler sets for this room`);
      if (seen.has(r.schedule)) throw new Error(`${r.schedule} is listed for two rooms; each room needs its own schedule helper`);
      seen.add(r.schedule);
    }
    if (config.modes !== undefined && (typeof config.modes !== "object" || Array.isArray(config.modes)))
      throw new Error("modes is a map from a helper option to { name, icon, color }");
    this._config = { ...config };
    this._built = false;
    this._models = null;
    this._modelKey = null;
    if (this._hass) this._render();
  }

  set hass(hass) {
    const first = !this._hass;
    this._hass = hass;
    if (first || !this._schedules) this._connect();
    this._render();
    if (this._sheet) this._paintSheet();
  }

  getCardSize() {
    return 2 + (this._config?.rooms?.length || 1) * 2;
  }

  getGridOptions() {
    return { columns: "full", rows: "auto" };
  }

  connectedCallback() {
    clearInterval(this._timer);
    // The now line and "Night at 21:30" move with the clock; schedules are re-read when Scheduler
    // says they changed, and every 5 minutes if that subscription isn't available.
    this._timer = setInterval(() => {
      if (!this._unsub && Date.now() - (this._fetchedAt || 0) > 5 * 60e3) this._fetch();
      this._render();
    }, 30e3);
    this._observe();
    if (this._hass) {
      this._connect();
      this._render();
    }
  }

  disconnectedCallback() {
    clearInterval(this._timer);
    this._timer = null;
    clearTimeout(this._ghostTimer);
    this._ghostTimer = null;
    this._ro?.disconnect();
    this._closeSheet();
    this._disconnect();
  }

  _now() {
    return Date.now();
  }

  /* ----- Scheduler: read the schedules, and again whenever Scheduler says they changed. ----- */

  _connect() {
    const hass = this._hass;
    if (!hass || !this.isConnected) return;
    // Read now, unless the last read failed less than a minute ago (Scheduler not installed, or
    // Home Assistant restarting): a failing read is not retried on every state change.
    if (!this._schedules && !this._loading && Date.now() - (this._fetchedAt || 0) > (this._error ? 60e3 : 0)) this._fetch();
    if (this._subscribing || this._unsub || !hass.connection?.subscribeMessage) return;
    this._subscribing = true;
    const conn = hass.connection;
    Promise.resolve(conn.subscribeMessage(() => this._fetchSoon(), { type: "scheduler_updated" }))
      .then((unsub) => {
        this._subscribing = false;
        if (!this.isConnected) return typeof unsub === "function" && unsub();
        this._unsub = typeof unsub === "function" ? unsub : null;
        this._conn = conn;
        this._onReady = () => this._fetchSoon();
        conn.addEventListener?.("ready", this._onReady);
      })
      .catch(() => {
        this._subscribing = false;
      });
  }

  _disconnect() {
    try {
      this._unsub?.();
    } catch (e) {
      /* already closed */
    }
    this._unsub = null;
    if (this._conn && this._onReady) this._conn.removeEventListener?.("ready", this._onReady);
    this._conn = null;
  }

  _fetchSoon() {
    clearTimeout(this._fetchTimer);
    this._fetchTimer = setTimeout(() => this._fetch(), 250);
  }

  async _fetch() {
    if (!this._hass?.callWS) return;
    if (this._loading) {
      this._again = true;
      return;
    }
    this._loading = true;
    try {
      const list = await this._hass.callWS({ type: "scheduler" });
      this._schedules = Array.isArray(list) ? list : [];
      this._error = null;
    } catch (err) {
      this._error =
        err?.code === "unknown_command"
          ? "The Scheduler integration isn't installed (HACS: Scheduler component)."
          : `Couldn't read the schedules: ${err?.message || "no answer from Home Assistant"}`;
    } finally {
      this._loading = false;
      this._fetchedAt = Date.now();
      this._render();
      if (this._sheet) this._paintSheet();
      if (this._again) {
        this._again = false;
        this._fetch();
      }
    }
  }

  /* ----- Model ----- */

  _tz() {
    return this._hass?.config?.time_zone || undefined;
  }

  _rooms() {
    const hass = this._hass;
    return this._config.rooms.map((r, i) => {
      const reg = hass.entities?.[r.climate];
      const area = reg?.area_id ? hass.areas?.[reg.area_id] : reg?.device_id ? hass.areas?.[hass.devices?.[reg.device_id]?.area_id] : null;
      const st = hass.states[r.climate];
      const helper = hass.states[r.schedule];
      // Helper options by mode key ("Night" → night), so the card writes the helper's own spelling.
      const options = {};
      for (const o of helper?.attributes?.options || []) options[keyOf(o)] = o;
      return {
        i, climate: r.climate, schedule: r.schedule, options,
        name: r.name || area?.name || st?.attributes?.friendly_name || r.climate,
        icon: r.icon || area?.icon || "mdi:radiator",
      };
    });
  }

  _sun() {
    const s = this._hass.states["sun.sun"];
    if (!s) return null;
    const at = (iso) => {
      const t = Date.parse(iso ?? "");
      return Number.isFinite(t) ? zoned(t, this._tz()).min : null;
    };
    return { sunrise: at(s.attributes?.next_rising), sunset: at(s.attributes?.next_setting) };
  }

  _model() {
    const rooms = this._rooms();
    const key = [this._schedules, this._hass.states["sun.sun"], rooms.map((r) => r.schedule).join()];
    if (this._models && this._modelKey && key.every((k, i) => k === this._modelKey[i])) {
      this._models.rooms = rooms;
      return this._ghosts(this._models);
    }
    const byEnt = new Map(rooms.map((r) => [r.schedule, r]));
    const sun = this._sun();
    const all = (this._schedules || []).map((raw) => parseSchedule(raw, byEnt, sun)).filter((s) => s.rooms.size);
    this._models = { rooms, all };
    this._modelKey = key;
    return this._ghosts(this._models);
  }

  /* Split the schedules into the ones that run and the ones that lost their switch: listed by
     Scheduler, but with no switch in Home Assistant. That happens when a rename doesn't finish
     (Scheduler deletes the switch and, since 3.3.9, never makes the new one); the schedule stays
     loaded with its old settings, doesn't run, and comes back as saved after a restart. A new
     schedule's switch takes a moment to appear, so a switch counts as lost after GHOST_MS. */
  _ghosts(m) {
    const S = this._hass.states;
    const now = Date.now();
    this._missing = this._missing || new Map();
    let wait = Infinity;
    for (const s of m.all) {
      if (S[s.entity]) {
        this._missing.delete(s.id);
        s.ghost = false;
        continue;
      }
      const since = this._missing.get(s.id) ?? now;
      this._missing.set(s.id, since);
      s.ghost = now - since >= HeatingScheduleCard.GHOST_MS;
      if (!s.ghost) wait = Math.min(wait, since + HeatingScheduleCard.GHOST_MS - now);
    }
    if (wait < Infinity && !this._ghostTimer)
      this._ghostTimer = setTimeout(() => {
        this._ghostTimer = null;
        this._render();
        if (this._sheet) this._paintSheet();
      }, wait + 50);
    m.schedules = m.all.filter((s) => !s.ghost);
    m.ghosts = m.all.filter((s) => s.ghost);
    return m;
  }

  /* The schedules that set this room on this day; the first one switched on is the one that counts. */
  static cell(schedules, ent, dow) {
    const list = schedules.filter((s) => s.rooms.has(ent) && (s.mask >> dow) & 1);
    return { list, primary: list.find((s) => s.enabled) || list[0] || null, overlap: list.filter((s) => s.enabled).length > 1 };
  }

  _mode(key) {
    const k = keyOf(key);
    const base = MODES[k] || { name: capital(key), icon: "mdi:thermostat", color: "grey", preset: k };
    const o = this._config.modes?.[k] || this._config.modes?.[key] || {};
    return { key: k, preset: o.preset || base.preset, name: o.name || base.name, icon: o.icon || base.icon, color: colorOf(o.color || base.color) };
  }

  /* A room's temperature for a mode: the thermostat's own preset number (Roomstat: same device,
     translation key <preset>_target), else number.<thermostat>_<option>_temperature. */
  _temp(room, key) {
    const hass = this._hass;
    const mode = this._mode(key);
    const reg = hass.entities || {};
    // Which entity holds it is looked up once per registry (not on every state change).
    if (this._tempReg !== reg) {
      this._tempReg = reg;
      this._tempIds = new Map();
    }
    const ck = `${room.climate}|${mode.key}`;
    if (!this._tempIds.has(ck)) {
      const dev = reg[room.climate]?.device_id;
      let id = null;
      if (dev) {
        const hit = Object.values(reg).find((e) => e.device_id === dev && e.translation_key === `${mode.preset}_target` && e.entity_id?.startsWith("number."));
        if (hit) id = hit.entity_id;
      }
      if (!id) {
        const obj = room.climate.split(".")[1];
        id = [`number.${obj}_${mode.key}_temperature`, `number.${obj}_${mode.preset}_temperature`].find((e) => hass.states[e]) || null;
      }
      if (id || Object.keys(reg).length) this._tempIds.set(ck, id);
      if (!id) return null;
    }
    const id = this._tempIds.get(ck);
    return id ? num(hass.states[id]?.state) : null;
  }

  /* What a room does next on its schedule after `now`: { k (days ahead), s, m }, or null. */
  _next(schedules, room, now) {
    const progOn = (d) => {
      const p = HeatingScheduleCard.cell(schedules, room.schedule, d).primary;
      return p && p.enabled ? p.rooms.get(room.schedule) : null;
    };
    const today = progOn(now.dow);
    if (!today) return null;
    // A gap (nothing scheduled) is not a change: Scheduler does nothing there and the room keeps
    // its mode. So "now" is the last mode set at or before this minute.
    let cur = null;
    for (const b of today) if (b.s <= now.min && b.m !== null) cur = b.m;
    for (let k = 0; k < 8; k++) {
      const prog = k === 0 ? today : progOn((now.dow + k) % 7);
      if (!prog) return null;
      for (const b of prog) {
        if ((k === 0 && b.s <= now.min) || b.m === null) continue;
        if (b.m !== cur) return { k, s: b.s, m: b.m };
      }
    }
    return null;
  }

  _when(n, now) {
    if (!n) return "";
    if (n.k === 0 || (n.k === 1 && n.s <= now.min)) return `at ${hm(n.s)}`;
    if (n.k === 1) return `tomorrow at ${hm(n.s)}`;
    return `on ${DAY_SHORT[(now.dow + n.k) % 7]} at ${hm(n.s)}`;
  }

  /* ----- Render ----- */

  _build() {
    const root = this.shadowRoot || this.attachShadow({ mode: "open" });
    const rooms = this._config.rooms;
    root.innerHTML = `<style>${CSS}</style><ha-card>
      <div class="label"><ha-icon icon="${esc(this._config.icon || "mdi:calendar-clock")}"></ha-icon>
        <div class="lt"><span class="title">${esc(this._config.title ?? "Heating schedule")}</span><span class="status"></span></div></div>
      <div class="seg days" role="group" aria-label="Day" hidden>${DAY_SHORT.map((d, i) => `<button data-day="${i}" aria-pressed="false" aria-label="${DAY_LONG[i]}">${d}</button>`).join("")}</div>
      <div class="axis" aria-hidden="true"><span>00</span><span style="left:25%">06</span><span style="left:50%">12</span><span style="left:75%">18</span><span style="left:100%">24</span></div>
      <div class="rooms">${rooms
        .map((r, i) => `<div class="room" data-i="${i}" role="button" tabindex="0">
          <div class="head"><button class="shape" data-more="${i}"><ha-icon></ha-icon></button>
            <span class="txt"><span class="nm"><span class="n"></span><ha-icon class="link" icon="mdi:link-variant" hidden></ha-icon></span><span class="sc"></span></span>
            <button class="pill" hidden><ha-icon></ha-icon><span></span></button></div>
          <div class="bar"><div class="bk"></div><div class="now" hidden></div></div></div>`)
        .join("")}</div></ha-card>`;
    const card = root.querySelector("ha-card");
    card.addEventListener("click", (e) => this._click(e));
    card.addEventListener("keydown", (e) => {
      if ((e.key === "Enter" || e.key === " ") && e.target.classList?.contains("room")) {
        e.preventDefault();
        this._edit(Number(e.target.dataset.i));
      }
    });
    this._built = true;
    this._observe();
  }

  _observe() {
    const el = this.shadowRoot?.querySelector(".rooms");
    if (!el || typeof ResizeObserver === "undefined") return;
    this._ro = this._ro || new ResizeObserver(() => {
      const w = this.shadowRoot?.querySelector(".room .bar")?.getBoundingClientRect().width || 0;
      if (Math.abs(w - (this._barW || 0)) >= 1) {
        this._barW = w;
        this._render();
      }
    });
    this._ro.disconnect();
    this._ro.observe(el);
  }

  _click(e) {
    const t = e.target;
    const more = (id) => this.dispatchEvent(new CustomEvent("hass-more-info", { detail: { entityId: id }, bubbles: true, composed: true }));
    const v = t.closest("[data-e]");
    if (v) return more(v.dataset.e);
    const shape = t.closest(".shape");
    if (shape) return more(this._config.rooms[Number(shape.dataset.more)].climate);
    const pill = t.closest(".pill");
    if (pill) return this._pill(Number(pill.closest(".room").dataset.i));
    const day = t.closest("[data-day]");
    if (day) {
      this._day = Number(day.dataset.day);
      return this._render();
    }
    const room = t.closest(".room");
    if (room) this._edit(Number(room.dataset.i));
  }

  /* The day on show: the one picked in the day strip, else today. */
  _viewDay(now) {
    return this._dayStrip && this._day !== undefined && this._day !== null ? this._day : now.dow;
  }

  _render() {
    if (!this._config || !this._hass) return;
    if (!this._built) this._build();
    const root = this.shadowRoot;
    const hass = this._hass;
    const set = (n, html) => {
      if (n && n._h !== html) {
        n.innerHTML = html;
        n._h = html;
      }
    };
    const attr = (n, k, v) => {
      if (v === null) {
        if (n.hasAttribute(k)) n.removeAttribute(k);
      } else if (n.getAttribute(k) !== v) n.setAttribute(k, v);
    };
    const now = zoned(this._now(), this._tz());
    const { rooms, schedules, ghosts } = this._model();
    const ready = !!this._schedules;

    // The day strip shows when any room's day differs between days of the week.
    const differs = rooms.some((r) => {
      const progs = DAYS.map((_, d) => {
        const p = HeatingScheduleCard.cell(schedules, r.schedule, d).primary;
        return p ? JSON.stringify(p.rooms.get(r.schedule)) + p.enabled : "";
      });
      return progs.some((p) => p !== progs[0]);
    });
    this._dayStrip = ready && differs;
    const day = this._viewDay(now);
    const strip = root.querySelector(".days");
    if (strip.hidden !== !this._dayStrip) strip.hidden = !this._dayStrip;
    strip.querySelectorAll("button").forEach((b, i) => {
      attr(b, "aria-pressed", String(i === day));
      attr(b, "aria-current", i === now.dow ? "date" : null);
    });

    // Summary: the next change across the rooms.
    let sum = "";
    if (this._error) sum = esc(this._error);
    else if (!ready) sum = "Loading schedules…";
    else if (ghosts.length) sum = join([esc(lostText(ghosts)), "restart Home Assistant"]);
    else if (!schedules.length) sum = "No schedules yet – tap a room to make one";
    else {
      const nexts = rooms.map((r) => ({ r, n: this._next(schedules, r, now) })).filter((x) => x.n);
      if (!nexts.length) sum = this._dayStrip ? esc(daysLabel(bit(day))) : "Same every day";
      else {
        const abs = (n) => n.k * DAY_MIN + n.s;
        const first = Math.min(...nexts.map((x) => abs(x.n)));
        const at = nexts.filter((x) => abs(x.n) === first);
        const modes = new Set(at.map((x) => x.n.m));
        const when = this._when(at[0].n, now);
        if (modes.size > 1) sum = `Next change ${when}`;
        else {
          const mode = this._mode(at[0].n.m).name;
          const who =
            rooms.length === 1 ? "" : at.length === rooms.length ? "Every room" : at.length <= 2 ? listNames(at.map((x) => x.r.name)) : `${at.length} rooms`;
          sum = who ? `${esc(who)} to ${esc(mode)} ${when}` : `${esc(mode)} ${when}`;
        }
      }
    }
    set(root.querySelector(".status"), sum);
    root.querySelector(".lt").classList.toggle("one", !sum);

    const barW = this._barW || 0;
    rooms.forEach((room, i) => {
      const el = root.querySelectorAll(".room")[i];
      const st = hass.states[room.climate];
      const a = st?.attributes || {};
      const cell = HeatingScheduleCard.cell(schedules, room.schedule, day);
      const today = day === now.dow ? cell : HeatingScheduleCard.cell(schedules, room.schedule, now.dow);
      const prog = cell.primary ? cell.primary.rooms.get(room.schedule) : null;
      const shared = !!cell.primary && [...cell.primary.rooms.keys()].some((e) => e !== room.schedule);

      // Icon circle: the preset the room is in now, in that mode's colour.
      const live = st && LIVE(st.state);
      const off = !live || st.state === "off" || a.summer_mode_active;
      const preset = a.preset_mode;
      const color = off ? C.grey : colorOf(PRESET_COLORS[preset] || (preset ? "teal" : "grey"));
      const shape = el.querySelector(".shape");
      attr(shape, "style", `color:${color}`);
      attr(shape, "aria-label", `${room.name} thermostat`);
      attr(shape.querySelector("ha-icon"), "icon", room.icon);
      el.classList.toggle("heat", !!live && a.hvac_action === "heating");
      attr(el, "aria-label", `Edit ${room.name}'s schedule`);

      set(el.querySelector(".n"), esc(room.name));
      const link = el.querySelector(".link");
      if (link.hidden !== !shared) link.hidden = !shared;
      if (shared) {
        const others = rooms.filter((r) => r !== room && cell.primary.rooms.has(r.schedule)).map((r) => r.name);
        attr(link, "title", `Shares a schedule with ${listNames(others)}`);
      }

      // Status: temperature now → target, then what comes next or why the schedule isn't in charge.
      const cur = num(a.current_temperature);
      const target = num(a.temperature);
      const temp = live ? `<button class="v" data-e="${esc(room.climate)}">${deg(cur)}°${target !== null && st.state !== "off" ? ` → ${deg(target)}°` : ""}</button>` : "";
      let state = "";
      let pill = null;
      const tp = today.primary;
      const next = ready ? this._next(schedules, room, now) : null;
      if (!st) state = `${esc(room.climate)} not found`;
      else if (!live) state = "Unavailable";
      else if (a.summer_mode_active) state = "Summer · heating locked";
      else if (st.state === "off") state = "Heating off";
      else if (a.window_open_active) state = "Window open";
      else if (a.presence_away_active) state = "Away · nobody home";
      else if (a.schedule_override_active) {
        const name = PRESET_NAMES[preset] || (preset === undefined ? "Manual" : capital(preset));
        let until = "";
        const t = Date.parse(a.schedule_override_until ?? "");
        if (Number.isFinite(t)) until = ` until ${hm(zoned(t, this._tz()).min)}`;
        else if (!["away", "frost_protection"].includes(preset) && next) until = ` until ${hm(next.s)}`;
        state = `${esc(name)} by hand${until}`;
        if ((a.preset_modes || []).includes("schedule")) pill = { k: "resume", icon: "mdi:calendar-sync", label: "Resume" };
      } else if (!ready) state = "";
      else if (!tp) state = "No schedule today";
      else if (!tp.enabled) {
        state = "Schedule off";
        pill = { k: "on", icon: "mdi:calendar-check", label: "Turn on" };
      } else if (next) state = `${esc(this._mode(next.m).name)} ${this._when(next, now)}`;
      else {
        const m = modeAt(tp.rooms.get(room.schedule), now.min);
        state = m ? `${esc(this._mode(m).name)} all day` : "Nothing scheduled now";
      }
      // A schedule that lost its switch is named as the cause; it doesn't run, so it isn't an overlap.
      const lost = ghosts.filter((g) => g.rooms.has(room.schedule));
      const warn = !ready ? "" : lost.length ? `<span class="warn">${esc(lostText(lost))}</span>`
        : today.overlap ? `<span class="warn">${today.list.filter((s) => s.enabled).length} schedules overlap</span>` : "";
      set(el.querySelector(".sc"), join([temp, state, warn]));

      const p = el.querySelector(".pill");
      const pk = pill ? pill.k : "";
      if (p.hidden !== !pill) p.hidden = !pill;
      if (pill && p._k !== pk) {
        attr(p.querySelector("ha-icon"), "icon", pill.icon);
        p.querySelector("span").textContent = pill.label;
        p._k = pk;
      }
      attr(p, "aria-disabled", this._busy?.[i] ? "true" : null);

      // The day bar.
      const bar = el.querySelector(".bar");
      bar.classList.toggle("off", !!cell.primary && !cell.primary.enabled);
      set(bar.querySelector(".bk"), ready ? this._blocks(room, prog, barW) : "");
      const nowEl = bar.querySelector(".now");
      const showNow = day === now.dow;
      if (nowEl.hidden !== !showNow) nowEl.hidden = !showNow;
      attr(nowEl, "style", `left:${((now.min / DAY_MIN) * 100).toFixed(3)}%`);
    });

    inkSchedule(this, ".lt, .txt");
  }

  /* A programme's blocks, each labelled with what fits its width: icon, name and temperature;
     icon and temperature; temperature; icon; or nothing. */
  _blocks(room, prog, width, big = false) {
    if (!prog || !prog.length) return `<div class="b none" style="left:0;width:100%">${width >= 120 ? "No schedule" : ""}</div>`;
    const e = ends(prog);
    return prog
      .map((b, i) => {
        const frac = (e[i] - b.s) / DAY_MIN;
        const px = frac * width;
        const style = `left:${((b.s / DAY_MIN) * 100).toFixed(3)}%;width:${(frac * 100).toFixed(3)}%`;
        if (b.m === null) return `<div class="b none" style="${style}"></div>`;
        const mode = this._mode(b.m);
        const t = this._temp(room, b.m);
        const ts = t === null ? "" : `${deg(t)}°`;
        const icon = `<ha-icon icon="${esc(mode.icon)}"></ha-icon>`;
        const named = big ? 110 : 96;
        let label = "";
        if (px >= named) label = `${icon}${esc(mode.name)}${ts ? ` ${ts}` : ""}`;
        else if (px >= 44 && ts) label = `${icon}${ts}`;
        else if (px >= 28 && ts) label = ts;
        else if (px >= 18) label = icon;
        const grey = mode.color === colorOf("grey");
        const colors = grey ? `background:${NEUTRAL(0.08)};color:var(--secondary-text-color)` : `background:${tint(mode.color, 30)};color:${tx(mode.color, 45)}`;
        return `<div class="b" style="${style};${colors}" title="${esc(`${mode.name}${ts ? ` ${ts}` : ""} · ${hm(b.s)}–${hm(e[i])}`)}">${label}</div>`;
      })
      .join("");
  }

  async _pill(i) {
    const room = this._model().rooms[i];
    const now = zoned(this._now(), this._tz());
    const a = this._hass.states[room.climate]?.attributes || {};
    if (this._busy?.[i]) return;
    this._busy = { ...(this._busy || {}), [i]: true };
    this._render();
    try {
      if (a.schedule_override_active)
        await this._hass.callService("climate", "set_preset_mode", { entity_id: room.climate, preset_mode: "schedule" }, undefined, false);
      else {
        const p = HeatingScheduleCard.cell(this._model().schedules, room.schedule, now.dow).primary;
        if (p) await this._hass.callService("switch", "turn_on", { entity_id: p.entity }, undefined, false);
      }
    } catch (err) {
      this.dispatchEvent(new CustomEvent("hass-notification", {
        detail: { message: err?.message || `Couldn't ${a.schedule_override_active ? "resume the schedule" : "turn the schedule on"} for ${room.name}.` },
        bubbles: true, composed: true,
      }));
    } finally {
      this._busy = { ...this._busy, [i]: false };
      this._render();
    }
  }

  /* ----- Editor ----- */

  _edit(i) {
    if (this._sheet || !this._schedules) return;
    const { rooms, schedules } = this._model();
    const room = rooms[i];
    const now = zoned(this._now(), this._tz());
    const d = this._viewDay(now);
    const base = HeatingScheduleCard.cell(schedules, room.schedule, d).primary;
    const opts = Object.keys(room.options).length ? Object.keys(room.options) : Object.keys(MODES).filter((k) => k !== "eco");

    // The programme to start from: the room's on this day, gaps filled from the block before.
    let prog = base ? base.rooms.get(room.schedule).map((b) => ({ ...b })) : null;
    if (prog) {
      for (let k = 0; k < prog.length; k++) if (prog[k].m === null) prog[k].m = prog[k - 1]?.m ?? prog.find((b) => b.m !== null)?.m ?? null;
      prog = normProg(prog.filter((b) => b.m !== null));
    }
    if (!prog || !prog.length) {
      const cur = keyOf(this._hass.states[room.schedule]?.state);
      prog = [{ s: 0, m: opts.includes(cur) ? cur : opts[0] }];
    }

    // Rooms that share this schedule with the same times are edited together unless left out.
    const linked = base
      ? rooms.filter((r) => r.i !== i && base.rooms.has(r.schedule) && sameProg(base.rooms.get(r.schedule), base.rooms.get(room.schedule))).map((r) => r.i)
      : [];
    let covered = 0;
    for (const s of schedules) if (s.rooms.has(room.schedule)) covered |= s.mask;
    const startMask = base ? base.mask : covered ? ALL & ~covered : ALL;
    const group = (bit(d) & WORKDAYS ? WORKDAYS : WEEKEND);
    const masks = [];
    for (const m of [startMask, ALL, group, bit(d)]) if (m && !masks.includes(m)) masks.push(m);
    masks.sort((a, b) => bits(b) - bits(a));

    this._sheet = {
      i, d, base, baseProg: prog.map((b) => ({ ...b })), prog, opts, linked, sel: new Set([i, ...linked]), masks, mask: startMask,
      saving: false, error: "", dirty: false,
    };
    this._openSheet();
  }

  _openSheet() {
    const sh = this._sheet;
    const room = this._model().rooms[sh.i];
    const host = document.createElement("hsc-edit-sheet");
    const root = host.attachShadow({ mode: "open" });
    root.innerHTML = `<style>${SHEET_CSS}</style><div class="backdrop"></div>
      <div class="dialog" role="dialog" aria-modal="true" aria-label="${esc(room.name)} schedule">
        <div class="row"><div class="glyph" style="background:${tint(C.orange, 20)}"><ha-icon icon="${esc(room.icon)}" style="color:${C.orange}"></ha-icon></div>
          <div class="tt"><div class="title">${esc(room.name)}</div><div class="sub"></div></div></div>
        <div class="ebar"><div class="bar"><div class="bk"></div></div><div class="hs"></div></div>
        <div class="eaxis" aria-hidden="true"><span>00</span><span style="left:25%">06</span><span style="left:50%">12</span><span style="left:75%">18</span><span style="left:100%">24</span></div>
        <div class="blocks"></div>
        <button class="add"><ha-icon icon="mdi:plus"></ha-icon><span>Add a change</span></button>
        <div class="sec rooms-sec"><div class="k">Rooms</div><div class="chips"></div><div class="hint rooms-hint"></div></div>
        <div class="sec"><div class="k">Days</div><div class="seg dm" role="group" aria-label="Days"></div><div class="hint days-hint"></div></div>
        <div class="note"></div><div class="err" role="alert"></div>
        <div class="actions"><button class="act cancel dismiss"><span class="glyph"><ha-icon icon="mdi:close"></ha-icon></span>Cancel</button>
          <button class="act save"><span class="glyph"><ha-icon icon="mdi:check"></ha-icon></span>Save</button></div></div>`;
    const onKey = (e) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        this._closeSheet();
      }
    };
    // A tap on the backdrop closes the sheet only while nothing has changed: edits are never lost
    // to a stray tap. Cancel and Escape always close.
    root.querySelector(".backdrop").addEventListener("click", () => !this._sheet?.dirty && this._closeSheet());
    root.querySelector(".dialog").addEventListener("click", (e) => this._sheetClick(e));
    const ebar = root.querySelector(".ebar");
    ebar.addEventListener("pointerdown", (e) => this._dragStart(e));
    ebar.addEventListener("pointermove", (e) => this._dragMove(e));
    ebar.addEventListener("pointerup", (e) => this._dragEnd(e));
    ebar.addEventListener("pointercancel", (e) => this._dragEnd(e));
    ebar.addEventListener("keydown", (e) => this._handleKey(e));
    document.addEventListener("keydown", onKey, true);
    document.body.appendChild(host);
    sh.host = host;
    sh.root = root;
    sh.onKey = onKey;
    if (typeof ResizeObserver !== "undefined") {
      sh.ro = new ResizeObserver(() => this._paintSheet());
      sh.ro.observe(ebar);
    }
    this._paintSheet();
    // Focus for the keyboard, without scrolling: on a phone the sheet is taller than the screen,
    // and scrolling Cancel into view would open it at the bottom with the room's name hidden.
    root.querySelector(".cancel").focus({ preventScroll: true });
    root.querySelector(".dialog").scrollTop = 0;
  }

  _closeSheet() {
    const sh = this._sheet;
    if (!sh) return;
    document.removeEventListener("keydown", sh.onKey, true);
    sh.ro?.disconnect();
    sh.host?.remove();
    this._sheet = null;
  }

  _paintSheet() {
    const sh = this._sheet;
    if (!sh?.root) return;
    const root = sh.root;
    const { rooms, schedules } = this._model();
    const room = rooms[sh.i];
    const set = (n, html) => {
      if (n && n._h !== html) {
        n.innerHTML = html;
        n._h = html;
      }
    };
    const prog = sh.prog;
    const e = ends(prog);
    root.querySelector(".sub").textContent = daysLabel(sh.mask);

    const w = root.querySelector(".ebar .bar").getBoundingClientRect().width || 0;
    set(root.querySelector(".ebar .bk"), this._blocks(room, prog, w, true));
    const hs = root.querySelector(".hs");
    const handles = prog
      .slice(1)
      .map((b, k) => `<button class="h${sh.drag === k + 1 ? " drag" : ""}" data-h="${k + 1}" role="slider" aria-label="Change at ${hm(b.s)}" aria-valuemin="0" aria-valuemax="${DAY_MIN}" aria-valuenow="${b.s}" aria-valuetext="${hm(b.s)}" style="left:${((b.s / DAY_MIN) * 100).toFixed(3)}%"></button>`)
      .join("");
    const focused = root.activeElement?.dataset?.h;
    if (hs._h !== handles) {
      hs.innerHTML = handles;
      hs._h = handles;
      if (focused) root.querySelector(`.h[data-h="${focused}"]`)?.focus();
    }

    set(
      root.querySelector(".blocks"),
      prog
        .map((b, k) => {
          const segs = sh.opts
            .map((o) => {
              const m = this._mode(o);
              return `<button data-b="${k}" data-mode="${esc(o)}" aria-pressed="${b.m === o}"><ha-icon icon="${esc(m.icon)}" style="color:${m.color}"></ha-icon>${esc(m.name)}</button>`;
            })
            .join("");
          return `<div class="blk"><div class="tm">
              <button class="step${k ? "" : " first"}" data-b="${k}" data-step="-${STEP}" aria-label="Earlier"${k ? "" : ' tabindex="-1" aria-hidden="true"'}><ha-icon icon="mdi:chevron-left"></ha-icon></button>
              <span class="t">${hm(b.s)}</span>
              <button class="step${k ? "" : " first"}" data-b="${k}" data-step="${STEP}" aria-label="Later"${k ? "" : ' tabindex="-1" aria-hidden="true"'}><ha-icon icon="mdi:chevron-right"></ha-icon></button>
              <span class="to">– ${hm(e[k])}</span>
              ${prog.length > 1 ? `<button class="del" data-del="${k}" aria-label="Remove the change at ${hm(b.s)}"><ha-icon icon="mdi:trash-can-outline"></ha-icon></button>` : ""}
            </div><div class="seg" role="group" aria-label="Mode from ${hm(b.s)}">${segs}</div></div>`;
        })
        .join(""),
    );

    // Rooms: this room always; rooms sharing the schedule picked; others to copy the times to.
    set(
      root.querySelector(".chips"),
      rooms
        .map((r) => `<button class="chip" data-room="${r.i}" aria-pressed="${sh.sel.has(r.i)}"${r.i === sh.i ? ' aria-disabled="true"' : ""}><ha-icon icon="${esc(r.icon)}"></ha-icon>${esc(r.name)}</button>`)
        .join(""),
    );
    root.querySelector(".rooms-sec").hidden = rooms.length < 2;
    const left = sh.linked.filter((k) => !sh.sel.has(k)).map((k) => rooms[k].name);
    const added = [...sh.sel].filter((k) => k !== sh.i && !sh.linked.includes(k)).map((k) => rooms[k].name);
    const hint = [];
    if (left.length) hint.push(`${listNames(left)} ${left.length > 1 ? "keep their" : "keeps its"} current times.`);
    if (added.length) hint.push(`${listNames(added)} ${added.length > 1 ? "get" : "gets"} these times too.`);
    if (!left.length && !added.length && sh.linked.length) hint.push("These rooms share a schedule. Leave one out to give it its own times.");
    set(root.querySelector(".rooms-hint"), esc(hint.join(" ")));

    set(
      root.querySelector(".dm"),
      sh.masks
        .map((m) => `<button data-mask="${m}" aria-pressed="${m === sh.mask}">${esc(bits(m) === 1 ? `${DAY_LONG[DAYS.findIndex((_, k) => (m >> k) & 1)]} only` : daysLabel(m))}</button>`)
        .join(""),
    );
    let dh = "";
    if (sh.base && (sh.mask & sh.base.mask) === sh.mask && sh.mask !== sh.base.mask) {
      const rest = sh.base.mask & ~sh.mask;
      dh = `${daysLabel(rest)} ${bits(rest) > 1 ? "keep" : "keeps"} the current times.`;
    } else {
      let others = 0;
      for (const s of schedules) if (s !== sh.base && [...sh.sel].some((k) => s.rooms.has(rooms[k].schedule))) others |= s.mask;
      const over = others & sh.mask;
      if (over) dh = `Replaces the current times ${onDays(over)}.`;
    }
    set(root.querySelector(".days-hint"), esc(dh));

    // What saving will do that the editor doesn't show.
    const affected = schedules.filter((s) => (s.mask & sh.mask) && [...sh.sel].some((k) => s.rooms.has(rooms[k].schedule)));
    const notes = [];
    const lost = this._lostFor(sh);
    if (lost.length) notes.push(`${lostText(lost)}, so these rooms can't be changed safely. Restart Home Assistant first.`);
    if (affected.some((s) => !s.plain)) notes.push("A schedule here has conditions, sunrise or sunset times, or dates; saving replaces them with the times above.");
    if (affected.some((s) => !s.enabled)) notes.push("A schedule here is switched off; saving switches it on.");
    set(root.querySelector(".note"), esc(notes.join(" ")));
    set(root.querySelector(".err"), esc(sh.error));
    const save = root.querySelector(".save");
    const busy = sh.saving ? "true" : null;
    if (save.getAttribute("aria-disabled") !== busy) busy ? save.setAttribute("aria-disabled", busy) : save.removeAttribute("aria-disabled");
    const lbl = sh.saving ? "Saving…" : "Save";
    if (save.lastChild.textContent !== lbl) save.lastChild.textContent = lbl;
  }

  _changed() {
    const sh = this._sheet;
    sh.dirty = true;
    sh.error = "";
    this._paintSheet();
  }

  _sheetClick(e) {
    const sh = this._sheet;
    if (!sh) return;
    const t = e.target;
    if (t.closest(".cancel")) return this._closeSheet();
    if (t.closest(".save")) return this._save();
    if (sh.saving) return;
    const step = t.closest("[data-step]");
    if (step) {
      const k = Number(step.dataset.b);
      if (k > 0) this._moveBoundary(k, sh.prog[k].s + Number(step.dataset.step));
      return;
    }
    const seg = t.closest("[data-mode]");
    if (seg) {
      sh.prog[Number(seg.dataset.b)].m = seg.dataset.mode;
      return this._changed();
    }
    const del = t.closest("[data-del]");
    if (del) {
      const k = Number(del.dataset.del);
      if (sh.prog.length < 2) return;
      sh.prog.splice(k, 1);
      sh.prog[0].s = 0; // removing the first block: the next one starts the day
      return this._changed();
    }
    if (t.closest(".add")) return this._addChange();
    const chip = t.closest("[data-room]");
    if (chip) {
      const k = Number(chip.dataset.room);
      if (k === sh.i) return;
      if (sh.sel.has(k)) sh.sel.delete(k);
      else sh.sel.add(k);
      return this._changed();
    }
    const dm = t.closest("[data-mask]");
    if (dm) {
      sh.mask = Number(dm.dataset.mask);
      return this._changed();
    }
  }

  /* Split the longest block in the middle (on a quarter hour) with another mode. */
  _addChange() {
    const sh = this._sheet;
    const e = ends(sh.prog);
    let k = 0;
    sh.prog.forEach((b, j) => {
      if (e[j] - b.s > e[k] - sh.prog[k].s) k = j;
    });
    const len = e[k] - sh.prog[k].s;
    if (len < 2 * STEP) return;
    const mid = Math.min(e[k] - STEP, Math.max(sh.prog[k].s + STEP, Math.round((sh.prog[k].s + len / 2) / STEP) * STEP));
    const cur = sh.prog[k].m;
    const alt = sh.opts.find((o) => o !== cur && keyOf(o) === (cur === "comfort" ? "night" : "comfort")) || sh.opts.find((o) => o !== cur) || cur;
    sh.prog.splice(k + 1, 0, { s: mid, m: alt });
    this._changed();
  }

  /* Move the change at the start of block k, kept a quarter hour clear of its neighbours. */
  _moveBoundary(k, min) {
    const sh = this._sheet;
    const lo = sh.prog[k - 1].s + STEP;
    const hi = (k + 1 < sh.prog.length ? sh.prog[k + 1].s : DAY_MIN) - STEP;
    const v = Math.max(lo, Math.min(hi, Math.round(min / STEP) * STEP));
    if (v === sh.prog[k].s) return;
    sh.prog[k].s = v;
    this._changed();
  }

  _dragStart(e) {
    const sh = this._sheet;
    const h = e.target.closest?.("[data-h]");
    if (!sh || sh.saving || !h || (e.button !== undefined && e.button !== 0)) return;
    e.preventDefault();
    sh.drag = Number(h.dataset.h);
    const ebar = sh.root.querySelector(".ebar");
    try {
      ebar.setPointerCapture?.(e.pointerId);
    } catch (err) {
      /* synthetic event without a pointer */
    }
    this._paintSheet();
  }

  _dragMove(e) {
    const sh = this._sheet;
    if (!sh || !sh.drag) return;
    const r = sh.root.querySelector(".ebar .bar").getBoundingClientRect();
    if (!r.width) return;
    this._moveBoundary(sh.drag, ((e.clientX - r.left) / r.width) * DAY_MIN);
  }

  _dragEnd() {
    const sh = this._sheet;
    if (!sh || !sh.drag) return;
    sh.drag = null;
    this._paintSheet();
  }

  /* Dividers are sliders: arrows move them a quarter hour. */
  _handleKey(e) {
    const sh = this._sheet;
    const h = e.target.closest?.("[data-h]");
    if (!sh || !h) return;
    const d = { ArrowLeft: -STEP, ArrowDown: -STEP, ArrowRight: STEP, ArrowUp: STEP, PageDown: -60, PageUp: 60 }[e.key];
    if (!d) return;
    e.preventDefault();
    const k = Number(h.dataset.h);
    this._moveBoundary(k, sh.prog[k].s + d);
  }

  /* Schedules that lost their switch and set one of the rooms picked in the sheet. */
  _lostFor(sh) {
    const { rooms, ghosts } = this._model();
    return ghosts.filter((g) => [...sh.sel].some((k) => g.rooms.has(rooms[k].schedule)));
  }

  async _save() {
    const sh = this._sheet;
    if (!sh || sh.saving) return;
    const { rooms, schedules } = this._model();
    const prog = normProg(sh.prog);
    const targets = [...sh.sel].map((k) => rooms[k]);
    // A schedule that lost its switch is loaded with settings that are no longer the saved ones,
    // so nothing it touches can be planned safely until a restart reloads it.
    const lost = this._lostFor(sh);
    if (lost.length) {
      sh.error = `${lostText(lost)}. Restart Home Assistant, then save again.`;
      return this._paintSheet();
    }
    for (const r of targets) {
      const missing = prog.find((b) => Object.keys(r.options).length && !(b.m in r.options));
      if (missing) {
        sh.error = `${r.name}'s schedule helper has no "${missing.m}" option, so it can't take these times.`;
        return this._paintSheet();
      }
    }
    const targetEnts = new Set(targets.map((r) => r.schedule));
    const ops = planSave(schedules, rooms, targetEnts, sh.mask, prog);
    if (!ops.length) return this._closeSheet();
    sh.saving = true;
    sh.error = "";
    this._paintSheet();
    let done = 0;
    let failed = null;
    for (const op of ops) {
      try {
        await this._hass.callService(op.domain, op.service, op.data, undefined, false);
        done++;
      } catch (err) {
        failed = { op, err };
        break;
      }
    }
    if (failed && !done) {
      // Nothing changed.
      if (this._sheet === sh) {
        sh.saving = false;
        sh.error = failed.err?.message ? `Couldn't save: ${failed.err.message}` : "Couldn't save the schedule.";
        this._paintSheet();
      }
      this._fetch();
      return;
    }
    // Something changed: read the schedules back and check what is really there, for every room a
    // call touched (a replaced schedule takes its other rooms and days with it).
    const touched = new Set(targetEnts);
    for (const op of ops) {
      const s = schedules.find((x) => x.entity === op.data.entity_id);
      if (s) for (const e of s.rooms.keys()) touched.add(e);
      for (const ts of op.data.timeslots || []) for (const a of ts.actions || []) if (a.entity_id) touched.add(a.entity_id);
    }
    const problems = await this._verify(touched);
    if (failed) {
      const what = { add: "create", edit: "change", remove: "remove", turn_on: "switch on" }[failed.op.service] || "save";
      const name = failed.op.name || failed.op.data?.name;
      const msg = failed.err?.message ? `: ${failed.err.message}` : "";
      problems.unshift(`Saved only in part – couldn't ${what} ${name ? `“${name}”` : "a schedule"}${msg}.`);
    }
    if (this._sheet !== sh) return;
    if (!problems.length) return this._closeSheet();
    sh.saving = false;
    sh.error = problems.join(" ");
    this._paintSheet();
  }

  /* After a save: read Scheduler's list again until every schedule for the rooms has its switch
     (a new switch takes a moment), then report what is wrong – a schedule without its switch, or two
     running schedules for the same room on the same day, for the rooms the save touched. Returns
     the problems as sentences. */
  async _verify(roomEnts) {
    const { tries, every } = HeatingScheduleCard.VERIFY;
    const byEnt = new Map(this._model().rooms.map((r) => [r.schedule, r]));
    let list = null;
    let missing = [];
    for (let k = 0; k < tries; k++) {
      await new Promise((r) => setTimeout(r, every));
      try {
        const got = await this._hass.callWS({ type: "scheduler" });
        if (Array.isArray(got)) list = got;
      } catch (err) {
        continue; // reconnecting: try again
      }
      if (!list) continue;
      const S = this._hass.states;
      // A schedule still being created is listed without its settings; it counts until it has a switch.
      missing = list.filter((raw) => !S[raw.entity_id] &&
        (!Array.isArray(raw.timeslots) || [...parseSchedule(raw, byEnt, null).rooms.keys()].some((e) => roomEnts.has(e))));
      if (!missing.length) break;
    }
    if (!list) return ["Couldn't read the schedules back to check them. Reload the page to see what was saved."];
    this._schedules = list;
    this._fetchedAt = Date.now();
    this._render();
    const problems = [];
    if (missing.length) {
      const names = listNames(missing.map((raw) => `“${raw.name || raw.entity_id || "New schedule"}”`));
      problems.push(`${names} ${missing.length > 1 ? "have" : "has"} no switch. Restarting Home Assistant reloads ${missing.length > 1 ? "them" : "it"}.`);
    }
    const { rooms, schedules } = this._model();
    const clashes = [];
    for (const r of rooms) {
      if (!roomEnts.has(r.schedule)) continue;
      for (let d = 0; d < 7; d++) {
        const on = schedules.filter((s) => s.enabled && this._hass.states[s.entity] && s.rooms.has(r.schedule) && (s.mask >> d) & 1);
        if (on.length > 1) {
          clashes.push(`${r.name}: ${listNames(on.map((s) => `“${s.name}”`))}`);
          break;
        }
      }
    }
    if (clashes.length) problems.push(`More than one schedule now sets ${clashes.length > 1 ? "these rooms" : "this room"} – ${clashes.join("; ")}.`);
    return problems;
  }
}

/* How long a schedule may be listed without its switch before it counts as lost (a new switch takes
   a moment to appear), and how long a save waits for every switch to be there. */
HeatingScheduleCard.GHOST_MS = 5000;
HeatingScheduleCard.VERIFY = { tries: 12, every: 500 };
HeatingScheduleCard.plan = planSave;
HeatingScheduleCard.parse = parseSchedule;
HeatingScheduleCard.daysLabel = daysLabel;

async function registerHeatingScheduleCard() {
  await window.customElements.whenDefined("home-assistant");
  if (window.customElements.get(HSC_TAG)) return;
  window.customElements.define(HSC_TAG, HeatingScheduleCard);
  window.customCards = window.customCards || [];
  window.customCards.push({
    type: HSC_TAG,
    name: "Heating schedule",
    description: "Every room's heating day as a bar, with now, what's next and Resume; tap a room to change its times, rooms and days (Scheduler integration).",
  });
  console.info(`%c HEATING-SCHEDULE-CARD %c ${HSC_VERSION} `, "background:#ff9800;color:#fff", "");
}

registerHeatingScheduleCard();
})();

/* ===== home-status-card 1.3.4 ===== */
(() => {
/*
 * Home status card – https://github.com/igiannakas/homeassistant-custom-cards
 *
 * One compact card for a remote home: who is there (or who was seen last, and
 * when), an alarm switch that asks before it changes, three status buttons
 * (door, TV, climate) and an ePaper message line. The status buttons stay grey
 * while things are normal and only take a colour when they need attention.
 * See cards/home-status-card/README.md for every option.
 */

const HSC_VERSION = "1.3.4";
const HSC_TAG = "home-status-card";

// One meaning per colour (design tokens → Colours): green = someone home, orange = the step
// before red (seen within the hour), red = a call for attention (empty, door open, armed,
// heating), amber = early warning, blue = cooling, grey = normal.
const C = {
  grey: "var(--grey-color, #9e9e9e)",
  green: "var(--green-color, #4caf50)",
  orange: "var(--orange-color, #ff9800)",
  amber: "var(--amber-color, #ffc107)",
  red: "var(--red-color, #f44336)",
  blue: "var(--blue-color, #2196f3)",
};
const RECENT_S = 3600;

const tint = (c, p) => `color-mix(in srgb, ${c} ${p}%, transparent)`;
// Readable coloured text – mixed toward the text colour, never the raw colour on white.
const tx = (c, p = 70) => `color-mix(in srgb, ${c} ${p}%, var(--primary-text-color))`;
const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const num = (v) => (v === null || v === undefined || v === "" || isNaN(Number(v)) ? null : Number(v));
const unavailable = (s) => !s || s.state === "unavailable" || s.state === "unknown";

function when(date) {
  // Same wording as the old chip: "today at 16:09", "yesterday at 09:12", "on 03 Oct at 18:40".
  const now = new Date();
  const hm = date.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", hour12: false });
  const sameDay = (a, b) => a.toDateString() === b.toDateString();
  const y = new Date(now);
  y.setDate(now.getDate() - 1);
  if (sameDay(date, now)) return `today at ${hm}`;
  if (sameDay(date, y)) return `yesterday at ${hm}`;
  return `on ${date.toLocaleDateString("en-GB", { month: "short", day: "2-digit" })} at ${hm}`;
}

function parseLocal(value) {
  // input_datetime state "YYYY-MM-DD HH:MM:SS" is local time.
  if (!value) return null;
  const d = new Date(String(value).replace(" ", "T"));
  return isNaN(d) ? null : d;
}

/* Everything the card shows, from hass + config, in one place. */
function model(hass, cfg) {
  const st = (id) => (id ? hass.states[id] : undefined);
  const p = cfg.presence || {};
  // The occupied / last-room texts are shown exactly as the helpers hold them.
  const occupied = (st(p.occupied)?.state || "").trim();
  const lastSeen = parseLocal(st(p.last_seen)?.state);
  const lastRoom = (st(p.last_room)?.state || "").trim();
  let presence;
  if (occupied && !unavailable(st(p.occupied)))
    presence = { color: C.green, label: "Occupied", detail: occupied, icon: "mdi:home-account" };
  else {
    // As before: orange if someone was seen within the hour, red otherwise.
    const recent = lastSeen && (Date.now() - lastSeen.getTime()) / 1000 < RECENT_S;
    const seen = lastSeen ? `${lastRoom ? `in the ${lastRoom} ` : ""}${when(lastSeen)}` : "";
    presence = {
      color: recent ? C.orange : C.red,
      label: "Empty",
      detail: seen ? `A person was last seen ${seen}` : "No one seen yet",
      icon: "mdi:home-outline",
    };
  }

  const alarmSt = st(cfg.alarm);
  const alarm = alarmSt ? { on: alarmSt.state === "on", unavailable: unavailable(alarmSt) } : null;

  const tiles = [];
  if (cfg.door) {
    const s = st(cfg.door);
    const open = s && /open|on/.test(s.state) && !/closed/.test(s.state);
    tiles.push({
      key: "door",
      icon: open ? "mdi:door-open" : "mdi:door-closed",
      // Each label names its object ("Door open", like "TV on"); unknown is "–".
      label: unavailable(s) ? "Door –" : open ? "Door open" : "Door closed",
      color: open ? C.red : null,
      action: { action: "more-info", entity: cfg.door },
      title: "Door",
    });
  }
  if (cfg.tv) {
    const tv = typeof cfg.tv === "string" ? { entity: cfg.tv } : cfg.tv;
    const s = st(tv.entity);
    const on = s && s.state === "on";
    tiles.push({
      key: "tv",
      icon: on ? "mdi:television" : "mdi:television-off",
      label: unavailable(s) ? "TV –" : on ? "TV on" : "TV off",
      color: on ? C.amber : null,
      action: tv.navigation_path ? { action: "navigate", path: tv.navigation_path } : { action: "more-info", entity: tv.entity },
      title: "TV",
    });
  }
  if (cfg.climate) {
    const cl = cfg.climate;
    const t = num(st(cl.temperature)?.state);
    const mode = (st(cl.state)?.state || "").trim();
    let color = null;
    let icon = "mdi:air-conditioner";
    if (/cool/i.test(mode)) {
      color = C.blue;
      icon = "mdi:snowflake";
    } else if (/heat/i.test(mode)) {
      color = C.red;
      icon = "mdi:fire";
    }
    // Short, so the three buttons share a row on a phone: "25.1° · Cool".
    const short = /off/i.test(mode) ? "Off" : /cool/i.test(mode) ? "Cool" : /heat/i.test(mode) ? "Heat"
      : mode.replace(/^AC\s*/i, "") || "–";
    tiles.push({
      key: "climate",
      icon,
      label: `${t === null ? "–" : t.toFixed(1)}° · ${short}`,
      color,
      action: cl.navigation_path ? { action: "navigate", path: cl.navigation_path } : { action: "more-info", entity: cl.temperature },
      title: "Climate",
    });
  }

  const msgSt = st(cfg.message);
  const message = msgSt && !unavailable(msgSt) ? msgSt.state.trim() : "";

  return { presence, alarm, tiles, message };
}

/* ------------------------------------------------------------------------ */
/* Confirmation dialog – same look as the other cards' dialogs              */
/* ------------------------------------------------------------------------ */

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
  /* The text sits under the title, starting on its line (8 + 42px glyph + 6px gap). No home
     name: the dialog opens from the home's own card. */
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

function confirmDialog({ title, icon, color, text, confirmLabel }) {
  return new Promise((resolve) => {
    const host = document.createElement("hsc-confirm-dialog");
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

/* ------------------------------------------------------------------------ */

const CSS = `
  /* Icons centre their glyph with flex. As a plain block, ha-icon lays its glyph out on a text line
     and it sits 0.4–3px low (design rule: glyphs are centred on their row, measured). */
  ha-icon { display: inline-flex; align-items: center; justify-content: center; }
  ha-icon[hidden] { display: none; }
  :host { display: block; }
  /* Spacing follows Mushroom: content starts 10px from the card edge; a little more air vertically. */
  ha-card { container-type: inline-size; padding: 12px 10px; display: grid; gap: 10px; }
  /* Alignment rule: icon circle, text block (title + detail) and the alarm chip share one centre
     line, like every other card's row (measured, not eyeballed). */
  .head { display: grid; grid-template-columns: 36px minmax(0, 1fr) auto; column-gap: 10px; align-items: center; }
  .tb { min-width: 0; }
  .who { cursor: pointer; -webkit-tap-highlight-color: transparent; }
  .shape { width: 36px; height: 36px; border-radius: 50%; display: flex;
    align-items: center; justify-content: center; transition: background-color 180ms; }
  /* Same size as Mushroom / tile card icons: 36 px circle, 24 px icon. */
  .shape ha-icon { --mdc-icon-size: 24px; transition: color 180ms; }
  .shape.who:focus-visible { outline: 2px solid var(--primary-color); outline-offset: 1px; }
  /* Text matches Mushroom / tile cards: name 14px medium, detail 12px regular. Nothing is cut off:
     "Home · Occupied" breaks only before the state word (the dot stays with the name), and the
     detail line wraps in full. */
  .name { min-width: 0; font-size: 14px; line-height: 20px; font-weight: 500; letter-spacing: .1px; color: var(--primary-text-color);
    overflow-wrap: break-word; }
  .name .state { font-weight: 400; color: var(--secondary-text-color); }
  .name .w { white-space: nowrap; }
  .detail { min-width: 0; font-size: 12px; line-height: 16px; letter-spacing: .4px; color: var(--secondary-text-color);
    overflow-wrap: break-word; }
  /* Secondary pill (30px, like the status buttons below): a state chip, not the card's main action.
     Its word always shows: on a narrow card the text beside it wraps instead. */
  .alarm { all: unset; box-sizing: border-box; display: flex; align-items: center; gap: 5px; min-height: 30px;
    padding: 0 10px 0 7px; border-radius: 15px; cursor: pointer; font-size: 12px; font-weight: 600; white-space: nowrap;
    background: rgba(var(--rgb-primary-text-color, 33,33,33), .05); color: var(--secondary-text-color);
    transition: background-color 180ms, color 180ms; -webkit-tap-highlight-color: transparent; }
  .alarm ha-icon { --mdc-icon-size: 16px; color: ${C.grey}; }
  /* Armed: the "on" pill of every card – red tint 18%, the word mixed 70% toward the text colour. */
  .alarm.on { background: ${tint(C.red, 18)}; color: ${tx(C.red, 70)}; }
  .alarm.on ha-icon { color: ${C.red}; }
  /* Press feedback without moving the button: a scale-down shrinks the target under the finger
     and taps near the edge would be lost. */
  .alarm:active, .tile:active, .msg:active, .shape.who:active { filter: brightness(.92); }
  .alarm:focus-visible, .tile:focus-visible { outline: 2px solid var(--primary-color); outline-offset: 1px; }
  /* Status buttons: one row, equal widths while every label fits; a longer label takes the width
     it needs, and only if the row can't hold them all does one wrap. Labels are never cut. */
  .tiles { display: flex; flex-wrap: wrap; gap: 8px; }
  .tile { all: unset; box-sizing: border-box; flex: 1 1 0; min-width: max-content; display: flex; align-items: center; justify-content: center;
    gap: 6px; min-height: 30px; padding: 0 8px; border-radius: 15px; cursor: pointer; white-space: nowrap;
    background: rgba(var(--rgb-primary-text-color, 33,33,33), .05); color: var(--primary-text-color);
    font-size: 12px; font-weight: 500; transition: background-color 180ms; -webkit-tap-highlight-color: transparent; }
  .tile ha-icon { --mdc-icon-size: 16px; flex: 0 0 auto; color: ${C.grey}; }
  .msg { all: unset; box-sizing: border-box; display: flex; align-items: flex-start; gap: 8px; min-height: 30px; padding: 7px 12px;
    border-radius: 15px; cursor: pointer; font-size: 12px; line-height: 16px; color: var(--primary-text-color);
    background: rgba(var(--rgb-primary-text-color, 33,33,33), .05); -webkit-tap-highlight-color: transparent; }
  .msg ha-icon { --mdc-icon-size: 16px; color: var(--grey-color, #9e9e9e); flex: 0 0 auto; }
  /* Long ePaper messages wrap in full; nothing is cut off. */
  .msg span { min-width: 0; white-space: pre-line; overflow-wrap: anywhere; }
  .msg span.empty { color: var(--secondary-text-color); }
  .msg:focus-visible { outline: 2px solid var(--primary-color); outline-offset: 1px; }
  /* Wide cards: status buttons and the ePaper line share one row. */
  @container (min-width: 600px) {
    ha-card { grid-template-columns: minmax(0, 3fr) minmax(0, 2fr); align-items: start; }
    .head { grid-column: 1 / -1; }
  }
`;

/* Ink alignment (design rule): every line of a text block starts on the title's vertical line,
   measured on ink rather than boxes. A reading icon's glyph has its own side bearing inside its
   box (the thermometer 4px, the water drop 3.5px) and so does a leading "1"; each gets the
   margin that puts its ink under the title's first letter. The margin depends only on the glyph,
   not on where it sits, so it holds when a line wraps. */
const INK = { ctx: undefined, units: new Map() };
const inkCtx = () => {
  if (INK.ctx === undefined)
    INK.ctx = /jsdom/i.test(navigator.userAgent) ? null : document.createElement("canvas").getContext("2d");
  return INK.ctx;
};
const inkVisible = (el) => !el.hidden && getComputedStyle(el).display !== "none";
// The first thing drawn in el: a text node or an ha-icon.
function inkLead(el) {
  for (const n of el.childNodes) {
    if (n.nodeType === 3) {
      if (n.textContent.trim()) return { text: n };
    } else if (n.nodeType === 1 && inkVisible(n)) {
      if (n.localName === "ha-icon") return { icon: n };
      const r = inkLead(n);
      if (r) return r;
    }
  }
  return null;
}
// Left side bearing (px) of a text node's first character, in its own font.
function inkText(node) {
  const ctx = inkCtx();
  if (!ctx) return null;
  const cs = getComputedStyle(node.parentElement);
  ctx.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
  return -ctx.measureText(node.textContent.trim()[0]).actualBoundingBoxLeft;
}
// Left side bearing (px) of an icon's glyph; null until the icon has loaded.
function inkIcon(hi) {
  const svg = hi.shadowRoot?.querySelector("ha-svg-icon")?.shadowRoot?.querySelector("svg");
  if (!svg) return null;
  const name = hi.getAttribute("icon") || "";
  let u = INK.units.get(name);
  if (u === undefined) {
    let b;
    try {
      b = (svg.querySelector("g") || svg).getBBox();
    } catch (e) {
      return null;
    }
    if (!b.width) return null;
    u = b.x / (svg.viewBox?.baseVal?.width || 24);
    if (name) INK.units.set(name, u);
  }
  return u * (parseFloat(getComputedStyle(svg).width) || 0);
}
const inkSet = (el, px) => {
  const v = Math.abs(px) > 0.2 ? `${px.toFixed(2)}px` : "";
  if (el.style.marginLeft !== v) el.style.marginLeft = v;
};
// Align every block (title line first, then its lines); false while an icon is still loading.
function inkAlign(blocks) {
  let done = true;
  for (const b of blocks) {
    const lines = [...b.children].filter(inkVisible);
    const t = lines.length > 1 ? inkLead(lines[0]) : null;
    if (!t || !t.text) continue;
    const ref = inkText(t.text);
    if (ref === null) return true; // no canvas (tests): leave the layout alone
    for (const line of lines.slice(1)) {
      for (const hi of line.querySelectorAll(".v > ha-icon")) {
        const l = inkIcon(hi);
        if (l === null) done = false;
        else inkSet(hi, ref - l);
      }
      const lead = inkLead(line);
      if (lead && lead.text) inkSet(line, ref - inkText(lead.text));
    }
  }
  return done;
}
// Re-align after a render, once per frame; retries while icons load, then calls after().
function inkSchedule(host, selector, after) {
  if (host._inkQueued) return;
  host._inkQueued = true;
  requestAnimationFrame(() => {
    host._inkQueued = false;
    const root = host.shadowRoot;
    if (!root) return;
    const done = inkAlign(root.querySelectorAll(selector));
    if (after) after();
    host._inkTries = done ? 0 : (host._inkTries || 0) + 1;
    if (!done && host._inkTries < 20) setTimeout(() => inkSchedule(host, selector, after), 150);
  });
}

class HomeStatusCard extends HTMLElement {
  static getStubConfig() {
    return { name: "Home" };
  }

  // Visual editor (Home Assistant builds it from this schema). Nested options get their own
  // collapsible section; anything left empty is simply not shown on the card.
  static getConfigForm() {
    const entity = (domain) => ({ entity: domain ? { domain } : {} });
    return {
      schema: [
        { type: "grid", name: "", schema: [
          { name: "name", selector: { text: {} } },
          { name: "icon", selector: { icon: {} } },
        ] },
        { type: "expandable", name: "presence", title: "Presence", icon: "mdi:home-account", expanded: true, schema: [
          { name: "occupied", selector: entity() },
          { name: "last_room", selector: entity() },
          { name: "last_seen", selector: entity(["input_datetime", "sensor"]) },
          { name: "navigation_path", selector: { navigation: {} } },
        ] },
        { name: "alarm", selector: entity(["input_boolean", "switch"]) },
        { name: "door", selector: entity() },
        { type: "expandable", name: "tv", title: "TV", icon: "mdi:television", schema: [
          { name: "entity", selector: entity() },
          { name: "navigation_path", selector: { navigation: {} } },
        ] },
        { type: "expandable", name: "climate", title: "Climate", icon: "mdi:air-conditioner", schema: [
          { name: "temperature", selector: entity("sensor") },
          { name: "state", selector: entity() },
          { name: "navigation_path", selector: { navigation: {} } },
        ] },
        { name: "message", selector: entity() },
      ],
      computeLabel: (s) =>
        ({
          name: "Name",
          icon: "Icon (optional)",
          occupied: "Occupied rooms (text)",
          last_room: "Last room (text)",
          last_seen: "Last seen (date and time)",
          navigation_path: "Tap goes to",
          alarm: "Alarm switch",
          door: "Door sensor",
          entity: "TV on/off entity",
          temperature: "Temperature sensor",
          state: "AC state (text)",
          message: "ePaper message",
        })[s.name] ?? s.name,
      computeHelper: (s) =>
        ({
          occupied: "Shown as it is stored. Empty means nobody is home.",
          state: "Text containing “cool” or “heat” colours the button; “off” shows Off.",
          alarm: "Arming and disarming always asks for confirmation.",
          door: "Any state containing “open” turns the button red.",
        })[s.name],
    };
  }

  setConfig(config) {
    if (!config) throw new Error("Missing configuration");
    this._config = { ...config };
    this._built = false;
    if (this._hass) this._render();
  }

  set hass(hass) {
    this._hass = hass;
    this._render();
  }

  getCardSize() {
    return 3;
  }

  getGridOptions() {
    return { columns: "full", rows: "auto" };
  }

  connectedCallback() {
    this._timer = setInterval(() => this._hass && this._render(), 60000); // turns the house red an hour after the last sighting
  }

  disconnectedCallback() {
    clearInterval(this._timer);
  }

  _build() {
    const root = this.shadowRoot || this.attachShadow({ mode: "open" });
    root.innerHTML = `<style>${CSS}</style>
      <ha-card>
        <div class="head">
          <div class="shape who" role="button" tabindex="0"><ha-icon></ha-icon></div>
          <div class="tb"><div class="name who"></div><div class="detail who"></div></div>
          <button class="alarm" aria-pressed="false"><ha-icon></ha-icon><span class="txt"></span></button>
        </div>
        <div class="tiles"></div>
        <button class="msg"><ha-icon icon="mdi:message-text-outline"></ha-icon><span></span></button>
      </ha-card>`;
    const $ = (s) => root.querySelector(s);
    this._el = {
      who: [...root.querySelectorAll(".who")], shape: $(".shape"), icon: $(".shape ha-icon"), name: $(".name"), detail: $(".detail"),
      alarm: $(".alarm"), alarmIcon: $(".alarm ha-icon"), alarmTxt: $(".alarm .txt"), tiles: $(".tiles"),
      msg: $(".msg"), msgTxt: $(".msg span"),
    };
    const p = this._config.presence || {};
    const openPresence = () =>
      this._act(p.navigation_path ? { action: "navigate", path: p.navigation_path } : { action: "more-info", entity: p.occupied });
    this._el.who.forEach((el) => el.addEventListener("click", openPresence));
    // The presence circle is a button: Enter / Space too.
    this._el.shape.addEventListener("keydown", (e) => {
      if (e.key !== "Enter" && e.key !== " ") return;
      e.preventDefault();
      openPresence();
    });
    this._el.alarm.addEventListener("click", () => this._toggleAlarm());
    this._el.msg.addEventListener("click", () => this._act({ action: "more-info", entity: this._config.message }));
    this._built = true;
    this._tileKeys = "";
  }

  _render() {
    inkSchedule(this, ".tb");
    if (!this._config || !this._hass) return;
    if (!this._built) this._build();
    const m = model(this._hass, this._config);
    this._m = m;
    const e = this._el;

    e.icon.setAttribute("icon", this._config.icon || m.presence.icon);
    e.icon.style.color = m.presence.color;
    e.shape.style.backgroundColor = tint(m.presence.color, 20);
    // Only touch the DOM when something changed: replacing an element while a finger is on it
    // swallows the tap, and Home Assistant pushes state updates several times a second.
    // "Greece · Occupied": on a narrow card only the state word moves down, the dot staying with the name.
    const nameHtml = `${esc(this._config.name || "Home")}<span class="state">&nbsp;· <span class="w">${esc(m.presence.label)}</span></span>`;
    if (e.name._h !== nameHtml) {
      e.name.innerHTML = nameHtml;
      e.name._h = nameHtml;
    }
    if (e.detail.textContent !== m.presence.detail) e.detail.textContent = m.presence.detail;

    e.alarm.style.display = m.alarm ? "" : "none";
    if (m.alarm) {
      e.alarm.classList.toggle("on", m.alarm.on);
      e.alarm.setAttribute("aria-pressed", String(m.alarm.on));
      e.alarmIcon.setAttribute("icon", m.alarm.on ? "mdi:shield-lock" : "mdi:shield-off-outline");
      const word = m.alarm.unavailable ? "Alarm –" : m.alarm.on ? "Armed" : "Disarmed";
      if (e.alarmTxt.textContent !== word) e.alarmTxt.textContent = word;
    }

    const keys = m.tiles.map((t) => t.key).join();
    if (keys !== this._tileKeys) {
      e.tiles.innerHTML = m.tiles
        .map((t) => `<button class="tile" data-key="${t.key}"><ha-icon></ha-icon><span></span></button>`)
        .join("");
      e.tiles.querySelectorAll(".tile").forEach((b) =>
        b.addEventListener("click", () => this._act(this._m.tiles.find((t) => t.key === b.dataset.key).action)),
      );
      this._tileKeys = keys;
    }
    m.tiles.forEach((t, i) => {
      const b = e.tiles.children[i];
      // A button that needs attention is an "on" pill: tint 18%, label mixed 70% toward the text
      // colour, icon in full colour.
      b.querySelector("ha-icon").setAttribute("icon", t.icon);
      b.querySelector("ha-icon").style.color = t.color || "";
      b.style.backgroundColor = t.color ? tint(t.color, 18) : "";
      b.style.color = t.color ? tx(t.color, 70) : "";
      const span = b.querySelector("span");
      if (span.textContent !== t.label) span.textContent = t.label;
      b.title = t.label.startsWith(t.title) ? t.label : `${t.title}: ${t.label}`;
    });
    e.tiles.style.display = m.tiles.length ? "" : "none";

    // Always shown (it is the way into the ePaper's history); says so when the screen is blank.
    e.msg.style.display = this._config.message ? "" : "none";
    const msgText = m.message ? `“${m.message}”` : "ePaper screen is blank";
    if (e.msgTxt.textContent !== msgText) e.msgTxt.textContent = msgText;
    e.msgTxt.classList.toggle("empty", !m.message);
  }

  async _toggleAlarm() {
    const m = this._m;
    if (!m?.alarm) return;
    const arming = !m.alarm.on;
    // Red both ways – the Armed chip's colour (a confirmation takes its control's "on" colour).
    // The dialog opens from the home's own card, so it doesn't name the home again.
    const ok = await confirmDialog({
      title: arming ? "Arm alarm" : "Disarm alarm",
      icon: arming ? "mdi:shield-lock" : "mdi:shield-off-outline",
      color: C.red,
      text: arming
        ? "Your CCTV alarm system will send push notifications when it detects someone."
        : "Your CCTV alarm system stops sending push notifications until you arm it again.",
      confirmLabel: arming ? "Arm" : "Disarm",
    });
    if (!ok) return;
    const [domain] = this._config.alarm.split(".");
    try {
      await this._hass.callService(domain === "switch" ? "switch" : "input_boolean", arming ? "turn_on" : "turn_off", {
        entity_id: this._config.alarm,
      });
    } catch (err) {
      this._fire("hass-notification", { message: err?.message || "Couldn't change the alarm." });
    }
  }

  _act(a) {
    if (!a) return;
    if (a.action === "navigate") {
      history.pushState(null, "", a.path);
      this._fire("location-changed", { replace: false });
    } else if (a.action === "more-info" && a.entity) {
      this._fire("hass-more-info", { entityId: a.entity });
    }
  }

  _fire(type, detail) {
    this.dispatchEvent(new CustomEvent(type, { detail, bubbles: true, composed: true }));
  }
}

async function registerHomeStatusCard() {
  await window.customElements.whenDefined("home-assistant");
  const registry = window.customElements;
  if (registry.get(HSC_TAG)) return;
  registry.define(HSC_TAG, HomeStatusCard);
  window.customCards = window.customCards || [];
  window.customCards.push({
    type: HSC_TAG,
    name: "Home status",
    description: "Presence, alarm, door, TV, climate and a message line for a home, in one compact card.",
  });
  console.info(`%c HOME-STATUS-CARD %c ${HSC_VERSION} `, "background:#009688;color:#fff", "");
}

registerHomeStatusCard();
})();

/* ===== hot-water-card 1.1.0 ===== */
(() => {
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
})();

/* ===== insights-card 1.0.0 ===== */
(() => {
/*
 * Insights card – rows that each answer one question: an icon in a tinted circle whose colour is the
 * status, a title that is the answer, one sentence, an optional small drawing (chips, bars, week
 * columns) and an optional tap.
 *
 * The card is a presenter. The wording, the thresholds and the entity ids live in Jinja templates in
 * the card's config, rendered by Home Assistant (render_template, one subscription per row). The only
 * data the card fetches itself is the long-term statistics behind "usual" (the last full days),
 * through recorder/statistics_during_period.
 *
 * Keep comments free of the two-character sequence that closes a block comment: the HACS bundle
 * concatenates the cards and a stray one would break everything after it.
 */

const INS_VERSION = "1.0.0";
const INS_TAG = "insights-card";

const MAX_ROWS = 12;
const HISTORY_FETCH_MS = 30 * 60 * 1000; // a full refresh
const HISTORY_MIN_GAP_MS = 5 * 60 * 1000; // never more often than this, failures included
const HISTORY_GRACE_MS = 1500; // rows wait this long at most for the first statistics answer
const HISTORY_TIMEOUT_MS = 20000;
const TICK_MS = 60 * 1000;

const C = {
  grey: "var(--grey-color, #9e9e9e)",
  teal: "var(--teal-color, #009688)",
  blue: "var(--blue-color, #2196f3)",
  green: "var(--green-color, #4caf50)",
  amber: "var(--amber-color, #ffc107)",
  orange: "var(--orange-color, #ff9800)",
  red: "var(--red-color, #f44336)",
};
const tint = (c, p) => `color-mix(in srgb, ${c} ${p}%, transparent)`;
const tx = (c, p = 70) => `color-mix(in srgb, ${c} ${p}%, var(--primary-text-color))`;
const N = (a) => `rgba(var(--rgb-primary-text-color, 33,33,33), ${a})`;
// Coloured text is mixed toward the text colour (design tokens: amber 70, green 75, orange 80, red 85).
const INK = { green: 45, teal: 60, blue: 60, amber: 55, orange: 60, red: 70, grey: 0 };
const COLOURS = ["green", "teal", "blue", "amber", "orange", "red", "grey"];
const FILLS = [...COLOURS, "neutral", "track"];
// A row's status: its colour. Only the two that need the owner glow (design tokens: glow means active or needs you).
const STATUSES = ["good", "normal", "waiting", "attention", "problem"];

const CSS = `
  ha-icon { display: inline-flex; align-items: center; justify-content: center; }
  [hidden] { display: none !important; }
  :host { display: block; container-type: inline-size; }
  ha-card { padding: 10px; }
  /* robot-vacuum-card .body: 10px between a card's blocks */
  .body { display: grid; grid-template-columns: minmax(0, 1fr); gap: 10px; }
  /* climate-modes-card label row: 36px slot, 24px glyph, title at edge + 46, summary under it */
  .head { display: flex; align-items: center; gap: 10px; min-height: 40px; }
  .head.h-red { --sc: ${C.red}; } .head.h-amber { --sc: ${C.amber}; } .head.h-green { --sc: ${C.green}; } .head.h-grey { --sc: ${C.grey}; }
  .slot { flex: 0 0 36px; height: 36px; display: flex; align-items: center; justify-content: center; color: var(--sc); }
  .slot ha-icon, .shape ha-icon { --mdc-icon-size: 24px; }
  .lt { flex: 1; min-width: 0; }
  .title { display: block; font-size: 14px; line-height: 20px; font-weight: 500; letter-spacing: .1px; color: var(--primary-text-color); overflow-wrap: anywhere; }
  .status { display: block; font-size: 12px; line-height: 16px; letter-spacing: .4px; color: var(--secondary-text-color); overflow-wrap: anywhere; }
  /* design-tokens tile: radius 10, padding 11px 10px, gap 8, neutral .04, glow = colour at 10% */
  .rows { display: grid; grid-template-columns: minmax(0, 1fr); gap: 8px; }
  .row { box-sizing: border-box; min-width: 0; padding: 11px 10px; border-radius: 10px; background: ${N(0.04)};
    display: grid; grid-template-columns: minmax(0, 1fr); gap: 8px; align-content: start; -webkit-tap-highlight-color: transparent; }
  .row.st-good { --sc: ${C.green}; } .row.st-normal, .row.st-waiting { --sc: ${C.teal}; }
  .row.st-attention { --sc: ${C.amber}; background: ${tint(C.amber, 10)}; }
  .row.st-problem { --sc: ${C.red}; background: ${tint(C.red, 10)}; }
  .row[role="button"] { cursor: pointer; }
  /* filter, never transform: scaling moves the hit area mid-tap. */
  .row[role="button"]:active { filter: brightness(.92); }
  .row[role="button"]:focus-visible { outline: 2px solid var(--primary-color); outline-offset: 1px; }
  .top { display: flex; align-items: center; gap: 10px; }
  /* design-tokens icon shape: 36px circle, colour at 20%, only when the row can be tapped */
  .shape { flex: 0 0 36px; width: 36px; height: 36px; border-radius: 50%; display: flex; align-items: center; justify-content: center;
    color: var(--sc); background: color-mix(in srgb, currentColor 20%, transparent); }
  .row .slot { color: var(--sc); }
  .txt { flex: 1; min-width: 0; }
  .name { display: block; font-size: 14px; line-height: 20px; font-weight: 500; letter-spacing: .1px; color: var(--primary-text-color); overflow-wrap: anywhere; }
  .s { display: block; font-size: 12px; line-height: 16px; letter-spacing: .4px; color: var(--secondary-text-color); text-wrap: pretty; overflow-wrap: anywhere; }
  .s b { font-weight: 500; color: var(--primary-text-color); }
  .s.why { font-size: 11px; line-height: 14px; margin-top: 2px; opacity: .8; }
  .chev { flex: none; --mdc-icon-size: 20px; color: color-mix(in srgb, var(--secondary-text-color) 55%, transparent); }
  /* the visual and its caption start on the title's line (tile edge + 46) */
  .vis, .cap { margin-left: 46px; min-width: 0; }
  .cap { display: flex; flex-wrap: wrap; align-items: center; column-gap: 10px; row-gap: 2px; margin-top: -2px;
    font-size: 11px; line-height: 14px; letter-spacing: .4px; color: var(--secondary-text-color); }
  .cap b { font-weight: 500; color: var(--primary-text-color); }
  .cap .lg { display: inline-flex; align-items: center; gap: 4px; white-space: nowrap; }
  .cap .lg i { width: 8px; height: 8px; border-radius: 2px; flex: none; }
  .cap .lg i.tick { width: 2px; height: 10px; border-radius: 1px; background: var(--primary-text-color); }
  .cap .lg i.dash { width: 10px; height: 0; border-radius: 0; border-top: 1px dashed var(--primary-text-color); }
  /* chips: hot-water-card's bar blocks (.b), as separate boxes: tint 30%, text mixed toward the text colour */
  .chips { display: flex; flex-wrap: wrap; gap: 4px; }
  .chip { box-sizing: border-box; display: inline-flex; align-items: center; gap: 4px; height: 22px; max-width: 100%; padding: 0 8px; border-radius: 6px;
    white-space: nowrap; font-size: 12px; line-height: 16px; font-weight: 500; letter-spacing: .2px;
    background: ${N(0.08)}; color: var(--secondary-text-color); }
  .chip span { min-width: 0; overflow: hidden; text-overflow: ellipsis; }
  .chip ha-icon { --mdc-icon-size: 14px; margin-left: -2px; flex: none; }
  /* bars: design-tokens progress bar, 8px, radius 4, track .08 */
  .bars { display: grid; grid-template-columns: minmax(0, max-content) minmax(24px, 1fr) minmax(0, max-content); column-gap: 8px; row-gap: 4px; align-items: center; }
  .bars.nolabel { grid-template-columns: minmax(24px, 1fr) minmax(0, max-content); }
  .bars .bl { font-size: 12px; line-height: 16px; letter-spacing: .2px; color: var(--secondary-text-color); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .bars .bv { font-size: 12px; line-height: 16px; font-weight: 500; letter-spacing: .2px; color: var(--primary-text-color); white-space: nowrap;
    text-align: right; font-variant-numeric: tabular-nums; overflow: hidden; text-overflow: ellipsis; }
  .bars .bv.q { font-weight: 400; color: var(--secondary-text-color); }
  .bar { position: relative; height: 8px; }
  .bar .track { position: absolute; inset: 0; display: flex; gap: 1px; border-radius: 4px; overflow: hidden; background: ${N(0.08)}; }
  .bar .track i { display: block; height: 100%; min-width: 0; }
  .bar .mark { position: absolute; top: -3px; bottom: -3px; width: 2px; margin-left: -1px; border-radius: 1px; background: var(--primary-text-color); }
  /* columns: one bar a day, today in the row's colour, the usual as a dashed line */
  .cols { position: relative; display: grid; grid-auto-flow: column; grid-auto-columns: minmax(0, 1fr); column-gap: 4px; }
  .col { display: grid; grid-template-rows: 32px 14px; row-gap: 2px; justify-items: stretch; min-width: 0; }
  .col .stem { position: relative; display: flex; align-items: flex-end; justify-content: center; }
  .col .stem i { display: block; width: 100%; max-width: 22px; border-radius: 3px 3px 1px 1px; background: ${N(0.16)}; min-height: 2px; }
  .col.today .stem i { background: color-mix(in srgb, var(--sc) 55%, transparent); }
  .col .stem i.none { height: 0 !important; min-height: 0; border-top: 2px dotted ${N(0.25)}; border-radius: 0; background: none; }
  .col .d { text-align: center; font-size: 11px; line-height: 14px; letter-spacing: .2px; color: var(--secondary-text-color); white-space: nowrap; overflow: hidden; text-overflow: clip; }
  .col.today .d { font-weight: 500; color: var(--primary-text-color); }
  .cols .usual { position: absolute; left: 0; right: 0; height: 0; border-top: 1px dashed var(--primary-text-color); opacity: .55; pointer-events: none; }
  /* The statistics for "usual" could not be loaded: said once, quietly, under the rows. */
  .note { margin: 0 4px; font-size: 11px; line-height: 14px; letter-spacing: .4px; color: var(--secondary-text-color); overflow-wrap: anywhere; }
  /* two columns of rows when the card is wide (desktop); a row marked wide spans both */
  @container (min-width: 720px) {
    .rows { grid-template-columns: repeat(2, minmax(0, 1fr)); grid-auto-flow: dense; }
    .row.wide { grid-column: 1 / -1; }
  }
`;

/* ---------- Text: what may be shown ---------- */

const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
// The only markup a template may use is bold, written with a pair of double asterisks.
const rich = (s) => esc(s).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>");
// A word that is never a value to show: what a missing reading looks like once a template has printed it.
const NOT_A_VALUE = /^(unknown|unavailable|none|null|nan|undefined|n\/a)$/i;
// A string from a template, or "" for anything that is not worth showing.
function words(v) {
  if (typeof v === "number") return Number.isFinite(v) ? String(v) : "";
  if (typeof v !== "string") return "";
  const s = v.trim();
  if (!s || NOT_A_VALUE.test(s)) return "";
  return s.replace(/\bundefined\b|\bNaN\b/g, "–");
}
// A finite number, or null: numbers and numeric strings; never NaN or Infinity.
function num(v) {
  if (v === null || v === undefined || v === "" || typeof v === "boolean") return null;
  if (typeof v !== "number" && typeof v !== "string") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}
const clampNum = (n) => Math.max(-1e12, Math.min(1e12, n));
const round2 = (n) => Math.round(n * 100) / 100;
const iconName = (v) => (typeof v === "string" && /^[a-z0-9_-]+:[a-z0-9_-]+$/i.test(v.trim()) ? v.trim() : "");
const isObj = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
const plainError = (e) => {
  let m = String(e?.message ?? e ?? "").replace(/\s+/g, " ").trim();
  m = m.replace(/\s+when rendering\s+'[\s\S]*$/, "").replace(/\s*[{][{%#][\s\S]*$/, "").trim();
  return m.length > 160 ? `${m.slice(0, 157)}…` : m;
};

/* ---------- What a row template returns, made safe ---------- */

const fillColour = (c) => (FILLS.includes(c) ? c : "grey");
const fillCss = (name) => (name === "track" ? "transparent" : name === "neutral" ? N(0.16) : tint(C[name], 45));

function cleanVisual(v) {
  if (!isObj(v)) return null;
  if (v.type === "chips") {
    const items = (Array.isArray(v.items) ? v.items : [])
      .filter(isObj)
      .slice(0, 40)
      .map((c) => ({ text: words(c.text), color: COLOURS.includes(c.color) ? c.color : null, icon: iconName(c.icon) }))
      .filter((c) => c.text);
    return items.length ? { type: "chips", items } : null;
  }
  if (v.type === "bars") {
    const items = (Array.isArray(v.items) ? v.items : []).filter(isObj).slice(0, 30).map((b) => ({
      label: words(b.label),
      segments: (Array.isArray(b.segments) ? b.segments : []).filter(isObj).slice(0, 12).map((s) => ({
        value: Math.max(0, clampNum(num(s.value) ?? 0)),
        color: fillColour(s.color),
      })),
      max: num(b.max) !== null && num(b.max) > 0 ? clampNum(num(b.max)) : null,
      marker: num(b.marker) === null ? null : clampNum(num(b.marker)),
      text: words(b.text),
      quiet: b.quiet === true,
    }));
    return items.length ? { type: "bars", items } : null;
  }
  if (v.type === "columns") {
    const values = (Array.isArray(v.values) ? v.values : []).slice(0, 62).map((x) => (num(x) === null ? null : Math.max(0, clampNum(num(x)))));
    if (!values.length) return null;
    const labels = (Array.isArray(v.labels) ? v.labels : []).slice(0, 62).map(words);
    return {
      type: "columns",
      values,
      labels,
      usual: num(v.usual) === null ? null : Math.max(0, clampNum(num(v.usual))),
      max: num(v.max) !== null && num(v.max) > 0 ? clampNum(num(v.max)) : null,
    };
  }
  return null;
}

function cleanLegend(list) {
  return (Array.isArray(list) ? list : [])
    .filter(isObj)
    .slice(0, 8)
    .map((l) => ({
      text: words(l.text),
      mark: l.mark === "tick" || l.mark === "dash" ? l.mark : null,
      color: fillColour(l.color),
    }))
    .filter((l) => l.text);
}

// An object from a template (or the JSON string of one) as the safe shape the card draws. Throws a plain
// sentence when it is neither.
function parseResult(raw) {
  let r = raw;
  if (typeof r === "string") {
    const s = r.trim();
    if (!s) throw new Error("The template returned nothing");
    try {
      r = JSON.parse(s);
    } catch (e) {
      throw new Error("The template did not return valid JSON");
    }
  }
  if (!isObj(r)) throw new Error("The template did not return an object");
  const status = typeof r.status === "string" ? r.status.trim().toLowerCase() : "";
  return {
    status: STATUSES.includes(status) ? status : "normal",
    title: words(r.title),
    text: words(r.text),
    visual: cleanVisual(r.visual),
    legend: cleanLegend(r.legend),
    caption: words(r.caption),
  };
}

/* ---------- Drawings ---------- */

function chipsHtml(v) {
  return `<div class="chips">${v.items
    .map((c) => {
      const style = c.color ? ` style="background:${tint(C[c.color], 30)};color:${tx(C[c.color], INK[c.color])}"` : "";
      return `<span class="chip"${style}>${c.icon ? `<ha-icon icon="${esc(c.icon)}"></ha-icon>` : ""}<span>${esc(c.text)}</span></span>`;
    })
    .join("")}</div>`;
}

function barsHtml(v) {
  const labelled = v.items.some((b) => b.label);
  return `<div class="bars${labelled ? "" : " nolabel"}">${v.items
    .map((b) => {
      const sum = b.segments.reduce((a, s) => a + s.value, 0);
      const max = b.max !== null ? Math.max(b.max, sum) : sum;
      const pct = (x) => (max > 0 ? Math.max(0, Math.min(100, (100 * x) / max)) : 0);
      const track = b.segments
        .filter((s) => s.value > 0)
        .map((s) => `<i style="width:${pct(s.value).toFixed(2)}%;background:${fillCss(s.color)}"></i>`)
        .join("");
      const mark = b.marker === null || !(max > 0) ? "" : `<span class="mark" style="left:${pct(b.marker).toFixed(2)}%"></span>`;
      return `${labelled ? `<span class="bl">${esc(b.label)}</span>` : ""}<div class="bar"><div class="track">${track}</div>${mark}</div><span class="bv${b.quiet ? " q" : ""}">${esc(b.text)}</span>`;
    })
    .join("")}</div>`;
}

function columnsHtml(v) {
  const top = Math.max(v.max ?? 0, ...v.values.filter((x) => x !== null), v.usual ?? 0) || 1;
  const hgt = (x) => Math.round((32 * x) / top);
  const cols = v.values
    .map((x, i) => {
      const today = i === v.values.length - 1;
      const bar = x === null ? `<i class="none"></i>` : `<i style="height:${hgt(x)}px"></i>`;
      return `<div class="col${today ? " today" : ""}"><div class="stem">${bar}</div><span class="d">${esc(v.labels[i] ?? "")}</span></div>`;
    })
    .join("");
  const usual = v.usual === null ? "" : `<span class="usual" style="top:${32 - hgt(v.usual)}px"></span>`;
  return `<div class="cols">${cols}${usual}</div>`;
}

const visualHtml = (v) => (!v ? "" : v.type === "chips" ? chipsHtml(v) : v.type === "bars" ? barsHtml(v) : columnsHtml(v));

function captionHtml(r) {
  const lg = r.legend
    .map((l) => {
      const sw = l.mark === "tick" ? `<i class="tick"></i>` : l.mark === "dash" ? `<i class="dash"></i>` : `<i style="background:${l.color === "track" ? N(0.08) : fillCss(l.color)}"></i>`;
      return `<span class="lg">${sw}${esc(l.text)}</span>`;
    })
    .join("");
  return `${lg}${r.caption ? `<span>${rich(r.caption)}</span>` : ""}`;
}

/* ---------- Ink alignment (design rule): every line under a title starts on the title's first letter ---------- */

const INKS = { ctx: undefined };
const inkCtx = () => {
  if (INKS.ctx === undefined) INKS.ctx = /jsdom/i.test(navigator.userAgent) ? null : document.createElement("canvas").getContext("2d");
  return INKS.ctx;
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
const setClass = (n, c) => {
  if (n && n.className !== c) n.className = c;
};

/* ---------- The statistics behind "usual" ---------- */

const formatters = new Map();
function zoneParts(ms, tz) {
  let f = formatters.get(tz);
  if (!f) {
    try {
      f = new Intl.DateTimeFormat("en-GB", { timeZone: tz, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" });
    } catch (e) {
      f = new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" });
    }
    formatters.set(tz, f);
  }
  const p = {};
  for (const x of f.formatToParts(new Date(ms))) p[x.type] = x.value;
  return p;
}
const dayKey = (ms, tz) => {
  const p = zoneParts(ms, tz);
  return `${p.year}-${p.month}-${p.day}`;
};
// The instant a calendar day starts in a time zone (the zone's offset is read twice, for a day that changes it).
function dayStart(key, tz) {
  const [y, m, d] = key.split("-").map(Number);
  const wall = Date.UTC(y, m - 1, d);
  const offsetAt = (ms) => {
    const p = zoneParts(ms, tz);
    return Date.UTC(Number(p.year), Number(p.month) - 1, Number(p.day), Number(p.hour), Number(p.minute), Number(p.second)) - Math.floor(ms / 1000) * 1000;
  };
  let t = wall - offsetAt(wall);
  t = wall - offsetAt(t);
  return t;
}
// The `days` calendar days before today, oldest first.
function slotKeys(today, days) {
  const [y, m, d] = today.split("-").map(Number);
  const base = Date.UTC(y, m - 1, d);
  const out = [];
  for (let i = days; i >= 1; i--) out.push(new Date(base - i * 86400000).toISOString().slice(0, 10));
  return out;
}

const emptyH = (series, days) => Object.fromEntries(Object.keys(series).map((k) => [k, { usual: null, days: Array(days).fill(null), n: 0, total: 0 }]));
const seriesIds = (s) => [...(s.sum || []), ...(s.num || []), ...(s.den || [])];

// The statistics answer as the templates' `h`: per series { usual, days, n, total } (spec: section 4.2).
function buildH(history, slots, answer) {
  const out = {};
  const changeByDay = {};
  for (const [id, buckets] of Object.entries(answer || {})) {
    const m = (changeByDay[id] = {});
    for (const b of Array.isArray(buckets) ? buckets : []) {
      const t = typeof b?.start === "number" ? b.start : Date.parse(b?.start);
      const c = num(b?.change);
      if (Number.isFinite(t) && c !== null) m[dayKey(t, history.tz)] = c;
    }
  }
  for (const [name, s] of Object.entries(history.series)) {
    const values = [];
    let sumNum = 0;
    let sumDen = 0;
    slots.forEach((key) => {
      if (s.sum) {
        const got = s.sum.map((id) => changeByDay[id]?.[key]).filter((x) => x !== undefined);
        const total = got.reduce((a, b) => a + b, 0);
        values.push(!got.length || (total === 0 && !s.zero_counts) ? null : total);
      } else {
        const gotN = s.num.map((id) => changeByDay[id]?.[key]).filter((x) => x !== undefined);
        const gotD = s.den.map((id) => changeByDay[id]?.[key]).filter((x) => x !== undefined);
        const n = gotN.reduce((a, b) => a + b, 0);
        const d = gotD.reduce((a, b) => a + b, 0);
        if ((!gotN.length && !gotD.length) || !(d > s.min_den) || d <= 0) values.push(null);
        else {
          values.push(s.scale * (n / d));
          sumNum += n;
          sumDen += d;
        }
      }
    });
    const have = values.filter((x) => x !== null);
    let usual = null;
    if (have.length >= history.min_days) usual = s.sum ? have.reduce((a, b) => a + b, 0) / have.length : s.scale * (sumNum / sumDen);
    out[name] = {
      usual: usual === null || !Number.isFinite(usual) ? null : round2(usual),
      days: values.map((x) => (x === null ? null : round2(x))),
      n: have.length,
      total: s.sum ? round2(have.reduce((a, b) => a + b, 0)) : 0,
    };
  }
  return out;
}

/* ---------- Config ---------- */

function listOfIds(v, what) {
  if (!Array.isArray(v) || !v.length || v.some((x) => typeof x !== "string" || !x.trim())) throw new Error(`${what} must be a list of entity ids`);
  return v.map((x) => x.trim());
}

function normalise(config) {
  if (!isObj(config)) throw new Error("Set the card's config: a list of rows");
  const rows = config.rows;
  if (!Array.isArray(rows) || !rows.length) throw new Error("Add at least one row under rows");
  if (rows.length > MAX_ROWS) throw new Error(`Use at most ${MAX_ROWS} rows in one card (this has ${rows.length}); split it into two cards`);
  if (config.templates !== undefined && !isObj(config.templates)) throw new Error("templates must be a map of names to templates");
  if (config.macros !== undefined && typeof config.macros !== "string") throw new Error("macros must be text");
  const templates = config.templates || {};
  const seen = new Set();
  const out = rows.map((r, i) => {
    if (!isObj(r)) throw new Error(`Row ${i + 1} must be a map with id, name, icon and a template`);
    for (const k of ["id", "name", "icon"]) if (typeof r[k] !== "string" || !r[k].trim()) throw new Error(`Row ${i + 1} needs a ${k}`);
    if (seen.has(r.id)) throw new Error(`Two rows have the id "${r.id}": each id must be unique`);
    seen.add(r.id);
    const hasT = r.template !== undefined && r.template !== null && r.template !== "";
    const hasU = r.use !== undefined && r.use !== null && r.use !== "";
    if (hasT === hasU) throw new Error(`Row "${r.id}" needs exactly one of template or use`);
    let template;
    if (hasT) {
      if (typeof r.template !== "string") throw new Error(`Row "${r.id}": template must be text`);
      template = r.template;
    } else {
      if (typeof r.use !== "string" || typeof templates[r.use] !== "string") throw new Error(`Row "${r.id}" uses "${r.use}", which is not a key of templates`);
      template = templates[r.use];
    }
    if (r.variables !== undefined && !isObj(r.variables)) throw new Error(`Row "${r.id}": variables must be a map`);
    let tap = null;
    if (r.tap !== undefined && r.tap !== null) {
      if (!isObj(r.tap) || (r.tap.action !== "navigate" && r.tap.action !== "more-info")) throw new Error(`Row "${r.id}": tap.action must be navigate or more-info`);
      if (r.tap.action === "navigate" && (typeof r.tap.navigation_path !== "string" || !r.tap.navigation_path.trim()))
        throw new Error(`Row "${r.id}": a navigate tap needs navigation_path`);
      if (r.tap.action === "more-info" && (typeof r.tap.entity !== "string" || !r.tap.entity.trim())) throw new Error(`Row "${r.id}": a more-info tap needs entity`);
      tap = r.tap.action === "navigate" ? { action: "navigate", path: r.tap.navigation_path.trim() } : { action: "more-info", entity: r.tap.entity.trim() };
    }
    return { id: r.id, name: r.name.trim(), icon: r.icon.trim(), template, variables: r.variables ? { ...r.variables } : {}, tap, wide: r.wide === true };
  });
  let history = null;
  if (config.history !== undefined && config.history !== null) {
    const h = config.history;
    if (!isObj(h)) throw new Error("history must be a map with series");
    const days = h.days === undefined ? 7 : h.days;
    if (!Number.isInteger(days) || days < 1 || days > 31) throw new Error("history.days must be a whole number from 1 to 31");
    const minDays = h.min_days === undefined ? 3 : h.min_days;
    if (!Number.isInteger(minDays) || minDays < 1) throw new Error("history.min_days must be a whole number of 1 or more");
    if (!isObj(h.series) || !Object.keys(h.series).length) throw new Error("history.series needs at least one series");
    const series = {};
    for (const [name, s] of Object.entries(h.series)) {
      if (!isObj(s)) throw new Error(`history series "${name}" must be a map`);
      if (s.sum !== undefined) series[name] = { sum: listOfIds(s.sum, `History series "${name}": sum`), zero_counts: s.zero_counts === true };
      else if (s.num !== undefined || s.den !== undefined) {
        if (s.num === undefined || s.den === undefined) throw new Error(`History series "${name}" needs both num and den`);
        const scale = s.scale === undefined ? 1 : num(s.scale);
        const minDen = s.min_den === undefined ? 0 : num(s.min_den);
        if (scale === null || minDen === null) throw new Error(`History series "${name}": scale and min_den must be numbers`);
        series[name] = { num: listOfIds(s.num, `History series "${name}": num`), den: listOfIds(s.den, `History series "${name}": den`), scale, min_den: minDen };
      } else throw new Error(`History series "${name}" needs sum, or num and den`);
    }
    history = { days, min_days: minDays, series };
  }
  return {
    title: typeof config.title === "string" && config.title.trim() ? config.title.trim() : "",
    icon: iconName(config.icon) || "mdi:chart-areaspline",
    macros: config.macros || "",
    rows: out,
    history,
  };
}

/* ---------- The header's summary (the card's only wording of its own) ---------- */

function summarise(rows) {
  const names = (s) => rows.filter((r) => r.norm.status === s).map((r) => r.cfg.name);
  const problems = names("problem");
  const bad = [...problems, ...names("attention")];
  if (bad.length) return { text: `Look at: ${bad.join(", ")}`, tone: problems.length ? "red" : "amber" };
  const waiting = names("waiting").length;
  if (waiting === rows.length) return { text: "No data yet", tone: "grey" };
  if (waiting) return { text: `Nothing needs you · ${waiting} of ${rows.length} still waiting for data`, tone: "grey" };
  return { text: "Nothing needs you", tone: rows.some((r) => r.norm.status === "good") ? "green" : "grey" };
}

const LOADING = { status: "waiting", title: "", text: "Loading…", visual: null, legend: [], caption: "" };

/* ---------- Card ---------- */

class InsightsCard extends HTMLElement {
  static getStubConfig() {
    return {
      title: "Insights",
      rows: [
        {
          id: "example",
          name: "Example",
          icon: "mdi:information-outline",
          template: "{{ dict(status='normal', title='It works', text='Replace this template with your own.') | tojson }}",
        },
      ],
    };
  }

  setConfig(config) {
    const cfg = normalise(config);
    const key = JSON.stringify(cfg);
    if (key === this._cfgKey) return; // the same config again (the editor re-sends it): nothing to rebuild
    this._teardown();
    this._cfg = cfg;
    this._cfgKey = key;
    this._built = false;
    this._h = cfg.history ? emptyH(cfg.history.series, cfg.history.days) : {};
    this._hJson = JSON.stringify(this._h);
    this._hist = { good: null, goodDay: null, error: "", at: 0, busy: false, graceOver: !cfg.history, settled: !cfg.history };
    this._sync();
  }

  set hass(hass) {
    this._hass = hass;
    this._sync();
  }

  get hass() {
    return this._hass;
  }

  getCardSize() {
    return 2 + 2 * (this._cfg?.rows.length || 1);
  }

  getGridOptions() {
    return { columns: 12, min_columns: 6 };
  }

  connectedCallback() {
    this._active = true;
    this._timer = setInterval(() => this._tick(), TICK_MS);
    this._ready = () => this._fetchHistory(false);
    this._readyOn = this._hass?.connection;
    this._readyOn?.addEventListener?.("ready", this._ready);
    this._sync();
    this._tick(); // statistics older than their half hour, or from another day, are asked for again
    // The ink alignment needs the card laid out: once it is on the page.
    if (typeof requestAnimationFrame === "function") requestAnimationFrame(() => this._active && this.shadowRoot && inkAlign(this.shadowRoot));
  }

  disconnectedCallback() {
    this._active = false;
    clearInterval(this._timer);
    this._timer = null;
    this._readyOn?.removeEventListener?.("ready", this._ready);
    this._readyOn = null;
    this._unsubscribeAll();
    clearTimeout(this._graceTimer);
    this._graceTimer = null;
  }

  /* One place decides what must be running: the DOM exists for the config, the card is on the page and has
     Home Assistant, the statistics have been asked for, and every row is subscribed. A hass update gets here too
     and does nothing when there is nothing to do. */
  _sync() {
    if (!this._cfg) return;
    if (!this._built) this._build();
    if (!this._active || !this._hass) return;
    const conn = this._hass.connection;
    if (conn !== this._conn) {
      this._conn = conn;
      if (this._subscribed) this._unsubscribeAll();
    }
    if (this._readyOn !== conn) {
      this._readyOn?.removeEventListener?.("ready", this._ready);
      this._readyOn = conn;
      conn?.addEventListener?.("ready", this._ready);
    }
    if (this._cfg.history && !this._hist.started) this._fetchHistory(true);
    if (!this._subscribed && (this._hist.settled || this._hist.graceOver)) this._subscribeAll();
  }

  _teardown() {
    this._unsubscribeAll();
    clearTimeout(this._graceTimer);
    this._graceTimer = null;
    this._rows = [];
  }

  /* ----- DOM: built once per config ----- */

  _build() {
    const root = this.shadowRoot || this.attachShadow({ mode: "open" });
    const cfg = this._cfg;
    const hasTap = (r) => !!r.tap;
    const rows = cfg.rows
      .map(
        (r) => `<div class="row st-waiting${r.wide ? " wide" : ""}" data-row="${esc(r.id)}"${hasTap(r) ? ` role="button" tabindex="0"` : ""}>
          <div class="top"><div class="${hasTap(r) ? "shape" : "slot"}"><ha-icon icon="${esc(r.icon)}"></ha-icon></div>
            <div class="txt"><span class="name"></span><span class="s" hidden></span><span class="s why" hidden></span></div>
            ${r.tap?.action === "navigate" ? `<ha-icon class="chev" icon="mdi:chevron-right"></ha-icon>` : ""}</div>
          <div class="vis" hidden></div><div class="cap" hidden></div></div>`,
      )
      .join("");
    root.innerHTML = `<style>${CSS}</style><ha-card><div class="body">${
      cfg.title
        ? `<div class="head h-grey"><div class="slot"><ha-icon icon="${esc(cfg.icon)}"></ha-icon></div><div class="lt"><span class="title"></span><span class="status"></span></div></div>`
        : ""
    }<div class="rows">${rows}</div><div class="note" role="status" hidden></div></div></ha-card>`;
    const els = root.querySelectorAll(".row");
    this._rows = cfg.rows.map((r, i) => ({ cfg: r, el: els[i], norm: LOADING, key: null, gen: 0, unsub: null }));
    this._head = root.querySelector(".head");
    this._note = root.querySelector(".note");
    if (this._head) setText(this._head.querySelector(".title"), cfg.title);
    const rowsBox = root.querySelector(".rows");
    rowsBox.addEventListener("click", (e) => {
      const el = e.target.closest?.(".row[role=button]");
      if (el) this._tap(this._rows.find((r) => r.el === el));
    });
    rowsBox.addEventListener("keydown", (e) => {
      if ((e.key === "Enter" || e.key === " ") && e.target.matches?.(".row[role=button]")) {
        e.preventDefault();
        this._tap(this._rows.find((r) => r.el === e.target));
      }
    });
    this._rows.forEach((r) => this._paint(r, LOADING, true));
    this._paintHeader();
    this._built = true;
    document.fonts?.ready?.then(() => this.shadowRoot && inkAlign(this.shadowRoot));
  }

  // Draw one row's result. Only what changed is written; the row's node stays the same one.
  _paint(row, norm, force = false) {
    const key = JSON.stringify(norm) + (norm.error || "");
    if (!force && key === row.key) return false;
    row.key = key;
    row.norm = norm;
    const el = row.el;
    setClass(el, `row st-${norm.status}${row.cfg.wide ? " wide" : ""}`);
    const [name, text, why] = el.querySelectorAll(".name, .s");
    setText(name, norm.title || row.cfg.name);
    setHtml(text, rich(norm.text));
    text.hidden = !norm.text;
    setText(why, norm.why || "");
    why.hidden = !norm.why;
    const vis = el.querySelector(".vis");
    setHtml(vis, visualHtml(norm.visual));
    vis.hidden = !norm.visual;
    const cap = el.querySelector(".cap");
    const capHtml = captionHtml(norm);
    setHtml(cap, capHtml);
    cap.hidden = !capHtml;
    if (this.isConnected) inkAlign(el);
    return true;
  }

  _paintHeader() {
    if (!this._head) return;
    const s = summarise(this._rows);
    setClass(this._head, `head h-${s.tone}`);
    setText(this._head.querySelector(".status"), s.text);
  }

  _paintNote() {
    const e = this._hist?.error;
    const text = e ? `“Usual” could not be worked out: the statistics did not load (${e}). Trying again in a few minutes.` : "";
    setText(this._note, text);
    if (this._note) this._note.hidden = !text;
  }

  /* ----- templates ----- */

  _subscribeAll() {
    this._subscribed = true;
    for (const row of this._rows) this._subscribe(row);
  }

  _unsubscribeAll() {
    this._subscribed = false;
    for (const row of this._rows || []) this._close(row);
  }

  _close(row) {
    row.gen++;
    const u = row.unsub;
    row.unsub = null;
    Promise.resolve(u)
      .then((fn) => typeof fn === "function" && fn())
      .catch(() => {});
  }

  _subscribe(row) {
    this._close(row);
    const conn = this._hass?.connection;
    if (typeof conn?.subscribeMessage !== "function") {
      this._fail(row, "Home Assistant's connection is not available");
      return;
    }
    const gen = row.gen;
    const msg = {
      type: "render_template",
      template: `${this._cfg.macros}\n${row.cfg.template}`,
      variables: { h: this._h, ...row.cfg.variables },
      report_errors: true,
    };
    let p;
    try {
      p = conn.subscribeMessage((m) => row.gen === gen && this._onMessage(row, m), msg);
    } catch (e) {
      this._fail(row, plainError(e));
      return;
    }
    row.unsub = p;
    Promise.resolve(p).catch((e) => row.gen === gen && this._fail(row, plainError(e) || "Home Assistant refused the template"));
  }

  _onMessage(row, m) {
    if (!isObj(m)) return;
    if (m.error !== undefined && m.result === undefined) {
      // Home Assistant also relays log lines about a template that still renders: only an error is one.
      const level = String(m.level || "ERROR").toUpperCase();
      if (level === "ERROR" || level === "CRITICAL") this._fail(row, plainError(m.error) || "The template failed");
      return;
    }
    let norm;
    try {
      norm = parseResult(m.result);
    } catch (e) {
      this._fail(row, plainError(e));
      return;
    }
    this._paint(row, norm);
    this._paintHeader();
  }

  // A row that could not be worked out says so quietly, with the reason in small text; the others are untouched.
  _fail(row, reason) {
    const admin = this._hass?.user?.is_admin !== false;
    this._paint(row, {
      status: "waiting",
      title: "",
      text: "This row could not be worked out",
      why: admin ? reason : "",
      visual: null,
      legend: [],
      caption: "",
      error: reason,
    });
    this._paintHeader();
  }

  /* ----- taps ----- */

  _tap(row) {
    const t = row?.cfg.tap;
    if (!t) return;
    this._fire("haptic", "light");
    if (t.action === "navigate") {
      history.pushState(null, "", t.path);
      this._fire("location-changed", { replace: false });
    } else {
      this._fire("hass-more-info", { entityId: t.entity });
    }
  }

  _fire(type, detail) {
    this.dispatchEvent(new CustomEvent(type, { detail, bubbles: true, composed: true }));
  }

  /* ----- statistics ----- */

  _tz() {
    return this._hass?.config?.time_zone || "UTC";
  }

  // Once a minute: a new local day, or the half hour is up, or a failed try is old enough to repeat.
  _tick() {
    if (!this._cfg?.history || !this._hass || !this._hist.started) return;
    const h = this._hist;
    const now = Date.now();
    const newDay = h.goodDay !== null && dayKey(now, this._tz()) !== h.goodDay;
    if (newDay) this._fetchHistory(true);
    else if (now - h.at >= HISTORY_FETCH_MS || (h.error && now - h.at >= HISTORY_MIN_GAP_MS)) this._fetchHistory(false);
  }

  async _fetchHistory(force) {
    const hist = this._cfg?.history;
    const hass = this._hass;
    const st = this._hist;
    if (!hist || !hass || !this._active || st.busy) return;
    const now = Date.now();
    if (st.started && !force && now - st.at < HISTORY_MIN_GAP_MS) return;
    st.started = true;
    st.busy = true;
    st.at = now;
    if (!st.settled && !this._graceTimer) {
      this._graceTimer = setTimeout(() => {
        this._graceTimer = null;
        st.graceOver = true;
        this._sync();
      }, HISTORY_GRACE_MS);
    }
    const cfgKey = this._cfgKey;
    const tz = this._tz();
    const today = dayKey(now, tz);
    const slots = slotKeys(today, hist.days);
    const ids = [...new Set(Object.values(hist.series).flatMap(seriesIds))];
    let h = null;
    let error = "";
    try {
      if (typeof hass.callWS !== "function") throw new Error("Home Assistant's connection is not available");
      let timer;
      const answer = await Promise.race([
        hass.callWS({
          type: "recorder/statistics_during_period",
          start_time: new Date(dayStart(slots[0], tz)).toISOString(),
          end_time: new Date(dayStart(today, tz)).toISOString(),
          statistic_ids: ids,
          period: "day",
          types: ["change"],
        }),
        new Promise((_, rej) => {
          timer = setTimeout(() => rej(new Error("it took too long")), HISTORY_TIMEOUT_MS);
        }),
      ]).finally(() => clearTimeout(timer));
      h = buildH({ ...hist, tz }, slots, answer);
    } catch (e) {
      error = plainError(e) || "unknown error";
      if (error !== st.lastWarned) {
        st.lastWarned = error;
        console.warn(`insights-card: the statistics for "usual" did not load: ${error}`);
      }
    }
    st.busy = false;
    if (cfgKey !== this._cfgKey || !this._built) return; // the config changed meanwhile: its own fetch is on the way
    st.settled = true;
    st.error = error;
    if (h) {
      st.good = h;
      st.goodDay = today;
    }
    // After a failure keep what was last known for today; a day later it would be the wrong days.
    const use = h || (st.good && st.goodDay === today ? st.good : emptyH(hist.series, hist.days));
    this._paintNote();
    const json = JSON.stringify(use);
    if (json !== this._hJson) {
      this._h = use;
      this._hJson = json;
      if (this._subscribed) this._subscribeAll(); // the old subscription closes first; each row keeps its words until the new answer
    }
    this._sync();
  }
}

async function registerInsightsCard() {
  await window.customElements.whenDefined("home-assistant");
  if (window.customElements.get(INS_TAG)) return; // loaded twice (an old /local copy and HACS) is harmless
  window.customElements.define(INS_TAG, InsightsCard);
  window.customCards = window.customCards || [];
  window.customCards.push({
    type: INS_TAG,
    name: "Insights",
    description: "Rows that answer a question each: a title, a sentence, a small drawing and a status colour, from templates.",
  });
  console.info(`%c INSIGHTS-CARD %c ${INS_VERSION} `, "background:#009688;color:#fff", "");
}

registerInsightsCard();
})();

/* ===== mmu-lanes-card 1.4.0 ===== */
(() => {
/*
 * MMU lanes card – https://github.com/igiannakas/homeassistant-custom-cards
 *
 * Every lane of a filament changer – a Happy Hare MMU (e.g. an EMU) or an AFC unit – at a
 * glance: whether filament is loaded (green: good, ready), the lane's humidity (coloured: dry /
 * medium / wet) and temperature, and a fan icon while the lane is drying. The summary under the
 * title counts the loaded lanes. Lane names are never cut: the grid takes as many columns as the
 * measured names allow (fewer on a phone). Tap a reading for its own more-info. Sensors are found
 * from the Moonraker prefix by Happy Hare's names, or by your own (lane_entities, with
 * first_lane for changers that number lanes from 1); lanes are counted automatically.
 * See cards/mmu-lanes-card/README.md for every option.
 */

const MLC_VERSION = "1.4.0";
const MLC_TAG = "mmu-lanes-card";

const C = {
  grey: "var(--grey-color, #9e9e9e)",
  green: "var(--green-color, #4caf50)",
  amber: "var(--amber-color, #ffc107)",
  red: "var(--red-color, #f44336)",
  teal: "var(--teal-color, #009688)",
};
const TEXT = {
  green: "color-mix(in srgb, var(--green-color, #4caf50) 75%, var(--primary-text-color))",
  amber: "color-mix(in srgb, var(--amber-color, #ffc107) 70%, var(--primary-text-color))",
  red: "color-mix(in srgb, var(--red-color, #f44336) 85%, var(--primary-text-color))",
};
const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const num = (v) => (v === null || v === undefined || v === "" || !isFinite(Number(v)) ? null : Number(v));

/* Lane entities (the same in printer-status-card). Each is an entity id template: {p} is the
   Moonraker prefix, {u} the MMU unit and {n} the lane's number. The defaults are Happy Hare's
   names, numbered from 0; lane_entities replaces any of them, e.g. for AFC, which names lanes
   binary_sensor.<prefix>_lane1_prep … and numbers them from 1 (first_lane: 1). */
const LANE_ENTITIES = {
  loaded: "binary_sensor.{p}_mmu_entry_{n}",
  humidity: "sensor.{p}_unit{u}_env{n}_humidity",
  temp: "sensor.{p}_unit{u}_env{n}_temp",
  fan: "sensor.{p}_unit{u}_fan{n}",
};
const laneId = (template, p, u, n) => template.replace(/\{([pun])\}/g, (_, k) => String({ p, u, n }[k]));
const shown = (v) => (typeof v === "string" ? `"${v}"` : JSON.stringify(v) ?? String(v));

/* Check first_lane and lane_entities. Returns the first lane's number and a template for every key
   (Happy Hare's for a key not given). Throws an Error that says what to fix. */
function laneSpec(config) {
  let first = 0;
  const f = config.first_lane;
  if (f !== undefined && f !== null && f !== "") {
    if (!Number.isInteger(f) || f < 0)
      throw new Error(`first_lane must be a whole number of 0 or more (Happy Hare numbers lanes from 0, AFC from 1), got ${shown(f)}`);
    first = f;
  }
  const templates = { ...LANE_ENTITIES };
  const le = config.lane_entities;
  if (le !== undefined && le !== null) {
    if (typeof le !== "object" || Array.isArray(le))
      throw new Error("lane_entities must be a map of loaded, humidity, temp and fan to an entity id template, e.g. loaded: binary_sensor.{p}_lane{n}_prep");
    for (const [k, v] of Object.entries(le)) {
      if (!Object.hasOwn(LANE_ENTITIES, k)) throw new Error(`lane_entities: unknown key "${k}" (use ${Object.keys(LANE_ENTITIES).join(", ")})`);
      if (typeof v !== "string" || !v.includes("."))
        throw new Error(`lane_entities.${k}: ${shown(v)} is not an entity id template (e.g. ${LANE_ENTITIES[k]})`);
      templates[k] = v.trim();
    }
  }
  return { first, templates };
}

/* Every entity of lane number n. */
function ids(cfg, spec, n) {
  const u = cfg.unit ?? 0;
  return Object.fromEntries(Object.entries(spec.templates).map(([k, t]) => [k, laneId(t, cfg.prefix, u, n)]));
}

/* The lanes option, or count up from the first lane while its loaded or humidity sensor exists. */
function laneCount(hass, cfg, spec) {
  if (cfg.lanes) return Number(cfg.lanes);
  let i = 0;
  while (i < 32) {
    const e = ids(cfg, spec, spec.first + i);
    if (!hass.states[e.loaded] && !hass.states[e.humidity]) break;
    i++;
  }
  return i;
}

/* The lanes in order. n is the lane's number (first_lane, first_lane + 1, …); names are by
   position, so names[0] is the first lane shown, whatever its number. */
function lanes(hass, cfg, spec) {
  const [dry, humid] = cfg.humidity_thresholds || [20, 40];
  const names = cfg.names || [];
  return Array.from({ length: laneCount(hass, cfg, spec) }, (_, i) => {
    const n = spec.first + i;
    const e = ids(cfg, spec, n);
    const entry = hass.states[e.loaded];
    const h = num(hass.states[e.humidity]?.state);
    const t = num(hass.states[e.temp]?.state);
    const fan = num(hass.states[e.fan]?.state);
    // Wet filament needs drying before it prints well: red (the user's choice, 20 Oct 2026; orange until 1.2).
    const tone = h === null ? null : h < dry ? "green" : h < humid ? "amber" : "red";
    return {
      n,
      name: names[i] || `Lane ${n}`,
      loaded: entry ? entry.state === "on" : null,
      h,
      t,
      drying: (fan || 0) > 0,
      fan,
      tone,
      ids: e,
      more: hass.states[e.humidity] ? e.humidity : entry ? e.loaded : null,
    };
  });
}

const CSS = `
  /* Icons centre their glyph with flex. As a plain block, ha-icon lays its glyph out on a text line
     and it sits 0.4–3px low (design rule: glyphs are centred on their row, measured). */
  ha-icon { display: inline-flex; align-items: center; justify-content: center; }
  ha-icon[hidden] { display: none; }
  :host { display: block; }
  ha-card { padding: 10px; container-type: inline-size; }
  /* Spacing follows Mushroom: everything inside the card starts 10px from its edge (card padding).
     Two-line label row, the same on every card: a 24px icon in a 36px slot (where the glyph of a
     Mushroom icon sits), the 14px / 500 title at edge + 46 and the 12px summary under it on the
     same vertical line (ink-aligned, free to wrap). The icon is decorative: grey, no circle. */
  .label { display: flex; align-items: center; gap: 10px; min-height: 40px; padding: 0 0 8px; }
  .slot { flex: 0 0 36px; height: 36px; display: flex; align-items: center; justify-content: center; }
  .slot ha-icon { --mdc-icon-size: 24px; color: ${C.grey}; }
  .lt { flex: 1; min-width: 0; }
  .t { font-size: 14px; line-height: 20px; font-weight: 500; letter-spacing: .1px; color: var(--primary-text-color); overflow-wrap: break-word; }
  .lt.one .t { position: relative; top: 1px; } /* alone, a 20px line reads ~1px high next to the icon */
  .s { display: block; font-size: 12px; line-height: 16px; letter-spacing: .4px; color: var(--secondary-text-color); }
  .s:empty { display: none; }
  /* Lanes: the columns are fitted to the measured names (_fitLanes) – as many as the columns option while
     every name fits on one line, fewer on a phone. Before that (and without a browser to measure
     in), four columns, two on a narrow card. */
  .lanes { display: grid; grid-template-columns: repeat(var(--cols, 4), minmax(0, 1fr)); grid-auto-rows: 1fr; gap: 8px; }
  @container (max-width: 300px) { .lanes { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
  .lane { box-sizing: border-box; min-width: 0; padding: 11px 10px; border-radius: 10px; cursor: pointer;
    background: rgba(var(--rgb-primary-text-color, 33,33,33), .04); -webkit-tap-highlight-color: transparent; }
  .lh { display: flex; align-items: center; gap: 4px; }
  /* The name keeps its natural width (so it can be measured) and pushes the icons to the end. */
  .ln { flex: 0 1 auto; min-width: 0; margin-right: auto; font-size: 14px; line-height: 20px; font-weight: 500; letter-spacing: .1px;
    color: var(--primary-text-color); white-space: nowrap; }
  /* Only a name wider than the whole card wraps. */
  .lanes.wrap .ln { white-space: normal; overflow-wrap: break-word; }
  .lane.empty .ln { color: var(--secondary-text-color); }
  .lh ha-icon { flex: none; --mdc-icon-size: 18px; }
  /* Loaded = good, ready: green. Empty: quiet. Unknown: grey. */
  .lh ha-icon.sp { color: ${C.green}; }
  .lane.empty .lh ha-icon.sp { color: color-mix(in srgb, var(--secondary-text-color) 55%, transparent); }
  .lane.unknown .lh ha-icon.sp { color: ${C.grey}; }
  /* Drying: a running fan, teal like every running fan (the user's choice, 20 Oct 2026; orange until 1.2). */
  .lh ha-icon.dry { --mdc-icon-size: 16px; color: ${C.teal}; }
  .lv { display: grid; gap: 1px; margin-top: 2px; font-size: 12px; line-height: 16px; letter-spacing: .4px; color: var(--secondary-text-color); }
  .v { all: unset; box-sizing: border-box; justify-self: start; display: inline-flex; align-items: center; gap: 2px; white-space: nowrap;
    cursor: pointer; border-radius: 4px; -webkit-tap-highlight-color: transparent; }
  .v:active { filter: brightness(.85); }
  .v:focus-visible { outline: 2px solid var(--primary-color); outline-offset: 1px; }
  .v ha-icon { --mdc-icon-size: 14px; color: color-mix(in srgb, var(--secondary-text-color) 55%, transparent); }
  .legend { display: flex; flex-wrap: wrap; gap: 4px 12px; padding: 10px 0 0; font-size: 11px; line-height: 14px; letter-spacing: .4px;
    color: var(--secondary-text-color); }
  .legend span { display: inline-flex; align-items: center; gap: 4px; }
  .legend em { width: 8px; height: 8px; border-radius: 50%; display: inline-block; }
  .legend ha-icon { --mdc-icon-size: 14px; color: ${C.green}; }
  .lane:active { filter: brightness(.92); }
  .lane:focus-visible { outline: 2px solid var(--primary-color); outline-offset: 1px; }
`;

/* Ink alignment (design rule): every line of a text block starts on the title's vertical line,
   measured on ink rather than boxes. A reading icon's glyph has its own side bearing inside its
   box (the thermometer 4px, the water drop 3.5px) and so does a leading "1"; each gets the
   margin that puts its ink under the title's first letter. The margin depends only on the glyph,
   not on where it sits, so it holds when a line wraps. */
const INK = { ctx: undefined, units: new Map() };
const inkCtx = () => {
  if (INK.ctx === undefined)
    INK.ctx = /jsdom/i.test(navigator.userAgent) ? null : document.createElement("canvas").getContext("2d");
  return INK.ctx;
};
const inkVisible = (el) => !el.hidden && getComputedStyle(el).display !== "none";
// The first thing drawn in el: a text node or an ha-icon.
function inkLead(el) {
  for (const n of el.childNodes) {
    if (n.nodeType === 3) {
      if (n.textContent.trim()) return { text: n };
    } else if (n.nodeType === 1 && inkVisible(n)) {
      if (n.localName === "ha-icon") return { icon: n };
      const r = inkLead(n);
      if (r) return r;
    }
  }
  return null;
}
// Left side bearing (px) of a text node's first character, in its own font.
function inkText(node) {
  const ctx = inkCtx();
  if (!ctx) return null;
  const cs = getComputedStyle(node.parentElement);
  ctx.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
  return -ctx.measureText(node.textContent.trim()[0]).actualBoundingBoxLeft;
}
// Left side bearing (px) of an icon's glyph; null until the icon has loaded.
function inkIcon(hi) {
  const svg = hi.shadowRoot?.querySelector("ha-svg-icon")?.shadowRoot?.querySelector("svg");
  if (!svg) return null;
  const name = hi.getAttribute("icon") || "";
  let u = INK.units.get(name);
  if (u === undefined) {
    let b;
    try {
      b = (svg.querySelector("g") || svg).getBBox();
    } catch (e) {
      return null;
    }
    if (!b.width) return null;
    u = b.x / (svg.viewBox?.baseVal?.width || 24);
    if (name) INK.units.set(name, u);
  }
  return u * (parseFloat(getComputedStyle(svg).width) || 0);
}
const inkSet = (el, px) => {
  const v = Math.abs(px) > 0.2 ? `${px.toFixed(2)}px` : "";
  if (el.style.marginLeft !== v) el.style.marginLeft = v;
};
// Align every block (title line first, then its lines); false while an icon is still loading.
function inkAlign(blocks) {
  let done = true;
  for (const b of blocks) {
    const lines = [...b.children].filter(inkVisible);
    const t = lines.length > 1 ? inkLead(lines[0]) : null;
    if (!t || !t.text) continue;
    const ref = inkText(t.text);
    if (ref === null) return true; // no canvas (tests): leave the layout alone
    for (const line of lines.slice(1)) {
      for (const hi of line.querySelectorAll(".v > ha-icon")) {
        const l = inkIcon(hi);
        if (l === null) done = false;
        else inkSet(hi, ref - l);
      }
      const lead = inkLead(line);
      if (lead && lead.text) inkSet(line, ref - inkText(lead.text));
    }
  }
  return done;
}
// Re-align after a render, once per frame; retries while icons load, then calls after().
function inkSchedule(host, selector, after) {
  if (host._inkQueued) return;
  host._inkQueued = true;
  requestAnimationFrame(() => {
    host._inkQueued = false;
    const root = host.shadowRoot;
    if (!root) return;
    const done = inkAlign(root.querySelectorAll(selector));
    if (after) after();
    host._inkTries = done ? 0 : (host._inkTries || 0) + 1;
    if (!done && host._inkTries < 20) setTimeout(() => inkSchedule(host, selector, after), 150);
  });
}

class MmuLanesCard extends HTMLElement {
  static getStubConfig() {
    return { prefix: "printer" };
  }

  static getConfigForm() {
    return {
      schema: [
        { type: "grid", name: "", schema: [
          { name: "prefix", required: true, selector: { text: {} } },
          { name: "title", selector: { text: {} } },
          { name: "unit", selector: { number: { min: 0, max: 7, mode: "box" } } },
          { name: "first_lane", selector: { number: { min: 0, step: 1, mode: "box" } } },
          { name: "lanes", selector: { number: { min: 1, max: 32, mode: "box" } } },
          { name: "columns", selector: { number: { min: 1, max: 8, mode: "box" } } },
        ] },
        { name: "lane_entities", selector: { object: {} } },
        { name: "legend", selector: { boolean: {} } },
      ],
      computeLabel: (s) =>
        ({
          prefix: "Moonraker prefix (e.g. voron)",
          title: "Title",
          unit: "MMU unit",
          first_lane: "First lane number (default 0)",
          lanes: "Lanes (default: all found)",
          columns: "Columns",
          lane_entities: "Lane entities (default: Happy Hare's)",
          legend: "Show legend",
        })[s.name] ?? s.name,
      computeHelper: (s) =>
        ({
          first_lane: "Happy Hare numbers lanes from 0, AFC from 1.",
          lane_entities:
            "Entity ids per lane, with {p} for the prefix, {u} for the unit and {n} for the lane number. Any of loaded, humidity, temp, fan; " +
            "a key left out keeps Happy Hare's name: binary_sensor.{p}_mmu_entry_{n}, sensor.{p}_unit{u}_env{n}_humidity, " +
            "sensor.{p}_unit{u}_env{n}_temp, sensor.{p}_unit{u}_fan{n}. AFC, for example: loaded: binary_sensor.{p}_lane{n}_prep.",
        })[s.name],
    };
  }

  setConfig(config) {
    if (!config?.prefix) throw new Error("Set the Moonraker prefix (e.g. voron)");
    const spec = laneSpec(config);
    this._config = { legend: true, ...config };
    this._spec = spec;
    this._built = false;
    if (this._hass) this._render();
  }

  set hass(hass) {
    this._hass = hass;
    this._render();
  }

  getCardSize() {
    return 4;
  }

  getGridOptions() {
    return { columns: "full", rows: "auto" };
  }

  connectedCallback() {
    if (this._built && this._ro && this._lanesEl) this._ro.observe(this._lanesEl);
  }

  disconnectedCallback() {
    this._ro?.disconnect();
  }

  /* The most lanes per row: the columns option (1–8), default 4. */
  _maxCols() {
    return Math.max(1, Math.min(8, Number(this._config.columns) || 4));
  }

  _build() {
    const root = this.shadowRoot || this.attachShadow({ mode: "open" });
    const ls = lanes(this._hass, this._config, this._spec);
    const [dry, humid] = this._config.humidity_thresholds || [20, 40];
    // data-i is the lane's position in the list, not its number (which starts at first_lane).
    root.innerHTML = `<style>${CSS}</style><ha-card>
      <div class="label"><div class="slot"><ha-icon icon="mdi:tray-full"></ha-icon></div>
        <div class="lt"><div class="t">${esc(this._config.title ?? "MMU lanes")}</div><span class="s"></span></div></div>
      <div class="lanes" style="--cols:${this._maxCols()}">
        ${ls.map((l, i) => `<div class="lane" role="button" tabindex="0" data-i="${i}"><div class="lh"><span class="ln">${esc(l.name)}</span>
          <ha-icon class="dry" icon="mdi:fan" style="display:none"></ha-icon><ha-icon class="sp"></ha-icon></div><div class="lv"></div></div>`).join("")}
      </div>
      ${this._config.legend ? `<div class="legend"><span><ha-icon icon="mdi:circle-slice-8"></ha-icon>loaded</span>
        <span><ha-icon icon="mdi:circle-outline" style="color:${C.grey}"></ha-icon>empty</span>
        <span><em style="background:${C.green}"></em>&lt;${dry}% dry</span><span><em style="background:${C.amber}"></em>${dry}–${humid}% medium</span>
        <span><em style="background:${C.red}"></em>&gt;${humid}% wet</span></div>` : ""}
    </ha-card>`;
    this._lanes = ls;
    // A reading opens its own sensor; the rest of the lane opens its humidity sensor.
    const open = (e) => {
      const v = e.target.closest("[data-e]");
      const lane = e.target.closest(".lane");
      const id = v ? v.dataset.e : lane && this._lanes[Number(lane.dataset.i)]?.more;
      if (id) this.dispatchEvent(new CustomEvent("hass-more-info", { detail: { entityId: id }, bubbles: true, composed: true }));
    };
    root.querySelector(".lanes").addEventListener("click", open);
    root.querySelector(".lanes").addEventListener("keydown", (e) => {
      if ((e.key === "Enter" || e.key === " ") && e.target.classList.contains("lane")) {
        e.preventDefault();
        open(e);
      }
    });
    // Fit the columns to the names now, whenever the card resizes, and once the fonts have loaded.
    this._lanesEl = root.querySelector(".lanes");
    this._ro?.disconnect();
    if (typeof ResizeObserver !== "undefined") {
      this._ro = new ResizeObserver(() => this._fitLanes());
      this._ro.observe(this._lanesEl);
    }
    document.fonts?.ready?.then(() => this._fitLanes());
    this._built = true;
  }

  /* The lane grid's columns, so that every name stays whole on one line. A lane needs its name
     + 4px gap + 16px drying fan (reserved, so a fan starting never re-flows the grid) + 4px gap +
     18px status icon + 20px padding, or its widest reading + 20px. Even columns as wide as the
     widest lane: the columns option if they fit, else the most that fit (preferring a count that
     fills every row); if not even two fit, two columns each as wide as its own widest lane;
     else one, where only a name wider than the card wraps. Without layout (tests, a hidden tab)
     there is nothing to measure and the CSS default stands. */
  _fitLanes() {
    const box = this._lanesEl;
    if (!box || !box.isConnected) return;
    const W = box.clientWidth;
    const els = [...box.querySelectorAll(".lane")];
    if (!W || !els.length) return;
    box.classList.remove("wrap");
    const ws = els.map((el) => {
      const name = Math.ceil(el.querySelector(".ln").scrollWidth) + 62;
      const vals = Math.max(0, ...[...el.querySelectorAll(".lv .v")].map((v) => Math.ceil(v.scrollWidth))) + 20;
      return Math.max(name, vals);
    });
    const max = Math.max(...ws);
    const n = els.length;
    const most = this._maxCols();
    const fits = (c) => c * max + (c - 1) * 8 <= W;
    let c = fits(most) ? most : 0;
    for (let k = most - 1; !c && k >= 2; k--) if (fits(k) && n % k === 0) c = k;
    for (let k = most - 1; !c && k >= 2; k--) if (fits(k)) c = k;
    let cols;
    if (c >= 2) cols = `repeat(${c}, minmax(0, 1fr))`;
    else {
      const col = (k) => Math.max(0, ...ws.filter((_, i) => i % 2 === k));
      cols = n > 1 && most >= 2 && col(0) + col(1) + 8 <= W ? "repeat(2, minmax(max-content, 1fr))" : "minmax(0, 1fr)";
      box.classList.toggle("wrap", cols === "minmax(0, 1fr)" && max > W);
    }
    if (box.style.gridTemplateColumns !== cols) box.style.gridTemplateColumns = cols;
  }

  _render() {
    inkSchedule(this, ".lane, .lt");
    if (!this._config || !this._hass) return;
    if (!this._built) this._build();
    const root = this.shadowRoot;
    const ls = lanes(this._hass, this._config, this._spec);
    this._lanes = ls;
    ls.forEach((l, i) => {
      const el = root.querySelectorAll(".lane")[i];
      if (!el) return;
      el.classList.toggle("empty", l.loaded === false);
      el.classList.toggle("unknown", l.loaded === null);
      const sp = el.querySelector(".sp");
      const icon = l.loaded === null ? "mdi:help-circle-outline" : l.loaded ? "mdi:circle-slice-8" : "mdi:circle-outline";
      if (sp.getAttribute("icon") !== icon) sp.setAttribute("icon", icon);
      el.querySelector(".dry").style.display = l.drying ? "" : "none";
      el.title = `${l.name}: ${l.loaded ? "loaded" : l.loaded === false ? "empty" : "?"}${l.drying ? `, drying (fan ${Math.round(l.fan)}%)` : ""}`;
      // Only touch the DOM when something changed, so a tap is never lost mid-update.
      const hum = l.h === null ? "–" : `${Math.round(l.h)}%`;
      const html =
        `<button class="v" data-e="${l.ids.humidity}"${l.tone ? ` style="color:${TEXT[l.tone]}"` : ""}><ha-icon icon="mdi:water-percent"${l.tone ? ` style="color:${C[l.tone]}"` : ""}></ha-icon>${hum}</button>` +
        `<button class="v" data-e="${l.ids.temp}"><ha-icon icon="mdi:thermometer"></ha-icon>${l.t === null ? "–" : `${l.t.toFixed(1)}°`}</button>`;
      // Compared with what was last written, not with innerHTML: the browser's serialisation (and
      // the ink alignment's margins on the icons) never matches the string, which rewrote the
      // readings on every update and lost taps mid-press.
      const lv = el.querySelector(".lv");
      if (lv.dataset.h !== html) {
        lv.innerHTML = html;
        lv.dataset.h = html;
      }
    });
    const loaded = ls.filter((l) => l.loaded).length;
    const sum = `${loaded} of ${ls.length} loaded`;
    const s = root.querySelector(".s");
    if (s.textContent !== sum) s.textContent = sum;
    root.querySelector(".lt").classList.toggle("one", !sum);
  }
}

async function registerMmuLanesCard() {
  await window.customElements.whenDefined("home-assistant");
  const registry = window.customElements;
  if (registry.get(MLC_TAG)) return;
  registry.define(MLC_TAG, MmuLanesCard);
  window.customCards = window.customCards || [];
  window.customCards.push({
    type: MLC_TAG,
    name: "MMU lanes",
    description: "MMU lanes (Happy Hare, AFC or your own entity names): filament loaded, humidity and temperature per lane, drying fans.",
  });
  console.info(`%c MMU-LANES-CARD %c ${MLC_VERSION} `, "background:#009688;color:#fff", "");
}

registerMmuLanesCard();
})();

/* ===== printer-status-card 1.9.0 ===== */
(() => {
/*
 * Printer status card – https://github.com/igiannakas/homeassistant-custom-cards
 *
 * A Klipper / Moonraker printer at a glance: state and message, a power pill while
 * the plug is on (On and live watts – or just the watts, while an upstream plug that the
 * power sensor measures is on and the printer is off), the current job (thumbnail, progress, time left, finish time,
 * layer, filament, speed) or, when idle, today's energy and lifetime totals, your
 * camera card (only while the printer is reachable and the camera serves a picture), Power on
 * (plug off) or a safe Power off (idle), and an optional chamber light toggle (glows while
 * on; hold it for the light's more-info). Printer operations – homing, pause, resume,
 * cancel – are left to the printer itself on purpose. Power on, Power off and turning the
 * plug off always ask first (orange like the power pill; red only when cutting the plug would
 * end a print). Tap any value for its own more-info (the watts on the power pill too), or the
 * state circle for the printer's. Sensors are found from the Moonraker prefix (e.g. "voron").
 * Text is never cut off: names, file names and status lines wrap (status lines only between
 * their parts).
 * `layout: compact` is a one-row summary for an overview page (state, what matters now,
 * a progress bar while printing, live watts); a tap anywhere opens `navigation_path`. Its
 * "4 of 8 loaded" counts the MMU's lane sensors: Happy Hare's names by default, or your own
 * (lane_entities and first_lane, as on the MMU lanes card – e.g. for AFC).
 * See cards/printer-status-card/README.md for every option.
 */

const PSC_VERSION = "1.9.0";
const PSC_TAG = "printer-status-card";

const C = {
  grey: "var(--grey-color, #9e9e9e)",
  green: "var(--green-color, #4caf50)",
  red: "var(--red-color, #f44336)",
  orange: "var(--orange-color, #ff9800)",
};
const tint = (c, p) => `color-mix(in srgb, ${c} ${p}%, transparent)`;
const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const num = (v) => (v === null || v === undefined || v === "" || !isFinite(Number(v)) ? null : Number(v));
const fmt = (n, d = 0) => (n === null ? "–" : n.toLocaleString("en-GB", { minimumFractionDigits: d, maximumFractionDigits: d }));

/* 1.383 h → "1 h 23 min", 0.75 h → "45 min", 3 h → "3 h" */
function dur(hours) {
  if (hours === null) return "–";
  const m = Math.max(0, Math.round(hours * 60));
  if (m < 60) return `${m} min`;
  return m % 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m / 60} h`;
}
/* A clock time, en-GB: "15:42". */
const clock = (d) => d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", hour12: false });
/* A status line: each part stays whole (nowrap) and the line wraps only between parts, the dot
   staying with the part before it. A part is text, or {t, e} (opens entity e), or {t, free}
   (a file name, which may break anywhere). */
function line(list) {
  return list
    .map((p) => (typeof p === "string" ? { t: p } : p))
    .filter((p) => p && p.t)
    .map((p) => `<span class="${p.free ? "f" : "p"}"${p.e ? ` data-e="${esc(p.e)}"` : ""}>${esc(p.t)}</span>`)
    .join("&nbsp;· ");
}
/* "4825h 49m 38s" → 4826 */
function hoursFrom(text) {
  const t = String(text || "");
  const hh = t.match(/(\d+)\s*h/);
  const mm = t.match(/(\d+)\s*m/);
  if (!hh && !mm) return null; // "unavailable" while the printer boots or shuts down
  return Math.round(Number(hh?.[1] || 0) + Number(mm?.[1] || 0) / 60);
}

/* Lane entities (the same in mmu-lanes-card). Each is an entity id template: {p} is the
   Moonraker prefix, {u} the MMU unit and {n} the lane's number. The defaults are Happy Hare's
   names, numbered from 0; lane_entities replaces any of them, e.g. for AFC, which names lanes
   binary_sensor.<prefix>_lane1_prep … and numbers them from 1 (first_lane: 1). This card only
   counts loaded lanes; the other keys are checked and accepted, so the MMU lanes card's block can
   be pasted as it is. */
const LANE_ENTITIES = {
  loaded: "binary_sensor.{p}_mmu_entry_{n}",
  humidity: "sensor.{p}_unit{u}_env{n}_humidity",
  temp: "sensor.{p}_unit{u}_env{n}_temp",
  fan: "sensor.{p}_unit{u}_fan{n}",
};
const laneId = (template, p, u, n) => template.replace(/\{([pun])\}/g, (_, k) => String({ p, u, n }[k]));
const shown = (v) => (typeof v === "string" ? `"${v}"` : JSON.stringify(v) ?? String(v));

/* Check first_lane and lane_entities. Returns the first lane's number and a template for every key
   (Happy Hare's for a key not given). Throws an Error that says what to fix. */
function laneSpec(config) {
  let first = 0;
  const f = config.first_lane;
  if (f !== undefined && f !== null && f !== "") {
    if (!Number.isInteger(f) || f < 0)
      throw new Error(`first_lane must be a whole number of 0 or more (Happy Hare numbers lanes from 0, AFC from 1), got ${shown(f)}`);
    first = f;
  }
  const templates = { ...LANE_ENTITIES };
  const le = config.lane_entities;
  if (le !== undefined && le !== null) {
    if (typeof le !== "object" || Array.isArray(le))
      throw new Error("lane_entities must be a map of loaded, humidity, temp and fan to an entity id template, e.g. loaded: binary_sensor.{p}_lane{n}_prep");
    for (const [k, v] of Object.entries(le)) {
      if (!Object.hasOwn(LANE_ENTITIES, k)) throw new Error(`lane_entities: unknown key "${k}" (use ${Object.keys(LANE_ENTITIES).join(", ")})`);
      if (typeof v !== "string" || !v.includes("."))
        throw new Error(`lane_entities.${k}: ${shown(v)} is not an entity id template (e.g. ${LANE_ENTITIES[k]})`);
      templates[k] = v.trim();
    }
  }
  return { first, templates };
}

const STATES = {
  off: { word: "Off", color: C.grey, icon: "mdi:printer-3d-off" },
  ready: { word: "Ready", color: C.grey, icon: "mdi:printer-3d" },
  // A printer at work is an appliance that is on: orange, like the washing machine washing or the
  // purifier running on the same dashboard (the user's choice, 20 Oct 2026; blue until 1.7).
  printing: { word: "Printing", color: C.orange, icon: "mdi:printer-3d-nozzle" },
  // A paused print waits for you: red, like an error (the user's choice, 20 Oct 2026; amber until 1.8.0).
  paused: { word: "Paused", color: C.red, icon: "mdi:pause-circle-outline" },
  complete: { word: "Complete", color: C.green, icon: "mdi:check-circle-outline" },
  cancelled: { word: "Cancelled", color: C.grey, icon: "mdi:close-circle-outline" },
  error: { word: "Error", color: C.red, icon: "mdi:alert-circle-outline" },
  // Plug on but Klipper/Moonraker not answering: booting, or shutting down before the plug cuts.
  busy: { word: "Please wait", color: C.grey, icon: "mdi:timer-sand" },
};

/* Everything the card shows. spec: the lane entities (laneSpec). */
function model(hass, cfg, spec) {
  const p = cfg.prefix || "printer";
  const st = (id) => (id ? hass.states[id] : undefined);
  const s = (key) => st(`sensor.${p}_${key}`)?.state;
  const plug = st(cfg.power_switch);
  const plugOn = !plug || plug.state === "on";
  const job = String(s("current_print_state") || "").toLowerCase();
  const printer = String(s("printer_state") || "").toLowerCase();

  let key = "ready";
  if (!plugOn) key = "off";
  else if (["error", "shutdown"].includes(printer) || job === "error") key = "error";
  else if (["printing", "paused", "complete", "cancelled"].includes(job)) key = job;
  else if (!printer || printer === "unavailable" || printer === "unknown" || printer === "startup") key = "busy";
  // Why we are waiting: the safe power-off script is running, Klipper is starting, or no answer yet.
  const off = cfg.power_off_script && cfg.power_off_script.startsWith("script.") ? st(cfg.power_off_script) : undefined;
  const busyMsg = off?.state === "on" ? "Shutting down" : printer === "startup" ? "Klipper is starting" : "Waiting for the printer";

  const msg = [s("current_display_message"), s("printer_message")].find((x) => x && !["unknown", "unavailable"].includes(x)) || "";
  const watts = num(st(cfg.power_sensor)?.state);
  // The watts are live while the circuit the power sensor measures is on: normally the printer's
  // own plug, or an upstream plug (power_sensor_switch, e.g. a strip that also feeds a dryer and a
  // screen), whose reading is worth showing even while the printer itself is off.
  const meterOn = cfg.power_sensor_switch ? st(cfg.power_sensor_switch)?.state === "on" : plugOn;
  const eta = st(`sensor.${p}_print_eta`)?.state;
  const etaDate = eta && !["unknown", "unavailable"].includes(eta) ? new Date(eta) : null;
  return {
    key,
    state: STATES[key],
    // Off: the state word already says so ("Voron · Off"), so no line under it.
    message: !plugOn ? "" : key === "busy" ? busyMsg : msg,
    plug: plug ? { on: plugOn, watts, live: meterOn && watts !== null } : null,
    file: s("filename") && !["unknown", "unavailable"].includes(s("filename")) ? s("filename") : "",
    progress: num(s("progress")),
    left: num(s("print_time_left")),
    eta: etaDate && !isNaN(etaDate) ? clock(etaDate) : "",
    layer: num(s("current_layer")),
    layers: num(s("total_layer")),
    filament: num(s("filament_used")),
    speed: num(s("print_speed")),
    today: num(st(cfg.energy_today)?.state),
    jobs: num(s("totals_jobs")),
    hours: hoursFrom(s("totals_print_time")),
    km: num(s("totals_filament_used")) === null ? null : num(s("totals_filament_used")) / 1000,
    // The job's file in the address: the camera's token only rotates every 5 minutes and Safari
    // reuses a picture it has loaded for the same address, so a new job showed the last one's.
    thumb: (() => {
      const pic = st(cfg.thumbnail || `camera.${p}_thumbnail`)?.attributes?.entity_picture;
      const f = s("filename");
      if (!pic) return "";
      return f && !["unknown", "unavailable"].includes(f) ? `${pic}${pic.includes("?") ? "&" : "?"}v=${encodeURIComponent(f)}` : pic;
    })(),
    light: lightModel(st(cfg.light), cfg.light),
    // For the compact layout: when the last job ended, chamber temperature, MMU lanes loaded.
    ended: (() => {
      const t = st(`sensor.${p}_current_print_state`)?.last_changed;
      const d = t ? new Date(t) : null;
      return d && !isNaN(d) ? clock(d) : "";
    })(),
    chamber: num(st(cfg.chamber_sensor || `sensor.${p}_heater_chamber_temperature`)?.state),
    // Counted up from the first lane while its loaded sensor exists (at most 32). This card has no
    // MMU unit option, so {u} is 0.
    lanes: (() => {
      const entries = [];
      for (let i = 0; i < 32; i++) {
        const e = hass.states[laneId(spec.templates.loaded, p, 0, spec.first + i)];
        if (!e) break;
        entries.push(e);
      }
      const known = entries.filter((e) => ["on", "off"].includes(e.state));
      return known.length ? { loaded: known.filter((e) => e.state === "on").length, total: entries.length } : null;
    })(),
  };
}

/* Compact layout: the state word, the line under it (status-line parts, see line()), and
   whether to show a progress bar. */
function compactText(m, cfg) {
  const file = { t: m.file.replace(/\.gcode$/i, ""), free: true };
  const pct = m.progress === null ? "" : ` ${Math.round(m.progress)}%`;
  const msg = { t: m.message, free: true };
  if (m.key === "printing" || m.key === "paused") {
    // The file gets its own line (it may wrap); the times stay together on the next one.
    return {
      word: `${m.state.word}${pct}`,
      line: [file],
      line2: [m.left === null ? "" : `${dur(m.left)} left`, m.eta ? `ends ${m.eta}` : ""],
      bar: true,
    };
  }
  if (m.key === "complete") return { word: m.state.word, line: [file, m.ended ? `finished ${m.ended}` : ""] };
  if (m.key === "cancelled") return { word: m.state.word, line: [file] };
  if (m.key === "off") return { word: m.state.word, line: [cfg.energy_today && m.today !== null ? `Today ${fmt(m.today, 2)} kWh` : ""] };
  if (m.key === "ready") {
    const bits = [m.chamber === null ? "" : `Chamber ${fmt(m.chamber)}°`, m.lanes ? `${m.lanes.loaded} of ${m.lanes.total} loaded` : ""].filter(Boolean);
    return { word: m.state.word, line: bits.length ? bits : [msg] };
  }
  return { word: m.state.word, line: [msg] };
}

/* Chamber light: a light / switch / input_boolean, or a 0–100 number (a Klipper output pin). */
function lightModel(s, id) {
  if (!s || ["unavailable", "unknown"].includes(s.state)) return null;
  const domain = String(id).split(".")[0];
  if (domain === "number" || domain === "input_number") {
    const v = num(s.state);
    const max = num(s.attributes?.max) || 100;
    return { on: (v || 0) > 0, level: v === null ? null : Math.round((v / max) * 100), value: v, max, numeric: true };
  }
  const b = num(s.attributes?.brightness);
  return { on: s.state === "on", level: s.state === "on" && b !== null ? Math.round((b / 255) * 100) : null, numeric: false };
}

/* Which power buttons fit the state: [key, label, icon]. Printer operations (home, pause,
   resume, cancel) are deliberately not here – they are done on the printer. Both power
   buttons are orange, like the power pill (orange means power). */
function actions(key) {
  if (key === "off") return [["poweron", "Power on", "mdi:power"]];
  if (["printing", "paused", "busy"].includes(key)) return [];
  return [["poweroff", "Power off", "mdi:power"]];
}

/* ------------------------------------------------------------------------ */
/* Confirmation dialog – same look as the other cards' dialogs              */
/* ------------------------------------------------------------------------ */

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
  /* The text sits under the title, starting on its line (8 + 42px glyph + 6px gap). No printer
     name: the dialog opens from the printer's own card. */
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

function confirmDialog({ title, icon, color, text, confirmLabel }) {
  return new Promise((resolve) => {
    const host = document.createElement("psc-confirm-dialog");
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

/* ------------------------------------------------------------------------ */

const CSS = `
  /* Icons centre their glyph with flex. As a plain block, ha-icon lays its glyph out on a text line
     and it sits 0.4–3px low (design rule: glyphs are centred on their row, measured). */
  ha-icon { display: inline-flex; align-items: center; justify-content: center; }
  ha-icon[hidden] { display: none; }
  :host { display: block; }
  /* Compact layout (overview page): one row, icon and watts centred on the whole text block
     (which may wrap to two lines and carry a progress bar). The whole card is one tap target. */
  ha-card.compact { padding: 10px; cursor: pointer; -webkit-tap-highlight-color: transparent; }
  ha-card.compact:focus-visible { outline: 2px solid var(--primary-color); outline-offset: -2px; }
  .crow { display: flex; align-items: center; gap: 10px; }
  /* A job progress bar is 8px, here as on the full card. */
  .cbar { height: 8px; border-radius: 4px; margin-top: 6px; background: rgba(var(--rgb-primary-text-color, 33,33,33), .08); overflow: hidden; }
  .cbar[hidden], .sc:empty { display: none; }
  .cbar i { display: block; height: 100%; border-radius: 4px; background: var(--c, ${C.orange}); transition: width 300ms; }
  .watts { flex: none; display: inline-flex; align-items: center; gap: 6px; height: 36px; padding: 0 14px 0 10px; border-radius: 18px;
    font-size: 13px; font-weight: 600; letter-spacing: .2px; white-space: nowrap;
    background: ${tint(C.orange, 18)}; color: color-mix(in srgb, ${C.orange} 70%, var(--primary-text-color)); }
  .watts[hidden] { display: none; }
  .watts ha-icon { --mdc-icon-size: 18px; color: ${C.orange}; }
  /* Printer off, upstream plug on: the reading stays, without the glow (glow means active). */
  .watts.off { background: rgba(var(--rgb-primary-text-color, 33,33,33), .05); color: var(--secondary-text-color); }
  .watts.off ha-icon { color: ${C.grey}; }
  /* Spacing follows Mushroom: content starts 10px from the card edge. */
  ha-card { padding: 10px; container-type: inline-size; }
  .head { display: flex; align-items: center; gap: 10px; padding: 0 0 10px; }
  .shape { flex: 0 0 36px; width: 36px; height: 36px; border-radius: 50%; display: flex; align-items: center; justify-content: center; }
  .shape ha-icon { --mdc-icon-size: 24px; }
  /* The state circle opens the printer's more-info, like the vacuum's (a tinted circle = tap target). */
  .head .shape { cursor: pointer; -webkit-tap-highlight-color: transparent; }
  .txt { flex: 1; min-width: 0; }
  /* Text is never cut off: a line too long for its box wraps instead. "Name · State" breaks only
     before the state word, the dot staying with the name. */
  .nm { font-size: 14px; line-height: 20px; font-weight: 500; letter-spacing: .1px; color: var(--primary-text-color); overflow-wrap: break-word; }
  .nm .st { font-weight: 400; color: var(--secondary-text-color); }
  .nm .w { white-space: nowrap; }
  /* Status lines wrap only between their parts ("1 h 23 min left" stays whole); a file name or a
     message may break anywhere. */
  .sc { font-size: 12px; line-height: 16px; letter-spacing: .4px; color: var(--secondary-text-color); overflow-wrap: anywhere; }
  .p { white-space: nowrap; }
  .f { overflow-wrap: anywhere; }
  .pill { flex: none; display: inline-flex; align-items: stretch; height: 36px; border-radius: 18px;
    font-size: 13px; font-weight: 600; letter-spacing: .2px; white-space: nowrap;
    background: rgba(var(--rgb-primary-text-color, 33,33,33), .05); color: var(--secondary-text-color); }
  .pill button { all: unset; box-sizing: border-box; display: inline-flex; align-items: center; gap: 6px; cursor: pointer;
    -webkit-tap-highlight-color: transparent; }
  .pill .tog { padding: 0 12px 0 10px; }
  .pill .w { padding: 0 14px 0 10px; border-left: 1px solid color-mix(in srgb, currentColor 25%, transparent); }
  .pill[hidden], .pill button[hidden], .pill ha-icon[hidden] { display: none; }
  .pill .tog:has(+ .w[hidden]) { padding-right: 14px; }
  /* Watts only (printer off, upstream plug on): no toggle, so no divider; the plug glyph leads. */
  .pill .tog[hidden] + .w { border-left: none; }
  .pill ha-icon { --mdc-icon-size: 18px; color: ${C.grey}; }
  .pill.on { background: ${tint(C.orange, 18)}; color: color-mix(in srgb, ${C.orange} 70%, var(--primary-text-color)); }
  .pill.on ha-icon { color: ${C.orange}; }
  [data-e] { cursor: pointer; }
  .jt [data-e], .txt [data-e] { border-radius: 4px; -webkit-tap-highlight-color: transparent; }
  /* The stats are split by straight 1px dividers (like the maintenance numbers): no radius on the
     cells, or their left borders curve. */
  .stats [data-e] { -webkit-tap-highlight-color: transparent; }
  [data-e]:active { filter: brightness(.85); }
  .job { display: flex; gap: 10px; margin: 0 0 10px; }
  .thumb { flex: 0 0 64px; height: 64px; border-radius: 10px; background: rgba(var(--rgb-primary-text-color, 33,33,33), .05);
    display: flex; align-items: center; justify-content: center; overflow: hidden; }
  .thumb img { width: 100%; height: 100%; object-fit: contain; }
  .thumb ha-icon { --mdc-icon-size: 30px; color: ${C.grey}; }
  .jt { flex: 1; min-width: 0; }
  /* "62%" and the times beside it; on a narrow card the times move under it rather than being cut. */
  .pct { display: flex; flex-wrap: wrap; align-items: baseline; column-gap: 8px; font-size: 20px; line-height: 26px; font-weight: 600;
    color: var(--primary-text-color); }
  .pct .when { min-width: 0; font-size: 12px; line-height: 16px; font-weight: 400; letter-spacing: .4px; color: var(--secondary-text-color); }
  .pbar { height: 8px; border-radius: 4px; background: rgba(var(--rgb-primary-text-color, 33,33,33), .08); margin: 4px 0 6px; overflow: hidden; }
  .pbar i { display: block; height: 100%; border-radius: 4px; transition: width 400ms; }
  .camera { margin: 0 0 10px; border-radius: 10px; overflow: hidden; }
  .camera:empty { display: none; }
  .stats { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); margin: 0 0 10px; text-align: center; }
  .stats > button { all: unset; box-sizing: border-box; display: grid; min-width: 0; cursor: pointer; text-align: center;
    border-left: 1px solid var(--divider-color, rgba(0,0,0,.12)); -webkit-tap-highlight-color: transparent; }
  .stats > button:first-child { border-left: none; }
  .stats b { font-size: 14px; line-height: 20px; font-weight: 500; color: var(--primary-text-color); white-space: nowrap; }
  .stats span { font-size: 11px; line-height: 14px; letter-spacing: .4px; color: var(--secondary-text-color); overflow-wrap: break-word; padding: 0 4px; }
  /* Button row: equal widths while every label fits, a longer label takes what it needs, and only
     if the row can't hold them all does one wrap. */
  .acts { display: flex; flex-wrap: wrap; gap: 8px; }
  .acts:empty { display: none; }
  /* Primary pills: 36px, the height of the icon circle (one size for every main action). */
  .act { all: unset; box-sizing: border-box; flex: 1 1 0; min-width: max-content; height: 36px; border-radius: 18px; padding: 0 14px 0 10px;
    cursor: pointer; display: flex; align-items: center; justify-content: center; gap: 6px; white-space: nowrap;
    font-size: 13px; font-weight: 600; letter-spacing: .2px; color: var(--primary-text-color);
    background: rgba(var(--rgb-primary-text-color, 33,33,33), .05); -webkit-tap-highlight-color: transparent; }
  .act ha-icon { --mdc-icon-size: 18px; color: ${C.grey}; }
  /* Power on and Power off: orange, like the power pill (orange means power). */
  .act.poweroff ha-icon, .act.poweron ha-icon { color: ${C.orange}; }
  /* Chamber light: glows while on, like a lit room on the lights card. */
  .act.light.on { background: ${tint(C.orange, 18)}; color: color-mix(in srgb, ${C.orange} 70%, var(--primary-text-color)); }
  .act.light.on ha-icon { color: ${C.orange}; }
  .act .lvl { font-weight: 400; opacity: .8; }
  .pill button:active, .act:active, .head .shape:active, .stats > button:active { filter: brightness(.92); }
  .pill button:focus-visible, .act:focus-visible, [data-e]:focus-visible { outline: 2px solid var(--primary-color); outline-offset: 1px; }
`;

/* Ink alignment (design rule): every line of a text block starts on the title's vertical line,
   measured on ink rather than boxes. A reading icon's glyph has its own side bearing inside its
   box (the thermometer 4px, the water drop 3.5px) and so does a leading "1"; each gets the
   margin that puts its ink under the title's first letter. The margin depends only on the glyph,
   not on where it sits, so it holds when a line wraps. */
const INK = { ctx: undefined, units: new Map() };
const inkCtx = () => {
  if (INK.ctx === undefined)
    INK.ctx = /jsdom/i.test(navigator.userAgent) ? null : document.createElement("canvas").getContext("2d");
  return INK.ctx;
};
const inkVisible = (el) => !el.hidden && getComputedStyle(el).display !== "none";
// The first thing drawn in el: a text node or an ha-icon.
function inkLead(el) {
  for (const n of el.childNodes) {
    if (n.nodeType === 3) {
      if (n.textContent.trim()) return { text: n };
    } else if (n.nodeType === 1 && inkVisible(n)) {
      if (n.localName === "ha-icon") return { icon: n };
      const r = inkLead(n);
      if (r) return r;
    }
  }
  return null;
}
// Left side bearing (px) of a text node's first character, in its own font.
function inkText(node) {
  const ctx = inkCtx();
  if (!ctx) return null;
  const cs = getComputedStyle(node.parentElement);
  ctx.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
  return -ctx.measureText(node.textContent.trim()[0]).actualBoundingBoxLeft;
}
// Left side bearing (px) of an icon's glyph; null until the icon has loaded.
function inkIcon(hi) {
  const svg = hi.shadowRoot?.querySelector("ha-svg-icon")?.shadowRoot?.querySelector("svg");
  if (!svg) return null;
  const name = hi.getAttribute("icon") || "";
  let u = INK.units.get(name);
  if (u === undefined) {
    let b;
    try {
      b = (svg.querySelector("g") || svg).getBBox();
    } catch (e) {
      return null;
    }
    if (!b.width) return null;
    u = b.x / (svg.viewBox?.baseVal?.width || 24);
    if (name) INK.units.set(name, u);
  }
  return u * (parseFloat(getComputedStyle(svg).width) || 0);
}
const inkSet = (el, px) => {
  const v = Math.abs(px) > 0.2 ? `${px.toFixed(2)}px` : "";
  if (el.style.marginLeft !== v) el.style.marginLeft = v;
};
// Align every block (title line first, then its lines); false while an icon is still loading.
function inkAlign(blocks) {
  let done = true;
  for (const b of blocks) {
    const lines = [...b.children].filter(inkVisible);
    const t = lines.length > 1 ? inkLead(lines[0]) : null;
    if (!t || !t.text) continue;
    const ref = inkText(t.text);
    if (ref === null) return true; // no canvas (tests): leave the layout alone
    for (const line of lines.slice(1)) {
      for (const hi of line.querySelectorAll(".v > ha-icon")) {
        const l = inkIcon(hi);
        if (l === null) done = false;
        else inkSet(hi, ref - l);
      }
      const lead = inkLead(line);
      if (lead && lead.text) inkSet(line, ref - inkText(lead.text));
    }
  }
  return done;
}
// Re-align after a render, once per frame; retries while icons load, then calls after().
function inkSchedule(host, selector, after) {
  if (host._inkQueued) return;
  host._inkQueued = true;
  requestAnimationFrame(() => {
    host._inkQueued = false;
    const root = host.shadowRoot;
    if (!root) return;
    const done = inkAlign(root.querySelectorAll(selector));
    if (after) after();
    host._inkTries = done ? 0 : (host._inkTries || 0) + 1;
    if (!done && host._inkTries < 20) setTimeout(() => inkSchedule(host, selector, after), 150);
  });
}

class PrinterStatusCard extends HTMLElement {
  static getStubConfig() {
    return { name: "Printer", prefix: "printer" };
  }

  static getConfigForm() {
    return {
      schema: [
        { type: "grid", name: "", schema: [
          { name: "name", selector: { text: {} } },
          { name: "prefix", required: true, selector: { text: {} } },
        ] },
        { type: "grid", name: "", schema: [
          { name: "layout", selector: { select: { mode: "dropdown", options: [
            { value: "full", label: "Full (job, camera, buttons)" }, { value: "compact", label: "Compact (one row for an overview)" }] } } },
          { name: "navigation_path", selector: { text: {} } },
          { name: "first_lane", selector: { number: { min: 0, step: 1, mode: "box" } } },
        ] },
        { name: "lane_entities", selector: { object: {} } },
        { name: "power_switch", selector: { entity: { domain: ["switch", "input_boolean"] } } },
        { type: "grid", name: "", schema: [
          { name: "power_sensor", selector: { entity: { domain: "sensor", device_class: "power" } } },
          { name: "energy_today", selector: { entity: { domain: "sensor", device_class: "energy" } } },
        ] },
        { name: "power_sensor_switch", selector: { entity: { domain: ["switch", "input_boolean"] } } },
        { name: "power_off_script", selector: { entity: { domain: ["script", "button"] } } },
        { type: "grid", name: "", schema: [
          { name: "light", selector: { entity: { domain: ["light", "switch", "input_boolean", "number", "input_number"] } } },
          { name: "light_name", selector: { text: {} } },
          { name: "light_off_name", selector: { text: {} } },
        ] },
        { name: "camera_card", selector: { object: {} } },
        { name: "camera_entity", selector: { entity: { domain: "camera" } } },
      ],
      computeLabel: (s) =>
        ({
          name: "Name",
          prefix: "Moonraker prefix (e.g. voron)",
          layout: "Layout",
          navigation_path: "Compact: tap opens (e.g. /lovelace/voron)",
          first_lane: "Compact: first lane number (default 0)",
          lane_entities: "Compact: lane entities (default: Happy Hare's)",
          power_switch: "Power plug",
          power_sensor: "Power (W)",
          power_sensor_switch: "Plug the power sensor measures (if upstream)",
          energy_today: "Energy today (kWh)",
          power_off_script: "Safe power-off script",
          camera_card: "Camera card (YAML)",
          camera_entity: "Camera to check (default: from the camera card)",
          light: "Chamber light",
          light_name: "Light button label",
          light_off_name: "Light button label while off",
        })[s.name] ?? s.name,
      computeHelper: (s) =>
        ({
          prefix: "Finds sensor.<prefix>_current_print_state, _printer_state, _progress, _filename …",
          first_lane: "For \"4 of 8 loaded\": Happy Hare numbers lanes from 0, AFC from 1.",
          lane_entities:
            "For \"4 of 8 loaded\": the loaded sensor per lane, with {p} for the prefix and {n} for the lane number, e.g. loaded: binary_sensor.{p}_lane{n}_prep " +
            "(default binary_sensor.{p}_mmu_entry_{n}). humidity, temp and fan are accepted too, so the MMU lanes card's block can be pasted as it is.",
          camera_card: "Any card, shown inside this one, e.g. type: custom:frigate-card with your printer camera.",
          power_sensor_switch: "When the watts come from an upstream plug that also feeds other things (e.g. a strip), the watts show whenever it is on – even with the printer off. Default: the power plug.",
        })[s.name],
    };
  }

  setConfig(config) {
    if (!config?.prefix) throw new Error("Set the Moonraker prefix (e.g. voron)");
    const spec = laneSpec(config);
    this._config = { ...config };
    this._spec = spec;
    this._built = false;
    this._cameraEl = null;
    if (this._hass) this._render();
  }

  set hass(hass) {
    this._hass = hass;
    this._render();
    if (this._cameraEl) this._cameraEl.hass = hass;
  }

  getCardSize() {
    return 6;
  }

  getGridOptions() {
    return { columns: "full", rows: "auto" };
  }

  _buildCompact() {
    const root = this.shadowRoot || this.attachShadow({ mode: "open" });
    root.innerHTML = `<style>${CSS}</style><ha-card class="compact" role="button" tabindex="0">
      <div class="crow"><div class="shape"><ha-icon></ha-icon></div>
        <div class="txt"><div class="nm"></div><div class="sc"></div><div class="sc sc2"></div><div class="cbar" hidden><i></i></div></div>
        <span class="watts" hidden><ha-icon icon="mdi:power-plug"></ha-icon><span></span></span></div></ha-card>`;
    const card = root.querySelector("ha-card");
    const go = () => {
      const path = this._config.navigation_path;
      if (path) {
        history.pushState(null, "", path);
        this.dispatchEvent(new CustomEvent("location-changed", { detail: { replace: false }, bubbles: true, composed: true }));
      } else {
        this.dispatchEvent(new CustomEvent("hass-more-info", { detail: { entityId: `sensor.${this._config.prefix}_current_print_state` }, bubbles: true, composed: true }));
      }
    };
    card.addEventListener("click", go);
    card.addEventListener("keydown", (e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), go()));
    this._built = true;
  }

  _renderCompact(m) {
    const root = this.shadowRoot;
    const set = (sel, v, html = false) => {
      const n = root.querySelector(sel);
      if (n && (html ? n._h !== v : n.textContent !== v)) html ? ((n.innerHTML = v), (n._h = v)) : (n.textContent = v);
    };
    const shape = root.querySelector(".shape");
    shape.style.background = tint(m.state.color, 20);
    const ic = shape.querySelector("ha-icon");
    if (ic.getAttribute("icon") !== m.state.icon) ic.setAttribute("icon", m.state.icon);
    ic.style.color = m.state.color;
    const t = compactText(m, this._config);
    set(".nm", `${esc(this._config.name || "Printer")}<span class="st">&nbsp;· <span class="w">${esc(t.word)}</span></span>`, true);
    set(".sc:not(.sc2)", line(t.line), true);
    set(".sc2", line(t.line2 || []), true);
    const bar = root.querySelector(".cbar");
    bar.hidden = !t.bar;
    if (t.bar) {
      const w = `${Math.max(0, Math.min(100, m.progress || 0))}%`;
      if (bar.firstElementChild.style.width !== w) bar.firstElementChild.style.width = w;
      bar.style.setProperty("--c", m.state.color);
    }
    const watts = root.querySelector(".watts");
    const showW = !!m.plug?.live;
    watts.hidden = !showW;
    watts.classList.toggle("off", !m.plug?.on);
    if (showW) set(".watts span", `${fmt(m.plug.watts)} W`);
  }

  _build() {
    if (this._config.layout === "compact") return this._buildCompact();
    const root = this.shadowRoot || this.attachShadow({ mode: "open" });
    const stateId = `sensor.${esc(this._config.prefix)}_current_print_state`;
    root.innerHTML = `<style>${CSS}</style><ha-card>
      <div class="head"><div class="shape" data-e="${stateId}" role="button" tabindex="0" aria-label="Printer details"><ha-icon></ha-icon></div>
        <div class="txt" data-e="${stateId}" role="button" tabindex="0"><div class="nm"></div><div class="sc msg"></div></div>
        ${this._config.power_switch ? `<div class="pill"><button class="tog"><ha-icon icon="mdi:power-plug"></ha-icon><span></span></button><button class="w"${this._config.power_sensor ? ` data-e="${esc(this._config.power_sensor)}"` : ""}><ha-icon icon="mdi:power-plug" hidden></ha-icon><span></span></button></div>` : ""}</div>
      <div class="job"><div class="thumb" data-e="${esc(this._config.thumbnail || `camera.${this._config.prefix}_thumbnail`)}"><ha-icon icon="mdi:cube-outline"></ha-icon></div>
        <div class="jt"><div class="pct"></div><div class="pbar"><i></i></div><div class="sc l1"></div><div class="sc l2"></div></div></div>
      <div class="camera"></div>
      <div class="stats"></div>
      <div class="acts"></div></ha-card>`;
    root.querySelector(".pill .tog")?.addEventListener("click", () => this._togglePlug());
    // Any value opens its own entity.
    const card = root.querySelector("ha-card");
    const open = (e) => {
      const v = e.target.closest("[data-e]");
      if (v) this.dispatchEvent(new CustomEvent("hass-more-info", { detail: { entityId: v.dataset.e }, bubbles: true, composed: true }));
    };
    card.addEventListener("click", open);
    card.addEventListener("keydown", (e) => {
      if ((e.key === "Enter" || e.key === " ") && e.target.matches?.(".txt, .shape")) {
        e.preventDefault();
        open(e);
      }
    });
    this._built = true;
    this._actKeys = null;
    this._cameraEl = null;
  }

  /* The camera card is shown only while there is something to show: the printer is reachable
     (plug on and Moonraker's printer_state not unavailable) and the camera actually serves a
     picture. The camera entity's own state can't tell (it stays "idle" with the printer off),
     so the card asks Home Assistant for a still image: OK → show; error → hide. It re-checks
     every 15 s while hidden and every 60 s while shown. */
  _cameraEntity() {
    const c = this._config.camera_card || {};
    return this._config.camera_entity || c.camera_entity || c.entity || c.cameras?.[0]?.camera_entity || "";
  }

  _syncCamera(up) {
    if (!this._config.camera_card) return;
    if (!up) {
      this._feedOk = false;
      clearTimeout(this._probeTimer);
      this._probeTimer = null;
    } else if (!this._probeTimer && !this._probing) {
      this._probe();
    }
    const show = up && this._feedOk;
    if (show && !this._cameraEl && !this._cameraPending) this._mountCamera();
    if (!show && (this._cameraEl || this._cameraPending)) {
      this._cameraGen = (this._cameraGen || 0) + 1; // drop a mount still in flight
      this._cameraPending = false;
      this._cameraEl = null;
      this.shadowRoot.querySelector(".camera").replaceChildren();
    }
  }

  async _probe() {
    clearTimeout(this._probeTimer);
    this._probeTimer = null;
    this._probing = true;
    let ok = false;
    const id = this._cameraEntity();
    try {
      if (!id || typeof this._hass?.fetchWithAuth !== "function") ok = true; // nothing to test: trust the printer state
      else {
        const r = await this._hass.fetchWithAuth(`/api/camera_proxy/${id}?width=64&_=${Date.now()}`);
        ok = !!r && r.ok && String(r.headers?.get?.("content-type") || "image").startsWith("image");
      }
    } catch (e) {
      ok = false;
    }
    if (!this.isConnected || !this._printerUp) {
      this._probing = false;
      return;
    }
    this._feedOk = ok;
    // Schedule the next check before re-syncing, so the sync never starts a second probe.
    this._probeTimer = setTimeout(() => this._probe(), ok ? 60000 : 15000);
    this._probing = false;
    this._syncCamera(true);
  }

  disconnectedCallback() {
    clearTimeout(this._probeTimer);
    this._probeTimer = null;
  }

  async _mountCamera() {
    const cfg = this._config.camera_card;
    if (!cfg) return;
    const gen = (this._cameraGen = (this._cameraGen || 0) + 1);
    this._cameraPending = true;
    try {
      const helpers = await window.loadCardHelpers?.();
      if (!helpers || gen !== this._cameraGen) return;
      const el = helpers.createCardElement(cfg);
      el.hass = this._hass;
      this._cameraEl = el;
      this.shadowRoot.querySelector(".camera").replaceChildren(el);
    } catch (e) {
      /* camera card not available – the rest of the card works without it */
    } finally {
      if (gen === this._cameraGen) this._cameraPending = false;
    }
  }

  _render() {
    inkSchedule(this, ".txt, .jt");
    if (!this._config || !this._hass) return;
    if (!this._built) this._build();
    const root = this.shadowRoot;
    const m = model(this._hass, this._config, this._spec);
    this._m = m;
    if (this._config.layout === "compact") return this._renderCompact(m);
    const set = (sel, v, html = false) => {
      const n = root.querySelector(sel);
      if (!n) return;
      if (html ? n._h !== v : n.textContent !== v) html ? ((n.innerHTML = v), (n._h = v)) : (n.textContent = v);
    };

    const shape = root.querySelector(".shape");
    shape.style.background = tint(m.state.color, 20);
    const ic = shape.querySelector("ha-icon");
    if (ic.getAttribute("icon") !== m.state.icon) ic.setAttribute("icon", m.state.icon);
    ic.style.color = m.state.color;
    // Name · state; on a narrow card the state word wraps whole, the dot staying with the name.
    set(".nm", `${esc(this._config.name || "Printer")}<span class="st">&nbsp;· <span class="w">${esc(m.state.word)}</span></span>`, true);
    const active = ["printing", "paused", "complete", "cancelled"].includes(m.key) && m.file;
    set(".msg", active ? m.file : m.message);

    const pill = root.querySelector(".pill");
    if (pill && m.plug) {
      // The toggle only while the plug is on (when it is off the Power on button below takes over);
      // the watts whenever they are live – with an upstream power_sensor_switch, also while the
      // printer is off, then on their own and without the glow.
      const tog = pill.querySelector(".tog");
      const w = pill.querySelector(".w");
      pill.hidden = !m.plug.on && !m.plug.live;
      pill.classList.toggle("on", m.plug.on);
      if (tog.hidden !== !m.plug.on) tog.hidden = !m.plug.on;
      if (w.hidden !== !m.plug.live) w.hidden = !m.plug.live;
      const wIcon = w.querySelector("ha-icon");
      if (wIcon.hidden !== m.plug.on) wIcon.hidden = m.plug.on;
      set(".pill .tog span", m.plug.on ? "On" : "Off");
      set(".pill .w span", m.plug.live ? `${fmt(m.plug.watts)} W` : "");
      tog.setAttribute("aria-pressed", String(m.plug.on));
    }

    // Current job (printing, paused, or the last one that finished).
    const job = root.querySelector(".job");
    job.style.display = active ? "" : "none";
    if (active) {
      const pct = m.progress === null ? 0 : Math.max(0, Math.min(100, m.progress));
      const p = this._config.prefix;
      const e = (key, t) => ({ t, e: `sensor.${p}_${key}` });
      // "1 h 23 min left · ends 15:42" while it runs ("ends", so a time is never read as done);
      // the state word once it has finished.
      const when =
        m.key === "complete" || m.key === "cancelled"
          ? [m.state.word]
          : [e("print_time_left", `${dur(m.left)} left`), m.eta ? e("print_eta", `ends ${m.eta}`) : ""];
      set(".pct", `${line([e("progress", `${fmt(pct)}%`)])}<span class="when">${line(when)}</span>`, true);
      const bar = root.querySelector(".pbar i");
      bar.style.width = `${pct}%`;
      bar.style.background = m.state.color;
      set(".l1", line([m.layers ? e("current_layer", `Layer ${fmt(m.layer)} / ${fmt(m.layers)}`) : "", m.filament !== null ? e("filament_used", `${fmt(m.filament, 1)} m filament`) : ""]), true);
      set(".l2", m.key === "printing" && m.speed !== null ? line([e("print_speed", `${fmt(m.speed)} mm/s`)]) : "", true);
      const thumb = root.querySelector(".thumb");
      if (m.thumb && thumb.dataset.src !== m.thumb) {
        thumb.dataset.src = m.thumb;
        thumb.innerHTML = `<img alt="" src="${esc(m.thumb)}">`;
        thumb.querySelector("img").addEventListener("error", () => (thumb.innerHTML = `<ha-icon icon="mdi:cube-outline"></ha-icon>`));
      }
    }

    // Idle: today's energy and lifetime totals.
    const stats = root.querySelector(".stats");
    stats.style.display = active ? "none" : "";
    if (!active) {
      const cells = [];
      const p = this._config.prefix;
      if (this._config.energy_today) cells.push([m.today === null ? "–" : `${fmt(m.today, 2)} kWh`, "Today", this._config.energy_today]);
      cells.push(
        [fmt(m.jobs), "Prints", `sensor.${p}_totals_jobs`],
        [m.hours === null ? "–" : `${fmt(m.hours)} h`, "Printed", `sensor.${p}_totals_print_time`],
        [m.km === null ? "–" : `${fmt(m.km, 1)} km`, "Filament", `sensor.${p}_totals_filament_used`],
      );
      stats.style.gridTemplateColumns = `repeat(${cells.length}, minmax(0, 1fr))`;
      set(".stats", cells.map(([b, s, id]) => `<button data-e="${esc(id)}"><b>${esc(b)}</b><span>${esc(s)}</span></button>`).join(""), true);
    }

    // Buttons for this state (rebuilt only when the set changes, so taps are never lost).
    // Printer reachable: plug on and Moonraker answering (printer_state not unavailable/unknown).
    const ps = String(this._hass.states[`sensor.${this._config.prefix}_printer_state`]?.state || "unavailable");
    this._printerUp = m.key !== "off" && !["unavailable", "unknown"].includes(ps);
    this._syncCamera(this._printerUp);
    const acts = actions(m.key).filter(([k]) => (k !== "poweroff" || this._config.power_off_script) && (k !== "poweron" || this._config.power_switch));
    if (m.light) acts.push(["light", "", ""]);
    const keys = acts.map((a) => a[0]).join();
    if (keys !== this._actKeys) {
      const box = root.querySelector(".acts");
      box.innerHTML = acts
        .map(([k, label, icon]) =>
          k === "light"
            ? `<button class="act light" data-k="light"><ha-icon></ha-icon><span class="lbl"></span></button>`
            : `<button class="act ${k}" data-k="${k}"><ha-icon icon="${icon}"></ha-icon>${esc(label)}</button>`,
        )
        .join("");
      box.querySelectorAll(".act").forEach((b) => (b.dataset.k === "light" ? this._bindLight(b) : b.addEventListener("click", () => this._action(b.dataset.k))));
      this._actKeys = keys;
    }

    // Chamber light: state, icon and label update in place.
    const lb = root.querySelector(".act.light");
    if (lb && m.light) {
      if (m.light.on && m.light.numeric && m.light.value > 0) this._lastLight = m.light.value;
      lb.classList.toggle("on", m.light.on);
      lb.setAttribute("aria-pressed", String(m.light.on));
      const icon = m.light.on ? "mdi:led-strip-variant" : "mdi:led-strip-variant-off";
      const ic = lb.querySelector("ha-icon");
      if (ic.getAttribute("icon") !== icon) ic.setAttribute("icon", icon);
      // The state in words, not only the glow: "Light 40%" while on, "Light off" while off.
      const name = this._config.light_name || "Light";
      const lvl = m.light.on && m.light.level !== null && m.light.level < 100 ? ` <span class="lvl">${m.light.level}%</span>` : "";
      set(".act.light .lbl", m.light.on ? `${esc(name)}${lvl}` : esc(this._config.light_off_name || `${name} off`), true);
    }
  }

  /* Tap toggles the light at once (no confirmation – it is harmless); hold opens its more-info. */
  _bindLight(b) {
    let timer = null;
    let held = false;
    const cancel = () => {
      clearTimeout(timer);
      timer = null;
    };
    b.addEventListener("pointerdown", (e) => {
      if (e.button !== undefined && e.button !== 0) return;
      held = false;
      cancel();
      timer = setTimeout(() => {
        timer = null;
        held = true;
        this.dispatchEvent(new CustomEvent("hass-more-info", { detail: { entityId: this._config.light }, bubbles: true, composed: true }));
      }, 500);
    });
    ["pointerup", "pointercancel", "pointerleave"].forEach((t) => b.addEventListener(t, cancel));
    b.addEventListener("contextmenu", (e) => e.preventDefault());
    b.addEventListener("touchend", (e) => held && e.preventDefault());
    b.addEventListener("click", () => {
      if (held) {
        held = false;
        return;
      }
      this._toggleLight();
    });
  }

  _toggleLight() {
    const id = this._config.light;
    const l = this._m?.light;
    if (!id || !l) return;
    const [domain] = id.split(".");
    const what = `turn ${l.on ? "off" : "on"} ${this._hass.states[id]?.attributes?.friendly_name || "the light"}`;
    if (l.numeric) {
      // A Klipper output pin: off is 0; on goes back to the last level seen, or light_on (default: full).
      const on = this._lastLight || num(this._config.light_on) || l.max;
      return this._call(domain, "set_value", { entity_id: id, value: l.on ? 0 : on }, what);
    }
    const svc = domain === "light" || domain === "switch" || domain === "input_boolean" ? domain : "homeassistant";
    return this._call(svc, l.on ? "turn_off" : "turn_on", { entity_id: id }, what);
  }

  /* Power on / Power off: orange both ways, like the power pill and the buttons. The dialog
     opens from the printer's own card, so it doesn't name the printer again. */
  async _action(k) {
    const name = this._config.name || "the printer";
    if (k === "poweron") {
      const ok = await confirmDialog({
        title: "Power on", icon: "mdi:power", color: C.orange,
        text: "The plug turns on and the printer starts up.", confirmLabel: "Power on",
      });
      if (!ok) return;
      const id = this._config.power_switch;
      const [domain] = id.split(".");
      return this._call(domain === "input_boolean" ? "input_boolean" : "switch", "turn_on", { entity_id: id }, `power on ${name}`);
    }
    if (k === "poweroff") {
      const ok = await confirmDialog({
        title: "Power off", icon: "mdi:power", color: C.orange,
        text: "The printer shuts down safely, then its plug turns off.", confirmLabel: "Power off",
      });
      if (ok) {
        const id = this._config.power_off_script;
        const [domain] = id.split(".");
        domain === "button"
          ? this._call("button", "press", { entity_id: id }, `power off ${name}`)
          : this._call("script", "turn_on", { entity_id: id }, `power off ${name}`);
      }
    }
  }

  /* Plug pill (shown only while on): off asks first – orange like the pill, red only while a
     print is running, because cutting the power would end it. */
  async _togglePlug() {
    const id = this._config.power_switch;
    const on = this._m?.plug?.on;
    const [domain] = id.split(".");
    if (!on) return this._action("poweron");
    const busy = ["printing", "paused"].includes(this._m.key);
    const ok = await confirmDialog({
      title: "Turn the plug off", icon: "mdi:power-plug-off", color: busy ? C.red : C.orange,
      text: busy
        ? "This ends the current print. The power goes at once, without a shutdown."
        : `The power goes at once, without a shutdown.${this._config.power_off_script ? " Power off shuts the printer down safely first." : ""}`,
      confirmLabel: "Turn off",
    });
    const plug = this._hass.states[id]?.attributes?.friendly_name || "the plug";
    if (ok) this._call(domain === "input_boolean" ? "input_boolean" : "switch", "turn_off", { entity_id: id }, `turn off ${plug}`);
  }

  /* HA's own message when it has one, else "Couldn't <what you tried>." – never an entity id. */
  async _call(domain, service, data, what = "do that") {
    try {
      await this._hass.callService(domain, service, data);
    } catch (err) {
      this.dispatchEvent(new CustomEvent("hass-notification", { detail: { message: err?.message || `Couldn't ${what}.` }, bubbles: true, composed: true }));
    }
  }
}

async function registerPrinterStatusCard() {
  await window.customElements.whenDefined("home-assistant");
  const registry = window.customElements;
  if (registry.get(PSC_TAG)) return;
  registry.define(PSC_TAG, PrinterStatusCard);
  window.customCards = window.customCards || [];
  window.customCards.push({
    type: PSC_TAG,
    name: "Printer status",
    description: "Klipper / Moonraker printer: state, power, current job or totals, camera and controls.",
  });
  console.info(`%c PRINTER-STATUS-CARD %c ${PSC_VERSION} `, "background:#2196f3;color:#fff", "");
}

registerPrinterStatusCard();
})();

/* ===== printer-temps-card 1.3.0 ===== */
(() => {
/*
 * Printer temperatures card – https://github.com/igiannakas/homeassistant-custom-cards
 *
 * Heaters (temperature, target, heater power – the tile glows while heating), other
 * temperature readings, and the fans (blue while running), for a Klipper / Moonraker
 * printer. The summary ("Heating", "At temperature", "All heaters off") sits under the
 * title. Sensors are found from the Moonraker prefix; every list can be overridden. Tap
 * any value (temperature, target, power, fan) for its own more-info. Names wrap, never cut.
 * See cards/printer-temps-card/README.md for every option.
 */

const PTC_VERSION = "1.3.0";
const PTC_TAG = "printer-temps-card";

const C = {
  grey: "var(--grey-color, #9e9e9e)",
  orange: "var(--orange-color, #ff9800)",
  teal: "var(--teal-color, #009688)",
};
const tint = (c, p) => `color-mix(in srgb, ${c} ${p}%, transparent)`;
const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const num = (v) => (v === null || v === undefined || v === "" || !isFinite(Number(v)) ? null : Number(v));

/* Moonraker names: sensor.<p>_<heater>_temperature, number.<p>_<heater>_target, sensor.<p>_<heater>_power. */
const DEFAULT_HEATERS = [
  { name: "Nozzle", heater: "extruder", icon: "mdi:printer-3d-nozzle-heat" },
  { name: "Bed", heater: "bed", icon: "mdi:radiator" },
  { name: "Chamber", heater: "heater_chamber", icon: "mdi:heat-wave" },
];
const DEFAULT_READINGS = [
  { name: "Build plate", sensor: "buildplate_temp", icon: "mdi:layers-outline" },
  { name: "Stepper body", sensor: "stepper_body_temp", icon: "mdi:engine-outline" },
  { name: "Toolhead board", sensor: "toolhead_board_temp", icon: "mdi:chip" },
];
const DEFAULT_FANS = [
  { name: "Part", entity: "number.{p}_fan_speed", icon: "mdi:fan" },
  { name: "Hotend", entity: "sensor.{p}_hotend_fan", icon: "mdi:fan" },
  { name: "Exhaust", entity: "sensor.{p}_exhaust_fan", icon: "mdi:fan-chevron-up" },
];

function heaters(hass, cfg) {
  const p = cfg.prefix;
  return (cfg.heaters || DEFAULT_HEATERS).map((h) => {
    const temp = h.temperature || `sensor.${p}_${h.heater}_temperature`;
    const target = h.target || `number.${p}_${h.heater}_target`;
    const power = h.power || `sensor.${p}_${h.heater}_power`;
    const t = num(hass.states[temp]?.state);
    const tg = num(hass.states[target]?.state);
    const pw = num(hass.states[power]?.state);
    const on = tg !== null && tg > 0;
    return { kind: "heater", name: h.name, icon: h.icon || "mdi:thermometer", entity: temp, target, power, t, tg, pw, on, missing: !hass.states[temp] };
  });
}

function readings(hass, cfg) {
  return (cfg.readings || DEFAULT_READINGS)
    .map((r) => {
      const id = r.entity || `sensor.${cfg.prefix}_${r.sensor}`;
      return { kind: "reading", name: r.name, icon: r.icon || "mdi:thermometer", entity: id, t: num(hass.states[id]?.state), missing: !hass.states[id] };
    })
    .filter((r) => !r.missing);
}

function fans(hass, cfg) {
  return (cfg.fans || DEFAULT_FANS)
    .map((f) => {
      const id = String(f.entity).replace("{p}", cfg.prefix);
      return { name: f.name, icon: f.icon || "mdi:fan", entity: id, v: num(hass.states[id]?.state), missing: !hass.states[id] };
    })
    .filter((f) => !f.missing);
}

const CSS = `
  /* Icons centre their glyph with flex. As a plain block, ha-icon lays its glyph out on a text line
     and it sits 0.4–3px low (design rule: glyphs are centred on their row, measured). */
  ha-icon { display: inline-flex; align-items: center; justify-content: center; }
  ha-icon[hidden] { display: none; }
  :host { display: block; }
  ha-card { padding: 10px; }
  /* Spacing follows Mushroom: everything inside the card starts 10px from its edge (card padding).
     Two-line label row, the same on every card: a 24px icon in a 36px slot (where the glyph of a
     Mushroom icon sits), the 14px / 500 title at edge + 46 and the 12px summary under it on the
     same vertical line (ink-aligned, free to wrap). The icon is decorative, so no circle; it is
     grey, and orange while a heater is on (it shows that state). */
  .label { display: flex; align-items: center; gap: 10px; min-height: 40px; padding: 0 0 8px; }
  .slot { flex: 0 0 36px; height: 36px; display: flex; align-items: center; justify-content: center; }
  .slot ha-icon { --mdc-icon-size: 24px; color: ${C.grey}; }
  .label.on .slot ha-icon { color: ${C.orange}; }
  .lt { flex: 1; min-width: 0; }
  .t { font-size: 14px; line-height: 20px; font-weight: 500; letter-spacing: .1px; color: var(--primary-text-color); overflow-wrap: break-word; }
  .lt.one .t { position: relative; top: 1px; } /* alone, a 20px line reads ~1px high next to the icon */
  .s { display: block; font-size: 12px; line-height: 16px; letter-spacing: .4px; color: var(--secondary-text-color); }
  .s:empty { display: none; }
  .tiles { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); grid-auto-rows: 1fr; gap: 8px; }
  .tile { box-sizing: border-box; min-width: 0; display: flex; flex-direction: column; justify-content: center; gap: 6px;
    padding: 11px 10px; border-radius: 10px; cursor: pointer; background: rgba(var(--rgb-primary-text-color, 33,33,33), .04);
    -webkit-tap-highlight-color: transparent; transition: background-color 180ms; }
  /* A heater that is on glows, like a lit room on the lights card. */
  .tile.on { background: ${tint(C.orange, 10)}; }
  .hh { display: flex; align-items: center; gap: 10px; min-width: 0; }
  .shape { flex: 0 0 36px; width: 36px; height: 36px; border-radius: 50%; display: flex; align-items: center; justify-content: center;
    background: ${tint(C.grey, 20)}; }
  .shape ha-icon { --mdc-icon-size: 24px; color: ${C.grey}; }
  .tile.on .shape { background: ${tint(C.orange, 20)}; }
  .tile.on .shape ha-icon { color: ${C.orange}; }
  .txt { flex: 1; min-width: 0; }
  /* A name too long for its tile wraps (tiles in a row stay level: grid-auto-rows 1fr). */
  .nm { font-size: 14px; line-height: 20px; font-weight: 500; letter-spacing: .1px; color: var(--primary-text-color); overflow-wrap: break-word; }
  /* Wraps rather than overflowing on a narrow tile. */
  .val { display: flex; flex-wrap: wrap; align-items: baseline; column-gap: 4px; font-size: 12px; line-height: 16px; letter-spacing: .4px;
    color: var(--secondary-text-color); white-space: nowrap; }
  .val b { font-size: 14px; font-weight: 500; color: var(--primary-text-color); }
  .val [data-e], .pw { all: unset; cursor: pointer; border-radius: 4px; -webkit-tap-highlight-color: transparent; }
  .val [data-e]:active, .pw:active { filter: brightness(.85); }
  .val [data-e]:focus-visible, .pw:focus-visible { outline: 2px solid var(--primary-color); outline-offset: 1px; }
  /* Heater power sits at the end of its bar. */
  .br { display: flex; align-items: center; gap: 6px; }
  .br .bar { flex: 1; min-width: 0; }
  .pw { min-width: 30px; text-align: right; font-size: 12px; line-height: 16px; letter-spacing: .4px; color: var(--secondary-text-color);
    white-space: nowrap; }
  .pw:empty { display: none; }
  .bar { height: 4px; border-radius: 2px; background: rgba(var(--rgb-primary-text-color, 33,33,33), .08); overflow: hidden; }
  .bar i { display: block; height: 100%; background: ${C.orange}; border-radius: 2px; transition: width 400ms; }
  .fans { display: flex; flex-wrap: wrap; gap: 4px 14px; padding: 10px 0 0; font-size: 12px; line-height: 16px; letter-spacing: .4px;
    color: var(--secondary-text-color); }
  .fan { all: unset; display: inline-flex; align-items: center; gap: 3px; cursor: pointer; white-space: nowrap; border-radius: 4px; }
  .fan ha-icon { --mdc-icon-size: 16px; color: color-mix(in srgb, var(--secondary-text-color) 55%, transparent); }
  /* A running fan is teal, on every card (the user's choice, 20 Oct 2026; blue until 1.2). */
  .fan.on ha-icon { color: ${C.teal}; }
  .tile:active, .fan:active { filter: brightness(.92); }
  .tile:focus-visible, .fan:focus-visible { outline: 2px solid var(--primary-color); outline-offset: 1px; }
`;

const deg = (v, d = 1) => (v === null ? "–" : `${v.toFixed(d)}°`);

/* Ink alignment (design rule): every line of a text block starts on the title's vertical line,
   measured on ink rather than boxes. A reading icon's glyph has its own side bearing inside its
   box (the thermometer 4px, the water drop 3.5px) and so does a leading "1"; each gets the
   margin that puts its ink under the title's first letter. The margin depends only on the glyph,
   not on where it sits, so it holds when a line wraps. */
const INK = { ctx: undefined, units: new Map() };
const inkCtx = () => {
  if (INK.ctx === undefined)
    INK.ctx = /jsdom/i.test(navigator.userAgent) ? null : document.createElement("canvas").getContext("2d");
  return INK.ctx;
};
const inkVisible = (el) => !el.hidden && getComputedStyle(el).display !== "none";
// The first thing drawn in el: a text node or an ha-icon.
function inkLead(el) {
  for (const n of el.childNodes) {
    if (n.nodeType === 3) {
      if (n.textContent.trim()) return { text: n };
    } else if (n.nodeType === 1 && inkVisible(n)) {
      if (n.localName === "ha-icon") return { icon: n };
      const r = inkLead(n);
      if (r) return r;
    }
  }
  return null;
}
// Left side bearing (px) of a text node's first character, in its own font.
function inkText(node) {
  const ctx = inkCtx();
  if (!ctx) return null;
  const cs = getComputedStyle(node.parentElement);
  ctx.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
  return -ctx.measureText(node.textContent.trim()[0]).actualBoundingBoxLeft;
}
// Left side bearing (px) of an icon's glyph; null until the icon has loaded.
function inkIcon(hi) {
  const svg = hi.shadowRoot?.querySelector("ha-svg-icon")?.shadowRoot?.querySelector("svg");
  if (!svg) return null;
  const name = hi.getAttribute("icon") || "";
  let u = INK.units.get(name);
  if (u === undefined) {
    let b;
    try {
      b = (svg.querySelector("g") || svg).getBBox();
    } catch (e) {
      return null;
    }
    if (!b.width) return null;
    u = b.x / (svg.viewBox?.baseVal?.width || 24);
    if (name) INK.units.set(name, u);
  }
  return u * (parseFloat(getComputedStyle(svg).width) || 0);
}
const inkSet = (el, px) => {
  const v = Math.abs(px) > 0.2 ? `${px.toFixed(2)}px` : "";
  if (el.style.marginLeft !== v) el.style.marginLeft = v;
};
// Align every block (title line first, then its lines); false while an icon is still loading.
function inkAlign(blocks) {
  let done = true;
  for (const b of blocks) {
    const lines = [...b.children].filter(inkVisible);
    const t = lines.length > 1 ? inkLead(lines[0]) : null;
    if (!t || !t.text) continue;
    const ref = inkText(t.text);
    if (ref === null) return true; // no canvas (tests): leave the layout alone
    for (const line of lines.slice(1)) {
      for (const hi of line.querySelectorAll(".v > ha-icon")) {
        const l = inkIcon(hi);
        if (l === null) done = false;
        else inkSet(hi, ref - l);
      }
      const lead = inkLead(line);
      if (lead && lead.text) inkSet(line, ref - inkText(lead.text));
    }
  }
  return done;
}
// Re-align after a render, once per frame; retries while icons load, then calls after().
function inkSchedule(host, selector, after) {
  if (host._inkQueued) return;
  host._inkQueued = true;
  requestAnimationFrame(() => {
    host._inkQueued = false;
    const root = host.shadowRoot;
    if (!root) return;
    const done = inkAlign(root.querySelectorAll(selector));
    if (after) after();
    host._inkTries = done ? 0 : (host._inkTries || 0) + 1;
    if (!done && host._inkTries < 20) setTimeout(() => inkSchedule(host, selector, after), 150);
  });
}

class PrinterTempsCard extends HTMLElement {
  static getStubConfig() {
    return { prefix: "printer" };
  }

  static getConfigForm() {
    return {
      schema: [
        { type: "grid", name: "", schema: [
          { name: "prefix", required: true, selector: { text: {} } },
          { name: "title", selector: { text: {} } },
        ] },
        { name: "heaters", selector: { object: {} } },
        { name: "readings", selector: { object: {} } },
        { name: "fans", selector: { object: {} } },
      ],
      computeLabel: (s) =>
        ({ prefix: "Moonraker prefix (e.g. voron)", title: "Title", heaters: "Heaters (optional)", readings: "Other temperatures (optional)", fans: "Fans (optional)" })[s.name] ?? s.name,
      computeHelper: (s) =>
        ({
          heaters: "Default: Nozzle (extruder), Bed (bed), Chamber (heater_chamber). List of {name, heater, icon} or {name, temperature, target, power}.",
          readings: "Default: Build plate, Stepper body, Toolhead board. List of {name, sensor} or {name, entity}.",
          fans: "Default: Part, Hotend, Exhaust. List of {name, entity}.",
        })[s.name],
    };
  }

  setConfig(config) {
    if (!config?.prefix) throw new Error("Set the Moonraker prefix (e.g. voron)");
    this._config = { ...config };
    this._built = false;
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

  _build() {
    const root = this.shadowRoot || this.attachShadow({ mode: "open" });
    const items = [...heaters(this._hass, this._config).filter((h) => !h.missing), ...readings(this._hass, this._config)];
    const fl = fans(this._hass, this._config);
    root.innerHTML = `<style>${CSS}</style><ha-card>
      <div class="label"><div class="slot"><ha-icon icon="mdi:thermometer"></ha-icon></div>
        <div class="lt"><div class="t">${esc(this._config.title ?? "Temperatures")}</div><span class="s"></span></div></div>
      <div class="tiles">${items
        .map((it, i) => `<div class="tile ${it.kind}" role="button" tabindex="0" data-i="${i}"><div class="hh"><span class="shape"><ha-icon icon="${esc(it.icon)}"></ha-icon></span>
          <span class="txt"><div class="nm">${esc(it.name)}</div><div class="val"></div></span></div>${it.kind === "heater" ? `<div class="br"><div class="bar"><i></i></div><button class="pw" data-e="${esc(it.power)}"></button></div>` : ""}</div>`)
        .join("")}</div>
      <div class="fans">${fl.map((f, i) => `<button class="fan" data-i="${i}"><ha-icon icon="${esc(f.icon)}"></ha-icon><span></span></button>`).join("")}</div>
    </ha-card>`;
    this._items = items.map((it) => it.entity);
    this._fans = fl.map((f) => f.entity);
    // A value opens its own entity (temperature, target, power); the rest of the tile its temperature.
    const tiles = root.querySelector(".tiles");
    const open = (e) => {
      const v = e.target.closest("[data-e]");
      const tile = e.target.closest(".tile");
      this._more(v ? v.dataset.e : tile && this._items[Number(tile.dataset.i)]);
    };
    tiles.addEventListener("click", open);
    tiles.addEventListener("keydown", (e) => {
      if ((e.key === "Enter" || e.key === " ") && e.target.classList.contains("tile")) {
        e.preventDefault();
        open(e);
      }
    });
    root.querySelectorAll(".fan").forEach((b) => b.addEventListener("click", () => this._more(this._fans[Number(b.dataset.i)])));
    if (!fl.length) root.querySelector(".fans").style.display = "none";
    this._built = true;
  }

  _render() {
    inkSchedule(this, ".txt, .lt");
    if (!this._config || !this._hass) return;
    if (!this._built) this._build();
    const root = this.shadowRoot;
    const items = [...heaters(this._hass, this._config).filter((h) => !h.missing), ...readings(this._hass, this._config)];
    // Only touch the DOM when something changed, so a tap is never lost mid-update.
    const set = (n, v) => {
      // Compared with what was last written: innerHTML never serialises back to the same string
      // (and ink alignment adds margins), which rewrote the values on every update.
      if (n._h !== v) {
        n.innerHTML = v;
        n._h = v;
      }
    };
    root.querySelectorAll(".tile").forEach((el, i) => {
      const it = items[i];
      if (!it) return;
      el.classList.toggle("on", !!it.on);
      if (it.kind === "heater") {
        const tg = `<button data-e="${esc(it.target)}">${it.on ? `→ ${deg(it.tg, 0)}` : "Off"}</button>`;
        set(el.querySelector(".val"), `<button data-e="${esc(it.entity)}"><b>${deg(it.t)}</b></button>${tg}`);
        const pw = el.querySelector(".pw");
        const pwText = it.on && it.pw !== null ? `${Math.round(it.pw)}%` : "";
        if (pw.textContent !== pwText) pw.textContent = pwText;
        el.querySelector(".bar i").style.width = `${it.on && it.pw !== null ? Math.max(0, Math.min(100, it.pw)) : 0}%`;
      } else {
        set(el.querySelector(".val"), `<button data-e="${esc(it.entity)}"><b>${deg(it.t)}</b></button>`);
      }
    });
    fans(this._hass, this._config).forEach((f, i) => {
      const el = root.querySelectorAll(".fan")[i];
      if (!el) return;
      el.classList.toggle("on", (f.v || 0) > 0);
      const text = `${f.name} ${f.v === null ? "–" : Math.round(f.v)}%`;
      const sp = el.querySelector("span");
      if (sp.textContent !== text) sp.textContent = text;
    });
    const hs = items.filter((it) => it.kind === "heater");
    const on = hs.filter((h) => h.on);
    const sum = !on.length ? "All heaters off" : on.every((h) => h.t !== null && Math.abs(h.t - h.tg) <= 2) ? "At temperature" : "Heating";
    const sumEl = root.querySelector(".s");
    if (sumEl.textContent !== sum) sumEl.textContent = sum;
    root.querySelector(".lt").classList.toggle("one", !sum);
    // The label icon shows state only while a heater is on (orange); otherwise it is decoration (grey).
    root.querySelector(".label").classList.toggle("on", on.length > 0);
  }

  _more(entityId) {
    if (entityId) this.dispatchEvent(new CustomEvent("hass-more-info", { detail: { entityId }, bubbles: true, composed: true }));
  }
}

async function registerPrinterTempsCard() {
  await window.customElements.whenDefined("home-assistant");
  const registry = window.customElements;
  if (registry.get(PTC_TAG)) return;
  registry.define(PTC_TAG, PrinterTempsCard);
  window.customCards = window.customCards || [];
  window.customCards.push({
    type: PTC_TAG,
    name: "Printer temperatures",
    description: "Klipper / Moonraker heaters (temperature, target, power), other temperatures and fans.",
  });
  console.info(`%c PRINTER-TEMPS-CARD %c ${PTC_VERSION} `, "background:#ff9800;color:#fff", "");
}

registerPrinterTempsCard();
})();

/* ===== robot-vacuum-card 2.10.0 ===== */
(() => {
/*
 * Robot vacuum card – https://github.com/igiannakas/homeassistant-custom-cards
 *
 * A Roborock (or similar) robot vacuum. The default layout: state and battery, what needs you
 * (dock tanks, errors), the job while it runs, a floor switch and the floor map (cropped to
 * the rooms, live while cleaning; a switch shows at once), the rooms in an even grid to build
 * a clean, a Cleaning mode tile, and the buttons for the state – Clean entire floor / Clean N rooms,
 * Pause, Resume, Dock – plus an optional Auto clean pill, and while the robot is docked the
 * dock's own jobs: Empty, Wash mop, Dry mop (glowing while they run). Every button asks first
 * except Pause.
 *
 * The Cleaning mode tile shows the current mode ("Vac & mop · Turbo · Intense mop") and opens
 * a sheet laid out like the Roborock app: Vac & mop / Mop / Vacuum tabs, then suction power,
 * scrub intensity & water flow, cleaning count and route as select buttons, offering only what
 * applies in that mode. The count is sent with the clean. `layout: mode` shows the same panel
 * as a card of its own.
 *
 * Everything is found from the vacuum entity's device (and its dock device), so the config
 * is one entity id. Rooms and their segment ids come from roborock.get_maps; a room clean is
 * vacuum.send_command app_segment_clean on the map that is loaded. Nothing blocks a clean
 * except the vacuum being offline. Tap any value for its own more-info.
 *
 * Two backends share the same card (BACKENDS, chosen once per vacuum from the entity registry):
 * Roborock, as above, and "area" for any other vacuum with the CLEAN_AREA feature – a Matter
 * robot such as the DJI ROMO. It shows what such a vacuum exposes and hides the rest (no battery,
 * map, floors, progress or dock jobs). Its rooms are the Home Assistant areas mapped to the
 * vacuum's segments, read with config/entity_registry/get (not admin-only, unlike
 * vacuum/get_segments), and a room clean is vacuum.clean_area. Its Cleaning mode is the
 * clean_mode select ("Auto Vac And Mop"), shown as the same tabs plus one intensity row, and
 * its robot errors come from the operational_error sensor.
 * See cards/robot-vacuum-card/README.md for every option.
 */

const RVC_VERSION = "2.10.0";
const RVC_TAG = "robot-vacuum-card";

const C = {
  grey: "var(--grey-color, #9e9e9e)",
  teal: "var(--teal-color, #009688)",
  amber: "var(--amber-color, #ffc107)",
  green: "var(--green-color, #4caf50)",
  red: "var(--red-color, #f44336)",
  orange: "var(--orange-color, #ff9800)",
};
const tint = (c, p) => `color-mix(in srgb, ${c} ${p}%, transparent)`;
const tx = (c, p = 70) => `color-mix(in srgb, ${c} ${p}%, var(--primary-text-color))`;
const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const num = (v) => (v === null || v === undefined || v === "" || !isFinite(Number(v)) ? null : Number(v));
const fmt = (n, d = 0) => (n === null ? "–" : n.toLocaleString("en-GB", { minimumFractionDigits: d, maximumFractionDigits: d }));
const DEAD = ["unavailable", "unknown"];
// "main_brush_jammed" → "Main brush jammed"
const human = (s) => {
  const t = String(s || "").replace(/_/g, " ").trim();
  return t ? t[0].toUpperCase() + t.slice(1) : "";
};
// 1650 s → "28 min", 4300 s → "1 h 12 min"
function mins(sec) {
  if (sec === null) return "–";
  const m = Math.max(0, Math.round(sec / 60));
  // "45 min", "3 h", "1 h 5 min" – the same format on every card (design tokens → Text and formats).
  return m >= 60 ? `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ""}` : `${m} min`;
}
// A past moment as "today 10:00", "yesterday 10:00", "Sat 10:00" or "10 Oct".
function when(iso, now = new Date()) {
  const d = iso ? new Date(iso) : null;
  if (!d || isNaN(d)) return "";
  const t = d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", hour12: false });
  const day = (x) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const days = Math.round((day(now) - day(d)) / 86400000);
  if (days <= 0) return `today ${t}`;
  if (days === 1) return `yesterday ${t}`;
  if (days < 7) return `${d.toLocaleDateString("en-GB", { weekday: "short" })} ${t}`;
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}
// A duration sensor's value in seconds, whatever its unit.
function seconds(s) {
  const v = num(s?.state);
  if (v === null) return null;
  const u = String(s.attributes?.unit_of_measurement || "s");
  return v * ({ s: 1, min: 60, h: 3600, d: 86400 }[u] || 1);
}

/* ------------------------------------------------------------------------ */
/* Finding the entities: the vacuum's device, plus its dock device          */
/* ------------------------------------------------------------------------ */

// Per key: domain, translation keys (stable), device class, entity id suffixes (fallback).
const KEYS = {
  battery: { domain: "sensor", dc: "battery", main: true },
  charging: { domain: "binary_sensor", dc: "battery_charging", main: true },
  status: { domain: "sensor", tk: ["status"], sfx: ["_status"] },
  // On from the start of a clean to its end, including the mop washes at the dock before, between
  // and after rooms, while the vacuum entity itself says docked or returning.
  job: { domain: "binary_sensor", tk: ["in_cleaning"], sfx: ["_cleaning"] },
  error: { domain: "sensor", tk: ["vacuum_error"], sfx: ["_vacuum_error"] },
  dock_error: { domain: "sensor", tk: ["dock_error"], sfx: ["_dock_error"] },
  dirty_box: { domain: "binary_sensor", tk: ["dirty_box_full", "dock_dirty_water_box"], sfx: ["_dirty_water_box"] },
  clean_box: { domain: "binary_sensor", tk: ["clean_box_empty", "dock_clean_water_box"], sfx: ["_clean_water_box"] },
  water_shortage: { domain: "binary_sensor", tk: ["water_shortage"], sfx: ["_water_shortage"] },
  mop_attached: { domain: "binary_sensor", tk: ["mop_attached"], sfx: ["_mop_attached"] },
  area: { domain: "sensor", tk: ["cleaning_area"], sfx: ["_cleaning_area"] },
  time: { domain: "sensor", tk: ["cleaning_time"], sfx: ["_cleaning_time"] },
  progress: { domain: "sensor", tk: ["clean_percent", "cleaning_progress"], sfx: ["_cleaning_progress"] },
  room: { domain: "sensor", tk: ["current_room"], sfx: ["_current_room"] },
  last_start: { domain: "sensor", tk: ["last_clean_start"], sfx: ["_last_clean_begin", "_last_clean_start"] },
  map_select: { domain: "select", tk: ["selected_map"], sfx: ["_selected_map"] },
  mode: { domain: "select", tk: ["cleaning_mode"], sfx: ["_cleaning_mode"] },
  mop_water: { domain: "select", tk: ["mop_intensity"], sfx: ["_mop_intensity"] },
  mop_route: { domain: "select", tk: ["mop_mode"], sfx: ["_mop_mode"] },
  drying: { domain: "sensor", tk: ["mop_drying_remaining_time"], sfx: ["_mop_drying_remaining_time"] },
  // The dock's own jobs, as switches that are on while each runs.
  empty_sw: { domain: "switch", tk: ["dust_emptying", "dock_dust_emptying"], sfx: ["_dust_emptying"] },
  wash_sw: { domain: "switch", tk: ["mop_washing", "dock_mop_washing"], sfx: ["_mop_washing"] },
  dry_sw: { domain: "switch", tk: ["mop_drying", "dock_mop_drying"], sfx: ["_mop_drying"] },
};

function deviceEntityIds(hass, vacuumId) {
  const reg = hass.entities || {};
  const devId = reg[vacuumId]?.device_id;
  if (!devId) {
    // No registry (old frontend): everything whose object id contains the vacuum's.
    const base = String(vacuumId).split(".")[1] || "";
    return { devId: null, ids: Object.keys(hass.states).filter((id) => base && id.split(".")[1].includes(base)) };
  }
  const devs = hass.devices || {};
  const dev = devs[devId] || {};
  const own = (dev.identifiers || []).map(([d, i]) => `${d}|${i}_dock`);
  const dockIds = Object.values(devs)
    .filter((d) => d.id !== devId && ((d.identifiers || []).some(([x, i]) => own.includes(`${x}|${i}`)) || (dev.name && d.name === `${dev.name} Dock`)))
    .map((d) => d.id);
  const ids = Object.values(reg)
    .filter((e) => e.device_id === devId || dockIds.includes(e.device_id))
    .map((e) => e.entity_id);
  return { devId, ids };
}

/* The generic (area) backend's entities, found the same way. */
const AREA_KEYS = {
  clean_mode: { domain: "select", tk: ["clean_mode"], sfx: ["_clean_mode"] },
  op_state: { domain: "sensor", tk: ["operational_state"], sfx: ["_operational_state"] },
  op_error: { domain: "sensor", tk: ["operational_error"], sfx: ["_operational_error"] },
};

function discover(hass, cfg, keys = KEYS) {
  const reg = hass.entities || {};
  const { devId, ids } = deviceEntityIds(hass, cfg.entity);
  const found = {};
  for (const [k, spec] of Object.entries(keys)) {
    const own = cfg.entities?.[k];
    if (own) {
      found[k] = own;
      continue;
    }
    const cands = ids.filter((id) => id.startsWith(`${spec.domain}.`) && hass.states[id]);
    let hit = spec.tk ? cands.filter((id) => spec.tk.includes(reg[id]?.translation_key)) : [];
    if (!hit.length && spec.dc)
      hit = cands.filter((id) => hass.states[id].attributes?.device_class === spec.dc && (!spec.main || !devId || reg[id]?.device_id === devId));
    if (!hit.length && spec.sfx) hit = cands.filter((id) => spec.sfx.some((s) => id.endsWith(s)));
    // Shortest wins: _cleaning_time over _total_cleaning_time.
    if (hit.length) found[k] = hit.sort((a, b) => a.length - b.length)[0];
  }
  found.images = ids.filter((id) => id.startsWith("image.") && hass.states[id]);
  return found;
}

const slug = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");

/* An image entity's picture with its version (the entity's state, when the picture last
   changed) in the address. The access token in entity_picture only rotates every 5 minutes, and
   Safari – the iOS app – hands back the picture it already has for an address it has loaded, so
   without the version a live map stood still until the page was reloaded. */
function pictureUrl(s) {
  const pic = s?.attributes?.entity_picture;
  if (!pic) return "";
  return `${pic}${pic.includes("?") ? "&" : "?"}v=${encodeURIComponent(s.state)}`;
}

function imageFor(hass, images, mapName) {
  if (!mapName) return images.length === 1 ? images[0] : null;
  const n = String(mapName).toLowerCase();
  return (
    images.find((id) => String(hass.states[id]?.attributes?.friendly_name || "").toLowerCase().endsWith(n)) ||
    images.find((id) => id.endsWith(`_${slug(mapName)}`)) ||
    null
  );
}

/* The Auto clean pill says its state – "Auto clean when away" glowing while on, "Auto clean off"
   while off – not just its colour. Both labels are configurable. */
const autoLabel = (cfg, on) => (on ? cfg.auto_clean_name || "Auto clean" : cfg.auto_clean_off_name || "Auto clean off");
const autoIcon = (on) => (on ? "mdi:account-arrow-right" : "mdi:account-cancel");

/* What a failed call says. Home Assistant's own message, except the integration's generic
   "Error while calling load_multi_map" (Roborock's command_failed), which names an internal
   command: it says what you tried instead. */
function errorText(err, what) {
  if (err?.translation_key === "command_failed") return `Couldn't ${what}: the robot didn't accept it.`;
  return err?.message || `Couldn't ${what}.`;
}

/* Room icons: your own (rooms: in the config), else the Home Assistant area with that name
   (or whose name is inside the room's, e.g. "Corridor" in "Upstairs Corridor"), else a guess. */
const ROOM_GUESS = [
  [/en.?suite|shower/i, "mdi:shower"],
  [/toilet|\bwc\b|cloak/i, "mdi:toilet"],
  [/bath/i, "mdi:bathtub"],
  [/kitchen/i, "mdi:countertop"],
  [/living|lounge|sitting/i, "mdi:sofa"],
  [/dining/i, "mdi:silverware-fork-knife"],
  [/study|office/i, "mdi:chair-rolling"],
  [/corridor|hall|landing|stair/i, "mdi:stairs"],
  [/bed/i, "mdi:bed"],
  [/utility|laundry/i, "mdi:washing-machine"],
];
function roomIcon(hass, cfg, name) {
  const own = cfg.rooms?.[name]?.icon;
  if (own) return own;
  const n = String(name).toLowerCase();
  const areas = Object.values(hass.areas || {}).filter((a) => a?.name && a.icon);
  const exact = areas.find((a) => a.name.toLowerCase() === n);
  if (exact) return exact.icon;
  const inside = areas.filter((a) => n.includes(a.name.toLowerCase()) || a.name.toLowerCase().includes(n)).sort((a, b) => b.name.length - a.name.length)[0];
  if (inside) return inside.icon;
  return (ROOM_GUESS.find(([re]) => re.test(name)) || [, "mdi:floor-plan"])[1];
}

/* ------------------------------------------------------------------------ */
/* State                                                                    */
/* ------------------------------------------------------------------------ */

const STATES = {
  docked: { word: "Docked", color: C.grey, icon: "mdi:robot-vacuum" },
  // A robot at work is an appliance that is on: orange, like the washing machine washing and the
  // printer printing; paused it waits for you, red like an error (the user's choice, 20 Oct 2026;
  // blue and amber until 2.8).
  cleaning: { word: "Cleaning", color: C.orange, icon: "mdi:robot-vacuum" },
  returning: { word: "Returning", color: C.orange, icon: "mdi:robot-vacuum" },
  paused: { word: "Paused", color: C.red, icon: "mdi:robot-vacuum" },
  idle: { word: "Idle", color: C.grey, icon: "mdi:robot-vacuum" },
  error: { word: "Error", color: C.red, icon: "mdi:robot-vacuum-alert" },
  needs: { word: "Needs you", color: C.red, icon: "mdi:robot-vacuum-alert" },
  offline: { word: "Offline", color: C.grey, icon: "mdi:robot-vacuum-off" },
};
const BUSY = ["cleaning", "returning", "paused"];
/* The robot busy with the dock: it refuses to change maps until it has finished. */
const DOCK_BUSY = ["emptying_the_bin", "washing_the_mop", "going_to_wash_the_mop", "back_to_dock_washing_duster", "returning_home",
  "docking", "attaching_the_mop", "detaching_the_mop"];
const STATUS_LINE = {
  washing_the_mop: "Washing the mop",
  going_to_wash_the_mop: "Going to wash the mop",
  emptying_the_bin: "Emptying the bin",
  returning_home: "Returning to the dock",
  docking: "Returning to the dock",
  back_to_dock_washing_duster: "Returning to wash the mop",
  mapping: "Mapping",
  attaching_the_mop: "Attaching the mop",
  detaching_the_mop: "Detaching the mop",
  going_to_target: "Going to the spot",
  air_drying_stopping: "Drying the mop",
};
const DOCK_TEXT = {
  water_empty: "Dock: refill the clean water tank",
  waste_water_tank_full: "Dock: empty the dirty water tank",
  cleaning_tank_full_or_blocked: "Dock: the cleaning tray is full or blocked",
  dirty_tank_latch_open: "Dock: close the dirty water tank latch",
  no_dustbin: "Dock: the dust bag is missing",
  no_dustbin_or_filter: "Dock: the dust bag or filter is missing",
  duct_blockage: "Dock: the dust duct is blocked",
  maintenance_brush_jammed: "Dock: the maintenance brush is jammed",
};

function model(hass, cfg, found, maps, shownMap) {
  const v = hass.states[cfg.entity];
  const st = (k) => (found[k] ? hass.states[found[k]] : undefined);
  const s = (k) => st(k)?.state;
  const raw = v ? v.state : "unavailable";
  let key = DEAD.includes(raw) ? "offline" : STATES[raw] ? raw : "idle";
  // A clean washing its mop at the dock (before it starts, between rooms) is still the clean.
  if (st("job")?.state === "on" && ["docked", "idle", "returning"].includes(key)) key = "cleaning";

  // What needs you: errors and the dock's tanks. None of it blocks a clean.
  const msgs = [];
  if (key !== "offline") {
    const err = s("error");
    if (err && !["none", "ok", ...DEAD].includes(err)) msgs.push({ text: `Robot: ${human(err).toLowerCase()}`, e: found.error, c: C.red });
    const dock = s("dock_error");
    if (dock && !["ok", "none", ...DEAD].includes(dock)) msgs.push({ text: DOCK_TEXT[dock] || `Dock: ${human(dock).toLowerCase()}`, e: found.dock_error, c: C.red });
    if (s("dirty_box") === "on" && dock !== "waste_water_tank_full") msgs.push({ text: DOCK_TEXT.waste_water_tank_full, e: found.dirty_box, c: C.red });
    if (s("clean_box") === "on" && dock !== "water_empty") msgs.push({ text: DOCK_TEXT.water_empty, e: found.clean_box, c: C.red });
    if (s("water_shortage") === "on") msgs.push({ text: "Robot: the water tank is low", e: found.water_shortage, c: C.red });
    const mode = s("mode");
    if (s("mop_attached") === "off" && mode && mode !== "vacuum" && !DEAD.includes(mode))
      msgs.push({ text: "The mop isn't attached, so it will only vacuum", e: found.mop_attached, c: C.amber });
  }
  if (msgs.some((m) => m.c === C.red) && ["docked", "idle"].includes(key)) key = "needs";

  const battery = num(s("battery") ?? v?.attributes?.battery_level);
  const charging = s("charging") === "on" || String(s("status")) === "charging";
  const status = String(s("status") || "");
  const room = DEAD.includes(s("room")) ? "" : s("room") || "";

  // The line under the name.
  let line = [];
  if (key === "offline") line = [{ t: "Can't reach the vacuum" }];
  else if (key === "cleaning")
    line = [{ t: STATUS_LINE[status] || (room ? `Cleaning ${room}` : "Cleaning"), e: STATUS_LINE[status] ? found.status : found.room }];
  else if (key === "returning") line = [{ t: STATUS_LINE[status] || "Returning to the dock", e: found.status }];
  else if (key === "paused") line = [{ t: room ? `Paused in ${room}` : "Paused", e: found.room }];
  else if (key === "error") line = msgs.length ? [] : [{ t: human(status) || "Error", e: found.status }];
  else if (DOCK_BUSY.includes(status) && STATUS_LINE[status]) line = [{ t: STATUS_LINE[status], e: found.status }];
  else {
    // The last clean's area and time: the counters keep them until the next clean starts (and
    // a clean that has started is shown as one above, so they never mix with a new clean's zeros).
    const dry = seconds(st("drying"));
    if (dry) line = [{ t: `Drying the mop · ${mins(dry)} left`, e: found.drying }];
    else {
      const last = when(s("last_start"));
      if (last) {
        line.push({ t: `Last clean ${last}`, e: found.last_start });
        const a = num(s("area"));
        if (a !== null) line.push({ t: `${fmt(a, 1)} m²`, e: found.area });
        const tm = seconds(st("time"));
        if (tm !== null) line.push({ t: mins(tm), e: found.time });
      } else if (key === "idle") line = [{ t: "Away from the dock", e: found.status }];
    }
  }

  const mapNames = st("map_select")?.attributes?.options || (maps || []).map((m) => m.name);
  // The floor shown: the robot's loaded map, or the one just picked until the robot confirms it.
  const selMap = shownMap ?? s("map_select");
  const mapName = selMap && !DEAD.includes(selMap) ? selMap : maps?.length === 1 ? maps[0].name : "";
  const map = (maps || []).find((m) => m.name === mapName) || (maps?.length === 1 ? maps[0] : null);
  const img = imageFor(hass, found.images || [], mapName);
  const imgState = img ? hass.states[img] : null;

  return {
    key,
    state: STATES[key],
    name: cfg.name || v?.attributes?.friendly_name || "Vacuum",
    msgs,
    line,
    battery,
    charging,
    progress: num(s("progress")),
    area: num(s("area")),
    time: seconds(st("time")),
    room,
    floors: mapNames.length > 1 ? mapNames : [],
    dockBusy: DOCK_BUSY.includes(status) || ["empty_sw", "wash_sw"].some((k) => s(k) === "on"),
    mapName,
    rooms: map ? map.rooms.filter((r) => !cfg.rooms?.[r.name]?.hide) : [],
    image: pictureUrl(imgState) ? { id: img, url: pictureUrl(imgState) } : null,
    mode: s("mode"),
    fan: v?.attributes?.fan_speed,
    water: s("mop_water"),
    route: s("mop_route"),
    auto: cfg.auto_clean ? hass.states[cfg.auto_clean] : null,
  };
}

/* ------------------------------------------------------------------------ */
/* The generic (CLEAN_AREA) backend: a Matter robot vacuum                  */
/* ------------------------------------------------------------------------ */

const FEATURE_CLEAN_AREA = 16384;
const OP_STATE_LINE = { charging: "Charging", seeking_charger: "Returning to the dock" };
// How long a room clean started from this card stays named in the header while the vacuum hasn't
// reported cleaning yet.
const STARTED_GRACE_MS = 60000;

/* Which backend drives this vacuum: Roborock when its registry platform says so (and for anything
   that doesn't say, which keeps the card as it was), the area backend for a Matter vacuum (which
   never takes Roborock commands, so it is known even while it is unavailable and reports no
   features) and for any other vacuum that can clean areas. Checked on every render, so a vacuum
   whose features arrive late moves to the right backend. */
function backendFor(hass, cfg) {
  const platform = hass.entities?.[cfg.entity]?.platform;
  if (platform === "roborock") return "roborock";
  if (platform === "matter") return "area";
  const feat = Number(hass.states?.[cfg.entity]?.attributes?.supported_features) || 0;
  return feat & FEATURE_CLEAN_AREA ? "area" : "roborock";
}

/* The mapped areas as rooms: name from the area, its own icon, sorted by name (stable). Areas
   Home Assistant no longer knows are left out. */
function areaRooms(hass, cfg, mapped) {
  return (mapped || [])
    .map((id) => ({ id, name: hass.areas?.[id]?.name, icon: hass.areas?.[id]?.icon }))
    .filter((r) => r.name && !cfg.rooms?.[r.name]?.hide)
    .sort((a, b) => a.name.localeCompare(b.name, "en-GB"));
}

/* "Auto Vac And Mop" → { tab: "vac_and_mop", level: "Auto" }. Vac And Mop is tried before Mop,
   which it ends with. */
const CLEAN_MODE_TABS = [[" Vac And Mop", "vac_and_mop"], [" Mop", "mop"], [" Vac", "vacuum"]];
const LEVEL_ORDER = ["Quick", "Auto", "Deep Clean", "Quiet"];
function parseCleanMode(option) {
  const o = String(option ?? "");
  for (const [sfx, tab] of CLEAN_MODE_TABS) if (o.length > sfx.length && o.endsWith(sfx)) return { tab, level: o.slice(0, -sfx.length) };
  return null;
}
const levelRank = (l) => (LEVEL_ORDER.indexOf(l) + 1 || 99);

function modelArea(hass, cfg, found, rooms, started) {
  const v = hass.states[cfg.entity];
  const s = (k) => (found[k] ? hass.states[found[k]]?.state : undefined);
  const raw = v ? v.state : "unavailable";
  let key = DEAD.includes(raw) ? "offline" : STATES[raw] ? raw : "idle";
  const msgs = [];
  const err = s("op_error");
  if (key !== "offline" && err && !["no_error", ...DEAD].includes(err)) msgs.push({ text: `Robot: ${human(err).toLowerCase()}`, e: found.op_error, c: C.red });
  if (msgs.length && ["docked", "idle"].includes(key)) key = "needs";

  const op = s("op_state");
  let line = [];
  if (key === "offline") line = [{ t: "Can't reach the vacuum" }];
  else if (key === "cleaning") line = started?.names.length ? [{ t: `Cleaning ${started.names.join(" · ")}` }] : [];
  else if (key === "returning") line = [{ t: OP_STATE_LINE.seeking_charger, e: found.op_state }];
  else if (key === "docked" && OP_STATE_LINE[op]) line = [{ t: OP_STATE_LINE[op], e: found.op_state }];

  return {
    key, state: STATES[key], name: cfg.name || v?.attributes?.friendly_name || "Vacuum", msgs, line,
    battery: null, charging: false, progress: null, area: null, time: null, room: "", floors: [], dockBusy: false, mapName: "",
    rooms, image: null, auto: cfg.auto_clean ? hass.states[cfg.auto_clean] : null,
  };
}

/* The clean_mode select as the Cleaning mode panel's data: tabs from the option suffixes and one
   intensity row for the current tab. An option that doesn't parse turns the whole panel into a
   plain list of the options. */
function areaModeData(card) {
  const ent = card._hass.states[card._found.clean_mode];
  const options = ent?.attributes?.options || [];
  const raw = ent && !DEAD.includes(ent.state) ? ent.state : null;
  const cur = card._shown("option", raw);
  const parsed = options.map(parseCleanMode);
  const ok = !!options.length && parsed.every(Boolean);
  return { options, parsed, ok, cur, now: ok && cur ? parseCleanMode(cur) : null };
}

function areaModeModel(card) {
  const d = areaModeData(card);
  if (!d.options.length) return { tabs: [], mode: null, rows: [] };
  if (!d.ok)
    return { tabs: [], mode: null, rows: [{ k: "option", label: "Cleaning mode", cur: d.cur, opts: d.options, text: (o) => o, value: (o) => o, list: true }] };
  const tabs = MODES.filter((t) => d.parsed.some((p) => p.tab === t));
  const tab = d.now?.tab || null;
  const levels = tab ? d.parsed.filter((p) => p.tab === tab).map((p) => p.level).sort((a, b) => levelRank(a) - levelRank(b)) : [];
  return {
    tabs, mode: tab,
    rows: tab ? [{ k: "level", label: "Intensity", cur: d.now.level, opts: levels, text: (o) => o, value: (o) => o }] : [],
  };
}

function areaModeParts(card) {
  const d = areaModeData(card);
  if (!d.cur) return ["Set the mode"];
  return d.now ? [optLabel(d.now.tab), d.now.level] : [d.cur];
}

/* A tap in the panel as the option to select: a tab keeps the current intensity when that tab
   has it, else takes its first one. */
function areaPick(card, k, v) {
  const d = areaModeData(card);
  let option = null;
  if (k === "option") option = d.options.includes(v) ? v : null;
  else if (d.ok) {
    const tab = k === "mode" ? v : d.now?.tab;
    const inTab = d.options.filter((o, i) => d.parsed[i].tab === tab);
    const level = k === "level" ? v : d.now?.level;
    option = inTab.find((o) => parseCleanMode(o).level === level) || (k === "mode" ? inTab.sort((a, b) => levelRank(parseCleanMode(a).level) - levelRank(parseCleanMode(b).level))[0] : null) || null;
  }
  if (!option) return null;
  return { key: "option", value: option, call: ["select", "select_option", { entity_id: card._found.clean_mode, option }, "change the cleaning mode"] };
}

/* ------------------------------------------------------------------------ */
/* Cleaning mode: laid out like the Roborock app (without Customize)        */
/* ------------------------------------------------------------------------ */

const OPT_LABEL = { vac_and_mop: "Vac & mop", max_plus: "Max+", deep_plus: "Deep+", smart_mode: "Smart" };
const optLabel = (o) => OPT_LABEL[o] || human(o);
// Tabs in the app's order.
const MODES = ["vac_and_mop", "mop", "vacuum"];
const ORDER = {
  fan: ["off", "quiet", "gentle", "balanced", "standard", "turbo", "strong", "max", "max_plus", "custom"],
  water: ["off", "low", "mild", "moderate", "medium", "standard", "high", "intense", "custom"],
  route: ["fast", "standard", "deep", "deep_plus", "custom"],
};
const FAN_ICON = { quiet: "mdi:weather-night", balanced: "mdi:fan-speed-1", turbo: "mdi:fan-speed-2", max: "mdi:fan-speed-3", max_plus: "mdi:weather-tornado" };
const WATER_ICON = { mild: "mdi:water-outline", standard: "mdi:water", intense: "mdi:water-plus" };
function offer(options, current, order) {
  const hide = ["custom", "off", "smart_mode"];
  const list = (options || []).filter((o) => !hide.includes(o) || o === current);
  return list.sort((a, b) => (order.indexOf(a) + 1 || 99) - (order.indexOf(b) + 1 || 99));
}
/* Route glyphs like the app's: a rounded square with the path the robot takes – an S for
   Fast, then three, four and five passes for Standard, Deep and Deep+. */
function routeSvg(k) {
  const passes = { standard: 3, deep: 4, deep_plus: 5 }[k];
  if (k !== "fast" && !passes) return "";
  let d;
  if (k === "fast") d = "M8 8.2h2.4c1.4 0 1.9.9 2.2 2.3l.8 3c.3 1.4.8 2.3 2.2 2.3H16";
  else {
    const x0 = 8, s = 8 / (passes - 1), r = s / 2, top = 8, bot = 16;
    d = `M${x0} ${bot}`;
    for (let i = 0; i < passes - 1; i++) {
      const nx = +(x0 + (i + 1) * s).toFixed(2);
      d += i % 2 === 0 ? ` V${+(top + r).toFixed(2)} A${+r.toFixed(2)} ${+r.toFixed(2)} 0 0 1 ${nx} ${+(top + r).toFixed(2)}` : ` V${+(bot - r).toFixed(2)} A${+r.toFixed(2)} ${+r.toFixed(2)} 0 0 0 ${nx} ${+(bot - r).toFixed(2)}`;
    }
    d += (passes - 1) % 2 === 0 ? ` V${bot}` : ` V${top}`;
  }
  return `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="3.5"/><path d="${d}"/></svg>`;
}

/* Cleaning count (×1 / ×2) has no entity: the card keeps it per vacuum, shared by the mode
   panel and the Clean button (and remembered in this browser), and sends it with the clean. */
const COUNT = new Map();
const COUNT_CARDS = new Set();
function getCount(id) {
  if (!COUNT.has(id)) {
    let v = 1;
    try {
      v = Number(window.localStorage?.getItem(`robot-vacuum-card:count:${id}`)) || 1;
    } catch (e) {
      /* storage blocked: start at ×1 */
    }
    COUNT.set(id, v === 2 ? 2 : 1);
  }
  return COUNT.get(id);
}
function setCount(id, v) {
  COUNT.set(id, v);
  try {
    window.localStorage?.setItem(`robot-vacuum-card:count:${id}`, String(v));
  } catch (e) {
    /* fine: it still applies for this page */
  }
  for (const c of COUNT_CARDS) if (c._config?.entity === id) c._render();
}

/* ------------------------------------------------------------------------ */
/* Confirmation dialog – same look as the other cards' dialogs              */
/* ------------------------------------------------------------------------ */

const DIALOG_CSS = `
  ha-icon { display: inline-flex; align-items: center; justify-content: center; }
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
  /* The text sits under the title, starting on its line (8 + 42px glyph + 6px gap). No device
     name: the dialog opens from the vacuum's own card. */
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

function confirmDialog({ title, icon, color, text, confirmLabel }) {
  return new Promise((resolve) => {
    const host = document.createElement("rvc-confirm-dialog");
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

/* Segmented selector (32px segments in a 38px track) and the mode rows' label + value line. */
const SEG_CSS = `
  .seg { display: flex; gap: 2px; padding: 3px; border-radius: 12px; background: rgba(var(--rgb-primary-text-color, 33,33,33), .05); }
  .seg button { all: unset; box-sizing: border-box; flex: 1 1 0; min-width: 0; min-height: 32px; padding: 0 6px; border-radius: 9px; cursor: pointer;
    display: flex; align-items: center; justify-content: center; text-align: center; font-size: 12px; line-height: 16px; font-weight: 500;
    color: var(--secondary-text-color); overflow-wrap: break-word; -webkit-tap-highlight-color: transparent; }
  .seg button[aria-pressed="true"] { background: var(--card-background-color, #fff); color: var(--primary-text-color); box-shadow: 0 1px 3px rgba(0,0,0,.15); }
  .seg button[disabled] { opacity: .45; cursor: default; }
  .seg button:active { filter: brightness(.92); }
  .seg button:focus-visible { outline: 2px solid var(--primary-color); outline-offset: 1px; }
  .seg button ha-icon { --mdc-icon-size: 20px; }
  .seg button svg { width: 20px; height: 20px; fill: none; stroke: currentColor; stroke-width: 1.6; stroke-linecap: round; stroke-linejoin: round; }
  .seg[hidden] { display: none; }
  .seg.list { flex-wrap: wrap; }
  .seg.list button { flex: 1 1 40%; }
  .set { display: grid; gap: 6px; }
  .k { font-size: 12px; line-height: 16px; font-weight: 500; letter-spacing: .4px; color: var(--secondary-text-color); }
  .k b { font-weight: 500; margin-left: 6px; color: ${tx(C.teal, 75)}; }
`;

/* The Cleaning mode sheet (Bubble look), holding the same panel as layout: mode. */
const MODE_SHEET_CSS = `
  ha-icon { display: inline-flex; align-items: center; justify-content: center; }
  :host { position: fixed; inset: 0; z-index: 9999; display: flex; align-items: center; justify-content: center;
    font-family: var(--ha-font-family-body, Roboto, sans-serif); }
  .backdrop { position: absolute; inset: 0; background: rgba(0,0,0,.32); backdrop-filter: blur(6px);
    -webkit-backdrop-filter: blur(6px); animation: fade 160ms ease-out; }
  .dialog { position: relative; box-sizing: border-box; width: min(400px, calc(100vw - 32px)); max-height: calc(100vh - 32px); overflow: auto;
    padding: 25px 18px 18px; border-radius: 32px; color: var(--primary-text-color);
    background: color-mix(in srgb, var(--card-background-color, #fff) 94%, transparent);
    backdrop-filter: blur(20px); -webkit-backdrop-filter: blur(20px); box-shadow: 0 12px 40px rgba(0,0,0,.25);
    animation: pop 180ms cubic-bezier(.2,.9,.3,1.2); }
  .row { display: flex; align-items: center; gap: 6px; padding-left: 8px; }
  .glyph { flex: 0 0 42px; height: 42px; display: flex; align-items: center; justify-content: center; border-radius: 50%; }
  .glyph ha-icon { --mdc-icon-size: 24px; }
  .title { font-size: 20px; line-height: 26px; font-weight: 600; }
  .tabs { margin-top: 18px; }
  .sets { margin-top: 14px; display: grid; gap: 12px; }
  .seg button { font-size: 13px; }
  /* A sheet closes with a round ✕ at the right of its title row, out of the rows below it (the
     user's choice, 20 Oct 2026; design tokens → Dialogs). */
  .x { all: unset; box-sizing: border-box; flex: 0 0 42px; width: 42px; height: 42px; margin-left: auto; border-radius: 50%;
    display: flex; align-items: center; justify-content: center; cursor: pointer; color: var(--primary-text-color);
    background: rgba(var(--rgb-primary-text-color, 33,33,33), .1); -webkit-tap-highlight-color: transparent; }
  .x ha-icon { --mdc-icon-size: 24px; }
  .x:active { filter: brightness(.92); }
  .x:focus-visible { outline: 2px solid var(--primary-color); outline-offset: 2px; }
  ${SEG_CSS}
  @keyframes fade { from { opacity: 0; } }
  @keyframes pop { from { opacity: 0; transform: scale(.94); } }
`;

/* The dock's jobs: only while the robot is docked; each asks before it starts and before it
   stops (the user's choice). */
const JOBS = [
  ["empty_sw", "mdi:delete-empty-outline", "Empty", "Emptying"],
  ["wash_sw", "mdi:water-sync", "Wash mop", "Washing"],
  ["dry_sw", "mdi:fan", "Dry mop", "Drying"],
];
const DOCK_CONFIRM = {
  empty_sw: {
    start: { title: "Empty the bin", label: "Empty", text: "The dock empties the robot's dust bin into its bag now. It's loud for about half a minute." },
    stop: { title: "Stop emptying", label: "Stop emptying", text: "The dock stops now, so the robot's bin may not be fully empty." },
  },
  wash_sw: {
    start: { title: "Wash the mop", label: "Wash mop", text: "The dock washes the mop now, with clean water from its tank. The dirty water goes to the dirty tank." },
    stop: { title: "Stop washing", label: "Stop washing", text: "The dock stops now, so the mop may not be fully clean." },
  },
  dry_sw: {
    start: { title: "Dry the mop", label: "Dry mop", text: "The dock dries the mop now, for the drying time set in the Roborock app." },
    stop: { title: "Stop drying", label: "Stop drying", text: "The dock stops now, so the mop may stay damp." },
  },
};

/* ------------------------------------------------------------------------ */

const CSS = `
  /* Icons centre their glyph with flex. As a plain block, ha-icon lays its glyph out on a text line
     and it sits 0.4–3px low (design rule: glyphs are centred on their row, measured). */
  ha-icon { display: inline-flex; align-items: center; justify-content: center; }
  ha-icon[hidden] { display: none; }
  :host { display: block; }
  /* Spacing follows Mushroom: content starts 10px from the card edge. */
  ha-card { padding: 10px; container-type: inline-size; }
  .body { display: grid; grid-template-columns: minmax(0, 1fr); gap: 10px; }
  .body > * { min-width: 0; }
  [hidden] { display: none !important; }
  .head { display: flex; align-items: center; gap: 10px; }
  .shape { flex: 0 0 36px; width: 36px; height: 36px; border-radius: 50%; display: flex; align-items: center; justify-content: center;
    cursor: pointer; -webkit-tap-highlight-color: transparent; }
  .shape ha-icon { --mdc-icon-size: 24px; }
  .txt { flex: 1; min-width: 0; cursor: pointer; }
  /* Text is never clipped: a line too long for its box wraps (between its parts) instead. */
  .nm { font-size: 14px; line-height: 20px; font-weight: 500; letter-spacing: .1px; color: var(--primary-text-color); overflow-wrap: break-word; }
  .nm .st { font-weight: 400; color: var(--secondary-text-color); }
  .nm .w { white-space: nowrap; }
  /* The line under the name may wrap, but only between its parts ("28 min" stays whole). */
  .sc { font-size: 12px; line-height: 16px; letter-spacing: .4px; color: var(--secondary-text-color); }
  .sc:empty { display: none; }
  .sc .p { white-space: nowrap; }
  [data-e] { cursor: pointer; border-radius: 4px; -webkit-tap-highlight-color: transparent; }
  .sc [data-e]:active, .jt [data-e]:active { filter: brightness(.85); }
  /* Primary pills: 36px, the icon circle's height. */
  .pill { all: unset; box-sizing: border-box; flex: none; display: inline-flex; align-items: center; justify-content: center; gap: 6px;
    height: 36px; border-radius: 18px; padding: 0 14px 0 10px; font-size: 13px; font-weight: 600; letter-spacing: .2px; white-space: nowrap;
    cursor: pointer; background: rgba(var(--rgb-primary-text-color, 33,33,33), .05); color: var(--primary-text-color);
    -webkit-tap-highlight-color: transparent; }
  .pill ha-icon { --mdc-icon-size: 18px; color: ${C.grey}; }
  .pill.batt { color: var(--secondary-text-color); }
  .pill.low { background: ${tint(C.red, 18)}; color: ${tx(C.red, 85)}; }
  .pill.on { background: ${tint(C.teal, 18)}; color: ${tx(C.teal)}; }
  .pill.on ha-icon { color: ${C.teal}; }
  .pill[disabled] { opacity: .45; cursor: default; }
  .msg { display: flex; align-items: center; gap: 8px; min-height: 30px; box-sizing: border-box; padding: 6px 10px; border-radius: 10px;
    font-size: 12px; line-height: 16px; letter-spacing: .3px; cursor: pointer; }
  .msg ha-icon { --mdc-icon-size: 16px; flex: none; }
  .msgs { display: grid; gap: 6px; }
  .msgs:empty { display: none; }
  .jt { min-width: 0; }
  .pct { font-size: 20px; line-height: 26px; font-weight: 600; color: var(--primary-text-color); white-space: nowrap; }
  .pct .when { font-size: 12px; font-weight: 400; letter-spacing: .4px; color: var(--secondary-text-color); margin-left: 8px; }
  .pbar { height: 8px; border-radius: 4px; background: rgba(var(--rgb-primary-text-color, 33,33,33), .08); margin-top: 4px; overflow: hidden; }
  .pbar i { display: block; height: 100%; border-radius: 4px; transition: width 400ms; }
  ${SEG_CSS}
  .map { position: relative; border-radius: 10px; background: rgba(var(--rgb-primary-text-color, 33,33,33), .04); height: clamp(200px, 64cqw, 340px);
    display: flex; align-items: center; justify-content: center; overflow: hidden; cursor: pointer; }
  .map canvas { display: block; }
  .map .loading { position: absolute; right: 8px; bottom: 8px; padding: 3px 8px; border-radius: 10px; font-size: 11px; line-height: 14px;
    letter-spacing: .4px; color: var(--secondary-text-color); background: var(--card-background-color, #fff); }
  /* Rooms: an even grid of secondary pills (30px). Every name stays whole on one line – the
     columns are set from the measured names (_fitRooms): even columns as wide as the longest
     name's pill; if only one would fit, two columns each as wide as its own longest name; else
     one. Only a name wider than the whole card wraps. */
  .rooms { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 8px; }
  .rooms:empty { display: none; }
  .chip { all: unset; box-sizing: border-box; display: flex; align-items: center; gap: 6px; min-height: 30px; border-radius: 15px; padding: 0 12px 0 8px;
    font-size: 12px; line-height: 16px; font-weight: 500; letter-spacing: .2px; white-space: nowrap; cursor: pointer; min-width: 0;
    background: rgba(var(--rgb-primary-text-color, 33,33,33), .05); color: var(--primary-text-color); -webkit-tap-highlight-color: transparent; }
  .rooms.wrap .chip { white-space: normal; padding-top: 7px; padding-bottom: 7px; }
  .chip ha-icon { --mdc-icon-size: 16px; color: ${C.grey}; flex: none; }
  .chip.sel { background: ${tint(C.teal, 18)}; color: ${tx(C.teal)}; }
  .chip.sel ha-icon { color: ${C.teal}; }
  .chip.now { box-shadow: inset 0 0 0 1.5px ${tint(C.orange, 60)}; }
  .chip[aria-disabled="true"] { cursor: default; }
  .chip[disabled] { opacity: .45; cursor: default; }
  /* The card's main buttons (Clean, Auto clean, Pause, Dock…) are call-to-action pills: 44px,
     the biggest control on the card after the mode tile. Equal widths while every label fits; a
     longer label takes the width it needs, and only if a row can't hold them all does one wrap. */
  .acts { display: flex; flex-wrap: wrap; gap: 8px; }
  .acts .pill { flex: 1 1 0; min-width: max-content; height: 44px; border-radius: 22px; padding: 0 10px; gap: 8px; font-size: 14px; }
  .acts .pill ha-icon { --mdc-icon-size: 20px; }
  /* The one that sets the robot going (Clean / Resume) is filled orange – the colour of the robot at
     work: the card's main action at a glance, and unlike a state tint (Auto clean on, a running dock
     job) it never means "on". */
  .acts .pill.go { background: ${C.orange}; color: var(--text-primary-color, #fff); }
  .acts .pill.go ha-icon { color: var(--text-primary-color, #fff); }
  /* The dock's jobs are secondary: the card's footer – a full-width rule, then three quiet text
     buttons (grey 12px, no fill) split by short dividers. There while docked, never competing
     with Clean. The one that runs is tinted orange, like the robot at work. */
  .jobs { display: flex; flex-wrap: wrap; margin: 0 -10px -10px; padding: 4px 6px; border-top: 1px solid var(--divider-color, rgba(0,0,0,.12)); }
  .jobs:empty { display: none; }
  .jobs button { all: unset; box-sizing: border-box; position: relative; flex: 1 1 0; min-width: max-content; display: inline-flex; align-items: center; justify-content: center;
    gap: 6px; height: 36px; padding: 0 10px; border-radius: 8px; cursor: pointer; white-space: nowrap;
    font-size: 12px; font-weight: 500; letter-spacing: .2px; color: var(--secondary-text-color); -webkit-tap-highlight-color: transparent; }
  .jobs button + button::before { content: ""; position: absolute; left: 0; top: 10px; bottom: 10px; width: 1px; background: var(--divider-color, rgba(0,0,0,.12)); }
  .jobs button.run::before, .jobs button.run + button::before { display: none; }
  .jobs ha-icon { --mdc-icon-size: 16px; color: ${C.grey}; }
  .jobs button.run { background: ${tint(C.orange, 18)}; color: ${tx(C.orange)}; }
  .jobs button.run ha-icon { color: ${C.orange}; }
  .jobs button[disabled] { opacity: .45; cursor: default; }
  .jobs button:active { background: rgba(var(--rgb-primary-text-color, 33,33,33), .06); }
  @media (hover: hover) { .jobs button:not([disabled]):hover { background: rgba(var(--rgb-primary-text-color, 33,33,33), .04); } }
  .jobs button:focus-visible { outline: 2px solid var(--primary-color); outline-offset: 1px; }
  .acts:empty { display: none; }
  /* Mode panel: label row, tabs, then a label + value line over each selector (as in the app). */
  .label { display: flex; align-items: center; gap: 10px; min-height: 40px; }
  .slot { flex: 0 0 36px; height: 36px; display: flex; align-items: center; justify-content: center; }
  .slot ha-icon { --mdc-icon-size: 24px; color: ${C.grey}; }
  .t { font-size: 14px; line-height: 20px; font-weight: 500; letter-spacing: .1px; color: var(--primary-text-color); position: relative; top: 1px; }
  /* Cleaning mode tile: taller than the room pills, a tappable blue circle, two lines and a
     chevron – so it reads as "settings" and never as one more room. */
  .modetile { all: unset; box-sizing: border-box; display: flex; align-items: center; gap: 10px; padding: 11px 10px; border-radius: 10px;
    cursor: pointer; background: rgba(var(--rgb-primary-text-color, 33,33,33), .04); -webkit-tap-highlight-color: transparent; }
  .modetile .shape { background: ${tint(C.teal, 20)}; }
  .modetile .shape ha-icon { color: ${C.teal}; }
  .modetile .chev { --mdc-icon-size: 20px; color: ${C.grey}; flex: none; }
  .modetile[disabled] { opacity: .45; cursor: default; }
  .modetile:active { filter: brightness(.92); }
  .modetile:focus-visible { outline: 2px solid var(--primary-color); outline-offset: 1px; }
  .pill:active, .chip:active, .shape:active { filter: brightness(.92); }
  .pill:focus-visible, .chip:focus-visible, .seg button:focus-visible, .shape:focus-visible, [data-e]:focus-visible, .msg:focus-visible, .map:focus-visible {
    outline: 2px solid var(--primary-color); outline-offset: 1px; }
`;

/* Ink alignment (design rule): every line of a text block starts on the title's vertical line,
   measured on ink rather than boxes (a leading "1" or an icon has its own side bearing). */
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
      if (n.textContent.trim()) return { text: n };
    } else if (n.nodeType === 1 && inkVisible(n)) {
      if (n.localName === "ha-icon") return { icon: n };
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
const inkSet = (el, px) => {
  const v = Math.abs(px) > 0.2 ? `${px.toFixed(2)}px` : "";
  if (el.style.marginLeft !== v) el.style.marginLeft = v;
};
function inkAlign(blocks) {
  for (const b of blocks) {
    const lines = [...b.children].filter(inkVisible);
    const t = lines.length > 1 ? inkLead(lines[0]) : null;
    if (!t || !t.text) continue;
    const ref = inkText(t.text);
    if (ref === null) return;
    for (const line of lines.slice(1)) {
      const lead = inkLead(line);
      if (lead && lead.text) inkSet(line, ref - inkText(lead.text));
    }
  }
}
function inkSchedule(host, selector) {
  if (host._inkQueued) return;
  host._inkQueued = true;
  requestAnimationFrame(() => {
    host._inkQueued = false;
    if (host.shadowRoot) inkAlign(host.shadowRoot.querySelectorAll(selector));
  });
}

/* The floor map: the image entity's picture, cropped to what is drawn (Roborock maps come
   with wide transparent margins) and fitted into the box. Every floor's picture is loaded
   ahead, so switching floors repaints at once; a new picture replaces the old one only once
   it has loaded, so a live map never flickers. */
function cropBox(img) {
  const full = { x: 0, y: 0, w: img.naturalWidth, h: img.naturalHeight };
  try {
    const s = Math.min(1, 320 / Math.max(full.w, full.h));
    const w = Math.max(1, Math.round(full.w * s));
    const h = Math.max(1, Math.round(full.h * s));
    const cv = document.createElement("canvas");
    cv.width = w;
    cv.height = h;
    const ctx = cv.getContext("2d", { willReadFrequently: true });
    if (!ctx) return full;
    ctx.drawImage(img, 0, 0, w, h);
    const d = ctx.getImageData(0, 0, w, h).data;
    let x0 = w, y0 = h, x1 = -1, y1 = -1;
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++)
        if (d[(y * w + x) * 4 + 3] > 16) {
          if (x < x0) x0 = x;
          if (x > x1) x1 = x;
          if (y < y0) y0 = y;
          if (y > y1) y1 = y;
        }
    if (x1 < 0) return full;
    const m = 3; // a little air around the rooms
    x0 = Math.max(0, x0 - m); y0 = Math.max(0, y0 - m); x1 = Math.min(w - 1, x1 + m); y1 = Math.min(h - 1, y1 + m);
    return { x: x0 / s, y: y0 / s, w: (x1 - x0 + 1) / s, h: (y1 - y0 + 1) / s };
  } catch (e) {
    return full; // a picture from another origin can't be read: show it whole
  }
}

/* The two backends: where the data comes from and what a tap does. Everything else – the
   header, messages, rooms grid, tile, sheet and buttons – is shared and only reads what these
   return, so a part a vacuum doesn't have (battery, map, floors, job, dock jobs) simply isn't
   there. Each method gets the card. */
const BACKENDS = {
  roborock: {
    keys: KEYS,
    count: true, // the cleaning count (×2) is sent with the clean
    needsBattery: true, // discovery runs again until the battery is found
    load: (c) => c._loadMaps(),
    model: (c) => {
      const sel = c._found.map_select ? c._hass.states[c._found.map_select]?.state : null;
      return model(c._hass, c._config, c._found, c._maps, c._shown("floor", sel));
    },
    modeModel: (c) => {
      const opts = c._hass.states[c._found.mode]?.attributes?.options || [];
      return { tabs: MODES.filter((x) => opts.includes(x)), ...c._modeRows() };
    },
    modeParts: (c) => c._modeParts(),
    hasMode: (c) => !!c._found.mode || !!c._hass.states[c._config.entity]?.attributes?.fan_speed_list,
    settings: (c) => c._settingsText(),
    pick: (c, k, v) => {
      const f = c._found;
      const id = c._config.entity;
      const call = k === "fan" ? ["vacuum", "set_fan_speed", { entity_id: id, fan_speed: v }, "change the suction power"]
        : { mode: f.mode, water: f.mop_water, route: f.mop_route }[k] ? ["select", "select_option", { entity_id: { mode: f.mode, water: f.mop_water, route: f.mop_route }[k], option: v }, "change the cleaning mode"]
        : null;
      return { key: k, value: v, call };
    },
    clean: (c, segs, twice, all) => {
      const id = c._config.entity;
      const target = segs.length ? segs : all;
      if (target.length) return c._call("vacuum", "send_command", { entity_id: id, command: "app_segment_clean", params: [{ segments: target, repeat: twice ? 2 : 1 }] }, "start the clean");
      return c._call("vacuum", "start", { entity_id: id }, "start the clean");
    },
  },
  area: {
    keys: AREA_KEYS,
    count: false,
    needsBattery: false,
    load: (c) => c._loadAreas(),
    model: (c) => modelArea(c._hass, c._config, c._found, areaRooms(c._hass, c._config, c._areas), c._startedRooms()),
    modeModel: areaModeModel,
    modeParts: areaModeParts,
    hasMode: (c) => !!c._hass.states[c._found.clean_mode]?.attributes?.options?.length,
    settings: (c) => areaModeParts(c).filter((p) => p !== "Set the mode").join(" · "),
    pick: areaPick,
    // A whole clean is vacuum.start (Matter clears any area selection); rooms are vacuum.clean_area.
    clean: async (c, segs) => {
      const id = c._config.entity;
      if (!segs.length) {
        c._started = null;
        return c._call("vacuum", "start", { entity_id: id }, "start the clean");
      }
      const ok = await c._call("vacuum", "clean_area", { entity_id: id, cleaning_area_id: segs }, "start the clean");
      if (ok) c._started = { names: segs.map((s) => c._m.rooms.find((r) => r.id === s)?.name).filter(Boolean), t: Date.now(), seen: false };
      return ok;
    },
  },
};

const PENDING_MS = 45000; // how long a floor or setting change shows before the robot confirms it

class RobotVacuumCard extends HTMLElement {
  static getStubConfig(hass) {
    const v = Object.keys(hass?.states || {}).find((id) => id.startsWith("vacuum."));
    return { entity: v || "vacuum.robot" };
  }

  static getConfigForm() {
    return {
      schema: [
        { name: "entity", required: true, selector: { entity: { domain: "vacuum" } } },
        { type: "grid", name: "", schema: [
          { name: "layout", selector: { select: { mode: "dropdown", options: [
            { value: "full", label: "Vacuum (state, map, rooms, buttons)" }, { value: "mode", label: "Cleaning mode (like the Roborock app)" }] } } },
          { name: "name", selector: { text: {} } },
        ] },
        { name: "auto_clean", selector: { entity: { domain: ["automation", "input_boolean", "switch"] } } },
        { type: "grid", name: "", schema: [
          { name: "auto_clean_name", selector: { text: {} } },
          { name: "auto_clean_off_name", selector: { text: {} } },
        ] },
        { type: "grid", name: "", schema: [
          { name: "hide_map", selector: { boolean: {} } },
          { name: "hide_rooms", selector: { boolean: {} } },
          { name: "hide_mode", selector: { boolean: {} } },
          { name: "hide_dock_actions", selector: { boolean: {} } },
        ] },
        { name: "rooms", selector: { object: {} } },
      ],
      computeLabel: (s) =>
        ({
          entity: "Vacuum",
          layout: "Layout",
          name: "Name",
          auto_clean: "Auto clean (automation or switch)",
          auto_clean_name: "Auto clean label while on",
          auto_clean_off_name: "Auto clean label while off",
          hide_map: "Hide the map",
          hide_rooms: "Hide the rooms",
          hide_mode: "Hide the Cleaning mode tile",
          hide_dock_actions: "Hide Empty / Wash mop / Dry mop",
          rooms: "Rooms (YAML)",
        })[s.name] ?? s.name,
      computeHelper: (s) =>
        ({
          layout: "Cleaning mode shows the mode panel (also in the vacuum card's Cleaning mode sheet) as a card of its own.",
          auto_clean: "Shows an Auto clean pill that turns this on and off, glowing while it is on.",
          auto_clean_name: "Default: Auto clean",
          auto_clean_off_name: "Default: Auto clean off",
          rooms: "Per room, by the robot's room name: icon, name and hide. E.g. En-suite Bathroom: { icon: mdi:shower }",
        })[s.name],
    };
  }

  setConfig(config) {
    if (!config?.entity || !String(config.entity).startsWith("vacuum.")) throw new Error("Set entity to your vacuum (vacuum.…)");
    this._config = { ...config };
    this._built = false;
    this._found = null;
    this._sel = new Set();
    this._pending = {};
    this._be = null;
    this._areas = null;
    this._areaRef = undefined;
    this._areaTried = 0;
    this._started = null;
    if (this._hass) this._render();
  }

  set hass(hass) {
    this._hass = hass;
    this._render();
  }

  getCardSize() {
    return this._config?.layout === "mode" ? 5 : 9;
  }

  getGridOptions() {
    return { columns: "full", rows: "auto" };
  }

  connectedCallback() {
    COUNT_CARDS.add(this);
    if (this._built && this._ro && this._mapEl) {
      this._ro.observe(this._mapEl);
      this._ro.observe(this._roomsEl);
    }
  }

  disconnectedCallback() {
    COUNT_CARDS.delete(this);
    this._ro?.disconnect();
    this._closeMode();
  }

  _more(id) {
    if (id) this.dispatchEvent(new CustomEvent("hass-more-info", { detail: { entityId: id }, bubbles: true, composed: true }));
  }

  /* A change shown before the robot confirms it: the floor, or a setting. */
  _pend(k, v) {
    this._pending[k] = { v, t: Date.now() };
  }
  _shown(k, actual) {
    const p = this._pending[k];
    if (!p) return actual;
    if (p.v === actual || Date.now() - p.t > PENDING_MS) {
      delete this._pending[k];
      return actual;
    }
    return p.v;
  }

  _build() {
    const root = this.shadowRoot || this.attachShadow({ mode: "open" });
    if (this._config.layout === "mode") {
      root.innerHTML = `<style>${CSS}</style><ha-card><div class="body">
        <div class="label"><div class="slot"><ha-icon icon="mdi:tune-variant"></ha-icon></div><span class="t">${esc(this._config.title || "Cleaning mode")}</span></div>
        <div class="seg tabs"></div><div class="sets body"></div></div></ha-card>`;
      root.querySelector("ha-card").addEventListener("click", (e) => this._clickMode(e));
      this._built = true;
      this._keys = {};
      return;
    }
    root.innerHTML = `<style>${CSS}</style><ha-card><div class="body">
      <div class="head"><div class="shape" role="button" tabindex="0" aria-label="Vacuum details"><ha-icon></ha-icon></div>
        <div class="txt" data-e="${esc(this._config.entity)}" role="button" tabindex="0"><div class="nm"></div><div class="sc line"></div></div>
        <button class="pill batt"><ha-icon></ha-icon><span></span></button></div>
      <div class="msgs"></div>
      <div class="jt" hidden><div class="pct"></div><div class="pbar"><i></i></div></div>
      <div class="seg floors" hidden></div>
      <div class="map" role="button" tabindex="0" aria-label="Map" hidden><canvas></canvas><span class="loading" hidden>Loading map…</span></div>
      <div class="rooms"></div>
      <button class="modetile" hidden aria-haspopup="dialog"><div class="shape"><ha-icon icon="mdi:tune-variant"></ha-icon></div>
        <div class="txt"><div class="nm">Cleaning mode</div><div class="sc mode-line"></div></div><ha-icon class="chev" icon="mdi:chevron-right"></ha-icon></button>
      <div class="acts"></div>
      <div class="jobs"></div></div></ha-card>`;
    const card = root.querySelector("ha-card");
    card.addEventListener("click", (e) => this._click(e));
    card.addEventListener("keydown", (e) => {
      if ((e.key === "Enter" || e.key === " ") && e.target.matches?.(".txt, .shape, .map, .msg")) {
        e.preventDefault();
        this._click(e);
      }
    });
    this._mapEl = root.querySelector(".map");
    this._mapKey = null;
    this._imgs = {};
    this._roomsEl = root.querySelector(".rooms");
    if (typeof ResizeObserver !== "undefined") {
      this._ro = new ResizeObserver((es) => {
        for (const e of es) e.target === this._mapEl ? this._paintMap() : this._fitRooms();
      });
      this._ro.observe(this._mapEl);
      this._ro.observe(this._roomsEl);
    }
    document.fonts?.ready?.then(() => this._fitRooms());
    this._bindHold(root.querySelector(".acts"));
    this._built = true;
    this._keys = {};
  }

  _click(e) {
    const t = e.target;
    const tile = t.closest(".modetile");
    if (tile) {
      if (!tile.disabled) this._openMode();
      return;
    }
    if (t.closest(".shape")) return this._more(this._config.entity);
    const room = t.closest("[data-room]");
    if (room) {
      if (room.getAttribute("aria-disabled") === "true" || room.disabled) return;
      // Ids are numbers (Roborock segments) or strings (area ids): take the room's own.
      const id = (this._m?.rooms || []).find((r) => String(r.id) === room.dataset.room)?.id;
      if (id === undefined) return;
      this._sel.has(id) ? this._sel.delete(id) : this._sel.add(id);
      return this._render();
    }
    const floor = t.closest("[data-floor]");
    if (floor) {
      if (floor.disabled || floor.getAttribute("aria-pressed") === "true") return;
      return this._switchFloor(floor.dataset.floor);
    }
    const job = t.closest("[data-job]");
    if (job) {
      if (!job.disabled) this._job(job.dataset.job);
      return;
    }
    const act = t.closest(".acts .pill");
    if (act) {
      if (act.disabled || this._held) {
        this._held = false;
        return;
      }
      return this._action(act.dataset.k);
    }
    if (t.closest(".map")) return this._more(this._m?.image?.id);
    if (t.closest(".batt")) return this._more(this._found.battery);
    const v = t.closest("[data-e]");
    if (v) this._more(v.dataset.e);
  }

  /* Hold the Auto clean pill for its more-info (a tap asks, then toggles it). */
  _bindHold(box) {
    let timer = null;
    const cancel = () => {
      clearTimeout(timer);
      timer = null;
    };
    box.addEventListener("pointerdown", (e) => {
      const b = e.target.closest(".pill[data-k='auto']");
      if (!b || (e.button !== undefined && e.button !== 0)) return;
      this._held = false;
      cancel();
      timer = setTimeout(() => {
        timer = null;
        this._held = true;
        this._more(this._config.auto_clean);
      }, 500);
    });
    ["pointerup", "pointercancel", "pointerleave"].forEach((t) => box.addEventListener(t, cancel));
    box.addEventListener("contextmenu", (e) => e.target.closest(".pill[data-k='auto']") && e.preventDefault());
    box.addEventListener("touchend", (e) => this._held && e.preventDefault());
  }

  _render() {
    if (!this._config || !this._hass) return;
    if (!this._built) this._build();
    const hass = this._hass;
    const be = BACKENDS[backendFor(hass, this._config)];
    if (!this._found || this._regRef !== hass.entities || be !== this._be || (be.needsBattery && !this._found.battery)) {
      this._be = be;
      this._found = discover(hass, this._config, be.keys);
      this._regRef = hass.entities;
    }
    if (this._config.layout === "mode") return this._paintMode(this.shadowRoot, this._keys);
    inkSchedule(this, ".txt");
    this._be.load(this);
    const m = this._be.model(this);
    this._m = m;
    const root = this.shadowRoot;
    const set = (sel, v, html = false) => {
      const n = root.querySelector(sel);
      if (n && (html ? n._h !== v : n.textContent !== v)) html ? ((n.innerHTML = v), (n._h = v)) : (n.textContent = v);
    };
    const offline = m.key === "offline";
    const busy = BUSY.includes(m.key);

    // Head: state circle, name · state, the line, battery.
    const shape = root.querySelector(".shape");
    shape.style.background = tint(m.state.color, 20);
    const ic = shape.querySelector("ha-icon");
    if (ic.getAttribute("icon") !== m.state.icon) ic.setAttribute("icon", m.state.icon);
    ic.style.color = m.state.color;
    // Name · state; on a narrow card the state wraps whole, the dot staying with the name.
    set(".nm", `${esc(m.name)}<span class="st">&nbsp;· <span class="w">${esc(m.state.word)}</span></span>`, true);
    // Each part stays whole ("28 min" never splits); the line breaks only between parts.
    set(".line", m.line.map((p) => `<span class="p"${p.e ? ` data-e="${esc(p.e)}"` : ""}>${esc(p.t)}</span>`).join("&nbsp;· "), true);
    const batt = root.querySelector(".batt");
    batt.hidden = m.battery === null;
    if (m.battery !== null) {
      const b = m.battery;
      const lvl = Math.max(10, Math.min(100, Math.round(b / 10) * 10));
      const icon = m.charging ? `mdi:battery-charging-${lvl === 100 ? 100 : lvl}` : lvl === 100 ? "mdi:battery" : `mdi:battery-${lvl}`;
      const bi = batt.querySelector("ha-icon");
      if (bi.getAttribute("icon") !== icon) bi.setAttribute("icon", icon);
      bi.style.color = b <= 15 ? C.red : b <= 30 ? C.amber : C.green;
      batt.classList.toggle("low", b <= 15 && !m.charging);
      set(".batt span", `${fmt(b)}%`);
    }

    // What needs you.
    const msgKey = m.msgs.map((x) => x.text + x.c).join("|");
    if (msgKey !== this._keys.msgs) {
      set(".msgs", m.msgs
        .map((x) => `<div class="msg" role="button" tabindex="0" data-e="${esc(x.e || "")}" style="background:${tint(x.c, 10)};color:${tx(x.c, 85)}">
          <ha-icon icon="mdi:alert-circle-outline" style="color:${x.c}"></ha-icon><span>${esc(x.text)}</span></div>`).join(""), true);
      this._keys.msgs = msgKey;
    }

    // The job: progress, time and area while cleaning or paused.
    const jt = root.querySelector(".jt");
    const showJob = (m.key === "cleaning" || m.key === "paused") && m.progress !== null;
    jt.hidden = !showJob;
    if (showJob) {
      const p = Math.max(0, Math.min(100, m.progress));
      const f = this._found;
      const e = (id, t) => (id ? `<span data-e="${esc(id)}">${esc(t)}</span>` : esc(t));
      const bits = [m.time !== null ? e(f.time, mins(m.time)) : "", m.area !== null ? e(f.area, `${fmt(m.area, 1)} m²`) : ""].filter(Boolean).join(" · ");
      set(".pct", `${e(f.progress, `${fmt(p)}%`)}<span class="when">${bits}</span>`, true);
      const bar = root.querySelector(".pbar i");
      bar.style.width = `${p}%`;
      bar.style.background = m.state.color;
    }

    // Floors (the robot's loaded map): only while it isn't on a job, at the dock included. A switch shows at once.
    const floors = root.querySelector(".floors");
    floors.hidden = !m.floors.length || busy || m.dockBusy || !this._found.map_select;
    if (!floors.hidden) {
      const fk = m.floors.join("|");
      if (fk !== this._keys.floors) {
        floors.innerHTML = m.floors.map((f) => `<button data-floor="${esc(f)}">${esc(f)}</button>`).join("");
        this._keys.floors = fk;
      }
      floors.querySelectorAll("button").forEach((b) => {
        const on = String(b.dataset.floor === m.mapName);
        if (b.getAttribute("aria-pressed") !== on) b.setAttribute("aria-pressed", on);
        b.disabled = offline;
      });
    }
    if (m.mapName !== this._lastMap) {
      this._sel.clear();
      this._lastMap = m.mapName;
    }

    // Map, with every floor's picture loaded ahead.
    this._preload();
    const map = root.querySelector(".map");
    map.hidden = !!this._config.hide_map || !m.image;
    if (!map.hidden) this._syncMap(m.image);
    map.querySelector(".loading").hidden = !this._pending.floor;

    // Rooms: tap to add to a clean. While a job runs they show where the robot is.
    const rooms = root.querySelector(".rooms");
    rooms.hidden = !!this._config.hide_rooms;
    if (!rooms.hidden) {
      const rk = m.rooms.map((r) => `${r.id}:${r.name}`).join("|");
      if (rk !== this._keys.rooms) {
        rooms.innerHTML = m.rooms
          .map((r) => `<button class="chip" data-room="${r.id}"><ha-icon></ha-icon><span>${esc(this._config.rooms?.[r.name]?.name || r.name)}</span></button>`)
          .join("");
        this._keys.rooms = rk;
        this._fitRooms();
      }
      for (const id of [...this._sel]) if (!m.rooms.some((r) => r.id === id)) this._sel.delete(id);
      rooms.querySelectorAll(".chip").forEach((b) => {
        const r = m.rooms.find((x) => String(x.id) === b.dataset.room);
        const on = this._sel.has(r.id) && !busy;
        b.classList.toggle("sel", on);
        b.classList.toggle("now", busy && !!m.room && r.name === m.room);
        b.setAttribute("aria-pressed", String(on));
        b.setAttribute("aria-disabled", String(busy));
        b.disabled = offline;
        const icon = on ? "mdi:check" : this._config.rooms?.[r.name]?.icon || r.icon || roomIcon(this._hass, this._config, r.name);
        const ri = b.querySelector("ha-icon");
        if (ri.getAttribute("icon") !== icon) ri.setAttribute("icon", icon);
      });
    }

    // Cleaning mode tile: what the next clean will use; a tap opens the app-style sheet.
    const tileEl = root.querySelector(".modetile");
    tileEl.hidden = !!this._config.hide_mode || !this._be.hasMode(this);
    if (!tileEl.hidden) {
      set(".mode-line", this._be.modeParts(this).map((p) => `<span class="p">${esc(p)}</span>`).join("&nbsp;· "), true);
      tileEl.disabled = offline;
    }
    if (this._sheet) this._paintMode(this._sheet.root, this._sheet.keys);

    // Buttons for the state, rebuilt only when the set changes (taps are never lost).
    const n = this._sel.size;
    const acts = [];
    if (m.key === "cleaning") acts.push(["pause", "Pause", "mdi:pause", C.red], ["dock", "Dock", "mdi:home-import-outline", C.grey]);
    else if (m.key === "paused") acts.push(["resume", "Resume", "mdi:play", C.orange], ["dock", "Dock", "mdi:home-import-outline", C.grey]);
    else if (m.key === "returning") acts.push(["pause", "Pause", "mdi:pause", C.red]);
    else {
      acts.push(["clean", n ? `Clean ${n} room${n > 1 ? "s" : ""}` : "Clean entire floor", "mdi:play", C.orange]);
      // One control per job: Dock only while the robot is away from the dock.
      if (hass.states[this._config.entity]?.state !== "docked") acts.push(["dock", "Dock", "mdi:home-import-outline", C.grey]);
    }
    if (this._config.auto_clean) acts.push(["auto", autoLabel(this._config, m.auto?.state === "on"), autoIcon(m.auto?.state === "on"), null]);
    const ak = acts.map((a) => a[0]).join();
    const box = root.querySelector(".acts");
    if (ak !== this._keys.acts) {
      box.style.setProperty("--n", String(acts.length));
      box.innerHTML = acts
        .map(([k, , icon, color]) => {
          const go = k === "clean" || k === "resume";
          return `<button class="pill${go ? " go" : ""}" data-k="${k}"><ha-icon icon="${icon}"${color && !go ? ` style="color:${color}"` : ""}></ha-icon><span></span></button>`;
        })
        .join("");
      this._keys.acts = ak;
    }
    for (const [k, label] of acts) {
      const b = box.querySelector(`[data-k="${k}"]`);
      const sp = b.querySelector("span");
      if (sp.textContent !== label) sp.textContent = label;
      if (b.disabled !== offline) b.disabled = offline;
      if (k === "auto") {
        const on = m.auto?.state === "on";
        const ic = b.querySelector("ha-icon");
        if (ic.getAttribute("icon") !== autoIcon(on)) ic.setAttribute("icon", autoIcon(on));
        b.classList.toggle("on", on);
        b.setAttribute("aria-pressed", String(on));
        b.disabled = !m.auto || DEAD.includes(m.auto.state);
      }
    }

    // The dock's jobs, only while the robot is docked: Empty, Wash mop, Dry mop. Each glows while it
    // runs (e.g. after stopping a clean early with Dock).
    const jobsBox = root.querySelector(".jobs");
    const docked = hass.states[this._config.entity]?.state === "docked";
    const jobs = docked && !this._config.hide_dock_actions ? JOBS.filter(([k]) => this._found[k] && hass.states[this._found[k]]) : [];
    const jk = jobs.map((j) => j[0]).join();
    if (jk !== this._keys.jobs) {
      jobsBox.style.setProperty("--n", String(jobs.length || 1));
      jobsBox.innerHTML = jobs.map(([k, icon]) => `<button data-job="${k}"><ha-icon icon="${icon}"></ha-icon><span></span></button>`).join("");
      this._keys.jobs = jk;
    }
    for (const [k, , idle, running] of jobs) {
      const b = jobsBox.querySelector(`[data-job="${k}"]`);
      const s = hass.states[this._found[k]]?.state;
      const on = s === "on";
      const sp = b.querySelector("span");
      const label = on ? running : idle;
      if (sp.textContent !== label) sp.textContent = label;
      b.classList.toggle("run", on);
      b.setAttribute("aria-pressed", String(on));
      b.disabled = DEAD.includes(s);
    }
  }

  /* The room grid's columns, so that every name fits on one line. A pill is its text + 8px +
     16px icon + 6px gap + 12px. Even columns (at least 150px) as wide as the longest pill while
     two or more fit; else two columns each as wide as its own longest pill (the rest shared
     out evenly); else one column – where only a name wider than the card wraps. */
  _fitRooms() {
    const rooms = this._roomsEl;
    if (!rooms || rooms.hidden) return;
    const W = rooms.clientWidth;
    const spans = [...rooms.querySelectorAll(".chip span")];
    if (!W || !spans.length) return;
    rooms.classList.remove("wrap");
    const ws = spans.map((s) => Math.ceil(s.scrollWidth) + 43);
    const max = Math.max(150, ...ws);
    let cols;
    if (2 * max + 8 <= W) cols = `repeat(auto-fill, minmax(${max}px, 1fr))`;
    else {
      const col = (k) => Math.max(0, ...ws.filter((_, i) => i % 2 === k));
      cols = ws.length > 1 && col(0) + col(1) + 8 <= W ? "repeat(2, minmax(max-content, 1fr))" : "minmax(0, 1fr)";
      rooms.classList.toggle("wrap", cols === "minmax(0, 1fr)" && max > W);
    }
    if (rooms.style.gridTemplateColumns !== cols) rooms.style.gridTemplateColumns = cols;
  }

  async _job(k) {
    const id = this._found[k];
    const on = this._hass.states[id]?.state === "on";
    const c = DOCK_CONFIRM[k]?.[on ? "stop" : "start"];
    const icon = JOBS.find((j) => j[0] === k)?.[1] || "mdi:robot-vacuum";
    // The dialog takes the colour of the button you tapped (a job glows orange while it runs).
    if (c && !(await this._ask(c.title, on ? "mdi:stop-circle-outline" : icon, C.orange, c.text, c.label))) return;
    return this._call("switch", on ? "turn_off" : "turn_on", { entity_id: id }, `${on ? "stop" : "start"} the dock`);
  }

  /* ---- Cleaning mode panel (layout: mode) ---- */

  _modeRows() {
    const hass = this._hass;
    const f = this._found;
    const st = (id) => (id ? hass.states[id] : undefined);
    const v = st(this._config.entity);
    const live = (k, x) => this._shown(k, DEAD.includes(x) ? null : x ?? null);
    const mode = live("mode", st(f.mode)?.state);
    const fan = live("fan", v?.attributes?.fan_speed);
    const water = live("water", st(f.mop_water)?.state);
    const route = live("route", st(f.mop_route)?.state);
    const rows = [];
    // Suction for Vacuum and Vac & mop (Max+ only in Vacuum); scrub & water for Mop and Vac & mop;
    // Fast and Standard routes always, Deep and Deep+ only in Mop – as in the Roborock app.
    if (v?.attributes?.fan_speed_list && mode !== "mop")
      rows.push({ k: "fan", label: "Suction power", cur: fan, icons: FAN_ICON,
        opts: offer(v.attributes.fan_speed_list, fan, ORDER.fan).filter((o) => o !== "max_plus" || mode === "vacuum" || o === fan) });
    if (st(f.mop_water) && mode !== "vacuum")
      rows.push({ k: "water", label: "Scrub intensity & water flow", cur: water, icons: WATER_ICON, opts: offer(st(f.mop_water).attributes?.options, water, ORDER.water) });
    rows.push({ k: "count", label: "Cleaning count", cur: String(getCount(this._config.entity)), opts: ["1", "2"], text: (o) => `×${o}`,
      value: (o) => `${o} time${o === "1" ? "" : "s"}` });
    if (st(f.mop_route))
      rows.push({ k: "route", label: "Route", cur: route, svg: true,
        opts: offer(st(f.mop_route).attributes?.options, route, ORDER.route).filter((o) => !["deep", "deep_plus"].includes(o) || mode === "mop" || o === route) });
    return { mode, rows };
  }

  _paintMode(root, keys) {
    const hass = this._hass;
    const v = hass.states[this._config.entity];
    const offline = !v || DEAD.includes(v.state);
    const { tabs: modes, mode, rows } = this._be.modeModel(this);

    const tabs = root.querySelector(".tabs");
    tabs.hidden = !modes.length;
    const tk = modes.join();
    if (tk !== keys.tabs) {
      tabs.innerHTML = modes.map((x) => `<button data-set="mode" data-v="${x}">${esc(optLabel(x))}</button>`).join("");
      keys.tabs = tk;
    }
    tabs.querySelectorAll("button").forEach((b) => {
      b.setAttribute("aria-pressed", String(b.dataset.v === mode));
      b.disabled = offline;
    });

    const box = root.querySelector(".sets");
    const rk = rows.map((r) => `${r.k}:${r.list ? "list:" : ""}${r.opts.join(",")}`).join("|");
    if (rk !== keys.rows) {
      box.innerHTML = rows
        .map((r) => `<div class="set" data-k="${r.k}"><div class="k">${esc(r.label)}<b></b></div><div class="seg${r.list ? " list" : ""}">${r.opts
          .map((o) => {
            const label = r.text ? r.text(o) : optLabel(o);
            const inner = r.icons?.[o] ? `<ha-icon icon="${r.icons[o]}"></ha-icon>` : r.svg && routeSvg(o) ? routeSvg(o) : esc(label);
            return `<button data-set="${r.k}" data-v="${esc(o)}" title="${esc(label)}" aria-label="${esc(label)}">${inner}</button>`;
          }).join("")}</div></div>`)
        .join("");
      keys.rows = rk;
    }
    for (const r of rows) {
      const sect = box.querySelector(`[data-k="${r.k}"]`);
      const val = r.cur === null || r.cur === undefined ? "" : r.value ? r.value(r.cur) : optLabel(r.cur);
      const b = sect.querySelector(".k b");
      if (b.textContent !== val) b.textContent = val;
      sect.querySelectorAll("button").forEach((x) => {
        x.setAttribute("aria-pressed", String(x.dataset.v === r.cur));
        x.disabled = offline && r.k !== "count";
      });
    }
  }

  /* "Vac & mop · Turbo · Intense mop", plus "· ×2" – what the tile says. */
  _modeSummary() {
    return this._modeParts().join(" · ");
  }

  _modeParts() {
    const { mode, rows } = this._modeRows();
    const cur = (k) => rows.find((r) => r.k === k)?.cur;
    const fan = cur("fan");
    const water = cur("water");
    const parts = [
      mode ? optLabel(mode) : "",
      fan && !["off"].includes(fan) ? optLabel(fan) : "",
      water && water !== "off" ? `${optLabel(water)} mop` : "",
      getCount(this._config.entity) === 2 ? "×2" : "",
    ].filter(Boolean);
    return parts.length ? parts : ["Set the mode"];
  }

  _openMode() {
    if (this._sheet) return;
    const host = document.createElement("rvc-mode-sheet");
    const root = host.attachShadow({ mode: "open" });
    root.innerHTML = `<style>${MODE_SHEET_CSS}</style><div class="backdrop"></div>
      <div class="dialog" role="dialog" aria-modal="true" aria-label="Cleaning mode">
        <div class="row"><div class="glyph" style="background:${tint(C.teal, 20)}"><ha-icon icon="mdi:tune-variant" style="color:${C.teal}"></ha-icon></div>
          <div class="title">Cleaning mode</div>
          <button class="x" aria-label="Close"><ha-icon icon="mdi:close"></ha-icon></button></div>
        <div class="seg tabs"></div><div class="sets"></div></div>`;
    const onKey = (e) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        this._closeMode();
      }
    };
    root.querySelector(".backdrop").addEventListener("click", () => this._closeMode());
    root.querySelector(".x").addEventListener("click", () => this._closeMode());
    root.querySelector(".dialog").addEventListener("click", (e) => this._clickMode(e));
    document.addEventListener("keydown", onKey, true);
    document.body.appendChild(host);
    this._sheet = { host, root, onKey, keys: {} };
    this._paintMode(root, this._sheet.keys);
    root.querySelector(".x").focus();
  }

  _closeMode() {
    const sh = this._sheet;
    if (!sh) return;
    document.removeEventListener("keydown", sh.onKey, true);
    sh.host.remove();
    this._sheet = null;
  }

  async _clickMode(e) {
    const b = e.target.closest("button[data-set]");
    if (!b || b.disabled || b.getAttribute("aria-pressed") === "true") return;
    const k = b.dataset.set;
    const v = b.dataset.v;
    const id = this._config.entity;
    if (k === "count") return setCount(id, Number(v));
    // Show the choice at once; the robot's answer confirms it (or it falls back after a while,
    // or at once if the robot refuses it).
    const pick = this._be.pick(this, k, v);
    if (!pick) return;
    this._pend(pick.key, pick.value);
    this._render();
    if (pick.call && !(await this._call(...pick.call)) && this._pending[pick.key]?.v === pick.value) {
      delete this._pending[pick.key];
      this._render();
    }
  }

  /* Rooms and segment ids per map, from roborock.get_maps (or the maps: option). */
  _loadMaps() {
    if (this._config.maps) {
      if (!this._maps)
        this._maps = this._config.maps.map((x) => ({ name: x.name, rooms: Object.entries(x.rooms || {}).map(([id, name]) => ({ id: Number(id), name })) }));
      return;
    }
    const opts = (this._hass.states[this._found?.map_select]?.attributes?.options || []).join("|");
    const stale = this._maps && this._mapsFor !== opts;
    const retry = !this._maps && this._mapsTried && Date.now() - this._mapsTried > 60000;
    if (this._mapsLoading || (this._maps && !stale) || (this._mapsTried && !retry && !stale)) return;
    if (typeof this._hass.callWS !== "function") return;
    this._mapsLoading = true;
    this._mapsTried = Date.now();
    const id = this._config.entity;
    this._hass
      .callWS({ type: "call_service", domain: "roborock", service: "get_maps", target: { entity_id: id }, return_response: true })
      .then((r) => {
        const maps = r?.response?.[id]?.maps;
        if (Array.isArray(maps)) {
          this._maps = maps.map((x) => ({ name: x.name, rooms: Object.entries(x.rooms || {}).map(([sid, name]) => ({ id: Number(sid), name })) }));
          this._mapsFor = opts;
        }
      })
      .catch(() => {})
      .finally(() => {
        this._mapsLoading = false;
        this._render();
      });
  }

  /* The rooms of an area vacuum: the Home Assistant areas mapped to its segments. The registry
     entry's options.vacuum.area_mapping ({area_id: [segment ids]}) is read with
     config/entity_registry/get – open to every user, unlike vacuum/get_segments, which is admin
     only. Read on the first render and again whenever the entity's registry entry changes; a
     failed read is tried again after a minute. No mapping means no rooms grid; whole cleans
     work as ever. */
  _loadAreas() {
    const hass = this._hass;
    const ref = hass.entities?.[this._config.entity];
    if (this._areasLoading || typeof hass.callWS !== "function") return;
    const retry = this._areaFailed && Date.now() - this._areaTried > 60000;
    if (this._areaTried && this._areaRef === ref && !retry) return;
    this._areasLoading = true;
    this._areaRef = ref;
    this._areaTried = Date.now();
    this._areaFailed = false;
    hass
      .callWS({ type: "config/entity_registry/get", entity_id: this._config.entity })
      .then((r) => {
        const map = r?.options?.vacuum?.area_mapping;
        this._areas = map && typeof map === "object" ? Object.keys(map).filter((a) => Array.isArray(map[a]) && map[a].length) : [];
      })
      .catch(() => {
        this._areaFailed = true;
      })
      .finally(() => {
        this._areasLoading = false;
        this._render();
      });
  }

  /* The room clean this card started, while it runs: named in the header. Dropped once the vacuum
     has been busy and stopped, or if it never started. */
  _startedRooms() {
    const s = this._started;
    if (!s) return null;
    if (BUSY.includes(this._hass.states[this._config.entity]?.state)) s.seen = true;
    else if (s.seen || Date.now() - s.t > STARTED_GRACE_MS) return (this._started = null);
    return s;
  }

  /* Every floor's picture, loaded once per version of the map (the URL's token rotates, the
     picture doesn't), so a floor switch paints from memory. A picture that fails to load is
     tried again on a later update, at most every 10 s. */
  _preload() {
    if (typeof Image === "undefined" || this._config.hide_map) return;
    for (const id of this._found.images || []) {
      const s = this._hass.states[id];
      const src = pictureUrl(s);
      if (!src) continue;
      const key = `${id}|${s.state}`;
      const had = this._imgs[key];
      if (had && !(had.failed && Date.now() - had.failed > 10000)) continue;
      const img = new Image();
      img.decoding = "async";
      const entry = { img, crop: null, ready: false, failed: 0 };
      this._imgs[key] = entry;
      img.onerror = () => {
        if (this._imgs[key] === entry) entry.failed = Date.now();
      };
      img.onload = () => {
        entry.crop = cropBox(img);
        entry.ready = true;
        // Older versions of this floor's picture are no longer needed.
        for (const k of Object.keys(this._imgs)) if (k.startsWith(`${id}|`) && k !== key && this._imgs[k].ready) delete this._imgs[k];
        if (this._mapKey === key || this._nextKey === key) this._paintMap();
      };
      img.src = src;
    }
  }

  _syncMap(image) {
    const s = this._hass.states[image.id];
    const key = `${image.id}|${s?.state}`;
    if (key === this._mapKey) return;
    // Keep showing the current picture until the next one is ready, unless the floor changed.
    const entry = this._imgs[key];
    if (entry?.ready || !this._mapKey || !this._mapKey.startsWith(`${image.id}|`)) {
      this._mapKey = key;
      this._paintMap();
    } else this._nextKey = key;
  }

  _paintMap() {
    if (this._nextKey && this._imgs[this._nextKey]?.ready) {
      this._mapKey = this._nextKey;
      this._nextKey = null;
    }
    const entry = this._imgs?.[this._mapKey];
    const box = this._mapEl;
    const cv = box?.querySelector("canvas");
    if (!cv || box.hidden) return;
    if (!entry?.ready) {
      cv.width = 0;
      return;
    }
    const pad = 8;
    const W = box.clientWidth - pad * 2;
    const H = box.clientHeight - pad * 2;
    const c = entry.crop;
    if (W <= 0 || H <= 0 || !c?.w || !c?.h) return;
    const sc = Math.min(W / c.w, H / c.h);
    const w = Math.round(c.w * sc);
    const h = Math.round(c.h * sc);
    const dpr = window.devicePixelRatio || 1;
    cv.width = Math.round(w * dpr);
    cv.height = Math.round(h * dpr);
    cv.style.width = `${w}px`;
    cv.style.height = `${h}px`;
    const ctx = cv.getContext("2d");
    if (!ctx) return;
    ctx.imageSmoothingQuality = "high";
    ctx.clearRect(0, 0, cv.width, cv.height);
    ctx.drawImage(entry.img, c.x, c.y, c.w, c.h, 0, 0, cv.width, cv.height);
  }

  /* What a clean will use, for the confirmation: "Vac & mop · Turbo · Standard mop". */
  _settingsText() {
    const hass = this._hass;
    const f = this._found;
    const mode = hass.states[f.mode]?.state;
    const fan = hass.states[this._config.entity]?.attributes?.fan_speed;
    const water = hass.states[f.mop_water]?.state;
    return [
      mode && !DEAD.includes(mode) ? optLabel(mode) : "",
      fan && mode !== "mop" ? optLabel(fan) : "",
      water && !DEAD.includes(water) && water !== "off" && mode !== "vacuum" ? `${optLabel(water)} mop` : "",
    ].filter(Boolean).join(" · ");
  }

  _ask(title, icon, color, text, confirmLabel) {
    return confirmDialog({ title, icon, color, text, confirmLabel });
  }

  async _switchFloor(name) {
    const ok = await this._ask(`Switch to ${name}`, "mdi:layers-outline", C.teal, `Place the robot on the ${name}, then confirm.`, "Confirm");
    if (!ok) return;
    // The robot may have started a job while the dialog was open; it would refuse the new map.
    if (BUSY.includes(this._m?.key) || this._m?.dockBusy)
      return this._notify(`Couldn't switch to the ${name}: the robot is busy. Try again once it has finished.`);
    this._sel.clear();
    this._pend("floor", name);
    this._render();
    if (!(await this._call("select", "select_option", { entity_id: this._found.map_select, option: name }, `switch to the ${name}`))) {
      // Back to the floor the robot is really on, at once.
      delete this._pending.floor;
      this._render();
    }
  }

  /* Every button asks first except Pause (the user's choice). */
  async _action(k) {
    const id = this._config.entity;
    const m = this._m;
    const how = this._be.settings(this);
    if (k === "clean") {
      const segs = [...this._sel];
      const twice = this._be.count && getCount(id) === 2;
      // ×2 with no rooms picked: every room on the floor, twice.
      const all = !segs.length && twice ? m.rooms.map((r) => r.id) : [];
      const names = segs.map((s) => m.rooms.find((r) => r.id === s)?.name).filter(Boolean);
      const list = names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}` : names[0];
      const times = twice ? ", twice" : "";
      const ok = await this._ask(
        segs.length ? `Clean ${segs.length} room${segs.length > 1 ? "s" : ""}` : "Clean entire floor",
        "mdi:play", C.orange,
        segs.length ? `${list}${times}${how ? `, ${how}` : ""}.` : `Every room${m.mapName ? ` on the ${m.mapName}` : ""}${times}${how ? `, ${how}` : ""}.`,
        "Clean",
      );
      if (!ok) return;
      this._sel.clear();
      this._render();
      return this._be.clean(this, segs, twice, all);
    }
    if (k === "pause") return this._call("vacuum", "pause", { entity_id: id }, "pause the robot");
    if (k === "resume") {
      if (await this._ask("Resume", "mdi:play", C.orange, "The robot carries on with the paused clean.", "Resume")) this._call("vacuum", "start", { entity_id: id }, "resume the clean");
      return;
    }
    if (k === "dock") {
      const ends = ["cleaning", "paused"].includes(m.key);
      // Orange like every action that sets the robot moving; the warning is in the words.
      const ok = await this._ask("Return to the dock", "mdi:home-import-outline", C.orange,
        ends ? "This ends the current clean. The robot goes back to the dock." : "The robot goes back to the dock.", "Dock");
      if (ok) this._call("vacuum", "return_to_base", { entity_id: id }, "send the robot to the dock");
      return;
    }
    if (k === "auto") {
      const a = this._config.auto_clean;
      const on = this._hass.states[a]?.state === "on";
      const label = this._config.auto_clean_name || "Auto clean";
      // Teal both ways, like the pill: turning an automation off is not a warning.
      const ok = await this._ask(on ? `Turn off ${label}` : `Turn on ${label}`, "mdi:account-arrow-right", C.teal,
        on ? `${label} stops until you turn it back on.` : `${label} runs again.`, on ? "Turn off" : "Turn on");
      if (!ok) return;
      const [domain] = a.split(".");
      const svc = ["automation", "input_boolean", "switch"].includes(domain) ? domain : "homeassistant";
      return this._call(svc, on ? "turn_off" : "turn_on", { entity_id: a }, `turn ${on ? "off" : "on"} ${label}`);
    }
  }

  /* A service call; true when it went through, else the error is shown (once: Home Assistant's
     own toast is off) and it is false. */
  async _call(domain, service, data, what = "do that") {
    try {
      await this._hass.callService(domain, service, data, undefined, false);
      return true;
    } catch (err) {
      this._notify(errorText(err, what));
      return false;
    }
  }

  _notify(message) {
    this.dispatchEvent(new CustomEvent("hass-notification", { detail: { message }, bubbles: true, composed: true }));
  }
}

async function registerRobotVacuumCard() {
  await window.customElements.whenDefined("home-assistant");
  const registry = window.customElements;
  if (registry.get(RVC_TAG)) return;
  registry.define(RVC_TAG, RobotVacuumCard);
  window.customCards = window.customCards || [];
  window.customCards.push({
    type: RVC_TAG,
    name: "Robot vacuum",
    description: "Robot vacuum (Roborock or a Matter vacuum): state, battery, map with floors, room cleaning and buttons – or (layout: mode) the cleaning mode, like the Roborock app.",
  });
  console.info(`%c ROBOT-VACUUM-CARD %c ${RVC_VERSION} `, "background:#2196f3;color:#fff", "");
}

registerRobotVacuumCard();
})();

/* ===== room-lights-card 1.6.0 ===== */
(() => {
/*
 * Room lights card – https://github.com/igiannakas/homeassistant-custom-cards
 *
 * Every room's lights in one card: an "All lights" switch in the header and a
 * tile per room underneath with its temperature, humidity and light level.
 * Tap a tile to switch the room, tap its icon to open the room's dashboard,
 * long-press for the room's individual lamps. Nothing asks first – lights are
 * cheap to switch back. Names are never cut: the grid takes as many columns as
 * the longest room name (with its presence) allows.
 * See cards/room-lights-card/README.md for every option.
 */

const RLC_VERSION = "1.6.0";
const RLC_TAG = "room-lights-card";

// One meaning per colour (design tokens → Colours): orange = lights, green = someone here,
// amber = early warning, red = a call for attention, grey = off.
const C = {
  grey: "var(--grey-color, #9e9e9e)",
  orange: "var(--orange-color, #ff9800)",
  red: "var(--red-color, #f44336)",
  blue: "var(--blue-color, #2196f3)",
  amber: "var(--amber-color, #ffc107)",
  green: "var(--green-color, #4caf50)",
};
const HOLD_MS = 500;
const HISTORY_DAYS = 3;
const MOVE_PX = 10;
// A tile around its text: 10px padding + 36px icon + 10px gap … 10px padding.

const tint = (c, p) => `color-mix(in srgb, ${c} ${p}%, transparent)`;
// Readable coloured text – mixed toward the text colour, never the raw colour on white.
const tx = (c, p = 70) => `color-mix(in srgb, ${c} ${p}%, var(--primary-text-color))`;
const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const list = (v) => (v === undefined || v === null || v === "" ? [] : Array.isArray(v) ? v.filter(Boolean) : [v]);
const isOn = (s) => !!s && s.state === "on";

/* "21.1/21.8°", "49/49%", "30 lx" – the unit once, each sensor's value in order. */
function reading(hass, ids, digits, unit, space) {
  const vals = list(ids).map((id) => {
    const s = hass.states[id];
    const n = s ? Number(s.state) : NaN;
    return s && s.state !== "" && isFinite(n)
      ? n.toLocaleString("en-GB", { minimumFractionDigits: digits, maximumFractionDigits: digits })
      : "–";
  });
  if (!vals.length) return null;
  return `${vals.join("/")}${space ? " " : ""}${unit}`;
}

/* Lamp label without the room's name: "Front living room lamp" in Living Room → "Front lamp". */
function lampName(friendly, room) {
  let n = String(friendly || "");
  if (room) {
    const re = new RegExp(room.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "ig");
    const stripped = n.replace(re, " ").replace(/\s+/g, " ").trim();
    if (stripped) n = stripped;
  }
  return n.charAt(0).toUpperCase() + n.slice(1);
}

/* "12m", "3h", "2d" – compact, so it fits beside the room name (the one place that keeps the
   short form; design tokens → Formats). */
function ago(ms) {
  const m = Math.max(0, Math.round(ms / 60000));
  if (m < 60) return `${m}m`;
  if (m < 1440) return `${Math.floor(m / 60)}h`;
  return `${Math.floor(m / 1440)}d`;
}

/*
 * Who is in the room: occupied → green motion sensor (someone home); empty → how long since
 * someone was there. Lights on in a room that has been empty for a while → amber (an early
 * warning), so lights left on stand out.
 */
function presenceModel(hass, room, lastSeen, warnMin, lightsOn) {
  const id = room.occupancy;
  if (!id) return null;
  const s = hass.states[id];
  if (!s || s.state === "unavailable" || s.state === "unknown") return { kind: "unknown", text: "" };
  if (s.state === "on") return { kind: "here", text: "" };
  const since = lastSeen ?? null;
  if (since === null) return { kind: "empty", text: "" };
  const ms = Date.now() - since;
  const warn = lightsOn && ms >= warnMin * 60000;
  return { kind: warn ? "warn" : "empty", text: ms > HISTORY_DAYS * 86400000 ? `${HISTORY_DAYS}d+` : ago(ms) };
}

function roomModel(hass, room) {
  const s = hass.states[room.entity];
  const on = isOn(s);
  const name = room.name || s?.attributes?.friendly_name || room.entity;
  return {
    name,
    on,
    missing: !s,
    icon: room.icon || s?.attributes?.icon || "mdi:lightbulb-group",
    window: list(room.window).some((id) => isOn(hass.states[id])),
    temp: reading(hass, room.temperature, 1, "°", false),
    hum: reading(hass, room.humidity, 0, "%", false),
    lux: reading(hass, room.illuminance, 0, "lx", true),
  };
}

/* The lamps behind a room switch (light groups and old-style groups both list them). */
function lamps(hass, room, viewIcons = {}) {
  const s = hass.states[room.entity];
  // Configured lamps, else the group's members, else the room's single light itself.
  const ids = list(room.lamps).length ? list(room.lamps) : list(s?.attributes?.entity_id).length ? list(s.attributes.entity_id) : [room.entity];
  return ids.map((id) => {
    const ls = hass.states[id];
    const on = isOn(ls);
    return {
      id,
      on,
      missing: !ls,
      name: lampName(ls?.attributes?.friendly_name || id, room.name),
      // Same icon as on the room's own dashboard view, else the entity's own icon.
      icon: viewIcons[id] || ls?.attributes?.icon || hass.entities?.[id]?.icon || (on ? "mdi:lightbulb" : "mdi:lightbulb-outline"),
    };
  });
}

/* Icons the room's own view uses for each entity ({ "light.tv": "mdi:television", … }). */
function iconsInView(view) {
  const map = {};
  const walk = (node) => {
    if (Array.isArray(node)) return node.forEach(walk);
    if (!node || typeof node !== "object") return;
    if (typeof node.entity === "string" && typeof node.icon === "string" && !node.icon.includes("{") && !map[node.entity])
      map[node.entity] = node.icon;
    Object.values(node).forEach(walk);
  };
  walk(view);
  return map;
}

/* "/lovelace/living-room" → that view's config (null when it cannot be read). */
async function loadView(hass, path) {
  const [dash, view] = String(path || "").split("?")[0].split("/").filter(Boolean);
  if (!dash) return null;
  try {
    const cfg = await hass.callWS({ type: "lovelace/config", url_path: dash === "lovelace" ? null : dash });
    const views = cfg?.views || [];
    return views.find((v) => v.path === view) || (/^\d+$/.test(view || "0") ? views[Number(view || 0)] : null) || null;
  } catch (e) {
    return null;
  }
}

/* ------------------------------------------------------------------------ */
/* Lamps sheet – same look as the other cards' dialogs                       */
/* ------------------------------------------------------------------------ */

// Same look as the other pop-ups on the dashboard (Boost heating, alarm): 20px title, 56px
// pill rows with a 36px icon on the left and 16px semibold text, 20px between blocks.
const SHEET_CSS = `
  /* Icons centre their glyph with flex. As a plain block, ha-icon lays its glyph out on a text line
     and it sits 0.4–3px low (design rule: glyphs are centred on their row, measured). */
  ha-icon { display: inline-flex; align-items: center; justify-content: center; }
  ha-icon[hidden] { display: none; }
  :host { position: fixed; inset: 0; z-index: 9999; display: flex; align-items: center; justify-content: center;
    font-family: var(--ha-font-family-body, Roboto, sans-serif); }
  .backdrop { position: absolute; inset: 0; background: rgba(0,0,0,.32); backdrop-filter: blur(6px);
    -webkit-backdrop-filter: blur(6px); animation: fade 160ms ease-out; }
  .dialog { position: relative; box-sizing: border-box; width: min(400px, calc(100vw - 32px)); max-height: calc(100vh - 48px);
    overflow: auto; padding: 25px 18px 18px; border-radius: 32px; color: var(--primary-text-color);
    background: color-mix(in srgb, var(--card-background-color, #fff) 94%, transparent);
    backdrop-filter: blur(20px); -webkit-backdrop-filter: blur(20px); box-shadow: 0 12px 40px rgba(0,0,0,.25);
    animation: pop 180ms cubic-bezier(.2,.9,.3,1.2); }
  .head { display: flex; align-items: center; gap: 6px; padding-left: 8px; }
  .glyph { flex: 0 0 42px; height: 42px; display: flex; align-items: center; justify-content: center; border-radius: 50%; }
  .glyph ha-icon { --mdc-icon-size: 24px; }
  /* Text is never cut: a long room or lamp name wraps (the row grows past 56px) instead. */
  .title { font-size: 20px; line-height: 26px; font-weight: 600; min-width: 0; overflow-wrap: break-word; }
  .list, .buttons { margin-top: 20px; display: grid; gap: 8px; }
  /* The actions are set apart from the lamp list by a divider and extra space. */
  .buttons { margin-top: 20px; padding-top: 20px; border-top: 1px solid var(--divider-color, rgba(0,0,0,.12)); }
  button { all: unset; box-sizing: border-box; width: 100%; display: flex; align-items: center; gap: 10px; min-height: 56px;
    padding: 6px 12px 6px 10px; border-radius: 28px; cursor: pointer; font-size: 16px; line-height: 24px; font-weight: 600;
    letter-spacing: .1px; background: rgba(var(--rgb-primary-text-color, 33,33,33), .07); color: var(--primary-text-color);
    -webkit-tap-highlight-color: transparent; }
  button .glyph { flex-basis: 36px; height: 36px; background: color-mix(in srgb, var(--grey-color, #9e9e9e) 20%, transparent); }
  button .glyph ha-icon { --mdc-icon-size: 22px; color: var(--grey-color, #9e9e9e); }
  /* Call to action, filled like "Boost heating": the lights colour with white text and icon. */
  button.open { background: ${C.orange}; color: #fff; }
  button.open .glyph { background: rgba(255,255,255,.2); }
  button.open .glyph ha-icon { color: #fff; }
  /* A sheet closes with a round ✕ at the right of its title row, out of the rows below it (the
     user's choice, 20 Oct 2026; design tokens → Dialogs). */
  .x { all: unset; box-sizing: border-box; flex: 0 0 42px; width: 42px; height: 42px; margin-left: auto; border-radius: 50%;
    display: flex; align-items: center; justify-content: center; cursor: pointer; color: var(--primary-text-color);
    background: rgba(var(--rgb-primary-text-color, 33,33,33), .1); -webkit-tap-highlight-color: transparent; }
  .x ha-icon { --mdc-icon-size: 24px; }
  .x:active { filter: brightness(.92); }
  .x:focus-visible { outline: 2px solid var(--primary-color); outline-offset: 2px; }
  button.open .nm, .lamp .nm { flex: 1; min-width: 0; overflow-wrap: break-word; }
  .sw { flex: 0 0 auto; width: 44px; height: 26px; border-radius: 13px; position: relative; background: var(--disabled-color, #bdbdbd);
    transition: background-color 160ms; }
  .sw::after { content: ""; position: absolute; top: 3px; left: 3px; width: 20px; height: 20px; border-radius: 50%; background: #fff;
    box-shadow: 0 1px 2px rgba(0,0,0,.25); transition: transform 160ms; }
  .lamp.on .sw { background: ${C.orange}; }
  .lamp.on .sw::after { transform: translateX(18px); }
  .lamp.missing { opacity: .5; }
  button:active { filter: brightness(.92); }
  button:focus-visible { outline: 2px solid var(--primary-color); outline-offset: 2px; }
  /* No lamps: a line under the title, on the title's line (8 + 42px glyph + 6px gap), like the
     text of every other dialog. */
  .list.none { margin-top: 12px; }
  .empty { margin-left: 56px; font-size: 15px; line-height: 21px; color: var(--secondary-text-color); }
  @keyframes fade { from { opacity: 0; } }
  @keyframes pop { from { opacity: 0; transform: scale(.94); } }
`;

// A plain controller around an undefined custom tag (attachShadow works on it), so nothing has to
// be registered in Home Assistant's scoped element registry.
class RoomLampsSheet {
  open(card, room) {
    this._card = card;
    this._room = room;
    this.host = document.createElement("rlc-lamps-sheet");
    const root = this.host.attachShadow({ mode: "open" });
    root.innerHTML = `<style>${SHEET_CSS}</style><div class="backdrop"></div>
      <div class="dialog" role="dialog" aria-modal="true">
        <div class="head"><div class="glyph"><ha-icon></ha-icon></div><div class="title"></div><button class="x" aria-label="Close"><ha-icon icon="mdi:close"></ha-icon></button></div>
        <div class="list"></div>
        ${room.navigation_path ? `<div class="buttons"><button class="open"><span class="glyph"><ha-icon></ha-icon></span><span class="nm"></span></button></div>` : ""}
      </div>`;
    // The sheet opens under the finger that is still holding the tile. When that finger lifts,
    // the browser sends a click to whatever is now under it – the backdrop – which would close
    // the sheet at once (or flip a lamp). Ignore taps until shortly after that finger is up.
    this._guard = true;
    this._release = () => {
      ["pointerup", "pointercancel", "touchend"].forEach((t) => document.removeEventListener(t, this._release, true));
      setTimeout(() => (this._guard = false), 350);
    };
    ["pointerup", "pointercancel", "touchend"].forEach((t) => document.addEventListener(t, this._release, true));
    root.addEventListener(
      "click",
      (e) => {
        if (!this._guard) return;
        e.stopPropagation();
        e.preventDefault();
      },
      true,
    );
    this._onKey = (e) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        this.close();
      }
    };
    root.querySelector(".backdrop").addEventListener("click", () => this.close());
    root.querySelector(".x").addEventListener("click", () => this.close());
    root.querySelector(".open")?.addEventListener("click", () => {
      this.close();
      card._navigate(room.navigation_path);
    });
    document.addEventListener("keydown", this._onKey, true);
    document.body.appendChild(this.host);
    this.update(card._hass);
    root.querySelector(".x").focus();
  }

  update(hass) {
    const root = this.host?.shadowRoot;
    if (!root || !hass) return;
    const m = roomModel(hass, this._room);
    const color = m.on ? C.orange : C.grey;
    const g = root.querySelector(".head .glyph");
    g.style.background = tint(color, 20);
    g.querySelector("ha-icon").setAttribute("icon", m.icon);
    g.querySelector("ha-icon").style.color = color;
    const title = root.querySelector(".title");
    if (title.textContent !== m.name) title.textContent = m.name;
    const open = root.querySelector(".open");
    if (open) {
      open.querySelector("ha-icon").setAttribute("icon", m.icon);
      // The title already names the room; the button doesn't repeat it.
      const label = "Open room";
      if (open.querySelector(".nm").textContent !== label) open.querySelector(".nm").textContent = label;
    }
    root.querySelector(".dialog").setAttribute("aria-label", m.name);

    const items = lamps(hass, this._room, this._card._viewIcons?.[this._room.navigation_path]?.map || {});
    const box = root.querySelector(".list");
    const keys = items.map((l) => l.id).join();
    if (box.dataset.keys !== keys) {
      box.dataset.keys = keys;
      box.classList.toggle("none", !items.length);
      box.innerHTML = items.length
        ? items
            .map((l) => `<button class="lamp" role="switch" data-id="${esc(l.id)}"><span class="glyph"><ha-icon></ha-icon></span>
              <span class="nm"></span><span class="sw"></span></button>`)
            .join("")
        : `<div class="empty">No separate lamps in this room.</div>`;
      box.querySelectorAll(".lamp").forEach((b) => b.addEventListener("click", () => this._card._toggle(b.dataset.id)));
    }
    items.forEach((l, i) => {
      const b = box.children[i];
      const c = l.on ? C.orange : C.grey;
      b.classList.toggle("on", l.on);
      b.classList.toggle("missing", l.missing);
      b.setAttribute("aria-checked", String(l.on));
      const gl = b.querySelector(".glyph");
      gl.style.background = tint(c, 20);
      gl.querySelector("ha-icon").setAttribute("icon", l.icon);
      gl.querySelector("ha-icon").style.color = c;
      const nm = b.querySelector(".nm");
      if (nm.textContent !== l.name) nm.textContent = l.name;
    });
  }

  close() {
    document.removeEventListener("keydown", this._onKey, true);
    this._release?.();
    this.host?.remove();
    if (this._card?._sheet === this) this._card._sheet = null;
  }
}

/* ------------------------------------------------------------------------ */

const CSS = `
  /* Icons centre their glyph with flex. As a plain block, ha-icon lays its glyph out on a text line
     and it sits 0.4–3px low (design rule: glyphs are centred on their row, measured). */
  ha-icon { display: inline-flex; align-items: center; justify-content: center; }
  ha-icon[hidden] { display: none; }
  :host { display: block; }
  /* Spacing follows Mushroom: everything inside starts 10px from the card edge. */
  ha-card { padding: 10px; }
  /* The All lights switch is the card's label row – same height, title and switch as the label row
     of every other card (40px row, 14px / 500 title, 40×24 switch), and the whole row toggles.
     Its icon is tappable, so it sits in a filled 36px circle like every other tappable icon. */
  .all { all: unset; box-sizing: border-box; width: 100%; display: flex; align-items: center; gap: 10px; min-height: 40px; padding: 0 0 8px;
    cursor: pointer; -webkit-tap-highlight-color: transparent; border-radius: 10px; }
  .all .hi { flex: 0 0 36px; width: 36px; height: 36px; border-radius: 50%; display: flex; align-items: center; justify-content: center;
    --mdc-icon-size: 24px; color: ${C.grey}; background: ${tint(C.grey, 20)}; transition: color 180ms, background-color 180ms; }
  .all.on .hi { color: ${C.orange}; background: ${tint(C.orange, 20)}; }
  .shape { position: relative; flex: 0 0 36px; width: 36px; height: 36px; border-radius: 50%; display: flex; align-items: center;
    justify-content: center; transition: background-color 180ms; }
  /* Same size as Mushroom / tile card icons: 36 px circle, 24 px icon. */
  .shape ha-icon { --mdc-icon-size: 24px; transition: color 180ms; }
  /* Text matches Mushroom / tile cards: names 14px medium, readings 12px regular, same colour.
     Nothing is cut off: a label too long for its box wraps instead. */
  .all .nm { position: relative; top: 1px; flex: 1; min-width: 0; font-size: 14px; line-height: 20px; font-weight: 500; letter-spacing: .1px; color: var(--primary-text-color);
    overflow-wrap: break-word; }
  .all .sw { flex: 0 0 auto; width: 40px; height: 24px; border-radius: 12px; position: relative; background: var(--disabled-color, #bdbdbd);
    transition: background-color 160ms; }
  .all .sw::after { content: ""; position: absolute; top: 2px; left: 2px; width: 20px; height: 20px; border-radius: 50%; background: #fff;
    box-shadow: 0 1px 2px rgba(0,0,0,.25); transition: transform 160ms; }
  .all.on .sw { background: ${C.orange}; }
  .all.on .sw::after { transform: translateX(16px); }
  /* Rooms: \`columns\` even columns (two by default). */
  .rooms { display: grid; grid-template-columns: repeat(var(--cols, 2), minmax(0, 1fr)); grid-auto-rows: 1fr; gap: 8px; }
  .room { position: relative; min-width: 0; border-radius: 10px; background: rgba(var(--rgb-primary-text-color, 33,33,33), .04);
    container-type: inline-size; cursor: pointer; -webkit-tap-highlight-color: transparent; user-select: none;
    -webkit-user-select: none; -webkit-touch-callout: none; touch-action: manipulation; }
  .tile { display: flex; align-items: center; gap: 10px; height: 100%; box-sizing: border-box; padding: 11px 10px; min-height: 58px; }
  .room .shape { cursor: pointer; }
  /* With a room view, the icon is its own button (it opens the room): keyboard and focus too. */
  .room .shape[role="button"]:focus-visible { outline: 2px solid var(--primary-color); outline-offset: 1px; }
  .badge { position: absolute; top: -3px; right: -3px; width: 16px; height: 16px; border-radius: 50%; display: none;
    align-items: center; justify-content: center; background: ${C.red}; }
  .badge ha-icon { --mdc-icon-size: 11px; color: #fff; }
  .badge.on { display: flex; }
  .txt { flex: 1; min-width: 0; }
  /* Presence sits on the name's own line, at its end, so it always lines up with the room title
     (as it always has). A name too long for the space left wraps onto a second line – it is
     never cut, and the presence stays beside its first line. */
  .top { display: flex; align-items: flex-start; gap: 6px; min-width: 0; }
  .room .nm { flex: 1; min-width: 0; font-size: 14px; line-height: 20px; font-weight: 500; letter-spacing: .1px; color: var(--primary-text-color);
    overflow-wrap: break-word; }
  .pres { flex: 0 0 auto; display: none; align-items: center; gap: 2px; height: 20px; font-size: 12px; line-height: 20px;
    font-weight: 500; letter-spacing: .4px; color: var(--secondary-text-color); white-space: nowrap; }
  .pres.show { display: inline-flex; }
  .pres ha-icon { --mdc-icon-size: 16px; }
  /* Someone here: green, like a person at home in Home Assistant. Lights on and nobody here for
     a while: amber, an early warning (the icon in full colour, the time readable). */
  .pres.here { color: ${C.green}; }
  .pres.warn { color: ${tx(C.amber, 70)}; }
  .pres.warn ha-icon { color: ${C.amber}; }
  /* Readings wrap only between their parts ("21.1/21.8°" stays whole). */
  .m { display: flex; flex-wrap: wrap; column-gap: 9px; font-size: 12px; line-height: 16px; letter-spacing: .4px; color: var(--secondary-text-color); }
  .g { display: flex; flex-wrap: wrap; column-gap: 9px; min-width: 0; }
  .g:empty { display: none; }
  .v { display: inline-flex; align-items: center; gap: 2px; white-space: nowrap; }
  .v ha-icon { --mdc-icon-size: 14px; }
  /* The lights are the point of the card: readings are secondary. Their numbers use the quiet
     secondary grey; temperature and humidity icons keep their literal colours, faded towards
     grey, and the light level's sun is the quiet reading-icon grey (amber means a warning).
     Rooms with lights on get a faint warm tint, so a lit room stands out on its own. */
  .v.t ha-icon { color: color-mix(in srgb, ${C.orange} 55%, ${C.grey}); }
  .v.h ha-icon { color: color-mix(in srgb, ${C.blue} 55%, ${C.grey}); }
  .v.l ha-icon { color: color-mix(in srgb, var(--secondary-text-color) 55%, transparent); }
  .room.lit { background: color-mix(in srgb, ${C.orange} 10%, transparent); }
  .room.missing .nm { color: var(--secondary-text-color); }
  /* Press feedback without moving anything: a scale-down shrinks the target under the
     finger and taps near the edge would be lost. */
  .all:active, .room:active { filter: brightness(.92); }
  .all:focus-visible, .room:focus-visible { outline: 2px solid var(--primary-color); outline-offset: 1px; }
  /* While the card measures (one frame, never painted): names, presence and readings on one line
     at their natural width. */
  .measure .m, .measure .g { flex-wrap: nowrap; }
  /* When any room's readings do not fit on one line (the card measures this), every tile
     switches together: temperature on one line, humidity + light level on the next. All tiles
     keep the same height (grid-auto-rows: 1fr) even if one room has more sensors. */
  .stack .m { flex-direction: column; }
  .stack .g { column-gap: 7px; }
  .stack .tile { padding: 11px 8px; gap: 8px; }
  /* When a room's name and its presence don't fit on one line (measured), every tile takes the
     phone spacing – 6px sides and a 6px gap – so the name stays on one line and the tiles keep
     their height ("Second Bedroom · 18m" on a 440px phone). Text sizes never change. */
  .tight .tile { padding: 11px 6px; gap: 6px; }
  /* A phone-width tile (~170px) keeps more room for the name and its presence: 6px sides and a
     6px gap, as before, two-line readings or not. Text sizes don't change. */
  @container (max-width: 175px) { .tile, .stack .tile { padding: 11px 6px; gap: 6px; } }
`;

class RoomLightsCard extends HTMLElement {
  static getStubConfig(hass) {
    const lights = Object.keys(hass?.states || {}).filter((id) => id.startsWith("light.")).slice(0, 2);
    return { entity: "", rooms: lights.map((id) => ({ entity: id })) };
  }

  // Visual editor: a custom element, because Home Assistant's built-in list editor drops
  // fields that take several entities (the temperature / humidity / light sensors).
  static getConfigElement() {
    return document.createElement(RLC_EDITOR_TAG);
  }

  setConfig(config) {
    if (!config) throw new Error("Missing configuration");
    if (config.rooms !== undefined && !Array.isArray(config.rooms)) throw new Error("rooms must be a list");
    this._config = { ...config, rooms: (config.rooms || []).filter((r) => r && r.entity) };
    this._presenceSig = undefined;
    this._built = false;
    if (this._hass) this._render();
  }

  set hass(hass) {
    this._hass = hass;
    if (this._config) this._trackPresence();
    this._render();
    this._sheet?.update(hass);
  }

  getCardSize() {
    return 1 + Math.ceil((this._config?.rooms?.length || 0) / 2) * 1.5;
  }

  getGridOptions() {
    return { columns: "full", rows: "auto" };
  }

  disconnectedCallback() {
    this._sheet?.close();
    this._ro?.disconnect();
    clearInterval(this._tick);
  }

  _build() {
    const root = this.shadowRoot || this.attachShadow({ mode: "open" });
    const rooms = this._config.rooms;
    const header = this._config.entity
      ? `<button class="all" role="switch"><ha-icon class="hi" icon="mdi:home-lightbulb"></ha-icon>
          <span class="nm"></span><span class="sw"></span></button>`
      : "";
    root.innerHTML = `<style>${CSS}</style><ha-card>${header}
      <div class="rooms" style="--cols:${this._cols()}">
        ${rooms
          .map(
            (r, i) => `<div class="room" role="button" tabindex="0" data-i="${i}"><div class="tile">
              <div class="shape"${r.navigation_path ? ` role="button" tabindex="0"` : ""}><ha-icon></ha-icon><span class="badge"><ha-icon icon="mdi:window-open-variant"></ha-icon></span></div>
              <div class="txt"><div class="top"><div class="nm"></div><span class="pres"></span></div>
                <div class="m"><span class="g"></span><span class="g"></span></div></div>
            </div></div>`,
          )
          .join("")}
      </div></ha-card>`;
    if (!rooms.length) root.querySelector(".rooms").style.display = "none";
    root.querySelector(".all")?.addEventListener("click", () => this._toggleAll());
    root.querySelectorAll(".room").forEach((el) => this._bindRoom(el, rooms[Number(el.dataset.i)]));
    this._el = {
      all: root.querySelector(".all"),
      grid: root.querySelector(".rooms"),
      rooms: [...root.querySelectorAll(".room")],
    };
    this._built = true;
    this._colsKey = undefined;
    // Names are measured in the dashboard's font: fit again once it has loaded.
    document.fonts?.ready?.then(() => this._fit());
    if (this.isConnected) this.connectedCallback();
  }

  /* Tap = switch the room; tap on the icon = open the room; hold = lamps sheet. The same from the
     keyboard: Enter / Space on the tile switches it, on its icon opens the room. */
  _bindRoom(el, room) {
    let timer = null;
    let start = null;
    let held = false;
    const cancel = () => {
      clearTimeout(timer);
      timer = null;
    };
    el.addEventListener("pointerdown", (e) => {
      if (e.button !== undefined && e.button !== 0) return;
      held = false;
      start = [e.clientX, e.clientY];
      cancel();
      timer = setTimeout(() => {
        timer = null;
        held = true;
        this._haptic("medium");
        this._openSheet(room);
      }, HOLD_MS);
    });
    el.addEventListener("pointermove", (e) => {
      if (timer && start && Math.hypot(e.clientX - start[0], e.clientY - start[1]) > MOVE_PX) cancel();
    });
    ["pointerup", "pointercancel", "pointerleave"].forEach((t) => el.addEventListener(t, cancel));
    el.addEventListener("contextmenu", (e) => e.preventDefault());
    el.addEventListener("click", (e) => {
      if (held) {
        held = false;
        return;
      }
      if (e.composedPath().some((n) => n.classList?.contains("shape")) && room.navigation_path) {
        this._navigate(room.navigation_path);
        return;
      }
      this._toggle(room.entity, this._roomName(room));
    });
    el.addEventListener("keydown", (e) => {
      if (e.key !== "Enter" && e.key !== " ") return;
      e.preventDefault();
      if (room.navigation_path && e.target.classList?.contains("shape")) return this._navigate(room.navigation_path);
      this._toggle(room.entity, this._roomName(room));
    });
  }

  // For messages: the room's name, never an entity id.
  _roomName(room) {
    return room.name || this._hass?.states[room.entity]?.attributes?.friendly_name || "the room";
  }

  _render() {
    inkSchedule(this, ".tile .txt");
    if (!this._config || !this._hass) return;
    if (!this._built) this._build();
    const hass = this._hass;
    // Only touch the DOM when something changed: Home Assistant pushes state several times a
    // second, and replacing text under a finger can swallow the tap.
    const set = (node, text) => {
      if (node.textContent === text) return false;
      node.textContent = text;
      return true;
    };
    // Anything that changes a tile's width needs (name, presence, readings) → fit again.
    let changed = false;

    if (this._el.all) {
      const s = hass.states[this._config.entity];
      const on = isOn(s);
      this._el.all.classList.toggle("on", on);
      this._el.all.setAttribute("aria-checked", String(on));
      set(this._el.all.querySelector(".nm"), this._config.name || "All lights");
    }

    this._config.rooms.forEach((room, i) => {
      const el = this._el.rooms[i];
      const m = roomModel(hass, room);
      const color = m.on ? C.orange : C.grey;
      el.classList.toggle("missing", m.missing);
      el.classList.toggle("lit", m.on);
      const shape = el.querySelector(".shape");
      shape.style.backgroundColor = tint(color, 20);
      const icon = shape.querySelector(":scope > ha-icon");
      if (icon.getAttribute("icon") !== m.icon) icon.setAttribute("icon", m.icon);
      icon.style.color = color;
      el.querySelector(".badge").classList.toggle("on", m.window);
      if (room.navigation_path && shape.getAttribute("aria-label") !== `Open ${m.name}`) shape.setAttribute("aria-label", `Open ${m.name}`);
      if (set(el.querySelector(".nm"), m.name)) changed = true;
      const pr = presenceModel(hass, room, this._lastSeen?.[room.occupancy], this._warnMin(), m.on);
      const pel = el.querySelector(".pres");
      const phtml = !pr || pr.kind === "unknown" ? ""
        : pr.kind === "here" ? `<ha-icon icon="mdi:motion-sensor"></ha-icon>`
        : `${pr.kind === "warn" ? `<ha-icon icon="mdi:motion-sensor-off"></ha-icon>` : ""}${esc(pr.text)}`;
      if (pel.dataset.h !== phtml) {
        pel.innerHTML = phtml;
        pel.dataset.h = phtml;
        changed = true;
      }
      pel.className = `pres${phtml ? " show" : ""}${pr ? ` ${pr.kind}` : ""}`;
      pel.title = !pr ? "" : pr.kind === "here" ? "Someone is here"
        : pr.kind === "warn" ? `Lights on, nobody here for ${pr.text}` : pr.text ? `Last seen ${pr.text} ago` : "";
      el.setAttribute("aria-label", `${m.name}: ${m.missing ? "not found" : m.on ? "on" : "off"}`);
      const [g1, g2] = el.querySelectorAll(".g");
      const html1 = m.temp ? this._v("t", "mdi:thermometer", m.temp) : "";
      const html2 = (m.hum ? this._v("h", "mdi:water-percent", m.hum) : "") + (m.lux ? this._v("l", "mdi:white-balance-sunny", m.lux) : "");
      if (g1.dataset.h !== html1) {
        g1.innerHTML = html1;
        g1.dataset.h = html1;
        changed = true;
      }
      if (g2.dataset.h !== html2) {
        g2.innerHTML = html2;
        g2.dataset.h = html2;
        changed = true;
      }
    });
    if (changed) this._fit();
  }

  /* Once per frame after a change: one line of readings per tile if every room's fit, otherwise
     two lines for all of them; then, if a room's name and presence still don't fit on one line,
     the tighter phone spacing for every tile, so the name stays on one line. Measured in one go
     (never painted in between). Without layout (tests) nothing is measured and the CSS default
     stays: \`columns\` even columns, readings wrapping between their parts. A name that doesn't fit
     even then wraps – it is never cut and never shrunk. */
  _fit() {
    if (this._fitQueued) return;
    this._fitQueued = true;
    requestAnimationFrame(() => {
      this._fitQueued = false;
      const card = this.shadowRoot?.querySelector("ha-card");
      if (!card || !card.isConnected) return;
      const over = (el) => el.scrollWidth > el.clientWidth + 1;
      card.classList.remove("stack", "tight");
      card.classList.add("measure");
      const stack = [...card.querySelectorAll(".m, .g")].some(over);
      card.classList.remove("measure");
      card.classList.toggle("stack", stack);
      // Names: read where they actually land (a name 0.4px too wide still wraps; rounded widths
      // miss it). Tighter spacing stays only if it puts a wrapped name back on one line.
      const wrapped = () => [...card.querySelectorAll(".room .nm")].filter((n) => n.getBoundingClientRect().height > 30).length;
      const before = wrapped();
      if (before) {
        card.classList.add("tight");
        if (wrapped() >= before) card.classList.remove("tight");
      }
    });
  }


  _cols() {
    return Math.max(1, Math.min(4, Number(this._config.columns) || 2));
  }

  connectedCallback() {
    // Keeps the "12m" counters moving.
    clearInterval(this._tick);
    if (this._config?.rooms?.some((r) => r.occupancy)) this._tick = setInterval(() => this._hass && this._render(), 60000);
    if (typeof ResizeObserver === "undefined") return;
    // Only width matters; the height changes this causes must not trigger another pass.
    this._ro =
      this._ro ||
      new ResizeObserver((entries) => {
        const w = Math.round(entries[entries.length - 1].contentRect.width);
        if (w === this._fitWidth) return;
        this._fitWidth = w;
        this._fit();
      });
    const card = this.shadowRoot?.querySelector("ha-card");
    if (card) this._ro.observe(card);
  }

  _warnMin() {
    const n = Number(this._config.empty_warning);
    // Short by default: automations often switch empty rooms off within minutes, and a few
    // minutes is still long enough to ride out a presence sensor's brief drop-outs.
    return isFinite(n) && n >= 0 && this._config.empty_warning !== "" && this._config.empty_warning != null ? n : 2;
  }

  /*
   * When did each room last have someone in it? A live switch to "off" gives it directly; after a
   * restart the sensor's last change is the restart, so the answer comes from the history instead
   * (the end of the last "on" period in the past few days).
   */
  _trackPresence() {
    const ids = [...new Set(this._config.rooms.map((r) => r.occupancy).filter(Boolean))];
    if (!ids.length || !this._hass) return;
    this._lastSeen = this._lastSeen || {};
    const sig = ids.map((id) => `${id}:${this._hass.states[id]?.state}`).join();
    if (sig === this._presenceSig) return;
    const first = this._presenceSig === undefined;
    const prev = this._presenceStates || {};
    this._presenceSig = sig;
    this._presenceStates = Object.fromEntries(ids.map((id) => [id, this._hass.states[id]?.state]));
    if (!first) {
      // Someone just left a room: that moment is the "last seen".
      for (const id of ids) {
        if (prev[id] === "on" && this._presenceStates[id] === "off") this._lastSeen[id] = Date.parse(this._hass.states[id].last_changed);
      }
      return;
    }
    this._loadHistory(ids);
  }

  async _loadHistory(ids) {
    const hass = this._hass;
    if (!hass?.callWS) return;
    const start = new Date(Date.now() - HISTORY_DAYS * 86400000).toISOString();
    try {
      const h = await hass.callWS({
        type: "history/history_during_period",
        start_time: start,
        entity_ids: ids,
        minimal_response: true,
        no_attributes: true,
        significant_changes_only: false,
      });
      for (const id of ids) {
        const rows = h?.[id] || [];
        const t = (r) => (r.lu ?? r.lc ?? 0) * 1000 || Date.parse(r.last_changed || r.last_updated || 0);
        let last = -1;
        rows.forEach((r, i) => {
          if ((r.s ?? r.state) === "on") last = i;
        });
        if (last >= 0 && last < rows.length - 1) this._lastSeen[id] = t(rows[last + 1]);
        else if (last < 0) this._lastSeen[id] = Date.now() - HISTORY_DAYS * 86400000 - 1;
      }
    } catch (e) {
      // History not available: fall back to the sensor's own last change.
      for (const id of ids) {
        const s = hass.states[id];
        if (s && s.state === "off") this._lastSeen[id] = Date.parse(s.last_changed);
      }
    }
    this._render();
  }

  _v(cls, icon, text) {
    return `<span class="v ${cls}"><ha-icon icon="${icon}"></ha-icon>${esc(text)}</span>`;
  }

  _openSheet(room) {
    this._sheet?.close();
    this._sheet = new RoomLampsSheet();
    this._sheet.open(this, room);
    this._mirrorIcons(room);
  }

  /* Read the lamp icons from the room's own view (cached for 5 minutes), then redraw. */
  async _mirrorIcons(room) {
    const path = room.navigation_path;
    if (!path || !this._hass) return;
    this._viewIcons = this._viewIcons || {};
    const cached = this._viewIcons[path];
    if (cached && Date.now() - cached.at < 300000) return;
    const view = await loadView(this._hass, path);
    this._viewIcons[path] = { at: Date.now(), map: view ? iconsInView(view) : {} };
    this._sheet?.update(this._hass);
  }

  /* Header: anything on → everything off; all off → everything on. No confirmation. */
  _toggleAll() {
    const s = this._hass.states[this._config.entity];
    this._haptic("light");
    this._call(isOn(s) ? "turn_off" : "turn_on", this._config.entity, this._config.name || "all lights");
  }

  /* name: what a failure message calls it (the room's or lamp's name, never an entity id). */
  _toggle(entity, name) {
    const s = this._hass.states[entity];
    this._haptic("light");
    this._call(isOn(s) ? "turn_off" : "turn_on", entity, name || s?.attributes?.friendly_name || "the light");
  }

  /* Home Assistant's own message when it gives one, else "Couldn't turn on Kitchen." */
  async _call(service, entity, name) {
    const [domain] = entity.split(".");
    const d = domain === "light" || domain === "switch" ? domain : "homeassistant";
    try {
      await this._hass.callService(d, service, { entity_id: entity });
    } catch (err) {
      this._fire("hass-notification", { message: err?.message || `Couldn't turn ${service === "turn_off" ? "off" : "on"} ${name}.` });
    }
  }

  _navigate(path) {
    history.pushState(null, "", path);
    this._fire("location-changed", { replace: false });
  }

  _haptic(kind) {
    this._fire("haptic", kind);
  }

  _fire(type, detail) {
    this.dispatchEvent(new CustomEvent(type, { detail, bubbles: true, composed: true }));
  }
}

/* ------------------------------------------------------------------------ */
/* Visual editor                                                             */
/* ------------------------------------------------------------------------ */

const RLC_EDITOR_TAG = "room-lights-card-editor";
const MULTI = ["temperature", "humidity", "illuminance", "lamps"];

const HEADER_SCHEMA = [
  { type: "grid", name: "", schema: [
    { name: "entity", selector: { entity: { domain: ["group", "light", "switch"] } } },
    { name: "name", selector: { text: {} } },
  ] },
  { name: "empty_warning", selector: { number: { min: 0, max: 240, step: 1, mode: "box", unit_of_measurement: "min" } } },
];
const ROOM_SCHEMA = [
  { type: "grid", name: "", schema: [
    { name: "name", selector: { text: {} } },
    { name: "icon", selector: { icon: {} } },
  ] },
  { name: "entity", required: true, selector: { entity: { domain: ["light", "switch", "group"] } } },
  { name: "navigation_path", selector: { navigation: {} } },
  { name: "temperature", selector: { entity: { domain: "sensor", multiple: true } } },
  { name: "humidity", selector: { entity: { domain: "sensor", multiple: true } } },
  { name: "illuminance", selector: { entity: { domain: "sensor", multiple: true } } },
  { name: "occupancy", selector: { entity: { domain: "binary_sensor" } } },
  { name: "window", selector: { entity: { domain: "binary_sensor" } } },
  { name: "lamps", selector: { entity: { domain: ["light", "switch"], multiple: true } } },
];
const EDITOR_LABELS = {
  entity: "Lights (light, switch or group)",
  name: "Name",
  icon: "Icon",
  navigation_path: "Icon tap goes to",
  temperature: "Temperature sensors",
  humidity: "Humidity sensors",
  illuminance: "Light level sensors",
  window: "Window sensor (red badge when open)",
  occupancy: "Occupancy sensor",
  empty_warning: "Flag lights left on in an empty room after (minutes)",
  lamps: "Lamps for the long-press list (optional)",
};
const EDITOR_HELPERS = {
  temperature: "Add more than one to show them all, in order (e.g. 21.1/21.8°).",
  lamps: "Leave empty to use the members of the room's group.",
  occupancy: "Green icon while someone is here, otherwise how long since they were (12m, 3h, 2d).",
  empty_warning: "Default 2. Lights on in a room empty this long turn its time amber.",
};

const EDITOR_CSS = `
  :host { display: block; }
  .rooms-title { margin: 20px 0 8px; font-size: 16px; font-weight: 500; color: var(--primary-text-color); }
  details { border: 1px solid var(--divider-color, rgba(0,0,0,.12)); border-radius: 12px; margin-bottom: 8px;
    background: var(--card-background-color, #fff); }
  summary { list-style: none; display: flex; align-items: center; gap: 12px; padding: 10px 12px; cursor: pointer; }
  summary::-webkit-details-marker { display: none; }
  summary .ic { flex: 0 0 36px; height: 36px; border-radius: 50%; display: flex; align-items: center; justify-content: center;
    background: color-mix(in srgb, var(--grey-color, #9e9e9e) 20%, transparent); color: var(--grey-color, #9e9e9e); }
  summary .ic ha-icon { --mdc-icon-size: 24px; }
  summary .t { flex: 1; min-width: 0; }
  summary .t1 { font-size: 14px; font-weight: 500; color: var(--primary-text-color); overflow-wrap: break-word; }
  summary .t2 { font-size: 12px; color: var(--secondary-text-color); overflow-wrap: anywhere; }
  summary .chev { --mdc-icon-size: 24px; color: var(--secondary-text-color); transition: transform 150ms; }
  details[open] summary .chev { transform: rotate(180deg); }
  .body { padding: 4px 12px 12px; }
  .tools { display: flex; justify-content: flex-end; gap: 4px; margin-top: 8px; }
  button { all: unset; box-sizing: border-box; cursor: pointer; display: inline-flex; align-items: center; gap: 6px;
    height: 36px; padding: 0 12px; border-radius: 18px; font-size: 14px; font-weight: 500; color: var(--primary-text-color); }
  button ha-icon { --mdc-icon-size: 20px; color: var(--secondary-text-color); }
  button:hover { background: rgba(var(--rgb-primary-text-color, 33,33,33), .06); }
  button:disabled { opacity: .35; cursor: default; background: none; }
  button.icon { padding: 0; width: 36px; justify-content: center; }
  button.delete ha-icon { color: var(--error-color, #db4437); }
  button.add { color: var(--primary-color); border: 1px solid var(--divider-color, rgba(0,0,0,.12)); }
  button.add ha-icon { color: var(--primary-color); }
  button:focus-visible { outline: 2px solid var(--primary-color); }
`;

/* Ink alignment (design rule): every line of a text block starts on the title's vertical line,
   measured on ink rather than boxes. A reading icon's glyph has its own side bearing inside its
   box (the thermometer 4px, the water drop 3.5px) and so does a leading "1"; each gets the
   margin that puts its ink under the title's first letter. The margin depends only on the glyph,
   not on where it sits, so it holds when a line wraps. */
const INK = { ctx: undefined, units: new Map() };
const inkCtx = () => {
  if (INK.ctx === undefined)
    INK.ctx = /jsdom/i.test(navigator.userAgent) ? null : document.createElement("canvas").getContext("2d");
  return INK.ctx;
};
const inkVisible = (el) => !el.hidden && getComputedStyle(el).display !== "none";
// The first thing drawn in el: a text node or an ha-icon.
function inkLead(el) {
  for (const n of el.childNodes) {
    if (n.nodeType === 3) {
      if (n.textContent.trim()) return { text: n };
    } else if (n.nodeType === 1 && inkVisible(n)) {
      if (n.localName === "ha-icon") return { icon: n };
      const r = inkLead(n);
      if (r) return r;
    }
  }
  return null;
}
// Left side bearing (px) of a text node's first character, in its own font.
function inkText(node) {
  const ctx = inkCtx();
  if (!ctx) return null;
  const cs = getComputedStyle(node.parentElement);
  ctx.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
  return -ctx.measureText(node.textContent.trim()[0]).actualBoundingBoxLeft;
}
// Left side bearing (px) of an icon's glyph; null until the icon has loaded.
function inkIcon(hi) {
  const svg = hi.shadowRoot?.querySelector("ha-svg-icon")?.shadowRoot?.querySelector("svg");
  if (!svg) return null;
  const name = hi.getAttribute("icon") || "";
  let u = INK.units.get(name);
  if (u === undefined) {
    let b;
    try {
      b = (svg.querySelector("g") || svg).getBBox();
    } catch (e) {
      return null;
    }
    if (!b.width) return null;
    u = b.x / (svg.viewBox?.baseVal?.width || 24);
    if (name) INK.units.set(name, u);
  }
  return u * (parseFloat(getComputedStyle(svg).width) || 0);
}
const inkSet = (el, px) => {
  const v = Math.abs(px) > 0.2 ? `${px.toFixed(2)}px` : "";
  if (el.style.marginLeft !== v) el.style.marginLeft = v;
};
// Align every block (title line first, then its lines); false while an icon is still loading.
function inkAlign(blocks) {
  let done = true;
  for (const b of blocks) {
    const lines = [...b.children].filter(inkVisible);
    const t = lines.length > 1 ? inkLead(lines[0]) : null;
    if (!t || !t.text) continue;
    const ref = inkText(t.text);
    if (ref === null) return true; // no canvas (tests): leave the layout alone
    for (const line of lines.slice(1)) {
      for (const hi of line.querySelectorAll(".v > ha-icon")) {
        const l = inkIcon(hi);
        if (l === null) done = false;
        else inkSet(hi, ref - l);
      }
      const lead = inkLead(line);
      if (lead && lead.text) inkSet(line, ref - inkText(lead.text));
    }
  }
  return done;
}
// Re-align after a render, once per frame; retries while icons load, then calls after().
function inkSchedule(host, selector, after) {
  if (host._inkQueued) return;
  host._inkQueued = true;
  requestAnimationFrame(() => {
    host._inkQueued = false;
    const root = host.shadowRoot;
    if (!root) return;
    const done = inkAlign(root.querySelectorAll(selector));
    if (after) after();
    host._inkTries = done ? 0 : (host._inkTries || 0) + 1;
    if (!done && host._inkTries < 20) setTimeout(() => inkSchedule(host, selector, after), 150);
  });
}

class RoomLightsCardEditor extends HTMLElement {
  setConfig(config) {
    this._config = JSON.parse(JSON.stringify(config || {}));
    if (!Array.isArray(this._config.rooms)) this._config.rooms = [];
    this._render();
  }

  set hass(hass) {
    this._hass = hass;
    this.shadowRoot?.querySelectorAll("ha-form").forEach((f) => (f.hass = hass));
  }

  /* Several-sensor fields always go to the form as lists (YAML may hold a single string). */
  _roomData(room) {
    const d = { ...room };
    for (const k of MULTI) if (d[k] !== undefined) d[k] = list(d[k]);
    return d;
  }

  _render() {
    const root = this.shadowRoot || this.attachShadow({ mode: "open" });
    const rooms = this._config.rooms;
    // Typing in a field sends the config round-trip through Home Assistant; rebuilding the
    // forms then would drop the cursor. Rebuild only when rooms are added, removed or moved.
    if (this._shown === rooms.length && !this._dirty) {
      this._header.data = this._config;
      rooms.forEach((r, i) => {
        this._forms[i].data = this._roomData(r);
        this._summary(i);
      });
      return;
    }
    this._dirty = false;
    const open = new Set(this._open || []);
    root.innerHTML = `<style>${EDITOR_CSS}</style><div class="header"></div>
      <div class="rooms-title">Rooms</div><div class="list"></div>
      <button class="add"><ha-icon icon="mdi:plus"></ha-icon>Add room</button>`;
    this._header = this._form(HEADER_SCHEMA, this._config, (v) => {
      const next = { ...this._config, ...v };
      for (const k of ["entity", "name", "empty_warning"]) if (next[k] === "" || next[k] === undefined || next[k] === null) delete next[k];
      this._commit(next);
    }, { entity: "All lights switch (group)", name: "Header label (default: All lights)" });
    root.querySelector(".header").appendChild(this._header);
    const box = root.querySelector(".list");
    this._forms = [];
    rooms.forEach((room, i) => {
      const det = document.createElement("details");
      if (open.has(i)) det.open = true;
      det.innerHTML = `<summary><span class="ic"><ha-icon></ha-icon></span><span class="t"><div class="t1"></div><div class="t2"></div></span>
        <ha-icon class="chev" icon="mdi:chevron-down"></ha-icon></summary>
        <div class="body"><div class="form"></div><div class="tools">
          <button class="icon up" title="Move up"><ha-icon icon="mdi:arrow-up"></ha-icon></button>
          <button class="icon down" title="Move down"><ha-icon icon="mdi:arrow-down"></ha-icon></button>
          <button class="delete" title="Remove room"><ha-icon icon="mdi:delete-outline"></ha-icon>Remove</button>
        </div></div>`;
      det.addEventListener("toggle", () => {
        this._open = [...box.children].map((d, j) => (d.open ? j : -1)).filter((j) => j >= 0);
      });
      const form = this._form(ROOM_SCHEMA, this._roomData(room), (v) => {
        const next = { ...v };
        for (const k of Object.keys(next)) {
          if (next[k] === "" || next[k] === undefined || next[k] === null || (Array.isArray(next[k]) && !next[k].length)) delete next[k];
        }
        // One sensor stays a plain entity id, as you would write it in YAML.
        for (const k of MULTI) if (Array.isArray(next[k]) && next[k].length === 1) next[k] = next[k][0];
        const roomsNext = this._config.rooms.slice();
        roomsNext[i] = next;
        this._commit({ ...this._config, rooms: roomsNext });
      });
      det.querySelector(".form").appendChild(form);
      det.querySelector(".up").disabled = i === 0;
      det.querySelector(".down").disabled = i === rooms.length - 1;
      det.querySelector(".up").addEventListener("click", () => this._move(i, -1));
      det.querySelector(".down").addEventListener("click", () => this._move(i, 1));
      det.querySelector(".delete").addEventListener("click", () => this._remove(i));
      box.appendChild(det);
      this._forms.push(form);
    });
    root.querySelector(".add").addEventListener("click", () => this._add());
    this._shown = rooms.length;
    rooms.forEach((_, i) => this._summary(i));
  }

  _form(schema, data, onChange, labels = {}) {
    const f = document.createElement("ha-form");
    f.hass = this._hass;
    f.schema = schema;
    f.data = data;
    f.computeLabel = (s) => labels[s.name] ?? EDITOR_LABELS[s.name] ?? s.name;
    f.computeHelper = (s) => EDITOR_HELPERS[s.name];
    f.addEventListener("value-changed", (e) => {
      e.stopPropagation();
      onChange(e.detail.value);
    });
    return f;
  }

  _summary(i) {
    const det = this.shadowRoot.querySelectorAll(".list > details")[i];
    if (!det) return;
    const r = this._config.rooms[i];
    const s = this._hass?.states?.[r.entity];
    det.querySelector(".ic ha-icon").setAttribute("icon", r.icon || s?.attributes?.icon || "mdi:lightbulb-group");
    det.querySelector(".t1").textContent = r.name || s?.attributes?.friendly_name || "New room";
    det.querySelector(".t2").textContent = r.entity || "Choose the room's lights";
  }

  _move(i, d) {
    const rooms = this._config.rooms.slice();
    const j = i + d;
    if (j < 0 || j >= rooms.length) return;
    [rooms[i], rooms[j]] = [rooms[j], rooms[i]];
    const open = new Set(this._open || []);
    const oi = open.has(i);
    const oj = open.has(j);
    open.delete(i);
    open.delete(j);
    if (oi) open.add(j);
    if (oj) open.add(i);
    this._open = [...open];
    this._dirty = true;
    this._commit({ ...this._config, rooms });
  }

  _remove(i) {
    const rooms = this._config.rooms.filter((_, j) => j !== i);
    this._open = (this._open || []).filter((j) => j !== i).map((j) => (j > i ? j - 1 : j));
    this._dirty = true;
    this._commit({ ...this._config, rooms });
  }

  _add() {
    const rooms = [...this._config.rooms, { entity: "" }];
    this._open = [...(this._open || []), rooms.length - 1];
    this._dirty = true;
    this._commit({ ...this._config, rooms });
  }

  _commit(config) {
    this._config = config;
    this._render();
    this.dispatchEvent(new CustomEvent("config-changed", { detail: { config }, bubbles: true, composed: true }));
  }
}

async function registerRoomLightsCard() {
  await window.customElements.whenDefined("home-assistant");
  const registry = window.customElements;
  if (registry.get(RLC_TAG)) return;
  if (!registry.get(RLC_EDITOR_TAG)) registry.define(RLC_EDITOR_TAG, RoomLightsCardEditor);
  registry.define(RLC_TAG, RoomLightsCard);
  window.customCards = window.customCards || [];
  window.customCards.push({
    type: RLC_TAG,
    name: "Room lights",
    description: "All lights switch plus a tile per room with temperature, humidity and light level.",
  });
  console.info(`%c ROOM-LIGHTS-CARD %c ${RLC_VERSION} `, "background:#ff9800;color:#fff", "");
}

registerRoomLightsCard();
})();

/* ===== vacuum-maintenance-card 2.7.0 ===== */
(() => {
/*
 * Vacuum maintenance card – https://github.com/igiannakas/homeassistant-custom-cards
 *
 * A robot vacuum's dock and consumables. First, what matters most: the dock's clean and dirty
 * water tanks as two tiles with a tank glyph (red when one needs you – refill it, empty it –
 * whether the tank's own sensor or the dock's error says so). Then the consumables in one row
 * of numbers: main brush, side brush, filter and sensors as the share of life left (hours when the life isn't known, e.g. the dock's brush
 * and strainer), what is due next, a quiet line for the dock (water tanks, auto-empty mode)
 * (the dock's own jobs – Empty, Wash mop, Dry mop – are on the robot vacuum card). Tap a number for the details
 * (hours left, about how many cleans that is at your average) and Reset after replacing (or
 * after cleaning, for the sensors, the dock brush and the strainer),
 * which asks first. Entities are found from the vacuum's device and its dock device.
 * See cards/vacuum-maintenance-card/README.md for every option.
 */

const VMC_VERSION = "2.7.0";
const VMC_TAG = "vacuum-maintenance-card";

const C = {
  grey: "var(--grey-color, #9e9e9e)",
  amber: "var(--amber-color, #ffc107)",
  red: "var(--red-color, #f44336)",
  orange: "var(--orange-color, #ff9800)",
  blue: "var(--blue-color, #2196f3)",
  teal: "var(--teal-color, #009688)",
  brown: "var(--brown-color, #795548)",
};
const tint = (c, p) => `color-mix(in srgb, ${c} ${p}%, transparent)`;
const tx = (c, p = 70) => `color-mix(in srgb, ${c} ${p}%, var(--primary-text-color))`;
const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const num = (v) => (v === null || v === undefined || v === "" || !isFinite(Number(v)) ? null : Number(v));
const fmt = (n, d = 0) => (n === null ? "–" : n.toLocaleString("en-GB", { minimumFractionDigits: d, maximumFractionDigits: d }));
const DEAD = ["unavailable", "unknown"];
const human = (s) => {
  const t = String(s || "").replace(/_/g, " ").trim();
  return t ? t[0].toUpperCase() + t.slice(1) : "";
};
// A duration sensor's value in hours, whatever its unit.
function hours(s) {
  const v = num(s?.state);
  if (v === null) return null;
  const u = String(s.attributes?.unit_of_measurement || "s");
  return (v * ({ s: 1, min: 60, h: 3600, d: 86400 }[u] || 1)) / 3600;
}
const hText = (h) => (h === null ? "–" : h > 0 && h < 1 ? "under 1 h" : `${fmt(Math.round(h))} h`);

/* Consumables. Life in hours of cleaning (Roborock's defaults); the dock's are unknown. The
   brushes and the filter are replaced; the sensors, the dock brush and the strainer are cleaned
   (clean: true), so their sheet says so ("Reset after cleaning"). */
const ITEMS = [
  { k: "main_brush", name: "Main brush", icon: "mdi:brush-variant", life: 300, tk: ["main_brush_time_left"], sfx: ["_main_brush_time_left"], reset: ["_reset_main_brush_consumable"] },
  { k: "side_brush", name: "Side brush", icon: "mdi:broom", life: 200, tk: ["side_brush_time_left"], sfx: ["_side_brush_time_left"], reset: ["_reset_side_brush_consumable"] },
  { k: "filter", name: "Filter", icon: "mdi:air-filter", life: 150, tk: ["filter_time_left"], sfx: ["_filter_time_left"], reset: ["_reset_air_filter_consumable", "_reset_filter_consumable"] },
  { k: "sensor", name: "Sensors", icon: "mdi:eye-outline", life: 30, tk: ["sensor_time_left"], sfx: ["_sensor_time_left"], reset: ["_reset_sensor_consumable"], clean: true, them: true },
  { k: "dock_brush", name: "Dock brush", icon: "mdi:brush", life: null, tk: ["cleaning_brush_time_left", "dock_maintenance_brush_time_left"], sfx: ["_maintenance_brush_time_left", "_cleaning_brush_time_left"], reset: ["_reset_cleaning_brush_consumable"], clean: true },
  { k: "strainer", name: "Dock strainer", icon: "mdi:filter-outline", life: null, tk: ["strainer_time_left", "dock_strainer_time_left"], sfx: ["_strainer_time_left"], reset: ["_reset_strainer_consumable"], clean: true },
];
const OTHER = {
  total_time: { domain: "sensor", tk: ["total_cleaning_time"], sfx: ["_total_cleaning_time"] },
  total_count: { domain: "sensor", tk: ["total_cleaning_count"], sfx: ["_total_cleaning_count"] },
  clean_box: { domain: "binary_sensor", tk: ["clean_box_empty", "dock_clean_water_box"], sfx: ["_clean_water_box"] },
  dirty_box: { domain: "binary_sensor", tk: ["dirty_box_full", "dock_dirty_water_box"], sfx: ["_dirty_water_box"] },
  dock_error: { domain: "sensor", tk: ["dock_error"], sfx: ["_dock_error"] },
  empty_mode: { domain: "select", tk: ["dust_collection_mode", "dock_empty_mode"], sfx: ["_empty_mode", "_dust_collection_mode"] },
};

function deviceEntityIds(hass, vacuumId) {
  const reg = hass.entities || {};
  const devId = reg[vacuumId]?.device_id;
  if (!devId) {
    const base = String(vacuumId).split(".")[1] || "";
    return Object.keys(hass.states).filter((id) => base && id.split(".")[1].includes(base));
  }
  const devs = hass.devices || {};
  const dev = devs[devId] || {};
  const own = (dev.identifiers || []).map(([d, i]) => `${d}|${i}_dock`);
  const dockIds = Object.values(devs)
    .filter((d) => d.id !== devId && ((d.identifiers || []).some(([x, i]) => own.includes(`${x}|${i}`)) || (dev.name && d.name === `${dev.name} Dock`)))
    .map((d) => d.id);
  return Object.values(reg)
    .filter((e) => e.device_id === devId || dockIds.includes(e.device_id))
    .map((e) => e.entity_id);
}

function pick(hass, ids, domain, tks, sfx) {
  const reg = hass.entities || {};
  const cands = ids.filter((id) => id.startsWith(`${domain}.`) && hass.states[id]);
  let hit = (tks || []).length ? cands.filter((id) => tks.includes(reg[id]?.translation_key)) : [];
  if (!hit.length) hit = cands.filter((id) => (sfx || []).some((s) => id.endsWith(s)));
  return hit.sort((a, b) => a.length - b.length)[0];
}

function discover(hass, cfg) {
  const ids = deviceEntityIds(hass, cfg.entity);
  const found = { items: {}, resets: {} };
  for (const it of ITEMS) {
    found.items[it.k] = cfg.entities?.[it.k] || pick(hass, ids, "sensor", it.tk, it.sfx);
    found.resets[it.k] = cfg.entities?.[`reset_${it.k}`] || pick(hass, ids, "button", [], it.reset);
  }
  for (const [k, spec] of Object.entries(OTHER)) found[k] = cfg.entities?.[k] || pick(hass, ids, spec.domain, spec.tk, spec.sfx);
  return found;
}

function model(hass, cfg, found) {
  const lives = { ...Object.fromEntries(ITEMS.map((i) => [i.k, i.life])), ...(cfg.lives || {}) };
  const soon = num(cfg.due_soon) ?? 10;
  const items = ITEMS.filter((it) => found.items[it.k] && !(cfg.hide || []).includes(it.k)).map((it) => {
    const st = hass.states[found.items[it.k]];
    const left = DEAD.includes(st?.state) ? null : hours(st);
    const life = num(lives[it.k]);
    const pct = left !== null && life ? Math.max(0, Math.min(100, Math.round((left / life) * 100))) : null;
    const due = left !== null && left <= 0;
    return { ...it, entity: found.items[it.k], reset: found.resets[it.k], left, life, pct, due, soon: !due && left !== null && left <= soon };
  });
  const totalH = hours(hass.states[found.total_time]);
  const count = num(hass.states[found.total_count]?.state);
  const avgH = totalH && count ? totalH / count : null;
  const next = items.filter((i) => i.left !== null).sort((a, b) => a.left - b.left)[0];
  const box = (id) => hass.states[id]?.state;
  // A tank needs you when its own sensor says so or when the dock's error names it. Roborock
  // reports the two separately: back at the dock to wash the mop, the robot can raise "water
  // empty" while the tank's flag stays clear. When only the error says so, the tile opens the
  // dock error – the entity that holds the reason.
  const dockError = found.dock_error ? box(found.dock_error) : undefined;
  const tank = (id, error) => {
    if (!id) return null;
    if (box(id) === "on") return { e: id, bad: true };
    if (dockError === error) return { e: found.dock_error, bad: true };
    return { e: id, bad: false };
  };
  return {
    items,
    avgH,
    next,
    clean: tank(found.clean_box, "water_empty"),
    dirty: tank(found.dirty_box, "waste_water_tank_full"),
    empty: found.empty_mode && !DEAD.includes(box(found.empty_mode)) ? { e: found.empty_mode, mode: box(found.empty_mode) } : null,
  };
}

/* ------------------------------------------------------------------------ */
/* Sheet (Bubble look): details, then Reset with a confirmation step        */
/* ------------------------------------------------------------------------ */

const SHEET_CSS = `
  ha-icon { display: inline-flex; align-items: center; justify-content: center; }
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
  /* Reset is a tap with no state colour of its own, so teal (design tokens → Colours). */
  button.cta { color: #fff; background: ${C.teal}; }
  button.cta .glyph { background: rgba(255,255,255,.2); }
  button.cta .glyph ha-icon { color: #fff; }
  /* Cancel – it only dismisses the confirmation – is full size like the confirm button, in a plain
     light grey: quiet beside the coloured choice, never black text on a mid grey (design tokens → Dialogs). */
  button.dismiss { background: rgba(var(--rgb-primary-text-color, 33,33,33), .1); color: var(--primary-text-color); }
  button.dismiss .glyph { background: rgba(var(--rgb-primary-text-color, 33,33,33), .08); }
  button.dismiss .glyph ha-icon { color: var(--primary-text-color); }
  /* A sheet closes with a round ✕ at the right of its title row, out of the rows below it (the
     user's choice, 20 Oct 2026; design tokens → Dialogs). */
  .x { all: unset; box-sizing: border-box; flex: 0 0 42px; width: 42px; height: 42px; margin-left: auto; border-radius: 50%;
    display: flex; align-items: center; justify-content: center; cursor: pointer; color: var(--primary-text-color);
    background: rgba(var(--rgb-primary-text-color, 33,33,33), .1); -webkit-tap-highlight-color: transparent; }
  .x ha-icon { --mdc-icon-size: 24px; }
  .x:active { filter: brightness(.92); }
  .x:focus-visible { outline: 2px solid var(--primary-color); outline-offset: 2px; }
  button:focus-visible { outline: 2px solid var(--primary-color); outline-offset: 2px; }
  button:active { filter: brightness(.92); }
  @keyframes fade { from { opacity: 0; } }
  @keyframes pop { from { opacity: 0; transform: scale(.94); } }
`;

/* A water tank glyph: the tank and its cap, with a drop for clean water or a speckled drop for
   dirty water. It never shows a level – the dock only reports OK / empty / full – so the state
   is carried by the colour and the words alone. */
function tankSvg(kind) {
  const drop = "M12 8.6c-1.8 2.3-2.9 3.9-2.9 5.4a2.9 2.9 0 0 0 5.8 0c0-1.5-1.1-3.1-2.9-5.4z";
  const inner = kind === "dirty"
    ? `<path class="d" d="${drop}" style="opacity:.45"/><circle class="d" cx="11" cy="14.6" r=".9"/><circle class="d" cx="13.1" cy="13.2" r=".7"/><circle class="d" cx="12.6" cy="15.9" r=".6"/>`
    : `<path class="d" d="${drop}"/>`;
  return `<svg viewBox="0 0 24 24" aria-hidden="true"><rect class="b" x="5.6" y="5" width="12.8" height="16" rx="3"/>` +
    `<rect class="c" x="9.5" y="2.6" width="5" height="2.4" rx="1"/>${inner}</svg>`;
}
const TANKS = {
  clean: { name: "Clean water", color: C.blue, ok: "OK", bad: "Empty – refill it" },
  dirty: { name: "Dirty water", color: C.brown, ok: "OK", bad: "Full – empty it" },
};

/* Ink alignment (design rule): the line under the title starts on the title's vertical line,
   measured on ink (each first letter has its own side bearing). */
const INK = { ctx: undefined };
function inkBearing(el) {
  if (INK.ctx === undefined) INK.ctx = /jsdom/i.test(navigator.userAgent) ? null : document.createElement("canvas").getContext("2d");
  const node = [...el.childNodes].find((n) => n.nodeType === 3 && n.textContent.trim());
  if (!INK.ctx || !node) return null;
  const cs = getComputedStyle(el);
  INK.ctx.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
  return -INK.ctx.measureText(node.textContent.trim()[0]).actualBoundingBoxLeft;
}
function inkSchedule(host, selector) {
  if (host._inkQueued) return;
  host._inkQueued = true;
  requestAnimationFrame(() => {
    host._inkQueued = false;
    const block = host.shadowRoot?.querySelector(selector);
    const [title, line] = block ? [...block.children] : [];
    if (!title || !line || !line.textContent) return;
    const a = inkBearing(title), b = inkBearing(line);
    if (a === null || b === null) return;
    const v = Math.abs(a - b) > 0.2 ? `${(a - b).toFixed(2)}px` : "";
    if (line.style.marginLeft !== v) line.style.marginLeft = v;
  });
}

/* ------------------------------------------------------------------------ */

const CSS = `
  ha-icon { display: inline-flex; align-items: center; justify-content: center; }
  ha-icon[hidden] { display: none; }
  :host { display: block; }
  ha-card { padding: 10px; }
  /* Two-line label row: Mushroom-sized icon slot (decorative, so no circle), the title at edge
     + 46px and "Next: …" under it on the same vertical line (it wraps); the icon is centred on
     the text block. */
  .label { display: flex; align-items: center; gap: 10px; min-height: 40px; padding: 0 0 10px; }
  .slot { flex: 0 0 36px; height: 36px; display: flex; align-items: center; justify-content: center; }
  .slot ha-icon { --mdc-icon-size: 24px; color: ${C.grey}; }
  .lt { flex: 1; min-width: 0; }
  .t { font-size: 14px; line-height: 20px; font-weight: 500; letter-spacing: .1px; color: var(--primary-text-color); }
  .lt.one .t { position: relative; top: 1px; } /* alone, a 20px line reads ~1px high next to the icon */
  .s { display: block; font-size: 12px; line-height: 16px; letter-spacing: .4px; color: var(--secondary-text-color); cursor: pointer; border-radius: 4px; }
  .s:empty { display: none; }
  .stats { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); row-gap: 10px; text-align: center; }
  .stats > button { all: unset; box-sizing: border-box; display: grid; min-width: 0; cursor: pointer; text-align: center;
    border-left: 1px solid var(--divider-color, rgba(0,0,0,.12)); -webkit-tap-highlight-color: transparent; }
  .stats > button:nth-child(3n+1) { border-left: none; }
  .stats b { font-size: 14px; line-height: 20px; font-weight: 500; color: var(--primary-text-color); white-space: nowrap; font-variant-numeric: tabular-nums; }
  .stats b.soon { color: ${tx(C.amber, 70)}; }
  .stats b.due { color: ${tx(C.red, 85)}; }
  .stats span { font-size: 11px; line-height: 14px; letter-spacing: .4px; color: var(--secondary-text-color); overflow-wrap: break-word; padding: 0 4px; }
  /* The water tanks come first: tiles with a tank glyph in a circle; red glow when one needs you. */
  .tanks { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); grid-auto-rows: 1fr; gap: 8px; margin: 0 0 12px; }
  .tank.wide { grid-column: 1 / -1; }
  .tank .shape ha-icon { --mdc-icon-size: 24px; }
  .tanks:empty { display: none; }
  .tank { all: unset; box-sizing: border-box; display: flex; align-items: center; gap: 10px; min-width: 0; padding: 11px 10px; border-radius: 10px;
    cursor: pointer; background: rgba(var(--rgb-primary-text-color, 33,33,33), .04); -webkit-tap-highlight-color: transparent; }
  .tank.bad { background: ${tint(C.red, 10)}; }
  .tank .shape { flex: 0 0 36px; width: 36px; height: 36px; border-radius: 50%; display: flex; align-items: center; justify-content: center; }
  .tank svg { width: 24px; height: 24px; }
  .tank svg .d { fill: currentColor; }
  .tank svg .b { fill: none; stroke: currentColor; stroke-width: 1.6; }
  .tank svg .c { fill: currentColor; }
  .tank .tx { min-width: 0; }
  .tank .nm { font-size: 14px; line-height: 20px; font-weight: 500; letter-spacing: .1px; color: var(--primary-text-color); overflow-wrap: break-word; }
  .tank .st { font-size: 12px; line-height: 16px; letter-spacing: .4px; color: var(--secondary-text-color); }
  .tank.bad .st { color: ${tx(C.red, 85)}; font-weight: 500; }
  .stats > button:active, .tank:active { filter: brightness(.92); }
  .stats > button:focus-visible, .tank:focus-visible, .s:focus-visible { outline: 2px solid var(--primary-color); outline-offset: 1px; }
`;

class VacuumMaintenanceCard extends HTMLElement {
  static getStubConfig(hass) {
    const v = Object.keys(hass?.states || {}).find((id) => id.startsWith("vacuum."));
    return { entity: v || "vacuum.robot" };
  }

  static getConfigForm() {
    return {
      schema: [
        { name: "entity", required: true, selector: { entity: { domain: "vacuum" } } },
        { type: "grid", name: "", schema: [
          { name: "title", selector: { text: {} } },
          { name: "due_soon", selector: { number: { min: 0, max: 100, mode: "box", unit_of_measurement: "h" } } },
        ] },
        { name: "hide_dock", selector: { boolean: {} } },
        { name: "lives", selector: { object: {} } },
      ],
      computeLabel: (s) =>
        ({ entity: "Vacuum", title: "Title", due_soon: "Due soon below", hide_dock: "Hide the water tanks and auto-empty", lives: "Lives in hours (YAML)" })[s.name] ?? s.name,
      computeHelper: (s) =>
        ({
          due_soon: "A part with fewer hours left than this shows in amber. Default 10.",
          lives: "Hours of cleaning per part, for the %. Defaults: main_brush 300, side_brush 200, filter 150, sensor 30. Add dock_brush / strainer to show them as %.",
        })[s.name],
    };
  }

  setConfig(config) {
    if (!config?.entity || !String(config.entity).startsWith("vacuum.")) throw new Error("Set entity to your vacuum (vacuum.…)");
    this._config = { ...config };
    this._built = false;
    this._found = null;
    if (this._hass) this._render();
  }

  set hass(hass) {
    this._hass = hass;
    this._render();
    this._syncSheet();
  }

  getCardSize() {
    return 3;
  }

  getGridOptions() {
    return { columns: "full", rows: "auto" };
  }

  disconnectedCallback() {
    this._closeSheet();
  }

  _build() {
    const root = this.shadowRoot || this.attachShadow({ mode: "open" });
    root.innerHTML = `<style>${CSS}</style><ha-card>
      <div class="label"><div class="slot"><ha-icon icon="mdi:wrench-clock"></ha-icon></div>
        <div class="lt"><div class="t"></div><span class="s" role="button" tabindex="0"></span></div></div>
      <div class="tanks"></div><div class="stats"></div></ha-card>`;
    const card = root.querySelector("ha-card");
    card.addEventListener("click", (e) => {
      const b = e.target.closest("[data-k]");
      if (b) return this._openSheet(b.dataset.k);
      if (e.target.closest(".s") && this._m?.next) return this._openSheet(this._m.next.k);
      const c = e.target.closest("[data-e]");
      if (c) this._more(c.dataset.e);
    });
    card.addEventListener("keydown", (e) => {
      if ((e.key === "Enter" || e.key === " ") && e.target.matches?.(".s")) {
        e.preventDefault();
        if (this._m?.next) this._openSheet(this._m.next.k);
      }
    });
    this._built = true;
    this._keys = {};
  }

  _more(id) {
    if (id) this.dispatchEvent(new CustomEvent("hass-more-info", { detail: { entityId: id }, bubbles: true, composed: true }));
  }

  _render() {
    if (!this._config || !this._hass) return;
    if (!this._built) this._build();
    const hass = this._hass;
    if (!this._found || this._regRef !== hass.entities || !Object.values(this._found.items).some(Boolean)) {
      this._found = discover(hass, this._config);
      this._regRef = hass.entities;
    }
    const m = model(hass, this._config, this._found);
    this._m = m;
    const root = this.shadowRoot;
    const set = (sel, v, html = false) => {
      const n = root.querySelector(sel);
      if (n && (html ? n._h !== v : n.textContent !== v)) html ? ((n.innerHTML = v), (n._h = v)) : (n.textContent = v);
    };
    set(".t", this._config.title || (this._config.hide_dock ? "Maintenance" : "Dock & maintenance"));
    const s = root.querySelector(".s");
    const next = m.next;
    set(".s", !next ? "" : next.due ? `${next.name}: due now` : `Next: ${next.name.toLowerCase()} in ${hText(next.left)}`);
    root.querySelector(".lt").classList.toggle("one", !next);
    s.style.color = next?.due ? tx(C.red, 85) : "";

    const stats = root.querySelector(".stats");
    const sk = m.items.map((i) => i.k).join();
    if (sk !== this._keys.stats) {
      stats.innerHTML = m.items.map((i) => `<button data-k="${i.k}" aria-haspopup="dialog"><b></b><span>${esc(i.name)}</span></button>`).join("");
      this._keys.stats = sk;
    }
    for (const i of m.items) {
      const b = stats.querySelector(`[data-k="${i.k}"] b`);
      const v = i.left === null ? "–" : i.due ? "Now" : i.pct !== null ? `${i.pct}%` : hText(i.left);
      if (b.textContent !== v) b.textContent = v;
      b.classList.toggle("due", i.due);
      b.classList.toggle("soon", i.soon);
    }

    // The water tanks, first and largest. A tank that needs you glows red and says what to do.
    const tanks = root.querySelector(".tanks");
    const list = this._config.hide_dock ? [] : [["clean", m.clean], ["dirty", m.dirty], ["empty", m.empty]].filter(([, x]) => x);
    const tk = list.map(([k]) => k).join();
    if (tk !== this._keys.tanks) {
      tanks.innerHTML = list
        .map(([k, x]) => `<button class="tank${k === "empty" ? " wide" : ""}" data-tank="${k}" data-e="${esc(x.e)}"><div class="shape"></div>
          <div class="tx"><div class="nm">${esc(k === "empty" ? "Auto-empty" : TANKS[k].name)}</div><div class="st"></div></div></button>`).join("");
      this._keys.tanks = tk;
    }
    for (const [k, x] of list) {
      const b = tanks.querySelector(`[data-tank="${k}"]`);
      // The entity a tank opens follows what says it needs you (its sensor or the dock error).
      if (b.dataset.e !== x.e) b.dataset.e = x.e;
      const shape = b.querySelector(".shape");
      const st = b.querySelector(".st");
      if (k === "empty") {
        // Auto-empty: a setting, not a state – neutral, laid out exactly like the tanks above.
        shape.style.background = tint(C.grey, 20);
        shape.style.color = C.grey;
        if (!shape.firstElementChild) shape.innerHTML = `<ha-icon icon="mdi:delete-empty-outline"></ha-icon>`;
        const v = human(x.mode);
        if (st.textContent !== v) st.textContent = v;
        continue;
      }
      const spec = TANKS[k];
      const color = x.bad ? C.red : spec.color;
      b.classList.toggle("bad", x.bad);
      shape.style.background = tint(color, 20);
      shape.style.color = color;
      const svg = tankSvg(k);
      if (shape.dataset.svg !== svg) {
        shape.dataset.svg = svg;
        shape.innerHTML = svg;
      }
      const label = x.bad ? spec.bad : spec.ok;
      if (st.textContent !== label) st.textContent = label;
    }
    inkSchedule(this, ".lt");
  }

  /* ---- Details sheet ---- */

  _openSheet(k) {
    this._closeSheet();
    const host = document.createElement("vmc-sheet");
    const root = host.attachShadow({ mode: "open" });
    root.innerHTML = `<style>${SHEET_CSS}</style><div class="backdrop"></div><div class="dialog" role="dialog" aria-modal="true"></div>`;
    const onKey = (e) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        this._closeSheet();
      }
    };
    root.querySelector(".backdrop").addEventListener("click", () => this._closeSheet());
    root.querySelector(".dialog").addEventListener("click", (e) => {
      const b = e.target.closest("button");
      if (!b) return;
      const sh = this._sheet;
      const it = this._m.items.find((i) => i.k === sh.k);
      if (b.dataset.a === "reset") {
        sh.confirm = true;
        sh.key = "";
        this._syncSheet();
        root.querySelector("button.cta")?.focus();
      } else if (b.dataset.a === "confirm") {
        this._closeSheet();
        if (it?.reset) this._call("button", "press", { entity_id: it.reset }, `reset the ${it.name.toLowerCase()}`);
      } else if (b.dataset.a === "history") {
        this._closeSheet();
        this._more(it?.entity);
      } else this._closeSheet();
    });
    document.addEventListener("keydown", onKey, true);
    document.body.appendChild(host);
    this._sheet = { host, root, onKey, k, confirm: false, key: "" };
    this._syncSheet();
    root.querySelector("button")?.focus();
  }

  _syncSheet() {
    const sh = this._sheet;
    if (!sh || !this._m) return;
    const it = this._m.items.find((i) => i.k === sh.k);
    if (!it) return this._closeSheet();
    const avg = this._m.avgH;
    const cleans = it.left !== null && avg ? Math.round(it.left / avg) : null;
    // Replaced parts (brushes, filter) vs cleaned ones (sensors, dock brush, strainer).
    const it_ = it.them ? "them" : "it";
    const every = !it.life ? "" : it.clean ? ` Clean ${it_} every ${fmt(it.life)} h of use.` : ` Replace every ${fmt(it.life)} h of cleaning.`;
    let text;
    if (sh.confirm)
      text = `Only after ${it.clean ? `cleaning ${it_}` : "fitting a new one"}: the countdown starts again${it.life ? ` from ${fmt(it.life)} h` : ""}.`;
    else if (it.left === null) text = "Not reported right now.";
    else if (it.due) text = `${it.clean ? `Due for cleaning now.` : "Due now."}${every}`;
    else
      text = `${hText(it.left)} left${it.pct !== null ? ` (${it.pct}%)` : ""}${cleans !== null ? `, about ${fmt(cleans)} clean${cleans === 1 ? "" : "s"} at your average of ${fmt(Math.round(avg * 60))} min` : ""}.${every}`;
    const color = it.due ? C.red : sh.confirm ? C.teal : C.grey;
    const key = [sh.k, sh.confirm, text, !!it.reset].join("|");
    if (key === sh.key) return;
    sh.key = key;
    const glyph = (icon) => `<span class="glyph"><ha-icon icon="${icon}"></ha-icon></span>`;
    const buttons = sh.confirm
      ? `<button class="cta" data-a="confirm">${glyph("mdi:restore")}Reset</button><button class="dismiss" data-a="close">${glyph("mdi:close")}Cancel</button>`
      : `${it.reset ? `<button class="cta" data-a="reset">${glyph("mdi:restore")}Reset after ${it.clean ? "cleaning" : "replacing"}</button>` : ""}
         <button data-a="history">${glyph("mdi:chart-line")}History</button>`;
    sh.root.querySelector(".dialog").setAttribute("aria-label", it.name);
    sh.root.querySelector(".dialog").innerHTML = `<div class="row"><div class="glyph" style="background:${tint(color, 20)}"><ha-icon icon="${esc(it.icon)}" style="color:${color}"></ha-icon></div>
      <div class="title">${esc(sh.confirm ? `Reset ${it.name.toLowerCase()}?` : it.name)}</div>${sh.confirm ? "" : '<button data-a="close" class="x" aria-label="Close"><ha-icon icon="mdi:close"></ha-icon></button>'}</div>
      <div class="text">${esc(text)}</div><div class="buttons">${buttons}</div>`;
  }

  _closeSheet() {
    const sh = this._sheet;
    if (!sh) return;
    document.removeEventListener("keydown", sh.onKey, true);
    sh.host.remove();
    this._sheet = null;
  }

  async _call(domain, service, data, what = "do that") {
    try {
      await this._hass.callService(domain, service, data);
    } catch (err) {
      this.dispatchEvent(new CustomEvent("hass-notification", { detail: { message: err?.message || `Couldn't ${what}.` }, bubbles: true, composed: true }));
    }
  }
}

async function registerVacuumMaintenanceCard() {
  await window.customElements.whenDefined("home-assistant");
  const registry = window.customElements;
  if (registry.get(VMC_TAG)) return;
  registry.define(VMC_TAG, VacuumMaintenanceCard);
  window.customCards = window.customCards || [];
  window.customCards.push({
    type: VMC_TAG,
    name: "Vacuum maintenance",
    description: "Robot vacuum consumables as numbers, what is due next, dock tanks, and Reset after replacing.",
  });
  console.info(`%c VACUUM-MAINTENANCE-CARD %c ${VMC_VERSION} `, "background:#9e9e9e;color:#fff", "");
}

registerVacuumMaintenanceCard();
})();

/* ===== weather-presence-card 1.6.0 ===== */
(() => {
/*
 * Weather & presence card – https://github.com/igiannakas/homeassistant-custom-cards
 *
 * A slim block for the top of a climate section: the weather (condition, your own
 * outdoor sensor – temperature and, with `humidity`, relative humidity – and the
 * forecast service's temperature) with two pills on the
 * right – who is home (tap for e.g. the security dashboard) and a link pill (tap
 * for e.g. the climate dashboard). Either pill can be left out, e.g. the link pill
 * on the very dashboard it would link to. Tap the weather for the forecast, your own
 * temperature for its sensor (or long-press anywhere on the weather) and your own humidity for its sensor.
 *
 * With `presence.ignored` (Home ETA's "someone home" sensor) a second row shows while Home ETA
 * ignores someone's phone ("Ignoring Vasiliki"), with a Stop ignoring pill that asks first and
 * then calls home_eta.stop_ignoring. While nobody is ignored the row is not there at all.
 * See cards/weather-presence-card/README.md for every option.
 */

const WPC_VERSION = "1.6.0";
const WPC_TAG = "weather-presence-card";
const HISTORY_DAYS = 7;
const HOLD_MS = 500;

// One meaning per colour (design-tokens → Colours): green = someone home, teal = you can tap
// this (the link pill's icon, Stop ignoring and its dialog), amber = early warning (a phone
// presence is ignoring), grey = off / neutral. Weather icons keep their literal colours.
const C = {
  grey: "var(--grey-color, #9e9e9e)",
  teal: "var(--teal-color, #009688)",
  green: "var(--green-color, #4caf50)",
  blue: "var(--blue-color, #2196f3)",
  amber: "var(--amber-color, #ffc107)",
};
const IGNORE_ICON = "mdi:account-off";
const COUNT_ICON = "mdi:account-check";
const WEATHER = {
  sunny: ["mdi:weather-sunny", "var(--amber-color, #ffc107)"],
  "clear-night": ["mdi:weather-night", "var(--indigo-color, #3f51b5)"],
  partlycloudy: ["mdi:weather-partly-cloudy", "var(--amber-color, #ffc107)"],
  cloudy: ["mdi:weather-cloudy", C.grey],
  fog: ["mdi:weather-fog", C.grey],
  rainy: ["mdi:weather-rainy", C.blue],
  pouring: ["mdi:weather-pouring", C.blue],
  snowy: ["mdi:weather-snowy", "var(--light-blue-color, #03a9f4)"],
  "snowy-rainy": ["mdi:weather-snowy-rainy", "var(--light-blue-color, #03a9f4)"],
  hail: ["mdi:weather-hail", "var(--light-blue-color, #03a9f4)"],
  lightning: ["mdi:weather-lightning", "var(--deep-purple-color, #673ab7)"],
  "lightning-rainy": ["mdi:weather-lightning-rainy", "var(--deep-purple-color, #673ab7)"],
  windy: ["mdi:weather-windy", C.teal],
  "windy-variant": ["mdi:weather-windy-variant", C.teal],
  exceptional: ["mdi:alert-circle-outline", "var(--red-color, #f44336)"],
};

const tint = (c, p) => `color-mix(in srgb, ${c} ${p}%, transparent)`;
// Readable coloured text: mixed toward the text colour, never the raw colour on white.
const tx = (c, p = 70) => `color-mix(in srgb, ${c} ${p}%, var(--primary-text-color))`;
const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const num = (v) => (v === null || v === undefined || v === "" || !isFinite(Number(v)) ? null : Number(v));
const fmt = (n, d = 0) => (n === null ? "–" : n.toLocaleString("en-GB", { minimumFractionDigits: d, maximumFractionDigits: d }));
// 14.23 → "14.2°": the entity's own value, whatever its unit (no hard-coded C).
const temp = (v) => (num(v) === null ? "–" : `${fmt(num(v), 1)}°`);
// 91.39 → "91%": a whole percent; "–" for unavailable / unknown / non-numeric, like temp().
const pct = (v) => (num(v) === null ? "–" : `${fmt(num(v), 0)}%`);

// "45 min", "3 h", "2 d" – a space and short units, like every card.
function ago(ms) {
  const m = Math.max(0, Math.round(ms / 60000));
  if (m < 60) return `${m} min`;
  if (m < 1440) return `${Math.floor(m / 60)} h`;
  return `${Math.floor(m / 1440)} d`;
}

/* "Vasiliki", "Nancy and Vasiliki", "Ioannis, Nancy and Vasiliki". */
const andList = (names) =>
  names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;

/* Who Home ETA ignores, from its "someone home" sensor: the names it shows (`ignored_names`) and
   the person ids to stop ignoring (`ignored`). null while nobody is ignored (or the sensor is
   missing or unavailable), so the row is not there at all. */
function ignoring(hass, id) {
  const s = id ? hass.states[id] : null;
  if (!s || ["unavailable", "unknown"].includes(s.state)) return null;
  const names = (Array.isArray(s.attributes?.ignored_names) ? s.attributes.ignored_names : []).map((n) => String(n).trim()).filter(Boolean);
  const persons = (Array.isArray(s.attributes?.ignored) ? s.attributes.ignored : []).map(String).filter(Boolean);
  if (!names.length && !persons.length) return null;
  // Home ETA lists the names with the ids; without them, the people's own names (never an id).
  const shown = names.length ? names : persons.map((p) => hass.states[p]?.attributes?.friendly_name || "someone");
  return { names: shown, persons, who: andList(shown), several: shown.length > 1 };
}

/* ------------------------------------------------------------------------ */
/* Confirmation dialog – same look as the other cards' dialogs              */
/* ------------------------------------------------------------------------ */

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
     no subject line: the dialog opens from the card's own row. */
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
function confirmDialog({ title, icon, color, text, confirmLabel }) {
  return new Promise((resolve) => {
    const host = document.createElement("wpc-confirm-dialog");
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

/* ------------------------------------------------------------------------ */

const CSS = `
  /* Icons centre their glyph with flex. As a plain block, ha-icon lays its glyph out on a text line
     and it sits 0.4–3px low (design rule: glyphs are centred on their row, measured). */
  ha-icon { display: inline-flex; align-items: center; justify-content: center; }
  ha-icon[hidden] { display: none; }
  :host { display: block; }
  /* Spacing follows Mushroom: content starts 10px from the card edge. */
  ha-card { padding: 12px 10px; container-type: inline-size; }
  .wrap { display: flex; align-items: center; gap: 10px; }
  .wx { flex: 1; min-width: 0; display: flex; align-items: center; gap: 10px; cursor: pointer; -webkit-tap-highlight-color: transparent;
    user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; border-radius: 10px; }
  .shape { flex: 0 0 36px; width: 36px; height: 36px; border-radius: 50%; display: flex; align-items: center; justify-content: center; }
  .shape ha-icon { --mdc-icon-size: 24px; }
  .txt { min-width: 0; }
  /* Text is never cut: a condition too long for its row wraps instead. */
  .nm { font-size: 14px; line-height: 20px; font-weight: 500; letter-spacing: .1px; color: var(--primary-text-color);
    overflow-wrap: break-word; }
  .sc { display: flex; flex-wrap: wrap; column-gap: 9px; font-size: 12px; line-height: 16px; letter-spacing: .4px;
    color: var(--secondary-text-color); }
  /* Each reading is its own tap target (more-info of its own sensor) and stays whole. */
  .v { all: unset; box-sizing: border-box; display: inline-flex; align-items: center; gap: 2px; white-space: nowrap;
    cursor: pointer; border-radius: 4px; -webkit-tap-highlight-color: transparent; }
  .v[hidden] { display: none; }
  .v ha-icon, .pill ha-icon { flex: none; width: var(--mdc-icon-size); height: var(--mdc-icon-size); }
  /* Small reading icons are quiet secondary information, the same on every card. */
  .v ha-icon { --mdc-icon-size: 14px; color: color-mix(in srgb, var(--secondary-text-color) 55%, transparent); }
  .pills { flex: none; display: flex; gap: 8px; align-items: center; }
  /* Primary pills: 36px – the height of the icon circle – on every screen, so circle, text block
     and pills share one centre line and the pills' edges line up with the circle. */
  .pill { all: unset; box-sizing: border-box; display: inline-flex; align-items: center; justify-content: center; gap: 6px;
    height: 36px; padding: 0 14px 0 10px; border-radius: 18px; cursor: pointer; font-size: 13px; font-weight: 600; letter-spacing: .2px;
    white-space: nowrap;
    background: rgba(var(--rgb-primary-text-color, 33,33,33), .05); color: var(--primary-text-color);
    -webkit-tap-highlight-color: transparent; }
  .pill ha-icon { --mdc-icon-size: 18px; color: ${C.grey}; }
  /* The pills stay beside the weather whenever they fit there (the readings may wrap onto two
     lines). Only when they don't – measured in _fit() – do they move to a row of wide buttons
     below it, e.g. two pills on a 375px phone: equal widths while both labels fit, a longer
     label takes what it needs, and they wrap only as a last resort (the button-row pattern). */
  .wrap.stacked { flex-wrap: wrap; row-gap: 8px; }
  .wrap.stacked .wx { flex: 1 1 100%; }
  .wrap.stacked .pills { flex: 1 1 100%; flex-wrap: wrap; }
  .wrap.stacked .pill { flex: 1 1 0; min-width: max-content; }
  /* Someone home: green (Home Assistant's colour for a person at home), as an "on" pill. Away stays grey. */
  .pill.home { background: ${tint(C.green, 18)}; color: ${tx(C.green, 70)}; }
  .pill.home ha-icon { color: ${C.green}; }
  .pill.link { padding-right: 4px; }
  .pill.link ha-icon { color: ${C.teal}; }
  /* The chevron is a trailing glyph, not the pill's icon: 16px, grey. */
  .pill.link ha-icon.ch { --mdc-icon-size: 16px; color: ${C.grey}; margin-left: -3px; }
  /* Home ETA ignoring someone's phone: a row of its own under the weather, on the same lines – the
     glyph in a 36px slot under the weather circle (decorative: the pill is the action, so no
     circle), the text at edge + 46 like the condition, Stop ignoring as a primary pill. Amber: an
     early warning that presence is not counting everyone. Not there at all while nobody is ignored. */
  .ign { display: flex; align-items: center; gap: 10px; margin-top: 8px; }
  .ign[hidden] { display: none; }
  .ihead { flex: 1; min-width: 0; display: flex; align-items: center; gap: 10px; }
  .slot { flex: 0 0 36px; height: 36px; display: flex; align-items: center; justify-content: center; }
  .slot ha-icon { --mdc-icon-size: 24px; color: ${C.amber}; }
  .ign .txt { flex: 1; }
  .ign .txt > span { display: block; }
  /* Beside the pill on a phone the line wraps; balanced, so no word is left alone on the second line. */
  .isc { font-size: 12px; line-height: 16px; letter-spacing: .4px; color: var(--secondary-text-color); text-wrap: balance; }
  .pill.stop ha-icon { color: ${C.teal}; }
  .pill[aria-disabled="true"] { opacity: .45; cursor: default; }
  /* The pill stays beside the message while the title and the pill fit on one line (the line under
     the title may wrap); otherwise it takes a full-width row under it – measured in _fitIgnored(). */
  .ign.stacked { flex-wrap: wrap; row-gap: 8px; }
  .ign.stacked .ihead { flex: 1 1 100%; }
  .ign.stacked .pill { flex: 1 1 100%; }
  .pill:active, .wx:active, .v:active { filter: brightness(.92); }
  /* Pressing a reading darkens the reading, not the whole weather block. */
  .wx:has(.v:active) { filter: none; }
  .pill:focus-visible, .wx:focus-visible { outline: 2px solid var(--primary-color); outline-offset: 2px; }
  .v:focus-visible { outline: 2px solid var(--primary-color); outline-offset: 1px; }
`;

/* Ink alignment (design rule): every line of a text block starts on the title's vertical line,
   measured on ink rather than boxes. A reading icon's glyph has its own side bearing inside its
   box (the thermometer 4px, the water drop 3.5px) and so does a leading "1"; each gets the
   margin that puts its ink under the title's first letter. The margin depends only on the glyph,
   not on where it sits, so it holds when a line wraps. */
const INK = { ctx: undefined, units: new Map() };
const inkCtx = () => {
  if (INK.ctx === undefined)
    INK.ctx = /jsdom/i.test(navigator.userAgent) ? null : document.createElement("canvas").getContext("2d");
  return INK.ctx;
};
const inkVisible = (el) => !el.hidden && getComputedStyle(el).display !== "none";
// The first thing drawn in el: a text node or an ha-icon.
function inkLead(el) {
  for (const n of el.childNodes) {
    if (n.nodeType === 3) {
      if (n.textContent.trim()) return { text: n };
    } else if (n.nodeType === 1 && inkVisible(n)) {
      if (n.localName === "ha-icon") return { icon: n };
      const r = inkLead(n);
      if (r) return r;
    }
  }
  return null;
}
// Left side bearing (px) of a text node's first character, in its own font.
function inkText(node) {
  const ctx = inkCtx();
  if (!ctx) return null;
  const cs = getComputedStyle(node.parentElement);
  ctx.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
  return -ctx.measureText(node.textContent.trim()[0]).actualBoundingBoxLeft;
}
// Left side bearing (px) of an icon's glyph; null until the icon has loaded.
function inkIcon(hi) {
  const svg = hi.shadowRoot?.querySelector("ha-svg-icon")?.shadowRoot?.querySelector("svg");
  if (!svg) return null;
  const name = hi.getAttribute("icon") || "";
  let u = INK.units.get(name);
  if (u === undefined) {
    let b;
    try {
      b = (svg.querySelector("g") || svg).getBBox();
    } catch (e) {
      return null;
    }
    if (!b.width) return null;
    u = b.x / (svg.viewBox?.baseVal?.width || 24);
    if (name) INK.units.set(name, u);
  }
  return u * (parseFloat(getComputedStyle(svg).width) || 0);
}
const inkSet = (el, px) => {
  const v = Math.abs(px) > 0.2 ? `${px.toFixed(2)}px` : "";
  if (el.style.marginLeft !== v) el.style.marginLeft = v;
};
// Align every block (title line first, then its lines); false while an icon is still loading.
function inkAlign(blocks) {
  let done = true;
  for (const b of blocks) {
    const lines = [...b.children].filter(inkVisible);
    const t = lines.length > 1 ? inkLead(lines[0]) : null;
    if (!t || !t.text) continue;
    const ref = inkText(t.text);
    if (ref === null) return true; // no canvas (tests): leave the layout alone
    for (const line of lines.slice(1)) {
      for (const hi of line.querySelectorAll(".v > ha-icon")) {
        const l = inkIcon(hi);
        if (l === null) done = false;
        else inkSet(hi, ref - l);
      }
      const lead = inkLead(line);
      if (lead && lead.text) inkSet(line, ref - inkText(lead.text));
    }
  }
  return done;
}
// Re-align after a render, once per frame; retries while icons load, then calls after().
function inkSchedule(host, selector, after) {
  if (host._inkQueued) return;
  host._inkQueued = true;
  requestAnimationFrame(() => {
    host._inkQueued = false;
    const root = host.shadowRoot;
    if (!root) return;
    const done = inkAlign(root.querySelectorAll(selector));
    if (after) after();
    host._inkTries = done ? 0 : (host._inkTries || 0) + 1;
    if (!done && host._inkTries < 20) setTimeout(() => inkSchedule(host, selector, after), 150);
  });
}

class WeatherPresenceCard extends HTMLElement {
  static getStubConfig(hass) {
    const ids = Object.keys(hass?.states || {});
    return { weather: ids.find((i) => i.startsWith("weather.")) || "" };
  }

  static getConfigForm() {
    return {
      schema: [
        { name: "weather", required: true, selector: { entity: { domain: "weather" } } },
        { type: "grid", name: "", schema: [
          { name: "temperature", selector: { entity: { domain: "sensor", device_class: "temperature" } } },
          { name: "temperature_name", selector: { text: {} } },
        ] },
        { name: "humidity", selector: { entity: { domain: "sensor", device_class: "humidity" } } },
        { name: "weather_name", selector: { text: {} } },
        { type: "expandable", name: "presence", title: "Presence pill", icon: "mdi:home-account", expanded: true, schema: [
          { name: "entity", selector: { entity: { domain: ["input_boolean", "binary_sensor", "zone", "group", "person"] } } },
          { name: "navigation_path", selector: { navigation: {} } },
          { name: "ignored", selector: { entity: { domain: "binary_sensor", integration: "home_eta" } } },
        ] },
        { type: "expandable", name: "link", title: "Link pill", icon: "mdi:link-variant", expanded: true, schema: [
          { name: "hide", selector: { boolean: {} } },
          { type: "grid", name: "", schema: [
            { name: "name", selector: { text: {} } },
            { name: "icon", selector: { icon: {} } },
          ] },
          { name: "navigation_path", selector: { navigation: {} } },
        ] },
      ],
      computeLabel: (s) =>
        ({
          weather: "Weather",
          temperature: "Your outdoor temperature sensor",
          temperature_name: "Its label (default Real)",
          humidity: "Your outdoor humidity sensor",
          weather_name: "Label for the weather service's temperature (default Forecast)",
          entity: "Someone home (on / home / count above 0)",
          navigation_path: "Tap goes to",
          name: "Name",
          icon: "Icon",
          hide: "Hide this pill",
          ignored: "Ignored phones (Home ETA's someone home sensor)",
        })[s.name] ?? s.name,
      computeHelper: (s) =>
        ({
          weather: "Tap the weather for the forecast; tap your own temperature (or long-press) for its sensor.",
          humidity: "Optional. Shown after your temperature, e.g. 91%; tap it for its sensor.",
          ignored: "While Home ETA ignores someone's phone, a row says who, with Stop ignoring (it asks first).",
          hide: "E.g. on the dashboard it links to. Its settings below are kept.",
        })[s.name],
    };
  }

  setConfig(config) {
    if (!config?.weather) throw new Error("Set a weather entity");
    this._config = { ...config };
    this._built = false;
    this._since = undefined;
    this._pending = false;
    if (this._hass) this._render();
  }

  set hass(hass) {
    this._hass = hass;
    this._track();
    this._render();
  }

  getCardSize() {
    return 1;
  }

  getGridOptions() {
    return { columns: "full", rows: "auto" };
  }

  connectedCallback() {
    clearInterval(this._tick);
    this._tick = setInterval(() => this._hass && this._render(), 60000);
    this._observe();
  }

  disconnectedCallback() {
    clearInterval(this._tick);
    this._ro?.disconnect();
  }

  /* Re-check the layout whenever the card's width changes (rotation, sidebar, column count). */
  _observe() {
    const wrap = this.shadowRoot?.querySelector(".wrap");
    if (!wrap || typeof ResizeObserver === "undefined") return;
    this._ro = this._ro || new ResizeObserver(() => this._fitAll());
    this._ro.disconnect();
    this._ro.observe(wrap);
  }

  _fitAll() {
    this._fit();
    this._fitIgnored();
  }

  /* Do the pills need their own row? They fit beside the weather when the icon, the wider of the
     condition and the widest single reading (the readings may wrap, the condition may not be cut)
     and the pills at their natural width all fit in the row. */
  static stacks(available, weather, gap, pills) {
    return weather + gap + pills > available + 0.5;
  }

  /* Measures natural widths, so the answer is the same whichever layout is showing (no flip-flop). */
  _fit() {
    const root = this.shadowRoot;
    const wrap = root?.querySelector(".wrap");
    const pills = root ? [...root.querySelectorAll(".pills .pill")] : [];
    if (!wrap || !pills.length || !wrap.clientWidth) return; // nothing to place, or not laid out (hidden)
    const range = this.ownerDocument.createRange();
    const contentW = (node) => (range.selectNodeContents(node), range.getBoundingClientRect().width);
    const px = (el, prop) => parseFloat(getComputedStyle(el)[prop]) || 0;
    const wx = root.querySelector(".wx");
    // The condition's natural width: measured on one line, whether or not it is wrapping now.
    const nm = root.querySelector(".wx .nm");
    nm.style.whiteSpace = "nowrap";
    const cond = contentW(nm);
    nm.style.whiteSpace = "";
    const text = Math.max(cond, ...[...root.querySelectorAll(".sc .v:not([hidden])")].map((v) => v.getBoundingClientRect().width));
    const weather = root.querySelector(".shape").offsetWidth + px(wx, "columnGap") + text;
    const pillsW =
      pills.reduce((s, p) => s + contentW(p) + px(p, "paddingLeft") + px(p, "paddingRight"), 0) +
      px(root.querySelector(".pills"), "columnGap") * (pills.length - 1);
    wrap.classList.toggle("stacked", WeatherPresenceCard.stacks(wrap.clientWidth, weather, px(wrap, "columnGap"), pillsW));
  }

  /* Does Stop ignoring need its own row? Not while the glyph, the title on one line ("Ignoring
     Nancy and Vasiliki") and the pill at its natural width fit; the line under the title may wrap.
     The same test as the weather row's, so both rows decide alike. */
  _fitIgnored() {
    const root = this.shadowRoot;
    const row = root?.querySelector(".ign");
    if (!row || row.hidden || !row.clientWidth) return; // not there, or not laid out
    const range = this.ownerDocument.createRange();
    const contentW = (node) => (range.selectNodeContents(node), range.getBoundingClientRect().width);
    const px = (el, prop) => parseFloat(getComputedStyle(el)[prop]) || 0;
    const nm = row.querySelector(".nm");
    nm.style.whiteSpace = "nowrap";
    const title = contentW(nm);
    nm.style.whiteSpace = "";
    const head = row.querySelector(".slot").offsetWidth + px(row.querySelector(".ihead"), "columnGap") + title;
    const p = row.querySelector(".pill");
    const pill = contentW(p) + px(p, "paddingLeft") + px(p, "paddingRight");
    row.classList.toggle("stacked", WeatherPresenceCard.stacks(row.clientWidth, head, px(row, "columnGap"), pill));
  }

  /* The link pill, or null when it is hidden or has nowhere to go (an editor-cleared link is {}). */
  _link() {
    const l = this._config.link;
    return l && typeof l === "object" && !l.hide && l.navigation_path ? l : null;
  }

  _presenceId() {
    const p = this._config.presence;
    return typeof p === "string" ? p : p?.entity;
  }

  _ignoredId() {
    const p = this._config.presence;
    return p && typeof p === "object" ? p.ignored : undefined;
  }

  _home(s) {
    if (!s) return null;
    if (["unavailable", "unknown"].includes(s.state)) return null;
    if (s.entity_id?.startsWith("zone.")) return Number(s.state) > 0;
    return ["on", "home"].includes(s.state);
  }

  /* When did the house become empty? Live change if we saw it, else from history (restart-proof). */
  _track() {
    const id = this._presenceId();
    if (!id || !this._hass) return;
    const s = this._hass.states[id];
    const home = this._home(s);
    if (this._lastHome === true && home === false) this._since = Date.parse(s.last_changed);
    if (this._lastHome === undefined && home === false) this._loadSince(id);
    this._lastHome = home;
  }

  async _loadSince(id) {
    const hass = this._hass;
    try {
      const h = await hass.callWS({
        type: "history/history_during_period",
        start_time: new Date(Date.now() - HISTORY_DAYS * 86400000).toISOString(),
        entity_ids: [id],
        minimal_response: true,
        no_attributes: true,
        significant_changes_only: false,
      });
      const rows = h?.[id] || [];
      const t = (r) => (r.lu ?? r.lc ?? 0) * 1000 || Date.parse(r.last_changed || r.last_updated || 0);
      let last = -1;
      rows.forEach((r, i) => {
        if (this._home({ entity_id: id, state: r.s ?? r.state })) last = i;
      });
      this._since = last >= 0 && last < rows.length - 1 ? t(rows[last + 1]) : Date.now() - HISTORY_DAYS * 86400000 - 1;
    } catch (e) {
      this._since = Date.parse(hass.states[id]?.last_changed);
    }
    this._render();
  }

  _build() {
    const root = this.shadowRoot || this.attachShadow({ mode: "open" });
    const link = this._link();
    const c = this._config;
    const np = (this._presenceId() ? 1 : 0) + (link ? 1 : 0);
    // The readings are built once and updated in place, so a focused one keeps its focus.
    // Your own temperature and humidity are buttons of their own (their sensors); the forecast belongs to the weather.
    root.innerHTML = `<style>${CSS}</style><ha-card><div class="wrap">
      <div class="wx" role="button" tabindex="0"><div class="shape"><ha-icon></ha-icon></div>
        <div class="txt"><div class="nm"></div><div class="sc">${
          c.temperature ? `<button class="v real" data-e="${esc(c.temperature)}"><ha-icon icon="mdi:thermometer"></ha-icon><span></span></button>` : ""
        }${
          c.humidity ? `<button class="v hum" data-e="${esc(c.humidity)}"><ha-icon icon="mdi:water-percent"></ha-icon><span></span></button>` : ""
        }<span class="v fc" data-e="${esc(c.weather)}"><ha-icon icon="mdi:weather-partly-cloudy"></ha-icon><span></span></span></div></div></div>
      <div class="pills"${np ? "" : ` style="display:none"`}>
        ${this._presenceId() ? `<button class="pill pres"><ha-icon></ha-icon><span></span></button>` : ""}
        ${link ? `<button class="pill link"><ha-icon></ha-icon><span></span><ha-icon class="ch" icon="mdi:chevron-right"></ha-icon></button>` : ""}
      </div></div>${
        this._ignoredId()
          ? `<div class="ign" hidden><div class="ihead"><span class="slot"><ha-icon icon="${IGNORE_ICON}"></ha-icon></span>
        <span class="txt"><span class="nm"></span><span class="isc"></span></span></div>
        <button class="pill stop"><ha-icon icon="${COUNT_ICON}"></ha-icon><span>Stop ignoring</span></button></div>`
          : ""
      }</ha-card>`;
    const wx = root.querySelector(".wx");
    let timer = null;
    let held = false;
    wx.addEventListener("pointerdown", () => {
      held = false;
      clearTimeout(timer);
      timer = setTimeout(() => {
        held = true;
        this._fire("haptic", "medium");
        this._more(this._config.temperature || this._config.weather);
      }, HOLD_MS);
    });
    ["pointerup", "pointercancel", "pointerleave"].forEach((t) => wx.addEventListener(t, () => clearTimeout(timer)));
    wx.addEventListener("contextmenu", (e) => e.preventDefault());
    // After a hold, the finger lifting must not "click" the dialog that just opened under it.
    wx.addEventListener("touchend", (e) => held && e.cancelable && e.preventDefault(), { passive: false });
    // A tap on a reading opens its own sensor; anywhere else on the weather, the forecast.
    wx.addEventListener("click", (e) => {
      if (held) return (held = false);
      const v = e.target.closest?.("[data-e]");
      this._more(v ? v.dataset.e : this._config.weather);
    });
    wx.addEventListener("keydown", (e) => {
      if (e.target !== wx || (e.key !== "Enter" && e.key !== " ")) return; // the reading button handles its own keys
      e.preventDefault();
      this._more(this._config.weather);
    });
    root.querySelector(".pres")?.addEventListener("click", () => {
      const p = this._config.presence;
      if (p?.navigation_path) this._navigate(p.navigation_path);
      else this._more(this._presenceId());
    });
    root.querySelector(".link")?.addEventListener("click", () => link?.navigation_path && this._navigate(link.navigation_path));
    root.querySelector(".stop")?.addEventListener("click", () => this._stopIgnoring());
    this._built = true;
    this._observe();
    this.ownerDocument.fonts?.ready?.then(() => this._fitAll());
  }

  _render() {
    inkSchedule(this, ".txt", () => this._fitAll());
    if (!this._config || !this._hass) return;
    if (!this._built) this._build();
    const hass = this._hass;
    const root = this.shadowRoot;
    let changed = false;
    const set = (node, v, html = false) => {
      if (!node) return;
      // HTML is compared with what was last written (innerHTML never serialises back to the same
      // string), so a reading under the finger isn't rebuilt mid-tap.
      if (html ? node._h !== v : node.textContent !== v) {
        html ? ((node.innerHTML = v), (node._h = v)) : (node.textContent = v);
        changed = true;
      }
    };

    const w = hass.states[this._config.weather];
    // The weather circle is a tap target (it opens the forecast), and a tap target is never grey:
    // grey weather (cloudy, fog, unknown) shows teal (design tokens → Colours).
    const [icon, wc] = WEATHER[w?.state] || ["mdi:weather-cloudy", C.grey];
    const color = wc === C.grey ? C.teal : wc;
    const shape = root.querySelector(".shape");
    shape.style.background = tint(color, 20);
    shape.querySelector("ha-icon").setAttribute("icon", icon);
    shape.querySelector("ha-icon").style.color = color;
    const cond = !w ? "Weather unavailable" : hass.formatEntityState ? hass.formatEntityState(w) : w.state.charAt(0).toUpperCase() + w.state.slice(1);
    set(root.querySelector(".nm"), cond);
    const real = root.querySelector(".v.real");
    if (real) set(real.querySelector("span"), `${this._config.temperature_name || "Real"} ${temp(hass.states[this._config.temperature]?.state)}`);
    const hum = root.querySelector(".v.hum");
    if (hum) {
      const h = pct(hass.states[this._config.humidity]?.state);
      set(hum.querySelector("span"), h);
      // The icon alone doesn't say what the number is: name it for assistive technology.
      const label = `Humidity ${h}`;
      if (hum.getAttribute("aria-label") !== label) hum.setAttribute("aria-label", label);
    }
    const fc = root.querySelector(".v.fc");
    if (fc.hidden !== !w) {
      fc.hidden = !w;
      changed = true;
    }
    if (w) set(fc.querySelector("span"), `${this._config.weather_name || "Forecast"} ${temp(w.attributes?.temperature)}`);

    const pres = root.querySelector(".pres");
    if (pres) {
      const home = this._home(hass.states[this._presenceId()]);
      pres.classList.toggle("home", home === true);
      pres.querySelector("ha-icon").setAttribute("icon", home ? "mdi:home-account" : "mdi:home-export-outline");
      const away = this._since ? (Date.now() - this._since > HISTORY_DAYS * 86400000 ? `${HISTORY_DAYS} d+` : ago(Date.now() - this._since)) : "";
      const label = home === null ? "Presence –" : home ? "Home" : away ? `Away · ${away}` : "Away";
      set(pres.querySelector("span"), label);
    }
    const link = root.querySelector(".link");
    const lc = this._link();
    if (link && lc) {
      link.querySelector("ha-icon").setAttribute("icon", lc.icon || "mdi:arrow-right");
      set(link.querySelector("span"), lc.name || "Open");
    }
    const ign = root.querySelector(".ign");
    if (ign) {
      const m = ignoring(hass, this._ignoredId());
      this._ignoring = m;
      // The pill rests for the people it was pressed for; nobody ignored, or someone else, ends it.
      if (!m || (this._pending && this._pending !== m.persons.concat(m.names).join("|"))) this._pending = false;
      if (ign.hidden !== !m) {
        ign.hidden = !m;
        changed = true;
      }
      if (m) {
        set(ign.querySelector(".nm"), `Ignoring ${m.who}`);
        set(ign.querySelector(".isc"), "Heating follows the next person home");
        const stop = ign.querySelector(".stop");
        const off = String(!!this._pending);
        if (stop.getAttribute("aria-disabled") !== off) stop.setAttribute("aria-disabled", off);
      }
    }
    // New text ("Away · 3 h", a longer condition, another name) can change what fits; check once per frame.
    if (changed && this._ro && !this._fitQueued) {
      this._fitQueued = true;
      requestAnimationFrame(() => {
        this._fitQueued = false;
        this._fitAll();
      });
    }
  }

  /* Stop ignoring asks first (in teal, the pill's colour), then has Home ETA count the phones it
     shows again. The pill rests until the row goes or the call fails; a failure (e.g. a user Home
     Assistant refuses) shows Home Assistant's own message, once. */
  async _stopIgnoring() {
    const m = this._ignoring;
    if (!m || this._pending || this._asking) return;
    this._asking = true;
    let ok;
    try {
      ok = await confirmDialog({
        title: `Stop ignoring ${m.who}`,
        icon: COUNT_ICON,
        color: C.teal,
        text: `Home presence will count ${m.several ? "their phones" : "their phone"} again.`,
        confirmLabel: "Stop ignoring",
      });
    } finally {
      this._asking = false;
    }
    if (!ok) return;
    this._pending = m.persons.concat(m.names).join("|");
    this._render();
    try {
      await this._hass.callService("home_eta", "stop_ignoring", m.persons.length ? { members: m.persons } : {}, undefined, false);
    } catch (err) {
      this._pending = false;
      this._render();
      this._fire("hass-notification", { message: err?.message || `Couldn't stop ignoring ${m.who}.` });
    }
  }

  _more(entityId) {
    if (entityId) this._fire("hass-more-info", { entityId });
  }

  _navigate(path) {
    history.pushState(null, "", path);
    this._fire("location-changed", { replace: false });
  }

  _fire(type, detail) {
    this.dispatchEvent(new CustomEvent(type, { detail, bubbles: true, composed: true }));
  }
}

async function registerWeatherPresenceCard() {
  await window.customElements.whenDefined("home-assistant");
  const registry = window.customElements;
  if (registry.get(WPC_TAG)) return;
  registry.define(WPC_TAG, WeatherPresenceCard);
  window.customCards = window.customCards || [];
  window.customCards.push({
    type: WPC_TAG,
    name: "Weather & presence",
    description: "Weather with your own outdoor temperature and humidity, plus a presence pill and a link pill.",
  });
  console.info(`%c WEATHER-PRESENCE-CARD %c ${WPC_VERSION} `, "background:#009688;color:#fff", "");
}

registerWeatherPresenceCard();
})();
