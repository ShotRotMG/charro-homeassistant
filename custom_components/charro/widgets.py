"""Widget slots: what the Home Assistant app's Custom widget shows, built in
Charro Config and kept live here.

A set (Dad, Javon, House) holds up to 20 slots. Each slot becomes one entity
that a phone's Custom widget lists:

* an *info* slot is a sensor whose state is a line of text from a template
  ("Dish · -32 dB", "West garage open 2 h"), with its icon;
* a *control* slot is a switch: it shows a target's on/off, and a tap
  toggles that target or runs the slot's own actions.

The phone picks which slots its widget shows, once. After that everything
about a slot - its words, icon, what a tap does - is edited in Charro
Config and reaches every phone. iOS refreshes widgets on its own schedule;
a slot marked `push` asks the set's people's iPhones to refresh when its
value changes (the app's silent "update_widgets" command), throttled so
iOS's daily allowance isn't spent on volume knobs.

Home Assistant imports are inside functions, so the pure parts can be
tested without a Home Assistant.
"""
from __future__ import annotations

import logging
import re
import time
from typing import Any

_LOGGER = logging.getLogger(__name__)

MAX_SLOTS = 20
PUSH_GAP_SECONDS = 60
# what a control slot counts as "on" for its target
ON_STATES = {"on", "open", "opening", "playing", "paused", "buffering", "unlocked", "unlocking",
             "home", "heat", "cool", "heat_cool", "auto", "dry", "fan_only", "cleaning", "armed_away",
             "armed_home", "armed_night"}


def _slug(s: Any) -> str:
    return re.sub(r"[^a-z0-9]+", "_", str(s or "").lower()).strip("_")


def slot_specs(cfg: dict) -> list[dict]:
    """Every valid slot in the widgets file, flattened, with its set."""
    out: list[dict] = []
    sets = (cfg or {}).get("sets") or {}
    if not isinstance(sets, dict):
        return out
    for skey, s in sets.items():
        if not isinstance(s, dict):
            continue
        sk = _slug(skey)
        if not sk:
            continue
        seen: set[str] = set()
        for i, slot in enumerate((s.get("slots") or [])[:MAX_SLOTS]):
            if not isinstance(slot, dict):
                continue
            sid = _slug(slot.get("id")) or f"slot_{i + 1}"
            if sid in seen:
                continue
            seen.add(sid)
            kind = "control" if slot.get("kind") == "control" else "info"
            spec = {
                "set": sk, "set_name": s.get("name") or skey, "id": sid, "kind": kind,
                "uid": f"charro_widget_{sk}_{sid}",
                "label": (slot.get("label") or sid).strip()[:60],
                "icon": slot.get("icon") or ("mdi:gesture-tap-button" if kind == "control" else "mdi:information-outline"),
                "icon_on": slot.get("icon_on") or "",
                "template": slot.get("template") or "",
                "target": slot.get("target") or "",
                "actions": slot.get("actions") if isinstance(slot.get("actions"), list) else [],
                "push": bool(slot.get("push")),
                "people": [p for p in (s.get("people") or []) if isinstance(p, str)],
            }
            if kind == "info" and not spec["template"]:
                continue
            if kind == "control" and not (spec["target"] or spec["actions"]):
                continue
            out.append(spec)
    return out


def target_is_on(state: str | None) -> bool:
    return (state or "") in ON_STATES


def toggle_call(target: str, turn_on: bool) -> tuple[str, str, dict]:
    """The service that turns a target on or off, by its domain."""
    dom = target.split(".")[0]
    if dom == "cover":
        return ("cover", "open_cover" if turn_on else "close_cover", {"entity_id": target})
    if dom == "lock":
        return ("lock", "unlock" if turn_on else "lock", {"entity_id": target})
    if dom in ("scene", "script"):
        return (dom, "turn_on", {"entity_id": target})
    if dom == "button":
        return ("button", "press", {"entity_id": target})
    return ("homeassistant", "turn_on" if turn_on else "turn_off", {"entity_id": target})


