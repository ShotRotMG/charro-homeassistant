/* The Xbox remote's switch: Harmony's infrared, or the network through
 * Home Assistant's Xbox integration, flipped from a chip above the remote
 * and remembered per browser. */
const T = require("./harness.js");
let fails = 0;
const ok = (c, m) => { if (!c) { fails++; console.log("  FAIL " + m); } else console.log("  ok   " + m); };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m + "  got " + JSON.stringify(a));

const PJ = "switch.theatre_projector", RX = "media_player.vsx_lx305", HUB = "remote.theatre_harmonyhub";
const TPL = { xbox: { type: "custom:universal-remote-card", remote_id: "{{remote}}", rows: [["a"]],
  custom_actions: [{ name: "a", tap_action: { action: "perform-action", perform_action: "remote.send_command",
    target: { entity_id: "{{hub}}" }, data: { device: "{{device}}", command: "A" } } }] } };
const VIDEO = { source_from: RX, displays: [{ name: "Theatre", screen: PJ, volume: RX }],
  sources: { XBOX: { title: "Xbox", input: "GAME", use: "xbox", hub: HUB, device: "Microsoft Game Console" } } };
const built = [];
window.loadCardHelpers = async () => ({ createCardElement: (cfg) => { built.push(cfg); return T.el("div"); } });
const store = {};
localStorage.getItem = (k) => (k in store ? store[k] : null);
localStorage.setItem = (k, v) => { store[k] = String(v); };
localStorage.removeItem = (k) => { delete store[k]; };
const hass = { callService: async () => {}, entities: { "remote.xbox": { platform: "xbox" } },
  states: { [PJ]: { state: "on", attributes: {} }, "remote.xbox": { state: "on", attributes: {} },
    [RX]: { state: "on", attributes: { source: "GAME", source_list: ["GAME"] } } } };
async function render() {
  built.length = 0;
  const c = Object.create(T.CharroVideoCard.prototype);
  c._config = { video: VIDEO, room: "theatre" }; c._v = VIDEO; c._templates = TPL; c._zones = []; c._tabs = false;
  c._wrap = T.el("div"); c._hass = hass;
  c._render = c._render.bind(c);
  await c._render();
  return c;
}

(async () => {
  eq(T.xboxNetRemote({ use: "xbox" }, hass), "remote.xbox", "the Xbox integration's remote is found by itself");
  eq(T.xboxNetRemote({ use: "dish" }, hass), "", "only for an Xbox");
  let c = await render();
  const chip = () => c._wrap.querySelector(".vswap").querySelector("button");
  ok(!!c._wrap.querySelector(".vswap"), "an Xbox remote has the switch");
  ok(/Harmony/.test(chip().textContent), "starting on Harmony, as before");
  let card = built.find((x) => x.type === "custom:universal-remote-card");
  eq(card.custom_actions[0].tap_action.target.entity_id, HUB, "buttons go to the Harmony hub");
  chip().click();
  await new Promise((r) => setTimeout(r, 5));
  eq(store["charro-remote-mode:theatre:XBOX"], "net", "tapping it switches to the network, remembered");
  ok(/Network/.test(chip().textContent), "and says Network");
  card = built.filter((x) => x.type === "custom:universal-remote-card").pop();
  const a = card.custom_actions.find((x) => x.name === "xnet_a");
  eq([a.tap_action.target.entity_id, a.tap_action.data.command], ["remote.xbox", "A"], "now A goes to the Xbox over the network");
  const vol = card.custom_actions.find((x) => x.name === "custom_volumeup");
  eq(vol.tap_action.target.entity_id, RX, "volume still goes to the receiver");
  c = await render();
  ok(/Network/.test(chip().textContent), "it stays switched next time the pop-up opens");
  chip().click();
  await new Promise((r) => setTimeout(r, 5));
  ok(!("charro-remote-mode:theatre:XBOX" in store) && /Harmony/.test(chip().textContent), "and switches back");

  console.log(fails ? "\n" + fails + " FAILED" : "\nall passed");
  process.exit(fails ? 1 : 0);
})();
