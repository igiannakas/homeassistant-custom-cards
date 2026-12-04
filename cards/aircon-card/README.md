# Aircon card

`custom:aircon-card` – an IR-controlled aircon driven by scripts, in one card: what it is doing,
Heat / Cool setting tiles with an Off that always sends, the room's readings, whether what it
depends on is connected, and the automations
that drive it.

<p>
  <img src="../../docs/screenshots/aircon-card.png" alt="aircon-card" width="384">
</p>

Made for an aircon that Home Assistant can only talk *to*: an IR blaster sends a learned code from
a script, and the script writes what it sent into a helper (`input_text`, `input_select` or a
sensor), such as `23C Heating` or `AC Off`. The card reads that text and calls those scripts.

- **Header:** the circle in the mode's colour while the aircon runs (orange heating, blue cooling),
  grey while it is off; "Aircon · Heating 23°" ("Off", "Unavailable", or the helper's own text when
  it matches no tile). Tap the header for the helper's more-info. Under the name, the first of
  these that applies:

  | Situation | Line under the name |
  |---|---|
  | A command on its way | "Sending…" |
  | Exclusive automations found on together | "Auto heat and Auto cool both on" (red), above the connections |
  | Connections configured | "IR blaster online · Sensor online" – an offline part in red; each part opens its own more-info |
  | No connections, automations configured | "Auto heat on", "Auto heat on · Auto cool on", "Manual control" when none is on, "Auto heat unavailable" |
  | Neither | nothing |
- **Heat / Cool selector:** swaps the row of tiles below; it sends nothing. It shows the side
  that is running; while the aircon is off, the side of the one automation that is on, else the
  side last seen running on this device, else the first. A side you pick stays for two minutes
  after your last tap.
- **Setting tiles:** each row starts with **Off**, then that side's settings. The one in force
  glows in the mode's colour (Off in teal while the aircon is off). A tap sends at once – no
  confirmation – and the card shows the new setting straight away with "Sending…" until the script
  has finished; if the script fails, the card goes back and says why ("Couldn't set the aircon to
  Heating 23°."). The tiles stay in one row whenever their labels fit (with tighter spacing on a
  phone if that is what it takes), and only then form even rows.
- **Readings:** each opens its own more-info ("23.2°", "38%").
- **Automation pills:** "Auto heat on" glows teal; "Auto cool off" is grey. A tap asks first, then
  turns it on or off; hold a pill for the automation's more-info.
- With `automations_exclusive: true`, turning one automation on switches the others off first and
  the dialog says which; if two are found on anyway, their pills and the line under the title turn
  red until you turn one off.

## Connections

The card can't hear from the aircon, but it can tell you whether the things it depends on are
reachable: the IR blaster that sends the commands, the sensor that measures the room. List them
under `links`. Each reads "online" while its entity is up and "offline", in red, when its state is
`unavailable`, `off`, `not_home`, `disconnected` or `offline` (in any case); "not found" (red) when
the entity doesn't exist. `unknown` reads "status unknown" and is not an alarm – it is what most
entities say for a moment after a restart. Any other state counts as online. The tiles and Off stay
enabled whatever the links say: a command may still get through, and Off must always be possible.

Pick, for each device, the entity that goes offline when the device does – usually its own
connectivity sensor or the remote entity itself – and check its history first: some connectivity
sensors report "off" for hours while the readings still arrive. A `problem` sensor (on = a fault)
reads the other way round and is not supported.

## Why Off always sends

The aircon never reports back, so the helper only says what the last script *sent*. Someone may
have used the handheld remote, a code may have been missed, or the aircon may have restarted. So:

- **Off is always there, on every side, and every tap sends it** – whatever the card shows,
  even when it already says Off, and even while another command is on its way. It is never
  disabled and never ignored.
- **A lit tile sends again when tapped**, to put the aircon back in step with the card. Only a
  second tap on a tile whose own command is still on its way is ignored.

## Configuration

