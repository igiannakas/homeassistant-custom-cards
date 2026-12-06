// Behaviour test for insights-card (runs the real card in jsdom). Run: npm test
// FIX: the row templates' results, from the redesign's specification: "sample" (an ordinary weekday)
// and "live" (the instance just after midnight on 6 Dec 2026), 22 rows each.
const FIX = {"sample":{"hot_water":{"status":"good","title":"Hot water is fine","text":"Filled at **14:18** to about 54°. Next at **21:00**, or from 20:00 if a room is heating then.","visual":{"type":"chips","items":[{"text":"06:31","color":"green","icon":"mdi:check"},{"text":"14:00","color":"green","icon":"mdi:check"},{"text":"21:00 next"}]}},"boiler":{"status":"good","title":"Boiler: 45% condensing today","text":"Better than usual (38%). **14 of 23** burns (61%) ended in a cut-out: the boiler stopped itself. Usually 70%.","visual":{"type":"bars","items":[{"segments":[{"value":45,"color":"green"}],"max":100,"marker":38}]},"legend":[{"color":"green","text":"condensing: the efficient way to burn"},{"color":"track","text":"not"},{"mark":"tick","text":"usual"}]},"overlay":{"status":"good","title":"Overlay is helping","text":"In 7 days hot water joined **4 room heat-ups** and saved **24 cut-outs** (the boiler stopping itself).","visual":{"type":"bars","items":[{"label":"With hot water","segments":[{"value":3,"color":"green"}],"max":10,"text":3},{"label":"Room alone","segments":[{"value":10,"color":"neutral"}],"max":10,"text":10,"quiet":true}]},"caption":"Cut-outs in one heat-up: Living room, 06:31"},"rooms":{"status":"good","title":"Rooms are on target","text":"On target **98%** of today so far. Most time off: Study, **25 min** too cold.","visual":{"type":"bars","items":[{"label":"Living","max":910.0,"text":"20 min warm","quiet":false,"segments":[{"value":12,"color":"blue"},{"value":878.0,"color":"green"},{"value":20,"color":"red"}]},{"label":"Master","max":910.0,"text":"6 min warm","quiet":false,"segments":[{"value":0,"color":"blue"},{"value":904.0,"color":"green"},{"value":6,"color":"red"}]},{"label":"Second","max":910.0,"text":"14 min warm","quiet":false,"segments":[{"value":4,"color":"blue"},{"value":892.0,"color":"green"},{"value":14,"color":"red"}]},{"label":"Study","max":910.0,"text":"25 min cold","quiet":false,"segments":[{"value":25,"color":"blue"},{"value":885.0,"color":"green"},{"value":0,"color":"red"}]}]},"legend":[{"color":"blue","text":"too cold"},{"color":"green","text":"on target, within 0.3°"},{"color":"red","text":"too warm"}]},"gas":{"status":"normal","title":"Gas: about £2.61 so far today","text":"**38.2 kWh**, an estimate (9% low at the meter check yesterday 21:35). A usual day is 42.0 kWh. Hot water control saved about **13p** today, **78p** in 7 days.","visual":{"type":"columns","values":[44.1,39.6,47.3,41.8,36.2,45.0,40.3,38.2],"labels":["We","Th","Fr","Sa","Su","Mo","Tu","today"],"usual":42.04},"legend":[{"mark":"dash","text":"usual"}],"caption":"kWh a day"},"b_condensing":{"status":"good","title":"45% condensing today, 38% on a usual day","text":"Condensing: the water comes back to the boiler under 54°, so it can take extra heat out of its exhaust. The more of the burning is like that, the less gas.","visual":{"type":"columns","values":[35,41,33,38,44,36,39,45],"labels":["We","Th","Fr","Sa","Su","Mo","Tu","today"],"usual":38,"max":60},"legend":[{"mark":"dash","text":"usual"}],"caption":"% of each day’s burning that was condensing. Taller is better"},"b_cutouts":{"status":"normal","title":"14 cut-outs so far today, 18 on a usual day","text":"A cut-out: the water got too hot for the boiler, so it stopped itself and must start again. Fewer is better. Today **14 of 23** burns ended that way (61%); usually 70%.","visual":{"type":"columns","values":[19,16,22,18,15,21,17,14],"labels":["We","Th","Fr","Sa","Su","Mo","Tu","today"],"usual":18.29},"legend":[{"mark":"dash","text":"usual"}],"caption":"Cut-outs a day. Today is still counting"},"b_overlay":{"status":"good","title":"Overlay is helping","text":"In 7 days hot water joined **4 room heat-ups**: **24** fewer cut-outs, **20** fewer starts, about **1.1 kWh** saved (a rough estimate). Each line is one joined heat-up.","visual":{"type":"bars","items":[{"label":"Wed 06:31 Living room","segments":[{"value":3,"color":"green"}],"max":10,"marker":10,"text":"3 vs 10"},{"label":"Tue 06:28 Living room","segments":[{"value":4,"color":"green"}],"max":10,"marker":10,"text":"4 vs 10"},{"label":"Mon 06:10 Master bedroom","segments":[{"value":6,"color":"green"}],"max":10,"marker":10,"text":"6 vs 10"},{"label":"Sun 06:33 Living room","segments":[{"value":3,"color":"green"}],"max":10,"marker":10,"text":"3 vs 10"}]},"legend":[{"color":"green","text":"cut-outs with hot water"},{"mark":"tick","text":"the same room alone"}],"caption":"Until a room has 3 heat-ups alone of its own, “alone” is the living room’s morning of 5 Dec: 10 cut-outs"},"room:living_room":{"status":"good","title":"Living room: on target 96% of today","text":"Now **20.6°**, target **20.5°**. Too cold **12 min** · too warm **20 min** · warming up **58 min**. A usual day: 19 min · 26 min · 1 h 10 min.","visual":{"type":"bars","items":[{"max":910.0,"segments":[{"value":12,"color":"blue"},{"value":58,"color":"orange"},{"value":820.0,"color":"green"},{"value":20,"color":"red"}]}]},"legend":[{"color":"blue","text":"too cold"},{"color":"orange","text":"warming up"},{"color":"green","text":"on target"},{"color":"red","text":"too warm"}]},"room:master_bedroom":{"status":"good","title":"Master bedroom: on target 99% of today","text":"Now **19.1°**, target **19.0°**. Too cold **0 min** · too warm **6 min** · warming up **41 min**. A usual day: 6 min · 8 min · 42 min.","visual":{"type":"bars","items":[{"max":910.0,"segments":[{"value":0,"color":"blue"},{"value":41,"color":"orange"},{"value":863.0,"color":"green"},{"value":6,"color":"red"}]}]},"legend":[]},"room:second_bedroom":{"status":"good","title":"Second bedroom: on target 98% of today","text":"Now **20.8°**, target **20.5°** (too warm). Too cold **4 min** · too warm **14 min** · warming up **52 min**. A usual day: 8 min · 17 min · 53 min.","visual":{"type":"bars","items":[{"max":910.0,"segments":[{"value":4,"color":"blue"},{"value":52,"color":"orange"},{"value":840.0,"color":"green"},{"value":14,"color":"red"}]}]},"legend":[]},"room:study":{"status":"good","title":"Study: on target 97% of today","text":"Now **19.9°**, target **20.0°**. Too cold **25 min** · too warm **0 min** · warming up **47 min**. A usual day: 25 min · 5 min · 47 min.","visual":{"type":"bars","items":[{"max":910.0,"segments":[{"value":25,"color":"blue"},{"value":47,"color":"orange"},{"value":838.0,"color":"green"},{"value":0,"color":"red"}]}]},"legend":[]},"g_today":{"status":"normal","title":"About £2.61 so far today","text":"**38.2 kWh** of gas, an estimate. Worked out from the boiler’s pipe temperatures, then scaled by your meter readings (× 1.09). 6.84p a kWh.","visual":{"type":"bars","items":[{"label":"Rooms","segments":[{"value":27.1,"color":"orange"}],"max":38.2,"text":"27.1 kWh","quiet":false},{"label":"Hot water","segments":[{"value":4.6,"color":"blue"}],"max":38.2,"text":"4.6 kWh","quiet":false},{"label":"Both at once","segments":[{"value":6.5,"color":"teal"}],"max":38.2,"text":"6.5 kWh","quiet":false}]},"caption":"What the boiler was heating while it burned"},"g_week":{"status":"normal","title":"294 kWh in the last 7 days, about £20.13","text":"A usual day is **42.0 kWh** (£2.88). Colder days need more gas: the chart below sets each day against how cold it was.","visual":{"type":"columns","values":[44.1,39.6,47.3,41.8,36.2,45.0,40.3,38.2],"labels":["We","Th","Fr","Sa","Su","Mo","Tu","today"],"usual":42.04},"legend":[{"mark":"dash","text":"usual"}],"caption":"kWh a day. Today is still counting"},"g_saved":{"status":"good","title":"Hot water control saved about 13p today","text":"**78p** in 7 days (11.4 kWh). An estimate against the old Tado timer (three 75-minute windows a day): Roomstat stops each run when the cylinder is full, which skips the wasteful end of the window.","visual":{"type":"bars","items":[{"label":"Hot water today","segments":[{"value":4.6,"color":"green"}],"max":6.5,"text":"4.6 kWh","quiet":false},{"label":"With the old timer","segments":[{"value":6.5,"color":"neutral"}],"max":6.5,"text":"6.5 kWh","quiet":true}]},"caption":"Gas for hot water alone, kWh"},"g_meter":{"status":"good","title":"The estimate was 9% low at the last meter check","text":"Last reading **27,541.204 m³**, yesterday 21:35. Between the last two readings the meter measured **26.1 kWh** and the estimate said **24.0 kWh**. Roomstat scales its estimate by checks like this one. Tap to type a new reading, but not while the hob is on.","visual":{"type":"bars","items":[{"label":"Meter","segments":[{"value":26.1,"color":"teal"}],"max":26.1,"text":"26.1 kWh"},{"label":"Estimate","segments":[{"value":24.0,"color":"neutral"}],"max":26.1,"text":"24.0 kWh","quiet":true}]}},"d_controller":{"status":"normal","title":"Controller: idle","text":"Waiting for the next run. Last command to Tado: **handed back at 14:18, taken**. Tado calls today: **64**. Buffer runs today: **1**. Warnings: **none**."},"d_pipes":{"status":"good","title":"Pipe sensors: reported 2 min ago","text":"Flow **41.2°**, return **38.6°**. Read errors since the sensor node started: **0**. After 20 min of silence Roomstat cannot see the flame and runs hot water on fixed timers."},"d_observer":{"status":"good","title":"Roomstat and the sensor node agree: no flame","text":"Two readings of the same flame: Roomstat works it out from the pipe temperatures in Home Assistant, the sensor node works it out by itself. Hot water control uses Roomstat’s. Roomstat counted **23 starts** and **14 cut-outs** today; the node **61** and **37** since it last restarted."},"d_timing":{"status":"normal","title":"Last burn: 6 min, ended by a cut-out","text":"Started 14:39 for a room. The flame came **48 s** after the call. The pause before it was **4 min**. Longest burn today: **31 min**."},"d_cycle":{"status":"normal","title":"Next full cycle: Sat 12 Dec 07:00","text":"The last one finished Sat 5 Dec 07:52. Once a week the cylinder is heated right through to 59–60° (ordinary runs stop at about 54°). Test the bath water by hand that day."},"d_topups":{"status":"normal","title":"Room top-ups today: 14","text":"A top-up: Roomstat going back to holding a room’s temperature after its valve was shut. Each line also gives the room’s regulation mode now (heat, coast, hold or stop).","visual":{"type":"bars","items":[{"label":"Living room","segments":[{"value":5,"color":"orange"}],"max":5,"text":"5 · hold","quiet":false},{"label":"Master bedroom","segments":[{"value":3,"color":"orange"}],"max":5,"text":"3 · stop","quiet":false},{"label":"Second bedroom","segments":[{"value":2,"color":"orange"}],"max":5,"text":"2 · stop","quiet":false},{"label":"Study","segments":[{"value":4,"color":"orange"}],"max":5,"text":"4 · hold","quiet":false}]}}},"live":{"hot_water":{"status":"waiting","title":"Hot water: no runs yet","text":"The first is at **07:00**, or from 06:00 if a room is heating then.","visual":{"type":"chips","items":[{"text":"07:00 next"}]}},"boiler":{"status":"waiting","title":"Boiler: nothing burned yet today","text":"The numbers start with the first burn. A usual day shows here after 3 full days (0 so far).","visual":{"type":"bars","items":[{"segments":[{"value":0,"color":"green"}],"max":100,"marker":null}]},"legend":[{"color":"green","text":"condensing: the efficient way to burn"},{"color":"track","text":"not"}]},"overlay":{"status":"waiting","title":"Overlay: not tried yet","text":"Overlay: hot water heats alongside a room, so the boiler stops itself less. The first chance is the **07:00** run.","visual":{"type":"bars","items":[{"label":"With hot water","segments":[],"max":1,"text":"–","quiet":true},{"label":"Room alone","segments":[],"max":1,"text":"–","quiet":true}]},"caption":"Cut-outs in one heat-up. Fills in after the first joined one"},"rooms":{"status":"good","title":"Rooms are on target","text":"On target **100%** of today so far. No room has been more than 0.3° off.","visual":{"type":"bars","items":[{"label":"Living","max":35.0,"text":"on target","quiet":true,"segments":[{"value":0.0,"color":"blue"},{"value":35.0,"color":"green"},{"value":0.0,"color":"red"}]},{"label":"Master","max":35.0,"text":"on target","quiet":true,"segments":[{"value":0.0,"color":"blue"},{"value":35.0,"color":"green"},{"value":0.0,"color":"red"}]},{"label":"Second","max":35.0,"text":"on target","quiet":true,"segments":[{"value":0.0,"color":"blue"},{"value":35.0,"color":"green"},{"value":0.0,"color":"red"}]},{"label":"Study","max":35.0,"text":"on target","quiet":true,"segments":[{"value":0.0,"color":"blue"},{"value":35.0,"color":"green"},{"value":0.0,"color":"red"}]}]},"legend":[{"color":"blue","text":"too cold"},{"color":"green","text":"on target, within 0.3°"},{"color":"red","text":"too warm"}]},"gas":{"status":"waiting","title":"Gas: nothing burned yet today","text":"The estimate counts up with each burn (not checked against the meter yet). A usual day shows after 3 full days (0 so far).","visual":{"type":"columns","values":[null,null,null,null,null,null,null,null],"labels":["Su","Mo","Tu","We","Th","Fr","Sa","today"],"usual":null},"legend":[],"caption":"kWh a day: one bar for each full day, from tomorrow"},"b_condensing":{"status":"waiting","title":"Condensing: nothing burned yet today","text":"Condensing: the water comes back to the boiler under 54°, so it can take extra heat out of its exhaust. The more of the burning is like that, the less gas. A usual day shows after 3 full days (0 so far).","visual":{"type":"columns","values":[null,null,null,null,null,null,null,null],"labels":["Su","Mo","Tu","We","Th","Fr","Sa","today"],"usual":null,"max":60},"legend":[],"caption":"% of each day’s burning that was condensing. Taller is better. One bar for each full day, from tomorrow"},"b_cutouts":{"status":"waiting","title":"Cut-outs: nothing burned yet today","text":"A cut-out: the water got too hot for the boiler, so it stopped itself and must start again. Fewer is better.","visual":{"type":"columns","values":[null,null,null,null,null,null,null,null],"labels":["Su","Mo","Tu","We","Th","Fr","Sa","today"],"usual":null},"legend":[],"caption":"Cut-outs a day. One bar for each full day, from tomorrow"},"b_overlay":{"status":"waiting","title":"Overlay: not tried yet","text":"Overlay: hot water heats alongside a room, so the boiler stops itself less. Every room heat-up that hot water joins gets one line here: its cut-outs, against the same room heating alone.","visual":null,"legend":[],"caption":"Fills in after the first joined heat-up"},"room:living_room":{"status":"good","title":"Living room: on target 100% of today","text":"Now **20.7°**, target **19.0°** (cooling down). Too cold **0 min** · too warm **0 min** · warming up **0 min**.","visual":{"type":"bars","items":[{"max":35.0,"segments":[{"value":0.0,"color":"blue"},{"value":0.0,"color":"orange"},{"value":35.0,"color":"green"},{"value":0.0,"color":"red"}]}]},"legend":[{"color":"blue","text":"too cold"},{"color":"orange","text":"warming up"},{"color":"green","text":"on target"},{"color":"red","text":"too warm"}]},"room:master_bedroom":{"status":"good","title":"Master bedroom: on target 100% of today","text":"Now **20.4°**, target **20.5°**. Too cold **0 min** · too warm **0 min** · warming up **0 min**.","visual":{"type":"bars","items":[{"max":35.0,"segments":[{"value":0.0,"color":"blue"},{"value":0.0,"color":"orange"},{"value":35.0,"color":"green"},{"value":0.0,"color":"red"}]}]},"legend":[]},"room:second_bedroom":{"status":"good","title":"Second bedroom: on target 100% of today","text":"Now **21.0°**, target **20.5°** (cooling down). Too cold **0 min** · too warm **0 min** · warming up **0 min**.","visual":{"type":"bars","items":[{"max":35.0,"segments":[{"value":0.0,"color":"blue"},{"value":0.0,"color":"orange"},{"value":35.0,"color":"green"},{"value":0.0,"color":"red"}]}]},"legend":[]},"room:study":{"status":"good","title":"Study: on target 100% of today","text":"Now **20.0°**, target **17.0°** (cooling down). Too cold **0 min** · too warm **0 min** · warming up **0 min**.","visual":{"type":"bars","items":[{"max":35.0,"segments":[{"value":0.0,"color":"blue"},{"value":0.0,"color":"orange"},{"value":35.0,"color":"green"},{"value":0.0,"color":"red"}]}]},"legend":[]},"g_today":{"status":"waiting","title":"Nothing burned yet today","text":"The estimate counts up with each burn. Worked out from the boiler’s pipe temperatures; your meter readings will scale it once there are enough. 6.84p a kWh.","visual":{"type":"bars","items":[{"label":"Rooms","segments":[{"value":0.0,"color":"orange"}],"max":0.1,"text":"0.0 kWh","quiet":true},{"label":"Hot water","segments":[{"value":0.0,"color":"blue"}],"max":0.1,"text":"0.0 kWh","quiet":true},{"label":"Both at once","segments":[{"value":0.0,"color":"teal"}],"max":0.1,"text":"0.0 kWh","quiet":true}]},"caption":"What the boiler was heating while it burned"},"g_week":{"status":"waiting","title":"No full day counted yet","text":"One bar for each full day, from tomorrow. A usual day shows after 3 of them.","visual":{"type":"columns","values":[null,null,null,null,null,null,null,null],"labels":["Su","Mo","Tu","We","Th","Fr","Sa","today"],"usual":null},"legend":[],"caption":"kWh a day. Today is still counting"},"g_saved":{"status":"waiting","title":"No saving counted yet","text":"It is worked out after each hot water run. An estimate against the old Tado timer (three 75-minute windows a day): Roomstat stops each run when the cylinder is full, which skips the wasteful end of the window.","visual":{"type":"bars","items":[{"label":"Hot water today","segments":[{"value":0.0,"color":"green"}],"max":0.1,"text":"0.0 kWh","quiet":true},{"label":"With the old timer","segments":[{"value":0,"color":"neutral"}],"max":0.1,"text":"–","quiet":true}]},"caption":"Gas for hot water alone, kWh"},"g_meter":{"status":"waiting","title":"No meter check yet","text":"Last reading **27,535.762 m³**, yesterday 14:03. A check needs two readings at least 6 hours apart with the boiler counted in between: the next one you type starts it. Tap to type a new reading, but not while the hob is on.","visual":null},"d_controller":{"status":"normal","title":"Controller: idle","text":"Waiting for the next run. Last command to Tado: **none yet**. Tado calls today: **0**. Buffer runs today: **0**. Warnings: **none**."},"d_pipes":{"status":"good","title":"Pipe sensors: reported 2 min ago","text":"Flow **34.2°**, return **32.5°**. Read errors since the sensor node started: **0**. After 20 min of silence Roomstat cannot see the flame and runs hot water on fixed timers."},"d_observer":{"status":"good","title":"Roomstat and the sensor node agree: no flame","text":"Two readings of the same flame: Roomstat works it out from the pipe temperatures in Home Assistant, the sensor node works it out by itself. Hot water control uses Roomstat’s. Roomstat counted **0 starts** and **0 cut-outs** today; the node **6** and **2** since it last restarted."},"d_timing":{"status":"waiting","title":"No burn seen yet","text":"Roomstat has not seen a whole burn since it started counting. The first one fills this in."},"d_cycle":{"status":"normal","title":"Next full cycle: Sat 12 Dec 07:00","text":"None has run yet. Once a week the cylinder is heated right through to 59–60° (ordinary runs stop at about 54°). Test the bath water by hand that day."},"d_topups":{"status":"normal","title":"Room top-ups today: 0","text":"A top-up: Roomstat going back to holding a room’s temperature after its valve was shut. Each line also gives the room’s regulation mode now (heat, coast, hold or stop).","visual":{"type":"bars","items":[{"label":"Living room","segments":[{"value":0,"color":"orange"}],"max":1,"text":"0 · stop","quiet":true},{"label":"Master bedroom","segments":[{"value":0,"color":"orange"}],"max":1,"text":"0 · stop","quiet":true},{"label":"Second bedroom","segments":[{"value":0,"color":"orange"}],"max":1,"text":"0 · stop","quiet":true},{"label":"Study","segments":[{"value":0,"color":"orange"}],"max":1,"text":"0 · stop","quiet":true}]}}}};

