// The address follows the selection: each kind of selection writes the query string, and opening that address restores it.
import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { SPOILER_KEY, startHarness } from "./helpers.mjs";

const SIZES = [
  { name: "desktop", width: 1440, height: 900, touch: false },
  { name: "phone", width: 390, height: 844, touch: true },
];
const SCHEMES = ["light", "dark"];

let harness;

before(async () => { harness = await startHarness(); });
after(async () => { await harness?.close(); });

async function open(size, scheme, search = "") {
  const context = await harness.browser.newContext({
    viewport: { width: size.width, height: size.height },
    hasTouch: size.touch,
    isMobile: size.touch,
    colorScheme: scheme,
  });
  await context.addInitScript((key) => { if (localStorage.getItem(key) === null) { localStorage.setItem(key, "1"); } }, SPOILER_KEY);
  const page = await context.newPage();
  page.setDefaultTimeout(4000);
  const errors = [];
  page.on("console", (m) => { if (m.type() === "error") { errors.push(m.text()); } });
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.goto(harness.origin + search);
  await page.waitForSelector("#centre[data-view='hybrid'] #hybrid .erow, #centre[data-view='matrix'] #matrix .mrow");
  return { context, page, errors };
}

// everything a person can see of the selection, so that a restored page can be compared with the one that made the address
async function signature(page) {
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
  return page.evaluate(() => ({
    inputs: [...document.querySelectorAll(".scales .snode")].filter((n) => n.getAttribute("aria-pressed") === "true").map((n) => n.textContent.trim()),
    outcomes: [...document.querySelectorAll("#onodes .onode")].filter((n) => n.getAttribute("aria-pressed") === "true").map((n) => n.getAttribute("data-k")),
    status: document.getElementById("status").textContent,
    count: document.getElementById("jump-count").textContent,
    open: [...document.querySelectorAll("#hybrid .erow.open")].map((r) => r.getAttribute("data-key")),
    highlighted: [...document.querySelectorAll("#hybrid .gsel")].map((n) => `${n.className}|${n.textContent.trim().slice(0, 20)}`),
    dim: document.querySelectorAll("#hybrid [opacity='0.3']").length,
    view: document.getElementById("centre").getAttribute("data-view"),
    wires: document.querySelectorAll("#links path").length > 0,
  }));
}

// each way of selecting something, as a person would do it, and the address it must produce
const KINDS = [
  { name: "a starting-state level", act: (p) => p.locator(".scales .snode", { hasText: "Hot Together" }).click(), expect: "?relationship=Hot+Together" },
  { name: "two starting-state levels", act: async (p) => { await p.locator(".scales .snode", { hasText: "Professional" }).first().click(); await p.locator(".scales .snode", { hasText: "$2M" }).click(); }, expect: "?jprofile=Professional&savings=%242M" },
  { name: "an outcome", act: (p) => p.locator('#onodes .onode[data-k="jdie"]').click(), expect: "?out=jdie" },
  { name: "an outcome and a level", act: async (p) => { await p.locator('#onodes .onode[data-k="ldie"]').click(); await p.locator(".scales .snode", { hasText: "Crazy in Love" }).click(); }, expect: "?relationship=Crazy+in+Love&out=ldie" },
  { name: "a decision option", act: (p) => p.locator("#hybrid .fork .opt", { hasText: "Shoot" }).first().click(), expect: "?dec=Shoot" },
  { name: "two decision options", act: async (p) => { await p.locator("#hybrid .fork .opt", { hasText: "Shoot" }).first().click(); await p.locator("#hybrid .fork .opt", { hasText: "Swim for It" }).click(); }, expect: "?dec=Shoot,Swim+for+It" },
  { name: "an open ending", act: (p) => p.locator("#hybrid .eline", { hasText: "Bonnie & Clyde" }).click(), expect: "?end=Bonnie+%26+Clyde" },
  { name: "a group of endings", act: (p) => p.locator("#hybrid .ghead", { hasText: "Busted" }).click(), expect: /^\?edge=main\|g\d+&edgeEnds=[^&]+$/ },
  { name: "an open row where the guides disagree", act: (p) => p.locator("#hybrid .ebtn", { hasText: "Sources disagree" }).first().click(), expect: /^\?end=Sources\+disagree%23\d$/ },
  { name: "a gate on the diagram", only: "desktop", act: (p) => p.locator("#links path", { has: p.locator("title", { hasText: "OR gate" }) }).first().dispatchEvent("click"), expect: /^\?edge=or\|[^&]+&edgeEnds=[^&]+$/ },
  { name: "the table view", act: (p) => p.locator("#t-matrix").click(), expect: "?view=table" },
  { name: "a level in the table view", act: async (p) => { await p.locator("#t-matrix").click(); await p.locator(".scales .snode", { hasText: "Hot Together" }).click(); }, expect: "?relationship=Hot+Together&view=table" },
];

