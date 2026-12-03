/* Media & remotes: one Receiver field keeps the room's three copies in step,
 * and the panel builds with its folds. */
const T = require("./harness.js");
let fails = 0;
const eq = (a, b, m) => { const ok = JSON.stringify(a) === JSON.stringify(b); if (!ok) fails++; console.log((ok ? "  ok   " : "  FAIL ") + m + (ok ? "" : "  got " + JSON.stringify(a))); };
const R = T.receiverSet;
let r = { video: {} };
R(r, "media_player.denon");
eq([r.receiver_entity, r.video.source_from], ["media_player.denon", "media_player.denon"], "a new receiver is where the source is read");
r = { receiver_entity: "media_player.old", video: { source_from: "media_player.old", receiver: "media_player.old" } };
R(r, "media_player.new");
eq([r.receiver_entity, r.video.source_from, "receiver" in r.video], ["media_player.new", "media_player.new", false], "swapping it moves all three");
r = { receiver_entity: "media_player.old", video: { source_from: "select.matrix" } };
R(r, "media_player.new");
eq(r.video.source_from, "select.matrix", "a matrix select set on purpose is left");
r = { receiver_entity: "media_player.old", video: { source_from: "media_player.old" } };
R(r, "");
eq([("receiver_entity" in r), ("source_from" in r.video)], [false, false], "clearing it clears both");
r = {};
R(r, "media_player.x");
eq(r, { receiver_entity: "media_player.x" }, "a room without screens just gets the field");
const hass = { entities: { "media_player.denon": { platform: "denonavr" }, "media_player.denon_ma": { platform: "music_assistant" },
    "media_player.tv": { platform: "webostv" }, "media_player.onk": { platform: "onkyo" } },
  states: { "media_player.denon": { attributes: { friendly_name: "Denon" } },
    "media_player.denon_ma": { attributes: { friendly_name: "Denon (MA)", sound_mode_list: ["x"] } },
    "media_player.tv": { attributes: { friendly_name: "TV" } },
    "media_player.onk": { attributes: { friendly_name: "Onkyo" } },
    "media_player.odd": { attributes: { friendly_name: "Odd", sound_mode_list: ["STEREO"] } } } };
eq(T.receiverChoices(hass, "").map(([id]) => id), ["media_player.denon", "media_player.odd", "media_player.onk"], "receivers by integration or listening modes, not Music Assistant's copy or the TV");
eq(T.receiverChoices(hass, "media_player.tv").some(([id]) => id === "media_player.tv"), true, "the current one is always offered");
console.log(fails ? `\n${fails} FAILED` : "\nall passed");
process.exit(fails ? 1 : 0);
