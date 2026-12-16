// Every combination of the inputs reaches exactly one outcome, and every outcome carries the sources it was checked against.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { describe, it } from "node:test";
import { loadData, table } from "../scripts/permutations.mjs";

const verification = JSON.parse(await readFile(new URL("../data/verification.json", import.meta.url), "utf8"));
const data = await loadData();
const rows = table(data);
const VERDICTS = ["confirmed", "majority", "disputed"];

describe("permutations of the inputs", () => {
  it("every assignment reaches an ending or a recorded disagreement", () => {
    const stuck = rows.filter((r) => r.error !== undefined);
    assert.deepEqual(stuck.slice(0, 3).map((r) => `${r.error} after ${r.path.join(" > ")}`), []);
  });

  it("every path through the tree is verified with the number of combinations it covers", () => {
    const paths = new Map();
    rows.forEach((r) => { const k = r.path.join(" > "); paths.set(k, (paths.get(k) ?? 0) + 1); });
    assert.deepEqual(verification.leaves.map((l) => [l.path, l.count]).sort(), [...paths].sort(), "data/verification.json lists exactly the paths the tree has, with their counts");
    assert.equal(verification.leaves.reduce((n, l) => n + l.count, 0), rows.length);
  });

  it("a path the tree marks as disputed is recorded as disputed, and the reverse", () => {
    const disputed = new Set(rows.filter((r) => r.disputed === true).map((r) => r.path.join(" > ")));
    verification.leaves.forEach((l) => assert.equal(disputed.has(l.path), l.verdict === "disputed", l.path));
  });

  it("every verdict names sources that were read, each with an address and a snapshot or the reason there is none", () => {
    Object.values(verification.sources).forEach((s) => {
      assert.match(s.url, /^https:\/\//);
      assert.ok(s.wayback === null ? typeof s.waybackNote === "string" : /^http:\/\/web\.archive\.org\/web\/\d{14}\//.test(s.wayback), s.name);
    });
    verification.leaves.forEach((l) => {
      assert.ok(VERDICTS.includes(l.verdict), l.path);
      assert.ok(l.agree.length > 0 || l.verdict === "disputed", `${l.path} cites a source`);
      [...l.agree, ...l.dissent].forEach((id) => assert.ok(verification.sources[id] !== undefined, `${id} is a listed source`));
      assert.ok(l.note.length > 0);
    });
    verification.unread.forEach((u) => assert.ok(u.reason.length > 0, `${u.name} says why it was not read`));
  });
});
