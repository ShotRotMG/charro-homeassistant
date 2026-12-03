/* The tile: the TV's chip while it's on, the receiver's only when it's off. */
const T = require("./harness.js");
let fails = 0;
const eq = (a, b, m) => { const ok = JSON.stringify(a) === JSON.stringify(b); if (!ok) fails++; console.log((ok ? "  ok   " : "  FAIL ") + m + (ok ? "" : "  got " + JSON.stringify(a))); };
const r = { room_name: "Master", tv_entity: "media_player.lg", receiver_entity: "media_player.denon" };
const hass = (tv, rx) => ({ states: {
  "media_player.lg": { state: tv, attributes: {} },
  "media_player.denon": { state: rx, attributes: { source: "TV Audio" } } } });
const keys = (h) => T.roomChips(r, h).map((c) => c.key).filter((k) => /tv|receiver/.test(k));
eq(keys(hass("on", "on")).some((k) => /receiver/.test(k)), false, "TV on: no receiver chip");
eq(keys(hass("on", "on")).some((k) => /tv/.test(k)), true, "TV on: the TV chip");
eq(keys(hass("off", "on")).some((k) => /receiver/.test(k)), true, "TV off, receiver on: the receiver chip");
console.log(fails ? `\n${fails} FAILED` : "\nall passed");
process.exit(fails ? 1 : 0);
