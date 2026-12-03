/* The Charro remote: which driver, what each button calls, and the DOM. */
const T = require("./harness.js");
let fails = 0;
const eq = (a, b, m) => { const ok = JSON.stringify(a) === JSON.stringify(b); if (!ok) fails++; console.log((ok ? "  ok   " : "  FAIL ") + m + (ok ? "" : "  got " + JSON.stringify(a))); };
const hass = { entities: { "remote.hub": { platform: "harmony" }, "remote.sb": { platform: "androidtv_remote" },
  "media_player.lg": { platform: "webostv" }, "remote.atv": { platform: "apple_tv" }, "remote.xb": { platform: "xbox" } },
  states: { "media_player.denon": { state: "on", attributes: { is_volume_muted: false } } } };
const d = { name: "TV", screen: "media_player.lg" };
const dishTpl = { custom_actions: [
  { name: "dish_back", tap_action: { data: { command: "cancel" } } },
  { name: "dish_home", tap_action: { data: { command: "Menu" } } },
  { name: "dish_ondemand", tap_action: { data: { command: "Dish" } } },
  { name: "dish_5", tap_action: { data: { command: "5" } } },
  { name: "dish_recall", tap_action: { data: { command: "ChannelDown" } } },
  { type: "circlepad", name: "dish_circle", tap_action: { data: { command: "Select" } },
    up: { tap_action: { data: { command: "DirectionUp" } } } }] };

console.log("-- drivers --");
const dish = T.rmTarget({ remote: "remote.hub", device: "Joey DVR IR" }, hass, d, dishTpl);
eq([dish.kind, dish.device, dish.cmds.back, dish.cmds.home, dish.cmds.ok, dish.cmds.up, dish.cmds.n5],
  ["harmony", "Joey DVR IR", "cancel", "Menu", "Select", "DirectionUp", "5"], "Dish through Harmony keeps its own commands");
eq(T.rmTarget({ remote: "remote.sb", media_player: "media_player.sb" }, hass, d).kind, "androidtv", "SuperBox: Android TV");
eq(T.rmTarget({ media_player: "media_player.lg", view_only: true }, hass, d).kind, "webos", "the LG's own apps: webOS");
eq(T.rmTarget({ remote: "remote.atv" }, hass, d).kind, "appletv", "Apple TV");
eq(T.rmTarget({ remote: "remote.hub", device: "Xbox" }, hass, d, null, true, "remote.xb").kind, "xbox", "Xbox on the network switch");
eq(T.rmTarget({}, { entities: {}, states: {} }, { name: "x" }), null, "nothing it knows: the old card");

console.log("-- calls --");
eq(T.rmCall(dish, "back"), ["remote", "send_command", { device: "Joey DVR IR", command: "cancel", num_repeats: 1, delay_secs: 0.4, hold_secs: 0 }, { entity_id: "remote.hub" }], "Dish Back is cancel");
eq(T.rmCall({ kind: "webos", player: "media_player.lg" }, "ok"), ["webostv", "button", { entity_id: "media_player.lg", button: "ENTER" }, {}], "LG OK is ENTER");
eq(T.rmCall({ kind: "androidtv", remote: "remote.sb" }, "up"), ["remote", "send_command", { command: "DPAD_UP" }, { entity_id: "remote.sb" }], "SuperBox up");
eq(T.rmCall({ kind: "webos", player: "media_player.lg" }, "vol_up", "media_player.denon"), ["media_player", "volume_up", {}, { entity_id: "media_player.denon" }], "volume goes to the receiver");
eq(T.rmCall({ kind: "xbox", remote: "remote.xb" }, "ch_up"), null, "an Xbox has no channel");
eq(T.rmTarget({ remote: "remote.hub", device: "Microsoft Game Console" }, hass, d).kind, "harmony", "Xbox is Harmony unless switched to the network");
eq(T.rmCall({ kind: "webos" }, "c1", "", { c1: { action: { perform_action: "script.netflix", data: {} } } }), ["script", "netflix", {}, {}], "a custom button calls its own action");


