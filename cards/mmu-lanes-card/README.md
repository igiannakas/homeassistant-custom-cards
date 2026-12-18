# MMU lanes card

`custom:mmu-lanes-card` – every lane of a filament changer at a glance: a Happy Hare MMU
(e.g. an EMU) out of the box, or AFC or any other naming with `lane_entities`.

<p>
  <img src="../../docs/screenshots/mmu-lanes-card.png" alt="mmu-lanes-card" width="384">
</p>

- **Lane**: loaded (filled, **green** – good, ready) or empty (outline, name greyed; a lane
  without a loaded sensor shows a grey "?"), humidity coloured dry (green) / medium (amber) /
  wet (red), temperature, and a teal fan icon while the lane is drying (as every running fan).
- **Label row**: the title with how many lanes are loaded under it ("3 of 4 loaded"). The
  header icon is decoration, so it is grey.
- **Lane names are never cut off.** The grid is fitted to the measured names: as many columns
  as `columns` while every name fits on one line, otherwise fewer (preferring a count that
  fills every row – four lanes go 4 → 2 → 1), so a phone usually shows two columns. It re-fits
  when the card resizes or the fonts load. Only a name wider than the whole card wraps.
- Lanes are counted automatically: from `first_lane` up, while a lane's loaded or humidity
  sensor exists (at most 32).
- Tap the humidity or temperature for that sensor's more-info; the rest of the lane
  opens its humidity sensor (or its loaded sensor, if it has no humidity).

## Configuration

Happy Hare (lanes numbered from 0):

```yaml
type: custom:mmu-lanes-card
prefix: voron
title: EMU lanes
```

AFC (e.g. a Snapmaker U1), whose lanes have their own names and are numbered from 1:

```yaml
type: custom:mmu-lanes-card
prefix: lava
title: U1 lanes
first_lane: 1
lane_entities:
  loaded: binary_sensor.{p}_lane{n}_prep
  humidity: sensor.{p}_lane{n}_humidity
  temp: sensor.{p}_lane{n}_temp
  fan: sensor.{p}_emu_fan_lane{n}
```

This reads `binary_sensor.lava_lane1_prep`, `sensor.lava_lane1_humidity`, `sensor.lava_lane1_temp`
and `sensor.lava_emu_fan_lane1` for Lane 1, and so on up to Lane 5.

| Option | What it is |
|---|---|
| `prefix` | **Required.** The Moonraker integration prefix. By default, per lane `n` the card reads Happy Hare's `binary_sensor.<prefix>_mmu_entry_<n>`, `sensor.<prefix>_unit<u>_env<n>_humidity`, `_env<n>_temp` and `_fan<n>`. |
| `title` | Label row title. Default `MMU lanes`. |
| `unit` | MMU unit number (`{u}` below), default 0. |
| `first_lane` | The first lane's number, a whole number of 0 or more. Default 0 (Happy Hare); AFC numbers lanes from 1. Lanes are numbered `first_lane`, `first_lane + 1`, … and named by their number ("Lane 1") unless `names` says otherwise. |
| `lane_entities` | Your own entity names, for a changer that isn't Happy Hare. Any of `loaded`, `humidity`, `temp` and `fan` (the drying fan, in %), each an entity id in which `{p}` is the prefix, `{u}` the unit and `{n}` the lane number (every one is replaced). A key left out keeps Happy Hare's name: `binary_sensor.{p}_mmu_entry_{n}`, `sensor.{p}_unit{u}_env{n}_humidity`, `sensor.{p}_unit{u}_env{n}_temp`, `sensor.{p}_unit{u}_fan{n}`. |
| `lanes` | Number of lanes, counted from `first_lane`; default is every lane found. |
| `names` | List of lane names in the order shown: the first name is the first lane, whatever its number (with `first_lane: 1`, `names[0]` names Lane 1). E.g. `[PLA black, PETG white]`. |
| `columns` | Most lanes per row, default 4. Fewer when the names don't fit (see above). |
| `humidity_thresholds` | `[dry, wet]`, default `[20, 40]`: below 20 % dry, 20–40 % medium, above 40 % wet. |
| `legend` | Show the legend line, default `true`. |
