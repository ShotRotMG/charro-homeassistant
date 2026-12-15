"""Charro's widget control slots. See widgets.py."""
from .const import DOMAIN


async def async_setup_entry(hass, entry, async_add_entities):
    mgr = hass.data.get(DOMAIN, {}).get("widgets")
    if mgr is not None:
        mgr.register("switch", async_add_entities)
