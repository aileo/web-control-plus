# Web Control Plus

A browser-based control panel for LEGO Bluetooth hubs. Drive motors, watch
sensors, and arrange your own controls on a LEGO-style board.

V1 was built by hand. V2 changes are human-initiated, with heavy AI support.

**[Open Web Control Plus](https://aileo.github.io/web-control-plus/)**

## What you need

- A compatible LEGO Boost, Powered Up, Control+, WeDo, or DUPLO hub and devices.
  Support varies by model and firmware; not every device is supported.
- Bluetooth and a browser with Web Bluetooth support, such as a supported
  Chrome or Edge installation. Safari and Firefox do not support Web Bluetooth.
- An HTTPS page, or localhost when running the app yourself.

The Technic Move Hub 88019 requires encrypted Bluetooth pairing and is not
currently supported. Pairing it in the operating system does not resolve this.

## Get started

1. Turn on your hub and select **Connect hub** in the header or help tile.
2. Choose the hub in the browser's Bluetooth dialog. Pairing through your
   operating system alone does not connect it to the app.
3. The newly connected hub's menu opens automatically. Select a connected
   motor or sensor. Reopen it using the hub's header button or the latest
   online hub shortcut in step two of the help tile.
4. Choose a control preview, then a tile size. The tile appears in the first
   available space on the board.

Hub colors help identify which controls belong together. Hub menus show battery
and connection status, connected devices, and disconnect/shutdown actions.
Hover or focus an action icon to read its tooltip.
Use **Enter fullscreen** in the header to expand the entire app, including
hub controls and dialogs. Select **Exit fullscreen** or press Escape to return.

## Make the board yours

Use the board tabs to add or switch boards. The selected tab's gear lets you
rename the board, choose a tab color, or remove it. Each board has its own
layout and shortcuts, while connected hubs are shared. Removing a
populated board requires confirmation and stops its motor controls and programs. The
red **Stop all** button is always available in the footer and acts
immediately, without confirmation.

**Save project** and **Open project** keep named snapshots in this browser,
including all board tabs, preset colors, layouts, controls, and programs. Saved projects
can be opened offline; live hardware state is not saved.

Switching boards releases momentary inputs; fixed-speed motors keep running.
The motor icon on a tab indicates a motor was commanded to run, not verified
physical motion. It clears on a confirmed stop or disconnect.

The header's **Download saved project** icon exports the active project's last
saved version as a `.wcp.json` file. Save first to include any unsaved edits.
The file uses the saved project's name and includes all boards, the selected
tab, controls, programs, and saved hardware inventory—not live connection or motor state.

Use **Import project** above the local saves in the Open Project dialog.
Import validates the `.wcp.json` file, then opens and saves it in this browser
under the name in the file. It asks before replacing a same-name save or
discarding unsaved changes. Opening or importing does not connect hardware.

The board has 10 by 6 studs and grows or shrinks to fit the available screen
space, including fullscreen, without stretching its round studs. Tiles touch
edge-to-edge. The initial 3 by 3 **How it works** tile includes Connect hub in
step one and a shortcut to your newest online hub in step two, plus More help
and Dismiss tile buttons. Dismiss it to free its nine studs.
Tick **Do not show again** to remember that preference between sessions;
without the tick, help returns when you refresh.

The background is a mosaic of pale, colored LEGO plates. It stays the same
while you build and changes when you refresh; controls can cross plate edges.

Drag a control tile's move or resize handle with a mouse or touch to arrange it.
Occupied spaces and positions outside the board cannot be used.

Use the **gear** to rename a tile, change its behavior, or remove it.
To use a different physical device, remove the tile and create a new one
from that device's hub menu.

**More help**, or **Help** in the footer, opens an illustrated English or French
guide in a new tab. Start at `/help/` or `/help/fr/`, then explore topics for
building a board, Blockly program tiles, saving/sharing, and parent tips.
Each step uses separate number, title, image and text tiles on a responsive board:
four columns on phones, six on tablets and eight on desktop screens.
The tiles and background share the same grid. Screenshots stay inline without
image-opening links. The CSS-only layout uses proportional cells, not real-world
LEGO size. Repeating SVG studs and light-grey baseplates echo the live board.
White image tiles, blue titles, yellow links and red warnings identify content
at a glance. Flat raised tiles use consistent padding and compact shapes.
Instructions stay together, with short titles/prompts centered and longer
explanations left-aligned.
Wording is direct and simple for readers around eight, without childish slogans.
Blockly images show the program growing
block by block. The five chapters are numbered consistently in both languages.
Deeper explanations are always visible, with titles and text on the same tile;
long references use additional readable tiles. Every help page includes
a localized LEGO trademark/IP and independent-project disclaimer in its footer.
The screenshots use development-only emulated hardware in the real app:
Powered Up trains, a two-track vehicle and named multi-hub examples.
Set references distinguish example wiring, optional sensors and unsupported
hardware; they do not certify complete model compatibility.
**About** explains the project and how to contribute.
Dismissal and **Do not show again** are available on the instruction tile.
Opening another tab can hide the app, cancel programs and request motor stops;
always keep a physical way to stop the model.

Unsaved changes last only until you refresh the page. Save a project to keep
its boards, controls, programs and settings in this browser.

## Program tiles

Use the **Add program** icon in the header to create a program on the selected
board and open the Blockly editor. To edit it later,
use the tile's gear. Remove a tile from its editor.
The centered green play button starts the program and becomes a red stop button
while running. Referenced hubs appear at the bottom of the tile; disconnected
hubs remain listed with an offline indicator.
Actions can set motor speed, stop a motor, or set a hub light color; sensor
blocks read color, distance or an X, Y, or Z tilt angle. Choose a hub and port
on each sensor block. Compare a color reading with the named-color block: its
dropdown displays localized names while both blocks use stable numeric color
codes. **No color** is distinct from black. Combine them with repeat, while
running, if/else, comparisons, and wait blocks, variables, and arithmetic.
Variables reset when a tile is restarted.
The Flow category offers both if/else and if blocks. To remove an unused
variable, choose **Remove variable** in the Variables category. A variable
cannot be removed while any block uses it, even if the block is disabled.
Action, sensor, event and timing blocks include pictograms alongside their labels.
The toolbox uses fixed group headings and icon-labeled categories, so no groups
need expanding before choosing blocks.
Hardware-specific blocks appear only for currently connected compatible hubs
and devices; the toolbox updates as hardware connects or disconnects without
clearing edits.
Existing blocks referencing offline hardware remain in the program.
Wait accepts 0–3600 seconds; repeat accepts whole counts up to 10,000.
Sensor blocks wait briefly for a reading and report an error if none arrives.

Event blocks can react to a detected color, distance or tilt threshold, a
motor's measured rotation, hub battery, current, voltage or signal strength,
and a device attaching to or detaching from a hub. Separate keyboard event
blocks react to pressing or releasing letters, digits and arrow keys.
A release fires only after an eligible press while the program is armed;
losing window focus cancels pending releases. They ignore repeated keydown events,
typing in editable fields, open dialogs or menus, and browser shortcut
modifiers; a key already handled by a manual control does not trigger a program.
Available choices depend
on connected hardware; motor movement requires rotation feedback and is
detected after the first encoder reading establishes a baseline. Hub system
readings refresh approximately once a second. Choose **Run** to arm a tile;
its startup blocks run once while event listeners remain active until stopped.
Already-matching conditions fire when armed and fire again after they stop
matching and then match again. Attachment and rotation events fire on changes.
Color events optionally require continuous detection for a minimum duration in
milliseconds (0–2,147,483,647); zero, the default for new and existing events,
fires immediately. A different color resets the timer. The event fires when the
duration expires even if no new reading arrives.

Open a program tile's **Execution log** to see what the program did, in simple
sentences: hub ports, color names with a dot, comparisons answered Yes or No,
and errors highlighted. Repeated lines are shown once with "×N", and a
flickering sensor becomes a single "switches between" line. Turn on **Details**
for the technical entries: conditions, variable values, sensor readings, actions
and events. Editor test runs are marked
separately. The log keeps the latest 500 entries per program in memory across
runs; older entries are discarded. Repeated identical event-sensor readings
are omitted, but explicit sensor-block reads are recorded. Clear a log from
its panel. Logs are not saved with projects and are cleared on page reload or
when another project is opened.

Each listener chooses how to handle events arriving while its handler is
running: ignore them, queue them, run in parallel, or restart the handler.
The default is ignore. A queue holds at most 32 events and parallel listeners
run at most four handlers; overflowing either limit stops the tile with an
error. Restart cancels the previous handler and prevents its queued commands,
but does not undo motor commands that were already sent. At most 32 cancelled
handlers may remain pending. Variables are shared by handlers in the same
tile run, start at zero, and reset when restarted; concurrent handlers can
change the same variables.

Each tile runs independently, including across hubs and alongside manual
controls. A tile remains running after its initial sequence finishes until stopped.
The latest motor command wins. Stopping a tile
or a referenced device disconnect stops the motors that tile commanded where
they are still reachable; this stop can override a newer manual or program
command. Stop failures and unavailable hubs or devices are reported on the
tile. **Stop all** cancels every program and requests a
stop on all connected motors. Programs never restart automatically after a
disconnect or project open. Save the project to preserve program tiles and
their Blockly blocks; downloads and imports include them.

## Controls and settings

| Control       | What it does                                                                                                                                                                                                                                   |
| ------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Motor slider  | Set speed from -100% to +100%. Speed stays set by default; enable **Reset to zero on release** for momentary operation. **Reverse rotation** reverses this slider's motor direction without moving its scale.                                  |
| Motor arrows  | Green direction buttons and a center Stop. Set **Speed (%)** from 1 to 100. **Stop on release** is on by default; turn it off to keep running until Stop or another direction. Stop is gray but usable in hold mode, red in keep-running mode. |
| Stop          | Stop the motor assigned to this tile, including when another tile controls it.                                                                                                                                                                 |
| Distance      | One arc lights up, from the smallest nearby to the largest far away. Choose **Progressive** (default) or **Linear** spacing.                                                                                                                   |
| Color         | Show a recognized color and its name. **Color stability** can filter brief changes: Immediate, Stable (150 ms), or Very stable (400 ms). This is not hardware sensitivity.                                                                     |
| Tilt          | Watch roll and pitch; choose their axes and reverse either direction.                                                                                                                                                                          |
| Brightness    | Set a light from 0% to 100%, using the motor slider's tile sizes.                                                                                                                                                                              |
| On/Off        | Turn a light on or off with a 1x1 toggle and optional action keys.                                                                                                                                                                             |
| Color palette | Pick a rounded preset swatch on a 1x1, 1x2, 2x1, or 2x2 tile.                                                                                                                                                                                  |
| Custom color  | Choose RGB hue and saturation on an inline gradient, in the same four color-tile sizes.                                                                                                                                                        |

Slider input supports mouse, touch, and keyboard. Arrow keys adjust the speed;
Home and End select -100% and +100%. Positive speed is at the top or right;
negative speed is at the bottom or left.
Momentary sliders also stop on cancellation or focus loss.

On supported angle-capable motors, slider and arrow tiles also offer **Servo**.
The default bounds are −180° to +180° and can be edited in Control settings.
Servo tiles for the same motor attachment share one virtual zero and requested
angle. Each tile uses its own bounds for the targets it sends.
In Servo settings, enable **Auto return to center** to request 0° when you
release an arrow or slider. It is off by default.
To interrupt a Servo slider move, use **Stop all** in the footer.
Place the motor at the intended zero before choosing **Servo**. The requested
angle starts at 0°, without sending a motion command or seeking mechanical stops.
The tile shows the requested angle, not a measured position. The bounds limit
requests, not actual motion; choose bounds that are safe for the model. If a
move is interrupted or another control drives the motor in Speed mode, switch
the tile out of Servo and back to set a fresh zero. Reconnecting, rebinding, or
editing bounds also sets a fresh zero without requesting an angle.
Absolute motors may reach less than the configured range to avoid wraparound.
**Step** is available on Servo-capable motors and verified Step adapters.
Each press moves by the configured angle. When only an absolute angle command
is available, Step uses encoder feedback and never wraps past the command range.

With Reverse rotation enabled, displayed +40% sends -40% to the motor.
Other controls on that motor keep their own direction settings; normal and
reversed sliders can therefore show opposite signs for the same running motor.

In the gear menu, optionally assign single **Action keys**: slider +10/+1/-1/-10,
arrow directions/Stop, a Stop tile, or light On/Off. Focus a key field and press a
key; use its clear button to unassign it. Adjustments happen once per press, not
while holding the key. A momentary slider resets on key release. Shared keys operate every
matching control, but conflicting actions for the same motor are rejected.
Keys stay inactive while typing or in dialogs/menus. Space, Enter, Tab, and Escape
are reserved for native activation and navigation; Ctrl/Alt/Meta shortcuts are
not supported. Light keys stay set after release and are not affected by motor
stops. Native focused controls still support keyboard operation.

Saving motor settings **does not change the running speed**. New settings apply
to your next interaction; an interaction already underway keeps its original
behavior until it ends.

Color and distance can be displayed together from one Color & distance device
on supported hubs. Dedicated Technic and DUPLO train-base color sensors are
also supported. WeDo Color & distance devices offer color only; WeDo motion
sensors offer distance. Tilt controls support compatible WeDo, Boost, and
Technic tilt sensors.

### Lights

Choose **Hub light** or a light-capable device in the hub menu, then choose a
dedicated light tile. Only supported controls are offered. Multiple tiles for
one light share its state. The On/Off tile has optional keys in its gear menu;
motors and sound devices are not eligible for this control.

The custom picker runs through rainbow hues from left to right, with full
saturation at the top and neutral gray at the bottom. Brightness is separate.
Tab to its Hue and Saturation inputs for native keyboard adjustment.

| Device                               | Available inputs                                                     |
| ------------------------------------ | -------------------------------------------------------------------- |
| Hub light                            | RGB color, brightness, On/Off                                        |
| Color & distance                     | Preset colors and On/Off; no brightness control, unavailable on WeDo |
| Light accessory                      | Brightness and On/Off                                                |
| Technic color/distance sensor lights | Brightness and On/Off, all segments together                         |
| 3x3 light matrix                     | Preset colors, brightness in 10% steps, On/Off, all pixels together  |

Changing a hub light's color also recolors that hub's menu and tiles.
The UI keeps this hue when the physical light is dimmed or off.
Other lights do not recolor their hub.

Creating or removing a light tile does not change the light. **Not set yet**
means the app has not controlled that output. Choosing a color or nonzero
brightness turns it on. Brightness updates as you slide; an interrupted gesture
keeps its last requested level. Custom color previews locally: release to apply,
or cancel to discard. Keyboard changes apply directly.
Zero brightness turns the light off; On restores its last nonzero brightness
(100% if none is known).
The display shows **app-set state**, not a hardware reading.

Sensor readings take priority when manual lighting needs an incompatible
mode, such as a Technic color sensor's illumination. The light tile explains
when another sensor control manages it. The Color & distance LED can be
controlled while its color/distance tiles keep receiving readings.

## Connections and safety

Disconnected tiles stay on the board but cannot operate their devices.
Reconnecting restores sensor readings without automatically restarting motors
or replaying previous light commands. Hub lights receive their normal startup
color. Lights are not switched off on key release or when hiding the page.
Removing a hub removes its tiles.

Releasing an arrow in hold mode or a momentary slider requests a motor stop.
Keep-running arrows do not stop on ordinary release or control focus changes.
Hiding/leaving the page requests a stop in either mode.
A closed page or lost Bluetooth connection cannot guarantee that
the stop reaches your model. Stop buttons are **not safety interlocks**:
another input can start the motor again. Keep a physical way to stop your model.

This project is a work in progress. Connection failures and action errors are
shown in the app.

## Contributing

Bug reports and pull requests are welcome:
[GitHub issues](https://github.com/aileo/web-control-plus/issues).

`main` contains V2, with the original handmade app preserved on `V1` for legacy
maintenance. The live site updates only when a stable V2 release tag is pushed,
not on ordinary branch updates.

For local setup, tests, builds, and implementation details, see
[the developer guide](DEVELOPMENT.md).