```yaml
type: custom:aircon-card
entity: input_text.aircon_state
name: Aircon
icon: mdi:air-conditioner
off:
  state: AC Off
  action: script.aircon_turn_off
modes:
  - id: heat
    name: Heat
    active_name: Heating
    icon: mdi:sun-thermometer
    color: orange
    tiles:
      - { label: "21°", state: 21C Heating, action: script.aircon_heat_21c }
      - { label: "22°", state: 22C Heating, action: script.aircon_heat_22c }
      - { label: "23°", state: 23C Heating, action: script.aircon_heat_23c }
      - { label: "24°", state: 24C Heating, action: script.aircon_heat_24c }
      - { label: "25°", state: 25C Heating, action: script.aircon_heat_25c }
      - { label: "25°", icon: mdi:fan, name: "25° full fan", state: 25C Heating Full Fan, action: script.aircon_heat_25c_full_fan }
  - id: cool
    name: Cool
    active_name: Cooling
    icon: mdi:snowflake
    color: blue
    tiles:
      - { label: "22°", state: 22C Cooling, hidden: true }
      - { label: "24°", state: 24C Cooling, action: script.aircon_cool_24c }
      - { label: "25°", state: 25C Cooling, action: script.aircon_cool_25c }
      - { label: "26°", state: 26C Cooling, action: script.aircon_cool_26c }
      - { label: "27°", state: 27C Cooling, action: script.aircon_cool_27c }
readings:
  - { entity: sensor.living_room_temperature, name: Inside }
  - { entity: sensor.living_room_humidity, name: Humidity }
  - { entity: sensor.outdoor_temperature, name: Outside }
links:
  - { entity: remote.living_room_ir, name: IR blaster }
  - { entity: binary_sensor.room_sensor_connection, name: Sensor }
automations_exclusive: true
automations:
  - entity: automation.aircon_heating
    name: Auto heat
    mode: heat
    confirm_on: The aircon heats when the room is cold and switches off once it is warm.
    confirm_off: The aircon stays as it is now until you change it.
  - entity: automation.aircon_cooling
    name: Auto cool
    mode: cool
grid_options: { columns: full }
```

A **hidden** tile is a setting the card recognises but doesn't offer: above, an automation may set
22° cooling, and the header then reads "Cooling 22°" in blue on the Cool side, with no tile lit.

| Option | Required | Default | What it is |
|---|---|---|---|
| `entity` | yes | – | The helper holding the aircon's state text (`input_text`, `input_select` or `sensor`). |
| `name` | no | `Aircon` | Header name. |
| `icon` | no | `mdi:air-conditioner` | Header icon. |
| `off.state` | yes | – | The state text that means off (or a list of them). |
| `off.action` | yes | – | `domain.service` that sends Off (e.g. a script). Also `off.data`, `off.target`. |
| `off.label` | no | `Off` | The Off tile's text. |
| `modes` | yes | – | 1–4 sides, one selector segment and one row of tiles each. With one, there is no selector. |
| `modes[].name` | yes | – | Segment label ("Cool"). |
| `modes[].id` | no | `name` in lower case | What `automations[].mode` refers to. |
| `modes[].active_name` | no | `name` | The header's word while it runs ("Cooling"). |
| `modes[].icon` | no | none | Segment icon. |
| `modes[].color` | no | `teal` | A Home Assistant colour name (`orange`, `blue`…) or any CSS colour: the circle and the lit tile. |
| `modes[].tiles` | yes | – | The settings, in order. |
| `tiles[].label` | yes | – | Tile text ("23°"). |
| `tiles[].action` | yes, unless `hidden` | – | `domain.service` called on tap. Also `data`, `target`. |
| `tiles[].state` | no | – | The state text (or a list) meaning this setting is on. Without it, the tile lights only while its tap is on its way. |
| `tiles[].icon` | no | – | A 16px icon before the label. |
| `tiles[].name` | no | `label` | Long name for the header, screen readers and messages ("25° full fan"). |
| `tiles[].hidden` | no | `false` | Recognised in the header but not drawn. |
| `readings` | no | – | Up to 4 `{ entity, name }`. `name` defaults to Temperature / Humidity by device class, else the friendly name. |
| `links` | no | – | Up to 4 things the aircon depends on, `{ entity, name }` (or just the entity id): the line under the name reports each as online or offline, and each opens its more-info. See *Connections*. |
| `links[].entity` | yes | – | Any entity whose state says whether the link is up. |
| `links[].name` | no | friendly name, else the id | Short name on the line ("IR blaster"). |
| `automations` | no | – | Up to 3 pills (`automation`, `input_boolean` or `switch`). Without any, there is no footer. |
| `automations[].name` | no | friendly name | "Auto heat on" / "Auto heat off". |
| `automations[].mode` | no | – | The side it belongs to (which side shows while the aircon is off). |
| `automations[].confirm_on` / `confirm_off` | no | "Auto heat runs again." / "Auto heat stops until you turn it back on." | The text in the confirmation. |
| `automations_exclusive` | no | `false` | Only one automation on at a time: turning one on first turns off every other one that is on (the dialog names them). Turning one off never turns another on. |

`poll_minutes` is ignored since 1.1.0 – remove it.

Every state text must belong to one tile (or Off) only; the card says so if two share one, since it
couldn't tell which is on. State texts are compared exactly – the card never reads numbers out of
them.

## Scripts

Each script sends its IR code and then writes the helper, for example:

```yaml
aircon_heat_23c:
  sequence:
    - action: remote.send_command
      target: { entity_id: remote.living_room_ir }
      data: { device: aircon, command: heat 23c }
    - action: input_text.set_value
      target: { entity_id: input_text.aircon_state }
      data: { value: 23C Heating }
```

The card calls `script.aircon_heat_23c` as a service, which returns once the script has finished, so
"Sending…" lasts as long as the IR command and the helper write – and a failing remote shows its
error on the card.
