# Pinewater

**A living pixel-art cabin for Home Assistant.** Rain sweeps across the lake, a silver car pulls in, and the upstairs windows glow when you turn on the lights.

[![Open Pinewater in HACS](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=manismellrubber&repository=pinewater-card&category=plugin)

[Install with HACS](https://my.home-assistant.io/redirect/hacs_repository/?owner=manismellrubber&repository=pinewater-card&category=plugin) · [Download the playground](https://github.com/manismellrubber/pinewater-card/archive/refs/heads/main.zip) · [How it works in crayon](#how-it-works-in-crayon)

![Animated sunset at Pinewater. A silver car joins a red pickup as the light changes across the cabin and lake.](art/lake.gif)

*The pictures use fictional readings. To play with the scene before installing, unzip the playground and open `demo.html` in a browser. Keep the `dist` folder beside it.*

## Where this came from

I’m [@manismellrubber](https://github.com/manismellrubber). I watched [dreamwieber’s short about Mark Ferrari’s color cycling](https://www.youtube.com/shorts/oEr1cGjMojM). The waterfall got me. The artist had laid out the colors so carefully that changing a few entries in the palette made the water look like it was falling.

That gave me an idea. What if I could glance at a little painting and see what was happening at home? I wanted the light in a window to mean someone had actually turned a light on. A car pulling into the picture could mean someone had just come home.

I worked with **Dexter, my AI coding assistant**, to turn that sketch into Pinewater. I picked the A-frame, decided what the rooms and vehicles should mean, and asked for a temperature-driven fire. Dexter helped draw the scene in code, connect it to Home Assistant, and test the changes on a working display. The lake uses palette cycling. The cabin, mountains, trees and animated details are original artwork drawn by this card.

## Install

1. With [HACS](https://www.hacs.xyz/docs/use/) installed, **[open Pinewater in HACS](https://my.home-assistant.io/redirect/hacs_repository/?owner=manismellrubber&repository=pinewater-card&category=plugin)**. If asked, select your Home Assistant instance. Confirm adding the custom repository and choose **Download**.
2. Reload the browser. Edit a dashboard, choose **Add card**, search for **Pinewater**, and select it.
3. Choose a weather entity and one light in the visual editor. Save the card and turn that light on. Once you see the window glow, add the other entities you want.

The button opens the correct repository in one click. HACS still asks you to approve the download. Every device selection is optional and stays in your dashboard.

<details>
<summary>If the button doesn’t open HACS</summary>

In HACS, open the three-dot menu and choose **Custom repositories**. Paste `https://github.com/manismellrubber/pinewater-card`, select **Dashboard** (called **Lovelace** or **Plugin** in some versions), and add it. Search HACS for Pinewater and download it.

If the card is missing after a hard refresh, check Home Assistant’s dashboard resources. The HACS module path is `/hacsfiles/pinewater-card/pinewater-card.js`. Avoid registering it twice.
</details>

<details>
<summary>Install without HACS</summary>

Download [pinewater-card.js](https://raw.githubusercontent.com/manismellrubber/pinewater-card/main/dist/pinewater-card.js) and save it as `www/pinewater-card.js` in your Home Assistant configuration directory. If you just created `www`, restart Home Assistant once. Under **Settings → Dashboards → Resources**, add `/local/pinewater-card.js` as a **JavaScript module**. Enable Advanced Mode in your profile if Resources is hidden. Reload your browser and add the card. See [Home Assistant’s resource guide](https://developers.home-assistant.io/docs/frontend/custom-ui/registering-resources/).
</details>

### A small first setup

The visual editor is enough. If you prefer YAML, replace these made-up IDs with your own or start with only the first line.

```yaml
type: custom:pinewater-card
weather: weather.example_forecast
ground_right: light.example_lamp
indoor: sensor.example_temperature
fire_above_f: 70
truck: person.example_one
sedan: person.example_two
```

[Full example with every slot](example.yaml)

| Picture | What you choose |
| --- | --- |
| Sky, clock and date | Home Assistant’s time zone and the built-in `sun.sun` entity. Without sun data, the scene estimates daylight from the clock. |
| Weather label, outdoor temperature and sky | One weather entity. Try rain, fog or snow in the playground. |
| Upstairs windows | `loft_left` and `loft_right`. Optionally split the right window with `loft_lower`. |
| Downstairs windows | `ground_left` and `ground_right`. The right window is beside the hearth. |
| Door, roof and porch | `entry`, `skylight` and `lanterns`. Use `entry_lower` and `skylight_lower` for separate panes. |
| Fire and smoke | An indoor sensor reporting °F or °C. Fire appears **above** the threshold in °F. At or below it, or if the reading is missing, the fire goes out. Default is 70°F. |
| Pickup and sedan | Two optional person entities, one per vehicle. Each vehicle parks when its person reports `home`. The card reads presence only. It never looks up coordinates. |
| Garage | A cover entity. The door is raised when the cover reports `open`. |

For a wall display, use a **Panel** view with Pinewater as the only card. A kiosk app that supports dashboard screensavers can show that view when idle. Choose your own return screen and timeout in the kiosk app.

![A snowy night in the playground with two parked vehicles, lit windows and smoke rising from the chimney](art/snow.png)

## How it works in crayon

Imagine drawing on graph paper with a box of crayons.

1. **Draw the mountains once.** The paper is 384 squares across and 216 down. The card saves the mountains, trees and cabin so it can reuse them.
2. **Number the ripples.** Instead of coloring every little wave blue, write a number in each square. Give number 1 a dark blue crayon, number 2 a lighter one, and number 3 a shiny one. Pass the crayons along. The shiny spot moves even though the numbers stay put. That’s palette cycling.
3. **Read the switches.** Home Assistant hands the card a list of current readings. If the lamp you picked is on, the card colors its window with a little of the lamp’s color and brightness. If a person is home, their car rolls into its space.
4. **Draw the moving pieces.** The card adds the smoke, fire, weather and reflections. When a reading changes, the next picture uses the new value.

Want to find the crayons in the code? Open [the card](dist/pinewater-card.js). Search for `landscape()` to see the drawing, `water()` to see the palette, `readRooms()` to see the switches, and `animate()` to see what moves.

## Privacy and troubleshooting

- The card draws locally using the dashboard’s existing Home Assistant session. No API key, map service, separate server, external artwork or analytics is required. It never calls a device service.
- **Anyone who can see the screen can infer who is home.** Leave both vehicle fields blank on shared displays if you prefer. Phone updates can take time. If a configured person becomes unavailable, the vehicle disappears and a warning appears.
- Unassigned windows stay dark. A second pane follows its first light unless you give it a separate one. If a configured bulb goes offline, its pane goes dark and the card flags incomplete data.
- If the connection drops, the weather reading clears and the last sky may remain while the card reconnects. Check your entities in **Developer Tools → States** before changing the card.
- Remove Pinewater from your dashboards before uninstalling through HACS. For a manual install, also remove the resource and JavaScript file you added.

## For people who like to tinker

The readable JavaScript file in `dist` is the source and the installable card. There’s no build step. The two screenshots and animation come from the offline playground. To run the offline browser checks with Python and Playwright installed, run `python -m playwright install chromium` and then `python tests/check.py`. You can also point `CHROME_BIN` at a local Chrome executable.

The checks use synthetic inputs and cover weather, lighting, temperature boundaries, all four arrival combinations, the visual editor, reconnection, cleanup and offline operation. They do not need access to a home.
