// Show everything or Hide spoilers: the first-screen choice, the title-bar toggle, and the rules for what is blurred and revealed.
import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { SPOILER_KEY, clippedText, expectNothing, sidewaysScroll, smallTargets, startHarness } from "./helpers.mjs";

const MODE_KEY = "gta6-endings-spoiler-mode";
const HIDDEN_NAME = "Hidden. Activate to reveal";
const SIZES = [
  { name: "desktop", width: 1440, height: 900, touch: false },
  { name: "phone", width: 390, height: 844, touch: true },
];

// every kind of node the mode blurs: outcomes, the lines of an ending, decision options and, in the table, rows
const NODES = "#onodes .onode, #hybrid .opt, #hybrid .eline, #hybrid .esub, #hybrid .ghead, #hybrid .erow > .ebtn:not(.ghead):not(.eline), #matrix tr.mrow";
const OUTCOME = (key) => `#onodes .onode[data-k="${key}"]`;

let harness;
before(async () => { harness = await startHarness(); });
after(async () => { await harness?.close(); });

// acknowledged: the dialog was answered on an earlier visit; mode: what that visit chose
async function open(size, scheme, { search = "", mode, acknowledged = true } = {}) {
  const context = await harness.browser.newContext({ viewport: { width: size.width, height: size.height }, hasTouch: size.touch, isMobile: size.touch, colorScheme: scheme });
  await context.addInitScript(([ack, key, chosen, ackKey, ackOn]) => {
    if (sessionStorage.getItem("seeded") !== null) { return; }
    sessionStorage.setItem("seeded", "1");
    if (ackOn) { localStorage.setItem(ackKey, "1"); }
    if (chosen !== null) { localStorage.setItem(key, chosen); }
  }, [null, MODE_KEY, mode ?? null, SPOILER_KEY, acknowledged]);
  const page = await context.newPage();
  page.setDefaultTimeout(4000);
  const errors = [];
  page.on("console", (m) => { if (m.type() === "error") { errors.push(m.text()); } });
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.goto(harness.origin + search);
  await page.waitForSelector("#centre[data-view='hybrid'] #hybrid .erow, #centre[data-view='matrix'] #matrix .mrow");
  return { context, page, errors };
}

const veiled = (page, selector) => page.locator(selector).evaluate((el) => el.classList.contains("veil"));
async function state(page, selector) {
  return page.locator(selector).evaluate((el) => ({ veil: el.classList.contains("veil"), pressed: el.getAttribute("aria-pressed"), disabled: el.disabled === true || el.getAttribute("aria-disabled") === "true", label: el.getAttribute("aria-label"), title: el.getAttribute("title") }));
}
const search = (page) => page.evaluate(() => location.search);

