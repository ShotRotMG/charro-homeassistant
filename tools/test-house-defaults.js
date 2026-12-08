/* House-wide defaults: light cards and TV remotes. */
const T = require("./harness.js");
let fails = 0;
const eq = (a, b, m) => { const ok = JSON.stringify(a) === JSON.stringify(b); if (!ok) fails++; console.log((ok ? "  ok   " : "  FAIL ") + m + (ok ? "" : "  got " + JSON.stringify(a))); };
(async () => {
  const load = (house) => T.fetchAll({ callWS: async () => ({ rooms: {}, house }), states: {} });
  await load({});
  eq(T.lightCard({ entity: "light.a" }).type, "custom:mushroom-light-card", "no house setting: Mushroom, as before");
  eq(T.remoteStyleFor(""), "classic", "and the classic remote");
  await load({ light_render: "color", remote_style: "charro" });
  eq(T.lightCard({ entity: "light.a" }).type, "custom:charro-color-light-card", "house set to Colour: a light with no choice follows");
  eq(T.lightCard({ entity: "light.a", render: "tile" }).type, "tile", "a light's own choice wins");
  eq(T.lightCard({ entity: "switch.a" }).type !== "custom:charro-color-light-card", true, "Colour only for lights");
  eq(T.remoteStyleFor(""), "charro", "house set to Charro: rooms follow");
  eq(T.remoteStyleFor("classic"), "classic", "a room set to Classic keeps it");
  const cards = JSON.stringify(T.remoteCards({ remotes: [{ use: "x" }] }, { x: { rows: [] } }));
  eq(cards.includes("charro-remote-card"), true, "plain remotes follow the house too");
  console.log(fails ? `\n${fails} FAILED` : "\nall passed");
  process.exit(fails ? 1 : 0);
})();