for (const size of SIZES) {
  for (const scheme of SCHEMES) {
    describe(`${size.name} in ${scheme}`, () => {
      for (const kind of KINDS.filter((k) => k.only === undefined || k.only === size.name)) {
        it(`${kind.name} writes the address and opening it restores the selection`, async () => {
          const first = await open(size, scheme);
          try {
            const { page } = first;
            assert.equal(await page.evaluate(() => location.search), "", "the bare page has no query");
            const historyBefore = await page.evaluate(() => history.length);
            const pathBefore = await page.evaluate(() => location.pathname);
            await kind.act(page);
            const search = await page.evaluate(() => location.search);
            if (typeof kind.expect === "string") { assert.equal(search, kind.expect); } else { assert.match(search, kind.expect); }
            assert.equal(await page.evaluate(() => location.pathname), pathBefore, "the path does not change");
            assert.equal(await page.evaluate(() => history.length), historyBefore, "no history entries are added");
            const made = await signature(page);
            // a shared link: a fresh page opened at that address looks the same
            const second = await open(size, scheme, search);
            try {
              assert.deepEqual(await signature(second.page), made, "the restored page matches the one that made the address");
              assert.equal(await second.page.evaluate(() => location.search), search, "the address is kept as it was");
              assert.deepEqual(second.errors, [], "no console errors on opening the address");
            } finally { await second.context.close(); }
            assert.deepEqual(first.errors, [], "no console errors");
          } finally { await first.context.close(); }
        });
      }

      it("clearing everything returns the bare address", async () => {
        const { context, page, errors } = await open(size, scheme);
        try {
          await page.locator(".scales .snode", { hasText: "Hot Together" }).click();
          await page.locator('#onodes .onode[data-k="jdie"]').click();
          await page.locator("#hybrid .fork .opt", { hasText: "Shoot" }).first().click();
          assert.notEqual(await page.evaluate(() => location.search), "");
          await page.evaluate(() => ["clear", "clear-state", "clear-tree"].forEach((id) => document.getElementById(id).click()));
          assert.equal(await page.evaluate(() => location.search), "", "the query is gone");
          assert.equal(await page.evaluate(() => location.href.includes("?")), false, "no stray question mark");
          assert.deepEqual(errors, []);
        } finally { await context.close(); }
      });

      for (const [label, query] of [
        ["an unknown level", "?savings=%24999"],
        ["an unknown outcome", "?out=nope"],
        ["an unknown decision", "?dec=Nonsense"],
        ["an ending that does not exist", "?end=No+Such+Ending"],
        ["a wire for endings that do not exist", "?edge=main|g99&edgeEnds=Nobody"],
        ["a wire with no endings", "?edge=main|g1"],
        ["an unknown view", "?view=circus"],
        ["a combination that matches no ending", "?dec=Take+deal&out=llive"],
        ["an unknown parameter", "?theme=dark&utm_source=x"],
        ["a garbage query", "?%%%&&==&=&out=&dec=,"],
      ]) {
        it(`ignores ${label}`, async () => {
          const bare = await open(size, scheme);
          const want = await signature(bare.page);
          await bare.context.close();
          const { context, page, errors } = await open(size, scheme, query);
          try {
            assert.deepEqual(await signature(page), want, "nothing is selected");
            assert.equal(await page.evaluate(() => location.search), "", "the address is tidied to the bare one");
            assert.deepEqual(errors, [], "no console errors");
          } finally { await context.close(); }
        });
      }

      it("keeps the valid part of an address with an invalid part", async () => {
        const { context, page, errors } = await open(size, scheme, "?relationship=Hot+Together&out=nope&savings=%24999&view=table");
        try {
          assert.equal(await page.evaluate(() => location.search), "?relationship=Hot+Together&view=table");
          assert.deepEqual((await signature(page)).inputs, ["Hot Together"]);
          assert.deepEqual(errors, []);
        } finally { await context.close(); }
      });

      it("leaves the theme alone", async () => {
        const { context, page, errors } = await open(size, scheme);
        try {
          await page.locator("#theme").click();
          const stored = await page.evaluate(() => localStorage.getItem("gta6-endings-theme"));
          await page.locator(".scales .snode", { hasText: "Hot Together" }).click();
          assert.ok(!(await page.evaluate(() => location.search)).includes("theme"), "the theme is not in the address");
          assert.equal(await page.evaluate(() => localStorage.getItem("gta6-endings-theme")), stored, "the stored theme is unchanged");
          assert.equal(await page.evaluate(() => document.documentElement.getAttribute("data-theme")), "light");
          assert.deepEqual(errors, []);
        } finally { await context.close(); }
      });
    });
  }
}
