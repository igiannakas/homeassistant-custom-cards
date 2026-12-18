# Home Assistant custom cards

Small, self-contained Lovelace cards. Each card is a single JavaScript file with
no build step and no dependencies: the logic and styling live in the card, so
your dashboard config is just a list of entities.

They follow the look of Mushroom and the built-in tile cards (same greys,
colours and icon shapes), and anything that changes something important asks
first in a confirmation dialog.

| Card | What it does |
|---|---|
| [Home status](cards/home-status-card/README.md) | Presence, alarm switch, door, TV, climate and an ePaper message for a home, in one compact card. |
| [Room lights](cards/room-lights-card/README.md) | An "All lights" switch and a tile per room with temperature, humidity and light level; long-press a room for its lamps. |
| [Energy summary](cards/energy-summary-card/README.md) | Power now, today, yesterday and this month, each with its cost, in one compact row. |
| [Weather & presence](cards/weather-presence-card/README.md) | Weather with your own outdoor temperature and humidity, a presence pill and a link pill – the top of a climate section; with Home ETA, who is being ignored and a Stop ignoring button that asks first. |
| [Climate modes](cards/climate-modes-card/README.md) | Whole-house mode tiles (heating presets, aircon speeds…) with the active one highlighted; optionally a line saying what the boiler is doing (firing, paused, short cycling, flow → return), and the status line can say when the hot water is heating too. |
| [Air quality](cards/air-quality-card/README.md) | Every room's air in one card: status, CO₂ / PM2.5 / VOC, and a red glow when a room needs ventilating. |
| [Printer status](cards/printer-status-card/README.md) | A Klipper / Moonraker printer: state, power plug and watts, current job with thumbnail and time left (or totals), camera, and the buttons for the state. |
| [Printer temperatures](cards/printer-temps-card/README.md) | Heaters with target and power (glowing while heating), other temperatures and fans. |
| [MMU lanes](cards/mmu-lanes-card/README.md) | An MMU's lanes – Happy Hare by default, AFC or any other naming with `lane_entities`: loaded or empty, humidity and temperature per lane, drying fans. |
| [Enclosure filter](cards/enclosure-filter-card/README.md) | Enclosure filter / vent: vent position selector, intake vs exhaust temperature, humidity and VOC. |
| [Robot vacuum](cards/robot-vacuum-card/README.md) | A robot vacuum (Roborock, or a Matter vacuum such as the DJI ROMO): state, battery, what needs you, the floor map with an instant floor switch, rooms for a room clean, a Cleaning mode tile that opens the mode laid out like the Roborock app, Clean / Auto clean, and the dock's Empty / Wash mop / Dry mop while docked. |
| [Vacuum maintenance](cards/vacuum-maintenance-card/README.md) | The dock's clean and dirty water tanks up front (red when one needs you), then consumables as % of life left (or hours) and what's due next; Reset after replacing asks first. |
| [Appliance](cards/appliance-card/README.md) | A plug-powered appliance (dehumidifier, air purifier, dryer): Running / Idle / Off, what its automation does next (read from the same helpers), a power pill like the printer's, and today's reading, run time, energy and cost. |
| [Appliance alert](cards/appliance-alert-card/README.md) | An appliance that needs you (a water tank to empty) at the top of its page: shown only while its alert is on, when it stopped, and a Clear button. |
| [Aircon](cards/aircon-card/README.md) | An IR-controlled aircon driven by scripts: what it is doing, Heat / Cool setting tiles with an Off that always sends, room readings, and its automations as pills that ask first, and whether what it depends on is connected. |
| [Bin day](cards/bin-day-card/README.md) | Which bins go out, from a collections calendar: "Take the bins out tonight" the evening before, "Bins to be collected today" on the day, each bin in its own colour, and a Done on each alert. |
| [Heating schedule](cards/heating-schedule-card/README.md) | Every room's heating day as a 24-hour bar in the mode colours, with now, what's next and Resume; tap a room to drag its times, pick the rooms and days, and save to the Scheduler integration. |
| [Hot water](cards/hot-water-card/README.md) | The Roomstat hot water controller: what it is doing and when it last filled, warnings, how much of today the boiler spent condensing (rooms, hot water, together), whether hot water joining a room's heat-up helped, and a sheet with the gas meter box and Heat now (Stop while a run is on) / Full cycle, which ask first. |
| [Insights](cards/insights-card/README.md) | Rows that each answer one question: a status colour, the answer as the title, one sentence and a small drawing (bars, chips, week columns with a "usual" line), from Jinja templates in the config and long-term statistics; tap a row to open a view or an entity. |
| [Action](cards/action-card/README.md) | One row that runs a script or any other action, shaped like a one-row Mushroom template card (texts, icon and colour may be templates); with `confirmation` it asks first in the set's confirm dialog, and taps that can't be meant (a double tap, a tap just after a visibility swap) are ignored. |

