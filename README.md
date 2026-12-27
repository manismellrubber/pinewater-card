# Pinewater

**A living pixel-art cabin for Home Assistant.** Rain sweeps across the lake, a silver car pulls in, and the upstairs windows glow when you turn on the lights.

[![Open Pinewater in HACS](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=manismellrubber&repository=pinewater-card&category=plugin)

[Install with HACS](https://my.home-assistant.io/redirect/hacs_repository/?owner=manismellrubber&repository=pinewater-card&category=plugin) · [Download the playground](https://github.com/manismellrubber/pinewater-card/archive/refs/heads/main.zip) · [How it works](#how-it-works) · [Support Pinewater](#support-pinewater)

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

The visual editor is enough. If you prefer YAML, keep the built-in sun and replace the example IDs with your own. The card also works with just the first line.

```yaml
type: custom:pinewater-card
sun: sun.sun
weather: weather.example_forecast
ground_right: light.example_lamp
indoor: sensor.example_temperature
fire_above_f: 70
truck: person.example_one
sedan: person.example_two
```

[Full example with every slot](example.yaml)

**If your clock advances but the sky stays bright**, check whether your kiosk filters dashboard updates. New cards include the sun explicitly. For an existing card, add `sun: sun.sun` to the card YAML and save it. If you renamed that entity, choose it under **Sky lighting** in the editor. This lets the kiosk keep its filter on and still send changes in the sun’s position.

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

## How it works

You choose which light goes with each window. When you turn on a lamp, Home Assistant tells Pinewater that the lamp is on. Pinewater lights up the matching window. If you dim the lamp, the window dims too.

The same idea works for the rest of the scene. When Home Assistant says someone is home, their vehicle pulls into the driveway. When the indoor temperature rises above the limit you set, the fire appears. These changes only affect the picture.

Your browser draws the scene as it runs. To make the lake shimmer, the code keeps the ripples in place and changes their colors in sequence. This technique is called **palette cycling**.

You can see both parts in [the code](dist/pinewater-card.js). The `readRooms()` function checks the lights, and `water()` draws the changing reflections.

## Privacy and troubleshooting

- The card draws locally using the dashboard’s existing Home Assistant session. No API key, map service, separate server, external artwork or analytics is required. It never calls a device service.
- **Anyone who can see the screen can infer who is home.** Leave both vehicle fields blank on shared displays if you prefer. Phone updates can take time. If a configured person becomes unavailable, the vehicle disappears and a warning appears.
- Unassigned windows stay dark. A second pane follows its first light unless you give it a separate one. If a configured bulb goes offline, its pane goes dark and the card flags incomplete data.
- If the connection drops, the weather reading clears and the last sky may remain while the card reconnects. Check your entities in **Developer Tools → States** before changing the card.
- Remove Pinewater from your dashboards before uninstalling through HACS. For a manual install, also remove the resource and JavaScript file you added.

## For people who like to tinker

The readable JavaScript file in `dist` is the source and the installable card. There’s no build step. The two screenshots and animation come from the offline playground. To run the offline browser checks with Python and Playwright installed, run `python -m playwright install chromium` and then `python tests/check.py`. You can also point `CHROME_BIN` at a local Chrome executable.

The checks use synthetic inputs and cover weather, lighting, temperature boundaries, all four arrival combinations, the visual editor, reconnection, cleanup and offline operation. They do not need access to a home.

## Support Pinewater

If the cabin makes you smile when you walk past your dashboard, you can [buy me a coffee on Ko-fi](https://ko-fi.com/manismellrubber). Tips are optional and help me keep drawing and building.

[![Buy me a coffee on Ko-fi](art/coffee.svg)](https://ko-fi.com/manismellrubber)
