// Behaviour test for action-card (runs the real card in jsdom). Run: npm test
const assert = require("assert");
const load = require("./_harness");
const { assertCancel } = require("./_harness");

const PREPARE = {
  type: "custom:action-card",
  entity: "input_boolean.baby_bath_time",
  icon: "mdi:baby-face-outline",
  color: "grey",
  primary: "Prepare for baby bath",
  secondary: "Bathroom 25 °C · second bedroom 22 °C · 1 hour",
  tap_action: {
    action: "perform-action",
    perform_action: "script.baby_bath_prepare",
    target: {},
    confirmation: {
      title: "Prepare for baby bath",
      text: "Heats the master bathroom to 25 °C and the second bedroom to 22 °C for 1 hour.",
      confirm_label: "Prepare",
    },
  },
};
const COUNTDOWN =
  "{% set f = state_attr('timer.baby_bath', 'finishes_at') %}{% if f %}{% set m = ((as_datetime(f) - now()).total_seconds() / 60) | round(0, 'ceil') | int %}{{ [m, 0] | max }} min left · ends {{ (as_datetime(f) | as_local).strftime('%H:%M') }}{% else %}Ending…{% endif %}";
const DONE = {
  type: "custom:action-card",
  entity: "input_boolean.baby_bath_time",
  icon: "mdi:bathtub",
  color: "orange",
  primary: "Baby bath done",
  secondary: COUNTDOWN,
  tap_action: {
    action: "perform-action",
    perform_action: "script.baby_bath_done",
    target: {},
    confirmation: {
      title: "Baby bath done",
      text: "Ends bath time now: the bathroom and the second bedroom go back to their schedules.",
      confirm_label: "Done",
    },
  },
};

