/* Tidy takes out only what does nothing. */
const T = require("./harness.js");
let fails = 0;
const eq = (a, b, m) => { const ok = JSON.stringify(a) === JSON.stringify(b); if (!ok) fails++; console.log((ok ? "  ok   " : "  FAIL ") + m + (ok ? "" : "  got " + JSON.stringify(a))); };
const room = { room: "garage-east", room_name: "Garage East", popup_hash: "#garage-east", page_path: "/d-charro/garage-east",
  hidden: [], cards: {}, tile_size: "", _remotes: [], light_entities: [{ entity: "light.a" }],
  video: { displays: [{ screen: "media_player.tv", wake_hub: "" }], sources: { Dish: { input: "SAT", title: "" } } } };
const { room: out, removed } = T.roomTidy("garage-east", room, {});
eq(removed.map((x) => x.path).sort(), ["cards", "hidden", "page_path", "popup_hash", "tile_size",
  "video/displays/0/wake_hub", "video/sources/Dish/title"].sort(), "what goes");
eq(out.light_entities, room.light_entities, "what stays");
eq("_remotes" in out, true, "load-time keys are left alone");
eq(room.popup_hash, "#garage-east", "the room passed in isn't touched");
eq(T.roomTidy("g", { room_name: "Garage East", popup_hash: "#garage" }, {}).removed, [], "a hash that differs stays");
eq(T.roomTidy("g", { page_path: "/d-charro/g" }, { page_base: "/lovelace" }).removed, [], "a path that differs from the house base stays");
eq(T.roomTidy("g", { page_path: "/lovelace/g" }, { page_base: "/lovelace" }).removed.length, 1, "one that matches it goes");
eq(T.roomTidy("g", { video: { displays: [], sources: {} } }, {}).room, {}, "an emptied video block goes");
console.log(fails ? `\n${fails} FAILED` : "\nall passed");
process.exit(fails ? 1 : 0);
