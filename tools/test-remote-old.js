/* The Charro remote copies each device's old remote. */
const T = require("./harness.js");
let fails = 0;
const eq = (a, b, m) => { const ok = JSON.stringify(a) === JSON.stringify(b); if (!ok) fails++; console.log((ok ? "  ok   " : "  FAIL ") + m + (ok ? "" : "  got " + JSON.stringify(a))); };
const lg = { rows: [["back", "custom_power", "menu", "home", "source"], ["circlepad"],
  ["rewind", "play_pause", "fast_forward", "volume_down", "volume_mute", "volume_up"]], custom_actions: [{ name: "custom_power" }] };
eq(T.rmFromTemplate(lg).rows, [["back", "power", "menu", "home", "input"], ["pad"],
  ["rewind", "play_pause", "ff", "vol_down", "mute", "vol_up"]], "the LG's three rows");
const sb = { rows: [["back", "power", "menu", "home"], ["circlepad"], ["rewind", "play_pause", "fast_forward", "custom_down", "custom_mute", "custom_up"]],
  custom_actions: [{ name: "custom_down", tap_action: { service: "media_player.volume_down" } },
    { name: "custom_mute", tap_action: { service: "media_player.volume_mute" } },
    { name: "custom_up", tap_action: { service: "media_player.volume_up" } }] };
eq(T.rmFromTemplate(sb).rows[2], ["rewind", "play_pause", "ff", "vol_down", "mute", "vol_up"], "the SuperBox's volume buttons");
const dish = { rows: [["dish_back", "dish_dvr", "dish_home", "dish_info", "dish_guide"], ["dish_circle"],
  ["dish_rewind", "dish_skipback", "dish_pause", "dish_skipforward", "dish_fastforward"],
  ["custom_volumedown", "text_volume", "custom_volumeup", "dish_recall", "dish_channeldown", "text_channel", "dish_channelup"],
  ["dish_1", "dish_2", "dish_3"], [null, "dish_0", null]],
  custom_actions: [{ name: "dish_circle", type: "circlepad" }, { name: "dish_home", icon: "mdi:kangaroo" },
    { name: "dish_dvr" }, { name: "dish_guide" }] };
const d = T.rmFromTemplate(dish);
eq(d.rows, [["back", "dvr", "home", "info", "guide"], ["pad"], ["rewind", "skip_back", "play_pause", "skip_fwd", "ff"],
  ["vol_down", "vol_up", "ch_down", "ch_up"], ["n1", "n2", "n3"], ["_", "n0", "_"]], "Dish's rows, number pad and all");
eq(d.look.home, { icon: "mdi:kangaroo" }, "its own icons");
eq(d.look.dvr, { label: "DVR" }, "and its text buttons");
eq(T.rmLayout("harmony", {}, dish).rows[0][0], "back", "the old remote is the default");
eq(T.rmLayout("harmony", { remote_layouts: { harmony: { rows: [["ok"]] } } }, dish).rows, [["ok"]], "a saved layout still wins");
const root = T.charroRemoteDom({ getHass: () => ({ states: {}, callService: () => Promise.resolve() }),
  target: { kind: "harmony", remote: "remote.hub", device: "Joey", cmds: {} }, vol: "media_player.denon", layout: d });
eq(root.querySelectorAll(".k").filter((k) => !k.className.includes("gap")).length >= 18, true, "drawn: the buttons, numbers in rows");
eq(root.querySelectorAll(".k").some((k) => k.title === "DVR" && k.textContent === "DVR"), true, "DVR as text, as before");

const atv = { rows: [["menu", "power", "top_menu", "home"], ["circlepad"], ["rewind", "previous", "play_pause", "next", "fast_forward"],
  ["custom_down", "custom_mute", "custom_up"]],
  custom_actions: [{ name: "menu", icon: "mdi:arrow-left" }, { name: "custom_down", tap_action: { service: "media_player.volume_down" } },
    { name: "custom_mute", tap_action: { service: "media_player.volume_mute" } }, { name: "custom_up", tap_action: { service: "media_player.volume_up" } }] };
eq(T.rmFromTemplate(atv).rows[0], ["back", "power", "top_menu", "home"], "Apple TV: its Menu is Back, and Top menu stays");
eq(T.rmCall({ kind: "appletv", remote: "remote.atv" }, "top_menu"), ["remote", "send_command", { command: "top_menu" }, { entity_id: "remote.atv" }], "Top menu sends top_menu");
const xbox = { rows: [["xbox_back", "xbox_home", "xbox_menu"], ["xbox_circle"], [null, "xbox_y", null], ["xbox_x", null, "xbox_b"], [null, "xbox_a", null],
  ["custom_volumedown", "custom_volumeup"]],
  custom_actions: [{ name: "xbox_circle", type: "circlepad", tap_action: { data: { command: "A" } } },
    { name: "xbox_home", icon: "mdi:microsoft-xbox", tap_action: { data: { command: "Xbox" } } },
    { name: "xbox_y", icon: "mdi:alpha-y-circle-outline", tap_action: { data: { command: "Y" } } },
    { name: "custom_volumedown", tap_action: { perform_action: "media_player.volume_down" } },
    { name: "custom_volumeup", tap_action: { perform_action: "media_player.volume_up" } }] };
eq(T.rmFromTemplate(xbox).rows.slice(2, 5), [["_", "xy", "_"], ["xx", "_", "xb"], ["_", "xa", "_"]], "Xbox: the A/B/X/Y diamond");
const xt = T.rmTarget({ remote: "remote.hub", device: "Microsoft Game Console" }, { entities: { "remote.hub": { platform: "harmony" } } }, {}, xbox);
eq([xt.cmds.home, xt.cmds.xy], ["Xbox", "Y"], "its Harmony commands come along");
console.log(fails ? `\n${fails} FAILED` : "\nall passed");
process.exit(fails ? 1 : 0);
