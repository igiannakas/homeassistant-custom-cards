# Climate modes card

`custom:climate-modes-card` – whole-house mode shortcuts in one card.

<p>
  <img src="../../docs/screenshots/climate-modes-card.png" alt="climate-modes-card" width="384">
</p>

- A label row: the icon, the title and – **under the title** – what the rooms are
  on, "All rooms · Night", or "Mixed" when they differ (just the mode's name when
  there are no `thermostats`). Optionally a switch at the end of the row (e.g.
  summer mode, or an automatic aircon automation): it toggles, or runs
  `switch_tap_action` instead – which can ask first (see below). The switch is teal
  when on, unless you give it a `switch_color`.
- The label icon takes the **active mode's colour**, and is grey when no mode is on
  (or the active one has no colour, like an Off tile) – teal instead when it is
  tappable (`header_tap_action`), since a tap target is never grey. Set `icon_color`
  to keep it one colour instead.
- Or, with `status: activity`, the line under the title says **what the heating is
  doing**, and the icon follows: "Heating · Living Room, Study" (orange, or your
  `icon_color`) while rooms call for heat (`hvac_action: heating`; "Heating · 3 rooms"
  when the names don't fit on one line), "Idle" (grey) when every room is satisfied,
  or your `lock` text and icon while a lock such as summer mode is on ("Summer ·
  heating locked", grey unless the lock has a `color`). The tiles below still show
  the mode.
- With `hot_water` (needs `status: activity`), the same line also says when **the hot water
  cylinder is heating**, as one more name in the list:
  - rooms and hot water: "Heating · Living Room, Hot water" (hot water is always last, and wraps
    like a room name);
  - only the hot water: "Heating · Hot water" (the same orange as heating rooms);
  - when the names don't fit on one line the rooms are counted and the hot water kept:
    "Heating · 2 rooms, hot water" ("Heating · Hot water" has nothing shorter);
  - under a `lock` (summer mode) it is one more part: "Summer · heating locked · Hot water heating".
    The lock keeps its icon and grey: hot water in summer is normal, not an alert;
  - not heating, or the entity missing, unavailable or unknown: nothing is added and nothing
    is shown as an error. `status: mode` (the default, "All rooms · Day") is unchanged.
  - The entity can be a binary sensor, a water heater, a switch or a helper. It counts as heating
    in the states `on`, `heat` or `heating`; set `state` (one state or a list) for anything else.
    It is plain text on the line: no extra tap target (the line follows `header_tap_action`).
- The line under the title is never cut off: it wraps, and only between its parts
  ("All rooms" and "Night" each stay whole).
- Optionally, with `boiler`, a **boiler line** under the title and its summary says what the
  boiler is doing: "Boiler firing · Hot water · 65° → 57°", "Boiler paused · short cycling ·
  66° → 64°", "Boiler starting · Hot water", "Boiler idle".
  - The state comes from a status sensor (`firing`, `paused`, `starting`, `idle`, or a plain
    `on` / `off` sensor) worked out in Home Assistant, so automations and reviews read the same
    thing. "Boiler firing" is orange (heat at work); the other states are quiet.
  - What is calling comes from a sensor holding a comma-separated list ("Hot water, Living Room",
    or `None`). Rooms the summary already names ("Heating · Living Room") are not repeated, so
    the interesting case reads plainly: "Heating · Living Room" over "Boiler paused · 66° → 64°".
  - "short cycling" (amber, an early warning – not a fault) shows while its binary sensor is on
    and the boiler is not idle.
  - Flow → return temperatures, rounded, while water moves (firing or paused); at rest they are
    left out. If neither reading has changed for `stale_minutes` (default 15) their age follows
    ("· 23 min ago"). A missing reading is a dash; a status sensor that is unavailable reads
    "Boiler sensor offline".
  - With `hot_water`, the name the label row already shows is not repeated either: "Heating ·
    Living Room, Hot water" over "Boiler firing · 65° → 57°", and under a lock "Summer · heating
    locked · Hot water heating" over the same. Use the same word in `hot_water.name` as in the
    boiler's calling list (default "Hot water"), or the boiler line keeps its own.
  - Every value opens its own sensor's more-info (with `header_tap_action`, the line follows
    the header link instead). It starts on the title's line, uses the full card width (not the
    switch's column) and wraps only between its parts. Without `boiler` the card is exactly as
    before.
- A tile per mode. The active one glows in its own colour; a mode without one (or a
  grey one, like Off) glows teal – "what you picked" – so you can always see which is on.
- **Tile names are never cut off or shrunk.** The tiles share one row at equal widths
  while every name fits. When they don't, the card measures the names and keeps one row
  with the tighter phone spacing (6px tile sides) if every tile still fits that way – the
  tiles stay as even as the names allow, a longer name's tile only as wide as it needs
  (six heating modes stay in one row on a phone from about 385 px wide, e.g. 402 or
  440 px). Only then does it lay the tiles out in even, balanced rows (3 + 3 on a 375 px
  phone, not 5 + 1). It fits again when the card is resized.
- A mode is active when **all** `thermostats` share its `preset`, or when its
  own `active.entity` is in `active.state` (handy for an aircon speed helper).
- A **flag tile** uses `active: { attribute, state }` and glows on its own, next to the
  active mode, when every thermostat's attribute is one of `state` – e.g. a Schedule tile
  with `active: { attribute: schedule_override_active, state: [false] }` is green while
  every room follows its schedule. It stays dark while a `lock` (summer mode) is on.
- Tapping a tile runs its `tap_action`: `perform-action` (scripts, services),
  `navigate`, `more-info`, `toggle`. Errors (e.g. heating locked in summer mode) show as a
  toast – Home Assistant's own message, else "Couldn't switch to Night." (or "Couldn't
  turn Summer mode off." for the switch, by its friendly name).
- **Ask first:** add `confirmation` to any tap action (a tile's, the switch's or the
  header's). The card shows its own confirm dialog in the same look as every card's: the
  icon and a title, a line of text under the title, then Confirm / Cancel below a rule.
  It takes the colour of what you tapped – the tile's colour (teal for a tile without
  one or a grey one, since a filled grey button would look disabled), the switch's (teal
  by default), or the label icon's as it is now (teal while it is grey). Escape or a tap outside cancels. Every text may be a Home Assistant
  template, rendered when the dialog opens. No pop-up card is needed.

  | `confirmation` key | Default |
  |---|---|
  | `true` | Just the tile's name |
  | `title` | The tile's name (the switch's label for the switch) |
  | `icon` | The tile's icon |
  | `text` | none – what will happen, under the title |
  | `confirm_label` | The title |

  The older `subject` / `subject_icon` keys no longer get a line of their own: a
  `subject` is shown as the text when there is no `text`, and `subject_icon` is ignored.

