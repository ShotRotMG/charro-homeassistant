# -*- coding: utf-8 -*-
"""The wake-on-LAN pieces that don't need Home Assistant."""
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(os.path.dirname(HERE), "custom_components", "charro"))
import wake  # noqa: E402

fails = 0


def ok(c, m):
    global fails
    if not c:
        fails += 1
        print("  FAIL " + m)
    else:
        print("  ok   " + m)


ok(wake.mac_pretty("20-15-DE-26-33-FA") == "20:15:de:26:33:fa", "dashes and capitals")
ok(wake.mac_pretty("2015de2633fa") == "20:15:de:26:33:fa", "bare hex")
ok(wake.mac_pretty("20:15:de:26:33") is None, "too short")
ok(wake.mac_pretty(None) is None, "nothing")
p = wake.magic_packet("20:15:de:26:33:fa")
ok(len(p) == 102 and p[:6] == b"\xff" * 6 and p[6:12] == bytes.fromhex("2015de2633fa"), "the packet")
try:
    wake.magic_packet("nope")
    ok(False, "a bad MAC throws")
except ValueError:
    ok(True, "a bad MAC throws")
rooms = {
    "master": {"video": {"displays": [
        {"screen": "media_player.lg", "wake_mac": "20:15:DE:26:33:FA"},
        {"screen": "media_player.nomac"},
        {"screen": "switch.not_a_player", "wake_mac": "20:15:de:26:33:fa"},
    ]}},
    "other": {"video": {"displays": [
        {"screen": "media_player.lg", "wake_mac": "aa:bb:cc:dd:ee:ff"},
        {"screen": "media_player.sam", "wake_mac": "aa:bb:cc:dd:ee:01", "wake_broadcast": "192.168.1.255"},
    ]}},
    "bad": "not a room",
}
specs = wake.wake_specs(rooms)
ok([s["screen"] for s in specs] == ["media_player.lg", "media_player.sam"], "one per screen, media players only")
ok(specs[0]["mac"] == "20:15:de:26:33:fa", "the first room that names it wins")
ok(specs[1]["broadcast"] == "192.168.1.255", "the broadcast comes along")
print("\nall passed" if not fails else f"\n{fails} FAILED")
sys.exit(1 if fails else 0)
