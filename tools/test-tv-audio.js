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

// the card: the receiver is the picker and reports TV Audio -> the Screen source
{
  const RX = "media_player.denon", TV = "media_player.lg";
  const v = { source_from: RX, displays: [{ name: "TV", screen: TV }],
    sources: { Dish: { input: "DISH Joey" }, Screen: { view_only: true, media_player: TV, live_input: "TV Audio" } } };
  const c = Object.create(T.CharroVideoCard.prototype);
  c._v = v; c._config = { video: v };
  c._hass = { states: { [RX]: { state: "on", attributes: { source: "TV Audio", source_list: ["DISH Joey", "TV Audio"] } },
    [TV]: { state: "on", attributes: {} } } };
  eq(c._sourceOf(v.displays[0]), "Screen", "TV Audio on the receiver lands on the TV's own remote");
  c._hass.states[RX].attributes.source = "DISH Joey";
  eq(c._sourceOf(v.displays[0]), "Dish", "and DISH Joey still lands on Dish");
}

// an app source: YouTube TV shares TV Audio with the TV's own apps
{
  const RX = "media_player.denon", TV = "media_player.lg";
  const v = { source_from: RX, displays: [{ name: "TV", screen: TV }],
    sources: { Screen: { view_only: true, media_player: TV, live_input: "TV Audio" },
      "YouTube TV": { input: "TV Audio", app: "YouTube TV", media_player: TV } } };
  const c = Object.create(T.CharroVideoCard.prototype);
  c._v = v; c._config = { video: v };
  c._hass = { states: { [RX]: { state: "on", attributes: { source: "TV Audio" } },
    [TV]: { state: "on", attributes: { source: "YouTube TV" } } } };
  eq(c._sourceOf(v.displays[0]), "YouTube TV", "TV on YouTube TV: the YouTube TV source");
  c._hass.states[TV].attributes.source = "Netflix";
  eq(c._sourceOf(v.displays[0]), "Screen", "TV on anything else: the TV's own apps");
  eq(T.appPick(["a"], {}, ""), "a", "one match is that match");
}

