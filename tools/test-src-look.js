/* Source chips: an icon and a colour by what the source is. */
const T = require("./harness.js");
let fails = 0;
const eq = (a, b, m) => { const ok = JSON.stringify(a) === JSON.stringify(b); if (!ok) fails++; console.log((ok ? "  ok   " : "  FAIL ") + m + (ok ? "" : "  got " + JSON.stringify(a))); };
const h = { entities: { "remote.sb": { platform: "androidtv_remote" }, "media_player.lg": { platform: "webostv" } } };
eq(T.srcLook("Screen", { view_only: true, media_player: "media_player.lg" }, h), { icon: "mdi:television", color: "#2b6cf6" }, "the TV: blue");
eq(T.srcLook("YouTube TV", { app: "YouTube TV" }, h).icon, "mdi:youtube-tv", "YouTube TV");
eq(T.srcLook("SuperBox", { remote: "remote.sb", use: "superbox" }, h), { icon: "mdi:android", color: "#2e9d5b" }, "SuperBox: green");
eq(T.srcLook("Dish", { use: "dish", device: "Joey DVR IR" }, h), { icon: "mdi:satellite-variant", color: "#d64545" }, "Dish: red");
eq(T.srcLook("Dish", { use: "dish", icon: "mdi:star", color: "purple" }, h), { icon: "mdi:star", color: "#8e5cf0" }, "its own icon and colour win");
eq(T.srcLook("Samsung", { use: "samsung_tv" }, h).color, "#2b6cf6", "a Samsung TV: blue");
eq(T.srcLook("Thing", {}, h), { icon: "", color: "" }, "nothing known: plain");
console.log(fails ? `\n${fails} FAILED` : "\nall passed");
process.exit(fails ? 1 : 0);
