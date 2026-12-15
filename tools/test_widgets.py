# -*- coding: utf-8 -*-
"""Widget slots: what a widgets file becomes, and the calls a tap makes."""
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(os.path.dirname(HERE), "custom_components", "charro"))
import widgets as W  # noqa: E402

fails = 0


def ok(c, m):
    global fails
    if not c:
        fails += 1
        print("  FAIL " + m)
    else:
        print("  ok   " + m)


cfg = {"sets": {"Dad": {"name": "Dad", "people": ["dad"], "slots": [
    {"id": "master tv", "label": "Master TV", "template": "{{ states('media_player.lg') }}", "push": True},
    {"id": "garage", "kind": "control", "label": "West garage", "target": "cover.west", "icon": "mdi:garage", "icon_on": "mdi:garage-open"},
    {"id": "bed", "kind": "control", "label": "Bedtime", "actions": [{"action": "scene.turn_on", "target": {"entity_id": "scene.bed"}}]},
    {"id": "empty", "label": "Nothing"},
    {"id": "garage", "label": "Duplicate", "template": "x"},
]}, "": {"slots": [{"template": "x"}]}}}
specs = W.slot_specs(cfg)
ok([s["uid"] for s in specs] == ["charro_widget_dad_master_tv", "charro_widget_dad_garage", "charro_widget_dad_bed"],
   "three slots: a slot with nothing to show and a duplicate id are skipped, a set with no key too")
ok(specs[0]["kind"] == "info" and specs[0]["push"] and specs[0]["people"] == ["dad"], "an info slot, with its set's people")
ok(specs[1]["kind"] == "control" and specs[1]["icon_on"] == "mdi:garage-open", "a control slot")
ok(len(W.slot_specs({"sets": {"x": {"slots": [{"template": str(i)} for i in range(30)]}}})) == W.MAX_SLOTS, "20 slots at most")
ok(W.toggle_call("cover.west", True) == ("cover", "open_cover", {"entity_id": "cover.west"}), "a garage opens")
ok(W.toggle_call("cover.west", False)[1] == "close_cover", "and closes")
ok(W.toggle_call("light.a", False) == ("homeassistant", "turn_off", {"entity_id": "light.a"}), "a light toggles")
ok(W.toggle_call("scene.bed", False)[1] == "turn_on", "a scene only ever turns on")
ok(W.target_is_on("open") and W.target_is_on("playing") and not W.target_is_on("closed"), "what counts as on")
notify = {"people": [
    {"key": "dad", "name": "Jay", "devices": [{"service": "notify.mobile_app_jays_iphone", "platform": "ios"},
                                              {"service": "mobile_app_pixel", "platform": "android"}]},
    {"key": "javon", "service": "mobile_app_javon", "platform": "ios"}]}
ok(W.push_services(notify, ["dad"]) == ["mobile_app_jays_iphone"], "a refresh push goes to the set's iPhones only")
ok(W.push_services(notify, ["Jay", "javon"]) == ["mobile_app_jays_iphone", "mobile_app_javon"], "people by key or name")
print("\nall passed" if not fails else f"\n{fails} FAILED")
sys.exit(1 if fails else 0)
