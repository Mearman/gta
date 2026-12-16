// Enumerates every full assignment of the endings inputs and the ending the tree reaches for it.
// A choice is an input with one value per branch; a check is an input whose values are the levels in `levels`
// (profiles use PROFILE_LEVELS). An assignment that reaches no ending, or matches two branches at a check, is reported.
import { readFile } from "node:fs/promises";

export const PROFILE_LEVELS = ["Professional", "Hardened", "Violent", "Psycho", "Irredeemable"];

export async function loadData() {
  return JSON.parse(await readFile(new URL("../data/endings.json", import.meta.url), "utf8"));
}

/** The values each input can take: choices by their answers across the tree, checks by their levels. */
export function inputs(data) {
  const choices = new Map();
  (function walk(node) {
    if (node.choice !== undefined) {
      const set = choices.get(node.choice) ?? new Set();
      node.branches.forEach((b) => { set.add(b.answer); walk(b.then); });
      choices.set(node.choice, set);
    } else if (node.check !== undefined) { node.branches.forEach((b) => walk(b.then)); }
  })(data.tree);
  const checks = { relationship: data.levels.relationship, savings: data.levels.savings, jprofile: PROFILE_LEVELS, lprofile: PROFILE_LEVELS };
  return { choices: new Map([...choices].map(([k, v]) => [k, [...v]])), checks };
}

/** The levels an answer label covers: "A / B" lists them, an alias names a band. */
export function levelsOf(data, answer) {
  return data.aliases[answer] ?? answer.split(" / ");
}

/** Follows the tree for one assignment. Returns { ending }, { dispute } for a combination the sources disagree on, or { error }. */
export function resolve(data, assignment) {
  let node = data.tree;
  const path = [];
  while (node.ending === undefined) {
    if (node.dispute !== undefined) { return { dispute: node.dispute, disputed: true, path }; }
    let matches;
    if (node.choice !== undefined) { matches = node.branches.filter((b) => assignment.choices[node.choice] === b.answer); }
    else { matches = node.branches.filter((b) => levelsOf(data, b.answer).includes(assignment.checks[node.check])); }
    if (matches.length !== 1) { return { error: `${matches.length} branches at ${node.choice ?? node.check}`, path }; }
    path.push(`${node.choice ?? node.check}: ${matches[0].answer}`);
    node = matches[0].then;
  }
  return { ending: node.ending, text: node.text, disputed: node.variant?.status === "Disputed", path };
}

/** Every assignment of every input, whether or not the tree reads it on that path. */
export function* assignments(data) {
  const { choices, checks } = inputs(data);
  const cKeys = [...choices.keys()], kKeys = Object.keys(checks);
  function* product(keys, valuesOf, i = 0, acc = {}) {
    if (i === keys.length) { yield { ...acc }; return; }
    for (const v of valuesOf(keys[i])) { acc[keys[i]] = v; yield* product(keys, valuesOf, i + 1, acc); }
  }
  for (const c of product(cKeys, (k) => choices.get(k))) { for (const k of product(kKeys, (key) => checks[key])) { yield { choices: c, checks: k }; } }
}

export function table(data) {
  return [...assignments(data)].map((a) => ({ ...a, ...resolve(data, a) }));
}

/** One line per combination: the inputs, the ending, the verdict of the path it follows in data/verification.json, and each guide on either side with its Wayback snapshot. */
export async function csv(data) {
  const verification = JSON.parse(await readFile(new URL("../data/verification.json", import.meta.url), "utf8"));
  const verdicts = new Map(verification.leaves.map((l) => [l.path, l]));
  const { choices, checks } = inputs(data);
  const cols = [...choices.keys(), ...Object.keys(checks)];
  const snapshot = (id) => verification.sources[id].wayback;
  const quote = (v) => `"${String(v).replaceAll('"', '""')}"`;
  const lines = [[...cols, "outcome", "verdict", "agree", "agreeSnapshots", "dissent", "dissentSnapshots"].map(quote).join(",")];
  table(data).forEach((r) => {
    const l = verdicts.get(r.path.join(" > "));
    lines.push([...cols.map((c) => r.choices[c] ?? r.checks[c]), r.ending ?? "Sources disagree", l.verdict, l.agree.join(" "), l.agree.map(snapshot).join(" "), l.dissent.join(" "), l.dissent.map(snapshot).join(" ")].map(quote).join(","));
  });
  return lines.join("\n");
}

if (process.argv[1] === new URL(import.meta.url).pathname) {
  const data = await loadData();
  if (process.argv.includes("--csv")) { console.log(await csv(data)); process.exit(0); }
  const rows = table(data);
  const by = new Map();
  rows.forEach((r) => { const k = r.ending ?? (r.dispute !== undefined ? `DISPUTE ${r.dispute.slice(0, 50)}` : `ERROR ${r.error}`); by.set(k, (by.get(k) ?? 0) + 1); });
  console.log(`${rows.length} assignments`);
  [...by].sort((a, b) => b[1] - a[1]).forEach(([k, n]) => console.log(String(n).padStart(5), k));
}