for (const size of SIZES) {
  describe(`${size.name}: the first screen and the title-bar button`, () => {
    it("offers both modes, remembers the choice and shows it in the address", async () => {
      const { context, page, errors } = await open(size, "light", { acknowledged: false });
      try {
        assert.ok(await page.locator("#gate").isVisible(), "the dialog shows on the first visit");
        assert.deepEqual(await page.locator("#gate button").allInnerTexts(), ["Show everything", "Hide spoilers"]);
        await page.locator("#gate-hide").click();
        assert.ok(await page.locator("#gate").isHidden());
        assert.equal(await page.evaluate((k) => localStorage.getItem(k), MODE_KEY), "hidden");
        assert.equal(await search(page), "?spoilers=hidden");
        assert.equal(await page.locator("#spoilers-label").innerText(), "Hidden");
        assert.ok((await page.locator(".veil").count()) > 0, "teaser mode blurs nodes");
        await page.reload();
        await page.waitForSelector("#hybrid .erow");
        assert.ok(await page.locator("#gate").isHidden(), "the dialog does not come back");
        assert.equal(await page.locator("#spoilers-label").innerText(), "Hidden", "the mode is remembered");
        assert.deepEqual(errors, []);
      } finally { await context.close(); }
    });

    it("Show everything blurs nothing and writes nothing to the address", async () => {
      const { context, page, errors } = await open(size, "light", { acknowledged: false });
      try {
        await page.locator("#gate-show").click();
        assert.equal(await page.evaluate((k) => localStorage.getItem(k), MODE_KEY), "shown");
        assert.equal(await search(page), "");
        assert.equal(await page.locator(".veil").count(), 0);
        assert.equal(await page.locator('[aria-label="' + HIDDEN_NAME + '"]').count(), 0);
        assert.equal(await page.locator("#spoilers-label").innerText(), "Shown");
        assert.deepEqual(errors, []);
      } finally { await context.close(); }
    });

    it("the title-bar button switches the mode, with a label and name that say which", async () => {
      const { context, page, errors } = await open(size, "light", { mode: "shown" });
      try {
        const button = page.locator("header #spoilers");
        assert.equal(await button.count(), 1);
        assert.equal(await button.getAttribute("aria-label"), "Spoilers: shown. Hide them");
        if (size.touch) { const box = await button.boundingBox(); assert.ok(box.width >= 44 && box.height >= 44, "at least the tap size"); }
        await button.click();
        assert.equal(await button.getAttribute("aria-label"), "Spoilers: hidden. Show them");
        assert.equal(await search(page), "?spoilers=hidden");
        assert.ok((await page.locator(".veil").count()) > 0);
        await button.click();
        assert.equal(await search(page), "");
        assert.equal(await page.locator(".veil").count(), 0);
        assert.deepEqual(errors, []);
      } finally { await context.close(); }
    });

    it("an address can open the page in either mode, and wins over the stored one", async () => {
      const hidden = await open(size, "light", { search: "?spoilers=hidden", mode: "shown" });
      try {
        assert.ok((await hidden.page.locator(".veil").count()) > 0);
        assert.equal(await hidden.page.evaluate((k) => localStorage.getItem(k), MODE_KEY), "shown", "the stored choice is not overwritten");
      } finally { await hidden.context.close(); }
      const shown = await open(size, "light", { search: "?spoilers=shown", mode: "hidden" });
      try {
        assert.equal(await shown.page.locator(".veil").count(), 0);
        assert.equal(await search(shown.page), "", "an address that shows everything is the bare one");
      } finally { await shown.context.close(); }
    });

    it("a visitor from before the modes existed sees everything", async () => {
      const { context, page } = await open(size, "light");
      try {
        assert.equal(await page.locator(".veil").count(), 0);
        assert.equal(await page.locator("#spoilers-label").innerText(), "Shown");
      } finally { await context.close(); }
    });
  });

  for (const scheme of ["light", "dark"]) {
    describe(`${size.name} in ${scheme}: Hide spoilers`, () => {
      it("blurs every node but the inputs and the controls, for assistive technology too", async () => {
        const { context, page, errors } = await open(size, scheme, { mode: "hidden" });
        try {
          const nodes = await page.locator(NODES).evaluateAll((els) => els.filter((e) => e.getClientRects().length > 0 || e.closest("#matrix") === null).map((e) => ({ veil: e.classList.contains("veil"), label: e.getAttribute("aria-label"), filter: getComputedStyle(e.tagName === "TR" ? e.firstElementChild : e).filter, shown: e.getClientRects().length > 0, text: e.textContent.trim().slice(0, 20) })));
          assert.ok(nodes.filter((n) => n.shown).length > 25, "the diagram and the outcomes have many nodes");
          for (const n of nodes.filter((x) => x.shown)) {
            assert.ok(n.veil, `${n.text} is blurred`);
            assert.equal(n.label, HIDDEN_NAME, `${n.text} has no readable name`);
            assert.match(n.filter, /blur\((\d+(\.\d+)?)px\)/, `${n.text} has a blur filter`);
            assert.ok(Number(/blur\(([\d.]+)px\)/.exec(n.filter)[1]) >= 5, `${n.text} is blurred enough`);
          }
          const ranks = await page.locator("#hybrid .gtop:not(:empty)").evaluateAll((els) => els.map((e) => [e.classList.contains("veil"), e.getAttribute("aria-hidden")]));
          assert.ok(ranks.length > 0 && ranks.every(([v, h]) => v && h === "true"), "the rank that shared endings have in common is blurred and hidden too");
          assert.equal(await page.locator(".scales .snode.veil, .seg button.veil, header .veil, .jump .veil, .state .veil").count(), 0, "inputs and controls stay readable");
          assert.equal(await page.locator("#jump-count").evaluate((e) => e.classList.contains("veil")), false);
          assert.deepEqual(errors, []);
        } finally { await context.close(); }
      });

      it("with nothing selected a click selects and reveals a node, and a second click deselects and blurs it", async () => {
        const { context, page, errors } = await open(size, scheme, { mode: "hidden" });
        try {
          const before = await state(page, OUTCOME("jdie"));
          assert.equal(before.veil, true);
          await page.locator(OUTCOME("jdie")).click();
          const on = await state(page, OUTCOME("jdie"));
          assert.deepEqual([on.veil, on.pressed], [false, "true"], "selected and readable");
          assert.ok(on.title !== null && on.label !== HIDDEN_NAME, "its name and description are back");
          assert.equal(await search(page), "?spoilers=hidden&out=jdie");
          await page.locator(OUTCOME("jdie")).click();
          const off = await state(page, OUTCOME("jdie"));
          assert.deepEqual([off.veil, off.pressed, off.label], [true, "false", HIDDEN_NAME], "deselected and blurred again");
          assert.equal(await search(page), "?spoilers=hidden");
          // the same for an ending and for a decision option
          await page.locator("#hybrid .eline", { hasText: "Bonnie & Clyde" }).click();
          assert.equal(await page.locator("#hybrid .erow.open").count(), 1, "the ending is open");
          assert.equal(await veiled(page, "#hybrid .eline.gsel"), false, "an open ending is readable");
          await page.locator("#hybrid .eline.gsel").click();
          assert.equal(await page.locator("#hybrid .erow.open").count(), 0);
          await page.locator("#hybrid .opt", { hasText: "Shoot" }).first().click();
          assert.equal(await veiled(page, "#hybrid .opt.gsel"), false);
          await page.locator("#hybrid .opt.gsel").click();
          assert.equal(await page.locator("#hybrid .opt.gsel").count(), 0);
          assert.deepEqual(errors, []);
        } finally { await context.close(); }
      });

      it("with an input selected only nodes on its path can be clicked, and a click reveals without changing the selection", async () => {
        const { context, page, errors } = await open(size, scheme, { mode: "hidden" });
        try {
          await page.locator(".scales .snode", { hasText: "Hot Together" }).click();
          const base = await search(page);
          // off the path: blurred, disabled, and a click does nothing
          const off = await state(page, OUTCOME("jfree"));
          assert.deepEqual([off.veil, off.disabled], [true, true], "an outcome no ending of the selection has");
          await page.locator(OUTCOME("jfree")).click({ force: true });
          assert.equal(await search(page), base, "a click on it changes nothing");
          assert.equal(await veiled(page, OUTCOME("jfree")), true);
          // on the path: blurred but enabled; the first click reveals it only
          const on = await state(page, OUTCOME("jarrest"));
          assert.deepEqual([on.veil, on.disabled], [true, false]);
          await page.locator(OUTCOME("jarrest")).click();
          const shown = await state(page, OUTCOME("jarrest"));
          assert.deepEqual([shown.veil, shown.pressed], [false, "false"], "revealed, not selected");
          assert.equal(await search(page), base, "the selection and the address are unchanged");
          assert.equal(await page.locator(".scales .snode", { hasText: "Hot Together" }).getAttribute("aria-pressed"), "true");
          // a second node
          await page.locator(OUTCOME("llive")).click();
          assert.equal(await veiled(page, OUTCOME("llive")), false);
          // a different input takes jarrest off the path: it blurs again; llive is still on it and stays
          await page.locator(".scales .snode", { hasText: "Not So Hot" }).click();
          const gone = await state(page, OUTCOME("jarrest"));
          assert.deepEqual([gone.veil, gone.disabled], [true, true], "off the path it blurs again");
          assert.equal(await veiled(page, OUTCOME("llive")), false, "still on the path, so still revealed");
          // clearing the selection blurs everything
          await page.locator("#clear-state").click();
          assert.equal(await page.locator(`${NODES}`).evaluateAll((els) => els.filter((e) => e.getClientRects().length > 0 && !e.classList.contains("veil")).length), 0, "everything is blurred again");
          assert.deepEqual(errors, []);
        } finally { await context.close(); }
      });

      it("an open ending makes its own outcomes the nodes that can be revealed", async () => {
        const { context, page, errors } = await open(size, scheme, { mode: "hidden" });
        try {
          await page.locator("#hybrid .eline", { hasText: "Bonnie & Clyde" }).click();
          const onPath = await state(page, OUTCOME("jdie"));
          assert.deepEqual([onPath.veil, onPath.disabled], [true, false]);
          const offPath = await state(page, OUTCOME("jfree"));
          assert.deepEqual([offPath.veil, offPath.disabled], [true, true]);
          await page.locator(OUTCOME("jdie")).click();
          assert.equal(await veiled(page, OUTCOME("jdie")), false);
          assert.equal(await page.locator("#hybrid .erow.open").count(), 1, "the open ending stays open");
          assert.deepEqual(errors, []);
        } finally { await context.close(); }
      });

      it("works from the keyboard", async () => {
        const { context, page, errors } = await open(size, scheme, { mode: "hidden" });
        try {
          await page.locator(".scales .snode", { hasText: "Hot Together" }).click();
          await page.locator(OUTCOME("jarrest")).focus();
          await page.keyboard.press("Enter");
          assert.equal(await veiled(page, OUTCOME("jarrest")), false, "Enter reveals");
          assert.equal((await state(page, OUTCOME("jarrest"))).pressed, "false");
          assert.equal(await page.evaluate(() => document.activeElement.getAttribute("data-k")), "jarrest", "focus stays");
          await page.keyboard.press("Space");
          assert.equal((await state(page, OUTCOME("jarrest"))).pressed, "true", "a second press acts as it does today");
          assert.deepEqual(errors, []);
        } finally { await context.close(); }
      });

      it("the table rows follow the same rules", async () => {
        const { context, page, errors } = await open(size, scheme, { mode: "hidden", search: "?view=table" });
        try {
          const rows = page.locator("#matrix tr.mrow");
          assert.ok((await rows.count()) > 10);
          assert.equal(await rows.evaluateAll((els) => els.filter((e) => !e.classList.contains("veil")).length), 0, "every row is blurred");
          await rows.first().click();
          assert.equal(await veiled(page, "#matrix tr.mrow >> nth=0").catch(() => false), false);
          assert.equal(await page.locator("#matrix tr.mrow[aria-pressed='true']").count(), 1, "the row is open");
          assert.equal(await page.locator("#matrix tr.mrow.veil[aria-pressed='true']").count(), 0, "an open row is readable");
          await page.locator("#matrix tr.mrow[aria-pressed='true']").click();
          assert.equal(await page.locator("#matrix tr.mrow:not(.veil)").count(), 0, "closing it blurs it again");
          assert.deepEqual(errors, []);
        } finally { await context.close(); }
      });

      it("keeps the layout, the targets and the console clean in both modes", async () => {
        for (const mode of ["shown", "hidden"]) {
          const { context, page, errors } = await open(size, scheme, { mode });
          try {
            expectNothing(await sidewaysScroll(page), `sideways scroll in ${mode}`);
            expectNothing(await clippedText(page), `clipped text in ${mode}`);
            if (size.touch) { expectNothing(await smallTargets(page), `small targets in ${mode}`); }
            assert.deepEqual(errors, []);
          } finally { await context.close(); }
        }
      });
    });
  }
}
