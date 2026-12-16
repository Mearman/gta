// Every combination of the inputs reaches exactly one outcome, and every outcome carries the sources it was checked against.
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { readFile } from "node:fs/promises";
import { promisify } from "node:util";
import { describe, it } from "node:test";
import { csv, family, loadData, loadRules, predictions, table } from "../scripts/permutations.mjs";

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
      if (withDissent.has(k) && r.ending !== undefined && !seen.has(k)) { seen.add(k); assert.match(r.text, /Sources disagree|Some guides differ/, k); }
    });
    assert.ok(seen.size > 0);
  });

  it("every combination is listed with the verdict of its path", async () => {
    const lines = (await csv(data)).split("\n");
    assert.equal(lines.length, rows.length + 1);
    assert.ok(lines.slice(1).every((l) => /,"(confirmed|majority|disputed)",/.test(l)));
    assert.ok(lines.slice(1).every((l) => l.includes("http://web.archive.org/web/")), "every combination lists at least one snapshot");
  });

  it("every rule of every guide names a guide that is a verified source and an ending the tree has", async () => {
    const rules = await loadRules();
    const endings = new Set();
    rows.forEach((r) => { if (r.ending !== undefined) { endings.add(family(r.ending)); } });
    Object.entries(rules.guides).forEach(([guide, list]) => {
      assert.ok(verification.sources[guide] !== undefined, `${guide} is a listed source`);
      list.forEach((rule) => assert.ok(endings.has(rule.ending), `${guide}: ${rule.ending} is an ending of the tree`));
    });
    Object.keys(verification.sources).forEach((id) => assert.ok(rules.guides[id] !== undefined, `${id} is read, so its rules are encoded`));
    // evaluating every combination resolves every macro, and throws on an unknown one
    rows.forEach((r) => predictions(rules, r));
  });

  it("guides that speak about the same combination agree where the sources are unanimous", async () => {
    const rules = await loadRules();
    const unanimous = [
      [(r) => r.choices["Shoot Mendez or take his deal?"] === "Shoot" && r.choices["Bridge: Swim for It or No Surrender?"] === "No Surrender" && r.checks.relationship === "Hot Together", "Bonnie & Clyde"],
      [(r) => r.choices["Shoot Mendez or take his deal?"] === "Shoot" && r.choices["Bridge: Swim for It or No Surrender?"] === "Swim for It" && r.checks.relationship === "Hot Together" && r.checks.jprofile === "Professional" && r.checks.lprofile === "Professional" && r.checks.savings === "$2M", "Family Reunion"],
    ];
    unanimous.forEach(([select, ending]) => {
      const chosen = rows.filter(select);
      assert.ok(chosen.length > 0);
      chosen.forEach((r) => predictions(rules, r).forEach((p) => assert.ok(p.endings.includes(ending), `${p.guide} for ${r.path.join(" > ")}`)));
    });
  });

  it("a changed rule changes the listing, so the listing reads the rules", async () => {
    const rules = await loadRules();
    const before = rows.filter((r) => predictions(rules, r).some((p) => p.guide === "gtabase" && p.endings.includes("Dead Fish"))).length;
    const changed = structuredClone(rules);
    changed.guides.gtabase = changed.guides.gtabase.filter((rule) => rule.ending !== "Dead Fish");
    const after = rows.filter((r) => predictions(changed, r).some((p) => p.guide === "gtabase" && p.endings.includes("Dead Fish"))).length;
    assert.ok(before > 0 && after === 0);
  });

  it("the listing printed by the script through a pipe is complete", async () => {
    const { stdout } = await promisify(execFile)(process.execPath, [new URL("../scripts/permutations.mjs", import.meta.url).pathname, "--csv"], { maxBuffer: 1 << 28 });
    assert.equal(stdout.trimEnd().split("\n").length, rows.length + 1);
  });

  it("a path that some guide's rules contradict says so in its ending text", async () => {
    const rules = await loadRules();
    const unmarked = new Set();
    rows.forEach((r) => {
      if (r.ending === undefined) { return; }
      const contradicted = predictions(rules, r).some((p) => !p.endings.includes(family(r.ending)));
      if (contradicted && !/Sources disagree|Several guides|Some guides differ/.test(r.text)) { unmarked.add(`${r.ending}: ${r.path.slice(-3).join(" > ")}`); }
    });
    assert.deepEqual([...unmarked], []);
  });
});
