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
console.log(fails ? `\n${fails} FAILED` : "\nall passed");
process.exit(fails ? 1 : 0);
