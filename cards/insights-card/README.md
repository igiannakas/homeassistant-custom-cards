# Insights card

`custom:insights-card` – rows that each answer one question. Every row is an icon in a circle whose
colour is the status, a title that is the answer ("Boiler: 45% condensing today"), one sentence, and
optionally a small drawing (chips, bars, week columns) and a tap that goes to a view or opens an entity.

<p>
  <img src="../../docs/screenshots/insights-card.png" alt="insights-card" width="384">
</p>

The card is a presenter. The wording, the thresholds and the entity ids live in Jinja templates in
the card's config, which Home Assistant renders (one `render_template` subscription per row), so a
number can be changed without a new release. The one thing the card fetches itself is the long-term
statistics behind "usual": the last full days, from `recorder/statistics_during_period`.

- **Status colour:** `good` green, `normal` and `waiting` teal, `attention` amber, `problem` red. Only
  `attention` and `problem` make the tile glow.
- **Header** (with a `title`): one summary line worked out from the rows – `Look at: <rows>` (problems
  first), `Nothing needs you`, `Nothing needs you · 2 of 5 still waiting for data` or `No data yet`.
- **A row that cannot be worked out** (a template error, no JSON, the wrong type) shows its name, "This
  row could not be worked out" and the reason in small text; the other rows are not affected. Words that
  are never a value (`None`, `unknown`, `NaN`, `undefined`) are never shown.
- Two columns of rows when the card is 720 px wide or more; a row with `wide: true` spans both.

## Configuration

```yaml
type: custom:insights-card
title: Heating today              # optional; without it only the rows
icon: mdi:chart-areaspline        # optional
history:                          # optional: daily values for "usual", from long-term statistics
  days: 7                         # 1 to 31, default 7: the full days before today
  min_days: 3                     # default 3: fewer days with data gives usual = null
  series:
    gas:                          # templates read h.gas
      sum: [sensor.gas_today]     # a day = the sum of each statistic's change that day
      zero_counts: false          # default false: a day of 0 has no data
    condensing:
      num: [sensor.condensing_min]                       # a day = scale x num / den
      den: [sensor.condensing_min, sensor.other_min]
      scale: 100                  # default 1
      min_den: 20                 # default 0: a day whose den is not above this has no data
macros: |                         # optional: Jinja put in front of every row template
  {%- macro kwh(x) -%}{{ '%.1f' | format(x) }} kWh{%- endmacro -%}
templates:                        # optional: named templates, for rows that share one
  room: "…"
rows:                             # 1 to 12
  - id: gas                       # required, unique
    name: Gas                     # required: shown while loading, named in the header summary
    icon: mdi:meter-gas           # required
    tap:                          # optional: the whole row, with a circle on its icon
      action: navigate            # navigate | more-info
      navigation_path: /heating-insights/gas
      # entity: sensor.x          # for more-info
    wide: false                   # span both columns on a wide card
    variables: { id: living_room }  # optional: passed to the template next to h
    template: |                   # exactly one of template / use
      {%- set gas = states('sensor.gas_today') | float(0) -%}
      {%- set usual = h.gas.usual -%}
      {{ dict(
           status='good' if usual and gas <= usual else 'normal',
           title='Gas: ' ~ kwh(gas) ~ ' so far today',
           text='A usual day is **' ~ kwh(usual) ~ '**.' if usual else 'A usual day shows after 3 full days.',
           visual=dict(type='columns', values=h.gas.days + [gas], labels=['M','T','W','T','F','S','S','today'], usual=usual),
           caption='kWh a day') | tojson }}
```

`h.<series>` is `{ usual, days, n, total }`: `days` the full days oldest first (`null` for no data), `n`
how many have data, `total` their sum (0 for a ratio series), `usual` the mean (a ratio series: pooled,
`scale x sum(num) / sum(den)`) or `null` below `min_days`. Without a `history` block `h` is `{}`. Statistics
are fetched on load, when the date changes, every 30 minutes and after a reconnect, never more often than
every 5 minutes. Rows wait at most 1.5 seconds for the first answer; if the call fails the rows render
without "usual" and a quiet line under the rows says so.

## What a template returns

An object, or a string of JSON (end the template with `| tojson`).

| Key | Meaning |
|---|---|
| `status` | `good`, `normal`, `attention`, `problem` or `waiting`; anything else is `normal` |
| `title` | The answer in a few words (missing: the row's `name`) |
| `text` | One or two sentences; `**bold**` is the only markup, everything else is escaped |
| `visual` | `chips`, `bars` or `columns` (below), or `null` |
| `legend` | List of `{ color, text }` (a square) or `{ mark: tick \| dash, text }` |
| `caption` | One quiet line after the legend |

Colours: `green`, `teal`, `blue`, `amber`, `orange`, `red`, `grey`; bars and legends also `neutral` and `track`.

## Drawings

- `{ type: chips, items: [{ text, color?, icon? }] }` – small boxes, tinted with a colour, neutral without.
- `{ type: bars, items: [{ label?, segments: [{ value, color }], max?, marker?, text?, quiet? }] }` – one 8 px
  bar a line; segments share the bar in proportion, `max` leaves the rest as track, `marker` draws a tick
  ("usual"), `text` sits at the right.
- `{ type: columns, values: [...], labels: [...], usual?, max? }` – one column a value (`null` is a dotted
  stub), the last is today in the row's colour, `usual` a dashed line.

## Tap

`navigate` pushes `navigation_path` and fires `location-changed`; `more-info` opens `entity`. A row with a
tap is a button (Enter and Space work) with the circle on its icon; `navigate` also shows a chevron. A row
without a tap has neither.
