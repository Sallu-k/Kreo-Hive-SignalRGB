# Kreo Hive RGB for SignalRGB

A [SignalRGB](https://signalrgb.com) device plugin for the **Kreo Hive RGB** keyboard. With it, the keyboard joins the
rest of your SignalRGB setup: Screen Ambience, audio effects, games, and any other effect, key by key.

SignalRGB has no support for this keyboard. Its built-in EVision plugin only knows the chip's generic ID, and forcing
another model's layout onto it can cause stray key presses. This plugin uses the keyboard's own lighting protocol, with
a key map checked on the real keyboard.

| | |
|---|---|
| Keyboard | Kreo Hive RGB, 75% layout |
| USB ID | `320F:5055` (Evision chip) |
| Keys mapped | 82, all of them |
| Tested with | SignalRGB 2.5 on Windows 11, free tier |
| Status | Works on the author's keyboard. More reports welcome. |

## Install
1. Download [`Kreo_Hive_RGB.js`](Kreo_Hive_RGB.js) (open it, then use the download button).
2. Copy it into SignalRGB's plugin folder:
   `Documents\WhirlwindFX\Plugins`
   If that folder is somewhere else on your PC, find it in SignalRGB → Settings → *User directory*.
3. Restart SignalRGB fully (right-click the tray icon → Exit, then open it again).
4. Go to **Devices**, select **Kreo Hive RGB** and make sure it is turned on.

The keyboard should now follow your SignalRGB effect.

**Tip:** if Kreo's own app is running, both apps may try to control the lighting, causing flicker or the keyboard
switching back to its own effect. Close the Kreo app from the tray while you use SignalRGB.

## Uninstall or if something goes wrong
- Delete `Kreo_Hive_RGB.js` from the Plugins folder and restart SignalRGB.
- To get the keyboard back to normal at any time: turn it off in SignalRGB's Devices page, then unplug the keyboard
  and plug it back in.

The plugin only sends "show these colours" and "stop showing colours" commands. It never writes to the keyboard's
saved settings, profiles or firmware.

## Safety check for other keyboards
`320F:5055` is a generic Evision ID that other brands may also use. Installing this plugin replaces SignalRGB's
built-in plugin for that ID. To avoid driving another board with the wrong layout, the plugin checks the USB product
name: if it doesn't contain "Kreo" or "Hive", the plugin does nothing.

## Another Kreo model, or some keys wrong?
Use the test tool to find each key's LED slot. You need Windows and Python 3; no extra packages.

1. Turn the keyboard off in SignalRGB (or close SignalRGB), and open Notepad to spot any stray key presses.
2. Run:
   ```
   python tools/kreo_slot_test.py caps                 # check the keyboard answers (map_size)
   python tools/kreo_slot_test.py all 255 0 0 5        # whole keyboard red for 5 s
   python tools/kreo_slot_test.py rainbow 20           # every mapped key, rainbow left to right
   python tools/kreo_slot_test.py multi 30 110=red 111=green 112=blue
   ```
3. In the rainbow, a dark key or a key in the wrong colour has the wrong slot. `multi` lights candidate slots in
   different colours so you can see which key is which.
4. Fix the `KEYS` table in the plugin (`[name, x, y, slot]`) and open an issue or pull request with your model and
   USB ID.

Protocol notes and the full slot map are in [docs/protocol.md](docs/protocol.md).

## Credits
- The protocol was learned from [OpenRGB](https://gitlab.com/CalcProgrammer1/OpenRGB)'s EVision V2 controller.
  Thanks to its authors. No OpenRGB code is copied.
- Not affiliated with Kreo, Evision or WhirlwindFX/SignalRGB. Product names belong to their owners.

## License
[GPL-2.0-or-later](LICENSE)
