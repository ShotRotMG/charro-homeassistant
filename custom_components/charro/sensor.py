"""Charro's widget info slots. See widgets.py."""
from .const import DOMAIN


async def async_setup_entry(hass, entry, async_add_entities):
    mgr = hass.data.get(DOMAIN, {}).get("widgets")
    if mgr is not None:
        mgr.register("sensor", async_add_entities)
