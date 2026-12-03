/* The room form shows what the room uses; the page and pop-up fields fold away. */
const T = require("./harness.js");
let fails = 0;
const eq = (a, b, m) => { const ok = JSON.stringify(a) === JSON.stringify(b); if (!ok) fails++; console.log((ok ? "  ok   " : "  FAIL ") + m + (ok ? "" : "  got " + JSON.stringify(a))); };
const titles = (s) => s.map((f) => f.title || f.name);
const room = { room_name: "Den", light_entities: ["light.a"] };
const simple = T.roomFormSchema(room, true, {}, false);
eq(titles(simple), ["room_name", "room_icon", "Page & pop-up", "Lights"], "Simple: name, icon, the folded group, and only what's used");
eq(simple[2].schema.map((f) => f.name), ["tile_size", "popup_hash", "page_path", "popup_width"], "the four page fields are in it");
eq(simple[2].expanded, false, "and it starts closed");
eq(titles(T.roomFormSchema(room, false, {}, false)), ["room_name", "room_icon", "Page & pop-up", "Lights", "Fans", "Climate"], "Everything shows every group");
eq(titles(T.roomFormSchema(room, true, { "form:Fans": true }, false)), ["room_name", "room_icon", "Page & pop-up", "Lights", "Fans"], "a group revealed by its button stays");
eq(T.roomFormSchema(room, true, { "form:Fans": true }, false)[4].expanded, true, "and opens");
eq(titles(T.roomFormSchema({ climate_entity: "climate.x" }, true, {}, false)).includes("Climate"), true, "a single field counts as used");
eq(T.roomFormGroups({ fan_entities: [] }).find((g) => g.title === "Fans").used, false, "an empty list doesn't");
eq(T.PANEL_USED.adv({ sections: ["lights"], layout: [{}] }), false, "sections under a layout don't make Advanced show");
eq(T.PANEL_USED.adv({ sections: ["lights"] }), true, "without one they do");
console.log(fails ? `\n${fails} FAILED` : "\nall passed");
process.exit(fails ? 1 : 0);
