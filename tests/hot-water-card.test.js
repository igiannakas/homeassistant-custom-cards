// Behaviour test for hot-water-card (runs the real card in jsdom). Run: npm test
const assert = require("assert");
const load = require("./_harness");

const NOW = Date.parse("2026-12-06T10:30:00Z");
const iso = (min) => new Date(NOW + min * 60000).toISOString();
const st = (state, attributes = {}, extra = {}) => ({ state: String(state), attributes, ...extra });

const WH = "water_heater.roomstat_hot_water";
const BOILER = (k) => `sensor.roomstat_boiler_${k}`;

// Tonight's real states (6 Dec 2026, just after midnight): idle, nothing yet today.
function empty(over = {}) {
  return {
    [WH]: st("auto", {
      phase: "idle", phase_reason: "waiting for the next run", run_kind: null, run_started: null, run_first_burn_started_at: null,
      run_full_cycle: null, fill_gauge_pct: null, store_estimate_c: null, last_reheat_at: null, last_reheat_kind: null,
      last_reheat_first_burn_min: null, last_reheat_stop_reason: null, next_run_at: iso(60), next_run_early_from: iso(30),
      last_full_cycle_at: null, next_full_cycle_at: iso(6 * 1440), full_cycle_pending: false, buffer_attempts_today: 0,
      buffer_lockout_until: null, last_tado_command: null, tado_calls_today: 0, fallback: null, warnings: [],
    }),
    "binary_sensor.roomstat_hot_water_problem": st("off", { reason: null }),
    "sensor.roomstat_hot_water_last_reheat": st("unknown", { runs: [] }),
    "sensor.roomstat_hot_water_gas_saving_today": st("0.0", { pounds: 0.0, week_kwh: 0.0, week_pounds: 0.0 }),
    [BOILER("overlay_last")]: st("unknown", { events: [] }),
    [BOILER("condensing_share_today")]: st("0"),
    ...Object.fromEntries(
      ["room", "hot_water", "joint"].flatMap((k) => [`burn_${k}_condensing_today`, `burn_${k}_non_condensing_today`].map((n) => [BOILER(n), st("0.0")])),
    ),
    [BOILER("starts_today")]: st("0"),
    [BOILER("cut_outs_today")]: st("0"),
    [BOILER("longest_burn_today")]: st("0"),
    [BOILER("hot_water_shared_share_today")]: st("0"),
    [BOILER("gas_hot_water_today")]: st("0.0"),
    [BOILER("gas_today")]: st("0.0"),
    [BOILER("overlay_cut_outs_avoided")]: st("0.0"),
    [BOILER("overlay_starts_avoided")]: st("0.0"),
    [BOILER("overlay_kwh_saved")]: st("0.0"),
    "sensor.roomstat_gas_meter": st("27535.762", { unit_of_measurement: "m³" }),
    "sensor.roomstat_gas_measured_last_interval": st("8.31", { from: "2026-12-05T12:57:00+00:00", to: "2026-12-05T14:03:00+00:00", ratio: null }),
    "input_number.gas_meter_reading": st("0.0", { min: 0, max: 999999, step: 0.001 }),
    "button.roomstat_hot_water_now": st("unknown"),
    "button.roomstat_hot_water_full_cycle_now": st("unknown"),
    "button.roomstat_hot_water_stop": st("unknown"),
    "sensor.kitchen_boiler_temperature_lp_wakes": st("363.0", {}, { last_reported: iso(-1.5) }),
    ...over,
  };
}
const wh = (attrs, over = {}) => ({ [WH]: st("auto", { ...empty()[WH].attributes, ...attrs }), ...over });
// A day with burns, a fill, an overlay verdict.
function busy(over = {}) {
  return empty({
    ...wh({
      last_reheat_at: iso(-210), last_reheat_kind: "anchor", last_reheat_first_burn_min: 14, last_reheat_stop_reason: "cut_out",
      store_estimate_c: 54.5, last_full_cycle_at: iso(-4 * 1440), next_full_cycle_at: iso(2 * 1440), next_run_at: iso(210), next_run_early_from: iso(150),
      buffer_attempts_today: 2, buffer_lockout_until: iso(20), tado_calls_today: 38,
      last_tado_command: { at: iso(-212), action: "timer_on", ok: true, error: null, outcome: "ok" },
    }),
    "sensor.roomstat_hot_water_last_reheat": st(iso(-210), { kind: "anchor", stop_reason: "cut_out", store_estimate_c: 54.4, runs: [] }),
    "sensor.roomstat_hot_water_gas_saving_today": st("3.1", { pounds: 0.21, week_kwh: 14.6, week_pounds: 1.0 }),
    [BOILER("overlay_last")]: st("Overlay helped: 3 cut-outs vs 10, condensing 45 % vs 20 %", {
      room: "Living room", kind: "heatup", start: iso(-300), cut_outs: 3, baseline_cut_outs: 10, call_min: 70, verdict: "Overlay helped: 3 cut-outs vs 10, condensing 45 % vs 20 %",
    }),
    [BOILER("condensing_share_today")]: st("54"),
    [BOILER("burn_room_condensing_today")]: st("42"),
    [BOILER("burn_room_non_condensing_today")]: st("38"),
    [BOILER("burn_hot_water_condensing_today")]: st("30"),
    [BOILER("burn_hot_water_non_condensing_today")]: st("4"),
    [BOILER("burn_joint_condensing_today")]: st("1"),
    [BOILER("burn_joint_non_condensing_today")]: st("21"),
    [BOILER("starts_today")]: st("9"),
    [BOILER("cut_outs_today")]: st("7"),
    [BOILER("longest_burn_today")]: st("41"),
    [BOILER("hot_water_shared_share_today")]: st("55"),
    [BOILER("gas_hot_water_today")]: st("6.4"),
    [BOILER("gas_today")]: st("31.8"),
    [BOILER("overlay_cut_outs_avoided")]: st("4.5"),
    [BOILER("overlay_starts_avoided")]: st("3.0"),
    [BOILER("overlay_kwh_saved")]: st("1.9"),
    ...over,
  });
}

