/* TV Audio on the receiver shows the TV's own remote. */
const T = require("./harness.js");
let fails = 0;
const eq = (a, b, m) => { const ok = JSON.stringify(a) === JSON.stringify(b); if (!ok) fails++; console.log((ok ? "  ok   " : "  FAIL ") + m + (ok ? "" : "  got " + JSON.stringify(a))); };
let v = { sources: { Dish: { input: "DISH Joey" }, Screen: { view_only: true, media_player: "media_player.lg", use: "lg_webos" } } };
T.tvAudioSet(v, "media_player.lg", "TV Audio");
eq(v.sources.Screen.live_input, "TV Audio", "the existing view-only source gets the TV input");
eq(T.tvAudioInput(v), "TV Audio", "and reads back as on");
T.tvAudioSet(v, "media_player.lg", "");
eq("live_input" in v.sources.Screen, false, "off clears just that");
eq(v.sources.Screen.use, "lg_webos", "and leaves the rest");
v = { sources: { Dish: {} } };
T.tvAudioSet(v, "media_player.lg", "TV Audio");
eq(v.sources.TV, { view_only: true, media_player: "media_player.lg", live_input: "TV Audio" }, "a room without one gets a TV source");
eq(T.tvAudioGuess(["DISH Joey", "Media Player", "TV Audio"]), "TV Audio", "the Denon's name is found");
eq(T.tvAudioGuess(["SAT", "TV"]), "TV", "so is a plain TV");
eq(T.tvAudioGuess(["SAT"]), "", "none when there isn't one");
console.log(fails ? `\n${fails} FAILED` : "\nall passed");
process.exit(fails ? 1 : 0);
