"""Waking a screen over the network, for any television a room names.

A display in a room's video block can carry `wake_mac` (and, on a house
with a second network card for the TV subnet, `wake_broadcast`). From
that one field:

* `charro.wake_screen` sends the magic packet itself, with no dependency
  on the wake_on_lan integration being set up.
* For an LG (webostv) or a Samsung (samsungtv), `media_player.turn_on` is
  made to work everywhere - the Home Assistant UI, voice, automations, the
  keeper - by attaching to the integration's own "requested to turn on"
  trigger. Those integrations do nothing on turn_on until something does,
  which is why a set that is off usually can't be turned on at all.

Home Assistant imports are inside the functions, so the packet code can be
tested without a Home Assistant.
"""
from __future__ import annotations

import logging
import re
import socket
from typing import Any

_LOGGER = logging.getLogger(__name__)

# integrations whose turn_on only works through their own trigger
TURN_ON_TRIGGERS = {"webostv": "webostv.turn_on", "samsungtv": "samsungtv.turn_on"}


def mac_hex(mac: Any) -> str | None:
    """aa:bb:cc:dd:ee:ff in any common spelling, as 12 hex digits, or None."""
    h = re.sub(r"[^0-9a-fA-F]", "", str(mac or ""))
    return h.lower() if len(h) == 12 else None


def mac_pretty(mac: Any) -> str | None:
    h = mac_hex(mac)
    return ":".join(h[i:i + 2] for i in range(0, 12, 2)) if h else None


def magic_packet(mac: Any) -> bytes:
    h = mac_hex(mac)
    if not h:
        raise ValueError(f"{mac!r} is not a MAC address")
    return b"\xff" * 6 + bytes.fromhex(h) * 16


def send_magic(mac: Any, broadcast: str | None = None) -> None:
    """Blocking: run it in the executor. Port 9 and 7, the two sets listen on."""
    pkt = magic_packet(mac)
    with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as s:
        s.setsockopt(socket.SOL_SOCKET, socket.SO_BROADCAST, 1)
        for port in (9, 7):
            s.sendto(pkt, (broadcast or "255.255.255.255", port))


def wake_specs(rooms: dict) -> list[dict]:
    """Every display with a MAC, as {screen, mac, broadcast}. One per screen."""
    out: dict[str, dict] = {}
    for room in (rooms or {}).values():
        if not isinstance(room, dict):
            continue
        video = room.get("video") or {}
        for d in video.get("displays") or []:
            if not isinstance(d, dict):
                continue
            mac = mac_pretty(d.get("wake_mac"))
            scr = d.get("screen")
            if not mac or not isinstance(scr, str) or not scr.startswith("media_player."):
                continue
            out.setdefault(scr, {"screen": scr, "mac": mac,
                                 "broadcast": d.get("wake_broadcast") or None})
    return list(out.values())


async def async_wake(hass, mac: Any, broadcast: str | None = None) -> None:
    await hass.async_add_executor_job(send_magic, mac, broadcast)


class CharroWaker:
    """Holds the turn_on triggers for the screens that have a MAC."""

    def __init__(self, hass, read_rooms) -> None:
        self.hass = hass
        self._read_rooms = read_rooms          # async () -> rooms dict
        self._unsubs: list = []

    def stop(self) -> None:
        for u in self._unsubs:
            try:
                u()
            except Exception:  # noqa: BLE001 - one bad unsub must not stop the rest
                pass
        self._unsubs = []

    async def async_rescan(self) -> None:
        from homeassistant.helpers import entity_registry as er
        import homeassistant.helpers.config_validation as cv
        from homeassistant.helpers.trigger import (
            async_initialize_triggers, async_validate_trigger_config)

        self.stop()
        rooms = await self._read_rooms()
        reg = er.async_get(self.hass)
        for spec in wake_specs(rooms):
            ent = reg.async_get(spec["screen"])
            trig = TURN_ON_TRIGGERS.get(ent.platform if ent else "")
            if not trig:
                continue
            try:
                conf = cv.TRIGGER_SCHEMA([{"platform": trig, "entity_id": spec["screen"]}])
                conf = await async_validate_trigger_config(self.hass, conf)
            except Exception as err:  # noqa: BLE001
                _LOGGER.warning("can't watch %s for turn on: %s", spec["screen"], err)
                continue

            async def _act(_vars, _context=None, spec=spec):
                try:
                    await async_wake(self.hass, spec["mac"], spec["broadcast"])
                except OSError as err:
                    _LOGGER.warning("wake packet to %s failed: %s", spec["mac"], err)

            unsub = await async_initialize_triggers(
                self.hass, conf, _act, "charro", f"charro wake {spec['screen']}",
                _LOGGER.log)
            if unsub:
                self._unsubs.append(unsub)


def find_mac(hass, entity_id: str) -> tuple[str | None, str]:
    """Best guess at a media player's MAC, and where it came from.

    The device registry first (Samsung and many others record it). Then the
    address the integration connects to, looked up among the network's
    device trackers - UniFi and most routers report an ip and a mac.
    """
    from homeassistant.helpers import device_registry as dr
    from homeassistant.helpers import entity_registry as er

    ent = er.async_get(hass).async_get(entity_id)
    if ent is None:
        return None, "not in the entity registry"
    if ent.device_id:
        dev = dr.async_get(hass).async_get(ent.device_id)
        for kind, val in (dev.connections if dev else ()):
            if kind == dr.CONNECTION_NETWORK_MAC and mac_hex(val):
                return mac_pretty(val), "the device"
    entry = hass.config_entries.async_get_entry(ent.config_entry_id) if ent.config_entry_id else None
    data = dict(entry.data) if entry else {}
    for key in ("mac", "mac_address"):
        if mac_hex(data.get(key)):
            return mac_pretty(data[key]), "the integration"
    host = data.get("host")
    if host:
        for st in hass.states.async_all("device_tracker"):
            a = st.attributes
            if a.get("ip") == host and mac_hex(a.get("mac")):
                return mac_pretty(a["mac"]), f"the network ({st.entity_id})"
        return None, f"nothing on the network reports {host}"
    return None, "the integration doesn't say its address"
