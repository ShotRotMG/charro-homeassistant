"""The two kinds of widget slot entity. See widgets.py."""
from __future__ import annotations

import logging

from homeassistant.components.sensor import SensorEntity
from homeassistant.components.switch import SwitchEntity
from homeassistant.core import callback
from homeassistant.helpers.event import (
    TrackTemplate, async_track_state_change_event, async_track_template_result)
from homeassistant.helpers.template import Template

from .widgets import target_is_on, toggle_call

_LOGGER = logging.getLogger(__name__)


class _Slot:
    _attr_should_poll = False
    _attr_has_entity_name = False

    def __init__(self, mgr, spec: dict) -> None:
        self.mgr = mgr
        self.spec = spec
        self._attr_unique_id = spec["uid"]
        self._attr_name = spec["label"]
        self._unsub = None
        self.entity_id = f"{self.platform_kind}.charro_{spec['set']}_{spec['id']}"

    @property
    def extra_state_attributes(self) -> dict:
        return {"charro_set": self.spec["set_name"], "charro_slot": self.spec["id"]}

    def update_spec(self, spec: dict) -> None:
        self.spec = spec
        self._attr_name = spec["label"]
        if self.hass:
            self._track()
            self.async_write_ha_state()

    async def async_added_to_hass(self) -> None:
        self._track()

    async def async_will_remove_from_hass(self) -> None:
        if self._unsub:
            self._unsub()
            self._unsub = None

    def _track(self) -> None:  # pragma: no cover - overridden
        raise NotImplementedError


class CharroWidgetSensor(_Slot, SensorEntity):
    """An info slot: a line of text from its template."""

    platform_kind = "sensor"

    def _track(self) -> None:
        if self._unsub:
            self._unsub()
        tpl = Template(self.spec["template"], self.hass)
        info = async_track_template_result(self.hass, [TrackTemplate(tpl, None)], self._on_result)
        info.async_refresh()
        self._unsub = info.async_remove

    @property
    def icon(self) -> str:
        return self.spec["icon"]

    @callback
    def _on_result(self, event, updates) -> None:
        r = updates[-1].result
        val = "—" if isinstance(r, Exception) else str(r).strip()
        val = val[:255] or "—"
        changed = val != self._attr_native_value
        self._attr_native_value = val
        self.async_write_ha_state()
        if changed and self.spec.get("push") and event is not None:
            self.mgr.request_push(self.spec["set"])


class CharroWidgetSwitch(_Slot, SwitchEntity):
    """A control slot: shows its target on or off; a tap does the slot's job."""

    platform_kind = "switch"
    _momentary = False

    def _track(self) -> None:
        if self._unsub:
            self._unsub()
            self._unsub = None
        t = self.spec.get("target")
        if t:
            self._unsub = async_track_state_change_event(self.hass, [t], self._on_target)

    @callback
    def _on_target(self, event) -> None:
        was = self.is_on
        self.async_write_ha_state()
        if self.spec.get("push") and was != self.is_on:
            self.mgr.request_push(self.spec["set"])

    @property
    def is_on(self) -> bool:
        t = self.spec.get("target")
        if not t:
            return self._momentary
        st = self.hass.states.get(t) if self.hass else None
        return target_is_on(st.state if st else None)

    @property
    def icon(self) -> str:
        return (self.spec.get("icon_on") or self.spec["icon"]) if self.is_on else self.spec["icon"]

    async def _act(self, turn_on: bool) -> None:
        if self.spec.get("actions"):
            from homeassistant.helpers import config_validation as cv
            from homeassistant.helpers.script import Script

            seq = cv.SCRIPT_SCHEMA(self.spec["actions"])
            script = Script(self.hass, seq, f"Charro widget {self.spec['label']}", "charro")
            await script.async_run(context=self._context)
            if not self.spec.get("target"):
                # a run, not a state: flash on, then back off
                self._momentary = True
                self.async_write_ha_state()
                self._momentary = False
                self.async_write_ha_state()
            return
        dom, svc, data = toggle_call(self.spec["target"], turn_on)
        await self.hass.services.async_call(dom, svc, data, blocking=True, context=self._context)

    async def async_turn_on(self, **kwargs) -> None:
        await self._act(True)

    async def async_turn_off(self, **kwargs) -> None:
        await self._act(False)