console.log("-- samsung --");
{
  const hs = { entities: { "remote.sam": { platform: "samsungtv_smart" }, "media_player.sam": { platform: "samsungtv_smart" } } };
  const t = T.rmTarget({ remote: "remote.sam", media_player: "media_player.sam", use: "samsung_tv" }, hs, {});
  eq(t, { kind: "samsung", remote: "remote.sam", player: "media_player.sam" }, "a Samsung through Samsung TV Smart");
  eq(T.rmCall(t, "ok"), ["remote", "send_command", { command: "KEY_ENTER" }, { entity_id: "remote.sam" }], "OK is KEY_ENTER");
  eq(T.rmCall(t, "input"), ["remote", "send_command", { command: "KEY_SOURCE" }, { entity_id: "remote.sam" }], "Input is KEY_SOURCE");
  eq(T.rmCall(t, "power"), ["media_player", "toggle", {}, { entity_id: "media_player.sam" }], "power through the media player");
  eq(T.rmCall({ kind: "samsung", remote: "", player: "media_player.sam" }, "back"),
    ["media_player", "play_media", { media_content_type: "send_key", media_content_id: "KEY_RETURN" }, { entity_id: "media_player.sam" }],
    "no remote entity: the key through play_media");
  const cards = T.remoteCards({ remote_style: "charro", remotes: [{ use: "samsung_tv", media_player: "media_player.sam", remote: "remote.sam" }] },
    { samsung_tv: { rows: [["back"]] } });
  const flat = JSON.stringify(cards);
  eq(flat.includes("custom:charro-remote-card"), true, "a room's plain remotes use the Charro remote when it asks");
}
console.log("-- the DOM --");
const calls = [];
const H = { callService: async (...a) => { calls.push(a.slice(0, 3)); }, states: hass.states, entities: hass.entities };
const root = T.charroRemoteDom({ getHass: () => H, target: { kind: "webos", player: "media_player.lg" }, vol: "media_player.denon",
  layout: T.rmLayout("webos", {}) });
const ks = root.querySelectorAll(".k").map((b) => b.title);
eq(ks.includes("Power") && ks.includes("Home") && ks.includes("Back"), true, "top and middle rows are there");
eq(ks.includes("DVR"), false, "a button the LG can't do is left out");
eq(!!root.querySelector(".dpad"), true, "a D-pad");
eq(root.querySelector(".nums").hidden, true, "numbers folded");
const okb = root.querySelector(".ok");
okb.dispatchEvent({ type: "pointerdown", preventDefault() {} });
okb.dispatchEvent({ type: "pointerup" });
root.querySelectorAll(".k").find((b) => b.title === "Volume up").dispatchEvent({ type: "pointerdown", preventDefault() {} });
setTimeout(() => {
  eq(calls, [["webostv", "button", { entity_id: "media_player.lg", button: "ENTER" }], ["media_player", "volume_up", {}]],
    "OK goes to the LG, volume to the Denon");
  const fixed = T.rmLayout("webos", { remote_layouts: { webos: { rows: [["back"]], custom: {} } } });
  eq(fixed.rows, [["back"]], "the house's own layout wins");
  if (fails) { console.log(`\n${fails} FAILED`); process.exit(1); }
}, 10);

// held arrows repeat, and always stop
(async () => {
  const sent = [];
  const H2 = { callService: async (...a) => { sent.push(a[2] && a[2].button); }, states: {}, entities: {} };
  const r2 = T.charroRemoteDom({ getHass: () => H2, target: { kind: "webos", player: "media_player.lg" }, vol: "",
    layout: { rows: [["pad"]], custom: {} } });
  const left = r2.querySelector(".l");
  left.dispatchEvent({ type: "pointerdown", preventDefault() {}, pointerId: 1 });
  await new Promise((r) => setTimeout(r, 950));
  const held = sent.length;
  left.dispatchEvent({ type: "lostpointercapture" });
  await new Promise((r) => setTimeout(r, 600));
  eq(held >= 3 && sent.every((b) => b === "LEFT"), true, "held Left repeats");
  eq(sent.length, held, "and stops the moment the finger is gone");
  console.log(fails ? `\n${fails} FAILED` : "\nall passed");
  process.exit(fails ? 1 : 0);
})();
