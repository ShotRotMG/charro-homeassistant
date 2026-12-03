/* A TV going playing -> paused -> idle is not a reason to redraw the remote. */
const T = require("./harness.js");
let fails = 0;
const eq = (a, b, m) => { const ok = JSON.stringify(a) === JSON.stringify(b); if (!ok) fails++; console.log((ok ? "  ok   " : "  FAIL ") + m + (ok ? "" : "  got " + JSON.stringify(a))); };
const RX = "media_player.denon", TV = "media_player.lg";
const v = { source_from: RX, displays: [{ name: "TV", screen: TV }], sources: {} };
const c = Object.create(T.CharroVideoCard.prototype);
c._v = v;
const st = (tvState, title) => ({ states: { [RX]: { state: "on", attributes: { source: "TV Audio" } },
  [TV]: { state: tvState, attributes: { source: "YouTube TV", media_title: title } } } });
c._hass = st("playing", "News"); const a = c._sig();
c._hass = st("paused", "Other show"); const b = c._sig();
c._hass = st("idle", "News"); const d = c._sig();
eq(a === b && b === d, true, "playing, paused and idle with any title are the same picture");
c._hass = st("off", "News");
eq(c._sig() !== a, true, "off is a different one");
c._hass = { states: { [RX]: { state: "on", attributes: { source: "NET", media_title: "Song A" } }, [TV]: { state: "off", attributes: {} } } };
const m1 = c._sig();
c._hass.states[RX].attributes.media_title = "Song B";
eq(c._sig() !== m1, true, "a new song on the receiver still redraws the music panel");
console.log(fails ? `\n${fails} FAILED` : "\nall passed");
process.exit(fails ? 1 : 0);
