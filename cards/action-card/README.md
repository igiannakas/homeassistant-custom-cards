# Action card

`custom:action-card` – one row that does one thing, and can ask first. It looks like a Mushroom
template card at one row (a round tinted icon, a primary line and a secondary line), so it can take
the place of one without the dashboard changing shape, and a tap runs its action – a script, any
other action, a view, a link, more-info or a toggle – after a **Confirm** in the same confirm
dialog as every card of this set.

- **The face:** a 36px circle in the card's colour at 20% behind a 24px icon, then the primary line
  (14px / 500) and the secondary line (12px / 400) under it, 10px from the card's edge like
  Mushroom. One grid row high (56px); a line too long for the card ends in an ellipsis, as a
  Mushroom row's does, rather than making the card taller. Without a secondary line the primary
  line centres alone. A card whose action is `none` has no circle (the circle means "you can tap
  this").
- **Templates:** `primary`, `secondary`, `icon` and `color` may each be a Jinja template. Home
  Assistant renders it (one `render_template` subscription per template, open while the card is on
  the page) and renders it again whenever an entity it reads changes – and once a minute when it
  uses `now()`, so a countdown keeps ticking. Until the first answer the line is empty (never the
  raw template); a template that fails reads **Template error**, with the reason as its tooltip and
  in the browser console. Plain text opens no subscription. Templates get `entity` (the card's
  entity id) and `user` (your name) as variables.
- **Ask first:** add `confirmation` to the `tap_action`. The dialog is the climate modes card's: the
  icon and a title, a line of text under the title, then Confirm / Cancel below a rule, in the card's
  colour (teal for a grey card, since a filled grey button would look disabled). Escape, Cancel or a
  tap outside cancels and runs nothing. Every text may be a template, rendered when the dialog opens.

  | `confirmation` key | Default |
  |---|---|
  | `true` | Just the primary line as the title |
  | `title` | The primary line as it shows now |
  | `icon` | The card's icon as it shows now |
  | `text` | none – what will happen, under the title |
  | `confirm_label` | The title |

  As on the climate modes card, an older `subject` is shown as the text when there is no `text`,
  and `subject_icon` is ignored.
- **No accidental taps:**
  - While the confirmation is open, or while the action's call is on its way, further taps do
    nothing: a double tap never runs it twice, and never opens a second dialog.
  - For 600 ms after the card appears, taps are ignored. Two cards shown one at a time in the same
    spot (Lovelace `visibility` on a helper the action flips) swap under the finger: the second tap
    of a double tap on the first card must not reach the second. A double tap's two taps come
    within the platform's double-tap time (300–500 ms); nobody sees, reads and taps a card that
    fast on purpose. This covers both ways Lovelace hides a card: taken off the page, or hidden in
    place.
- **A failure** shows Home Assistant's message in a notification: "Couldn't run Baby bath prepare:
  …" (a script by its name, anything else by the card's primary line). Home Assistant's own toast
  is off for the call, so the message shows once.

## Configuration

The baby bath pair: two cards in the same spot, one shown while `input_boolean.baby_bath_time` is
off and the other while it is on (add the `visibility` conditions in the dashboard editor).

```yaml
type: custom:action-card
entity: input_boolean.baby_bath_time
icon: mdi:baby-face-outline
color: grey
primary: Prepare for baby bath
secondary: Bathroom 25 °C · second bedroom 22 °C · 1 hour
tap_action:
  action: perform-action
  perform_action: script.baby_bath_prepare
  target: {}
  confirmation:
    title: Prepare for baby bath
    text: Heats the master bathroom to 25 °C and the second bedroom to 22 °C for 1 hour.
    confirm_label: Prepare
grid_options:
  columns: full
  rows: 1
```

```yaml
type: custom:action-card
entity: input_boolean.baby_bath_time
icon: mdi:bathtub
color: orange
primary: Baby bath done
secondary: >-
  {% set f = state_attr('timer.baby_bath', 'finishes_at') %}{% if f %}{% set m =
  ((as_datetime(f) - now()).total_seconds() / 60) | round(0, 'ceil') | int %}{{ [m, 0] | max }}
  min left · ends {{ (as_datetime(f) | as_local).strftime('%H:%M') }}{% else %}Ending…{% endif %}
tap_action:
  action: perform-action
  perform_action: script.baby_bath_done
  target: {}
  confirmation:
    title: Baby bath done
    text: "Ends bath time now: the bathroom and the second bedroom go back to their schedules."
    confirm_label: Done
grid_options:
  columns: full
  rows: 1
```

| Option | What it is |
|---|---|
| `tap_action` | Required. `action` is one of `perform-action` (`perform_action: domain.service`, optional `target` and `data`; the older `call-service` with `service` / `service_data` works too), `navigate` (`navigation_path`, optional `navigation_replace`), `url` (`url_path`, opens a new tab), `more-info` and `toggle` (the action's `entity`, else the card's), or `none`. Any of them takes `confirmation` (above). A mistake (no action, an unknown one, a `perform_action` that isn't `domain.service`) shows as the card's configuration error. |
| `primary` | The first line. Text or a template. |
| `secondary` | The second line. Text or a template; empty hides it. |
| `icon` | `mdi:…`, or a template. |
| `color` | The icon's colour: `grey`, `orange`, `teal`, `amber`, `red`, `blue`, `green`… (the theme's colours; `gray` works too), `primary`, `accent`, `disabled`, or any CSS colour, or a template that gives one. Default teal (grey when the action is `none`). |
| `entity` | Optional. The default entity for `toggle` and `more-info`, given to templates as `entity`, and the one `active_color` follows. |
| `active_color` | Optional. The icon's colour while `entity` is `on`, in place of `color`. |

Not supported: `hold_action`, `double_tap_action` and `icon_tap_action` (the whole card is one
tap target, and a double tap is two taps, the second ignored as above). The card is one grid row
(`rows: 1`) and as wide as you set it (default 6 columns).
