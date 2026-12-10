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
