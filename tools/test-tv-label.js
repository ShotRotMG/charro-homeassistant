/* The TV chip says what's on. */
const T = require("./harness.js");
let fails = 0;
const eq = (a, b, m) => { const ok = JSON.stringify(a) === JSON.stringify(b); if (!ok) fails++; console.log((ok ? "  ok   " : "  FAIL ") + m + (ok ? "" : "  got " + JSON.stringify(a))); };
const RX = "media_player.denon", TV = "media_player.lg";
const S = { Dish: { input: "DISH Joey", title: "Dish" }, SuperBox: { input: "Media Player" },
  Screen: { view_only: true, live_input: "TV Audio" }, "YouTube TV": { input: "TV Audio", app: "YouTube TV" } };
const st = (tv, tvApp, rx, src) => ({ [TV]: { state: tv, attributes: { source: tvApp } }, [RX]: { state: rx, attributes: { source: src } } });
const L = (s) => T.tvChipLabel(s, TV, RX, S);
eq(L(st("on", "Denon", "on", "DISH Joey")), "Dish", "Dish");
eq(L(st("on", "Denon", "on", "Media Player")), "SuperBox", "SuperBox, by its key when it has no title");
eq(L(st("on", "YouTube TV", "on", "TV Audio")), "YouTube TV", "YouTube TV");
eq(L(st("on", "Netflix", "on", "TV Audio")), "Netflix", "the TV's own app by name");
eq(L(st("off", "", "on", "DISH Joey")), "", "a TV that's off says nothing");
eq(L(st("on", "Live TV", "off", "")), "Live TV", "receiver off: the TV's own source");
eq(L(st("on", "Denon", "on", "Game")), "Game", "an input no source names, as the receiver calls it");
eq(T.tvChipLabel({ [TV]: { state: "on", attributes: { source: "HDMI 1" } }, "select.m": { state: "SAT", attributes: {} } },
  TV, "select.m", { SAT: {} }), "SAT", "a matrix select works the same");
console.log(fails ? `\n${fails} FAILED` : "\nall passed");
process.exit(fails ? 1 : 0);
