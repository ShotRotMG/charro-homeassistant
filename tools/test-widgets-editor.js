/* The Widgets tab: templates it writes, and the editor builds and saves. */
const T = require("./harness.js");
let fails = 0;
const eq = (a, b, m) => { const ok = JSON.stringify(a) === JSON.stringify(b); if (!ok) fails++; console.log((ok ? "  ok   " : "  FAIL ") + m + (ok ? "" : "  got " + JSON.stringify(a))); };
eq(T.wgEntityTemplate("sensor.pool_temp").includes("states('sensor.pool_temp')"), true, "an entity's state, with its unit");
eq(T.wgEntityTemplate("media_player.tv").includes("state_attr('media_player.tv', 'source')"), true, "a TV says its source");
eq(T.wgEntityTemplate("cover.west").includes("relative_time"), true, "a garage says how long it's been open");
const r = { tv_entity: "media_player.lg", light_entities: [{ entity: "light.a" }, "light.b"], alert_sensors: ["binary_sensor.door"] };
const t = T.wgRoomTemplate(r);
eq(["media_player.lg", "light.a", "light.b", "binary_sensor.door", "All quiet"].every((x) => t.includes(x)), true, "a room: TV, lights and doors");
eq(T.wgRoomTemplate(null), "", "no room, no template");
(async () => {
  const saved = [];
  const hass = { states: {}, entities: {}, connection: { subscribeMessage: async () => () => {} },
    callWS: async (m) => {
      if (m.type === "charro/get_rooms") return { rooms: { master: { room_name: "Master", tv_entity: "media_player.lg" } },
        notify: { people: [{ key: "dad", name: "Jay" }] },
        widgets: { sets: { dad: { name: "Dad", people: ["dad"], slots: [{ id: "tv", label: "TV", template: "{{ 1 }}" }] } } } };
      if (m.type === "charro/save_widgets") { saved.push(m.config); return { entities: ["sensor.charro_dad_tv"] }; }
      return {};
    } };
  const ed = Object.create(T.CharroWidgetsEditor.prototype);
  ed.attachShadow = function () { this.shadowRoot = T.el("div"); return this.shadowRoot; };
  ed._hass = hass;
  await ed._load();
  eq(ed._set, "dad", "opens on the first set");
  eq(ed.shadowRoot.querySelectorAll(".slot").length, 1, "its slot is drawn");
  ed._cfg.sets.dad.slots.push({ id: "garage", label: "Garage", kind: "control", target: "cover.west" });
  await ed._save();
  eq(saved[0].sets.dad.slots.map((x) => x.id), ["tv", "garage"], "saved with the new slot");
  console.log(fails ? `\n${fails} FAILED` : "\nall passed");
  process.exit(fails ? 1 : 0);
})();
