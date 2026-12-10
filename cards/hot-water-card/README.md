# Hot water card

`custom:hot-water-card` – the [Roomstat](https://github.com/igiannakas/ha-roomstat) hot water
controller and boiler statistics in one card: what hot water is doing, when the cylinder was last
filled, a warning when the controller needs you, how much of today the boiler spent condensing,
whether hot water joining a room's heat-up helped, and four numbers for the day.

<p>
  <img src="../../docs/screenshots/hot-water-card.png" alt="hot-water-card" width="384">
</p>

Tap anywhere on the card for a sheet with three tabs (**Hot water**, **Gas**, **Controller**) and,
at the foot of every tab, **Heat now** (**Stop** while a run is on) and **Full cycle**. Each asks
first.

## The face

- **Header:** the state in the mode's colour – teal idle, orange while heating, amber or red with a
  warning, grey while off or unavailable.
  - Line one: `Idle · next 14:00, may start from 13:00`, `Heating · joined a room · 12 min` (with a
    progress bar for the fill), `Switching on`, `Full cycle · 9 min`, `Timed run`, `Off`,
    `Vacation`, `Off in the Tado app`. The minutes of a run are worked out from when its first
    flame lit and move with the clock.
  - Line two: `Filled 07:00 · about 54° · first cut-out`, or `No reheat yet`; while a run is going,
    how full the cylinder is and where it stops (a full cycle says to test the bath by hand).
    After a buffer run (hot water switched on to help a room's boiler cycling) the store can be
    hotter than its estimate, so the line reads `Filled 07:00 · 54° or more · first cut-out` until the
    next ordinary reheat (the water heater's `store_estimate_is_minimum` attribute). It never shows a
    minimum as an exact temperature.
- **Warnings:** a red banner for what needs you (the boiler did not fire, Tado is not taking
  commands, the controller stalled, no reheat for 12 hours, silent pipe sensors) and an amber one for
  what can wait (the weekly full cycle is overdue, running on fixed timers). One plain sentence each.
- **Condensing today · N%:** three bars – *Rooms*, *Hot water* and *Together* (hot water and a room
  at once) – each split into minutes condensing and not. A bar with no minutes shows an empty track
  and "–". A segment too narrow for its label hides the label (hover for it).
- **Overlay:** the last verdict on whether hot water joining a room's heat-up helped: *Overlay
  helped* (green), *No better*, *Alone*, *Too short to judge* (grey), *Worse* (red); "No room
  heat-up judged yet" before the first.
- **Four numbers:** starts, cut-outs, hot water gas and what was saved today.

## The sheet

- **Hot water:** when the cylinder was last filled, the store's estimate and the first burn, how it
  stopped (and that hot water used since then is not seen), the overlay's tallies and its last
  verdict as a sentence.
  While the store estimate is a minimum its tile reads "Store, at least" and the note adds: after a
  buffer run the cylinder can be hotter than the estimate, up to 60–65°: test bath water by hand.
- **Gas:** hot water gas, all gas and the saving today (kWh and pence, or pounds from £1) with this
  week's saving; the **gas meter box**; the last reading and the last measured interval.
  Type the meter's digits and tap **Save**: the card refuses an empty or non-numeric reading, one
  below the last reading Roomstat knows, and one outside the helper's range; otherwise it calls
  `input_number.set_value` on `meter_entity`. Don't read the meter while the hob is on.
- **Controller:** the boiler today (starts, cut-outs, longest burn, shared share), the weekly full
  cycle (last, next, pending) and the controller (the last Tado command and how it went, Tado calls
  today, how long ago the pipe sensors reported, buffer runs and their lockout, fallback, warnings).
- **Heat now** / **Full cycle:** each opens a confirmation ("Hot water now": heats the cylinder and
  stops at the first cut-out; "Full cycle now": heats to 59–60°, takes about an hour, test the bath
  water by hand) and then presses the configured button. While hot water is Off, on Vacation or off
  in the Tado app they are disabled, with the reason under them.
- **Stop:** while a run of Roomstat's own can be stopped (the water heater's `run_can_stop` is
  `true`, Roomstat 2.28.7 or later), Stop, in red, takes Heat now's place. It asks first ("Ends this
  run now. The next scheduled run comes at its usual time; press Heat now if you need hot water
  before then."; for a full cycle, that it stays pending and the next scheduled run will be it) and
  then presses `stop_button`, which hands hot water back to Tado. A refusal from Roomstat is shown
  with its reason. Heat from the Tado app, a hand-back on its way, Off, Vacation or an older Roomstat
  without the attribute: no Stop, the foot is Heat now and Full cycle as before. The foot doesn't
  change while a confirmation is open, and a run that ended meanwhile is not pressed.

"This week" comes from the saving sensor's `week_kwh` / `week_pounds` attributes, so the card makes
no statistics calls. Without them the line is left out.

## Configuration

```yaml
type: custom:hot-water-card
entity: water_heater.roomstat_hot_water
```

| Option | Required | Default | |
|---|---|---|---|
| `entity` | no | `water_heater.roomstat_hot_water` | Roomstat's hot water entity. The sensors below are derived from its name. |
| `title` | no | `Hot water` | |
| `meter_entity` | no | `input_number.gas_meter_reading` | The helper the meter box writes to. |
| `now_button` | no | `button.roomstat_hot_water_now` | Pressed by **Heat now**. |
| `full_cycle_button` | no | `button.roomstat_hot_water_full_cycle_now` | Pressed by **Full cycle**. |
| `stop_button` | no | `button.roomstat_hot_water_stop` | Pressed by **Stop**; Stop is shown only while it exists and is not unavailable. |
| `pipe_entity` | no | `sensor.kitchen_boiler_temperature_lp_wakes` | A pipe sensor; its last report gives "Pipe sensors – 2 min ago". |
| `entities` | no | derived | Overrides, a map of name: entity id (below). |

Derived from `water_heater.roomstat_hot_water` (`<prefix>` is `roomstat`):

| Name | Default entity |
|---|---|
| `problem` | `binary_sensor.roomstat_hot_water_problem` |
| `last_reheat`, `gas_saving` | `sensor.roomstat_hot_water_last_reheat`, `…_gas_saving_today` |
| `burn_room_condensing`, `burn_room_non_condensing`, `burn_hot_water_condensing`, `burn_hot_water_non_condensing`, `burn_joint_condensing`, `burn_joint_non_condensing` | `sensor.roomstat_boiler_burn_<load>_<condensing or non_condensing>_today` |
| `condensing_share`, `starts`, `cut_outs`, `longest_burn`, `shared_share`, `gas_hot_water`, `gas_total` | `sensor.roomstat_boiler_condensing_share_today`, `…_starts_today`, `…_cut_outs_today`, `…_longest_burn_today`, `…_hot_water_shared_share_today`, `…_gas_hot_water_today`, `…_gas_today` |
| `overlay_last`, `overlay_cut_outs`, `overlay_starts`, `overlay_kwh` | `sensor.roomstat_boiler_overlay_last`, `…_overlay_cut_outs_avoided`, `…_overlay_starts_avoided`, `…_overlay_kwh_saved` |
| `gas_meter`, `gas_interval` | `sensor.roomstat_gas_meter`, `sensor.roomstat_gas_measured_last_interval` |

```yaml
type: custom:hot-water-card
entity: water_heater.roomstat_hot_water
meter_entity: input_number.gas_meter_reading
entities:
  gas_total: sensor.my_total_gas_today
```

A missing or unavailable entity never gives an error card: the card says "Not found" or "Not
available", and any figure it can't read shows "–".
