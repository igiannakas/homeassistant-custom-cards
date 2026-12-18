// Behaviour test for mmu-lanes-card (runs the real card in jsdom). Run: npm test
const assert = require("assert");
const load = require("./_harness");

const s = (id, v) => [id, { state: String(v), attributes: {} }];
function states(over = {}) {
  const loaded = ["on", "on", "off", "on"];
  const hum = [12, 32, 51, 18];
  return Object.fromEntries([
    ...loaded.map((v, n) => s(`binary_sensor.voron_mmu_entry_${n}`, v)),
    ...hum.map((v, n) => s(`sensor.voron_unit0_env${n}_humidity`, v)),
    ...hum.map((_, n) => s(`sensor.voron_unit0_env${n}_temp`, 24 + n / 10)),
    ...hum.map((_, n) => s(`sensor.voron_unit0_fan${n}`, 0)),
    s("binary_sensor.voron_unit0_filament_tension", "off"),
    s("binary_sensor.voron_unit0_filament_compression", "off"),
    ...Object.entries(over),
  ]);
}

(async () => {
  const { Card, mount, hass, events, eq, window } = await load("mmu-lanes-card");
  assert.throws(() => new Card().setConfig({}));
  const card = mount({ prefix: "voron", title: "EMU lanes" }, states());
  const r = card.shadowRoot;
  const lanes = () => [...r.querySelectorAll(".lane")];

  assert.strictEqual(r.querySelector(".t").textContent, "EMU lanes");
  eq(lanes().map((l) => l.querySelector(".ln").textContent), ["Lane 0", "Lane 1", "Lane 2", "Lane 3"]);
  eq(lanes().map((l) => l.querySelector(".sp").getAttribute("icon")), ["mdi:circle-slice-8", "mdi:circle-slice-8", "mdi:circle-outline", "mdi:circle-slice-8"]);
  assert(lanes()[2].classList.contains("empty"));
  eq(lanes().map((l) => l.querySelector(".lv").textContent), ["12%24.0°", "32%24.1°", "51%24.2°", "18%24.3°"]);
  // Humidity tone: dry (green) < 20, medium (amber) 20–40, wet (red) above.
  const tone = (i) => lanes()[i].querySelector(".lv .v").getAttribute("style");
  assert(tone(0).includes("--green-color") && tone(1).includes("--amber-color") && tone(2).includes("--red-color"));
  assert(/<em style="background:var\(--red-color, #f44336\)"><\/em>&gt;40% wet/.test(r.querySelector(".legend").innerHTML), "legend: wet red");
  assert.strictEqual(r.querySelector(".s").textContent, "3 of 4 loaded");
  assert(r.querySelector(".legend").textContent.includes("<20% dry") && r.querySelector(".legend").textContent.includes(">40% wet"));
  assert(r.querySelector(".legend"));
  assert(lanes().every((l) => l.querySelector(".dry").style.display === "none"));
  // Two-line label: "3 of 4 loaded" sits under the title.
  assert(r.querySelector(".label .lt .t + .s"), "summary under the title");
  assert(!r.querySelector(".lt").classList.contains("one"));

  // Colours: loaded = green (good, ready), header icon grey (decorative), unknown grey; wet red;
  // the drying fan teal, like every running fan – and nothing else teal.
  const css = r.querySelector("style").textContent;
  assert(!/text-overflow:\s*ellipsis/.test(css), "no clipped names");
  assert(!/line-clamp/.test(css));
  assert(!/margin-left:\s*auto/.test(css), "no summary pushed to the right of the title");
  assert.strictEqual((css.match(/--teal-color/g) || []).length, 1, "teal only for the drying fan");
  assert(!/orange-color/.test(css), "no orange left");
  assert(/\.slot ha-icon \{[^}]*color: var\(--grey-color/.test(css), "header icon grey");
  assert(/\.lh ha-icon\.sp \{ color: var\(--green-color/.test(css), "loaded lane icon green");
  assert(/\.lane\.unknown \.lh ha-icon\.sp \{ color: var\(--grey-color/.test(css), "unknown grey");
  assert(/\.lh ha-icon\.dry \{[^}]*color: var\(--teal-color, #009688\); \}/.test(css), "drying fan teal");
  assert(/\.legend ha-icon \{[^}]*color: var\(--green-color/.test(css), "legend loaded green");
  assert(/\.lane \{[^}]*padding: 11px 10px/.test(css), "lane padding 11px 10px");
  assert(/\.v \{[^}]*border-radius: 4px/.test(css), "value radius 4px");
  assert(/\.lane:active \{ filter: brightness\(\.92\)/.test(css), "press .92");
  const noEntry = states();
  delete noEntry["binary_sensor.voron_mmu_entry_3"]; // a lane without an entry sensor: loaded unknown
  card.hass = hass(noEntry);
  assert(lanes()[3].classList.contains("unknown") && !lanes()[3].classList.contains("empty"));
  assert.strictEqual(lanes()[3].querySelector(".sp").getAttribute("icon"), "mdi:help-circle-outline");
  card.hass = hass(states());
  assert(!lanes()[3].classList.contains("unknown"));

  // Lane names are never cut: the grid is fitted to the measured names. jsdom has no layout, so
  // nothing is measured and the CSS default (4 columns, 2 on a narrow card) stands.
  const grid = r.querySelector(".lanes");
  card._fitLanes();
  assert.strictEqual(grid.style.gridTemplateColumns, "", "no measurement, no change");
  // With layout (stubbed): a lane needs name + 62px (icons, gaps, padding).
  const lay = (W, names) => {
    Object.defineProperty(grid, "clientWidth", { value: W, configurable: true });
    lanes().forEach((l, i) => Object.defineProperty(l.querySelector(".ln"), "scrollWidth", { value: names[i], configurable: true }));
    card._fitLanes();
    return grid.style.gridTemplateColumns;
  };
  assert.strictEqual(lay(476, [44, 44, 44, 44]), "repeat(4, minmax(0, 1fr))", "desktop: four across");
  assert.strictEqual(lay(400, [44, 44, 44, 44]), "repeat(2, minmax(0, 1fr))", "three would fit but leave a lone lane: two");
  assert.strictEqual(lay(324, [44, 44, 44, 44]), "repeat(2, minmax(0, 1fr))", "phone: two");
  assert.strictEqual(lay(330, [44, 150, 44, 60]), "repeat(2, minmax(max-content, 1fr))", "two columns each as wide as its own longest");
  assert(!grid.classList.contains("wrap"));
  assert.strictEqual(lay(200, [44, 160, 44, 44]), "minmax(0, 1fr)", "one column");
  assert(grid.classList.contains("wrap"), "only a name wider than the card wraps");
  assert.strictEqual(lay(476, [44, 44, 44, 44]), "repeat(4, minmax(0, 1fr))", "back to four on a wide card");
  assert(!grid.classList.contains("wrap"));

  // Drying lane shows the fan; buffer state follows the sensors.
  card.hass = hass(states({ "sensor.voron_unit0_fan1": { state: "60", attributes: {} }, "binary_sensor.voron_unit0_filament_tension": { state: "on", attributes: {} } }));
  assert.strictEqual(lanes()[1].querySelector(".dry").style.display, "");
  assert(lanes()[1].title.includes("drying (fan 60%)"));
  assert.strictEqual(r.querySelector(".s").textContent, "3 of 4 loaded", "no buffer state");

  lanes()[2].click();
  lanes()[3].querySelectorAll(".v")[1].click();
  lanes()[1].querySelectorAll(".v")[0].click();
  eq(events.splice(0), [["more-info", "sensor.voron_unit0_env2_humidity"], ["more-info", "sensor.voron_unit0_env3_temp"], ["more-info", "sensor.voron_unit0_env1_humidity"]]);

  // Names, thresholds, lane count, no legend.
  const c2 = mount({ prefix: "voron", lanes: 2, names: ["PLA black"], humidity_thresholds: [5, 10], legend: false }, states());
  eq([...c2.shadowRoot.querySelectorAll(".ln")].map((n) => n.textContent), ["PLA black", "Lane 1"]);
  assert(c2.shadowRoot.querySelectorAll(".lv .v")[2].getAttribute("style").includes("--red-color"));
  assert(!c2.shadowRoot.querySelector(".legend"));
  assert.strictEqual(c2.shadowRoot.querySelector(".s").textContent, "2 of 2 loaded");

  // ---- Lane entities and first lane (1.4.0): an AFC unit (Snapmaker U1, prefix lava) names its
  // lanes differently and numbers them from 1.
  const AFC = {
    loaded: "binary_sensor.{p}_lane{n}_prep",
    humidity: "sensor.{p}_lane{n}_humidity",
    temp: "sensor.{p}_lane{n}_temp",
    fan: "sensor.{p}_emu_fan_lane{n}",
  };
  const afcCfg = { prefix: "lava", title: "U1 lanes", first_lane: 1, lane_entities: AFC };
  function lava(over = {}) {
    const load = ["off", "on", "on", "on", "on"];
    const hum = [45, 42, 42, 42, 18];
    return Object.fromEntries([
      ...load.map((v, i) => s(`binary_sensor.lava_lane${i + 1}_prep`, v)),
      ...hum.map((v, i) => s(`sensor.lava_lane${i + 1}_humidity`, v)),
      ...hum.map((_, i) => s(`sensor.lava_lane${i + 1}_temp`, 21 + i / 10)),
      ...hum.map((_, i) => s(`sensor.lava_emu_fan_lane${i + 1}`, i === 0 ? 40 : 0)), // the empty, wet lane 1 is drying
      s("sensor.lava_lane6_temp", 20), // a temperature alone doesn't make a lane
      ...Object.entries(over),
    ]);
  }
  {
    const a = mount(afcCfg, lava());
    const ar = a.shadowRoot;
    const al = () => [...ar.querySelectorAll(".lane")];
    eq(al().map((l) => l.querySelector(".ln").textContent), ["Lane 1", "Lane 2", "Lane 3", "Lane 4", "Lane 5"], "numbered from first_lane; counting stops at 5");
    eq(al().map((l) => l.querySelector(".sp").getAttribute("icon")), ["mdi:circle-outline", "mdi:circle-slice-8", "mdi:circle-slice-8", "mdi:circle-slice-8", "mdi:circle-slice-8"]);
    assert(al()[0].classList.contains("empty") && !al()[1].classList.contains("empty"));
    assert.strictEqual(ar.querySelector(".s").textContent, "4 of 5 loaded");
    eq(al().map((l) => l.querySelector(".lv").textContent), ["45%21.0°", "42%21.1°", "42%21.2°", "42%21.3°", "18%21.4°"]);
    eq(al().map((l) => l.querySelector(".dry").style.display), ["", "none", "none", "none", "none"], "the fan only on the lane whose fan runs");
    assert(al()[0].title.includes("drying (fan 40%)"), al()[0].title);
    eq(al().map((l) => l.querySelector(".lv .v").dataset.e), [1, 2, 3, 4, 5].map((n) => `sensor.lava_lane${n}_humidity`));
    // The lane is found by its position, not its number: the first tile (Lane 1) opens Lane 1's humidity,
    // and the last (Lane 5, position 4) opens Lane 5's – by tap and by keyboard.
    al()[0].click();
    al()[4].dispatchEvent(new window.KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
    al()[4].querySelectorAll(".v")[1].click();
    al()[2].querySelectorAll(".v")[0].click();
    eq(events.splice(0), [
      ["more-info", "sensor.lava_lane1_humidity"], ["more-info", "sensor.lava_lane5_humidity"],
      ["more-info", "sensor.lava_lane5_temp"], ["more-info", "sensor.lava_lane3_humidity"],
    ]);
    // A lane whose humidity sensor is missing opens its loaded sensor.
    const noHum = lava();
    delete noHum["sensor.lava_lane2_humidity"];
    a.hass = hass(noHum);
    al()[1].click();
    eq(events.splice(0), [["more-info", "binary_sensor.lava_lane2_prep"]]);
    assert.strictEqual(al()[1].querySelector(".lv .v").textContent, "–");
    a.remove();
  }
  {
    // A sixth lane counts once its humidity (or loaded) sensor exists; nothing is found at lane 0.
    const six = mount(afcCfg, lava({ "sensor.lava_lane6_humidity": { state: "30", attributes: {} } }));
    eq([...six.shadowRoot.querySelectorAll(".ln")].map((n) => n.textContent).slice(-1), ["Lane 6"]);
    assert.strictEqual(six.shadowRoot.querySelector(".s").textContent, "4 of 6 loaded", "lane 6 has no loaded sensor: not loaded");
    assert(six.shadowRoot.querySelectorAll(".lane")[5].classList.contains("unknown"));
    six.remove();
    const zero = mount({ prefix: "lava", lane_entities: AFC }, lava());
    assert.strictEqual(zero.shadowRoot.querySelectorAll(".lane").length, 0, "without first_lane the count starts at lane 0, which AFC doesn't have");
    zero.remove();
    // lanes fixes the count; names are by position (names[0] is the first lane shown, Lane 1).
    const three = mount({ ...afcCfg, lanes: 3, names: ["PLA red", "PETG"] }, lava());
    eq([...three.shadowRoot.querySelectorAll(".ln")].map((n) => n.textContent), ["PLA red", "PETG", "Lane 3"]);
    assert.strictEqual(three.shadowRoot.querySelector(".s").textContent, "2 of 3 loaded");
    three.remove();
  }
  {
    // A key left out keeps Happy Hare's name: only loaded given, humidity / temp / fan stay HH's.
    const mixed = states({
      "binary_sensor.voron_lane0_prep": { state: "off", attributes: {} },
      "binary_sensor.voron_lane1_prep": { state: "on", attributes: {} },
      "sensor.voron_unit0_fan1": { state: "55", attributes: {} },
    });
    const m = mount({ prefix: "voron", lanes: 2, lane_entities: { loaded: "binary_sensor.{p}_lane{n}_prep" } }, mixed);
    const mr = m.shadowRoot;
    eq([...mr.querySelectorAll(".sp")].map((x) => x.getAttribute("icon")), ["mdi:circle-outline", "mdi:circle-slice-8"], "loaded from the template");
    eq([...mr.querySelectorAll(".lv .v")].map((v) => v.dataset.e), [
      "sensor.voron_unit0_env0_humidity", "sensor.voron_unit0_env0_temp", "sensor.voron_unit0_env1_humidity", "sensor.voron_unit0_env1_temp",
    ]);
    eq([...mr.querySelectorAll(".lv")].map((l) => l.textContent), ["12%24.0°", "32%24.1°"]);
    eq([...mr.querySelectorAll(".dry")].map((d) => d.style.display), ["none", ""], "Happy Hare's fan sensor");
    m.remove();
    // Every placeholder is replaced, every time it appears; {u} is the unit.
    const u = mount({ prefix: "lava", unit: 2, first_lane: 1, lanes: 1, lane_entities: { humidity: "sensor.{p}_u{u}_lane{n}_h{n}_{p}" } }, lava());
    assert.strictEqual(u.shadowRoot.querySelector(".lv .v").dataset.e, "sensor.lava_u2_lane1_h1_lava");
    assert.strictEqual(u.shadowRoot.querySelectorAll(".lv .v")[1].dataset.e, "sensor.lava_unit2_env1_temp", "temp keeps HH's name with the unit");
    u.remove();
  }
  {
    // Validation: what to fix, in the card's error.
    const bad = (extra, re) => assert.throws(() => new Card().setConfig({ prefix: "lava", ...extra }), re);
    bad({ first_lane: -1 }, /first_lane must be a whole number of 0 or more/);
    bad({ first_lane: 1.5 }, /first_lane must be a whole number of 0 or more.*got 1\.5/);
    bad({ first_lane: "one" }, /first_lane must be a whole number/);
    bad({ lane_entities: "sensor.{p}_lane{n}_prep" }, /lane_entities must be a map of loaded, humidity, temp and fan/);
    bad({ lane_entities: [AFC.loaded] }, /lane_entities must be a map/);
    bad({ lane_entities: { ...AFC, x: "sensor.{p}_x{n}" } }, /lane_entities: unknown key "x" \(use loaded, humidity, temp, fan\)/);
    bad({ lane_entities: { toString: "sensor.a_b" } }, /unknown key "toString"/);
    bad({ lane_entities: { humidity: "lava_lane{n}_humidity" } }, /lane_entities\.humidity: "lava_lane\{n\}_humidity" is not an entity id template \(e\.g\. sensor\.\{p\}_unit\{u\}_env\{n\}_humidity\)/);
    bad({ lane_entities: { fan: null } }, /lane_entities\.fan: null is not an entity id template/);
    bad({ lane_entities: { temp: 5 } }, /lane_entities\.temp: 5 is not/);
    // Fine: first lane 0, an empty map (the editor's), and options left empty.
    for (const ok of [{ first_lane: 0 }, { first_lane: 3 }, { lane_entities: {} }, { first_lane: null, lane_entities: null }, { first_lane: "" }])
      new Card().setConfig({ prefix: "lava", ...ok });
  }
  {
    // The editor offers both options, with the placeholders and the defaults explained.
    const form = Card.getConfigForm();
    const flat = (list) => list.flatMap((x) => (x.schema ? flat(x.schema) : [x]));
    const fields = Object.fromEntries(flat(form.schema).map((x) => [x.name, x]));
    eq(fields.first_lane.selector, { number: { min: 0, step: 1, mode: "box" } });
    eq(fields.lane_entities.selector, { object: {} });
    const help = form.computeHelper(fields.lane_entities);
    for (const bit of ["{p}", "{u}", "{n}", "loaded, humidity, temp, fan", "binary_sensor.{p}_mmu_entry_{n}", "sensor.{p}_unit{u}_fan{n}"]) assert(help.includes(bit), bit);
    assert(/AFC from 1/.test(form.computeHelper(fields.first_lane)));
    assert.strictEqual(form.computeLabel(fields.first_lane), "First lane number (default 0)");
  }

  console.log("mmu-lanes-card: all tests passed");
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