Related: the Tado X room card (`custom:tadox-room-card`) ships with the
[Tado X Proxy integration](https://github.com/igiannakas/ha-tadox-proxy), because it reads
that integration's thermostat attributes.

## Screenshots

Taken from a live dashboard at phone width, light theme. A few show example values (e.g. a print in progress).

<table>
  <tr>
    <td valign="top" width="50%"><a href="cards/home-status-card/README.md"><b>Home status</b></a><br><img src="docs/screenshots/home-status-card.png" alt="Home status" width="384"></td>
    <td valign="top" width="50%"><a href="cards/energy-summary-card/README.md"><b>Energy summary</b></a><br><img src="docs/screenshots/energy-summary-card.png" alt="Energy summary" width="384"></td>
  </tr>
  <tr>
    <td valign="top" width="50%"><a href="cards/room-lights-card/README.md"><b>Room lights</b></a><br><img src="docs/screenshots/room-lights-card.png" alt="Room lights" width="384"></td>
    <td valign="top" width="50%"><a href="cards/weather-presence-card/README.md"><b>Weather & presence</b></a><br><img src="docs/screenshots/weather-presence-card.png" alt="Weather & presence" width="384"></td>
  </tr>
  <tr>
    <td valign="top" width="50%"><a href="cards/climate-modes-card/README.md"><b>Climate modes</b></a><br><img src="docs/screenshots/climate-modes-card.png" alt="Climate modes" width="384"></td>
    <td valign="top" width="50%"><a href="cards/air-quality-card/README.md"><b>Air quality</b></a><br><img src="docs/screenshots/air-quality-card.png" alt="Air quality" width="384"></td>
  </tr>
  <tr>
    <td valign="top" width="50%"><a href="cards/printer-status-card/README.md"><b>Printer status</b></a><br><img src="docs/screenshots/printer-status-card.png" alt="Printer status" width="384"></td>
    <td valign="top" width="50%"><a href="cards/printer-temps-card/README.md"><b>Printer temperatures</b></a><br><img src="docs/screenshots/printer-temps-card.png" alt="Printer temperatures" width="384"></td>
  </tr>
  <tr>
    <td valign="top" width="50%"><a href="cards/mmu-lanes-card/README.md"><b>MMU lanes</b></a><br><img src="docs/screenshots/mmu-lanes-card.png" alt="MMU lanes" width="384"></td>
    <td valign="top" width="50%"><a href="cards/enclosure-filter-card/README.md"><b>Enclosure filter</b></a><br><img src="docs/screenshots/enclosure-filter-card.png" alt="Enclosure filter" width="384"></td>
  </tr>
  <tr>
    <td valign="top" width="50%"><a href="cards/appliance-card/README.md"><b>Appliance</b></a><br><img src="docs/screenshots/appliance-card.png" alt="Appliance" width="384"></td>
    <td valign="top" width="50%"><a href="cards/appliance-alert-card/README.md"><b>Appliance alert</b></a><br><img src="docs/screenshots/appliance-alert-card.png" alt="Appliance alert" width="384"></td>
  </tr>
  <tr>
    <td valign="top" width="50%"><a href="cards/bin-day-card/README.md"><b>Bin day</b></a><br><img src="docs/screenshots/bin-day-card.png" alt="Bin day" width="384"></td>
    <td valign="top" width="50%"><a href="cards/aircon-card/README.md"><b>Aircon</b></a><br><img src="docs/screenshots/aircon-card.png" alt="Aircon" width="384"></td>
  </tr>
  <tr>
    <td valign="top" width="50%"><a href="cards/hot-water-card/README.md"><b>Hot water</b></a><br><img src="docs/screenshots/hot-water-card.png" alt="Hot water" width="384"></td>
    <td valign="top" width="50%"><a href="cards/insights-card/README.md"><b>Insights</b></a><br><img src="docs/screenshots/insights-card.png" alt="Insights" width="384"></td>
  </tr>
</table>

## Dependencies

The cards themselves need nothing else: no Mushroom, no card-mod, no build step.
Confirmations are built in (each card shows its own dialog), so no pop-up card such as
Bubble Card is needed. One option leans on another card if you use it:

| Used for | Needs | Notes |
|---|---|---|
| The camera inside the Printer status card (`camera_card`) | Whatever card you put there | Any card works; the screenshots use [Advanced Camera Card](https://github.com/dermotduffy/advanced-camera-card). Leave `camera_card` out and the card has no camera. |

## Installing (HACS)

All cards come as one file, `dist/homeassistant-custom-cards.js`.

1. **HACS → ⋮ → Custom repositories**: add
   `https://github.com/igiannakas/homeassistant-custom-cards`, type **Dashboard**.
2. Open **Home Assistant custom cards** in HACS and **Download**. HACS adds the
   dashboard resource (`/hacsfiles/homeassistant-custom-cards/homeassistant-custom-cards.js`)
   for you.
3. Reload the browser tab (or pull down to refresh in the app).

Updates show up in HACS like any other card once new commits are pushed.

Without HACS: copy `dist/homeassistant-custom-cards.js` to `config/www/` and add
it as a **JavaScript module** resource (`/local/homeassistant-custom-cards.js?v=1`,
changing `?v=` on every update).

## Repository layout

```
cards/<card-name>/<card-name>.js   the card's source
cards/<card-name>/README.md        options and behaviour
tests/<card-name>.test.js          behaviour tests (real card code in jsdom)
dist/homeassistant-custom-cards.js all cards in one file, for HACS (npm run build)
hacs.json                          tells HACS which file to install
docs/screenshots/                  README images
skills/ha-custom-card-design/      the design and build playbook these cards follow (a Claude skill)
```

## Design playbook

[`skills/ha-custom-card-design`](skills/ha-custom-card-design/SKILL.md) is the playbook these cards were built with: the
Mushroom-matched design tokens, the interaction rules (every value opens its own more-info,
confirm only what moves hardware or cuts power), the engineering rules that keep taps reliable on
phones, how to test, ship through HACS and update a dashboard safely, and a log of the feedback each
rule came from. It is written as a [Claude skill](https://docs.claude.com/en/docs/agents-and-tools/agent-skills/overview)
but reads fine as a plain style guide; `references/card-skeleton.js` is a working card to start from.

## Development

```bash
npm install     # jsdom, for the tests
npm run build   # rebuild dist/ after changing a card (commit it too)
npm test        # syntax check, every card's tests, and a check that dist/ is up to date
```

Conventions for new cards:

- One file, plain `HTMLElement` + shadow DOM, no external imports.
- Register only after Home Assistant's own `home-assistant` element is defined
  (`customElements.whenDefined("home-assistant")`), then define through
  `window.customElements` – Home Assistant swaps in a scoped registry while it
  starts, and a card defined earlier is reported as "custom element doesn't exist".
- Use theme variables (`--grey-color`, `--red-color`, …) rather than fixed colours,
  so light and dark themes both work.
- Confirm anything with consequences (alarms, boosts, locks) in a dialog.

## License

GPL-3.0 – see [LICENSE](LICENSE).
