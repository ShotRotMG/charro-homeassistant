/* The receiver's own remote under the source remote: inputs, listening
 * modes, and its setup menu - a Denon over the network, anything else
 * through a Harmony hub. */
const T = require("./harness.js");
let fails = 0;
const ok = (c, m) => { if (!c) { fails++; console.log("  FAIL " + m); } else console.log("  ok   " + m); };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m + "  got " + JSON.stringify(a));

const PJ = "switch.theatre_projector", RX = "media_player.denon_avr_x1700h";
window.loadCardHelpers = async () => ({ createCardElement: () => T.el("div") });
const mk = (platform, extra) => {
  const calls = [];
  const h = { calls, callService: async (...a) => { calls.push(a); },
    entities: { [RX]: { platform } },
    states: { [PJ]: { state: "on", attributes: {} },
      [RX]: { state: "on", attributes: { source: "Game", source_list: ["CBL/SAT", "Game", "Media Player", "Blu-ray"],
        sound_mode: "DOLBY SURROUND", sound_mode_list: ["STEREO", "DOLBY SURROUND", "DIRECT"] } } } };
  const v = Object.assign({ receiver_remote: true, source_from: RX, displays: [{ name: "Theatre", screen: PJ, volume: RX }],
    sources: { XBOX: { title: "Xbox", input: "Game" } } }, extra || {});
  return { h, v };
};
async function render(h, v) {
  const c = Object.create(T.CharroVideoCard.prototype);
  c._config = { video: v, room: "theatre" }; c._v = v; c._templates = {}; c._zones = []; c._tabs = false;
  c._wrap = T.el("div"); c._hass = h;
  await c._render();
  return c;
}

