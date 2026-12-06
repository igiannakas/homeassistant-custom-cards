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
