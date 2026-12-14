# EVision V2 keyboard protocol (as used by the Kreo Hive RGB)

Learned from OpenRGB's EVision V2 controller (`Controllers/EVisionKeyboardController/EVisionV2KeyboardController/`,
GPL-2.0), then checked on a Kreo Hive RGB 75% (USB `320F:5055`). This plugin is a new implementation; no OpenRGB
code is copied.

## Where to talk to it
USB interface 1, HID usage page `0xFF1C`, usage `0x92` (on Windows: the `...&mi_01&col04` device path).

## Packet: 64 bytes, report ID 4
| Byte | Meaning |
|---|---|
| 0 | `0x04` (report ID) |
| 1-2 | checksum, low byte then high byte = **unsigned** sum of bytes 3..63 |
| 3 | command |
| 4 | data size (max 56) |
| 5-6 | offset, low then high |
| 7 | 0 in requests (error code in replies) |
| 8..63 | data |

The keyboard replies to every write with a 64-byte report (ID 4). Read it after each write.

## Commands used here
| Cmd | Name | Notes |
|---|---|---|
| `0x03` | read capabilities | Request 7 bytes at offset 0. Reply data starts `aa 55`; data byte 5 = `map_size` (number of 3-byte LED slots). The Kreo Hive reports **128**. |
| `0x12` | dynamic (direct) colours | RGB per slot at offset `slot*3`, sent in 56-byte chunks. No mode-select packet needed. |
| `0x13` | end dynamic colours | The keyboard goes back to its own effect. |

Other commands exist (configuration, saved colour sets). This plugin does not use them, so it never changes anything
the keyboard stores.

## Kreo Hive RGB 75% slot map (checked on hardware)
The slots run column by column, 8 per column (`slot = column*8 + row` for most keys). The right-hand cluster is
different from OpenRGB's generic 75% map:

| Row | Keys → slots |
|---|---|
| 0 | Esc 0, F1 8, F2 16, F3 24, F4 32, F5 40, F6 48, F7 56, F8 64, F9 72, F10 80, F11 88, F12 96, Del 104 |
| 1 | ` 1, 1 9, 2 17, 3 25, 4 33, 5 41, 6 49, 7 57, 8 65, 9 73, 0 81, - 89, = 97, Backspace 105, **Ins 114** |
| 2 | Tab 2, Q 10, W 18, E 26, R 34, T 42, Y 50, U 58, I 66, O 74, P 82, [ 90, ] 98, \ 106, **End 115** |
| 3 | Caps 3, A 11, S 19, D 27, F 35, G 43, H 51, J 59, K 67, L 75, ; 83, ' 91, Enter 107, **PgUp 123** |
| 4 | LShift 4, Z 20, X 28, C 36, V 44, B 52, N 60, M 68, , 76, . 84, / 92, RShift 108, Up 116, **PgDn 122** |
| 5 | LCtrl 5, LWin 13, LAlt 21, Space 45, RAlt 77, **Fn 124**, **RCtrl 101**, Left 109, Down 117, Right 125 |

Bold = differs from OpenRGB's generic 75% map. Slots 110-113 and 118-121 light nothing on this board.
