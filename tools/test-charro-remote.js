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
  console.log(fails ? `\n${fails} FAILED` : "\nall passed");
  process.exit(fails ? 1 : 0);
}, 10);
