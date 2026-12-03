/* What turning a screen on does, given what the room says about it. */
const T = require("./harness.js");
let fails = 0;
const eq = (a, b, m) => { const ok = JSON.stringify(a) === JSON.stringify(b); if (!ok) fails++; console.log((ok ? "  ok   " : "  FAIL ") + m + (ok ? "" : "  got " + JSON.stringify(a))); };
const W = T.wakeAction;
eq(W({ wake_mac: "20:15:de:26:33:fa" }).perform_action, "charro.wake_screen", "a MAC uses Charro's own packet");
eq(W({ wake_mac: "m", wake_broadcast: "192.168.1.255" }).data, { mac: "m", broadcast_address: "192.168.1.255" }, "with the broadcast");
eq(W({ wake_mac: "m", wake_hub: "remote.h" }).perform_action, "charro.wake_screen", "a MAC goes before the hub");
eq(W({ wake_mac: "", wake_hub: "remote.h", wake_device: "LG" }).data.device, "LG", "the hub when there's no MAC");
eq(W({ wake: "script.x", wake_mac: "m" }).perform_action, "script.x", "a script still wins");
eq(W({}).action, "toggle", "nothing set toggles");
eq(T.WAKE_FALLBACK_MS >= 5000, true, "the hub fallback waits long enough for a set to boot");
console.log(fails ? `\n${fails} FAILED` : "\nall passed");
process.exit(fails ? 1 : 0);
