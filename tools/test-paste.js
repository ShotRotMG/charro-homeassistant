/* The Paste tab: a block from Claude replaces exactly what it names. */
const T = require("./harness.js");
let fails = 0;
const ok = (c, m) => { if (!c) { fails++; console.log("  FAIL " + m); } else console.log("  ok   " + m); };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m + "  got " + JSON.stringify(a));
const throws = (f, re, m) => { try { f(); ok(false, m + " (did not throw)"); } catch (e) { ok(re.test(e.message), m + "  said " + e.message); } };

/* reading what people paste */
const fenced = "Here you go:\n```json\n{ \"charro\": \"paste\", \"room\": \"master\", \"set\": { \"tv_entity\": \"media_player.tv\", } }\n```\nthat's it";
const [op] = T.pasteParse(fenced);
eq([op.kind, op.key], ["room", "master"], "fences, chatter and a trailing comma are all fine");
eq(op.sets, [[["tv_entity"], "media_player.tv"]], "a top-level key is one block");
eq(T.pasteParse('{"to":"house","set":{"phone_top_clear":120}}')[0].kind, "house", "to: house");
eq(T.pasteParse('[{"room":"a","set":{"x":1}},{"to":"chips","remove":["y"]}]').length, 2, "a list does several");
eq(T.pasteParse('{"room":"a","set":{"video/displays/0/wake_hub":null}}')[0].removes,
  [["video", "displays", 0, "wake_hub"]], "null in set removes, numbers are list positions");
throws(() => T.pasteParse(""), /Paste/, "empty");
throws(() => T.pasteParse("hello"), /no \{ \}/, "no block");
throws(() => T.pasteParse('{"set":{"x":1}}'), /which room/, "no target");
throws(() => T.pasteParse('{"room":"Master Bed","set":{"x":1}}'), /room key/, "a bad room key");
throws(() => T.pasteParse('{"room":"a"}'), /Nothing to change/, "nothing to change");

/* applying */
const cur = { room_name: "Master", tv_entity: "old", video: { displays: [{ screen: "s", wake_hub: "h" }], keep_together: true } };
const ops = T.pasteParse(JSON.stringify({ room: "master",
  set: { video: { displays: [{ screen: "new" }] }, receiver_entity: "media_player.denon", tv_entity: "old",
    "video/displays/0/wake_hub": null },
  remove: ["nothere"] }));
const r = T.pasteApply(cur, ops[0]);
eq(r.cfg.video, { displays: [{ screen: "new" }] }, "a named block is replaced whole");
eq(r.cfg.receiver_entity, "media_player.denon", "a new key is added");
eq(r.cfg.room_name, "Master", "keys it doesn't name are kept");
eq(cur.video.displays[0].screen, "s", "the original is not touched");
eq(r.changes.map((c) => c.kind), ["replace", "add", "same", "same", "same"], "what changed is reported");
const r2 = T.pasteApply(cur, T.pasteParse('{"room":"m","set":{"video/displays/0/wake_hub":"remote.x","video/sources/Dish/input":"DISH Joey"}}')[0]);
eq(r2.cfg.video.displays[0], { screen: "s", wake_hub: "remote.x" }, "a path reaches inside a block");
eq(r2.cfg.video.sources, { Dish: { input: "DISH Joey" } }, "and makes what is missing on the way");
const r3 = T.pasteApply({ a: [1, 2, 3] }, T.pasteParse('{"room":"m","remove":["a/1"]}')[0]);
eq(r3.cfg.a, [1, 3], "removing a list item closes the gap");
eq(T.pasteCurrent({ rooms: { m: { x: 1 } }, house: { y: 2 } }, { kind: "room", key: "m" }), { x: 1 }, "a room comes from rooms");
eq(T.pasteCurrent({ rooms: {}, house: { y: 2 } }, { kind: "house", key: "house" }), { y: 2 }, "the house from house");
eq(T.pasteCurrent({ rooms: {} }, { kind: "chips", key: "chips" }), {}, "a missing file reads as empty");

console.log(fails ? `\n${fails} FAILED` : "\nall passed");
process.exit(fails ? 1 : 0);
