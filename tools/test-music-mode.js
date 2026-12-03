/* Music mode: a receiver on NET / AirPlay is music, not a screen source. */
const T = require("./harness.js");
let fails = 0;
const eq = (a, b, m) => { const ok = JSON.stringify(a) === JSON.stringify(b); if (!ok) fails++; console.log((ok ? "  ok   " : "  FAIL ") + m + (ok ? "" : "  got " + JSON.stringify(a))); };
eq(T.charroMusic("NET"), "Music", "NET is music");
eq(T.charroMusic("airplay"), "Music", "any case");
eq(T.charroMusic("DISH Joey"), "", "a source isn't");
eq(T.charroMusic("NET", [], "Music"), "", "an empty list turns it off");
eq(T.charroMusic("Media Player", ["Media Player"], "Tunes"), "Tunes", "the room's own list and name");
const RX = "media_player.denon";
const h = (state, src, extra) => ({ states: { [RX]: { state, attributes: Object.assign({ source: src }, extra || {}) } } });
eq(T.musicNow({}, h("playing", "NET", { media_title: "Billie Jean", media_artist: "Michael Jackson" }), RX),
  { rx: RX, name: "Music", source: "NET", state: "playing", title: "Billie Jean", artist: "Michael Jackson", album: "", pic: "",
    can: { prev: false, next: false, pause: false } },
  "what's playing");
eq(T.musicNow({}, h("off", "NET"), RX), null, "a receiver that's off plays nothing");
eq(T.musicNow({}, h("playing", "NET", { media_title: "NET" }), RX).title, "", "a Denon on AirPlay: the title 'NET' is no title");
eq(T.musicNow({}, h("playing", "NET", { supported_features: 69004 }), RX).can, { prev: false, next: false, pause: false },
  "the X1700H on NET takes no skip or pause, so none is drawn");
eq(T.musicNow({}, h("playing", "HEOS Music", { supported_features: 16 | 32 | 1 }), RX).can, { prev: true, next: true, pause: true },
  "one that does gets them");
const room = { tv_entity: "media_player.lg", receiver_entity: RX };
const hs = { states: { "media_player.lg": { state: "playing", attributes: {} }, [RX]: { state: "playing", attributes: { source: "NET" } } } };
eq(T.roomChips(room, hs).some((c) => c.key === "receiver_entity" && c.icon === "mdi:music"), true, "the Music chip shows even with the TV on");
eq(T.musicNow({}, h("on", "TV Audio"), RX), null, "TV Audio isn't music");


// volume: with a receiver in the middle, the bar is the receiver's, not the TV's
{
  const room = { receiver_entity: "media_player.denon", video: { source_from: "media_player.denon", keep_together: true,
    displays: [{ name: "TV", screen: "media_player.lg" }], sources: { Dish: { input: "DISH Joey" }, SB: { media_player: "media_player.sb" } } } };
  const d = T.avFill(room).video.displays[0];
  eq(T.volumeFor(d, room.video.sources.Dish), "media_player.denon", "Dish: the Denon, not the LG");
  eq(T.volumeFor(d, room.video.sources.SB), "media_player.denon", "SuperBox: the Denon, not the box");
  eq(T.volumeFor(d, { volume: "media_player.x" }), "media_player.x", "a source's own volume still wins");
  const plain = { receiver_entity: "media_player.denon", video: { displays: [{ name: "TV", screen: "media_player.lg" }], sources: {} } };
  eq(T.volumeFor(T.avFill(plain).video.displays[0], {}), "media_player.lg", "a TV that plays through its own speakers keeps its volume");
}

/* the card: TV off, receiver on NET -> the music panel, no "no remote" note */
(async () => {
  window.loadCardHelpers = async () => ({ createCardElement: () => T.el("div") });
  const TV = "media_player.lg";
  const v = { source_from: RX, displays: [{ name: "TV", screen: TV }], sources: { Dish: { input: "DISH Joey" } } };
  const hh = { callService: async () => {}, entities: {}, states: {
    [RX]: { state: "playing", attributes: { source: "NET", source_list: ["DISH Joey", "NET"], media_title: "Billie Jean", volume_level: 0.4 } },
    [TV]: { state: "off", attributes: {} } } };
  const c = Object.create(T.CharroVideoCard.prototype);
  c._config = { video: v, room: "master" }; c._v = v; c._templates = {}; c._zones = []; c._tabs = false;
  c._wrap = T.el("div"); c._hass = hh;
  await c._render();
  const m = c._wrap.querySelector(".vmusic");
  eq(!!m, true, "the music panel shows");
  eq(m && /Billie Jean/.test(m.textContent), true, "with the song");
  eq(!!(m && m.querySelector(".vvol")), true, "and the receiver's volume");
  eq(c._wrap.querySelectorAll(".vnote").some((n) => /No remote/.test(n.textContent)), false, "and no 'no remote' note");
  eq(!!c._wrap.querySelector(".vmc"), false, "no skip buttons the receiver can't do");
  console.log(fails ? `\n${fails} FAILED` : "\nall passed");
  process.exit(fails ? 1 : 0);
})();
