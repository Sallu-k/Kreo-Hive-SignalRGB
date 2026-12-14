"""EVision V2 keyboard test tool (Kreo Hive RGB, USB 320F:5055), Windows only, no extra packages.

Safe-ish by design: uses only the commands OpenRGB uses for this PID
(0x03 read capabilities, 0x12 dynamic colours, 0x13 end dynamic colours).
Unplugging the keyboard stops everything.

  python kreo_slot_test.py caps                 read capabilities (map_size)
  python kreo_slot_test.py slot <n> [secs]      light only slot n white for secs (default 3), then end
  python kreo_slot_test.py all <r> <g> <b> [s]  whole keyboard one colour for s seconds, then end
  python kreo_slot_test.py multi <secs> <slot>=<colour> ...   several slots at once, e.g. 110=red 111=green
                                                (colours: red green blue yellow purple cyan orange white)
  python kreo_slot_test.py rainbow [secs]       left-to-right rainbow using the plugin's key map: every key
                                                should light, in order. A dark or out-of-place key = wrong slot.

Close SignalRGB (or disable the keyboard in it) and keep Notepad open while testing, to spot any stray key presses.
"""
import ctypes, ctypes.wintypes as w, sys, time, re, os, colorsys
from ctypes import byref, sizeof

VID_PID = "vid_320f&pid_5055&mi_01&col04"
setupapi = ctypes.WinDLL("setupapi"); hid = ctypes.WinDLL("hid"); k32 = ctypes.WinDLL("kernel32", use_last_error=True)
k32.CreateFileW.restype = ctypes.c_void_p
setupapi.SetupDiGetClassDevsW.restype = ctypes.c_void_p

class GUID(ctypes.Structure): _fields_ = [("a", w.DWORD), ("b", w.WORD), ("c", w.WORD), ("d", ctypes.c_ubyte * 8)]
class SPDID(ctypes.Structure): _fields_ = [("cbSize", w.DWORD), ("g", GUID), ("f", w.DWORD), ("r", ctypes.c_void_p)]

def find_path():
    g = GUID(); hid.HidD_GetHidGuid(byref(g))
    h = setupapi.SetupDiGetClassDevsW(byref(g), None, None, 0x12); i = 0
    while True:
        d = SPDID(); d.cbSize = sizeof(SPDID)
        if not setupapi.SetupDiEnumDeviceInterfaces(ctypes.c_void_p(h), None, byref(g), i, byref(d)): return None
        i += 1; req = w.DWORD()
        setupapi.SetupDiGetDeviceInterfaceDetailW(ctypes.c_void_p(h), byref(d), None, 0, byref(req), None)
        buf = ctypes.create_string_buffer(req.value); ctypes.cast(buf, ctypes.POINTER(w.DWORD))[0] = 8
        setupapi.SetupDiGetDeviceInterfaceDetailW(ctypes.c_void_p(h), byref(d), buf, req, None, None)
        p = ctypes.wstring_at(ctypes.addressof(buf) + 4)
        if VID_PID in p.lower(): return p

class Kb:
    def __init__(self):
        p = find_path()
        if not p: sys.exit("keyboard RGB endpoint not found")
        self.h = k32.CreateFileW(p, 0xC0000000, 3, None, 3, 0, None)
        if self.h in (None, ctypes.c_void_p(-1).value): sys.exit("cannot open endpoint (is another app holding it?)")
    def query(self, cmd, offset=0, data=b"", size=None):
        b = bytearray(64); b[0] = 4; b[3] = cmd; b[4] = len(data) if size is None else size
        b[5] = offset & 0xFF; b[6] = (offset >> 8) & 0xFF; b[8:8 + len(data)] = data
        cs = sum(b[3:64]) & 0xFFFF; b[1] = cs & 0xFF; b[2] = cs >> 8
        n = w.DWORD()
        if not k32.WriteFile(ctypes.c_void_p(self.h), bytes(b), 64, byref(n), None):
            raise OSError("write failed %d" % ctypes.get_last_error())
        r = ctypes.create_string_buffer(64)
        k32.ReadFile(ctypes.c_void_p(self.h), r, 64, byref(n), None)
        return bytes(r.raw[:n.value])
    def frame(self, colours, map_size):
        buf = bytearray(3 * map_size)
        for slot, (r, g, bl) in colours.items(): buf[slot * 3:slot * 3 + 3] = bytes((r, g, bl))
        for off in range(0, len(buf), 56): self.query(0x12, off, bytes(buf[off:off + 56]))
    def end(self): self.query(0x13)

def main():
    kb = Kb(); a = sys.argv[1:]
    caps = kb.query(0x03, 0, size=7); print("caps response:", caps.hex(" "))
    map_size = caps[8 + 5] if len(caps) > 13 and caps[8 + 5] else 126
    print("map_size:", map_size)
    if not a or a[0] == "caps": return
    try:
        if a[0] == "slot":
            secs = float(a[2]) if len(a) > 2 else 3; t = time.time()
            while time.time() - t < secs: kb.frame({int(a[1]): (255, 255, 255)}, map_size); time.sleep(0.15)
        elif a[0] == "multi":
            names = {"red": (255,0,0), "green": (0,255,0), "blue": (0,0,255), "yellow": (255,200,0),
                     "purple": (200,0,255), "cyan": (0,255,255), "orange": (255,80,0), "white": (255,255,255)}
            cols = {int(x.split("=")[0]): names[x.split("=")[1]] for x in a[2:]}; secs = float(a[1]); t = time.time()
            while time.time() - t < secs: kb.frame(cols, map_size); time.sleep(0.15)
        elif a[0] == "rainbow":
            src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "Kreo_Hive_RGB.js"), encoding="utf-8").read()
            keys = re.findall(r'\["[^"]*",\s*(\d+),\s*\d+,\s*(\d+)\]', src); cols = {}
            for x, slot in keys:
                r, g, b = colorsys.hsv_to_rgb(int(x) / 15 * 0.8, 1, 1); cols[int(slot)] = (int(r*255), int(g*255), int(b*255))
            secs = float(a[1]) if len(a) > 1 else 20; t = time.time()
            while time.time() - t < secs: kb.frame(cols, map_size); time.sleep(0.15)
        elif a[0] == "all":
            r, g, b = map(int, a[1:4]); secs = float(a[4]) if len(a) > 4 else 3; t = time.time()
            while time.time() - t < secs: kb.frame({s: (r, g, b) for s in range(map_size)}, map_size); time.sleep(0.15)
    finally:
        kb.end(); print("ended dynamic colours (keyboard back to its own effect)")

if __name__ == "__main__": main()
