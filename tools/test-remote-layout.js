/* The remote layout editor: moving, adding, removing, and saving. */
const T = require("./harness.js");
let fails = 0;
const eq = (a, b, m) => { const ok = JSON.stringify(a) === JSON.stringify(b); if (!ok) fails++; console.log((ok ? "  ok   " : "  FAIL ") + m + (ok ? "" : "  got " + JSON.stringify(a))); };
const rows = [["power", "home"], ["pad"], ["vol", "ch"]];
eq(T.rmMove(rows, "home", { r: 0, i: 1 }, { r: 0, i: 0 }), [["home", "power"], ["pad"], ["vol", "ch"]], "move within a row");
eq(T.rmMove(rows, "power", { r: 0, i: 0 }, { r: 2, i: 1 }), [["home"], ["pad"], ["vol", "power", "ch"]], "move to another row");
eq(T.rmMove(rows, "info", null, { r: 3, i: 0 }), [["power", "home"], ["pad"], ["vol", "ch"], ["info"]], "from Available onto a new row");
eq(T.rmMove([["pad"], ["back"]], "back", { r: 1, i: 0 }, { r: 0, i: 1 }), [["pad", "back"]], "an emptied row closes up");
eq(T.rmRemove(rows, { r: 1, i: 0 }), [["power", "home"], ["vol", "ch"]], "removing the pad");
const av = T.rmAvail(rows, { c1: {} });
eq(["nums", "back", "c1"].every((x) => av.includes(x)) && !av.includes("pad") && !av.includes("up"), true,
  "Available: unplaced blocks, buttons and your own; arrows come with the pad");

(async () => {
  const saved = [];
  const hass = { states: {}, entities: {},
    callWS: async (m) => {
      if (m.type === "charro/get_rooms") return { rooms: {}, house: { page_base: "/x" } };
      if (m.type === "charro/harmony_commands") return { devices: { "Joey DVR IR": ["Select", "cancel"] } };
      if (m.type === "charro/save_house") { saved.push(m.config); return {}; }
      return {};
    } };
  const ed = Object.create(T.CharroRemoteLayoutEditor.prototype);
  ed.attachShadow = function () { this.shadowRoot = T.el("div"); return this.shadowRoot; };
  ed._hass = hass;
  ed._kind = "harmony";
  await ed._load();
  const rowsEls = ed.shadowRoot.querySelector(".rows").children;
  eq(rowsEls.length, T.RM_LAYOUT.length + 1, "a row per layout row, plus New row");
  ed._lay.rows = T.rmMove(ed._lay.rows, "exit", null, { r: 0, i: 99 });
  ed._lay.cmds["Joey DVR IR"] = { back: "cancel" };
  await ed._save();
  eq(saved.length && saved[0].remote_layouts.harmony.rows[0].includes("exit"), true, "saved into the house file");
  eq(saved[0].page_base, "/x", "the rest of the house settings kept");
  eq(saved[0].remote_layouts.harmony.cmds["Joey DVR IR"].back, "cancel", "with the per-device command");
  console.log(fails ? `\n${fails} FAILED` : "\nall passed");
  process.exit(fails ? 1 : 0);
})();
