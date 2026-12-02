# Weather & presence card

`custom:weather-presence-card` – a slim block for the top of a climate section.

<p>
  <img src="../../docs/screenshots/weather-presence-card.png" alt="weather-presence-card" width="384">
</p>

- **Weather**: condition with a matching icon and colour (sunny amber, rain
  blue…), your own outdoor sensor's temperature and the weather service's, e.g.
  "Real 14.2°" – the sensor's own value with a degree sign, whatever its unit.
  Tap the weather for the forecast; tap your own temperature (or long-press anywhere
  on the weather) for your sensor. The weather also opens with Enter or Space.
  A long condition wraps onto a second line; it is never cut off.
  With `humidity`, your own outdoor humidity follows the temperature on the same line, e.g.
  "Real 14.2° 91%" – a whole percent, with its own tap target (its sensor) and a "Humidity 91%"
  label for screen readers. Without a `temperature` it simply leads the line. If the sensor is
  unavailable or not a number it shows "–"; without `humidity` nothing is added. Each reading stays
  whole: on a narrow phone the one that doesn't fit moves to the next line rather than being cut.
- **Presence pill**: green "Home" while someone is home (Home Assistant's colour for
  a person at home); grey "Away · 3 h" when not, with how long the house has been
  empty ("45 min", "3 h", "2 d", "7 d+"). That time comes from the history, so a
  Home Assistant restart does not reset it. "Presence –" while the entity is
  unavailable. Tap goes to `presence.navigation_path` (or opens the entity).
- **Link pill**: a plain "go there" pill, e.g. to your climate dashboard, with a teal
  icon (you can tap it) and a grey chevron. Turn on **Hide this pill** to drop it
  where it makes no sense, such as on the climate dashboard itself; its name, icon
  and path are kept for when you turn it back on.
- **Ignoring row** (with `presence.ignored`, Home ETA's "someone home" sensor): while Home
  ETA ignores someone's phone (a dead phone stuck at home), a row under the weather says who –
  "Ignoring Vasiliki" ("Ignoring Nancy and Vasiliki" for several) and "Heating follows the next
  person home" – with an amber glyph (an early warning: presence isn't counting everyone) and a
  **Stop ignoring** pill. The pill asks first in the cards' own dialog, in teal: "Stop ignoring
  Vasiliki" / "Home presence will count their phone again." (phones, for several), then calls
  `home_eta.stop_ignoring` for exactly the people shown. It rests until the row goes; if Home
  Assistant refuses the call, its own message shows (or "Couldn't stop ignoring Vasiliki.") and
  the pill works again. While nobody is ignored the row isn't there at all, so no visibility
  conditions are needed, and the same card on several dashboards shows it on each. The pill
  stays beside the message while the title and the pill fit (the line under the title wraps,
  balanced); on a narrower phone it takes a full-width row of its own.
- The pills are 36px buttons, the height of the weather icon's circle, on every screen. They stay beside the
  weather whenever they fit (the two readings may wrap onto two lines), e.g. both
  pills on a 440px iPhone Pro Max. When they don't fit, e.g. both pills on a 375px
  phone, they become a row of wide buttons under the weather: equal widths while
  both labels fit, a longer label takes the width it needs.

Colours follow the shared convention: green = someone home, teal = you can tap this,
amber = early warning (a phone being ignored), grey = away / neutral; the reading icons are a quiet grey and weather icons keep their
literal colours, except that grey weather (cloudy, fog) shows teal – the weather circle is a tap
target, and a tap target is never grey.

## Configuration

Everything can be set in the visual editor.

```yaml
type: custom:weather-presence-card
weather: weather.met_office_earls_court
temperature: sensor.outdoors_temperature_and_humidity_sensor_temperature
temperature_name: Real
humidity: sensor.outdoors_temperature_and_humidity_sensor_humidity
weather_name: Met Office
presence:
  entity: input_boolean.home_master
  navigation_path: /lovelace/security
  ignored: binary_sensor.home_eta_someone_home
link:
  name: Climate
  icon: mdi:home-thermometer
  navigation_path: /lovelace/climate
```

| Option | What it is |
|---|---|
| `weather` | Weather entity (condition and its temperature). |
| `temperature`, `temperature_name` | Your outdoor sensor and its label (default `Real`). |
| `humidity` | Optional. Your outdoor humidity sensor (`device_class: humidity`), shown after the temperature as a whole percent (e.g. `91%`); tap it for the sensor. |
| `weather_name` | Label for the weather service's temperature (default `Forecast`). |
| `presence.entity` | Someone home: `input_boolean` / `binary_sensor` on, `person` home, or `zone` count above 0. |
| `presence.navigation_path` | Where tapping the presence pill goes. |
| `presence.ignored` | Optional. Home ETA's someone-home sensor (`binary_sensor.home_eta_someone_home`): while its `ignored_names` lists anyone, the ignoring row shows, and Stop ignoring calls `home_eta.stop_ignoring` with its `ignored` people. |
| `link.name`, `link.icon`, `link.navigation_path` | The link pill. Shown only when it has a `navigation_path`; leave `link` out to drop it. |
| `link.hide` | `true` hides the link pill but keeps its settings (editor: **Hide this pill**). |