const assert = require("assert");
const fs = require("fs");
const path = require("path");
const load = require("./_harness");

const NOW = Date.parse("2026-12-06T10:30:00Z");
const TZ = "Europe/London";
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const serial = (h) => {
  const d = new (require("jsdom").JSDOM)("").window.document.createElement("div");
  d.innerHTML = h;
  return d.innerHTML;
};
const rich = (s) => esc(s).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>");

(async () => {
  const L = await load("insights-card");
  const { window, document, Card, tick } = L;
  const RealNow = window.Date.now;
  const clock = (ms) => (window.Date.now = () => ms);
  clock(NOW);
  const flush = async (n = 3) => {
    for (let i = 0; i < n; i++) await tick();
  };

  /* ----- a Home Assistant connection that records every subscription ----- */
  function env({ answer = {}, tz = TZ, admin = true, deferUnsub = false } = {}) {
    const subs = [];
    const listeners = {};
    const conn = {
      subs,
      pendingUnsubs: [],
      subscribeMessage(cb, msg) {
        const s = { cb, msg, closed: false };
        subs.push(s);
        const unsub = () => {
          s.closed = true;
        };
        if (!deferUnsub) return Promise.resolve(unsub);
        return new Promise((r) => conn.pendingUnsubs.push(() => r(unsub)));
      },
      addEventListener: (t, f) => (listeners[t] = [...(listeners[t] || []), f]),
      removeEventListener: (t, f) => (listeners[t] = (listeners[t] || []).filter((x) => x !== f)),
      emit: (t) => (listeners[t] || []).forEach((f) => f()),
      listeners,
      live: () => subs.filter((s) => !s.closed),
    };
    const e = {
      conn,
      ws: [],
      answer,
      delay: 0,
      fail: null,
      live: () => subs.filter((s) => !s.closed),
      hass() {
        return {
          connection: conn,
          config: { time_zone: tz },
          user: { is_admin: admin },
          states: {},
          callWS: async (m) => {
            e.ws.push(m);
            if (e.delay) await new Promise((r) => setTimeout(r, e.delay));
            if (e.fail) throw new Error(e.fail);
            return typeof e.answer === "function" ? e.answer(m) : e.answer;
          },
        };
      },
    };
    return e;
  }

  const T = "{{ 1 }}";
  const row = (id, extra = {}) => ({ id, name: id[0].toUpperCase() + id.slice(1), icon: "mdi:fire", template: T, ...extra });
  const mount = async (config, e = env(), { connect = true } = {}) => {
    const card = document.createElement("insights-card");
    card.events = [];
    for (const t of ["hass-more-info", "location-changed", "haptic"]) card.addEventListener(t, (ev) => card.events.push([t, ev.detail]));
    card.setConfig({ type: "custom:insights-card", ...config });
    card.hass = e.hass();
    if (connect) document.body.appendChild(card);
    await flush();
    card._env = e;
    return card;
  };
  const sr = (c) => c.shadowRoot;
  const q = (c, s) => sr(c).querySelector(s);
  const qa = (c, s) => [...sr(c).querySelectorAll(s)];
  const rowEl = (c, id) => q(c, `.row[data-row="${id}"]`);
  const give = (card, id, result, i) => {
    const e = card._env;
    const live = e.conn.subs.filter((s) => !s.closed && s.msg.variables);
    const idx = card._cfg.rows.findIndex((r) => r.id === id);
    const sub = live[idx];
    assert(sub, `a live subscription for ${id}`);
    sub.cb({ result });
    return sub;
  };
  const once = async (card, id, result) => {
    give(card, id, result);
    await flush(1);
  };
  const throws = (config, re, label) => {
    const c = document.createElement("insights-card");
    assert.throws(() => c.setConfig(config), re, label);
  };
  const dirty = (card) => {
    const t = sr(card).textContent;
    const h = sr(card).innerHTML.replace(/<style>[\s\S]*?<\/style>/, "");
    assert(!/\b(unknown|None|NaN|undefined|null|Infinity)\b/.test(t), `no value word in the text: ${t}`);
    assert(!/NaN|undefined|Infinity/.test(h), `no NaN or undefined in the markup`);
  };

  /* ===== registration ===== */
  assert(Card, "registered");
  assert.strictEqual(Card.getStubConfig().rows.length, 1, "a stub with one row");
  assert.strictEqual(typeof Card.getConfigForm, "undefined", "YAML only: no visual editor");
  assert.strictEqual(typeof Card.getConfigElement, "undefined");
  const entry = window.customCards.find((c) => c.type === "insights-card");
  assert.strictEqual(entry.name, "Insights");
  assert(/^Rows that answer a question each/.test(entry.description));
  assert.deepStrictEqual(JSON.parse(JSON.stringify(Card.getStubConfig())).rows[0].icon, "mdi:information-outline");
  {
    const c = await mount(Card.getStubConfig());
    assert.strictEqual(c.getCardSize(), 4);
    L.eq(c.getGridOptions(), { columns: 12, min_columns: 6 });
    await once(c, "example", { status: "normal", title: "It works", text: "ok" });
    assert.strictEqual(q(c, ".name").textContent, "It works", "the stub's constant template renders");
    c.remove();
  }
  {
    const c = await mount({ rows: [row("a"), row("b"), row("c")] });
    assert.strictEqual(c.getCardSize(), 8, "2 + 2 per row");
    c.remove();
  }

  /* ===== 1. config ===== */
  throws({}, /at least one row/, "no rows");
  throws({ rows: [] }, /at least one row/, "empty rows");
  throws({ rows: Array.from({ length: 13 }, (_, i) => row(`r${i}`)) }, /at most 12 rows/, "13 rows");
  assert.doesNotThrow(() => document.createElement("insights-card").setConfig({ rows: Array.from({ length: 12 }, (_, i) => row(`r${i}`)) }), "12 rows are fine");
  throws({ rows: [{ name: "A", icon: "mdi:x", template: T }] }, /needs a id/, "no id");
  throws({ rows: [{ id: "a", icon: "mdi:x", template: T }] }, /needs a name/, "no name");
  throws({ rows: [{ id: "a", name: "A", template: T }] }, /needs a icon/, "no icon");
  throws({ rows: [row("a"), row("a")] }, /same id|id "a"/, "duplicate id");
  throws({ rows: [{ id: "a", name: "A", icon: "mdi:x" }] }, /exactly one of template or use/, "neither template nor use");
  throws({ templates: { t: T }, rows: [{ id: "a", name: "A", icon: "mdi:x", template: T, use: "t" }] }, /exactly one of template or use/, "both");
  throws({ rows: [{ id: "a", name: "A", icon: "mdi:x", use: "nope" }] }, /"nope", which is not a key of templates/, "unknown use");
  throws({ rows: [row("a", { tap: { action: "toggle" } })] }, /navigate or more-info/, "tap action");
  throws({ rows: [row("a", { tap: { action: "navigate" } })] }, /needs navigation_path/, "navigate without a path");
  throws({ rows: [row("a", { tap: { action: "more-info" } })] }, /needs entity/, "more-info without an entity");
  throws({ rows: [row("a")], history: { series: { x: {} } } }, /needs sum, or num and den/, "a series with neither");
  throws({ rows: [row("a")], history: { series: { x: { num: ["sensor.a"] } } } }, /both num and den/, "num without den");
  throws({ rows: [row("a")], history: { series: { x: { sum: [] } } } }, /list of entity ids/, "an empty sum");
  throws({ rows: [row("a")], history: { days: 0, series: { x: { sum: ["sensor.a"] } } } }, /1 to 31/, "days 0");
  throws({ rows: [row("a")], history: { days: 32, series: { x: { sum: ["sensor.a"] } } } }, /1 to 31/, "days 32");
  throws({ rows: [row("a")], history: { series: {} } }, /at least one series/, "no series");
  throws({ rows: [row("a", { variables: [1] })] }, /variables must be a map/, "variables");
  throws("rows", /rows/, "not a map");
  {
    // A valid config builds one .row per row in order; without a title there is no head.
    const c = await mount({ rows: [row("zeta"), row("alpha"), row("mid")] });
    assert.deepStrictEqual(qa(c, ".row").map((r) => r.dataset.row), ["zeta", "alpha", "mid"]);
    assert.strictEqual(q(c, ".head"), null, "no title: no label row");
    assert.strictEqual(qa(c, ".row").length, 3);
    c.setConfig({ title: "T", rows: [row("zeta")] });
    assert(q(c, ".head"), "a title gives the label row");
    assert.strictEqual(q(c, ".head .title").textContent, "T");
    assert.strictEqual(q(c, ".head ha-icon").getAttribute("icon"), "mdi:chart-areaspline", "the default icon");
    c.setConfig({ title: "T", icon: "mdi:fire", rows: [row("zeta")] });
    assert.strictEqual(q(c, ".head ha-icon").getAttribute("icon"), "mdi:fire");
    c.remove();
  }

  /* ===== 2. templates ===== */
  {
    const e = env();
    const c = await mount({
      title: "T",
      macros: "{%- macro m() -%}x{%- endmacro -%}",
      templates: { shared: "{{ shared(id) }}" },
      rows: [row("one", { variables: { id: "a", extra: 1 } }), { id: "two", name: "Two", icon: "mdi:fire", use: "shared", variables: { id: "b" } }, row("three")],
    }, e);
    const subs = e.conn.subs;
    assert.strictEqual(subs.length, 3, "one render_template subscription per row");
    assert(subs.every((s) => s.msg.type === "render_template" && s.msg.report_errors === true));
    assert.strictEqual(subs[0].msg.template, `{%- macro m() -%}x{%- endmacro -%}\n${T}`, "macros first, a newline, the template");
    assert.strictEqual(subs[1].msg.template, `{%- macro m() -%}x{%- endmacro -%}\n{{ shared(id) }}`, "use resolves");
    L.eq(subs[0].msg.variables, { h: {}, id: "a", extra: 1 });
    L.eq(subs[1].msg.variables, { h: {}, id: "b" });
    L.eq(subs[2].msg.variables, { h: {} });
    const res = { status: "good", title: "Fine", text: "Is **fine**.", visual: { type: "chips", items: [{ text: "a", color: "green" }] } };
    const c2 = await mount({ rows: [row("one")] });
    give(c, "one", res);
    give(c2, "one", JSON.stringify(res));
    await flush(1);
    assert.strictEqual(rowEl(c, "one").innerHTML, rowEl(c2, "one").innerHTML, "an object and its JSON string render the same");
    assert.strictEqual(q(c, ".row .name").textContent, "Fine");
    c.remove();
    c2.remove();
  }

  /* ===== 3. every fixture: the 22 sample and the 22 live results ===== */
  const glow = { attention: true, problem: true };
  for (const set of ["sample", "live"]) {
    assert.strictEqual(Object.keys(FIX[set]).length, 22, `${set}: 22 results`);
    for (const [key, r] of Object.entries(FIX[set])) {
      const label = `${set}/${key}`;
      const c = await mount({ rows: [row("x", { name: "Name of x" })] });
      await once(c, "x", r);
      const el = rowEl(c, "x");
      assert.strictEqual(q(c, ".name").textContent, r.title || "Name of x", `${label}: title`);
      assert.strictEqual(q(c, ".s:not(.why)").innerHTML, r.text ? serial(rich(r.text.trim())) : "", `${label}: text, bold as <b>`);
      assert(el.classList.contains(`st-${r.status}`), `${label}: status ${r.status}`);
      assert.strictEqual(qa(c, ".vis:not([hidden])").length, r.visual ? 1 : 0, `${label}: the drawing`);
      if (r.visual) assert(q(c, `.vis .${{ chips: "chips", bars: "bars", columns: "cols" }[r.visual.type]}`), `${label}: its kind`);
      assert.strictEqual(qa(c, ".cap .lg").length, (r.legend || []).length, `${label}: legend`);
      assert.strictEqual(!!el.className.match(/st-(attention|problem)/), !!glow[r.status], `${label}: glow only for attention and problem`);
      dirty(c);
      c.remove();
    }
  }
  {
    // Status colour on the icon, glow only for the two that need the owner (the stylesheet).
    const c = await mount({ rows: [row("x")] });
    const css = q(c, "style").textContent;
    const rule = (cls) => (css.match(new RegExp(`\\.row\\.${cls}[^{]*\\{([^}]*)\\}`)) || [])[1] || "";
    assert(/--sc: var\(--green-color/.test(rule("st-good")), "good is green");
    assert(/--sc: var\(--teal-color/.test(css.match(/\.row\.st-normal, \.row\.st-waiting \{([^}]*)\}/)[0]), "normal and waiting are teal");
    assert(/--sc: var\(--amber-color[^;]*; background: color-mix\(in srgb, var\(--amber-color[^)]*\) 10%/.test(rule("st-attention")), "attention glows amber at 10%");
    assert(/--sc: var\(--red-color[^;]*; background: color-mix\(in srgb, var\(--red-color[^)]*\) 10%/.test(rule("st-problem")), "problem glows red at 10%");
    assert(!/background/.test(rule("st-good")), "good does not glow");
    assert(/\.shape \{[^}]*color: var\(--sc\)/.test(css) && /\.slot \{[^}]*color: var\(--sc\)/.test(css), "the circle and the slot take the status colour");
    for (const s of ["good", "normal", "attention", "problem", "waiting"]) {
      await once(c, "x", { status: s });
      assert(rowEl(c, "x").classList.contains(`st-${s}`), s);
    }
    for (const s of ["bogus", 5, null, "", "GOOD "]) {
      await once(c, "x", { status: s });
      assert(rowEl(c, "x").classList.contains(s === "GOOD " ? "st-good" : "st-normal"), `status ${JSON.stringify(s)}`);
    }
    c.remove();
  }
  {
    // Markup is escaped in a title, a text, a chip, a bar's label and value, a legend, a caption.
    const bad = `<img src=x onerror="alert(1)">`;
    const c = await mount({ rows: [row("x")] });
    await once(c, "x", {
      title: bad, text: `${bad} and **${bad}**`, caption: `**${bad}**`,
      visual: { type: "bars", items: [{ label: bad, text: bad, segments: [{ value: 1, color: "green" }] }] },
      legend: [{ color: "green", text: bad }],
    });
    assert.strictEqual(qa(c, "img").length, 0, "no element from a template's text");
    assert.strictEqual(q(c, ".name").textContent, bad);
    assert(q(c, ".s").innerHTML.includes("&lt;img"), "escaped");
    assert(q(c, ".s b").innerHTML.includes("&lt;img"), "bold is the only markup");
    assert(!/onerror=/.test(q(c, ".name").innerHTML.replace(/&quot;/g, "")) || !q(c, ".name img"), "no attribute injected");
    await once(c, "x", { visual: { type: "chips", items: [{ text: bad, icon: `"><img onerror=1>` }] } });
    assert.strictEqual(qa(c, "img").length, 0);
    assert.strictEqual(qa(c, ".chip ha-icon").length, 0, "an icon that is not an icon name is dropped");
    c.remove();
  }

  /* ===== 4. the drawings ===== */
  const width = (i) => parseFloat(i.style.width);
  {
    const c = await mount({ title: "T", rows: [row("x")] });
    const vis = async (v, st = "good") => {
      await once(c, "x", { status: st, visual: v });
      dirty(c);
      return q(c, ".vis");
    };
    // chips
    let v = await vis({ type: "chips", items: [{ text: "06:31", color: "green", icon: "mdi:check" }, { text: "21:00 next" }, { text: "red", color: "red" }, { text: "odd", color: "purple" }] });
    const chips = qa(c, ".chip");
    assert.strictEqual(chips.length, 4);
    assert(/color-mix\(in srgb, var\(--green-color[^)]*\) 30%, transparent\)/.test(chips[0].getAttribute("style")), "tint 30%");
    assert(/color:color-mix\(in srgb, var\(--green-color[^)]*\) 45%, var\(--primary-text-color\)\)/.test(chips[0].getAttribute("style")), "text mixed toward the text colour");
    assert.strictEqual(chips[0].querySelector("ha-icon").getAttribute("icon"), "mdi:check");
    assert.strictEqual(chips[1].getAttribute("style"), null, "no colour: neutral");
    assert.strictEqual(chips[3].getAttribute("style"), null, "an unknown colour: neutral");
    assert.strictEqual(chips[1].querySelector("ha-icon"), null);
    v = await vis({ type: "chips", items: [] });
    assert(v.hidden, "no chips: no drawing");
    v = await vis({ type: "chips", items: [{ text: "" }, { text: null }, { text: "NaN" }, 5, null] });
    assert(v.hidden, "chips with no usable text are dropped");
    v = await vis({ type: "chips", items: Array.from({ length: 200 }, (_, i) => ({ text: `c${i}` })) });
    assert.strictEqual(qa(c, ".chip").length, 40, "extreme: capped");
    // bars: proportion, max, marker, labels, quiet text
    v = await vis({ type: "bars", items: [{ segments: [{ value: 30, color: "green" }, { value: 20, color: "orange" }], text: "50%" }] });
    L.eq(qa(c, ".track i").map(width), [60, 40], "segments share the bar in proportion");
    assert(q(c, ".bars").classList.contains("nolabel"), "no label: one column less");
    assert.strictEqual(q(c, ".bl"), null);
    v = await vis({ type: "bars", items: [{ segments: [{ value: 30, color: "green" }, { value: 20, color: "orange" }], max: 100, marker: 38 }] });
    L.eq(qa(c, ".track i").map(width), [30, 20], "max leaves the rest as track");
    assert.strictEqual(parseFloat(q(c, ".mark").style.left), 38, "the marker at its value of max");
    v = await vis({ type: "bars", items: [{ segments: [{ value: 150, color: "green" }], max: 100, marker: 250 }] });
    assert.strictEqual(width(q(c, ".track i")), 100, "a value over max fills the bar");
    assert.strictEqual(parseFloat(q(c, ".mark").style.left), 100, "a marker past the end stays on the bar");
    v = await vis({ type: "bars", items: [{ label: "With hot water", segments: [{ value: 3, color: "green" }], max: 10, text: "3 cut-outs" }, { label: "Room alone", segments: [], max: 10, text: "–", quiet: true }] });
    assert(!q(c, ".bars").classList.contains("nolabel"));
    L.eq(qa(c, ".bl").map((n) => n.textContent), ["With hot water", "Room alone"], "a label column when any item has a label");
    assert(qa(c, ".bv")[1].classList.contains("q") && !qa(c, ".bv")[0].classList.contains("q"), "quiet text");
    assert.strictEqual(qa(c, ".track")[1].children.length, 0, "no segments: an empty track");
    v = await vis({ type: "bars", items: [{ segments: [{ value: 5, color: "track" }, { value: 5, color: "neutral" }, { value: 5, color: "nope" }] }] });
    assert(/transparent/.test(qa(c, ".track i")[0].getAttribute("style")) && /rgba\(var\(--rgb-primary-text-color/.test(qa(c, ".track i")[1].getAttribute("style")), "track and neutral");
    v = await vis({ type: "bars", items: [{ segments: [{ value: 0, color: "green" }], max: 0, marker: 0 }] });
    assert.strictEqual(qa(c, ".track i").length, 0, "zero: nothing drawn, no division by zero");
    assert.strictEqual(q(c, ".mark"), null, "no marker on a bar with nothing to measure against");
    v = await vis({ type: "bars", items: [{ segments: [{ value: "x", color: "green" }, { value: null }, { value: -4, color: "red" }, { value: NaN }], marker: "q" }] });
    assert.strictEqual(qa(c, ".track i").length, 0, "missing and negative values draw nothing");
    v = await vis({ type: "bars", items: [{ segments: [{ value: 1e308, color: "green" }, { value: 1e308, color: "red" }], max: 1e308, marker: 1e308 }] });
    L.eq(qa(c, ".track i").map(width), [50, 50], "extreme values stay finite and in proportion");
    v = await vis({ type: "bars", items: [] });
    assert(v.hidden);
    v = await vis({ type: "bars", items: [{ segments: "no", label: 7, text: ["x"] }] });
    assert(!v.hidden && qa(c, ".track i").length === 0, "wrong types: an empty bar");
    // columns
    v = await vis({ type: "columns", values: [10, 20, null, 40], labels: ["M", "T", "W", "Today"] });
    L.eq(qa(c, ".col .stem i").map((i) => i.style.height), ["8px", "16px", "", "32px"], "heights against the tallest");
    assert(qa(c, ".col")[2].querySelector("i").classList.contains("none"), "null: a dotted stub");
    assert(qa(c, ".col")[3].classList.contains("today") && qa(c, ".col.today").length === 1, "the last column is today");
    assert.strictEqual(q(c, ".usual"), null, "no usual: no line");
    L.eq(qa(c, ".col .d").map((n) => n.textContent), ["M", "T", "W", "Today"]);
    v = await vis({ type: "columns", values: [10, 20], usual: 20, max: 80, labels: ["a", "b"] });
    L.eq(qa(c, ".col .stem i").map((i) => i.style.height), ["4px", "8px"], "max raises the scale");
    assert.strictEqual(q(c, ".usual").style.top, "24px", "the usual line sits at its value");
    v = await vis({ type: "columns", values: [10, 20], usual: 60 });
    assert.strictEqual(q(c, ".usual").style.top, "0px", "a usual above every bar raises the scale to it");
    assert.strictEqual(qa(c, ".col .stem i")[1].style.height, "11px");
    v = await vis({ type: "columns", values: [0, 0, 0], labels: [] });
    L.eq(qa(c, ".col .stem i").map((i) => i.style.height), ["0px", "0px", "0px"], "zeros: no division by zero");
    L.eq(qa(c, ".col .d").map((n) => n.textContent), ["", "", ""], "missing labels are empty");
    v = await vis({ type: "columns", values: [null, null], labels: ["a"] });
    assert.strictEqual(qa(c, ".col .none").length, 2, "all missing: stubs");
    v = await vis({ type: "columns", values: [1e308, "x", -5, NaN, "7"], usual: 1e308 });
    assert(!v.hidden && qa(c, ".col").length === 5, "extreme and wrong values still draw");
    assert.strictEqual(qa(c, ".col .none").length, 2, "text and NaN: stubs");
    v = await vis({ type: "columns", values: [] });
    assert(v.hidden);
    v = await vis({ type: "columns", values: "nope" });
    assert(v.hidden);
    v = await vis({ type: "columns", values: Array.from({ length: 500 }, (_, i) => i) });
    assert.strictEqual(qa(c, ".col").length, 62, "capped");
    v = await vis({ type: "pie", items: [1] });
    assert(v.hidden, "an unknown kind draws nothing");
    v = await vis("chips");
    assert(v.hidden, "a visual of the wrong type draws nothing");
    // today takes the row's status colour
    const css = q(c, "style").textContent;
    assert(/\.col\.today \.stem i \{ background: color-mix\(in srgb, var\(--sc\) 55%, transparent\)/.test(css), "today in the row's colour");
    // legend and caption
    await once(c, "x", { legend: [{ color: "green", text: "condensing" }, { color: "track", text: "not" }, { mark: "tick", text: "usual" }, { mark: "dash", text: "usual line" }, { color: "red", text: "" }], caption: "A **bold** caption" });
    assert.strictEqual(qa(c, ".cap .lg").length, 4);
    assert(qa(c, ".cap .lg i.tick").length === 1 && qa(c, ".cap .lg i.dash").length === 1);
    assert.strictEqual(q(c, ".cap > span:last-child").innerHTML, "A <b>bold</b> caption");
    await once(c, "x", { title: "t" });
    assert(q(c, ".cap").hidden && q(c, ".vis").hidden, "no drawing, no legend: nothing but the sentence");
    c.remove();
  }

  /* ===== 6. errors ===== */
  {
    const e = env();
    const c = await mount({ title: "T", rows: [row("a"), row("b"), row("c")] }, e);
    assert.strictEqual(q(c, ".row[data-row=a] .s").textContent, "Loading…", "before any result");
    assert.strictEqual(q(c, ".row[data-row=a] .name").textContent, "A", "the row's name while loading");
    assert(rowEl(c, "a").classList.contains("st-waiting"));
    assert.strictEqual(q(c, ".head .status").textContent, "No data yet");
    give(c, "b", { status: "good", title: "B is fine", text: "yes" });
    e.conn.subs[0].cb({ error: "UndefinedError: 'dict object' has no attribute 'gas'", level: "ERROR" });
    await flush(1);
    const bad = rowEl(c, "a");
    assert.strictEqual(bad.querySelector(".s:not(.why)").textContent, "This row could not be worked out");
    assert.strictEqual(bad.querySelector(".why").textContent, "UndefinedError: 'dict object' has no attribute 'gas'", "the reason in small text");
    assert(!bad.querySelector(".why").hidden);
    assert.strictEqual(bad.querySelector(".name").textContent, "A");
    assert(bad.classList.contains("st-waiting"));
    assert.strictEqual(rowEl(c, "b").querySelector(".name").textContent, "B is fine", "the other rows are not affected");
    assert.strictEqual(rowEl(c, "c").querySelector(".s").textContent, "Loading…");
    // a log line is not an error; a later good result recovers the row
    e.conn.subs[2].cb({ error: "Template variable warning: 'x' is undefined when rendering '{{ x }}'", level: "WARNING" });
    await flush(1);
    assert.strictEqual(rowEl(c, "c").querySelector(".s").textContent, "Loading…", "a warning does not break the row");
    give(c, "a", { status: "good", title: "Recovered" });
    await flush(1);
    assert.strictEqual(bad.querySelector(".name").textContent, "Recovered");
    assert(bad.querySelector(".why").hidden, "the reason goes away with the error");
    // wrong results
    const wrong = ["", "   ", "not json", "{", "[1,2]", "42", "null", "true", 42, null, true, [], [1], undefined, "<b>x</b>", "{{ x }}"];
    for (const w of wrong) {
      give(c, "a", w);
      await flush(1);
      const r = rowEl(c, "a");
      assert.strictEqual(r.querySelector(".s:not(.why)").textContent, "This row could not be worked out", `result ${JSON.stringify(w)}`);
      assert.strictEqual(r.querySelector(".name").textContent, "A");
      assert(!/\{\{|\{%/.test(sr(c).textContent), "never raw template source");
      assert.strictEqual(rowEl(c, "b").querySelector(".name").textContent, "B is fine");
      dirty(c);
    }
    give(c, "a", "[1,2]");
    await flush(1);
    assert.strictEqual(rowEl(c, "a").querySelector(".why").textContent, "The template did not return an object");
    give(c, "a", "not json");
    await flush(1);
    assert.strictEqual(rowEl(c, "a").querySelector(".why").textContent, "The template did not return valid JSON");
    // a reason never carries the template's source or a stack
    e.conn.subs[0].cb({ error: "TemplateSyntaxError: unexpected '}' {{ states('sensor.secret') }} and more" });
    await flush(1);
    assert(!/states\(/.test(sr(c).textContent), "the template's source is cut from a reason");
    e.conn.subs[0].cb({ error: "UndefinedError: 'x' is undefined when rendering '{{ x.y }}'", level: "ERROR" });
    await flush(1);
    assert.strictEqual(rowEl(c, "a").querySelector(".why").textContent, "UndefinedError: 'x' is undefined");
    e.conn.subs[0].cb({ error: "x".repeat(1000) });
    await flush(1);
    assert(rowEl(c, "a").querySelector(".why").textContent.length <= 161, "a long reason is cut");
    // garbage with the right type but wrong parts: the row renders what it can
    for (const w of [{ status: 5, title: {}, text: [], visual: "x", legend: "y", caption: 3 }, { title: 12, text: true }, { visual: { type: "bars" } }, { visual: { type: "chips", items: "z" } }, {}]) {
      give(c, "a", w);
      await flush(1);
      assert.strictEqual(rowEl(c, "a").querySelector(".name").textContent, typeof w.title === "number" ? "12" : "A");
      assert(rowEl(c, "a").classList.contains("st-normal"), JSON.stringify(w));
      dirty(c);
    }
    // a non-admin sees the sentence, not the reason
    const e2 = env({ admin: false });
    const c2 = await mount({ rows: [row("a")] }, e2);
    e2.conn.subs[0].cb({ error: "UndefinedError: secret detail" });
    await flush(1);
    assert.strictEqual(q(c2, ".s:not(.why)").textContent, "This row could not be worked out");
    assert(q(c2, ".why").hidden && !/secret/.test(sr(c2).textContent));
    // a connection that refuses
    const e3 = env();
    e3.conn.subscribeMessage = () => Promise.reject(new Error("Template rendering failed"));
    const c3 = await mount({ rows: [row("a")] }, e3);
    assert.strictEqual(q(c3, ".why").textContent, "Template rendering failed");
    const e4 = env();
    const c4 = document.createElement("insights-card");
    c4.setConfig({ rows: [row("a")] });
    c4.hass = { ...e4.hass(), connection: {} };
    document.body.appendChild(c4);
    await flush();
    assert.strictEqual(q(c4, ".s:not(.why)").textContent, "This row could not be worked out", "no connection: said in words");
    c.remove(); c2.remove(); c3.remove(); c4.remove();
  }
  {
    // Words that are never a value are never shown, wherever they come from.
    const c = await mount({ rows: [row("x")] });
    await once(c, "x", {
      title: "None", text: "unknown", caption: "NaN",
      visual: { type: "bars", items: [{ label: "undefined", text: "null", segments: [{ value: "NaN", color: "green" }] }] },
      legend: [{ color: "green", text: "unavailable" }],
    });
    assert.strictEqual(q(c, ".name").textContent, "X", "a title that is no value falls back to the name");
    assert(q(c, ".s").hidden && q(c, ".cap").hidden);
    assert.strictEqual(q(c, ".bv").textContent, "");
    await once(c, "x", { text: "Filled at undefined and NaN today" });
    assert.strictEqual(q(c, ".s").textContent, "Filled at – and – today");
    await once(c, "x", { title: "None of the rooms is cold", text: "Unknown rooms are fine." });
    assert.strictEqual(q(c, ".name").textContent, "None of the rooms is cold", "the words in a sentence are the owner's");
    c.remove();
  }

  /* ===== 7. the header's summary ===== */
  {
    const c = await mount({ title: "T", rows: [row("a"), row("b"), row("c")] });
    const status = () => q(c, ".head .status").textContent;
    const tone = () => [...q(c, ".head").classList].find((k) => k.startsWith("h-"));
    assert.strictEqual(status(), "No data yet");
    assert.strictEqual(tone(), "h-grey");
    give(c, "a", { status: "good" });
    await flush(1);
    assert.strictEqual(status(), "Nothing needs you · 2 of 3 still waiting for data");
    assert.strictEqual(tone(), "h-grey");
    give(c, "b", { status: "normal" });
    give(c, "c", { status: "good" });
    await flush(1);
    assert.strictEqual(status(), "Nothing needs you");
    assert.strictEqual(tone(), "h-green", "green if any row is good");
    give(c, "a", { status: "normal" });
    give(c, "c", { status: "waiting" });
    await flush(1);
    assert.strictEqual(tone(), "h-grey");
    give(c, "c", { status: "normal" });
    await flush(1);
    assert.strictEqual(status(), "Nothing needs you");
    assert.strictEqual(tone(), "h-grey", "nothing good: grey");
    give(c, "a", { status: "attention" });
    await flush(1);
    assert.strictEqual(status(), "Look at: A");
    assert.strictEqual(tone(), "h-amber");
    give(c, "c", { status: "problem" });
    give(c, "b", { status: "attention" });
    await flush(1);
    assert.strictEqual(status(), "Look at: C, A, B", "problems first, then by order");
    assert.strictEqual(tone(), "h-red");
    const css = q(c, "style").textContent;
    assert(/\.head\.h-red \{ --sc: var\(--red-color/.test(css) && /\.head\.h-amber \{ --sc: var\(--amber-color/.test(css) && /\.head\.h-green \{ --sc: var\(--green-color/.test(css));
    c.remove();
  }

  /* ===== 8. taps ===== */
  {
    const c = await mount({
      rows: [
        row("nav", { tap: { action: "navigate", navigation_path: "/heating-insights/boiler" } }),
        row("info", { tap: { action: "more-info", entity: "input_number.gas_meter" } }),
        row("none"),
      ],
    });
    const nav = rowEl(c, "nav"), info = rowEl(c, "info"), none = rowEl(c, "none");
    let located = 0;
    window.addEventListener("location-changed", () => located++);
    nav.click();
    assert.strictEqual(window.location.pathname, "/heating-insights/boiler", "navigate pushes the path");
    assert.strictEqual(located, 1, "and fires location-changed (it reaches the window)");
    L.eq(c.events.filter((e) => e[0] === "location-changed"), [["location-changed", { replace: false }]]);
    info.click();
    L.eq(c.events.filter((e) => e[0] === "hass-more-info"), [["hass-more-info", { entityId: "input_number.gas_meter" }]], "the exact more-info event");
    assert.strictEqual(window.location.pathname, "/heating-insights/boiler", "more-info does not navigate");
    none.click();
    assert.strictEqual(c.events.filter((e) => e[0] === "hass-more-info" || e[0] === "location-changed").length, 2, "a row without a tap does nothing");
    // keyboard
    c.events.length = 0;
    for (const key of ["Enter", " "]) {
      const ev = new window.KeyboardEvent("keydown", { key, bubbles: true, cancelable: true });
      info.dispatchEvent(ev);
      assert(ev.defaultPrevented, `${JSON.stringify(key)} does not scroll the page`);
    }
    assert.strictEqual(c.events.filter((e) => e[0] === "hass-more-info").length, 2, "Enter and Space");
    info.dispatchEvent(new window.KeyboardEvent("keydown", { key: "a", bubbles: true }));
    none.dispatchEvent(new window.KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
    assert.strictEqual(c.events.filter((e) => e[0] === "hass-more-info").length, 2, "other keys and untapped rows do nothing");
    // roles, circles and chevrons
    for (const r of [nav, info]) {
      assert.strictEqual(r.getAttribute("role"), "button");
      assert.strictEqual(r.getAttribute("tabindex"), "0");
      assert(r.querySelector(".shape"), "a tap gives the circle");
    }
    assert(nav.querySelector(".chev") && !info.querySelector(".chev"), "the chevron only for navigate");
    assert.strictEqual(none.getAttribute("role"), null);
    assert.strictEqual(none.getAttribute("tabindex"), null);
    assert(!none.querySelector(".shape") && none.querySelector(".slot") && !none.querySelector(".chev"), "no circle, no chevron without a tap");
    // a tap on a child of the row, and the tap survives an update of that row
    const name = nav.querySelector(".name");
    give(c, "nav", { title: "x" });
    await flush(1);
    c.events.length = 0;
    nav.querySelector(".name").click();
    assert.strictEqual(c.events.filter((e) => e[0] === "location-changed").length, 1, "a tap on the title counts");
    const css = q(c, "style").textContent;
    assert(!/:active[^{]*\{[^}]*transform/.test(css), "no transform on :active");
    assert(/\.row\[role="button"\]:active \{ filter: brightness\(\.92\)/.test(css));
    assert(/:focus-visible/.test(css), "a focus ring");
    c.remove();
  }

  /* ===== 9. updates in place ===== */
  {
    const c = await mount({ title: "T", rows: [row("a", { tap: { action: "more-info", entity: "sensor.a" } }), row("b")] });
    const res = { status: "good", title: "Fine", text: "It is **fine**.", visual: { type: "bars", items: [{ segments: [{ value: 3, color: "green" }], max: 10 }] }, legend: [{ mark: "tick", text: "usual" }] };
    await once(c, "a", res);
    await once(c, "b", { status: "normal", title: "Other" });
    const a = rowEl(c, "a"), b = rowEl(c, "b");
    const nodes = [a, a.querySelector(".top"), a.querySelector(".shape"), a.querySelector(".name"), a.querySelector(".vis"), a.querySelector(".vis .bar"), a.querySelector(".cap"), a.querySelector(".cap .lg")];
    const seenA = [], seenB = [], seenH = [];
    const mo = (n, into) => { const m = new window.MutationObserver((l) => into.push(...l)); m.observe(n, { subtree: true, childList: true, characterData: true, attributes: true }); return m; };
    const m1 = mo(a, seenA), m2 = mo(b, seenB), m3 = mo(q(c, ".head"), seenH);
    give(c, "a", JSON.parse(JSON.stringify(res)));
    give(c, "a", JSON.stringify(res));
    await flush(2);
    assert.strictEqual(seenA.length, 0, "an identical result does not touch the row");
    assert.deepStrictEqual(nodes, [rowEl(c, "a"), a.querySelector(".top"), a.querySelector(".shape"), a.querySelector(".name"), a.querySelector(".vis"), a.querySelector(".vis .bar"), a.querySelector(".cap"), a.querySelector(".cap .lg")], "node identity kept");
    give(c, "a", { ...res, title: "Fine still", visual: { type: "bars", items: [{ segments: [{ value: 5, color: "green" }], max: 10 }] } });
    await flush(2);
    assert.strictEqual(rowEl(c, "a"), a, "the row is the same node after a change");
    assert.strictEqual(a.querySelector(".name").textContent, "Fine still");
    assert.strictEqual(width(a.querySelector(".track i")), 50);
    assert(seenA.length > 0, "the changed row updated");
    assert.strictEqual(seenB.length, 0, "and no other row");
    assert.strictEqual(seenH.length, 0, "and not the header while its summary is the same");
    assert.strictEqual(a.querySelector(".top"), nodes[1], "the tap target keeps its node");
    // the same text drawn twice: the name node is not rewritten
    seenA.length = 0;
    give(c, "a", { ...res, title: "Fine still", visual: { type: "bars", items: [{ segments: [{ value: 5, color: "green" }], max: 10 }] }, text: "Another sentence." });
    await flush(2);
    assert(seenA.every((r) => r.target !== a.querySelector(".name") && r.target !== a.querySelector(".name").firstChild), "an unchanged title is left alone");
    // a hass update changes nothing
    seenA.length = 0; seenB.length = 0;
    for (let i = 0; i < 5; i++) c.hass = c._env.hass();
    await flush(2);
    assert.strictEqual(seenA.length + seenB.length + seenH.length, 0, "hass updates touch nothing");
    m1.disconnect(); m2.disconnect(); m3.disconnect();
    c.remove();
  }

  /* ===== 10. lifecycle ===== */
  {
    const e = env();
    const c = await mount({ history: { series: { g: { sum: ["sensor.g"] } } }, rows: [row("a"), row("b"), row("c")] }, e);
    await tick(20);
    assert.strictEqual(e.conn.live().length, 3, "three rows, three subscriptions");
    const before = e.conn.subs.length;
    for (let i = 0; i < 20; i++) {
      c.hass = e.hass();
      await tick();
    }
    assert.strictEqual(e.conn.subs.length, before, "20 hass updates: no new subscription");
    assert.strictEqual(e.conn.live().length, 3, "and none closed");
    assert.strictEqual(e.ws.length, 1, "and no new statistics call");
    // disconnect: everything closed, no timer left
    give(c, "a", { status: "good", title: "Kept" });
    c.remove();
    await flush();
    assert.strictEqual(e.conn.live().length, 0, "disconnect unsubscribes every row");
    assert.strictEqual((e.conn.listeners.ready || []).length, 0, "and the reconnect listener goes");
    assert.strictEqual(c._timer, null);
    // reconnect: subscribed again, the rows keep their words until the new answer
    document.body.appendChild(c);
    await flush();
    assert.strictEqual(e.conn.live().length, 3, "reconnect subscribes again");
    assert.strictEqual(q(c, ".row[data-row=a] .name").textContent, "Kept", "no flash of Loading… on reconnect");
    assert.strictEqual((e.conn.listeners.ready || []).length, 1);
    // an answer from a closed subscription is ignored
    const old = e.conn.subs.filter((s) => s.closed)[0];
    old.cb({ result: { title: "Stale" } });
    await flush(1);
    assert.notStrictEqual(q(c, ".row[data-row=a] .name").textContent, "Stale", "a closed subscription cannot write");
    // the same config again: nothing resubscribes; a different one closes the old and subscribes anew
    const n = e.conn.subs.length;
    c.setConfig({ history: { series: { g: { sum: ["sensor.g"] } } }, rows: [row("a"), row("b"), row("c")] });
    await flush();
    assert.strictEqual(e.conn.subs.length, n, "the same config: nothing to do");
    c.setConfig({ rows: [row("a"), row("z")] });
    await flush();
    assert.strictEqual(e.conn.live().length, 2, "a new config: the old subscriptions closed, the new ones open");
    assert.strictEqual(e.conn.subs.length, n + 2);
    assert.deepStrictEqual(qa(c, ".row").map((r) => r.dataset.row), ["a", "z"]);
    assert.strictEqual(q(c, ".row[data-row=a] .s").textContent, "Loading…");
    c.remove();
    // unsubscribe that is still being set up when the card goes
    const e2 = env({ deferUnsub: true });
    const c2 = await mount({ rows: [row("a"), row("b")] }, e2);
    c2.remove();
    await flush();
    e2.conn.pendingUnsubs.forEach((f) => f());
    await flush();
    assert.strictEqual(e2.conn.live().length, 0, "a subscription that finishes after the card left is closed at once");
    // a card connected before it has hass, hass before connect
    const e3 = env();
    const c3 = await mount({ rows: [row("a")] }, e3, { connect: false });
    assert.strictEqual(e3.conn.subs.length, 0, "not on the page: nothing subscribed");
    document.body.appendChild(c3);
    await flush();
    assert.strictEqual(e3.conn.live().length, 1);
    // two cards share nothing
    const e4 = env();
    const x = await mount({ title: "X", rows: [row("a")] }, e4);
    const y = await mount({ title: "Y", rows: [row("a")] }, e4);
    assert.strictEqual(e4.conn.live().length, 2);
    give(x, "a", { status: "problem", title: "Only X" });
    e4.conn.subs[1].cb({ result: { status: "good", title: "Only Y" } });
    await flush(1);
    assert.strictEqual(q(x, ".name").textContent, "Only X");
    assert.strictEqual(q(y, ".name").textContent, "Only Y");
    assert.strictEqual(q(x, ".head .status").textContent, "Look at: A");
    assert.strictEqual(q(y, ".head .status").textContent, "Nothing needs you");
    x.remove();
    await flush();
    assert.strictEqual(e4.conn.live().length, 1, "removing one leaves the other subscribed");
    assert.strictEqual(e4.conn.subs[1].closed, false);
    y.remove(); c3.remove();
    // the connection itself changing
    const e5 = env();
    const z = await mount({ rows: [row("a")] }, e5);
    const e6 = env();
    z.hass = e6.hass();
    await flush();
    assert.strictEqual(e5.conn.live().length, 0, "a new connection: the old subscription closed");
    assert.strictEqual(e6.conn.live().length, 1, "and the new one opened");
    z.remove();
  }

  /* ===== 5. the statistics ===== */
  const mkBucket = (date, change, tzOffsetH = 0) => ({ start: Date.parse(`${date}T00:00:00Z`) - tzOffsetH * 3600000, end: Date.parse(`${date}T00:00:00Z`) - tzOffsetH * 3600000 + 86400000, change });
  const DATES = ["2026-11-29", "2026-11-30", "2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04", "2026-12-05"];
  const HIST = {
    days: 7, min_days: 3,
    series: {
      gas: { sum: ["sensor.a", "sensor.b"] },
      zero: { sum: ["sensor.z"], zero_counts: true },
      nozero: { sum: ["sensor.z"] },
      cond: { num: ["sensor.c"], den: ["sensor.c", "sensor.d"], scale: 100, min_den: 20 },
    },
  };
  const hOf = (card) => card._env.conn.subs.filter((s) => !s.closed)[0].msg.variables.h;
  {
    const answer = {
      "sensor.a": DATES.map((d, i) => mkBucket(d, 10 + i)).filter((b, i) => i !== 2), // 1 Dec missing
      "sensor.b": [mkBucket("2026-12-05", 2.5), mkBucket("2026-12-04", 1)],
      "sensor.z": [mkBucket("2026-11-29", 0), mkBucket("2026-11-30", 3)],
      "sensor.c": DATES.map((d) => mkBucket(d, 5)),
      "sensor.d": DATES.map((d, i) => mkBucket(d, [5, 15, 20, 35, 35, 35, 35][i])),
    };
    const e = env({ answer });
    const c = await mount({ history: HIST, rows: [row("a")] }, e);
    await tick(10);
    assert.strictEqual(e.ws.length, 1, "one statistics call");
    const m = e.ws[0];
    assert.strictEqual(m.type, "recorder/statistics_during_period");
    assert.strictEqual(m.period, "day");
    L.eq(m.types, ["change"]);
    L.eq([...m.statistic_ids].sort(), ["sensor.a", "sensor.b", "sensor.c", "sensor.d", "sensor.z"], "every id of every series, once");
    assert.strictEqual(m.start_time, "2026-11-29T00:00:00.000Z", "the start of the day 7 days ago");
    assert.strictEqual(m.end_time, "2026-12-06T00:00:00.000Z", "the start of today");
    assert.strictEqual(e.conn.subs.length, 1, "the rows wait for the statistics, then subscribe once");
    const h = hOf(c);
    L.eq(h.gas.days, [10, 11, null, 13, 14, 16, 18.5], "slots oldest first; a missing day is null; sums over the ids that have a bucket");
    assert.strictEqual(h.gas.n, 6);
    assert.strictEqual(h.gas.total, 82.5);
    assert.strictEqual(h.gas.usual, 13.75, "the mean of the days with data");
    L.eq(h.zero.days, [0, 3, null, null, null, null, null], "zero_counts: a day of 0 counts");
    assert.strictEqual(h.zero.n, 2);
    assert.strictEqual(h.zero.usual, null, "fewer than min_days: usual is null");
    L.eq(h.nozero.days, [null, 3, null, null, null, null, null], "a day of 0 has no data");
    // ratio: pooled, min_den: day 1 den 5 and day 2 den 20 are not above 20
    L.eq(h.cond.days, [null, null, 20, 12.5, 12.5, 12.5, 12.5], "ratio days; a den not above min_den has no data");
    assert.strictEqual(h.cond.n, 5);
    assert.strictEqual(h.cond.usual, 13.51, "pooled: scale x sum(num) / sum(den)");
    assert.strictEqual(h.cond.total, 0, "a ratio has no total");
    c.remove();
  }
  {
    // pooled is not the mean of the ratios: a day with little burning weighs little
    const e = env({ answer: { "sensor.n": [mkBucket("2026-12-03", 1), mkBucket("2026-12-04", 9), mkBucket("2026-12-05", 9)], "sensor.d": [mkBucket("2026-12-03", 25), mkBucket("2026-12-04", 100), mkBucket("2026-12-05", 100)] } });
    const c = await mount({ history: { series: { r: { num: ["sensor.n"], den: ["sensor.d"], scale: 100 } } }, rows: [row("a")] }, e);
    await tick(10);
    const h = hOf(c);
    L.eq(h.r.days.slice(-3), [4, 9, 9]);
    assert.strictEqual(h.r.usual, 8.44, "pooled over the days");
    assert.notStrictEqual(h.r.usual, 7.33, "not the mean of the ratios");
    // exactly min_days days with data give a usual; one fewer does not
    c.remove();
    const e2 = env({ answer: { "sensor.g": [mkBucket("2026-12-03", 10), mkBucket("2026-12-04", 20), mkBucket("2026-12-05", 30)] } });
    const c2 = await mount({ history: { series: { g: { sum: ["sensor.g"] } } }, rows: [row("a")] }, e2);
    await tick(10);
    assert.strictEqual(hOf(c2).g.usual, 20, "min_days reached");
    c2.remove();
    const e3 = env({ answer: { "sensor.g": [mkBucket("2026-12-04", 20), mkBucket("2026-12-05", 30)] } });
    const c3 = await mount({ history: { series: { g: { sum: ["sensor.g"] } } }, rows: [row("a")] }, e3);
    await tick(10);
    assert.strictEqual(hOf(c3).g.usual, null, "one day short");
    assert.strictEqual(hOf(c3).g.n, 2);
    c3.remove();
    const e4 = env({ answer: { "sensor.g": [mkBucket("2026-12-04", 20)] } });
    const c4 = await mount({ history: { min_days: 1, days: 3, series: { g: { sum: ["sensor.g"] } } }, rows: [row("a")] }, e4);
    await tick(10);
    assert.strictEqual(hOf(c4).g.days.length, 3, "days sets the slots");
    assert.strictEqual(hOf(c4).g.usual, 20);
    assert.strictEqual(e4.ws[0].start_time, "2026-12-03T00:00:00.000Z");
    c4.remove();
  }
  {
    // Buckets are keyed by their date in Home Assistant's time zone, and the window starts at its midnights.
    const nz = (date, change) => ({ start: Date.parse(`${date}T00:00:00Z`) - 13 * 3600000, change });
    const e = env({ tz: "Pacific/Auckland", answer: { "sensor.g": ["2026-11-29", "2026-12-05"].map((d) => nz(d, 7)) } });
    const c = await mount({ history: { series: { g: { sum: ["sensor.g"] } } }, rows: [row("a")] }, e);
    await tick(10);
    assert.strictEqual(e.ws[0].start_time, "2026-11-28T11:00:00.000Z", "midnight in Auckland, 7 days ago");
    assert.strictEqual(e.ws[0].end_time, "2026-12-05T11:00:00.000Z", "the start of today there (it is 23:30 on the 6th)");
    L.eq(hOf(c).g.days, [7, null, null, null, null, null, 7], "keyed by the zone's date, not UTC's");
    c.remove();
    // a zone with daylight saving: the day's start follows the offset of that day
    const e2 = env({ tz: "America/Los_Angeles", answer: {} });
    clock(Date.parse("2026-03-10T15:00:00Z"));
    const c2 = await mount({ history: { series: { g: { sum: ["sensor.g"] } } }, rows: [row("a")] }, e2);
    await tick(10);
    assert.strictEqual(e2.ws[0].start_time, "2026-03-03T08:00:00.000Z", "PST before the change");
    assert.strictEqual(e2.ws[0].end_time, "2026-03-10T07:00:00.000Z", "PDT after it");
    c2.remove();
    clock(NOW);
  }
  {
    // A failing call: empty h, the rows still render, said in words, warned once per message.
    const warns = [];
    const realWarn = window.console.warn;
    window.console.warn = (...a) => warns.push(a.join(" "));
    const e = env();
    e.fail = "Unknown command";
    const c = await mount({ history: HIST, title: "T", rows: [row("a")] }, e);
    await tick(10);
    const h = hOf(c);
    assert.strictEqual(h.gas.usual, null);
    L.eq(h.gas.days, Array(7).fill(null));
    assert.strictEqual(h.gas.n, 0);
    assert.strictEqual(h.gas.total, 0);
    give(c, "a", { status: "good", title: "Still renders" });
    await flush(1);
    assert.strictEqual(q(c, ".name").textContent, "Still renders", "the rows render without the statistics");
    assert(!q(c, ".note").hidden && /could not be worked out.*Unknown command.*Trying again/.test(q(c, ".note").textContent), "the error in words");
    assert.strictEqual(warns.length, 1);
    assert(/Unknown command/.test(warns[0]));
    // tried again after 5 minutes, warned once for the same message, healed when it works
    clock(NOW + 2 * 60000);
    c._tick();
    await tick(10);
    assert.strictEqual(e.ws.length, 1, "not before 5 minutes");
    clock(NOW + 6 * 60000);
    c._tick();
    await tick(10);
    assert.strictEqual(e.ws.length, 2, "after 5 minutes");
    assert.strictEqual(warns.length, 1, "the same message is warned once");
    e.fail = "Another failure";
    clock(NOW + 12 * 60000);
    c._tick();
    await tick(10);
    assert.strictEqual(warns.length, 2, "a distinct message is warned again");
    e.fail = null;
    e.answer = { "sensor.a": DATES.map((d) => mkBucket(d, 4)) };
    clock(NOW + 18 * 60000);
    c._tick();
    await tick(10);
    assert(q(c, ".note").hidden, "the error goes when it works");
    assert.strictEqual(hOf(c).gas.usual, 4);
    assert.strictEqual(e.conn.live().length, 1, "the rows were subscribed again with the new h");
    assert.strictEqual(e.conn.live()[0].msg.variables.h.gas.usual, 4);
    // a failure later keeps what was known today, but not into another day
    e.fail = "Boom";
    clock(NOW + 60 * 60000);
    c._tick();
    await tick(10);
    assert.strictEqual(e.conn.live()[0].msg.variables.h.gas.usual, 4, "cached across a failure on the same day");
    assert(!q(c, ".note").hidden);
    clock(NOW + 14 * 3600000);
    c._tick();
    await tick(10);
    assert.strictEqual(e.conn.live()[0].msg.variables.h.gas.usual, null, "on a new day a stale answer is not used");
    window.console.warn = realWarn;
    c.remove();
    clock(NOW);
  }
  {
    // A slow call never holds the rows back for more than a moment; the answer then replaces h in place.
    const e = env({ answer: { "sensor.a": DATES.map((d) => mkBucket(d, 8)) } });
    e.delay = 1900;
    const c = await mount({ history: { series: { gas: { sum: ["sensor.a"] } } }, rows: [row("a"), row("b")] }, e);
    assert.strictEqual(e.conn.subs.length, 0, "rows wait for the first statistics answer");
    assert.strictEqual(q(c, ".row[data-row=a] .s").textContent, "Loading…");
    await tick(1700);
    assert.strictEqual(e.conn.live().length, 2, "but not for long: after the grace period they subscribe with an empty h");
    assert.strictEqual(e.conn.live()[0].msg.variables.h.gas.usual, null);
    give(c, "a", { status: "good", title: "Words" });
    await flush(1);
    await tick(400);
    assert.strictEqual(e.conn.live().length, 2, "the answer arrives: still two subscriptions, the old two closed");
    assert.strictEqual(e.conn.subs.length, 4);
    assert.strictEqual(e.conn.live()[0].msg.variables.h.gas.usual, 8);
    assert.strictEqual(q(c, ".row[data-row=a] .name").textContent, "Words", "no flash of Loading… while the new subscription answers");
    c.remove();
    // a fast one: the rows subscribe once, with the right h
    const f = env({ answer: { "sensor.a": DATES.map((d) => mkBucket(d, 8)) } });
    const c2 = await mount({ history: { series: { gas: { sum: ["sensor.a"] } } }, rows: [row("a")] }, f);
    await tick(10);
    assert.strictEqual(f.conn.subs.length, 1);
    assert.strictEqual(f.conn.subs[0].msg.variables.h.gas.usual, 8);
    c2.remove();
  }
  {
    // Fetch timing: cached, not more than every 5 minutes, again at the half hour, on a new date and after a reconnect.
    const e = env({ answer: { "sensor.g": DATES.map((d) => mkBucket(d, 5)) } });
    const c = await mount({ history: { series: { g: { sum: ["sensor.g"] } } }, rows: [row("a")] }, e);
    await tick(10);
    assert.strictEqual(e.ws.length, 1);
    c._tick();
    clock(NOW + 3 * 60000);
    c._tick();
    c.remove();
    document.body.appendChild(c);
    await tick(10);
    e.conn.emit("ready");
    await tick(10);
    assert.strictEqual(e.ws.length, 1, "a card reconnecting or the websocket coming back within the half hour: cached");
    clock(NOW + 31 * 60000);
    c._tick();
    await tick(10);
    assert.strictEqual(e.ws.length, 2, "every 30 minutes");
    assert.strictEqual(e.conn.live().length, 1, "an unchanged answer does not resubscribe");
    const live = e.conn.live()[0];
    clock(NOW + 40 * 60000);
    e.conn.emit("ready");
    await tick(10);
    assert.strictEqual(e.ws.length, 3, "after a reconnect, more than 5 minutes after the last");
    assert.strictEqual(e.conn.live()[0], live, "same answer: same subscription");
    // the date changing refetches at once and resubscribes with the shifted days
    clock(Date.parse("2026-12-07T00:00:30Z"));
    c._tick();
    await tick(10);
    assert.strictEqual(e.ws.length, 4, "a new local date");
    assert.strictEqual(e.ws[3].start_time, "2026-11-30T00:00:00.000Z");
    assert.strictEqual(e.ws[3].end_time, "2026-12-07T00:00:00.000Z");
    assert.notStrictEqual(e.conn.live()[0], live, "the days moved, so h changed, so the rows subscribed again");
    assert.strictEqual(e.conn.live().length, 1);
    assert(live.closed, "the old one closed first");
    c.remove();
    clock(NOW);
    // a card without history passes h = {} and makes no call
    const e2 = env();
    const c2 = await mount({ rows: [row("a")] }, e2);
    await tick(10);
    assert.strictEqual(e2.ws.length, 0);
    L.eq(e2.conn.subs[0].msg.variables.h, {});
    assert(q(c2, ".note").hidden);
    c2.remove();
    // a changed history config fetches again; a slow answer from the old config is dropped
    const e3 = env({ answer: { "sensor.g": DATES.map((d) => mkBucket(d, 5)) } });
    const c3 = await mount({ history: { series: { g: { sum: ["sensor.g"] } } }, rows: [row("a")] }, e3);
    await tick(10);
    c3.setConfig({ history: { series: { g: { sum: ["sensor.g"] }, k: { sum: ["sensor.k"] } } }, rows: [row("a")] });
    await tick(20);
    assert.strictEqual(e3.ws.length, 2, "a new history config asks again");
    assert(e3.ws[1].statistic_ids.includes("sensor.k"));
    assert.strictEqual(e3.conn.live().length, 1);
    assert("k" in e3.conn.live()[0].msg.variables.h);
    c3.remove();
  }

  /* ===== 11. layout: the three equalities and the two columns, from the stylesheet (jsdom has no layout) ===== */
  {
    const c = await mount({ title: "T", rows: [row("a", { tap: { action: "more-info", entity: "sensor.a" }, wide: true }), row("b")] });
    const css = q(c, "style").textContent;
    const px = (re, what) => {
      const m = css.match(re);
      assert(m, `the stylesheet has ${what}`);
      return parseFloat(m[1]);
    };
    const pad = px(/\.row \{[^}]*padding: \d+px (\d+)px/, "the tile padding");
    const shape = px(/\.shape \{[^}]*flex: 0 0 (\d+)px/, "the circle");
    const gap = px(/\.top \{[^}]*gap: (\d+)px/, "the gap in the top line");
    const vis = px(/\.vis, \.cap \{[^}]*margin-left: (\d+)px/, "the drawing's inset");
    assert.strictEqual(pad + shape + gap, 56, "the title starts at tile edge + 56");
    assert.strictEqual(pad + vis, 56, "the drawing starts on the title's line");
    assert.strictEqual(px(/\.head \{[^}]*gap: (\d+)px/, "the head gap") + px(/\.slot \{[^}]*flex: 0 0 (\d+)px/, "the slot"), 46, "the label row's title at edge + 46");
    assert(/\.top \{[^}]*align-items: center/.test(css), "circle and text share one centre line");
    assert(/\.shape \{[^}]*height: 36px/.test(css) && /--mdc-icon-size: 24px/.test(css), "24px glyph in a 36px circle");
    assert(/ha-icon \{ display: inline-flex; align-items: center; justify-content: center; \}/.test(css), "ha-icon centres by flex");
    assert(/:host \{ display: block; container-type: inline-size; \}/.test(css), "the card is its own container");
    assert(/@container \(min-width: 720px\) \{\s*\.rows \{ grid-template-columns: repeat\(2, minmax\(0, 1fr\)\); grid-auto-flow: dense; \}\s*\.row\.wide \{ grid-column: 1 \/ -1; \}/.test(css), "two columns from 720px, a wide row spans both");
    assert(rowEl(c, "a").classList.contains("wide") && !rowEl(c, "b").classList.contains("wide"));
    assert(/\.rows \{ display: grid; grid-template-columns: minmax\(0, 1fr\)/.test(css), "one column below");
    for (const w of ["overflow-wrap: anywhere", "white-space: nowrap"]) assert(css.includes(w));
    assert(/\.bars \.bv \{[^}]*white-space: nowrap/.test(css), "a value never wraps mid-value");
    assert(!/\bcolor: #|\bbackground: #/.test(css.replace(/var\([^)]*\)/g, "")), "theme variables only");
    assert(/rgba\(var\(--rgb-primary-text-color, 33,33,33\)/.test(css), "dark mode follows the theme's text colour");
    c.remove();
  }

  /* ===== 12. the bundle carries it ===== */
  {
    const bundle = fs.readFileSync(path.join(__dirname, "..", "dist", "homeassistant-custom-cards.js"), "utf8");
    assert(/\/\* ===== insights-card 1\.0\.0 ===== \*\//.test(bundle), "the bundle has the card with its version header");
  }

  window.Date.now = RealNow;
  console.log("ALL INSIGHTS-CARD TESTS PASSED");
  process.exit(0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
