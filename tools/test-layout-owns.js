/* A laid-out room has one place for its lights and fans: the layout. */
const T = require("./harness.js");
let fails = 0;
const eq = (a, b, m) => { const ok = JSON.stringify(a) === JSON.stringify(b); if (!ok) fails++; console.log((ok ? "  ok   " : "  FAIL ") + m + (ok ? "" : "  got " + JSON.stringify(a))); };
const titles = (s) => s.map((f) => f.title || f.name);

eq(T.guessLightKey("cover.den_blind"), "shade_entities", "a cover is a shade");
eq(T.guessLightKey("fan.attic"), "fan_entities", "a fan is a fan");
eq(T.guessLightKey("light.master_fan", "Master Fan"), "fan_entities", "a fan on a dimmer by its name");
eq(T.guessLightKey("switch.x", "Courtyard Fountain"), "fountain_entities", "a fountain by its name");
eq(T.guessLightKey("light.path", "Front Path Light"), "landscape_entities", "landscape");
eq(T.guessLightKey("light.cans", "Cans"), "light_entities", "everything else is a light");

const r = { light_entities: [{ entity: "light.a" }], layout: [{ heading: "Bed" }, { group: "", items: [{ entity: "light.a" }] }], hidden: [] };
eq(T.roomAddEntity(r, "light.b", "light_entities"), true, "adds");
eq(r.light_entities.map((l) => l.entity), ["light.a", "light.b"], "into its list");
eq(r.layout[1].items.map((x) => x.entity), ["light.a", "light.b"], "and into the last column");
eq(T.roomAddEntity(r, "light.b", "fan_entities"), false, "not twice, even as another kind");
const flat = { layout: [{ entity: "x" }] };
T.roomAddEntity(flat, "fan.f", "fan_entities");
eq(flat.layout.map((x) => x.entity), ["x", "fan.f"], "onto the end when there's no column");

r.hidden.push({ entity: "light.a" });
T.roomDropEntity(r, "light.a");
eq(r.light_entities.map((l) => l.entity), ["light.b"], "removing takes it out of its list");
eq(r.layout[1].items.map((x) => x.entity), ["light.b"], "out of the layout");
eq(r.hidden, [], "and out of hidden");
T.roomDropEntity(r, "light.b");
eq("light_entities" in r, false, "an emptied list goes");

const laid = { light_entities: ["light.a"], fan_entities: ["fan.f"], climate_entity: "climate.x", layout: [{ entity: "light.a" }] };
eq(titles(T.roomFormSchema(laid, false, {}, false)), ["room_name", "room_icon", "Page & pop-up", "Climate"], "with a layout the form leaves lights and fans to it");
eq(titles(T.roomFormSchema({ light_entities: ["light.a"] }, false, {}, false)).includes("Lights"), true, "without one the form has them");
console.log(fails ? `\n${fails} FAILED` : "\nall passed");
process.exit(fails ? 1 : 0);