// picking it: the receiver to TV Audio, then the app on the TV
(async () => {
  const RX = "media_player.denon", TV = "media_player.lg";
  const v = { source_from: RX, displays: [{ name: "TV", screen: TV }],
    sources: { "YouTube TV": { input: "TV Audio", app: "YouTube TV", media_player: TV } } };
  const calls = [];
  const c = Object.create(T.CharroVideoCard.prototype);
  c._v = v; c._config = { video: v }; c._render = () => {};
  c._hass = { callService: async (...a) => { calls.push([a[1], a[2], a[3] && a[3].entity_id]); },
    states: { [RX]: { state: "on", attributes: { source: "DISH Joey", source_list: ["DISH Joey", "TV Audio"] } },
      [TV]: { state: "on", attributes: { source: "Live TV" } } } };
  c._focusName = () => "TV"; c._display = () => v.displays[0];
  await c._pickSource("YouTube TV");
  const picks = calls.filter((x) => x[0] === "select_source");
  eq(picks, [["select_source", { source: "TV Audio" }, RX], ["select_source", { source: "YouTube TV" }, TV]],
    "picking YouTube TV: the Denon to TV Audio, then the app on the LG");

// leaving YouTube TV for the SuperBox: the TV goes back to the Denon's input
{
  const RX = "media_player.denon", TV = "media_player.lg";
  const v = { source_from: RX, displays: [{ name: "TV", screen: TV }],
    sources: { SuperBox: { input: "Media Player" }, "YouTube TV": { input: "TV Audio", app: "YouTube TV", media_player: TV } } };
  const calls = [];
  const c = Object.create(T.CharroVideoCard.prototype);
  c._v = v; c._config = { video: v }; c._render = () => {};
  c._hass = { callService: async (...a) => { calls.push([a[1], a[2], a[3] && a[3].entity_id]); },
    states: { [RX]: { state: "on", attributes: { source: "TV Audio", source_list: ["Media Player", "TV Audio"] } },
      [TV]: { state: "on", attributes: { source: "YouTube TV", source_list: ["Denon", "HDMI 1", "YouTube TV"] } } } };
  c._focusName = () => "TV"; c._display = () => v.displays[0];
  await c._pickSource("SuperBox");
  eq(calls.filter((x) => x[0] === "select_source"),
    [["select_source", { source: "Denon" }, TV], ["select_source", { source: "Media Player" }, RX]],
    "the LG back to its Denon input first, then the Denon to Media Player");
  eq(T.tvInputFor({ tv_input: "HDMI 3" }, ["Denon"]), "HDMI 3", "a screen's own setting wins");
  eq(T.tvInputFor({}, ["HDMI 1", "HDMI 2"]), "", "no guess when nothing names the receiver");
}

// picking Screen (the TV's own apps): the Denon goes to TV Audio
{
  const RX = "media_player.denon", TV = "media_player.lg";
  const v = { source_from: RX, displays: [{ name: "TV", screen: TV }],
    sources: { SuperBox: { input: "Media Player" }, Screen: { view_only: true, live_input: "TV Audio", media_player: TV } } };
  const calls = [];
  const c = Object.create(T.CharroVideoCard.prototype);
  c._v = v; c._config = { video: v }; c._render = () => {};
  c._hass = { callService: async (...a) => { calls.push([a[1], a[2], a[3] && a[3].entity_id]); },
    states: { [RX]: { state: "on", attributes: { source: "Media Player", source_list: ["Media Player", "TV Audio"] } },
      [TV]: { state: "on", attributes: { source: "Netflix" } } } };
  c._focusName = () => "TV"; c._display = () => v.displays[0];
  await c._pickSource("Screen");
  eq(calls.filter((x) => x[0] === "select_source"), [["select_source", { source: "TV Audio" }, RX]], "Screen puts the Denon on TV Audio");
}

// receiver off, TV on: the TV's own remote, not Off
{
  const RX = "media_player.denon", TV = "media_player.lg";
  const v = { source_from: RX, displays: [{ name: "TV", screen: TV }],
    sources: { Screen: { view_only: true, live_input: "TV Audio", media_player: TV },
      "YouTube TV": { input: "TV Audio", app: "YouTube TV", media_player: TV }, Dish: { input: "DISH Joey" } } };
  const c = Object.create(T.CharroVideoCard.prototype);
  c._v = v; c._config = { video: v };
  c._hass = { states: { [RX]: { state: "off", attributes: {} }, [TV]: { state: "paused", attributes: { source: "YouTube TV" } } } };
  eq(c._sourceOf(v.displays[0]), "YouTube TV", "receiver off, TV in YouTube TV: the YouTube TV remote");
  c._hass.states[TV].attributes.source = "Netflix";
  eq(c._sourceOf(v.displays[0]), "Screen", "in another app: the TV's own remote");
  c._hass.states[TV].state = "off";
  eq(c._sourceOf(v.displays[0]), "Off", "both off: Off");
}

// receiver not reporting, TV on its input: the last source picked
{
  const RX = "media_player.denon", TV = "media_player.lg";
  const v = { source_from: RX, displays: [{ name: "TV", screen: TV }],
    sources: { Screen: { view_only: true, live_input: "TV Audio", media_player: TV }, Dish: { input: "DISH Joey" } } };
  const c = Object.create(T.CharroVideoCard.prototype);
  c._v = v; c._config = { video: v, room: "master" };
  c._hass = { states: { [RX]: { state: "off", attributes: {} },
    [TV]: { state: "on", attributes: { source: "AVR-X1700H", source_list: ["AVR-X1700H", "YouTube TV"] } } } };
  c._picked = "Dish";
  eq(c._sourceOf(v.displays[0]), "Dish", "the Denon gone quiet, TV on its input: the Dish remote, as last picked");
  c._hass.states[TV].attributes.source = "Netflix";
  eq(c._sourceOf(v.displays[0]), "Screen", "TV in an app: the TV's own remote");
}
  console.log(fails ? `\n${fails} FAILED` : "\nall passed");
  process.exit(fails ? 1 : 0);
})();
