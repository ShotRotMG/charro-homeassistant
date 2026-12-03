# -*- coding: utf-8 -*-
"""Reading a Harmony hub's command list from the integration's file."""
import os
import sys
import types

fails = 0


def ok(c, m):
    global fails
    if not c:
        fails += 1
        print("  FAIL " + m)
    else:
        print("  ok   " + m)


# the function is pure; pull it out of __init__.py without importing Home Assistant
src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "custom_components", "charro", "__init__.py"),
           encoding="utf-8").read()
start = src.index("def harmony_devices(")
end = src.index("def _read_harmony(")
mod = types.ModuleType("h")
exec(src[start:end], mod.__dict__)
conf = {"Activities": {"-1": "PowerOff"}, "Devices": {
    "Joey DVR IR": {"id": "1", "commands": ["DirectionUp", "Select", "cancel", "Menu"]},
    "LG 100QNED84BU": {"id": "2", "commands": ["PowerOn", "Power"]},
    "Broken": "nope"}}
d = mod.harmony_devices(conf)
ok(d["Joey DVR IR"] == ["DirectionUp", "Select", "cancel", "Menu"], "a device's commands")
ok("Broken" not in d, "a malformed device is skipped")
ok(mod.harmony_devices({}) == {}, "an empty file is no devices")
print("\nall passed" if not fails else f"\n{fails} FAILED")
sys.exit(1 if fails else 0)