(async () => {
  const L = await load("action-card");
  const { window, document, Card, tick, eq } = L;
  let now = Date.parse("2026-12-10T18:00:00Z");
  window.Date.now = () => now;
  const later = (ms) => (now += ms);
  const flush = async (n = 3) => {
    for (let i = 0; i < n; i++) await tick();
  };

  /* A Home Assistant that records service calls (with their target and notify flag) and every
     render_template subscription. answer(tpl) gives a template's first result. */
  function env({ answer = () => "rendered", fail = null } = {}) {
    const calls = [];
    const subs = [];
    const events = [];
    const conn = {
      subscribeMessage(cb, msg) {
        const s = { cb, msg, closed: false };
        subs.push(s);
        if (msg.type === "render_template") {
          const r = answer(msg.template, msg);
          if (r !== undefined) setTimeout(() => !s.closed && cb(typeof r === "object" && r !== null && "error" in r ? r : { result: r }), 0);
        }
        return Promise.resolve(() => {
          s.closed = true;
        });
      },
    };
    const e = {
      calls, subs, events, conn,
      pending: null,
      live: () => subs.filter((s) => !s.closed),
      states: {
        "input_boolean.baby_bath_time": { entity_id: "input_boolean.baby_bath_time", state: "off", attributes: { friendly_name: "Baby bath time" } },
        "script.baby_bath_prepare": { entity_id: "script.baby_bath_prepare", state: "off", attributes: { friendly_name: "Baby bath prepare" } },
        "light.lamp": { entity_id: "light.lamp", state: "off", attributes: { friendly_name: "Lamp" } },
      },
      hass() {
        return {
          states: e.states,
          user: { name: "Yiannis", is_admin: true },
          connection: conn,
          callService: (d, s, data, target, notify) => {
            calls.push([d, s, data, target, notify]);
            if (fail) return Promise.reject(fail);
            if (e.pending) return e.pending;
            return Promise.resolve();
          },
        };
      },
    };
    return e;
  }

  function mount(config, e) {
    const card = document.createElement("action-card");
    document.body.appendChild(card);
    ["hass-more-info", "hass-notification", "location-changed"].forEach((t) =>
      card.addEventListener(t, (ev) => e.events.push([t, ev.detail?.entityId || ev.detail?.message || ev.detail]))
    );
    card.setConfig(config);
    card.hass = e.hass();
    return card;
  }
  const q = (c, s) => c.shadowRoot.querySelector(s);
  const dialog = () => document.querySelector("action-card-confirm-dialog");
  const tap = (c) => q(c, ".row").click();

  /* ----- config, editor, stub ----- */
  {
    const bad = [
      [undefined, /Invalid configuration/],
      [{ primary: "x" }, /Add a tap_action/],
      [{ tap_action: "script.x" }, /Add a tap_action/],
      [{ tap_action: {} }, /unknown action ""/],
      [{ tap_action: { action: "fire-dom-event" } }, /unknown action "fire-dom-event"/],
      [{ tap_action: { action: "perform-action" } }, /perform_action must be domain\.service/],
      [{ tap_action: { action: "perform-action", perform_action: "script" } }, /domain\.service/],
      [{ tap_action: { action: "perform-action", perform_action: "Script.Do It" } }, /domain\.service/],
      [{ tap_action: { action: "perform-action", perform_action: "script.x", data: "a" } }, /data must be a mapping/],
      [{ tap_action: { action: "perform-action", perform_action: "script.x", target: [1] } }, /target must be a mapping/],
      [{ tap_action: { action: "navigate" } }, /navigation_path/],
      [{ tap_action: { action: "url" } }, /url_path/],
      [{ tap_action: { action: "toggle" } }, /toggle needs an entity/],
      [{ tap_action: { action: "more-info" } }, /more-info needs an entity/],
      [{ tap_action: { action: "none", confirmation: "yes" } }, /confirmation must be true or a mapping/],
      [{ primary: ["a"], tap_action: { action: "none" } }, /primary must be text/],
    ];
    for (const [cfg, re] of bad) assert.throws(() => new Card().setConfig(cfg), re, JSON.stringify(cfg));
    // Valid: legacy call-service, entity from the card, a bare confirmation: true.
    new Card().setConfig({ tap_action: { action: "call-service", service: "light.turn_on" } });
    new Card().setConfig({ entity: "light.lamp", tap_action: { action: "toggle", confirmation: true } });
    new Card().setConfig(PREPARE);
    new Card().setConfig(DONE);
    const stub = Card.getStubConfig();
    new Card().setConfig(stub);
    assert(stub.tap_action.confirmation, "the stub asks first");
    const form = Card.getConfigForm();
    const names = JSON.stringify(form.schema);
    for (const k of ["entity", "primary", "secondary", "icon", "color", "active_color", "tap_action"]) assert(names.includes(`"name":"${k}"`), k);
    const flat = (s) => s.flatMap((x) => (x.schema ? flat(x.schema) : [x]));
    for (const f of flat(form.schema)) assert(form.computeLabel(f) !== f.name, `${f.name} labelled`);
    eq(new Card().getGridOptions(), { columns: 6, rows: 1, min_columns: 4, min_rows: 1, max_rows: 1 });
    assert.strictEqual(new Card().getCardSize(), 1);
  }

  /* ----- plain strings: rendered as they are, no subscription ----- */
  {
    const e = env();
    const c = mount(PREPARE, e);
    await flush();
    assert.strictEqual(q(c, ".primary").textContent, "Prepare for baby bath");
    assert.strictEqual(q(c, ".secondary").textContent, "Bathroom 25 °C · second bedroom 22 °C · 1 hour");
    assert.strictEqual(q(c, ".shape ha-icon").getAttribute("icon"), "mdi:baby-face-outline");
    assert(q(c, ".row").style.getPropertyValue("--c").includes("--grey-color"), "grey as configured");
    assert(q(c, ".row").classList.contains("tap"));
    assert.strictEqual(q(c, ".row").getAttribute("role"), "button");
    assert.strictEqual(q(c, ".row").getAttribute("tabindex"), "0");
    assert.strictEqual(q(c, ".row").getAttribute("aria-label"), "Prepare for baby bath");
    assert.strictEqual(e.subs.length, 0, "plain strings open no subscription");
    // The look: one grid row, Mushroom's type, an ellipsis rather than a second line.
    const css = q(c, "style").textContent;
    assert(/ha-card \{[^}]*min-height: 56px/.test(css));
    assert(/\.shape \{[^}]*flex: 0 0 36px; width: 36px; height: 36px; border-radius: 50%/.test(css));
    assert(/\.row\.tap \.shape \{ background: color-mix\(in srgb, var\(--c, var\(--grey-color, #9e9e9e\)\) 20%, transparent\)/.test(css));
    assert(/\.primary \{ font-size: 14px; line-height: 20px; font-weight: 500; letter-spacing: \.1px/.test(css));
    assert(/\.secondary \{ font-size: 12px; line-height: 16px; font-weight: 400; letter-spacing: \.4px/.test(css));
    assert(/white-space: nowrap; overflow: hidden; text-overflow: ellipsis/.test(css));
    assert(/\.row \{[^}]*gap: 10px; padding: 0 10px;/.test(css), "content 10px from the edge, title at +46");
    // Stable DOM: the same hass again replaces nothing under the finger.
    const row = q(c, ".row");
    c.hass = e.hass();
    assert.strictEqual(q(c, ".row"), row);
    // No secondary: the primary line centres alone.
    const c2 = mount({ primary: "Only", tap_action: { action: "none" } }, e);
    assert(q(c2, ".secondary").hidden);
    assert(!q(c2, ".row").classList.contains("tap"), "no action: no circle, not a button");
    assert(!q(c2, ".row").hasAttribute("role"));
    assert(q(c2, ".row").style.getPropertyValue("--c").includes("--grey-color"), "nothing to do: grey");
    const c3 = mount({ primary: "Go", tap_action: { action: "navigate", navigation_path: "/x" } }, e);
    assert(q(c3, ".row").style.getPropertyValue("--c").includes("--teal-color"), "no colour, tappable: teal");
    const c4 = mount({ primary: "Css", color: "#123456", tap_action: { action: "none" } }, e);
    assert.strictEqual(q(c4, ".row").style.getPropertyValue("--c"), "#123456", "a CSS colour as it is");
    const c5 = mount({ primary: "Gray", color: "gray", tap_action: { action: "none" } }, e);
    assert(q(c5, ".row").style.getPropertyValue("--c").includes("--grey-color"));
    [c, c2, c3, c4, c5].forEach((x) => x.remove());
  }

  /* ----- templates: subscribed, rendered, updated, unsubscribed ----- */
  {
    const e = env({ answer: (t) => (t === COUNTDOWN ? undefined : t.includes("icon") ? "mdi:bathtub" : t.includes("col") ? "orange" : "Baby bath done") });
    const cfg = { ...DONE, primary: "{{ 'Baby bath done' }}", icon: "{{ 'icon' }}", color: "{{ 'col' }}" };
    const c = mount(cfg, e);
    // Before any answer: nothing shown, never the raw Jinja; the secondary line keeps its place.
    assert.strictEqual(q(c, ".primary").textContent, "");
    assert.strictEqual(q(c, ".secondary").textContent, "");
    assert(!q(c, ".secondary").hidden, "a waiting template keeps its line");
    assert(!q(c, ".shape ha-icon").hasAttribute("icon"));
    assert(!c.shadowRoot.textContent.includes("{{"));
    assert.strictEqual(e.subs.length, 4, "one subscription per template field");
    for (const s of e.subs) {
      assert.strictEqual(s.msg.type, "render_template");
      assert.strictEqual(s.msg.report_errors, true);
      eq(s.msg.variables, { entity: "input_boolean.baby_bath_time", user: "Yiannis" });
    }
    await flush();
    assert.strictEqual(q(c, ".primary").textContent, "Baby bath done");
    assert.strictEqual(q(c, ".shape ha-icon").getAttribute("icon"), "mdi:bathtub");
    assert(q(c, ".row").style.getPropertyValue("--c").includes("--orange-color"));
    // The countdown: Home Assistant sends a new result each minute (now()) – each one is shown.
    const sec = e.subs.find((s) => s.msg.template === COUNTDOWN);
    const row = q(c, ".row");
    sec.cb({ result: "12 min left · ends 18:12" });
    assert.strictEqual(q(c, ".secondary").textContent, "12 min left · ends 18:12");
    sec.cb({ result: "11 min left · ends 18:12" });
    assert.strictEqual(q(c, ".secondary").textContent, "11 min left · ends 18:12");
    assert.strictEqual(q(c, ".row"), row, "an update writes in place");
    // A state change re-renders nothing and opens nothing new.
    c.hass = e.hass();
    assert.strictEqual(e.live().length, 4);
    // An empty result hides the secondary line.
    sec.cb({ result: "" });
    assert(q(c, ".secondary").hidden);
    // A log line about a template that still renders is no error.
    sec.cb({ error: "deprecated", level: "WARNING" });
    assert(!q(c, ".secondary").classList.contains("err"));
    // Off the page: every subscription closes; back on: opened again, the last words kept.
    sec.cb({ result: "10 min left · ends 18:12" });
    c.remove();
    await flush();
    assert.strictEqual(e.live().length, 0, "unsubscribed on disconnect");
    document.body.appendChild(c);
    await flush();
    assert.strictEqual(e.live().length, 4, "subscribed again on connect");
    assert.strictEqual(q(c, ".secondary").textContent, "10 min left · ends 18:12");
    // A new config: only the field whose text changed opens a new subscription.
    const before = e.subs.length;
    c.setConfig({ ...cfg, secondary: "{{ 'changed' }}" });
    await flush();
    assert.strictEqual(e.subs.length, before + 1, "one new subscription");
    assert.strictEqual(e.live().length, 4);
    assert.strictEqual(e.live().filter((s) => s.msg.template === COUNTDOWN).length, 0, "the old one closed");
    assert.strictEqual(q(c, ".primary").textContent, "Baby bath done", "unchanged fields keep their words");
    // A template replaced by a plain string closes its subscription.
    c.setConfig({ ...cfg, secondary: "Plain", primary: "Plain primary" });
    await flush();
    assert.strictEqual(e.live().length, 2);
    assert.strictEqual(q(c, ".secondary").textContent, "Plain");
    // A new connection (Home Assistant reconnected): everything opens again on it.
    const e2 = env({ answer: () => "x" });
    c.hass = { ...e2.hass() };
    await flush();
    assert.strictEqual(e.live().length, 0);
    assert.strictEqual(e2.live().length, 2);
    c.remove();
  }

  /* ----- template errors: a short plain state ----- */
  {
    const warn = console.warn;
    const warned = [];
    console.warn = (m) => warned.push(m);
    const e = env({ answer: (t) => (t.includes("bad") ? { error: "UndefinedError: 'x' is undefined when rendering '{{ bad }}'", level: "ERROR" } : "ok") });
    const c = mount({ primary: "{{ bad }}", secondary: "{{ good }}", icon: "{{ bad icon }}", tap_action: { action: "none" } }, e);
    await flush();
    const p = q(c, ".primary");
    assert.strictEqual(p.textContent, "Template error");
    assert(p.classList.contains("err"));
    assert.strictEqual(p.getAttribute("title"), "UndefinedError: 'x' is undefined", "the reason, without the template");
    assert.strictEqual(q(c, ".secondary").textContent, "ok");
    assert.strictEqual(q(c, ".shape ha-icon").getAttribute("icon"), "mdi:alert-circle-outline");
    assert(warned.some((m) => /primary template/.test(m)));
    // Still subscribed: Home Assistant renders it again when the entities change, and a good
    // result clears the error.
    const sub = e.live().find((s) => s.msg.template === "{{ bad }}");
    assert(sub, "a render error keeps the subscription");
    sub.cb({ result: "Fixed" });
    assert.strictEqual(p.textContent, "Fixed");
    assert(!p.classList.contains("err") && !p.hasAttribute("title"));
    // A refusal (the subscription itself fails) is shown and not asked again on every state change.
    const e3 = env();
    let asked = 0;
    e3.conn.subscribeMessage = () => {
      asked++;
      return Promise.reject(new Error("Template rendering failed"));
    };
    const c3 = mount({ primary: "{{ x }}", tap_action: { action: "none" } }, e3);
    await flush();
    assert.strictEqual(q(c3, ".primary").textContent, "Template error");
    assert.strictEqual(q(c3, ".primary").getAttribute("title"), "Template rendering failed");
    c3.hass = e3.hass();
    c3.hass = e3.hass();
    await flush();
    assert.strictEqual(asked, 1, "a refused template is not asked for on every update");
    // No connection at all: said, not thrown.
    const c4 = document.createElement("action-card");
    document.body.appendChild(c4);
    c4.setConfig({ primary: "{{ x }}", tap_action: { action: "none" } });
    c4.hass = { states: {} };
    assert.strictEqual(q(c4, ".primary").textContent, "Template error");
    console.warn = warn;
    [c, c3, c4].forEach((x) => x.remove());
  }

  /* ----- a tap without confirmation: one call, with target and data ----- */
  {
    const e = env();
    const c = mount({ primary: "Go", tap_action: { action: "perform-action", perform_action: "script.turn_on", target: { entity_id: "script.x" }, data: { variables: { a: 1 } } } }, e);
    later(1000);
    tap(c);
    await flush();
    eq(e.calls, [["script", "turn_on", { variables: { a: 1 } }, { entity_id: "script.x" }, false]]);
    assert(!dialog(), "no dialog without confirmation");
    // An empty target ({} in the owner's YAML) is not sent.
    const c2 = mount({ primary: "Go", tap_action: { action: "perform-action", perform_action: "script.baby_bath_prepare", target: {} } }, e);
    later(1000);
    tap(c2);
    await flush();
    eq(e.calls[1], ["script", "baby_bath_prepare", {}, null, false]);
    // Legacy call-service with service_data.
    const c3 = mount({ primary: "Go", tap_action: { action: "call-service", service: "light.turn_on", service_data: { entity_id: "light.lamp" } } }, e);
    later(1000);
    tap(c3);
    await flush();
    eq(e.calls[2], ["light", "turn_on", { entity_id: "light.lamp" }, null, false]);
    // Keyboard: Enter and Space on the focused card.
    q(c3, ".row").dispatchEvent(new window.KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
    await flush();
    q(c3, ".row").dispatchEvent(new window.KeyboardEvent("keydown", { key: " ", bubbles: true }));
    await flush();
    assert.strictEqual(e.calls.length, 5);
    [c, c2, c3].forEach((x) => x.remove());
  }

  /* ----- with confirmation: nothing until Confirm; Cancel, backdrop and Escape run nothing ----- */
  {
    const e = env();
    const c = mount(PREPARE, e);
    later(1000);
    tap(c);
    await flush();
    let d = dialog();
    assert(d, "asks first");
    assert.strictEqual(e.calls.length, 0);
    const r = d.shadowRoot;
    assertCancel(r, "action card");
    assert.strictEqual(r.querySelector(".title").textContent, "Prepare for baby bath");
    assert.strictEqual(r.querySelector(".text").textContent, "Heats the master bathroom to 25 °C and the second bedroom to 22 °C for 1 hour.");
    assert.strictEqual(r.querySelector(".confirm").textContent.trim(), "Prepare");
    assert.strictEqual(r.querySelector(".row .glyph ha-icon").getAttribute("icon"), "mdi:baby-face-outline");
    assert(r.querySelector(".confirm").getAttribute("style").includes("--teal-color"), "a grey card asks in teal");
    assert.strictEqual(r.querySelector(".dialog").getAttribute("aria-modal"), "true");
    assert.strictEqual(r.activeElement, r.querySelector(".confirm"), "focus on Confirm");
    // The same sheet as the climate modes card: its CSS, word for word.
    assert(/border-radius: 32px/.test(r.querySelector("style").textContent));
    r.querySelector(".cancel").click();
    await flush();
    assert(!dialog() && e.calls.length === 0, "Cancel runs nothing");
    tap(c);
    await flush();
    dialog().shadowRoot.querySelector(".backdrop").click();
    await flush();
    assert(!dialog() && e.calls.length === 0, "the backdrop runs nothing");
    tap(c);
    await flush();
    document.dispatchEvent(new window.KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    await flush();
    assert(!dialog() && e.calls.length === 0, "Escape runs nothing");
    // Taps while it is open open no second dialog and call nothing.
    tap(c);
    await flush();
    tap(c);
    tap(c);
    await flush();
    assert.strictEqual(document.querySelectorAll("action-card-confirm-dialog").length, 1);
    dialog().shadowRoot.querySelector(".confirm").click();
    await flush();
    eq(e.calls, [["script", "baby_bath_prepare", {}, null, false]]);
    assert(!dialog());
    // Done: orange card, orange dialog.
    const c2 = mount({ ...DONE, secondary: "x" }, e);
    later(1000);
    tap(c2);
    await flush();
    d = dialog();
    assert(d.shadowRoot.querySelector(".confirm").getAttribute("style").includes("--orange-color"));
    assert.strictEqual(d.shadowRoot.querySelector(".confirm").textContent.trim(), "Done");
    d.shadowRoot.querySelector(".confirm").click();
    await flush();
    eq(e.calls[1], ["script", "baby_bath_done", {}, null, false]);
    [c, c2].forEach((x) => x.remove());
  }

  /* ----- the confirmation's defaults, subject and a templated text ----- */
  {
    const e = env({ answer: (t) => t.replace(/\{\{\s*'([^']*)'\s*\}\}/g, "$1").replace(/\{\{.*?\}\}/g, "25") });
    const c = mount({ primary: "Prepare", icon: "mdi:bathtub", color: "orange", tap_action: { action: "perform-action", perform_action: "script.x", confirmation: true } }, e);
    later(1000);
    tap(c);
    await flush();
    let r = dialog().shadowRoot;
    assert.strictEqual(r.querySelector(".title").textContent, "Prepare", "title: the primary line");
    assert.strictEqual(r.querySelector(".confirm").textContent.trim(), "Prepare", "label: the title");
    assert.strictEqual(r.querySelector(".row .glyph ha-icon").getAttribute("icon"), "mdi:bathtub", "icon: the card's");
    assert(!r.querySelector(".text"), "no text line");
    r.querySelector(".cancel").click();
    await flush();
    c.setConfig({ primary: "Prepare", icon: "mdi:bathtub", tap_action: { action: "perform-action", perform_action: "script.x",
      confirmation: { title: "{{ 'Heat' }} now", icon: "mdi:fire", subject: "Old subject", text: "Heats to {{ t }} °C.", confirm_label: "Go" } } });
    tap(c);
    await flush(4);
    r = dialog().shadowRoot;
    assert.strictEqual(r.querySelector(".title").textContent, "Heat now");
    assert.strictEqual(r.querySelector(".text").textContent, "Heats to 25 °C.", "a templated text");
    assert(!r.textContent.includes("Old subject"), "a text wins over the subject");
    assert.strictEqual(r.querySelector(".row .glyph ha-icon").getAttribute("icon"), "mdi:fire");
    assert.strictEqual(r.querySelector(".confirm").textContent.trim(), "Go");
    r.querySelector(".cancel").click();
    await flush();
    c.setConfig({ primary: "Prepare", tap_action: { action: "perform-action", perform_action: "script.x", confirmation: { subject: "Only a subject" } } });
    tap(c);
    await flush();
    r = dialog().shadowRoot;
    assert.strictEqual(r.querySelector(".text").textContent, "Only a subject", "the subject stands in for the text");
    r.querySelector(".cancel").click();
    await flush();
    assert.strictEqual(e.calls.length, 0);
    c.remove();
  }

  /* ----- no double fire while the call is on its way ----- */
  {
    const e = env();
    let release;
    e.pending = new Promise((r) => (release = r));
    const c = mount({ primary: "Go", tap_action: { action: "perform-action", perform_action: "script.x" } }, e);
    later(1000);
    tap(c);
    await flush();
    tap(c);
    tap(c);
    await flush();
    assert.strictEqual(e.calls.length, 1, "taps while the call is on its way do nothing");
    release();
    await flush();
    tap(c);
    await flush();
    assert.strictEqual(e.calls.length, 2, "after the answer the card works again");
    // A confirmation's Confirm double-tapped: the second tap lands on the card while the call is out.
    e.pending = new Promise((r) => (release = r));
    c.setConfig({ primary: "Go", tap_action: { action: "perform-action", perform_action: "script.x", confirmation: true } });
    tap(c);
    await flush();
    dialog().shadowRoot.querySelector(".confirm").click();
    tap(c);
    await flush();
    assert(!dialog(), "no new dialog while the call is out");
    assert.strictEqual(e.calls.length, 3);
    release();
    await flush();
    c.remove();
  }

  /* ----- the guard after appearing (Lovelace visibility swapped this card in) ----- */
  {
    const e = env();
    const c = mount(PREPARE, e);
    later(100);
    tap(c);
    await flush();
    assert(!dialog(), "a tap 100 ms after appearing opens nothing");
    later(400);
    tap(c);
    await flush();
    assert(!dialog(), "nor at 500 ms");
    later(150);
    tap(c);
    await flush();
    assert(dialog(), "at 650 ms it is a tap");
    dialog().shadowRoot.querySelector(".cancel").click();
    await flush();
    // Taken off the page and put back (hidden, then shown): the guard starts again.
    c.remove();
    later(5000);
    document.body.appendChild(c);
    tap(c);
    await flush();
    assert(!dialog(), "just shown again: ignored");
    later(700);
    tap(c);
    await flush();
    assert(dialog());
    dialog().shadowRoot.querySelector(".cancel").click();
    await flush();
    // The same guard with no confirmation: no call at all.
    const c2 = mount({ primary: "Go", tap_action: { action: "perform-action", perform_action: "script.x" } }, e);
    tap(c2);
    await flush();
    assert.strictEqual(e.calls.length, 0, "the guard holds back a direct call too");
    [c, c2].forEach((x) => x.remove());
  }

  /* ----- a failing service shows its message ----- */
  {
    const e = env({ fail: new Error("Script is already running") });
    const c = mount({ primary: "Prepare for baby bath", tap_action: { action: "perform-action", perform_action: "script.baby_bath_prepare" } }, e);
    later(1000);
    tap(c);
    await flush();
    eq(e.events.filter((x) => x[0] === "hass-notification"), [["hass-notification", "Couldn't run Baby bath prepare: Script is already running"]]);
    assert.strictEqual(e.calls[0][4], false, "Home Assistant's own toast is off: one message");
    // Not a script: named by the card's primary line; no message from HA: a plain sentence.
    const e2 = env({ fail: {} });
    const c2 = mount({ primary: "All lights", tap_action: { action: "perform-action", perform_action: "light.turn_on" } }, e2);
    later(1000);
    tap(c2);
    await flush();
    eq(e2.events.filter((x) => x[0] === "hass-notification"), [["hass-notification", "Couldn't run All lights."]]);
    // After a failure the card works again.
    tap(c2);
    await flush();
    assert.strictEqual(e2.calls.length, 2);
    [c, c2].forEach((x) => x.remove());
  }

  /* ----- the other actions ----- */
  {
    const e = env();
    const c = mount({ entity: "light.lamp", primary: "Lamp", tap_action: { action: "toggle" } }, e);
    later(1000);
    tap(c);
    await flush();
    eq(e.calls.pop(), ["homeassistant", "toggle", { entity_id: "light.lamp" }, null, false]);
    c.setConfig({ entity: "light.lamp", primary: "Lamp", tap_action: { action: "more-info" } });
    tap(c);
    await flush();
    eq(e.events.pop(), ["hass-more-info", "light.lamp"]);
    c.setConfig({ primary: "Lamp", tap_action: { action: "more-info", entity: "script.baby_bath_prepare" } });
    tap(c);
    await flush();
    eq(e.events.pop(), ["hass-more-info", "script.baby_bath_prepare"]);
    c.setConfig({ primary: "View", tap_action: { action: "navigate", navigation_path: "/lovelace/heating", confirmation: true } });
    tap(c);
    await flush();
    assert.strictEqual(window.location.pathname, "/lovelace/0", "navigate waits for Confirm");
    dialog().shadowRoot.querySelector(".confirm").click();
    await flush();
    assert.strictEqual(window.location.pathname, "/lovelace/heating");
    assert(e.events.some((x) => x[0] === "location-changed"));
    const opened = [];
    window.open = (...a) => opened.push(a);
    c.setConfig({ primary: "Link", tap_action: { action: "url", url_path: "https://example.org" } });
    tap(c);
    await flush();
    eq(opened, [["https://example.org", "_blank", "noopener,noreferrer"]]);
    c.setConfig({ primary: "Nothing", tap_action: { action: "none" } });
    const n = e.calls.length + e.events.length;
    tap(c);
    await flush();
    assert.strictEqual(e.calls.length + e.events.length, n, "none does nothing");
    // active_color: the icon takes it while the entity is on.
    c.setConfig({ entity: "light.lamp", primary: "Lamp", color: "grey", active_color: "amber", tap_action: { action: "toggle" } });
    assert(q(c, ".row").style.getPropertyValue("--c").includes("--grey-color"));
    e.states["light.lamp"] = { ...e.states["light.lamp"], state: "on" };
    c.hass = e.hass();
    assert(q(c, ".row").style.getPropertyValue("--c").includes("--amber-color"));
    c.remove();
  }

  console.log("ALL ACTION-CARD TESTS PASSED");
  process.exit(0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