def push_services(notify_cfg: dict, people: list[str]) -> list[str]:
    """The iPhone notify services of the set's people (by key or name)."""
    want = {str(p).lower() for p in people}
    out: list[str] = []
    for p in (notify_cfg or {}).get("people") or []:
        if not isinstance(p, dict):
            continue
        names = {str(p.get("key") or "").lower(), str(p.get("name") or "").lower()}
        if not want & names:
            continue
        devs = p.get("devices") if isinstance(p.get("devices"), list) else (
            [{"service": p.get("service"), "platform": p.get("platform")}] if p.get("service") else [])
        for d in devs:
            if not isinstance(d, dict):
                continue
            svc = str(d.get("service") or "").strip()
            if svc.startswith("notify."):
                svc = svc[7:]
            if svc and (d.get("platform") or "ios") == "ios" and svc not in out:
                out.append(svc)
    return out


class CharroWidgets:
    """Owns the slot entities: makes, updates and removes them on a save."""

    def __init__(self, hass, read_cfg, read_notify) -> None:
        self.hass = hass
        self._read_cfg = read_cfg          # async () -> widgets file
        self._read_notify = read_notify    # async () -> notify file
        self.specs: dict[str, dict] = {}
        self.entities: dict[str, Any] = {}
        self._adders: dict[str, Any] = {}
        self._pushed: dict[str, float] = {}

    async def async_load(self) -> None:
        try:
            cfg = await self._read_cfg()
        except Exception as err:  # noqa: BLE001
            _LOGGER.warning("charro: couldn't read the widgets file: %s", err)
            cfg = {}
        self.specs = {s["uid"]: s for s in slot_specs(cfg)}
        await self._sync()

    def register(self, platform: str, add) -> None:
        self._adders[platform] = add
        self.hass.async_create_task(self._sync())

    async def _sync(self) -> None:
        from homeassistant.helpers import entity_registry as er

        from .widget_entities import CharroWidgetSensor, CharroWidgetSwitch

        new: dict[str, list] = {"sensor": [], "switch": []}
        for uid, spec in self.specs.items():
            plat = "switch" if spec["kind"] == "control" else "sensor"
            ent = self.entities.get(uid)
            if ent is not None and ent.platform_kind != plat:
                await self._remove(uid)
                ent = None
            if ent is None:
                if plat not in self._adders:
                    continue
                ent = (CharroWidgetSwitch if plat == "switch" else CharroWidgetSensor)(self, spec)
                self.entities[uid] = ent
                new[plat].append(ent)
            else:
                ent.update_spec(spec)
        for plat, ents in new.items():
            if ents:
                self._adders[plat](ents)
        for uid in [u for u in self.entities if u not in self.specs]:
            await self._remove(uid)
        # registry rows left from a slot deleted while Home Assistant was off
        reg = er.async_get(self.hass)
        for ent in list(reg.entities.values()):
            if ent.platform == "charro" and str(ent.unique_id).startswith("charro_widget_") \
                    and ent.unique_id not in self.specs:
                reg.async_remove(ent.entity_id)

    async def _remove(self, uid: str) -> None:
        from homeassistant.helpers import entity_registry as er

        ent = self.entities.pop(uid, None)
        if ent is None:
            return
        if ent.entity_id:
            reg = er.async_get(self.hass)
            if reg.async_get(ent.entity_id):
                reg.async_remove(ent.entity_id)
        try:
            await ent.async_remove()
        except Exception:  # noqa: BLE001 - already gone
            pass

    def request_push(self, set_key: str) -> None:
        """Ask the set's iPhones to refresh their widgets, at most once a minute."""
        now = time.monotonic()
        if now - self._pushed.get(set_key, -1e9) < PUSH_GAP_SECONDS:
            return
        self._pushed[set_key] = now
        people = next((s["people"] for s in self.specs.values() if s["set"] == set_key), [])
        if people:
            self.hass.async_create_task(self._push(people))

    async def _push(self, people: list[str]) -> None:
        try:
            cfg = await self._read_notify()
        except Exception:  # noqa: BLE001
            return
        for svc in push_services(cfg, people):
            if not self.hass.services.has_service("notify", svc):
                continue
            try:
                await self.hass.services.async_call("notify", svc, {"message": "update_widgets"}, blocking=False)
            except Exception as err:  # noqa: BLE001
                _LOGGER.debug("charro: widget refresh push to %s failed: %s", svc, err)