(async () => {
  const { h, v } = mk("denonavr");
  const c = await render(h, v);
  const head = () => c._wrap.querySelector(".vrxh");
  ok(!!head() && /Receiver · Game/.test(head().textContent), "a Receiver section, saying its input");
  head().click(); await new Promise((r) => setTimeout(r, 5));
  const tick = () => new Promise((r) => setTimeout(r, 5));
  const dds = () => c._wrap.querySelectorAll(".vrxdd");
  ok(dds().length === 2 && /Input.*Game/.test(dds()[0].textContent), "input is a dropdown showing Game");
  ok(/Listening mode.*DOLBY SURROUND/.test(dds()[1].textContent), "listening mode is a dropdown showing the mode");
  ok(!c._wrap.querySelector(".vrxdi"), "both start closed");
  dds()[0].click(); await tick();
  let items = c._wrap.querySelectorAll(".vrxdi");
  eq(items.map((b) => b.textContent), ["CBL/SAT", "Game", "Media Player", "Blu-ray"], "its inputs");
  ok(items[1].className.includes("cur"), "Game ticked");
  items[3].click(); await tick();
  ok(!c._wrap.querySelector(".vrxdi"), "picking closes it");
  dds()[1].click(); await tick();
  items = c._wrap.querySelectorAll(".vrxdi");
  eq(items.map((b) => b.textContent), ["STEREO", "DOLBY SURROUND", "DIRECT"], "its listening modes");
  items[0].click(); await tick();
  const keys = c._wrap.querySelector(".vrxpad").children;
  eq(keys.map((k) => k.title), ["Setup", "Up", "Info", "Left", "Enter", "Right", "Back", "Down", "Option"], "a menu pad");
  keys[0].click(); keys[1].click(); keys[4].click();
  await new Promise((r) => setTimeout(r, 5));
  eq(h.calls.map((x) => [x[0], x[1], x[2]]), [
    ["media_player", "select_source", { source: "Blu-ray" }],
    ["media_player", "select_sound_mode", { sound_mode: "STEREO" }],
    ["denonavr", "get_command", { command: "/goform/formiPhoneAppDirect.xml?MNMEN%20ON" }],
    ["denonavr", "get_command", { command: "/goform/formiPhoneAppDirect.xml?MNCUP" }],
    ["denonavr", "get_command", { command: "/goform/formiPhoneAppDirect.xml?MNENT" }]],
    "inputs and modes as media_player calls, the menu as Denon's own codes over the network");

  console.log("-- anything else --");
  const o = mk("onkyo");
  let c2 = await render(o.h, o.v);
  c2._wrap.querySelector(".vrxh").click(); await new Promise((r) => setTimeout(r, 5));
  ok(!c2._wrap.querySelector(".vrxpad"), "no Harmony hub named: inputs and modes only, no menu");
  const o2 = mk("onkyo", { receiver_hub: "remote.theatre_harmonyhub", receiver_device: "Pioneer AV Receiver" });
  c2 = await render(o2.h, o2.v);
  c2._wrap.querySelector(".vrxh").click(); await new Promise((r) => setTimeout(r, 5));
  c2._wrap.querySelector(".vrxpad").children[1].click();
  await new Promise((r) => setTimeout(r, 5));
  eq(o2.h.calls.pop().slice(0, 4), ["remote", "send_command",
    { device: "Pioneer AV Receiver", command: "DirectionUp", num_repeats: 1, delay_secs: 0.4, hold_secs: 0 },
    { entity_id: "remote.theatre_harmonyhub" }], "with a hub: the menu goes through Harmony");
  const o3 = mk("denonavr", { receiver_remote: false });
  const c3 = await render(o3.h, o3.v);
  ok(!c3._wrap.querySelector(".vrx"), "a room that doesn't ask gets no receiver section");


  console.log("-- swapping the receiver --");
  const DEN = ["CBL/SAT", "DVD", "Blu-ray", "Game", "Media Player", "TV Audio", "Bluetooth", "AUX1"];
  eq(["SAT", "GAME", "DVD", "STRM"].map((n) => T.rxGuessInput(n, DEN)), ["CBL/SAT", "Game", "DVD", "Media Player"],
    "the Pioneer's inputs guessed as the Denon's");
  const OLD = "media_player.vsx_lx305", NEW = "media_player.denon_avr_x1700h";
  const room = { receiver_entity: OLD, video: { source_from: OLD, volume_display: "db", volume_db_min: -82,
    displays: [{ name: "Theatre", screen: PJ, volume: OLD }],
    sources: { Dish: { input: "SAT", live_input: "SAT" }, XBOX: { input: "GAME", live_input: "GAME" },
      SuperBox: { input: "STRM", volume: OLD } } } };
  const n = T.receiverSwap(room, OLD, NEW, { SAT: "CBL/SAT", GAME: "Game", STRM: "Media Player" });
  eq(n, 4, "four places named the old receiver");
  eq([room.receiver_entity, room.video.source_from, room.video.displays[0].volume, room.video.sources.SuperBox.volume],
    [NEW, NEW, NEW, NEW], "all four now name the Denon");
  eq([room.video.sources.Dish.input, room.video.sources.Dish.live_input, room.video.sources.XBOX.input,
    room.video.sources.SuperBox.input], ["CBL/SAT", "CBL/SAT", "Game", "Media Player"], "and each source its new input");
  ok(!("volume_db_min" in room.video) && room.video.volume_display === "db",
    "the old receiver's dB ends go; dB display stays, with the Denon's own scale");
  console.log(fails ? "\n" + fails + " FAILED" : "\nall passed");
  process.exit(fails ? 1 : 0);
})();

// admins only
{
  const F = T.receiverRemoteFor;
  const r1 = [F({ receiver_remote: true }, { is_admin: false }), F({ receiver_remote: "admin" }, { is_admin: true }),
              F({ receiver_remote: "admin" }, { is_admin: false }), F({ receiver_remote: "admin" }, null), F({}, { is_admin: true })];
  if (JSON.stringify(r1) !== JSON.stringify([true, true, false, false, false])) { console.log("  FAIL admins only " + JSON.stringify(r1)); process.exitCode = 1; }
  else console.log("  ok   true is everyone, \"admin\" is admins only, unset is no one");
}