## Configuration

```yaml
type: custom:climate-modes-card
title: Heating
icon: mdi:radiator
thermostats:
  - climate.living_room_thermostat
  - climate.master_bedroom_thermostat
  - climate.second_bedroom_thermostat
  - climate.study_thermostat
modes:
  - name: "Off"
    icon: mdi:radiator-off
    color: grey
    preset: frost_protection
    tap_action: { action: perform-action, perform_action: script.heating_mode_frost_protection }
  - name: Away
    icon: mdi:home-export-outline
    color: grey
    preset: away
    tap_action:
      action: perform-action
      perform_action: script.heating_mode_away
      confirmation:
        title: Away mode
        text: Every room drops to its away temperature until you pick another mode.
        confirm_label: Set to Away
  - name: Day
    icon: mdi:weather-sunny
    color: orange
    preset: comfort
    tap_action: { action: perform-action, perform_action: script.heating_mode_comfort }
switch: input_boolean.heating_summer_mode
switch_name: Summer
switch_tap_action:
  action: toggle
  confirmation:
    title: "{{ 'Turn off' if is_state('input_boolean.heating_summer_mode', 'on') else 'Turn on' }} summer mode"
    text: Every thermostat is locked at 5 °C while summer mode is on.
boiler:
  entity: sensor.boiler_status
  calling: sensor.boiler_calling
  flow: sensor.boiler_flow_temperature
  return: sensor.boiler_return_temperature
  short_cycling: binary_sensor.boiler_short_cycling
status: activity
hot_water:
  entity: binary_sensor.roomstat_hot_water_calling
  name: Hot water          # optional, default "Hot water"
  state: "on"              # optional: a state or a list of states that mean heating; default on, heat, heating
```

