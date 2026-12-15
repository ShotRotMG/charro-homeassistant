# Charro Home Assistant

[![checks](https://github.com/ShotRotMG/charro-homeassistant/actions/workflows/checks.yml/badge.svg)](https://github.com/ShotRotMG/charro-homeassistant/actions/workflows/checks.yml)

Lovelace cards for the Charro dashboard. One HACS install gives you six cards,
each with a visual editor.

| Card | What it is |
|---|---|
| `charro-room-card` | A room — the chip tile, its pop-up, and its full page |
| `charro-security-card` | Elk zone or garage door tile, coloured client-side |
| `charro-zone-card` | RTI AD-8x single-line zone control |
| `charro-all-off-card` | Turn every RTI zone off on both amps |
| `charro-lights-card` | One room of lights — equal rows, dim by dragging |
| `charro-rooms-editor` | Edit the files behind `room:` without leaving Home Assistant |

The first four render `custom:button-card` underneath, with the styling in
`dist/templates/*.json`. Nothing goes in `button_card_templates:` any more.
`charro-lights-card` is standalone — no button-card, no template file.

## Requirements

- [button-card](https://github.com/custom-cards/button-card)
- [card-mod](https://github.com/thomasloven/lovelace-card-mod)

## Install

HACS → three-dot menu → **Custom repositories** → paste this repo's URL,
category **Integration** → Add. Find "Charro Home Assistant" in HACS,
download it, restart Home Assistant, then **Settings → Devices & services →
Add integration → Charro Cards**.

That is the whole setup. Adding the integration does three things:

- serves `charro-cards.js` at `/charro_static/` and registers it with the
  frontend, so the six cards exist with no Lovelace resource entry
- puts **Rooms** on the sidebar — the editor as a full page, admin only
- exposes `charro/save_room`, so the editor writes room files without the
  `shell_command` that used to go in `configuration.yaml`

Room files live at `/config/charro_rooms/*.json` and are read over the
websocket. An existing install is copied across from `/config/www/rooms/` the
first time the integration starts; the originals are left alone, and the log
says so, because **`/config/www` is served at `/local/` with no
authentication** — a room file there is readable by anyone who can reach the
instance. Delete that folder once you're happy the move took.

### Coming from the Dashboard version

HACS lets a repository be an integration or a dashboard plugin, not both, so
the switch is a remove and a re-add:

1. HACS → Charro Home Assistant → **Remove**
2. **Settings → Dashboards → Resources** → delete the
   `/hacsfiles/charro-homeassistant/charro-cards.js` line
3. add the repo again with category **Integration**, download, restart, then
   add the integration
4. optional — delete the `shell_command: charro_write_room` block and
   `/config/scripts/charro_write_room.sh`; the integration replaces both

Your rooms, dashboards and views are untouched by all of that.

### Updating

HACS → Redownload, then:

- **changes under `frontend/`** (the cards, the templates) — **Settings →
  Devices & services → Charro Cards → Reload**, then hard-refresh the
  browser. Reload drops the old bundle URL and emits the new revision, so no
  restart is needed.
- **changes to the integration's Python** — restart Home Assistant. The
  module is already imported by then, so a reload can't replace it. This is
  true of every custom integration, not just this one.

If you're unsure which changed, restart; it always works.

---

## `charro-room-card`

One card renders a room three ways, from one definition.

| `mode` | What you get |
|---|---|
| *(blank)* | The chip tile — **and it owns the room's pop-up** |
| `page` | The same room laid out as a full subview body |
| `popup` | The pop-up only, for a room with no tile on screen |

### Defining a room once

Set the entities on the card and it behaves as it always has. Point it at a
shared file instead and the tile, the pop-up and the page all read the same
definition, so they can't drift apart:

```yaml
type: custom:charro-room-card
room: master
```

```yaml
# the subview page
type: custom:charro-room-card
mode: page
room: master
```

`room: master` reads `/config/charro_rooms/master.json`. One file per room.
Keep them there and **not** in this repo: HACS replaces `dist/` on every
update, and your rooms are your data.

Every room arrives in a single authenticated websocket message
(`charro/get_rooms`) the first time any card asks, and every other card on the
page shares it. Saving in the editor drops that copy so the next read is
fresh; other open tabs pick the change up on a refresh.

> They are deliberately not under `/config/www`. Home Assistant serves that
> at `/local/` **without authentication** — no token, no cookie, nothing. The
> room files are entity ids and layout rather than secrets, but they are also
> a room-by-room map of the house, and they used to be public.

### What the pop-up and page contain

By default `sections` picks the blocks and their order; each appears only if
the room defines those entities, so no room needs a hand-built layout.

| Block | Appears when the room has |
|---|---|
| `climate` | `climate_entity` |
| `media` | `tv_entity`, `projector_entity`, `receiver_entity`, `remotes` |
| `music` | `music_powers`, `media_player` |
| `lights` | `light_entities`, `landscape_entities`, `shade_entities`, `fan_entities`, `bath_fan_entities`, `fountain_entities` |
| `cameras` | `cameras` |
| `security` | `alert_sensors` |

Default order is climate, media, music, lights, cameras, security.

`sections` is optional and most rooms leave it out. It does two things: it
picks which of those blocks appear at all, and it sets their order. Listing
`["lights", "climate"]` means lights first, then climate, and nothing else —
so a camera in that room simply wouldn't be drawn. Leave it unset and every
block the room has entities for appears in the default order.

A saved `layout` supersedes it entirely: once a room has one, the drag builder
owns the arrangement and `sections` is ignored.

**Cameras, all or one at a time.** A room with more than one camera has a
**Show them** choice in its Cameras panel. *All of them, laid out* is the
default. *One at a time, switchable* draws a single camera with a tab for
each, arrows, and a sideways swipe on a phone; only the camera on screen
streams, and the last one picked is remembered per room. In a room with its
own layout, the first camera tile becomes the switcher and the rest draw
nothing.

Audio and video used to share one `media` block. They split in 4.20 so a
player can be sorted away from a TV remote. A room whose `sections` named
`media` before the split gets `music` put back in right behind it, and a saved
`layout` with a `media` node gets a `music` node inserted after it — unless
`music` is already parked in `hidden`, which is read as a decision rather than
an omission.

Screens went the other way. `video` was its own block from 4.29 and merged
back into `media` in 4.84: a room has one television, and having to name it
under two separate sections meant every room with a TV was configured twice
and — when the TV was on — showed it twice. One block now draws the screens
first, then a tile for anything with no remote, then the loose remotes. A room
that still names `video` in `sections`, or places it in a saved `layout`, gets
a single `media` at whichever position came first; if both are named, the
second is dropped rather than drawn twice, and a `media` parked in `hidden`
while `video` is placed is dropped too, since the two are now the same thing
and the one you can see wins. The same merge removes a loose `remotes` entry
for a screen the `video` block already draws — the switcher knows which source
is live, so it wins.

### Climate

`climate_entity` renders as a single tile row: what the thermostat is doing and
what the room actually reads on the left, the setpoint inline on the right.

| key | what it does |
| --- | --- |
| `climate_name` | overrides the name on the tile |
| `climate_modes` | list of hvac modes (`["heat_cool","heat","cool","off"]`) — adds a row of mode buttons and moves the setpoint below the name |
| `climate_card` | a full card config, used verbatim instead |
| `temp_sensor` | **Room temperature** in the Climate group. A thermometer in this room whose reading is the number on the climate chip, on the tile and the pop-up, instead of the thermostat's |

Rooms that share a thermostat (Javon, Janell and Jordan all run off
`climate.gym_and_bedrooms`) used to show the same number on every climate
chip, and it was the hallway's. With `temp_sensor` set:

- the chip shows the room's own reading; heating, cooling and at-temperature
  colours still follow the thermostat, since it decides whether to heat
- with the thermostat off, or a room with no thermostat at all, the chip
  stays, in the off grey, with the room's temperature on it
- a thermometer that is unavailable falls back to exactly what it did before
- Fill from area picks up a `sensor` with `device_class: temperature`

### Readings

Extra sensors shown as chips with their value, on the tile and in the pop-up
header: the server closet's temperature on Charro, a humidity, a power draw.
Editor: the **Readings** panel. Pick a sensor, and optionally a name, an icon
and the limits.

| field | what it does |
| --- | --- |
| `entity` | any `sensor`, `number` or `input_number` with a numeric state |
| `name` | blank uses the sensor's name |
| `icon` | blank picks by kind: thermometer, water-percent, flash… A Readings icon in the Chips panel covers every reading in the room |
| `above` / `below` | red above, blue below; grey in range |

A blank limit borrows the sensor's own comfort range when its device
publishes one. The SONOFF screen thermometers do
(`number.<name>_comfort_temperature_max` / `_min`, and the humidity pair), so
`sensor.server_temp_monitor_temperature` goes red above 81°F with nothing
set. The editor shows the borrowed number as the placeholder and says where it
came from.

Readings shows always by default. In Chips, its "When to show" offers
**Only when out of range**, **Always** and **Never** for the whole room. Each
reading also has its own **Show** that beats the room's, so the server closet
can show always, a humidity only when it's out of range, and a battery never.
Never keeps the reading in the room without drawing a chip.

The pop-up also has a **Readings** section: one Home Assistant sensor card per
reading, with its value and a 24-hour graph (two to a row). It's independent
of the chip's Show, so a reading set to Never still has its card. A room with
no layout of its own shows it after Climate. A room that lists its sections
gets it after `climate`, or last if it has no climate section. A room with a
custom layout finds **Readings** under Available in the layout builder. An unavailable sensor shows a
dash rather than vanishing, so a dead battery gets noticed. Hovering a reading
shows its exact value and the limit it crossed.

### Taking over the layout

Set `layout` and the room stops arranging itself — you spell out the order
instead, and `sections` is ignored. Items are headings, single lights, or
whole blocks, in any order:

```json
"layout": [
  { "heading": "Bedside" },
  { "entity": "light.master_reading_left",  "name": "His" },
  { "entity": "light.master_reading_right", "name": "Hers" },
  { "heading": "Everything else" },
  { "block": "climate" },
  { "entity": "light.master_cans" },
  { "card": { "type": "custom:universal-remote-card" } }
],
"hidden": [
  { "entity": "light.outside_xmas_master_outlet" }
]
```

Consecutive lights collapse into one two-column grid, so headings are what
break them into groups — and `"width": "full"` on an item gives it the whole
row instead, breaking the run around it.

### Columns

A `group` is a column. Neighbouring groups share a row on a wide panel and
stack once there isn't room, which is what a wide pop-up wants — a remote
beside the lights beside the player, rather than all three down the page.

```json
"layout": [
  { "group": "Remote", "span": 4,
    "items": [ { "card": { "type": "custom:universal-remote-card" } } ] },
  { "group": "Lights", "span": 5,
    "items": [ { "entity": "light.javon_cans" }, { "entity": "light.javon_lamp_left" } ] },
  { "group": "Playing", "span": 3,
    "items": [ { "block": "media" } ] },
  { "heading": "Everything else" },
  { "entity": "light.javon_br_shower" }
]
```

`span` weights the widths against each other — 4/5/3 above. Each column has a
260px floor, so on a phone they wrap into a single stack. `group` doubles as
the column's label; use `"group": ""` for an unlabelled one, and `items` holds
anything a layout holds, groups aside.

**+ Column** in the builder adds one. A column is a container you drag items
into and out of; its header carries the label and the span, and removing a
column keeps what was inside by dropping those items back into the layout
where it sat. Columns can't nest, so dragging one onto another is refused. `hidden` is parked, not deleted — it keeps a light's
name, icon and `dim` so putting it back costs nothing.

The rooms editor does all of this by dragging, and **Customise layout** writes
the room's current automatic arrangement out as a `layout` to start from.
**Back to automatic** drops it again.

For the one-offs — a scene picker, an air-purifier card — `cards` drops raw
Lovelace into a slot: `start` renders before everything, any block name
renders after that block, `end` renders last.

### Media players

`media_player` renders a card in the `media` block. If the entity comes from
the Music Assistant integration it gets `custom:mediocre-media-player-card`,
otherwise the built-in `media-control`. Set `media_card` to a full card config
to override. The room tile grows a now-playing chip while that player is
playing; tapping it opens the media card on its own `#<room>-media` hash.

### Zone players

A music zone is an amplifier channel, not a player — what you're hearing
depends on which input it's switched to. `zone_players` maps a source value to
the player feeding it, and each zone card is followed by the controls for
whatever is on it:

```json
"music_powers": ["switch.rti_ad_8x_amp2_saloon_bar_power",
                 "switch.rti_ad_8x_amp2_stage_power"],
"zone_players": { "1": "media_player.sonos_1", "2": "media_player.sonos_2" }
```

The map applies to every zone in the room, since they usually share an amp and
its input numbering. A `music_powers` entry written as an object can carry its
own `players` map instead, for a zone wired differently.

The `music` block draws every zone together, which is right for a room with
one. A combined room usually wants them apart — the Living zone beside the
Living lights, not stacked with Dining's at the top — so a zone is also a
layout row of its own:

```json
{ "zone": "switch.rti_ad_8x_amp2_living_room_power" }
```

Switching a room to a custom layout splits them automatically: `music`
materializes into one row per zone plus a `player` block for the room's
`media_player`, and each can be dragged wherever it belongs. Unplaced zones
show in the tray under **Music zones**.

Each pairing becomes a `conditional` card watching that zone's power and
source, rather than a state read — the pop-up body is built once when it
opens, so these have to follow state on their own. A Music Assistant player
gets the Mediocre card, anything else the built-in `media-control`, same rule
as `media_player`.

### Video switching

A room with a matrix asks three questions in order — which screen, what's
feeding it, what are the buttons for — and answering them with conditional
cards means one remote card per screen × source pair, all instantiated so all
but one can be hidden. The Saloon's three screens and four sources would be
twelve. A `video` block asks the questions in order and builds only the remote
the answers land on.

```json
"video": {
  "focus": "input_select.saloon_device_select",
  "off_option": "Off",
  "displays": [
    { "name": "Bar", "icon": "mdi:glass-cocktail",
      "source": "input_select.saloon_bar_media_select",
      "power": "media_player.saloon_bar_samsung_q60_55" }
  ],
  "sources": {
    "SuperBox": { "use": "superbox", "title": "Charro SuperBox",
                  "remote": "remote.charro_superbox",
                  "volume": "media_player.saloon_bar_samsung_q60_55" }
  }
}
```

What renders: a row of screen chips, the source dropdown for whichever is
focused, and one remote.

| key | what it does |
| --- | --- |
| `focus` | the input_select naming which screen you're controlling — omit it in a one-screen room and that screen is always the focus, with no chip row and no **All off** |
| `off_option` | the option that means "all off" (default `Off`) |
| `displays[].source` | that screen's own source list — the projector's differs |
| `displays[].power` | the screen itself, for the off tile and the lit chip |
| `sources` | keyed by the option text in a source select |
| `displays[].sources` | the same, for one screen only — two screens can both offer "Samsung" and mean different televisions, and a display's own map wins over the room's |
| `sources[].use` | a template in `_remotes.json`; the rest of the entry fills its `{{…}}` |
| `sources[].card` | a whole card instead, when a box doesn't fit a template |

A chip is lit when that screen is on, so the row reads as status as well as
choice, and its tooltip names what it's showing. **All off** is pushed to the
right end rather than sitting in the focus list — it's a different kind of
action and shouldn't be in the path of changing screens. With the focus on
`Off` the panel collapses to just the chips.

A screen whose source is `Off` shows its power tile where the remote goes, so
the panel never has a hole. A source with no entry, or a `use` naming no
template, says so rather than rendering nothing.

Volume belongs to the screen, not the box — a matrix sits between them — so
templates take a `{{volume}}` that the source entry points at the display's
own media_player.

### A projector that is a screen

When the room's `projector_entity` is one of the screens in its video block,
like the Theatre's `switch.theatre_projector`, its chip works like a TV's:

- It's **lit** while the projector or the receiver it plays through is on,
  and grey (but still there) when both are off.
- It **says what's playing**: the receiver's input, translated to the source's
  name (SAT → Dish, GAME → Xbox).
- A **tap opens the screens pop-up** (sources, remotes, On and Off) instead of
  toggling the projector. Turning off happens with Off in there.
- The **receiver's chip stands down**, since it's part of the screen.

A projector that isn't a screen keeps its plain toggle chip.

### The receiver's own remote

Tick **Receiver remote under the source remote** in Media & remotes
(`video.receiver_remote: true`) for a **Receiver** section under the remote,
folded until tapped: its **inputs** and **listening modes** as chips (plain
`select_source` / `select_sound_mode`, any receiver), and a **menu pad** —
Setup, the arrows, Enter, Back, Option, Info — shown on the screen.

- A **Denon or Marantz** (`denonavr`) drives its menu over the network by
  itself: Denon's IP-control codes (`MNMEN ON`, `MNCUP`, `MNENT`, `MNRTN`, …)
  through `denonavr.get_command`.
- Anything else needs a **Harmony hub** that has the receiver: pick the hub
  and its device in the same panel (`receiver_hub`, `receiver_device`). The
  usual Harmony names are sent (Setup, DirectionUp, Select, Return…);
  `receiver_commands` renames any that differ.
- **The receiver** defaults to the room's source select; set it if the
  room's receiver is another entity.

### Swapping a room's receiver

New receiver? In Media & remotes, pick it in the **Receiver** dropdown. Each input the room's sources use is listed with a guess at
the new receiver's name for it (SAT → CBL/SAT, GAME → Game, STRM → Media
Player, DVD → DVD or Blu-ray); fix any that are wrong, then **Switch**. Every
place the room named the old receiver moves to the new one — the room's
receiver, the source select, live_from, each screen's volume, a source's own
volume — and any dB ends set by hand for the old receiver are cleared so the
new one's own scale applies. Nothing is kept until the room is saved.

### The Xbox remote: Harmony or the network

An Xbox source's remote has a switch above it — **Harmony** or **Network**.
Harmony sends the buttons as infrared through the source's hub, as its
template says; Network sends them through Home Assistant's own Xbox
integration (`remote.send_command` to its remote: A, B, X, Y, Up, Down,
Left, Right, Nexus, View, Menu), with volume still on the receiver. The
choice is remembered per browser. The integration's remote is found by
itself; **Network remote (Xbox integration)** in the source's settings names
another, and a template called `xbox_net` in Remotes replaces the built-in
layout.

### Turning the screen on starts what was last on

Tick **Turning the screen on starts what was last on** in Media & remotes
(`video.start_last: true`). When the screen comes on — however it was
switched — the integration waits ten seconds, reads the receiver's input
(or the last one it reported, remembered across restarts), and starts the
source that lives there: GAME starts the Xbox. It uses that source's own
**Turn on** actions (`do`), or `PowerOn` through its Harmony hub for a
device only a hub can reach. A device that's already on is left alone, and
nothing starts if the screen went off again within the ten seconds.

### Screen and receiver, on and off together

Tick **Keep the receiver on and off with the screen** in Media & remotes
(`video.keep_together: true`), and the Charro integration keeps each screen
in step with the receiver it plays through:

- the screen comes on → the receiver comes on
- either goes off → the other goes off

It runs on the server, so it holds however they were switched (the card,
Harmony, the receiver's own remote, a keypad, an automation), with no
dashboard open. The receiver is the one the card uses: `live_from`, a
receiver source picker, the screen's `volume`, then the room's receiver.

Rules that keep it from misbehaving:

- **Only real power changes count.** Playing to paused, or a trip through
  unavailable, moves nothing.
- **No chasing its own tail.** The partner's state change in the 15 seconds
  after it's told is taken as the answer, not a new command.
- **A projector cooling down ignores "on" for a minute or so.** If the partner
  still doesn't match 90 seconds later, it's told once more.

The Home Assistant log says what it switched and why, e.g. "turn on
switch.theatre_projector, to match media_player.vsx_lx305".

### What counts as on

**Show the sources and remotes when** (Media & remotes, `video.on_from`):
the screen is on (the default), the receiver is on, or either is on. Until
then the screens card shows just On. For the Theatre, "the receiver is on"
shows the remotes as soon as the receiver is up, while the projector is still
warming.

### Volume bar

Above the remote: **mute, −, a slider, +**, aimed at the screen's volume (the
Theatre's receiver). A media_player's slider is its volume level, and mute
toggles its mute. A number's slider is the number itself, with − and + going
through `charro.volume_step` so its step and limits hold. The bar follows the
volume live without redrawing the remote, and leaves the slider alone while
you're dragging it. The remote's own volume and mute buttons are dropped, so
there is one control, not two. It's opt-in: tick **Volume bar above the
remote** in Media & remotes (`video.volume_bar: true`) for the rooms that want
it. Every other room keeps its remotes' own buttons.

**Volume shows as** percent (default) or **decibels** (`video.volume_display:
"db"`). Decibels are mapped straight across from Home Assistant's 0–100 to
the receiver's dB at each end. **dB at 0%** and **dB at 100%** default to −82
and +18, which suits a Pioneer at Volume Resolution 200 — or, for a Denon or
Marantz (Home Assistant's `denonavr` integration, which sets
`volume_level = (dB + 80) / 100`), −80 and +20, found by itself. Shown to
the receiver's 0.5 dB steps. To calibrate, compare one volume with the
receiver's display and adjust the ends until they agree.

### No helper: the receiver picks

A room doesn't need an `input_select` and an automation per source. Point the
screen's **Current source comes from** at the receiver itself
(`source_from: media_player.vsx_lx305`) and give each source the receiver
input it lives on (`input: SAT`, `DVD`, `GAME`…). Then:

- **Picking a source** turns the screen's power on if it's off, turns the
  receiver on if it's off, runs that source's own actions (for example, the
  Xbox's `media_player.turn_on`, or a Harmony PowerOn for the Dish box), and
  switches the receiver to its input. Everything uses `turn_on`, never a
  toggle, so a second tap can't switch anything off.
- **What's lit** is the receiver's own input, so changing it with the
  receiver's remote shows straight away.
- **Off** runs an `Off` source's actions when the room has one (mark it hidden
  so it isn't drawn as a source). Otherwise it switches off the screen's power
  and the receiver.

Nothing remembers anything, so there is nothing to drift.

### When the helper already says it

A room that picks sources through a helper (`input_select`) relies on
automations that fire when the helper *changes*. Selecting the option the
helper already holds changes nothing, so no automation runs. That happens
whenever the gear was switched on or off some other way, such as a Harmony
remote, the receiver's own remote or a keypad. The Theatre sat with its helper
on Off for four hours while everything was on, and Off did nothing.

So when the helper won't move, the card does the work itself:

- **Off** switches off the screen's power and the receiver it plays through
  (`live_from`, else its `volume` media player). It only touches what is on,
  and each thing only once.
- **Picking a source** the helper already shows still tells the helper, then,
  if the screen isn't actually showing it, turns the screen's power on and
  the receiver on, and switches the receiver to that source's `live_input`.
  If it's already showing, nothing more happens.

**On**, for a dark screen, turns on the screen's power and the receiver it
plays through (`live_from`, else its `volume` media player), so one tap gives
picture and sound. The receiver comes back on the input it was left on, and
`live_from` reads that back as the lit source.

With the helper on anything else, Off goes through the helper exactly as
before, and your automation does the rest.

### What picking a source does

A source can carry its own actions, written in Home Assistant's own shape —
the same thing you'd write in an automation, pasted straight across:

```json
"video": {
  "source_from": "media_player.vsx_lx305",
  "sources": {
    "AppleTV": {
      "input": "AppleTV", "use": "apple_tv",
      "media_player": "media_player.theatre_appletv",
      "do": [
        { "action": "media_player.turn_on",
          "target": { "entity_id": ["media_player.vsx_lx305",
                                    "media_player.theatre_appletv",
                                    "media_player.theatre_projector"] } }
      ]
    },
    "Off": {
      "do": [
        { "action": "media_player.turn_off",
          "target": { "entity_id": ["media_player.xbox", "media_player.theatre_appletv",
                                    "media_player.vsx_lx305", "media_player.theatre_projector"] } },
        { "delay": 0.5 },
        { "action": "remote.send_command",
          "target": { "entity_id": "remote.harmony_hub" },
          "data": { "device": "83001072", "command": "PowerOff",
                    "num_repeats": 1, "delay_secs": 0.4 } }
      ]
    }
  }
}
```

All of it is editable in the rooms editor, and none of it is JSON. Each
source gets **Home Assistant's own action editor** — `ha-selector` with an
`action` selector, which is the component the automation page uses, so add,
remove, drag-to-reorder, every service and each service's own fields are all
HA's. Nothing is written to `automations.yaml` and no automation entity is
created: the list lives in the room file and the card calls the services
itself. The trade is that these have no automation traces, so a misbehaving
step shows up in the browser console and the logbook rather than a trace view
— fine for "turn on three things and pick an input", and anything genuinely
conditional should be a real automation the source calls.

`Its input` is a dropdown of the receiver's own `source_list` once
`Current source comes from` is set, so the input names come from the receiver
rather than being typed. So is **Option text**, for the same reason and a
sharper one: a source only matches when its name equals what the receiver
reports, so one wrong letter — `DirectTV` for `DirecTV` — gives you "no
remote is configured" for a source that is plainly sitting there. Picking from
a list removes the whole class of bug. **Custom…** is there for a source the
matrix has never heard of, such as the television's own apps.

A custom source can be picked but will never show as live, and that is not an
oversight. The matrix output is always routed to something, so the matrix can
never distinguish "watching the matrix" from "watching the TV's apps". The
only thing that knows is the television's own `source` attribute, and that
needs a working media_player to read.

Each source collapses to one line showing its name and a summary of what it
carries — template, input, action count. Two arrows and a dot in that line
reorder it and hide it without opening anything. **Hidden means hidden from
the picker, not disabled:** the source still supplies its remote when the
receiver reports that input, which is what you want for an input that exists
but that nobody should be switching to from a wall tablet. Since `Off` is an
ordinary source, hiding the Off button is the same control.

This is what an `input_select` helper and one automation per source used to
be. There is no little language in the middle, so anything an automation can
do a source can do — a Harmony `send_command` with its repeats and hold, a
script, a scene. A step is an action, or `{ "delay": 1.5 }` to wait between
two. One failing step is logged and the rest still run, because a receiver
that is already on shouldn't stop the projector coming up.

`input` is the only sugar: with `source_from` set, the `select_source` call is
appended for you, since every room was writing the same one. `source_from` can
be the receiver's `media_player` — then the live source is read from its
`source` attribute — or a `select`, which is what the RTI matrix publishes per
output; then it's read from the state.

**`Off` is an ordinary entry with its own actions**, deliberately not derived
from the others. A room that has to send a PowerOff to a Harmony can't be
guessed at, and a wrong guess turns the wrong things off. It's the entry that
shows as live whenever `source_from` reports off.

With `source_from` set the card draws its own source buttons in place of the
dropdown, highlighting whichever one the receiver says is live. Nothing is
stored anywhere for it to drift out of step with.

**A room that picks through a helper** - an `input_select` with an automation
per option, which is how the Theatre turns on the projector, the receiver and
the right box - keeps doing that, and can still show what is really on. The
helper only knows what was last picked through it, so the evening the gear is
turned on by a remote it says Off while the receiver reports SAT. Name the
receiver as **Read what's on from** and say, on each source, what the receiver
reports for it:

```json
"live_from": "media_player.vsx_lx305",
"sources": {
  "Dish":    { "live_input": "SAT" },
  "AppleTV": { "live_input": "DVD" }
}
```

Picking still writes to the helper, so the automations still run. Reading asks
the receiver first and falls back to the helper when the receiver is on an
input no source claims, or isn't reporting. A receiver that is off means
nothing is playing. Both fields are in the editor, the second as a list of the
receiver's own inputs.

**Blank fields borrow from above.** A field left empty uses what a field
above it already says about the same device, and the editor prints what each
blank is using ("Blank uses VSX-LX305, the Receiver above."). Set a value and
it wins; a value set further down - a source's own volume - beats a borrowed
one. Nothing is written to the room file.

| blank field | borrows |
| --- | --- |
| a screen's **Screen**, in a room with one screen | the room's TV, else its projector |
| a screen's **Volume** | the screen, if it has a volume; then the room's receiver |
| **Read what's on from** | the room's receiver, when sources are picked through an `input_select` helper. Never for a matrix `select`, which is the truth about its own output |
| a source's **reports it as** | the receiver input with the source's own name, if there is one |
| **Media player (hold the chip)**, under Music | the room's media player, set just above it |

A borrowed receiver only says "nothing is playing" when it is off once a source
has been mapped to one of its inputs on purpose, so a room whose TV plays
through its own speakers is never blanked by a receiver it happens to have.

A screen that is off shows **On** where Off would be, and nothing else; a
screen that is on but showing no known source shows its sources and Off. A
receiver the screens already drive - their volume, or where their source is
read from - doesn't get a plain tile of its own as well.

All of it is editable in the rooms editor under **Media & remotes**: screens
and sources are lists of objects, which `ha-form` has no good shape for, so
they get their own rows — add, fill in, remove. The remote template is a
dropdown of whatever `_remotes.json` holds. The screen picker only appears
once a room has more than one screen.

### Remotes

Every Samsung TV wants the same remote with different entity ids, so the
layouts live once in `_remotes.json` beside the rooms, and a room names one
and fills the blanks:

```json
"remotes": [
  { "use": "samsung_tv", "title": "Javon TV",
    "media_player": "media_player.javon_samsung_70",
    "remote": "remote.javon_samsung_70" }
]
```

```json
// _remotes.json
{
  "samsung_tv": {
    "type": "custom:universal-remote-card",
    "platform": "Samsung TV",
    "remote_id": "{{remote}}",
    "media_player_id": "{{media_player}}",
    "title": "{{title}}",
    "rows": [["back", "custom_power", "menu", "home", "source"], ["circlepad"]]
  }
}
```

`{{key}}` anywhere in a template is filled from the room's entry. A string
that is *exactly* `{{key}}` takes the value's own type, so a number or a list
survives instead of being stringified.

A remote is wrapped in a `conditional` card watching `media_player`, then
`remote`, then `entity` — whichever it finds first — so it only appears while
the device is on rather than off, unavailable, unknown or standby. `when`
picks a different entity to watch; `always: true` skips the check. Because it
is a conditional card it follows state live, not just at the moment the panel
opened.

Rather than leaving a hole while the TV is off, a remote can name what sits in
its place:

```json
"remotes": [
  { "use": "samsung_tv", "title": "Javon TV",
    "media_player": "media_player.javon_samsung_70",
    "remote": "remote.javon_samsung_70",
    "wake": "script.javontv_wake",
    "off_name": "Javon TV" }
]
```

| key | what it does |
| --- | --- |
| `wake` | service the off tile calls to turn the TV on — `script.x`, `scene.y`, anything `perform-action` takes. Without it the tile just toggles the watched entity. |
| `off_name` | label on the off tile. Falls back to `title`. |
| `off_icon` | icon on the off tile. Defaults to `mdi:television-off`. |
| `off_card` | a full card config, used verbatim instead of the generated tile. |

Set any one of those four and the room gets a matched pair in the same slot:
the remote while the device is on, the off tile while it isn't. Set none and
the slot is simply empty while the TV is off, as before. Both halves are
`conditional` cards, so the swap happens live — no reload, no reopening the
pop-up.

A device a remote watches is dropped from the `tv_entity` / `projector_entity`
/ `receiver_entity` tile grid above it — the pair already covers both states,
so the plain tile would only ever duplicate whichever half is showing. Those
keys still draw their own tile in rooms with no remote configured, and
`tv_entity` still drives the now-playing chip on the room tile either way.

Most rooms never fill `tv_entity` in, though — they add a screen under Media &
remotes instead — so when it is blank the screens answer the question.

A screen is two questions that usually have one answer: **what is it**, and
**what turns it on**. For a television wired straight to the wall they're the
same entity, so a room fills in `screen` and leaves `power` blank. For a set
fed by the RTI matrix they come apart:

```json
"displays": [
  { "name": "TV",
    "screen": "media_player.kitchen_samsung_55_2",
    "power":  "switch.rti_vhd_8x_video_kitchen_power" }
]
```

`screen` is the television — the remote, the volume, what's playing, and what
the room's TV chip follows. `power` is what actually turns it on and reports
whether it's on, which for these sets is the matrix switching them over
HDMI-CEC: the one control path a recent Samsung still honours, and far better
than asking the TV's own network stack to wake up. A switch can only switch —
no volume, no buttons, nothing playing — which is exactly why it isn't asked to
be the screen.

Either field answers for the other when it's blank, so a room that fills in
only one still works. `screen` takes a `media_player`, a `remote` or a `switch`;
`power` takes any of those too, since what powers a screen varies. The remote
appears and disappears on `power`, so the pair follows what the matrix reports
rather than what the television claims about itself.

Rooms saved before this called the TV `power`, and 4.89–4.90 briefly called it
`media_player`; both are still read, and the editor folds them into `screen`
when you open the room so a save writes the current shape.

That second field takes a `remote` as well as a `media_player`. A player is
better when the television has one, since it is what reports what's on screen
and what a volume template reads its level from — but a set with only a remote
entity still gets its buttons. Whichever half is named, the other is looked for
under the same object id in the other domain and used only if it really exists,
which is how both Samsung integrations name their pairs.

Note that the matrix output stays a `switch`, deliberately. MQTT discovery has
no `media_player` platform, and a CEC output has no transport, no volume state
and no media title to report — so dressing it as a player would mean a custom
component producing a shell. Two honest entities beat one that pretends.

The room's TV chip then follows the screen's `media_player` when it has one,
and its `power` otherwise, preferring a real player across screens since that
is the one that knows what's on. The single exclusion is `projector_entity`:
Theatre's screen is powered by `switch.theatre_projector`, which already has
its own chip, and promoting it to "the TV" would show one device twice under
two icons.

A chip is drawn only when its entity actually exists. A `media_player` that
has been deleted from Home Assistant leaves the room file naming an id that
resolves to nothing, and an absent state used to read as "not off" and light
the chip up — a removed television claiming to be on. The editor lists that id
as unknown, with where in the room it is.

Name a template that doesn't exist and you get a card saying so, rather than
silence.

### The pop-up header

The header reads like the room's own tile rather than a plain dialog bar:

- far left, on its own: a door icon for any room with `alert_sensors` — closed
  and grey while everything is shut, open and red when something isn't
- centred: the room icon, the name at 24px, and the chips, travelling together
  as one cluster with a gap either side of the name
- far right: the full-page and close buttons

The room icon is amber whenever anything in `light_entities` or
`landscape_entities` is on — the same rule the tile uses.

The centre cluster is taken out of the flow and positioned off the panel's own
centre, so neither the door nor the buttons can push it off or squeeze the
chips. Under 900px it rejoins the flow and left-aligns, where overlapping would
be the worse problem.

Chips are clickable. A count chip (lights, landscape, fans, water, music
zones) turns that group off, which is what the tile's chips do. A single-entity
chip (TV, projector, receiver, now playing, thermostat) opens more-info. Each
carries a tooltip saying what it is and what a tap will do.

Hovering the door names the sensors in a sentence — "Jordan Bedroom violated.",
"Saloon Lanai Door and Kitchen Lanai Door closed." — listing the violated ones
when any are, and all of them when none are. Clicking a red door opens the
first violated one.

These aren't all binary sensors: the Elk zones are plain `sensor` entities
reading `Normal` or `Violated`. The check treats `violated`, `on`, `open` and
`opening` as violated, whatever the domain, so a zone and a cover and a
binary_sensor can sit in the same `alert_sensors` list.

The header redraws when the states behind it change, guarded by a signature of
just those entities, so an active house doesn't rebuild it on every tick.

Chip colours live in one place in the code, shared by this header, so the tile
and the pop-up can't drift apart.

### The editor

Four columns in a fixed-height workspace, each scrolling on its own: the room
list, the form and its panels, the layout, and the preview. Reaching row 30 of
a layout no longer scrolls the form and the preview off the top — which is
also what used to make the card editor look broken, since its panel opened
below the fold.

The room list replaces the dropdown: all 21 rooms visible, current one
highlighted, one click to switch. The action bar sticks to the top.

**Autosave is on** and writes 1.5 seconds after you stop changing things. Turn
it off with the switch in the bar and the choice is remembered in that
browser. A save in flight blocks another from starting, and nothing is written
unless the room actually differs from the file.

**Revert goes back to the file as it was when you opened the room**, not to the
last autosave — so autosave can't strand you. Below 1280px the preview is
hidden and below 820px the columns stack.

### Editing a room

Everything in a room file is reachable from the rooms editor. The form covers
the scalars and the entity lists; six collapsible panels cover the rest:

| panel | what it edits |
| --- | --- |
| Media & remotes | `tv_entity`, `projector_entity`, `receiver_entity`, the `video` block, and `remotes` for a room with no screen picker |
| Music | `music_powers`, `music_player`, `zone_players` |
| Pool & water | the pumps, their names and heaters, `fountain_entities`, `water_actions` |
| Door / motion alert | `alert_sensors` and `confirm_sensor` — which sensors, and for each one its label, icon, opener, garage flag and guard |
| Gates | `gates` |
| Advanced | `sections`, `media_card`, and the raw `cards` slots |

Each panel is one subject. Picking the entities and configuring them used to
be split — the simple fields in an `ha-form` group, the lists of objects in a
panel below — which put the same subject in two places. The `ha-form` groups
that had a partner were folded into it, so Music, Pool & water, Media &
remotes and Door / motion alert are each a single place. Lights, Fans and
Climate stay in the form, having nothing to merge with.

Media was the one that got missed: you named the television in an `ha-form`
group on one side of the editor and configured the screen it actually is on
the other. Merging the two render blocks in 4.84 made that hard to ignore, so
the three plain devices moved into the panel beside the screens. The schema
itself is unchanged — the dashboard card editor has no panels, so it still
shows the Media group; the rooms editor filters it out and asks for the same
three fields itself.

In Door / motion alert each sensor is a collapsed row you open for its
details.

The preview loads the dashboard's Lovelace resources before it renders.
Those modules — button-card, mushroom, card-mod — are loaded by a dashboard,
not by Home Assistant, and the rooms editor on the sidebar is a panel, not a
dashboard. So `charro-room-card` was defined there (the integration injects
it on every page), built, and then failed on its inner `custom:button-card`,
which is why every preview said "Configuration error" while the same room
rendered correctly on a view — and why the only card that did draw was a core
`tile`. The panel now asks for the same resource list and loads it itself,
once, the first time a preview is about to render; a resource the page
already has is not injected again, so the editor placed as a card on a
dashboard does nothing extra.

An entity the room names and Home Assistant doesn't have — renamed, removed,
or a typo — is listed above the form, with the badge on the room's rail entry
so you can see which of twenty-one rooms is broken without opening each one.
Each line says where in the room it is in the editor's own words: the panel
and field for a plain one, the panel plus the screen, source, remote, gate or
sensor it belongs to for a list, and for a room with a saved layout the
column and row it sits in. The exact dotted path is on hover.

A `perform_action` is a service name, not an entity, so `script.toggle` and
`button.press` are no longer reported as missing entities — they never were
entities. A script called by its own name is still checked, since that one
can genuinely disappear.

The four columns resize. Drag the gutter between any two; double-click one to
put all four back. Widths are remembered per browser, and the tracks stay `fr`
so the workspace still reflows when the window changes size rather than
overflowing it. A column stops at its minimum rather than disappearing, and
whichever one you were squeezing simply stops giving ground.

The layout builder owns arrangement, and the per-light table covers name,
icon, render, dimming and counting for rooms that never take their layout over.

A hand-written card's `visibility` is translated into a `conditional` card when
it renders. Home Assistant applies `visibility` in its own card wrapper, which
a card instantiated directly never passes through — so a card with
`visibility` used to show regardless of its conditions.

### Pool, spa and their scripts

The `water` block draws the pumps you've already named in `pool_switch` and
`spa_switch` as a pair of tiles, then each heater — but only while its pump is
on, since a heater panel for a pump that's off is a dead control.

A Pentair has modes the switches can't express: "turn the spa on" is a script,
and "turn the whole thing off" is another. `water_actions` lists them, each
shown only while it's the one worth pressing:

```json
"water_actions": [
  { "name": "Turn Spa On", "icon": "mdi:hot-tub", "color": "light-green",
    "script": "script.pentair_spa_on",
    "when_off": "switch.charro_spa" },
  { "name": "Turn Pentair Off", "icon": "mdi:power-plug-off", "color": "red",
    "script": "script.pentair_all_off",
    "when_on": ["switch.charro_spa", "switch.charro_pool",
                "switch.charro_water_feature"] }
]
```

| key | what it does |
| --- | --- |
| `script` / `perform_action` | what a tap runs; `target` if it needs one |
| `when_off` | show while this entity is off |
| `when_on` | show while **any** of these is on |
| `name`, `icon`, `color` | as on any tile |

Both are `conditional` cards, so they appear and disappear live. An action with
neither `when_off` nor `when_on` is always shown. `pool_name` and `spa_name`
rename the pump tiles, and `pool_icon` and `spa_icon` change their glyphs.

The heater may be a `water_heater` or a `climate` entity, and the card asks for
whichever controls that domain has — a Pentair publishes `water_heater` with an
operation list, ScreenLogic on newer builds and Jandy, Hayward and a plain
thermostat publish `climate`. The chip's warming colour is read from
`hvac_action` when the heater reports one, and otherwise from how far the
current temperature still has to go. The pump may be a `switch`, a `fan` (a
variable-speed pump is a fan on some controllers) or an `input_boolean`.

Each piece is also a layout row, so none of it is stuck inside the block:

```json
{ "pump": "pool" }, { "pump": "spa" },
{ "heater": "pool" },
{ "water_action": "Turn Spa On" }
```

A pump shares the two-up run, so Pool and Spa pair; `"width": "full"` takes the
row. A heater and an action take the row to themselves. Switching a room to a
custom layout expands the `water` block into these, and unplaced ones show in
the tray under **Pool & water**. An action row is keyed by the action's `name`,
so renaming one in `water_actions` means renaming it in the layout too.

Fountains stay where they are — `fountain_entities` is a light group, so they
render with the lights and keep their own chip.

### Gates

A gate is a button, not a door — pressing it pulses a relay and there's nothing
to read back, so the tile's state line is the last time it was opened.

```json
"gates": [
  { "name": "East Gate", "icon": "mdi:gate-arrow-left",
    "press": "button.doorstation_1ccae3723d19_relay_1",
    "hold":  "script.open_gate_east" }
]
```

| key | what it does |
| --- | --- |
| `press` | what a tap runs. The service follows the domain — `button.press`, `script.turn_on`, `cover.open_cover` |
| `hold` | something else for a long press, when a script does more than pulse the relay |
| `state` | an open/closed sensor, if one exists — it becomes the tile's entity instead of the button |
| `confirm` | `true` asks "Open East Gate?" first; a string asks that instead |
| `name`, `icon` | as on any tile |

`confirm` is worth setting on anything facing the street — a gate has no undo,
and the tile is a tap away on a phone in a pocket.

Each gate is a layout row too, sharing the two-up run so a pair sits side by
side; `"width": "full"` takes the row. The rows appear in the tray under
**Gates**, and the **Gates** panel in the editor covers all of it.

### Alert sensors

Each sensor is sorted into a kind: garage (a cover), window, motion or door.
The device class decides when there is one; an Elk zone is a plain `sensor`
with none, so its id and name are read instead ("Theater Motion", "Hall PIR").

The pop-up's far-left marker follows the kind:

- **Doors and windows:** a grey shut door while all are closed, red (and a
  window glyph if only windows are open) the moment one isn't. A room with no
  door or window sensors gets no marker at all.
- **Motion:** nothing while it's still, and a red motion marker while
  something is moving. Click it for the sensor.

The tile's corner badge uses the same kinds, one badge per kind.

An `alert_sensors` entry is an id, or an object carrying what the door needs:

```json
"alert_sensors": [
  { "entity": "cover.ratgdo32_2b68b8_door",
    "label": "Door 3",
    "toggle_button": "button.ratgdo32_2b68b8_toggle_door" }
]
```

`label`, `icon`, `toggle_button`, `vehicle_entity` and `alert_mode` all pass
through to the card, and the room's `confirm_sensor` is inherited unless the
entry sets its own. A `toggle_button` is what makes the icon operate the door
rather than just report on it.

Each sensor is also a layout row of its own:

```json
{ "sensor": "cover.ratgdo32_2b68b8_door" },
{ "entity": "light.ratgdo32_2b68b8_light", "name": "Overhead 3" }
```

It shares the two-up run like a light, so a door pairs with the opener light on
the same ratgdo; `"width": "full"` takes the row. Switching a room to a custom
layout expands the `security` block into these automatically, and unplaced ones
show in the tray under **Door / motion**. The row carries a label field and a
picker for the button that opens it, so none of this needs a hand-written
`custom:charro-security-card`.

### Gaps

Tiles fill a two-column grid in order, so a room with an odd number of them
leaves whichever tile happens to land last sitting alone. **+ Gap** drops an
empty cell into the run: the tile after it moves to the other column, or down
to the next row, and nothing is drawn where the gap is.

A gap is `{ "gap": true }` in the layout, and behaves like any other row — drag
it where you want the space, hide it, delete it. It's half-width by definition;
two in a row skip a whole line.

### Adding a card

**+ Card** in the layout builder opens a panel with two ways in: a dropdown of
every card this install actually has — the core Home Assistant ones, then your
installed cards grouped by vendor, read from `window.customCards` so it can't
go stale — and an editor underneath. Pick a type to seed a starting config, or
paste one you already have.

The editor is HA's own `ha-yaml-editor`, so it takes YAML or JSON and tells you
when the syntax is wrong rather than failing on save. If a future frontend stops
registering it, the panel falls back to a JSON textarea.

What lands is an ordinary `{ "card": … }` layout row: draggable, hideable, and
droppable into a column like anything else. The pencil on an existing card row
reopens the same panel.

A card takes the whole row by default; `"width": "half"` puts it into the
two-up run with the lights instead. The arrows button on a card row toggles it.

For a door you don't need a card at all — see **Alert sensors** below.

This replaces `cards.<slot>` as the place to put one-offs. The old slots still
work and still render — switching a room to a custom layout materializes them
into rows — but there's no longer a reason to hand-edit that blob.

### Pop-up width

Width follows the content rather than the monitor. The panel measures the
widest run of side-by-side groups in the body and sizes to that:

| columns | width |
|---|---|
| 1 (no groups) | 680px |
| 2 | 1040px |
| 3 or more | 1320px |

A group's `span` counts toward the total, so one `span: 2` next to a plain
group is three columns' worth. Each width is capped against the viewport
(92 / 88 / 82vw as the screen grows) so the widest never reaches the edges,
and below 870px it's a full-width bottom sheet as before.

The point is that a single column of tiles stretched across 1300px reads worse
than the same column at 680px — extra width is only worth taking when there are
columns to put in it. So to get a wider panel, give the room groups.

`popup_width` overrides all of it — a number is pixels, a string is used as
given (`"64rem"`, `"min(1500px, 80vw)"`). The viewport cap still applies.

The pop-up is drawn by the card itself into the `home-assistant` shadow root —
inside HA's own gesture layer, so lights and sliders in it respond to taps —
keyed on the
room's hash, so the browser back button closes it and nothing in the grid can
clip it. It does not need Bubble Card. Only the first card to claim a hash
owns it, so a room appearing on two views still opens one panel.

### The tile

Room name with a centred row of chips — lights, landscape, ceiling fans,
bathroom fans, fountain, thermostat, music — each shown only when that room has
one. Red door/garage indicator top right. Tap opens the Bubble Card pop-up.

```yaml
type: custom:charro-room-card
room_name: Master
room_icon: mdi:chess-king
climate_entity: climate.master_bed
light_entities: [light.master_cans, light.master_rope_light]
fan_entities: [light.master_fan]
bath_fan_entities: [light.master_bath_shower_fans]
music_powers:
  - switch.rti_ad_8x_amp1_master_bath_power
  - switch.rti_ad_8x_amp1_master_patio_power
alert_sensors: [sensor.elkm1_master_bedroom]
```

| Option | Description |
|---|---|
| `room_name` | **Required.** The title |
| `room_icon` | Icon left of the name. Green when any light is on |
| `tile_size` | `half` (default) or `full` — how wide the tile sits on the rooms view. A `grid_options` on the card in the view overrides it |
| `popup_hash` | Bubble Card hash. Blank derives it (`Garage East` → `#garage-east`) |
| `light_entities` | Lightbulb chip with an on-count |
| `landscape_entities` | Palm-tree chip, kept out of the lights count |
| `shade_entities` | Blinds chip counting what is down, kept out of the lights count. Wired as switches, lights or covers; a cover gets open/close and a position slider |
| `fan_entities` | Ceiling-fan chip with an on-count |
| `bath_fan_entities` | Plain fan chip with an on-count |
| `fountain_entity` | Fountain chip, taps to toggle |
| `climate_entity` | Always shown — grey off, red heat, blue cool, purple heat/cool |
| `music_powers` | Music chip showing how many zones are on. Hidden when all off |
| `music_player` | Opened by holding the music chip. Blank uses `media_player` |
| `alert_sensors` | Sensors/covers that light the red indicator |
| `confirm_sensor` | Only alert when this is also open |

### Hover tooltips

Rest the mouse on anything in a room for a moment and it says what the card
has no room for:

| Hover over | The tip says |
|---|---|
| A chip on the tile or in the pop-up header | The chip's sentence (which lights are on, what is unlocked), the entity behind it with its state and how long it has been that way, and what a tap and a hold do |
| A borrowed value | Where it came from — holding the music chip opens `media_player.theatre`, borrowed from the room's media player |
| A source chip on the screens | Why it is lit (`media_player.vsx_lx305 reports SAT`, and whether the receiver was borrowed), or why it can never light (`No live input set`) |
| On, once pressed | What it is waiting for: `Sent — waiting for switch.theatre_projector to report on` |
| A light row | Its entity and level, and Tap / Drag sideways / Hold |
| A zone or the irrigation tile | Next run, today's total, suspended, and that "Can't reach Hydrawise" is about Home Assistant's poll, not the controller |
| Any tile, button or remote button inside a pop-up | Its entity and state, and the service a tap sends (`volume up · media_player.vsx_lx305`) |

Mouse only. A phone has no hover and press-and-hold is already each chip's
hold action, so touch works exactly as before.

**Cost.** One listener for the whole page. Moving the mouse walks the element
it is over and nothing else; the words are built only after the pointer has
rested, from the state Home Assistant has already sent — no subscriptions, no
history reads. A tip that is showing rereads itself once a second, so
"changed 2 min ago" stays true; with no tip showing there is no timer.

**Settings.** Charro Config → Settings → Tooltips: on or off, and the delay
(0.15 s, 0.4 s by default, 0.8 s or 1.5 s). Off gives you the browser's plain
tooltips back. Saved as `tooltips: false` and `tooltip_delay` in the house
settings file; like every house setting, other open pages pick it up on their
next load.

## `charro-security-card`

Red when the zone is Violated (or a cover isn't closed), green when a vehicle is
detected, white otherwise — all evaluated in the browser, so no white-to-red
flash on load. Subtitle shows state and how long it's been that way.

```yaml
type: custom:charro-security-card
entity: cover.ratgdo32disco_2c5a00_door
label: Garage West 3
icon: mdi:garage
toggle_button: button.ratgdo32disco_2c5a00_toggle_door
vehicle_entity: binary_sensor.ratgdo32disco_2c5a00_vehicle_detected
```

| Option | Description |
|---|---|
| `entity` | **Required.** Elk sensor, binary sensor or cover |
| `label` | Blank uses the friendly name |
| `icon` | Defaults to `mdi:garage` for covers, `mdi:shield-check` otherwise |
| `toggle_button` | Set for garage doors — tapping the round icon fires it |
| `vehicle_entity` | Green when a car is in the bay |
| `alert_mode` | `violated` or `open`. Blank picks from the entity domain |

## `charro-zone-card`

One line per RTI zone: power, source toggle, name, volume down / level / up.
Hold the volume buttons to repeat.

```yaml
type: custom:charro-zone-card
entity: switch.rti_ad_8x_amp2_saloon_bar_power
zone_name: Saloon Bar
source_entity: select.rti_ad_8x_amp2_saloon_bar_source
volume_entity: number.rti_ad_8x_amp2_saloon_bar_volume
```

| Option | Description |
|---|---|
| `entity` | **Required.** Zone power switch |
| `zone_name` | **Required.** Label |
| `source_entity` | Source select — tapping flips between 1 and 2 |
| `volume_entity` | Volume number |
| `volume_step` | How far one tap moves it. Default 1 |

## `charro-all-off-card`

Border goes green when any listed zone is on, red when all are off. Subtitle
counts what's on.

```yaml
type: custom:charro-all-off-card
label: All Zones Off — Both Amps
service: script.all_zones_off
entities:
  - switch.rti_ad_8x_amp1_lanai_power
  - switch.rti_ad_8x_amp2_kitchen_power
```

| Option | Description |
|---|---|
| `entities` | **Required.** Zone power switches to count |
| `label` | Title |
| `service` | Default `script.all_zones_off` |
| `confirm` | `false` to fire without asking |
| `confirm_text` | Custom confirmation wording |

## `charro-irrigation-card`

A Hunter Hydrawise controller as a tile and a pop-up. Add the card and pick
nothing: the controller and every zone are found through the entity registry,
from the Hydrawise integration's own entities. A zone added in the Hydrawise
app turns up on its own.

The **tile** shows what is running and how long it has left, or else the next
scheduled run, with chips for zones running, zones suspended and today's
watering time. It goes red when Home Assistant can't reach the Hydrawise cloud
- which is what the integration's connectivity sensor reports. The controller
itself can be watering perfectly well while it is red.

Tap it for the **pop-up**: a summary, then every zone as a coloured tile with
its number, what it is doing and when it next waters. Tap a zone for its own
screen:

| | |
| --- | --- |
| **Start** | at the zone's default time, as set in Hydrawise |
| **5 - 60 min**, or type a number | run for that long (up to 1440) |
| **Stop** | while it is running |
| **1 day - 1 month**, or a date | suspend automatic watering until then |
| **Resume** | while it is suspended |

The **Watering** tab is the week: a bar per day, the total and which seven
days it covers, and for the day you pick each zone's minutes and the runs Home
Assistant saw. The two are labelled differently because they are different:

- **Daily totals are exact.** Each zone's "daily active watering time" is
  Hydrawise's own record since local midnight, and the card takes each day's
  highest value from history.
- **Runs are approximate.** They can only come from the watering sensor,
  which the integration checks every five minutes, so a shorter run can be
  missing and the times are rounded to a check.

With 14 days of history the week is compared with the one before. The
recorder keeps 10 days unless told otherwise, and the tab says so rather than
comparing against a half-purged week. Opening the tab reads two weeks of the
daily counters (hundreds of rows); a day's runs are read only when that day
is picked, since the watering sensors are where the bulk of the history is.

The editor sets a title, an icon, which controller (only asked when there is
more than one), the pop-up's address (`#irrigation` by default), and for each
zone whether it shows, what it is called and what colour it is. Colours
default to a soft set close to the app's, by zone number.

If the card reads "Can't reach Hydrawise" for twenty minutes in every thirty,
check Home Assistant's log for `API key not valid`. The integration signs in
with a username, a password and an API key; it uses the API key only when
its main allowance runs out, so a stale key shows up as exactly that rhythm.
Generate a new key in the Hydrawise web app and give it to the integration.

What it cannot show, because Home Assistant does not get it from Hydrawise:
**programs** (watering days, start times, each zone's minutes) and any
schedule beyond each zone's next run.

The Hydrawise integration polls the cloud every five minutes and does not
refresh after a command. So a command shows on the zone at once ("Starting...")
and the card asks Home Assistant for one refresh four seconds later - one
extra cloud poll per press, coalesced if you press several in a row. A
command Hydrawise refuses says so on the zone, and the zone stops claiming
to have started.

## `charro-lights-card`

One room per card. Every row is the same height whether the light is on, off,
dimmable or a relay, because the brightness control is a fill bar inside the
row rather than a slider underneath it. Drag across a lit dimmable row to set
brightness, tap anywhere to toggle, hold for more-info.

```yaml
type: custom:charro-lights-card
title: Kitchen
icon: mdi:chef-hat
filter_entity: input_select.light_filter
entities:
  - light.kitchen_island
  - entity: light.kitchen_area
    name: Cans
    icon: mdi:light-recessed
    dim: false
```

| Option | Description |
|---|---|
| `entities` | **Required.** Entity ids, or objects with `entity` plus any of `name`, `icon`, `dim`, `fountain` |
| `title` | Room name in the header. Blank hides the header |
| `icon` | Icon beside the title |
| `filter_entity` | An `input_select` driving which rows show — see below |
| `row_height` | Row height in px. Default 46 |
| `keep_empty` | `true` to keep the card visible when the filter hides every row |

Per-light keys:

| Key | Description |
|---|---|
| `dim` | `false` for a Lutron relay or wall switch. Home Assistant reports brightness support for those, which is wrong, so it has to be stated |
| `fountain` | Forces in or out of the Fountains filter. Blank guesses from the name |
| `name` / `icon` | Override the entity's own |
| `render` | `mushroom` (default), `tile`, or `hue` — which card draws this light |

The filter entity's state selects the rows:

| Option | Shows |
|---|---|
| `All` | everything |
| `On` | only what's currently on |
| `Lutron` | entities with a `homeworks_address` attribute |
| `Other` | everything else — Hue, Pentair, ratgdo |
| `Fountains` | water features |

Lutron and Other are read live from the entity, so new Lutron loads sort
themselves. A card whose rows are all filtered out hides itself, so the grid
closes up instead of leaving an empty header.

Fountain rows go blue when on; everything else goes amber.

## `charro-color-light-card`

One light on one line: the bulb (tap to toggle), its name and state, and up to
three buttons — **brightness**, **white** (warm to cool) and **colour** (hue).
Tap one and its slider takes the name's place; tap it again to go back. Each
button appears only when the light supports it, so a plain dimmer gets just
brightness.

Tap the name for the **details pop-up**: power, all three sliders, nine colour
swatches plus a free colour picker, and **Scenes** and **Effects** dropdowns
(colorloop, candle, fireplace… with one-shot effects like blink left out, and **Stop effect** at the top). The state line leaves the effect out: Zigbee2MQTT never reports one ending, so it would show the last one sent forever.

```yaml
type: custom:charro-color-light-card
entity: light.javon_lamps_2
```

In a room's layout builder, set a light's **How this light is drawn** to
**Colour**. It's also under Charro in the card library.

**Zigbee2MQTT scenes:** Zigbee2MQTT publishes the scenes stored on a device or
group to Home Assistant as `scene.*` entities on that device, and the card
lists every scene on the light's device. A Zigbee2MQTT group is a device of
its own, so a group light shows the group's scenes. If none appear, check
the scene exists in Zigbee2MQTT (Groups or Devices → Scene) and that Home
Assistant discovery is on there.

## `charro-music-assistant-card`

Music Assistant's own web app inside the dashboard. It talks straight to the
Music Assistant server, so browsing, search and the queue are as quick as
the app itself.

```yaml
type: custom:charro-music-assistant-card
```

For an admin it opens the **Music Assistant add-on** straight through Home
Assistant, the way the sidebar does: no second login, and nothing for a
proxy to refuse to frame. Home Assistant only lets admins open add-ons, so
everyone else gets the **address**, set once for the house in **Charro
Config → Settings → Music Assistant** (a card can still name its own).
**Show** picks Automatic, the add-on, or the address, house-wide or per
card. Options, all in the card editor:
**Title**, **Icon**, **Height** (blank 640px; `80vh` works) and **Show the
title bar**, which holds reload and open-in-a-tab.

The address has to be **https**: a browser won't show a plain-http page
inside an https dashboard. If the card stays blank, the server is refusing
to be framed (an `X-Frame-Options` or `frame-ancestors` header on the proxy)
— the open-in-a-tab button still works.

## `charro-vehicle-card`

A car at a glance: its name and where it is, the car itself, and a
charge bar with the target charge marked. A plug on the bar means plugged
in; a bolt means charging, with the stretch up to the target loading and
the power and time left beside the percentage. Range on the right. The
odometer sits under the bar (in the pop-up, at the bottom).

**Chips**, on the card and in its pop-up, like a room's — each only when
there's something to say: plugged in / charging, unlocked, a door open, a
window open, the alarm armed, remote start or climate running, and a
Tesla's sentry, trunk and frunk.

**Where it is** reads Home, the zone it's in, or away from every zone a
street address. Home Assistant has no reverse geocoding, so the address is
asked of OpenStreetMap from your browser — that sends it the car's
position. Each spot is asked once and remembered; **Don't look up street
addresses** keeps it to "Away". In the pop-up, tap the location for a map.

```yaml
type: custom:charro-vehicle-card
```

Pick the car's **device** in the editor and the card finds its entities
from it. **Make** tells it how: Automatic reads the device's integration —
**Ford** for FordPass (`<vin>_soc`, `_elveh`, `_elvehplug`, …), **Tesla** for
Tesla Fleet, Teslemetry or Tessie (by translation key, so a renamed entity
is still found). Every one can be swapped under **Entities**. **Picture of
the car** takes a web address (a transparent PNG looks best); blank draws a
plain car in **Colour of the
drawn car**. It only redraws when one of the car's own entities changes.

**Tap it** for the details pop-up: the charge bar with range, then each
reading the car has — doors (Open, Unlocked or Locked, as one reading),
windows (Open or Closed), trunk / frunk, alarm or sentry, cabin and
outside temperature, 12V battery, odometer, remote start — the four tires
with a low one in red (in psi, or kPa or bar as set), and when the car was last heard from.

Under that, **controls** for whatever the car offers: lock / unlock,
charging on/off, sentry, trunk and frunk, honk & flash and refresh, then
**Charge to** as a dropdown. Unlocking, opening and honking take a second
tap within four seconds. A Tesla's refresh wakes the car, which counts
against its Fleet API allowance.

Last, **Climate**: Start / Stop (a Ford's remote start, which asks first
since it starts the car; a Tesla's climate), a **− 21.5° +** stepper (the
Ford's remote-start temperature, or the Tesla's set point), and toggles for
the heated wheel, windshield and rear defrost, and each seat — a seat taps
through its settings (Heat lo, Heat hi, Cool…) and round to off.

**In a room:** the room editor has a **Vehicles** panel — **+ Car**, pick the
car from the FordPass and Tesla devices it finds, and optionally a name,
picture, colour and make. As many cars as you like; they appear in the
pop-up's **Vehicles** section, two to a row, and a custom layout can drag
Vehicles in from Available.

## Pausing a person's access

**Charro Config → People** lists everyone who can sign in, with the devices
each one owns, and below that their notification settings — what used to
be the Notifications tab. Set a person's access to:

- **Paused** — their dashboards show an "Access paused" screen (the wording
  is set at the top of the tab);
- **Hidden** — their dashboards show nothing at all;
- **Normal** — everything back as it was.

Nobody is signed out, it applies to open dashboards at once, and it lasts
until you set them back. Paused and Hidden both also move the person into
Home Assistant's own **read-only** group, so they can't change anything from
anywhere — a card, an entity pop-up, Settings, the app or a voice
assistant; their own group is kept and given back on Normal. Admins and the
owner can't be paused. The screen covers dashboards; Home Assistant's own
pages (History, Map) stay readable, but read-only.

## `charro-rooms-editor`

With the integration installed this is already on the sidebar as **Rooms** —
admin only, full width, nothing to place. The card below is the same editor,
for putting it on a dashboard instead.

Edit the room files in place — entity pickers, icon pickers, per-light
overrides, and a live preview of the tile beside the form.

Give it a `type: panel` view of its own — it lays out in three columns
(settings, the per-light table, a live preview) and wants the width.

```yaml
type: panel
title: Config
path: config
cards:
  - type: custom:charro-rooms-editor
    title: Rooms
```

| Option | Description |
|---|---|
| `rooms` | Pin the list to these keys. Leave it out and the card finds them |
| `title` | Shown beside the room picker |

### Finding the rooms

The integration lists the folder over the websocket, so every room file shows
up — including one that is on disk but not on any dashboard yet. The editor
also scans your dashboards for `room:` keys already in use and merges the two,
which costs nothing and catches a room whose file has gone missing.

Three columns: the room's settings, the per-light table, and a live preview.
**Open / new** takes a room key and opens that file if it exists, otherwise
starts a blank room — so it can't overwrite one by accident. **Expand all**
opens every settings section at once; they start collapsed to keep that column
narrow.

The middle column is the layout builder. While a room is automatic it shows
what that means and offers to take it over; once it has a `layout` every item
becomes a draggable row — reorder them, drag one under a different heading,
drag into **Hidden** to park it. Entity rows carry their name, icon, how they're drawn, the dims toggle and
half/full width inline, so the old flat table is only there for automatic
rooms.

Adding or removing a light in the form keeps a custom layout in step: a new
light appears in **Available** rather than landing silently at the end, and a
removed one disappears from everywhere.

**Available** is everything the room owns but hasn't placed — loose lights
grouped by which list they came from, plus any block not in use. It's derived
rather than stored, so dragging one out (or clicking +) creates the item; the
tray just stops showing it. Place everything and the tray says so.

Headings, blocks and raw cards carry an × to remove them outright; a removed
block is offered again by **+ Block**. Lights only hide, since the entity
lists decide which exist — the eye parks one in **Hidden**, and the
arrows button gives an item the full row instead of sharing it.

The preview switches between **Tile** — the chip card as it appears on the
rooms view — and **Pop-up**, which renders the full body the room would show
when opened. Choosing Pop-up widens that column and narrows the other two.

### Saving

A browser cannot write to `/config`, so Save takes the best route it can find
and tells you which one in the footer under the form.

**The integration.** Nothing to set up — `charro/save_room` writes
`/config/charro_rooms/<key>.json`. The command is admin-only; the room key has
to match `^[a-z0-9][a-z0-9_-]*$`, so it can't name a file outside that folder;
and the file is written to a temp name and moved into place, so a reader never
sees half of one. Saving also drops the copy the cards on this page are
holding, so the next one to ask gets the new version.

**Copy JSON.** No way to write from here: the button puts the finished file on
your clipboard and names the path to paste it into.

Whichever route ran, the other cards pick the change up on a hard refresh.

Autosave is on unless you turn it off, and the checkbox is remembered per
browser. It waits 1.5s after the last keystroke, so typing a name is one write
rather than one per character.

---

### The room icon's colour

The icon at the top left of the tile and pop-up takes the colour of the lit
chip with the highest **Room icon priority** (a field on every chip in
Chips, house-wide or per room). Lights and Landscape ship at 1, which is the
old "amber when a light is on". Give Projector a 2 and the Theatre's icon
goes violet while it's playing, lights up or not. A priority of 0 never
colours the icon.

### Scenes

The palette button on a room's pop-up saves the room as a scene and applies
it. When saving, each group (lights, fans, climate, music, screens) has a
box that ticks all of it and an arrow that opens the list, so you can choose
light by light what the scene controls ("Lights (1 of 2)"). **Update** reopens
with exactly the lights the scene was saved with.

A room's **Scenes** panel in the editor (`scene_skip`) lists what no scene may
ever touch. Those are never saved into a scene, and are left alone when an
older scene that includes them is applied.

## Changing how the cards look

`dist/templates/*.json` hold the full button-card templates — padding, grids,
chip sizes, colours. They're fetched with `cache: "no-store"`, so a hard refresh
picks up edits. No restart.

HACS replaces them on update. To keep your own version, copy one to
`/config/www/cards/` and point the card at it:

```yaml
type: custom:charro-room-card
template_url: /local/cards/room-card.json
```

Landmarks in `room-card.json`:

- `styles.card` — padding, radius, `min-height`
- `styles.grid` — the `"i n alert" / "chips chips chips"` layout and row heights
- `styles.name` — font size by name length
- `custom_fields.chips.card.styles.grid` — the flex chip row (`gap`, centring)
- `custom_fields.chips.card.styles.custom_fields.<chip>` — chip visibility
- `custom_fields.chips.card.custom_fields.<chip>` — a chip's icon, count, colours
- `custom_fields.alert` — the red door indicator

Break the JSON and the card shows a red error instead of failing silently.

## Notifications on iOS and Android

A notification person can carry several devices — a phone and a tablet,
say — and every one gets their notifications, at that person's levels and
quiet hours. **Signs in as** ties the person to their Home Assistant login.
A row saved before this (one `service` on the person) still works as that
one device.

Each device says which platform it runs, and the payload is written in that
device's own spelling. The shared half is `tag`,
`group`, `notification_icon` and `color`. The rest is not shared, and the wrong
spelling is not an error — it is a notification that arrives without its
urgency, its camera frame, or the thing it was supposed to open when tapped:

| | iOS | Android |
| --- | --- | --- |
| urgency | `push.interruption-level` | `channel` + `importance` |
| what a tap opens | `url` | `clickAction` |
| the camera | `entity_id`, lazy-loaded | `image`, via the camera proxy |
| second line | `subtitle` | `subject` |
| critical volume | `push.sound.volume` | — not a thing on Android |

A row with no platform set is iOS, so an install that has never been asked
behaves exactly as it did.

On Android, urgency belongs to a notification channel rather than to each
notification, so each category gets a channel of its own and Critical gets one
called **Charro critical**. No payload key can make Android ignore Do Not
Disturb — the channel is the mechanism — so that one channel has to be allowed
through by hand, once, in Android's notification settings for the Home
Assistant app. `importance` only takes effect the first time a channel appears,
which is why the split matters more than the value.

## Checks and tests

    python tools/check.py

That is the whole thing: it parses the bundle (as .mjs, since `node --check`
exits 0 on a syntax error in a .js file), proves every method and bare call
resolves, validates the templates, verifies `dist/` and the integration's
`frontend/` copy match, and then runs every test suite beside it. Suites are
discovered, not listed - a `tools/test-*.js` or `tools/test_*.py` file is a
suite by virtue of existing - and a failing one fails the run, prints its
failing lines, and blocks `tools/release.py`. CI runs the same command.

The suites load the real bundle through `tools/harness.js`, which stands up
enough of a DOM for it to finish loading and then exports the actual
functions, so a test calls `roomChips()` rather than a copy of it pasted into
the test. `tools/test-chip-agree.js` goes further and evaluates the real
button-card expressions out of `room-card.json`, so the tile and the pop-up
header are compared against each other rather than against anybody's
assumption about either. `tools/sink.js` is a room with one of everything,
shared by the suites that need one.

`tools/test-coverage.js` is the "did a new thing reach every list" check.
Adding something fails it until every list that should offer it does:

- **Elements:** every element the bundle defines must be either a card,
  declared with `defCard(tag, Class, { name, description, inRoom })`, or listed
  in `INTERNAL_TAGS` with the reason it isn't. A card's own `-editor` needs
  neither.
- **Cards:** every card is in Home Assistant's Add card list exactly once.
  That list is built from `defCard`, so nothing is hand-kept. Every `inRoom`
  card, and only those, is in the room editor's card library, under Charro.
- **Sections:** every pop-up section has a name in the layout builder, draws
  something for a room that has one, and is offered under Available until it's
  placed.
- **Panels:** every editor panel has its "This room has no…" button and its
  open flag, and the sink room uses it.
- **Chips:** every chip has a row in the Chips panels.

It found two real bugs on its first run: a remote with a missing template took
the whole media block down instead of saying so (5.118.0), and the All lights
block drew nothing in a custom layout (5.119.0).

`tools/test_notify.py` lifts the payload builders out of `__init__.py` with
`ast` and runs them, since `homeassistant` is not importable outside Home
Assistant.

## Notes

- `triggers_update` is computed from the entities you set, so a card only
  redraws for its own state changes.
- `security-card.json` and `garage-card.json` are the same tile; the garage one
  swaps the icon's tap action for `button.press`.

### Pasting a config from Claude

**Charro Config → Paste** takes a block like this and puts each piece where it belongs:

```json
{ "charro": "paste", "room": "master",
  "set": { "receiver_entity": "media_player.denon", "video/displays/0/wake_hub": null },
  "remove": ["tv_entity"] }
```

- `room` names the room; `"to": "house"` (or `chips`, `remotes`, `notify`) targets a house-wide file instead.
- Each key in `set` replaces that whole block. A path with slashes reaches inside one (`video/sources/Dish/input`); numbers are list positions.
- `null` in `set`, or a path in `remove`, takes it out. A list of blocks does several at once.
- You see every add, replace and remove (with the old value) before **Apply** saves anything, and the room's history keeps the version before.

### Waking a screen over the network

In **Media & remotes**, each screen has **Wake over the network (MAC)**. **Find** fills it in from the device registry or from your router's device trackers (UniFi reports them).

- Charro sends the wake packet itself (`charro.wake_screen`), so the Wake on LAN integration doesn't need setting up.
- For an LG (webOS) or Samsung screen with a MAC, `media_player.turn_on` then works from anywhere in Home Assistant - no "turn on" automation needed.
- A Harmony hub set under it becomes the fallback: if the screen is still off 8 seconds after the packet, Charro sends the hub command.
- The TV has to be left listening: LG **Turn on via Wi-Fi** and **Quick Start+**, Samsung **Power On with Mobile**.


### Media & remotes, laid out

Top to bottom: **Receiver** (one field - it's also where the live source is read from) and its switches, then **Screens**, then **Sources**. Each screen folds into **Turning it on** (MAC, Harmony fallback), **Sound** and **More**; each source into **Remote & player** and **More**. A dot on a fold means something in it is set. Everything an unusual room needs - reading the source from a matrix, Basic TV only, when the remotes show, remotes outside the picker - is under **More settings** at the bottom. **Receiver** is one fold: a dropdown of the receivers Home Assistant has, its switches, and **Swap the receiver** inside it; picking a different one shows each input the sources use next to the new receiver's list (guessed, changeable) and swaps the room over when you press **Switch**.

### TV Audio shows the TV's remote

In the **Receiver** fold, **Receiver remote** can be Off, Everyone or **Admins only** (the setup menu stays away from everyone else). **TV Audio shows the TV's remote**: when the receiver is on its TV-audio input (the TV playing its own apps through eARC), the card shows the TV's own remote. It matches the room's view-only source (the TV's apps) to that input, making one if the room has none.

### Music mode

When the receiver is on a music input - AirPlay shows as **NET** on a Denon, plus HEOS, Bluetooth, Spotify and the like - the room shows **Music** instead of a source: a ♪ Music chip on the tile (the song on hover), and in the pop-up what's playing, play/pause/skip and the receiver's volume, with the TV left off. Which inputs count and what it's called are in **Receiver → Music**.

### TV app sources

A source can **open an app on the TV** (Media & remotes → the source → *Opens an app on the TV*). Picking it sets the receiver's input as usual (TV Audio, filled in for you), turns the TV on if it isn't, and opens the app. Several sources can share TV Audio - the TV's own apps and YouTube TV, say - and the TV's current app decides which one is lit.

### The Charro remote

**Media & remotes → More settings → Remote: Charro remote.** One remote for every device, built for a phone: power, input, home and menu; a big **D-pad** or a **swipe pad** (the button at its corner switches, remembered per phone); back, info, guide; playback; **volume** (to the receiver when there is one) and **channel** rockers; the **number pad** folded until you open it. Buttons a device can't do aren't drawn. It talks to an LG (webOS), Android TV boxes (SuperBox), anything on a Harmony hub (Dish - keeping the commands its old template used), an Xbox (Harmony, or the network when switched) and an Apple TV. Nothing redraws when you press a button.

### Charro remote layouts

**Charro Config → Remotes → Charro remote** has a layout per kind of device (LG webOS, Android TV, Harmony, Xbox, Apple TV). Drag buttons between rows, or from **Available** onto a row or **New row** (or tap one to add it to the end); × takes one off. **+ Your own button** adds a button with a name, an icon and any actions. For Harmony, each device can have its own command per button, picked from the hub's own list. A live preview sits underneath; **Save** writes it to the house settings.

### House-wide defaults

**Charro Config → Settings → Defaults for every room**: **Light cards** (Mushroom, Tile, Hue-style or Colour) and **TV remotes** (Classic or Charro) for the whole house. A light or room set to **House default** follows them; one with its own choice keeps it.

### Widget slots (Home Assistant app widgets)

Charro can feed the Home Assistant iPhone app's **Custom** widget. `_widgets.json` holds sets (Dad, Javon, House) of up to 20 slots; each slot becomes one entity:

- an **info** slot is `sensor.charro_<set>_<slot>`, its state a line of text from a template ("Dish · -32 dB"), with its icon;
- a **control** slot is `switch.charro_<set>_<slot>`: on or off with its target, and a tap toggles that target (a garage opens and closes, a scene runs) or runs the slot's own actions.

On each phone, once: add a Custom widget and pick the set's slots. Everything about a slot after that - its words, icon and what a tap does - is changed in Charro and reaches every phone. A slot marked **push** asks the set's people's iPhones to refresh their widgets when it changes (the app's silent `update_widgets` command, at most once a minute per set; iOS allows roughly 40-70 a day).

**Charro Config → Widgets** builds them: **+ Set** (Dad, Javon, House), tick whose iPhones it refreshes, then **+ Slot**. An info slot shows *an entity's state*, *a room's summary* (TV and source, lights on, what's open) or *your own template*, with a live preview rendered by Home Assistant. A control slot toggles an entity (a garage, a light, a scene) or runs any actions. Save makes, changes or removes the entities.