const CONFIG = { entity: WH };
(async () => {
  const t = await load("hot-water-card");
  const { window, document } = t;
  const calls = [];
  const hassOf = (states) => ({
    states,
    locale: { language: "en-GB", time_format: "24", time_zone: "server" },
    config: { time_zone: "Europe/London" },
    callService: async (...args) => {
      calls.push(args);
      if (hassOf.fail) throw new Error(hassOf.fail);
    },
  });
  const made = [];
  const mount = (states, config = CONFIG) => {
    const card = document.createElement("hot-water-card");
    card._now = () => NOW;
    card.addEventListener("hass-notification", (e) => t.events.push(["notification", e.detail.message]));
    document.body.appendChild(card);
    card.setConfig(config);
    card.hass = hassOf(states);
    made.push(card);
    return card;
  };
  const $ = (c, s) => c.shadowRoot.querySelector(s);
  const text = (c, s) => $(c, s).textContent.replace(/\s+/g, " ").trim();
  const sheetHost = () => document.querySelector("hot-water-card-sheet");
  const sheet = () => sheetHost().shadowRoot;
  const dialog = () => document.querySelector("hot-water-confirm-dialog");
  const clean = () => {
    document.querySelectorAll("hot-water-card-sheet, hot-water-confirm-dialog").forEach((n) => n.remove());
    made.splice(0).forEach((c) => c.remove());
    calls.length = 0;
    hassOf.fail = null;
  };
  const open = (c) => {
    $(c, "ha-card").click();
    const h = sheetHost();
    assert(h, "the sheet opened");
    return h.shadowRoot;
  };
  const after = async () => t.tick(0);
  // Wait out the 350 ms backdrop guard.
  const unguard = (c) => {
    c._sheet.openedAt -= 1000;
  };
  const BAD = /undefined|NaN|\bnull\b|unknown|None/;
  // What a person reads: a shadow root's text without its stylesheet.
  const vis = (root) => [...root.children].filter((n) => n.tagName !== "STYLE").map((n) => n.textContent).join(" ").replace(/\s+/g, " ");
  const faceText = (c) => vis(c.shadowRoot);

  /* ---------- Registration ---------- */
  {
    assert(window.customCards.some((x) => x.type === "hot-water-card" && x.name === "Hot water" && x.description), "registered in customCards");
    assert.strictEqual(window.customCards.filter((x) => x.type === "hot-water-card").length, 1);
    const src = require("fs").readFileSync(require("path").join(__dirname, "..", "cards", "hot-water-card", "hot-water-card.js"), "utf8");
    window.eval(src);
    await t.tick(0);
    assert.strictEqual(window.customCards.filter((x) => x.type === "hot-water-card").length, 1, "loaded twice is harmless");
    assert.strictEqual(t.Card.getStubConfig().entity, WH);
    const form = t.Card.getConfigForm();
    assert(form.schema.some((s) => s.name === "entity" && s.required), "editor asks for the entity");
    assert.strictEqual(form.computeLabel({ name: "meter_entity" }), "Gas meter reading helper");
  }

  /* ---------- Config ---------- */
  {
    const c = document.createElement("hot-water-card");
    const bad = (cfg, re) => assert.throws(() => c.setConfig(cfg), re);
    bad({ entity: "nope" }, /not an entity id/);
    bad({ entity: "sensor.x" }, /not a water heater/);
    bad({ title: 5 }, /title must be text/);
    bad({ meter_entity: "sensor.x" }, /must be a input_number entity/);
    bad({ now_button: "button" }, /not an entity id/);
    bad({ full_cycle_button: "switch.x" }, /must be a button entity/);
    bad({ stop_button: "script.x" }, /must be a button entity/);
    bad({ pipe_entity: "light.x" }, /must be a sensor entity/);
    bad({ entities: [] }, /map of name/);
    bad({ entities: { nothing: "sensor.x" } }, /unknown name "nothing"/);
    bad({ entities: { starts: "starts" } }, /entities\.starts: "starts" is not an entity id/);
    c.setConfig({});
    const d = c._config;
    assert.strictEqual(d.entity, WH);
    assert.strictEqual(d.title, "Hot water");
    assert.strictEqual(d.meter, "input_number.gas_meter_reading");
    assert.strictEqual(d.nowButton, "button.roomstat_hot_water_now");
    assert.strictEqual(d.fullButton, "button.roomstat_hot_water_full_cycle_now");
    assert.strictEqual(d.stopButton, "button.roomstat_hot_water_stop");
    assert.strictEqual(d.pipes, "sensor.kitchen_boiler_temperature_lp_wakes");
    assert.strictEqual(d.e.starts, "sensor.roomstat_boiler_starts_today");
    assert.strictEqual(d.e.gas_meter, "sensor.roomstat_gas_meter");
    assert.strictEqual(d.e.last_reheat, "sensor.roomstat_hot_water_last_reheat");
    assert.strictEqual(d.e.problem, "binary_sensor.roomstat_hot_water_problem");
    // Another water heater derives its own names; an override wins over the derived name.
    c.setConfig({ entity: "water_heater.cabin_hot_water", title: " Cabin ", entities: { starts: "sensor.my_starts", gas_total: "" } });
    assert.strictEqual(c._config.e.starts, "sensor.my_starts");
    assert.strictEqual(c._config.e.gas_total, "sensor.cabin_boiler_gas_today", "an empty override keeps the derived name");
    assert.strictEqual(c._config.e.condensing_share, "sensor.cabin_boiler_condensing_share_today");
    assert.strictEqual(c._config.e.last_reheat, "sensor.cabin_hot_water_last_reheat");
    assert.strictEqual(c._config.title, "Cabin");
    // A title is shown.
    clean();
    const m = mount(empty(), { title: "Cylinder" });
    assert.strictEqual(text(m, ".title"), "Cylinder");
    assert.strictEqual(m.getCardSize(), 6);
    t.eq(m.getGridOptions(), { columns: "full", rows: "auto" });
    clean();
  }

  /* ---------- The real empty state ---------- */
  {
    const c = mount(empty());
    assert.strictEqual(text(c, ".s1"), "Idle · next 11:30, may start from 11:00");
    assert.strictEqual(text(c, ".s2"), "No reheat yet");
    assert.strictEqual(text(c, ".ck"), "Condensing today · –", "no minutes: no share");
    const bars = [...c.shadowRoot.querySelectorAll(".bar")];
    assert.strictEqual(bars.length, 3);
    for (const b of bars) {
      assert(b.classList.contains("empty"), "an empty track");
      assert.strictEqual(b.querySelector(".nil").textContent, "–");
      assert.strictEqual(b.querySelectorAll(".b.z").length, 2, "no segment has a width");
    }
    assert.strictEqual(text(c, ".ov"), "No room heat-up judged yet");
    assert.deepStrictEqual([...c.shadowRoot.querySelectorAll(".stats > div")].map((d) => d.textContent), ["0Starts", "0Cut-outs", "0 kWhHot water gas", "0pSaved today"]);
    assert(!BAD.test(faceText(c)), `no degraded words: ${faceText(c)}`);
    assert.strictEqual($(c, ".msgs").children.length, 0, "no warnings");
    assert.strictEqual($(c, ".fill").hidden, true);
    assert.strictEqual($(c, ".shape").style.color, "var(--teal-color, #009688)");
    assert.strictEqual($(c, ".shape ha-icon").getAttribute("icon"), "mdi:water-boiler");
    clean();
  }

  /* ---------- Idle, populated ---------- */
  {
    const c = mount(busy());
    assert.strictEqual(text(c, ".s1"), "Idle · next 14:00, may start from 13:00");
    assert.strictEqual(text(c, ".s2"), "Filled 07:00 · about 54° · first cut-out");
    assert.strictEqual(text(c, ".ck"), "Condensing today · 54%");
    const rows = [...c.shadowRoot.querySelectorAll(".rowb")];
    assert.deepStrictEqual(rows.map((r) => r.querySelector(".rn").textContent), ["Rooms", "Hot water", "Together"]);
    assert.deepStrictEqual(rows.map((r) => [...r.querySelectorAll(".b > span")].map((s) => s.textContent)), [["42 min", "38 min"], ["30 min", "4 min"], ["1 min", "21 min"]]);
    assert.strictEqual(rows[0].querySelector(".b.on").style.flexGrow, "42");
    assert.strictEqual(rows[0].querySelector(".b.off").title, "38 min not condensing");
    assert.strictEqual(text(c, ".ov"), "Overlay helped · Living room 05:30 · 3 cut-outs against 10 alone".replace("05:30", "05:30"));
    assert.deepStrictEqual([...c.shadowRoot.querySelectorAll(".stats > div")].map((d) => d.textContent), ["9Starts", "7Cut-outs", "6.4 kWhHot water gas", "21pSaved today"]);
    assert.strictEqual($(c, ".ov ha-icon").getAttribute("icon"), "mdi:check-circle");
    assert.strictEqual($(c, ".ov ha-icon").style.color, "var(--green-color, #4caf50)");
    assert(!BAD.test(faceText(c)));
    clean();
  }

  /* ---------- The share is worked out when its sensor is gone; a day with no minutes is "–" ---------- */
  {
    const s = busy();
    delete s[BOILER("condensing_share_today")];
    const c = mount(s);
    assert.strictEqual(text(c, ".ck"), "Condensing today · 54%", "73 of 136 minutes, worked out from the six sensors");
    c.hass = hassOf({ ...s, [BOILER("condensing_share_today")]: st("unavailable") });
    assert.strictEqual(text(c, ".ck"), "Condensing today · 54%");
    clean();
  }

  /* ---------- Narrow segments hide their label ---------- */
  {
    const c = mount(busy({ [BOILER("burn_joint_condensing_today")]: st("1"), [BOILER("burn_joint_non_condensing_today")]: st("200") }));
    const joint = c.shadowRoot.querySelectorAll(".rowb")[2];
    assert(joint.querySelector(".b.on").classList.contains("nl"), "the 1 min of 201 hides its label");
    assert(!joint.querySelector(".b.off").classList.contains("nl"));
    assert.strictEqual(joint.querySelector(".b.on").title, "1 min condensing", "its value stays in the title");
    const rooms = c.shadowRoot.querySelectorAll(".rowb")[0];
    assert(!rooms.querySelector(".b.on").classList.contains("nl"));
    // One side zero: the other fills the track, the zero one has no width.
    c.hass = hassOf(busy({ [BOILER("burn_room_non_condensing_today")]: st("0") }));
    const r = c.shadowRoot.querySelectorAll(".rowb")[0];
    assert(r.querySelector(".b.off").classList.contains("z"));
    assert(!r.querySelector(".bar").classList.contains("empty"));
    // Strings, negatives and junk never reach a width.
    c.hass = hassOf(busy({ [BOILER("burn_room_condensing_today")]: st("-5"), [BOILER("burn_room_non_condensing_today")]: st("abc") }));
    const j = c.shadowRoot.querySelectorAll(".rowb")[0];
    assert(j.querySelector(".bar").classList.contains("empty"));
    assert(!/NaN/.test(j.innerHTML) && !/NaN/.test(j.querySelector(".b.on").getAttribute("style") || ""));
    clean();
  }

  /* ---------- Heating, a joined run ---------- */
  {
    const c = mount(wh({ phase: "heating", run_kind: "join", run_started: iso(-14), run_first_burn_started_at: iso(-12), fill_gauge_pct: 62, next_run_at: null, next_run_early_from: null }));
    assert.strictEqual(text(c, ".s1"), "Heating · joined a room · 12 min");
    assert.strictEqual(text(c, ".s2"), "Fill about 62% · stops at the first cut-out");
    assert(c.shadowRoot.querySelector(".s1 .hot"), "the word in the heating colour");
    assert.strictEqual($(c, ".fill").hidden, false);
    assert.strictEqual($(c, ".fill i").style.width, "62%");
    assert.strictEqual($(c, ".shape").style.color, "var(--orange-color, #ff9800)");
    // The minutes move with the clock, not with a state.
    c._now = () => NOW + 3 * 60000;
    c._render();
    assert.strictEqual(text(c, ".s1"), "Heating · joined a room · 15 min");
    // Without the first flame the run's start counts; without a gauge no bar.
    c.hass = hassOf(wh({ phase: "heating", run_kind: "anchor", run_started: iso(-20), run_first_burn_started_at: null, fill_gauge_pct: null }));
    assert.strictEqual(text(c, ".s1"), "Heating · scheduled run · 23 min");
    assert.strictEqual($(c, ".fill").hidden, true);
    assert(!BAD.test(text(c, ".s2")), text(c, ".s2"));
    // A gauge over 100 or a string is held to the track.
    c.hass = hassOf(wh({ phase: "heating", run_kind: "anchor", run_started: iso(-20), fill_gauge_pct: "140" }));
    assert.strictEqual($(c, ".fill i").style.width, "100%");
    clean();
  }

  /* ---------- Every phase ---------- */
  {
    const c = mount(wh({ phase: "calling", run_kind: "anchor", run_started: iso(-1) }));
    assert.strictEqual(text(c, ".s1"), "Switching on");
    const cases = [
      [{ phase: "full_cycle", run_kind: "full_cycle", run_started: iso(-10), run_first_burn_started_at: iso(-9), run_full_cycle: true }, "Full cycle · 9 min", "Reaches 59–60° · test the bath by hand"],
      [{ phase: "full_cycle", run_full_cycle: true, run_started: iso(-3), fill_gauge_pct: 30 }, "Full cycle · 3 min", "Fill about 30% · reaches 59–60° · test the bath by hand"],
      [{ phase: "calling", run_kind: "full_cycle", run_full_cycle: true, run_started: iso(-1) }, "Full cycle · switching on", "Reaches 59–60° · test the bath by hand"],
      [{ phase: "off" }, "Off", "No reheat yet"],
      [{ phase: "vacation" }, "Vacation", "No reheat yet"],
      [{ phase: "tado_off" }, "Off in the Tado app", "No reheat yet"],
      [{ phase: "timed", run_kind: "timed", run_started: iso(-5), run_first_burn_started_at: null }, "Timed run · 5 min", "No reheat yet"],
      [{ phase: "buffer_trial", run_kind: "buffer", run_started: iso(-4) }, "Buffer trial · 4 min", "Stops at the first cut-out"],
    ];
    for (const [attrs, s1, s2] of cases) {
      c.hass = hassOf(wh(attrs));
      assert.strictEqual(text(c, ".s1"), s1, JSON.stringify(attrs));
      assert.strictEqual(text(c, ".s2"), s2, s1);
    }
    c.hass = hassOf(wh({ phase: "off" }));
    assert.strictEqual($(c, ".shape").style.color, "var(--grey-color, #9e9e9e)");
    assert.strictEqual($(c, ".shape ha-icon").getAttribute("icon"), "mdi:water-boiler-off");
    c.hass = hassOf(wh({ phase: "vacation" }));
    assert.strictEqual($(c, ".shape ha-icon").getAttribute("icon"), "mdi:airplane");
    c.hass = hassOf(wh({ phase: "mystery" }));
    assert.strictEqual(text(c, ".s1"), "Mystery");
    clean();
  }

  /* ---------- Missing and unavailable ---------- */
  {
    const c = mount({});
    assert.strictEqual(text(c, ".s1"), "Not found");
    assert.strictEqual(text(c, ".ck"), "Condensing today · –");
    assert(!BAD.test(faceText(c).replace(/No room heat-up judged yet/, "")), faceText(c));
    assert.strictEqual($(c, ".shape").style.color, "var(--grey-color, #9e9e9e)");
    c.hass = hassOf({ [WH]: st("unavailable") });
    assert.strictEqual(text(c, ".s1"), "Not available");
    $(c, "ha-card").click();
    const r = sheet();
    assert(r.querySelector('[data-a="now"]').disabled && r.querySelector('[data-a="full"]').disabled, "buttons disabled");
    assert.strictEqual(r.querySelector(".note").textContent, "Hot water is not available.");
    assert(!BAD.test(vis(r).replace(/Hot water is not available/, "")), vis(r));
    clean();
    // Nulls, strings and the wrong shapes everywhere.
    const odd = mount(
      busy({
        ...wh({ warnings: "nope", last_tado_command: "x", fill_gauge_pct: null, tado_calls_today: "12", buffer_attempts_today: "2", next_run_at: "not a date", last_reheat_at: 5, store_estimate_c: "hot" }),
        [BOILER("starts_today")]: st("unknown"),
        [BOILER("overlay_last")]: st("???", { room: 5, cut_outs: "x" }),
        "sensor.roomstat_hot_water_gas_saving_today": st("2.0", { pounds: "bad", week_kwh: null }),
        "sensor.kitchen_boiler_temperature_lp_wakes": st("unavailable"),
      }),
    );
    assert(!BAD.test(faceText(odd).replace(/No room heat-up judged yet/, "")), faceText(odd));
    open(odd);
    const body = vis(sheet()).replace(/Hot water used since then is not seen\./, "");
    assert(!/undefined|NaN|\bnull\b|None/.test(body), body);
    clean();
  }

  /* ---------- Warnings: red, amber, words ---------- */
  {
    const red = ["no_flame", "switch_on_failed", "switch_on_unconfirmed", "switch_on_not_taken", "switch_on_limit", "stop_failed", "stop_unconfirmed", "runs_failing", "commands_failing", "stalled", "no_reheat", "statistics_failing", "sensors_stale"];
    const c = mount(wh({ warnings: [] }));
    for (const k of red) {
      c.hass = hassOf(wh({ warnings: [k] }));
      const m = c.shadowRoot.querySelectorAll(".msg.red");
      assert.strictEqual(m.length, 1, k);
      assert(/^[A-Z].*\.$/.test(m[0].textContent), `a plain sentence for ${k}: ${m[0].textContent}`);
      assert(!/_/.test(m[0].textContent), k);
      assert.strictEqual(m[0].getAttribute("role"), "alert");
      assert.strictEqual($(c, ".shape").style.color, "var(--red-color, #f44336)", `${k} paints the icon red`);
      assert.strictEqual($(c, ".shape ha-icon").getAttribute("icon"), "mdi:water-boiler-alert");
    }
    c.hass = hassOf(wh({ warnings: ["full_cycle_overdue"] }));
    assert.strictEqual(c.shadowRoot.querySelectorAll(".msg.amber").length, 1);
    assert.strictEqual(c.shadowRoot.querySelectorAll(".msg.red").length, 0);
    assert.strictEqual($(c, ".shape").style.color, "var(--amber-color, #ffc107)");
    // Timed mode is amber, from the fallback or the phase.
    c.hass = hassOf(wh({ phase: "timed", run_started: iso(-1), fallback: "timed" }));
    assert.strictEqual(c.shadowRoot.querySelectorAll(".msg.amber").length, 1);
    assert(/fixed timers/.test(text(c, ".msgs")));
    // Stale sensors (red) take the amber timed row with them.
    c.hass = hassOf(wh({ phase: "timed", run_started: iso(-1), fallback: "timed", warnings: ["sensors_stale"] }));
    assert.strictEqual(c.shadowRoot.querySelectorAll(".msgs .msg").length, 1);
    assert.strictEqual(c.shadowRoot.querySelectorAll(".msg.red").length, 1);
    // Red before amber; an unknown key shows its name in words; the problem sensor adds its reasons once.
    c.hass = hassOf(wh({ warnings: ["full_cycle_overdue", "no_flame", "odd_new_thing"] }, { "binary_sensor.roomstat_hot_water_problem": st("on", { reason: "no_flame, statistics_failing" }) }));
    const msgs = [...c.shadowRoot.querySelectorAll(".msgs .msg")];
    assert.deepStrictEqual(msgs.map((m) => m.className.replace("msg ", "")), ["red", "red", "red", "amber"]);
    assert(msgs.some((m) => m.textContent === "Odd new thing."));
    assert.strictEqual(msgs.filter((m) => /did not fire/.test(m.textContent)).length, 1, "no_flame once");
    // The problem sensor alone.
    c.hass = hassOf(wh({ warnings: [] }, { "binary_sensor.roomstat_hot_water_problem": st("on", { reason: null }) }));
    assert.strictEqual(c.shadowRoot.querySelectorAll(".msg.red").length, 1);
    assert(/hot water problem/.test(text(c, ".msgs")));
    // Gone again: the banner goes and the node stays.
    const box = $(c, ".msgs");
    c.hass = hassOf(wh({ warnings: [] }));
    assert.strictEqual($(c, ".msgs"), box);
    assert.strictEqual(box.children.length, 0);
    clean();
  }

  /* ---------- The overlay line, each verdict ---------- */
  {
    const c = mount(busy());
    const ov = (state, attrs) => {
      c.hass = hassOf(busy({ [BOILER("overlay_last")]: st(state, { room: "Study", start: iso(-60), ...attrs }) }));
      return { line: text(c, ".ov"), icon: $(c, ".ov ha-icon").getAttribute("icon"), color: $(c, ".ov ha-icon").style.color };
    };
    let r = ov("Overlay helped: 3 cut-outs vs 10, condensing 45 % vs 20 %", { cut_outs: 3, baseline_cut_outs: 10 });
    assert.strictEqual(r.line, "Overlay helped · Study 09:30 · 3 cut-outs against 10 alone");
    assert.strictEqual(r.color, "var(--green-color, #4caf50)");
    r = ov("No better: 6 cut-outs vs 6", { cut_outs: 6, baseline_cut_outs: 6 });
    assert.strictEqual(r.line, "No better · Study 09:30 · 6 cut-outs against 6 alone");
    assert.strictEqual(r.color, "var(--grey-color, #9e9e9e)");
    r = ov("Worse: 9 cut-outs vs 6, landing 12 min later", { cut_outs: 9, baseline_cut_outs: 6 });
    assert.strictEqual(r.line, "Worse · Study 09:30 · 9 cut-outs against 6 alone, landing 12 min later");
    assert.strictEqual(r.color, "var(--red-color, #f44336)");
    assert.strictEqual(r.icon, "mdi:alert-circle");
    r = ov("Alone: 5 cut-outs (baseline 7)", { cut_outs: 5, baseline_cut_outs: 7 });
    assert.strictEqual(r.line, "Alone · Study 09:30 · 5 cut-outs, no hot water");
    assert.strictEqual(r.color, "var(--grey-color, #9e9e9e)");
    r = ov("Too short to judge: 1 cut-out in 3 min of call", { kind: "buffer", room: null, cut_outs: 1, call_min: 3 });
    assert.strictEqual(r.line, "Too short to judge · Buffer attempt 09:30 · 1 cut-out in 3 min of call");
    r = ov("Overlay helped: 2 cut-outs vs 5 expected for that call", { kind: "buffer", room: null, cut_outs: 2, baseline_cut_outs: 5 });
    assert.strictEqual(r.line, "Overlay helped · Buffer attempt 09:30 · 2 cut-outs against 5 expected");
    // Unknown and unavailable: no verdict yet. Odd text is shown, not hidden.
    for (const s of ["unknown", "unavailable"]) {
      c.hass = hassOf(busy({ [BOILER("overlay_last")]: st(s) }));
      assert.strictEqual(text(c, ".ov"), "No room heat-up judged yet");
    }
    r = ov("Brand new verdict: something", { cut_outs: null, baseline_cut_outs: null });
    assert(/Brand new verdict/.test(r.line) && /something/.test(r.line), r.line);
    // Yesterday's event carries its day.
    c.hass = hassOf(busy({ [BOILER("overlay_last")]: st("No better: 6 cut-outs vs 6", { room: "Study", start: iso(-1700), cut_outs: 6, baseline_cut_outs: 6 }) }));
    assert(/Study Sat 06:10/.test(text(c, ".ov")), text(c, ".ov"));
    clean();
  }

  /* ---------- Times follow the profile: 12-hour, another zone ---------- */
  {
    const c = mount(busy());
    c.hass = { ...hassOf(busy()), locale: { language: "en-GB", time_format: "12", time_zone: "server" } };
    assert(/next 2:00\s?pm/i.test(text(c, ".s1")), text(c, ".s1"));
    c.hass = { ...hassOf(busy()), locale: { language: "en-GB", time_format: "24", time_zone: "server" }, config: { time_zone: "Asia/Tokyo" } };
    assert(/next 23:00/.test(text(c, ".s1")), text(c, ".s1"));
    clean();
  }

  /* ---------- Node identity survives updates; unchanged text is not rewritten ---------- */
  {
    const c = mount(busy());
    const nodes = ["ha-card", ".head", ".s1", ".s2", ".msgs", ".cond", ".rowb", ".bar", ".b.on", ".ov", ".stats", ".stats b", ".shape ha-icon", ".fill"].map((s) => [s, $(c, s)]);
    const s1 = $(c, ".s1").firstChild;
    for (let i = 0; i < 3; i++) c.hass = hassOf(busy({ [BOILER("starts_today")]: st(9 + i) }));
    for (const [s, n] of nodes) assert.strictEqual($(c, s), n, `${s} kept`);
    assert.strictEqual($(c, ".s1").firstChild, s1, "an unchanged line is not rewritten");
    assert.strictEqual(text(c, ".stats > div b"), "11");
    // A title change in setConfig rebuilds once.
    c.setConfig({ ...CONFIG, title: "Cylinder" });
    assert.strictEqual(text(c, ".title"), "Cylinder");
    clean();
  }

  /* ---------- The sheet: open, tabs, close ---------- */
  {
    const c = mount(busy());
    const r = open(c);
    load.assertSheetClose(r, "hot water sheet");
    assert.strictEqual(r.querySelector(".dialog").getAttribute("aria-modal"), "true");
    assert.strictEqual(r.querySelector(".title").textContent, "Hot water");
    assert.strictEqual(r.querySelector('[data-s="text"]').textContent.replace(/\s+/g, " ").trim(), "Idle · next 14:00, may start from 13:00");
    const tabs = [...r.querySelectorAll('[role="tab"]')];
    assert.deepStrictEqual(tabs.map((b) => b.textContent), ["Hot water", "Gas", "Controller"]);
    assert.deepStrictEqual(tabs.map((b) => b.getAttribute("aria-selected")), ["true", "false", "false"]);
    const panels = () => [...r.querySelectorAll("[data-p]")].map((p) => !p.hidden);
    assert.deepStrictEqual(panels(), [true, false, false]);
    // Only one sheet at a time.
    $(c, "ha-card").click();
    assert.strictEqual(document.querySelectorAll("hot-water-card-sheet").length, 1);
    // Tabs by tap and by key.
    tabs[1].click();
    assert.deepStrictEqual(panels(), [false, true, false]);
    assert.strictEqual(tabs[1].getAttribute("tabindex"), "0");
    r.querySelector(".seg").dispatchEvent(new window.KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }));
    assert.deepStrictEqual(panels(), [false, false, true]);
    r.querySelector(".seg").dispatchEvent(new window.KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }));
    assert.deepStrictEqual(panels(), [true, false, false], "wraps");
    r.querySelector(".seg").dispatchEvent(new window.KeyboardEvent("keydown", { key: "End", bubbles: true }));
    assert.deepStrictEqual(panels(), [false, false, true]);
    r.querySelector(".seg").dispatchEvent(new window.KeyboardEvent("keydown", { key: "Home", bubbles: true }));
    assert.deepStrictEqual(panels(), [true, false, false]);
    // The tab survives a state update; the two buttons are on every tab.
    tabs[2].click();
    c.hass = hassOf(busy({ [BOILER("starts_today")]: st(10) }));
    assert.deepStrictEqual(panels(), [false, false, true]);
    assert.strictEqual(r.querySelectorAll(".foot button:not([hidden])").length, 2);
    // ✕, Escape, backdrop (after the guard).
    r.querySelector(".x").click();
    assert(!sheetHost(), "✕ closes");
    open(c);
    document.dispatchEvent(new window.KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    assert(!sheetHost(), "Escape closes");
    const r2 = open(c);
    r2.querySelector(".backdrop").click();
    assert(sheetHost(), "the tap that opened it does not close it");
    unguard(c);
    r2.querySelector(".backdrop").click();
    assert(!sheetHost(), "the backdrop closes after the guard");
    // The keyboard opens it from the card.
    $(c, "ha-card").dispatchEvent(new window.KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
    assert(sheetHost(), "Enter opens it");
    $(c, "ha-card").dispatchEvent(new window.KeyboardEvent("keydown", { key: " ", bubbles: true }));
    assert.strictEqual(document.querySelectorAll("hot-water-card-sheet").length, 1);
    clean();
  }

  /* ---------- The store estimate is a minimum after a buffer run (1.0.1) ---------- */
  {
    const val = (flag) => (flag === "absent" ? {} : { store_estimate_is_minimum: flag });
    const s = (r, k) => r.querySelector(`[data-s="${k}"]`).textContent.replace(/\s+/g, " ").trim();
    // The ordinary busy day, with only the water heater's flag changed.
    const withFlag = (flag, over = {}) => {
      const b = busy(over);
      b[WH] = st("auto", { ...b[WH].attributes, ...val(flag) });
      return b;
    };
    const HINT = "After a buffer run the cylinder can be hotter than the estimate, up to 60–65°: test bath water by hand.";
    // False and absent read exactly as before: "about", no extra sentence.
    for (const flag of [false, "absent"]) {
      const c = mount(withFlag(flag));
      assert.strictEqual(text(c, ".s2"), "Filled 07:00 · about 54° · first cut-out", `flag ${flag}`);
      const r = open(c);
      assert.strictEqual(s(r, "filled"), "07:00Filled54°Store, about14 minFirst burn", `flag ${flag}`);
      assert.strictEqual(s(r, "filledHint"), "Stopped at the first cut-out, in a scheduled run. Hot water used since then is not seen.", `flag ${flag}`);
      assert(!/or more|at least|buffer run/.test(vis(r) + faceText(c)), `flag ${flag}`);
      clean();
    }
    // True: a floor in the card's own words, in one unbreakable piece, and the bath-water sentence.
    {
      const c = mount(withFlag(true));
      assert.strictEqual(text(c, ".s2"), "Filled 07:00 · 54° or more · first cut-out");
      const parts = [...c.shadowRoot.querySelectorAll(".s2 .p")].map((n) => n.textContent);
      assert.deepStrictEqual(parts, ["Filled 07:00", "54° or more", "first cut-out"], "each value is one nowrap piece");
      assert(!/about/.test(text(c, ".s2")), "no exact-sounding word on the face");
      const r = open(c);
      assert.strictEqual(s(r, "filled"), "07:00Filled54°Store, at least14 minFirst burn");
      assert.strictEqual(s(r, "filledHint"), `Stopped at the first cut-out, in a scheduled run. Hot water used since then is not seen. ${HINT}`);
      assert(!/undefined|NaN|null/.test(vis(r) + faceText(c)), "no broken text");
      // The flag turns on and off with the next state, in place.
      c.hass = hassOf(withFlag(false));
      assert.strictEqual(text(c, ".s2"), "Filled 07:00 · about 54° · first cut-out");
      assert.strictEqual(s(r, "filled"), "07:00Filled54°Store, about14 minFirst burn");
      assert(!s(r, "filledHint").includes("buffer run"));
      c.hass = hassOf(withFlag(true));
      assert.strictEqual(text(c, ".s2"), "Filled 07:00 · 54° or more · first cut-out");
      clean();
    }
    // A string "true" counts, anything else (a string "false", a number) does not.
    for (const [flag, min] of [["true", true], ["false", false], [1, false], [null, false], ["yes", false]]) {
      const c = mount(withFlag(flag));
      assert.strictEqual(/or more/.test(text(c, ".s2")), min, `flag ${JSON.stringify(flag)}`);
      clean();
    }
    // A flag with no store figure says nothing about a temperature: dash, no sentence, no stray words.
    {
      const c = mount(withFlag(true, { "sensor.roomstat_hot_water_last_reheat": st(iso(-210), { kind: "anchor", stop_reason: "cut_out", runs: [] }) }));
      assert.strictEqual(text(c, ".s2"), "Filled 07:00 · first cut-out");
      const r = open(c);
      assert(!s(r, "filledHint").includes("buffer run"));
      assert(!/undefined|NaN|null/.test(vis(r) + faceText(c)));
      clean();
    }
    // No reheat yet, flag on: the empty-day wording is untouched.
    {
      const eb = empty();
      eb[WH] = st("auto", { ...eb[WH].attributes, store_estimate_is_minimum: true });
      const c = mount(eb);
      assert.strictEqual(text(c, ".s2"), "No reheat yet");
      assert.strictEqual(s(open(c), "filledHint"), "No reheat yet.");
      clean();
    }
  }

  /* ---------- Sheet content ---------- */
  {
    const c = mount(busy());
    const r = open(c);
    const s = (k) => r.querySelector(`[data-s="${k}"]`).textContent.replace(/\s+/g, " ").trim();
    assert.strictEqual(s("filled"), "07:00Filled54°Store, about14 minFirst burn");
    assert.strictEqual(s("filledHint"), "Stopped at the first cut-out, in a scheduled run. Hot water used since then is not seen.");
    assert.strictEqual(s("ovTiles"), "4.5Cut-outs avoided3Starts avoided1.9 kWhSaved");
    assert.strictEqual(s("ovHint"), "Helped · Living room 05:30: 3 cut-outs against 10 alone, condensing 45% against 20%.");
    assert.strictEqual(s("gasTiles"), "6.4 kWhHot water31.8 kWhAll gas3.1 kWhSaved · 21p");
    assert(/This week: 14.6 kWh · £1.00/.test(s("gasHint")), s("gasHint"));
    assert(/27,535\.762 m³/.test(s("meterHint")) && /8\.3 kWh/.test(s("meterHint")) && /12:57–14:03/.test(s("meterHint")) && /Don't read the meter while the hob is on\./.test(s("meterHint")), s("meterHint"));
    assert.strictEqual(s("boilerTiles"), "9Starts7Cut-outs41 minLongest burn55%Shared");
    assert.strictEqual(s("fullRows"), "LastWed 2 Dec 10:30NextTue 8 Dec 10:30PendingNo");
    assert(/Switched on 06:58 · ok/.test(s("ctlRows")), s("ctlRows"));
    assert(/Tado calls today38/.test(s("ctlRows")) && /Pipe sensors1 min ago/.test(s("ctlRows")) && /Buffer runs today2 · next possible 10:50/.test(s("ctlRows")) && /FallbackNot in use/.test(s("ctlRows")) && /WarningsNo warnings/.test(s("ctlRows")), s("ctlRows"));
    // Today's warnings are named on the controller tab.
    c.hass = hassOf(busy(wh({ warnings: ["no_flame", "stalled"], fallback: "timed", last_tado_command: { at: iso(-3), action: "auto", ok: false, error: "x", outcome: "unknown" } })));
    assert(/Warnings.*No flame, Stalled/.test(s("ctlRows")) && /FallbackTimed runs/.test(s("ctlRows")) && /Handed back 10:27 · no answer/.test(s("ctlRows")), s("ctlRows"));
    // The glyph carries the state's colour and icon.
    assert.strictEqual(r.querySelector(".glyph ha-icon").getAttribute("icon"), "mdi:water-boiler-alert");
    // Empty day: no figure reads unknown.
    c.hass = hassOf(empty());
    assert.strictEqual(s("filledHint"), "No reheat yet.");
    assert.strictEqual(s("ovHint"), "No room heat-up judged yet.");
    assert.strictEqual(s("filled"), "–Filled–Store, about–First burn");
    assert(!/undefined|NaN|null|unknown/.test(vis(r)), vis(r));
    // The week line is left out where the attribute is absent, and read from a string.
    c.hass = hassOf(busy({ "sensor.roomstat_hot_water_gas_saving_today": st("3.1", { pounds: 0.21 }) }));
    assert(!/This week/.test(s("gasHint")), s("gasHint"));
    c.hass = hassOf(busy({ "sensor.roomstat_hot_water_gas_saving_today": st("3.1", { pounds: "0.21", week_kwh: "14.6", week_pounds: "1.0" }) }));
    assert(/This week: 14.6 kWh · £1.00/.test(s("gasHint")), s("gasHint"));
    // A pound or more reads in pounds; under it in pence.
    assert.strictEqual(s("gasTiles").includes("21p"), true);
    c.hass = hassOf(busy({ "sensor.roomstat_hot_water_gas_saving_today": st("20", { pounds: 1.4 }) }));
    assert(/£1\.40/.test(s("gasTiles")) && /£1\.40/.test(text(c, ".stats")), s("gasTiles"));
    clean();
  }

  /* ---------- The meter box ---------- */
  {
    const c = mount(busy());
    const r = open(c);
    const input = r.querySelector(".field input");
    const save = r.querySelector(".save");
    const res = () => r.querySelector('[data-s="meterRes"]');
    assert.strictEqual(input.value, "", "prefilled with nothing");
    assert.strictEqual(input.getAttribute("inputmode"), "decimal");
    const press = async (v) => {
      input.value = v;
      save.click();
      await after();
    };
    await press("");
    assert.strictEqual(calls.length, 0);
    assert(!res().hidden && /Type the meter reading first/.test(res().textContent) && res().classList.contains("bad"));
    await press("abc");
    assert(/not a number/.test(res().textContent));
    await press("12.3.4");
    assert(/not a number/.test(res().textContent));
    await press("-5");
    assert(/not a number/.test(res().textContent));
    await press("27535.700");
    assert(/below the last reading, 27,535\.762 m³/.test(res().textContent), res().textContent);
    await press("1000000");
    assert(/takes 0 to 999,999/.test(res().textContent), res().textContent);
    assert.strictEqual(calls.length, 0, "nothing was sent for any of those");
    await press("27536.1234");
    assert.strictEqual(calls.length, 1);
    t.eq(calls[0], ["input_number", "set_value", { entity_id: "input_number.gas_meter_reading", value: 27536.123 }, undefined, false]);
    assert.strictEqual(input.value, "", "cleared once saved");
    assert(/Saved 27,536\.123 m³/.test(res().textContent) && !res().classList.contains("bad"));
    // Commas and spaces, the same reading as the last one, Enter to save.
    await press("27,540.5");
    assert.strictEqual(calls[1][2].value, 27540.5);
    await press("27 541,25");
    assert.strictEqual(calls[2][2].value, 27541.25);
    await press("27535.762");
    assert.strictEqual(calls[3][2].value, 27535.762, "equal to the last reading is allowed");
    input.value = "27545";
    input.dispatchEvent(new window.KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
    await after();
    assert.strictEqual(calls[4][2].value, 27545);
    // A failed call says so, keeps the typed value and goes to the notification.
    hassOf.fail = "Entity not found";
    t.events.length = 0;
    await press("27550");
    assert.strictEqual(input.value, "27550", "kept so it can be saved again");
    assert(/Couldn't save the reading: Entity not found/.test(res().textContent) && res().classList.contains("bad"));
    assert(t.events.some(([k, m]) => k === "notification" && /gas meter reading/.test(m)), "and a notification");
    // The helper missing or unavailable.
    hassOf.fail = null;
    const before = calls.length;
    c.hass = hassOf(busy({ "input_number.gas_meter_reading": st("unavailable") }));
    await press("27560");
    assert(/helper is not available/.test(res().textContent));
    assert.strictEqual(calls.length, before);
    const gone = busy();
    delete gone["input_number.gas_meter_reading"];
    c.hass = hassOf(gone);
    await press("27560");
    assert(/helper is not available/.test(res().textContent));
    // No last reading known: nothing to be below.
    const none = busy();
    delete none["sensor.roomstat_gas_meter"];
    c.hass = hassOf(none);
    await press("5");
    assert.strictEqual(calls.length, before + 1, "saved when there is no last reading");
    // A custom helper is the one written.
    clean();
    const c2 = mount(busy(), { ...CONFIG, meter_entity: "input_number.my_meter" });
    const r2 = open(c2);
    c2.hass = hassOf(busy({ "input_number.my_meter": st("0", { min: 0, max: 99999999 }) }));
    r2.querySelector(".field input").value = "27600";
    r2.querySelector(".save").click();
    await after();
    assert.strictEqual(calls[0][2].entity_id, "input_number.my_meter");
    clean();
  }

  /* ---------- Heat now and Full cycle ---------- */
  {
    const c = mount(busy());
    const r = open(c);
    const now = r.querySelector('[data-a="now"]');
    const full = r.querySelector('[data-a="full"]');
    assert.strictEqual(now.textContent.trim(), "Heat now");
    assert.strictEqual(full.textContent.trim(), "Full cycle");
    assert(!now.disabled && !full.disabled);
    assert(r.querySelector(".note").hidden);
    // Heat now: asks first, Cancel does nothing.
    now.click();
    let d = dialog();
    assert(d, "a confirmation");
    let dr = d.shadowRoot;
    assert.strictEqual(dr.querySelector(".title").textContent, "Hot water now");
    assert.strictEqual(dr.querySelector(".text").textContent, "Heats the cylinder now and stops at the first cut-out, at about 54°.");
    assert.strictEqual(dr.querySelector("button.confirm").textContent.trim(), "Heat now");
    load.assertCancel(dr, "heat now");
    dr.querySelector(".dismiss").click();
    await after();
    assert(!dialog());
    assert.strictEqual(calls.length, 0, "Cancel presses nothing");
    // Escape and the backdrop cancel too; Escape leaves the sheet open.
    now.click();
    document.dispatchEvent(new window.KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    await after();
    assert(!dialog() && sheetHost(), "Escape closes the question only");
    now.click();
    dialog().shadowRoot.querySelector(".backdrop").click();
    await after();
    assert(!dialog());
    assert.strictEqual(calls.length, 0);
    // Confirm: exactly one button.press on the configured entity.
    now.click();
    dialog().shadowRoot.querySelector("button.confirm").click();
    await after();
    t.eq(calls, [["button", "press", { entity_id: "button.roomstat_hot_water_now" }, undefined, false]]);
    assert(/Asked for hot water now/.test(r.querySelector(".note").textContent) && !r.querySelector(".note").hidden);
    // Full cycle: its own words.
    full.click();
    dr = dialog().shadowRoot;
    assert.strictEqual(dr.querySelector(".title").textContent, "Full cycle now");
    assert.strictEqual(dr.querySelector(".text").textContent, "Heats the cylinder to 59–60°, which takes about an hour. Test the bath water by hand before the baby's bath.");
    load.assertCancel(dr, "full cycle");
    dr.querySelector(".dismiss").click();
    await after();
    assert.strictEqual(calls.length, 1);
    full.click();
    dialog().shadowRoot.querySelector("button.confirm").click();
    await after();
    t.eq(calls[1], ["button", "press", { entity_id: "button.roomstat_hot_water_full_cycle_now" }, undefined, false]);
    // Only one question at a time.
    now.click();
    now.click();
    assert.strictEqual(document.querySelectorAll("hot-water-confirm-dialog").length, 1);
    dialog().shadowRoot.querySelector(".dismiss").click();
    await after();
    // A failed press is told, in the sheet and as a notification.
    hassOf.fail = "Tado is down";
    t.events.length = 0;
    calls.length = 0;
    now.click();
    dialog().shadowRoot.querySelector("button.confirm").click();
    await after();
    assert(/Couldn't start hot water now: Tado is down/.test(r.querySelector(".note").textContent) && r.querySelector(".note").classList.contains("bad"));
    assert(t.events.some(([k, m]) => k === "notification" && /Tado is down/.test(m)));
    clean();
    // Custom buttons.
    const c2 = mount(busy(), { ...CONFIG, now_button: "button.a", full_cycle_button: "button.b" });
    c2.hass = hassOf(busy({ "button.a": st("unknown"), "button.b": st("unknown") }));
    const r2 = open(c2);
    r2.querySelector('[data-a="full"]').click();
    dialog().shadowRoot.querySelector("button.confirm").click();
    await after();
    assert.strictEqual(calls[0][2].entity_id, "button.b");
    clean();
  }

  /* ---------- Buttons while off, vacation, Tado off; and a missing button ---------- */
  {
    const c = mount(busy());
    const r = open(c);
    for (const [phase, why] of [["off", /switched off here/], ["vacation", /on vacation/], ["tado_off", /switched off in the Tado app/]]) {
      c.hass = hassOf(busy(wh({ phase })));
      for (const k of ["now", "full"]) {
        const b = r.querySelector(`[data-a="${k}"]`);
        assert(b.disabled, `${phase}: ${k} disabled`);
        assert.strictEqual(b.getAttribute("aria-disabled"), "true");
        b.click();
        assert(!dialog(), `${phase}: no question for a disabled button`);
      }
      assert(!r.querySelector(".note").hidden && why.test(r.querySelector(".note").textContent), r.querySelector(".note").textContent);
      assert(r.querySelector(".note").classList.contains("bad"));
    }
    assert.strictEqual(calls.length, 0);
    c.hass = hassOf(busy());
    assert(!r.querySelector('[data-a="now"]').disabled, "enabled again");
    assert(r.querySelector(".note").hidden);
    // "unknown" is a button's normal state; only a missing or unavailable one disables.
    c.hass = hassOf(busy({ "button.roomstat_hot_water_now": st("unavailable") }));
    assert(r.querySelector('[data-a="now"]').disabled && !r.querySelector('[data-a="full"]').disabled);
    assert(/Hot water now button is not available/.test(r.querySelector(".note").textContent));
    const s = busy();
    delete s["button.roomstat_hot_water_full_cycle_now"];
    c.hass = hassOf(s);
    assert(r.querySelector('[data-a="full"]').disabled);
    // A question already asked when the state turns off still presses: the controller refuses what it must.
    c.hass = hassOf(busy());
    r.querySelector('[data-a="now"]').click();
    c.hass = hassOf(busy(wh({ phase: "off" })));
    dialog().shadowRoot.querySelector("button.confirm").click();
    await after();
    assert.strictEqual(calls.length, 1, "it was confirmed, and the press is the controller's to refuse");
    clean();
  }

  /* ---------- Stop while a run is on ---------- */
  {
    // Roomstat 2.28.7: a buffer run the owner wants to end ("Where's the stop?").
    const running = (attrs = {}, over = {}) =>
      busy(wh({ phase: "buffer_trial", run_kind: "buffer", run_started: iso(-4), run_first_burn_started_at: iso(-4), run_can_stop: true, ...attrs }, over));
    const c = mount(running());
    const r = open(c);
    const stop = r.querySelector('[data-a="stop"]');
    const now = r.querySelector('[data-a="now"]');
    const full = r.querySelector('[data-a="full"]');
    const shows = () => [stop, now, full].filter((b) => !b.hidden).map((b) => b.textContent.trim());
    t.eq(shows(), ["Stop", "Full cycle"], "Stop in Heat now's place");
    assert(!stop.disabled && !full.disabled);
    assert.strictEqual(stop.compareDocumentPosition(full) & window.Node.DOCUMENT_POSITION_FOLLOWING, window.Node.DOCUMENT_POSITION_FOLLOWING, "Stop first");
    assert(stop.classList.contains("stop") && !stop.classList.contains("cta"), "not the orange go button");
    const css = [...r.querySelectorAll("style")].map((x) => x.textContent).join("\n");
    assert(/\.buttons button\.stop \{ color: #fff; background: var\(--red-color, #f44336\); \}/.test(css), "filled in red");
    assert(/\.buttons button\[hidden\] \{ display: none; \}/.test(css), "a hidden action takes no room");
    assert(r.querySelector(".note").hidden);
    // Only a real true shows it; anything else is the foot as it always was.
    for (const [label, states] of [
      ["the string \"true\"", running({ run_can_stop: "true" })],
      ["false", running({ run_can_stop: false })],
      ["missing (an older Roomstat)", busy(wh({ phase: "buffer_trial", run_kind: "buffer", run_started: iso(-4) }))],
      ["the stop button unavailable", running({}, { "button.roomstat_hot_water_stop": st("unavailable") })],
      ["the water heater unavailable", { ...running(), [WH]: st("unavailable", { ...running()[WH].attributes }) }],
    ]) {
      c.hass = hassOf(states);
      t.eq(shows(), ["Heat now", "Full cycle"], label);
      assert(stop.disabled, `${label}: Stop disabled too`);
    }
    const gone = running();
    delete gone["button.roomstat_hot_water_stop"];
    c.hass = hassOf(gone);
    t.eq(shows(), ["Heat now", "Full cycle"], "the stop button missing");
    // Back to a run that can be stopped; the swap keeps the keyboard where it was.
    c.hass = hassOf(busy());
    now.focus();
    assert.strictEqual(r.activeElement, now);
    c.hass = hassOf(running());
    t.eq(shows(), ["Stop", "Full cycle"]);
    assert.strictEqual(r.activeElement, stop, "focus moves to the button in its place");
    c.hass = hassOf(running({ run_can_stop: false, phase: "idle" }));
    t.eq(shows(), ["Heat now", "Full cycle"], "Heat now back when it turns false");
    assert.strictEqual(r.activeElement, now);
    c.hass = hassOf(running());
    // A Heat now button gone while Stop stands in its place says nothing about it.
    c.hass = hassOf(running({}, { "button.roomstat_hot_water_now": st("unavailable") }));
    assert(r.querySelector(".note").hidden, "no reason for a button that is not shown");
    c.hass = hassOf(running());

    // Stop asks first, in red; Cancel presses nothing.
    stop.click();
    let dr = dialog().shadowRoot;
    assert.strictEqual(dr.querySelector(".title").textContent, "Stop hot water");
    assert.strictEqual(dr.querySelector(".text").textContent, "Ends this run now. The next scheduled run comes at its usual time; press Heat now if you need hot water before then.");
    assert.strictEqual(dr.querySelector("button.confirm").textContent.trim(), "Stop");
    assert.strictEqual(dr.querySelector(".title").previousElementSibling.querySelector("ha-icon").getAttribute("icon"), "mdi:stop-circle-outline");
    assert(/--red-color/.test(dr.querySelector("button.confirm").getAttribute("style")), "the confirmation is red");
    load.assertCancel(dr, "stop");
    dr.querySelector(".dismiss").click();
    await after();
    assert.strictEqual(calls.length, 0, "Cancel presses nothing");
    // Confirm: one button.press on the stop button.
    stop.click();
    dialog().shadowRoot.querySelector("button.confirm").click();
    await after();
    t.eq(calls, [["button", "press", { entity_id: "button.roomstat_hot_water_stop" }, undefined, false]]);
    assert.strictEqual(r.querySelector(".note").textContent, "Asked hot water to stop.");
    assert(!r.querySelector(".note").classList.contains("bad"));
    calls.length = 0;

    // The swap waits while a question is open: no Heat now under the finger mid-confirmation.
    stop.click();
    c.hass = hassOf(running({ run_can_stop: false, phase: "idle" }));
    t.eq(shows(), ["Stop", "Full cycle"], "held while asking");
    dialog().shadowRoot.querySelector(".dismiss").click();
    await after();
    t.eq(shows(), ["Heat now", "Full cycle"], "swapped once the question is closed");
    full.click();
    c.hass = hassOf(running());
    t.eq(shows(), ["Heat now", "Full cycle"], "the other way too");
    dialog().shadowRoot.querySelector(".dismiss").click();
    await after();
    t.eq(shows(), ["Stop", "Full cycle"]);
    // A run that ended while Stop was being confirmed: nothing pressed, and said.
    stop.click();
    c.hass = hassOf(running({ run_can_stop: false, phase: "idle" }));
    dialog().shadowRoot.querySelector("button.confirm").click();
    await after();
    assert.strictEqual(calls.length, 0, "nothing left to stop");
    assert.strictEqual(r.querySelector(".note").textContent, "Not stopped: the run had already ended.");
    t.eq(shows(), ["Heat now", "Full cycle"]);

    // A full cycle: its own words.
    c.hass = hassOf(running({ phase: "full_cycle", run_kind: "manual", run_full_cycle: true }));
    stop.click();
    assert.strictEqual(dialog().shadowRoot.querySelector(".text").textContent, "Ends the full cycle now. It stays pending, and the next scheduled run will be the full cycle.");
    dialog().shadowRoot.querySelector(".dismiss").click();
    await after();

    // A refusal's reason is shown in the sheet and as a notification.
    hassOf.fail = "Hot water run not stopped: a hand-back is already on its way";
    t.events.length = 0;
    stop.click();
    dialog().shadowRoot.querySelector("button.confirm").click();
    await after();
    assert.strictEqual(r.querySelector(".note").textContent, "Couldn't stop hot water: Hot water run not stopped: a hand-back is already on its way");
    assert(r.querySelector(".note").classList.contains("bad"));
    assert(t.events.some(([k, m]) => k === "notification" && /^Couldn't stop hot water: Hot water run not stopped/.test(m)));
    clean();

    // A custom stop_button: shown by that entity, pressed on it.
    const c2 = mount(running(), { ...CONFIG, stop_button: "button.my_stop" });
    const r2 = open(c2);
    assert(r2.querySelector('[data-a="stop"]').hidden, "the configured entity does not exist yet");
    c2.hass = hassOf(running({}, { "button.my_stop": st("unknown") }));
    assert(!r2.querySelector('[data-a="stop"]').hidden);
    r2.querySelector('[data-a="stop"]').click();
    dialog().shadowRoot.querySelector("button.confirm").click();
    await after();
    t.eq(calls, [["button", "press", { entity_id: "button.my_stop" }, undefined, false]]);
    clean();

    // An older Roomstat (no run_can_stop): exactly the old foot, mid-run too.
    const c3 = mount(busy(wh({ phase: "heating", run_kind: "anchor", run_started: iso(-5) })));
    const r3 = open(c3);
    assert(r3.querySelector('[data-a="stop"]').hidden && !r3.querySelector('[data-a="now"]').hidden);
    r3.querySelector('[data-a="now"]').click();
    assert.strictEqual(dialog().shadowRoot.querySelector(".title").textContent, "Hot water now");
    dialog().shadowRoot.querySelector(".dismiss").click();
    await after();
    clean();
  }

  /* ---------- Cleanup: no timers, no sheet, no observers left behind ---------- */
  {
    const live = new Set();
    const setI = window.setInterval;
    const clearI = window.clearInterval;
    window.setInterval = (...a) => {
      const id = setI.apply(window, a);
      live.add(id);
      return id;
    };
    window.clearInterval = (id) => {
      live.delete(id);
      return clearI.call(window, id);
    };
    const c = document.createElement("hot-water-card");
    c._now = () => NOW;
    document.body.appendChild(c);
    c.setConfig(CONFIG);
    c.hass = hassOf(busy());
    assert.strictEqual(live.size, 1, "one refresh timer while connected");
    open(c);
    c.remove();
    assert.strictEqual(live.size, 0, "the timer is cleared on disconnect");
    assert(!sheetHost(), "the sheet goes with the card");
    assert.strictEqual(c._ro, null);
    // A state arriving after removal paints nothing it can't clean up, and connecting again starts one timer.
    c.hass = hassOf(busy());
    document.body.appendChild(c);
    assert.strictEqual(live.size, 1);
    c.remove();
    assert.strictEqual(live.size, 0);
    // Reconfiguring closes an open sheet.
    document.body.appendChild(c);
    open(c);
    c.setConfig({ ...CONFIG, title: "Other" });
    assert(!sheetHost(), "a new config closes the sheet");
    c.remove();
    window.setInterval = setI;
    window.clearInterval = clearI;
    made.length = 0;
    clean();
    // The clock re-renders a running run's minutes without a state change.
    const run = mount(wh({ phase: "heating", run_kind: "anchor", run_started: iso(-5) }));
    assert.strictEqual(text(run, ".s1"), "Heating · scheduled run · 5 min");
    run._now = () => NOW + 60000;
    run._render();
    assert.strictEqual(text(run, ".s1"), "Heating · scheduled run · 6 min");
    clean();
  }

  console.log("ALL HOT-WATER-CARD TESTS PASSED");
  process.exit(0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