Cooling example (entity + state modes and a switch in the label row):

```yaml
type: custom:climate-modes-card
title: Cooling
icon: mdi:snowflake
switch: automation.85_turn_on_aircon_when_hot
modes:
  - name: "Off"
    icon: mdi:snowflake-off
    active: { entity: input_number.aircon_state, state: ["0", "0.0"] }
    tap_action: { action: perform-action, perform_action: script.aircon_off }
  - name: Low
    icon: mdi:fan-speed-1
    color: blue
    active: { entity: input_number.aircon_state, state: ["1", "1.0"] }
    tap_action: { action: perform-action, perform_action: script.aircon_low }
```

| Option | What it is |
|---|---|
| `title`, `icon`, `icon_color` | Label row. The icon takes the active mode's colour (grey when none) unless `icon_color` sets one; with `status: activity`, `icon_color` is the heating colour (default orange). Colours are Home Assistant colour names (`orange`, `grey`, …) or any CSS colour. |
| `thermostats` | Climate entities whose shared preset picks the active mode. |
| `switch`, `switch_name`, `switch_color` | Optional switch at the end of the label row. Teal when on unless `switch_color` is set. |
| `status` | `mode` (default) shows the active mode under the title; `activity` shows what the heating is doing (see above). |
| `lock` | With `activity`: `{ entity, text, icon, color }` – while `entity` is on, the label row shows this instead, e.g. `{ entity: input_boolean.heating_summer_mode, text: "Summer · heating locked", icon: mdi:weather-sunny }`. Grey unless `color` is set. |
| `names` | With `activity`: room names per thermostat, e.g. `{ climate.study_thermostat: Study }`. Default: the friendly name without "Thermostat". |
| `header_tap_action` | Makes the label row a link: the icon (which gets a filled circle), the title and the status line all run it, e.g. `{ action: navigate, navigation_path: /lovelace/climate }`. The switch keeps its own action. (`icon_tap_action` is the older name.) |
| `switch_tap_action` | What tapping the switch does instead of toggling, e.g. `{ action: toggle, confirmation: { title: Summer mode } }` to ask first. |
| `boiler` | Optional boiler line: `{ entity, calling, flow, return, short_cycling, stale_minutes }`. Only `entity` (the status sensor) is required; leave out what you don't have. |
| `hot_water` | Optional, with `status: activity`: `{ entity, name, state }`. While `entity` is in one of `state` (default `on`, `heat`, `heating`; a state, a list or a comma-separated string) the line adds `name` (default `Hot water`): "Heating · Living Room, Hot water", "Heating · Hot water", or "· Hot water heating" after a lock's text. A missing, unavailable or unknown entity adds nothing. Ignored with `status: mode`. |
| `modes[].name`, `icon`, `color` | The tile. Use the colour's meaning: orange for heat, blue for cooling, grey for Off / Away. |
| `modes[].preset` | Active when every thermostat has this preset. |
| `modes[].active` | `{ entity, state }` – active when the entity is in that state (one value or a list). |
| `modes[].tap_action` | What a tap does (see above). |

In the visual editor the modes are edited as YAML; the boiler and the hot water each have their
own optional section (entity pickers, and the hot water's name and states).
