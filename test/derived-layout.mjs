// The gates, forks and rows are derived from data/endings.json, never from the names in it: the same tree with every label
// renamed draws the same diagram, and a page built from it throws nothing.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { after, before, describe, it } from "node:test";
import { assemble } from "../scripts/assemble.mjs";
import { SPOILER_KEY, startHarness } from "./helpers.mjs";

const read = (path) => readFile(new URL(path, import.meta.url), "utf8");
const parts = { page: await read("../src/index.html"), css: await read("../src/styles.css"), js: await read("../src/app.js") };
const data = JSON.parse(await read("../data/endings.json"));

/** Every label the tree and the level lists name: answers, questions, endings, credits scenes and levels. */
function labelsOf(d) {
  const found = new Set();
  const walk = (n) => {
    if (n.choice !== undefined) { found.add(n.choice); }
    if (n.creditsOf !== undefined) { found.add(n.creditsOf); }
    if (n.ending !== undefined) { found.add(n.ending); }
    if (n.creditsScene !== undefined) { found.add(n.creditsScene); }
    (n.branches ?? []).forEach((b) => { found.add(b.answer); walk(b.then); });
  };
  walk(d.tree);
  Object.values(d.levels).forEach((l) => l.forEach((x) => found.add(x)));
  Object.entries(d.aliases).forEach(([k, v]) => { found.add(k); v.forEach((x) => found.add(x)); });
  return found;
}

/** The same data with every label replaced by a different one, wherever that exact label appears as a string or a key. */
function renamed(d) {
  const labels = labelsOf(d);
  const levels = new Set(Object.values(d.levels).flat());
  // a range such as "Violent / Psycho" is its levels joined, so it follows them
  const swap = (s) => {
    const parts = s.split(" / ");
    if (parts.every((p) => levels.has(p))) { return parts.map((p) => `${p} (renamed)`).join(" / "); }
    return labels.has(s) ? `${s} (renamed)` : s;
  };
  const map = (v) => {
    if (typeof v === "string") { return swap(v); }
    if (Array.isArray(v)) { return v.map(map); }
    if (v !== null && typeof v === "object") { return Object.fromEntries(Object.entries(v).map(([k, x]) => [swap(k), map(x)])); }
    return v;
  };
  return map(d);
}

let plain, other;
before(async () => {
  plain = await startHarness(assemble({ ...parts, data }));
  other = await startHarness(assemble({ ...parts, data: renamed(data) }));
});
after(async () => { await plain?.close(); await other?.close(); });

/** What a page draws, without the words: the counts of each kind of node, and every console error. */
async function shape(harness, view) {
  const context = await harness.browser.newContext({ viewport: { width: 1440, height: 900 } });
  await context.addInitScript((key) => localStorage.setItem(key, "1"), SPOILER_KEY);
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => { if (m.type() === "error") { errors.push(m.text()); } });
  await page.goto(harness.origin);
  // a page that throws while it builds has no rows: its errors are the finding, so a missing row does not hide them
  await page.waitForSelector("#hybrid .erow", { timeout: 5000 }).catch((e) => { errors.push(`no ending row: ${e.message.split("\n")[0]}`); });
  await page.evaluate((v) => document.getElementById(`t-${v}`).click(), view);
  await page.waitForTimeout(300);
  const counts = await page.evaluate(() => {
    const n = (sel) => document.querySelectorAll(sel).length;
    const titled = (re) => [...document.querySelectorAll("svg path title")].filter((t) => re.test(t.textContent)).length;
    return { forks: n("#hybrid .fork"), opts: n("#hybrid .opt"), amps: n("#hybrid .famp"), rows: n("#hybrid .erow"), shared: n("#hybrid .erow.shr"), and: titled(/^AND gate/), or: titled(/^OR gate/), matrixRows: n("#matrix tr") };
  });
  await context.close();
  return { counts, errors };
}

describe("a tree with every label renamed", () => {
  for (const view of ["hybrid", "matrix"]) {
    it(`draws the same ${view} view and throws nothing`, async () => {
      const [a, b] = [await shape(plain, view), await shape(other, view)];
      assert.deepEqual(a.errors, [], "the real data draws without errors");
      assert.deepEqual(b.errors, [], "the renamed data draws without errors");
      assert.deepEqual(b.counts, a.counts, "the renamed data draws the same nodes");
    });
  }
});
