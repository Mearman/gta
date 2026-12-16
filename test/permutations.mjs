// Every combination of the inputs reaches exactly one outcome, and every outcome carries the sources it was checked against.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { describe, it } from "node:test";
import { csv, loadData, table } from "../scripts/permutations.mjs";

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

  it("every verdict names sources that were read, each with an address and a Wayback snapshot", () => {
    Object.values(verification.sources).forEach((s) => {
      assert.match(s.url, /^https:\/\//);
      assert.match(s.wayback, /^http:\/\/web\.archive\.org\/web\/\d{14}\//, `${s.name} has a Wayback snapshot`);
    });
    verification.leaves.forEach((l) => {
      assert.ok(VERDICTS.includes(l.verdict), l.path);
      assert.ok(l.agree.length > 0 || l.verdict === "disputed", `${l.path} cites a source`);
      [...l.agree, ...l.dissent].forEach((id) => assert.ok(verification.sources[id] !== undefined, `${id} is a listed source`));
      assert.ok(l.note.length > 0);
    });
    verification.unread.forEach((u) => assert.ok(u.reason.length > 0, `${u.name} says why it was not read`));
  });

  it("a path with dissenting guides says so in its ending text", () => {
    const withDissent = new Set(verification.leaves.filter((l) => l.dissent.length > 0).map((l) => l.path));
    const seen = new Set();
    rows.forEach((r) => {
      const k = r.path.join(" > ");
      if (withDissent.has(k) && r.ending !== undefined && !seen.has(k)) { seen.add(k); assert.match(r.text, /Sources disagree/, k); }
    });
    assert.ok(seen.size > 0);
  });

  it("every combination is listed with the verdict of its path", async () => {
    const lines = (await csv(data)).split("\n");
    assert.equal(lines.length, rows.length + 1);
    assert.ok(lines.slice(1).every((l) => /,"(confirmed|majority|disputed)",/.test(l)));
    assert.ok(lines.slice(1).every((l) => l.split("http://web.archive.org/web/").length > 1 || /,"disputed",/.test(l)), "every combination lists the snapshots of the guides it rests on");
    assert.ok(lines.slice(1).every((l) => l.includes("http://web.archive.org/web/")), "every combination lists at least one snapshot");
  });
});
