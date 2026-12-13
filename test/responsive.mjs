// Layout checks for the built page at phone, tablet and desktop sizes.
// Serves dist/index.html over HTTP (file: URLs are blocked in some browsers) and drives Chrome.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { after, before, describe, it } from "node:test";
import { chromium } from "playwright-core";

const REPO_URL = "https://github.com/Mearman/gta";
const TAP_TARGET = 44;
const SPOILER_KEY = "gta6-endings-spoiler-ack";

const PORTRAIT = [[320, 568], [375, 667], [390, 844], [414, 896], [768, 1024]];
const LANDSCAPE = [[667, 375], [812, 375], [1024, 768]];
const DESKTOP = [[1440, 900], [1280, 800], [1920, 1200]];
// the starting-state panel is compact on common phone widths, and pages are a centred column on tablets
const COMPACT_STATE = { widths: [375, 390], maxHeight: 720 };
const COLUMN_MAX = 720;
const COLUMN_FROM = 720;

const html = await readFile(new URL("../dist/index.html", import.meta.url), "utf8");
const data = JSON.parse(await readFile(new URL("../data/endings.json", import.meta.url), "utf8"));

// every ending the data defines; a dispute or undocumented node is not an ending
function endingTexts(node) {
  if (node.branches !== undefined) { return node.branches.flatMap((b) => endingTexts(b.then)); }
  return node.ending === undefined ? [] : [node.text];
}
const ENDING_TEXTS = endingTexts(data.tree);

let server;
let origin;
let browser;

before(async () => {
  server = createServer((req, res) => {
    if (req.url === "/" || req.url === "/index.html") {
      res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
      res.end(html);
    } else {
      res.writeHead(204);
      res.end();
    }
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  origin = `http://127.0.0.1:${server.address().port}/`;
  browser = await chromium.launch({ channel: "chrome", executablePath: process.env.CHROME_PATH });
});

after(async () => {
  await browser?.close();
  server?.close();
});

async function open(width, height, touch) {
  const context = await browser.newContext({
    viewport: { width, height },
    deviceScaleFactor: touch ? 2 : 1,
    hasTouch: touch,
    isMobile: touch,
  });
  await context.addInitScript((key) => localStorage.setItem(key, "1"), SPOILER_KEY);
  const page = await context.newPage();
  page.setDefaultTimeout(4000);
  const errors = [];
  page.on("console", (m) => { if (m.type() === "error") { errors.push(m.text()); } });
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.goto(origin);
  await page.waitForSelector("#hybrid .erow");
  return { context, page, errors };
}

// text cut off by its own box or an ancestor, an ellipsis in use, or text pushed outside the window
async function clippedText(page) {
  return page.evaluate(() => {
    const out = [];
    const hidden = (cs) => cs.overflowX === "hidden" || cs.overflowX === "clip";
    for (const el of document.querySelectorAll("body *")) {
      if (!(el instanceof HTMLElement) || el.closest("svg") !== null) { continue; }
      const cs = getComputedStyle(el);
      const r = el.getBoundingClientRect();
      if (cs.display === "none" || cs.visibility === "hidden" || r.width <= 1 || r.height <= 1) { continue; }
      const own = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim() !== "");
      if (!own) { continue; }
      const name = `${el.tagName.toLowerCase()}.${el.className} "${el.textContent.trim().slice(0, 30)}"`;
      if ((hidden(cs) || cs.textOverflow === "ellipsis") && el.scrollWidth > el.clientWidth + 1) { out.push(`self ${name}`); }
      for (let a = el.parentElement; a !== null && a !== document.body; a = a.parentElement) {
        if (!hidden(getComputedStyle(a))) { continue; }
        const ar = a.getBoundingClientRect();
        if (r.right > ar.right + 1 || r.left < ar.left - 1) { out.push(`ancestor ${name}`); break; }
      }
      if (r.right > innerWidth + 1 || r.left < -1) { out.push(`window ${name}`); }
    }
    return out;
  });
}

async function smallTargets(page) {
  return page.evaluate((min) => {
    const out = [];
    for (const el of document.querySelectorAll("a[href], button, input, select, [role=button]")) {
      const cs = getComputedStyle(el);
      const r = el.getBoundingClientRect();
      if (cs.display === "none" || cs.visibility === "hidden" || r.width <= 1 || r.height <= 1 || el.closest("[hidden]") !== null) { continue; }
      if (r.width < min - 0.5 || r.height < min - 0.5) { out.push(`${el.tagName.toLowerCase()}.${el.className} ${Math.round(r.width)}x${Math.round(r.height)} "${el.textContent.trim().slice(0, 24)}"`); }
    }
    return out;
  }, TAP_TARGET);
}

async function sidewaysScroll(page) {
  return page.evaluate(() => {
    const out = [];
    if (document.documentElement.scrollWidth > innerWidth) { out.push(`page ${document.documentElement.scrollWidth} > ${innerWidth}`); }
    for (const el of document.querySelectorAll("#viewwrap, #hybrid, #matrix, .mtx, .state, .side, main, .centre")) {
      if (el.scrollWidth > el.clientWidth + 1) { out.push(`${el.id || el.className} ${el.scrollWidth} > ${el.clientWidth}`); }
    }
    return out;
  });
}

async function headerLink(page, touch) {
  const link = page.locator(`header a[href="${REPO_URL}"]`);
  assert.equal(await link.count(), 1, "the header has one link to the repository");
  assert.ok(await link.isVisible(), "the repository link is visible");
  const box = await link.boundingBox();
  const size = page.viewportSize();
  assert.ok(box.x >= 0 && box.x + box.width <= size.width, "the repository link is inside the window");
  assert.ok((await link.getAttribute("aria-label")) !== null || (await link.innerText()).trim() !== "", "the repository link has an accessible name");
  if (touch) { assert.ok(box.height >= TAP_TARGET && box.width >= TAP_TARGET, `the repository link is at least ${TAP_TARGET}px`); }
}

// each ending's description opens from its own control; a card with credits scenes has one line per scene
async function openEveryEnding(page) {
  const seen = new Set();
  const row = (i) => page.locator("#hybrid .erow:not(.gap)").nth(i);
  const record = async () => {
    const text = await page.locator("#hybrid .hfx:not(.ghost)").first().innerText().catch(() => "");
    if (text.trim() !== "") { seen.add(text.trim()); }
    // a chosen ending is the one open card
    assert.equal(await page.locator("#hybrid .erow.open").count(), 1, "the chosen ending is selected");
  };
  const rows = await page.locator("#hybrid .erow:not(.gap)").count();
  for (let i = 0; i < rows; i += 1) {
    // a scene line clicked with nothing open filters by that scene, so every card starts from a clean page
    await page.evaluate(() => ["clear", "clear-state", "clear-tree"].forEach((id) => document.getElementById(id).click()));
    const endingLines = await row(i).locator(".eline").count();
    const single = await row(i).locator(".ebtn:not(.ghead):not(.eline)").count();
    const scenes = await row(i).locator(".esub").count();
    const entries = endingLines > 0 ? row(i).locator(".eline") : single > 0 ? row(i).locator(".ebtn:not(.ghead)") : null;
    const total = entries === null ? 1 : await entries.count();
    for (let e = 0; e < total; e += 1) {
      if (entries !== null) { await row(i).locator(endingLines > 0 ? ".eline" : ".ebtn:not(.ghead)").nth(e).click(); await record(); }
      for (let c = 0; c < scenes; c += 1) {
        // the scene that is already showing closes its ending when clicked again, so only the others are clicked
        const scene = row(i).locator(".esub").nth(c);
        if ((await scene.getAttribute("class")).split(" ").includes("gsel")) { continue; }
        await scene.click();
        await record();
      }
    }
  }
  return seen;
}

// wires are redrawn on the next frame after a change
async function wireCount(page) {
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
  return page.locator("#links path").count();
}

// the page is a centred column no wider than COLUMN_MAX from COLUMN_FROM up, and wires drawn after a choice stay inside it
async function checkColumn(page) {
  const col = await page.evaluate(() => { const r = document.querySelector(".page").getBoundingClientRect(); return { width: r.width, left: r.left, right: innerWidth - r.right }; });
  assert.ok(col.width <= COLUMN_MAX + 0.5, `the page is ${col.width}px wide`);
  assert.ok(Math.abs(col.left - col.right) <= 1, "the column is centred");
  await page.locator(".scales .snode", { hasText: "Hot Together" }).click();
  assert.ok((await wireCount(page)) > 0, "a choice draws wires");
  const outside = await page.evaluate(() => {
    const r = document.querySelector(".page").getBoundingClientRect();
    return [...document.querySelectorAll("#links > g")].filter((g) => { const b = g.getBoundingClientRect(); return b.left < r.left - 1 || b.right > r.right + 1; }).length;
  });
  assert.equal(outside, 0, "the wires stay inside the page");
  await page.locator("#clear-state").click();
}

// a bar stays at the bottom with a jump button per section and the number of endings still possible
async function checkJumpBar(page) {
  const height = page.viewportSize().height;
  const bar = page.locator("nav.jump");
  assert.ok(await bar.isVisible(), "the jump bar is visible");
  assert.match(await bar.locator(".jump-count").innerText(), /^\d+ confirmed endings$/, "the bar counts the endings");
  for (const [label, target] of [["Outcomes", ".side"], ["Inputs", ".state"], ["Diagram", "#centre"]]) {
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight / 2));
    const box = await bar.boundingBox();
    assert.ok(Math.abs(box.y + box.height - height) <= 1, "the jump bar stays at the bottom of the window");
    await bar.getByRole("button", { name: label }).click();
    await page.waitForFunction(([sel, vh]) => { const t = document.querySelector(sel).getBoundingClientRect().top; return t >= -24 && t <= vh / 2; }, [target, height]);
  }
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.locator(".scales .snode", { hasText: "Hot Together" }).click();
  assert.match(await bar.locator(".jump-count").innerText(), /^\d+ of \d+ endings possible$/, "the bar follows the choice");
  await page.locator("#clear-state").click();
}

function expectNothing(list, what) {
  assert.deepEqual(list, [], `${what}: ${list.join("; ")}`);
}

describe("portrait phones and tablets", () => {
  for (const [w, h] of PORTRAIT) {
    it(`${w}x${h}`, async () => {
      const { context, page, errors } = await open(w, h, true);
      try {
        await headerLink(page, true);
        expectNothing(await sidewaysScroll(page), "sideways scroll");
        expectNothing(await clippedText(page), "clipped text");
        expectNothing(await smallTargets(page), "targets under the tap size");
        if (COMPACT_STATE.widths.includes(w)) {
          const st = await page.evaluate(() => {
            const pills = [...document.querySelectorAll(".scale .snode")];
            return { height: document.querySelector(".state").getBoundingClientRect().height, rows: new Set(pills.map((p) => Math.round(p.getBoundingClientRect().top))).size, pills: pills.length };
          });
          assert.ok(st.height <= COMPACT_STATE.maxHeight, `the starting-state panel is ${Math.round(st.height)}px tall`);
          assert.ok(st.rows < st.pills, "pills share rows");
        }
        if (w >= COLUMN_FROM) { await checkColumn(page); }
        await checkJumpBar(page);
        await page.reload();
        await page.waitForSelector("#hybrid .erow");
        // inputs on top, then the diagram, then the outcomes; the diagram itself runs the same way
        const y = await page.evaluate(() => {
          const top = (s) => document.querySelector(s).getBoundingClientRect();
          const rows = [...document.querySelectorAll("#hybrid .erow")].map((e) => e.getBoundingClientRect());
          return {
            stateBottom: top(".state").bottom, hybridTop: top("#hybrid").top, hybridBottom: top("#hybrid").bottom,
            sideTop: top(".side").top, firstRow: Math.min(...rows.map((r) => r.top)), lastRow: Math.max(...rows.map((r) => r.bottom)),
            firstInput: top(".scales .snode").top, firstOutcome: top("#onodes > *").top,
          };
        });
        assert.ok(y.stateBottom <= y.hybridTop + 1, "the inputs end above the diagram");
        assert.ok(y.hybridBottom <= y.sideTop + 1, "the outcomes start below the diagram");
        assert.ok(y.firstInput < y.firstRow && y.lastRow < y.firstOutcome, "inputs, endings and outcomes run top to bottom");
        const opened = await openEveryEnding(page);
        for (const text of ENDING_TEXTS) { assert.ok(opened.has(text), `an ending can be opened: ${text.slice(0, 40)} (opened ${[...opened].map((t) => t.slice(0, 18)).join(" | ")})`); }
        expectNothing(await sidewaysScroll(page), "sideways scroll after opening endings");
        expectNothing(await clippedText(page), "clipped text after opening endings");
        // choosing something draws wires down the margins and dims what it rules out; clearing removes both
        await page.reload();
        await page.waitForSelector("#hybrid .erow");
        assert.equal(await wireCount(page), 0, "nothing is drawn before a choice");
        await page.locator(".scales .snode", { hasText: "Hot Together" }).click();
        assert.ok((await wireCount(page)) > 0, "an input draws wires");
        assert.ok((await page.locator("#hybrid [opacity='0.3']").count()) > 0, "an input dims the endings it rules out");
        await page.locator("#clear-state").click();
        assert.equal(await wireCount(page), 0, "clearing the inputs removes the wires");
        await page.locator("#onodes .onode").first().click();
        assert.ok((await wireCount(page)) > 0, "an outcome draws wires");
        await page.locator("#clear").click();
        // the table view is usable too
        await page.locator("#t-matrix").click();
        expectNothing(await sidewaysScroll(page), "sideways scroll in the table");
        expectNothing(await clippedText(page), "clipped text in the table");
        expectNothing(await smallTargets(page), "table targets under the tap size");
        assert.ok((await page.locator("#matrix tbody tr.mrow").count()) > 0, "the table lists the endings");
        assert.deepEqual(errors, [], "no console errors");
      } finally { await context.close(); }
    });
  }
});

describe("landscape phones", () => {
  for (const [w, h] of LANDSCAPE) {
    it(`${w}x${h}`, async () => {
      const { context, page, errors } = await open(w, h, true);
      try {
        await headerLink(page, true);
        expectNothing(await sidewaysScroll(page), "sideways scroll");
        expectNothing(await clippedText(page), "clipped text");
        expectNothing(await smallTargets(page), "targets under the tap size");
        if (w >= COLUMN_FROM) { await checkColumn(page); }
        await checkJumpBar(page);
        assert.deepEqual(errors, [], "no console errors");
      } finally { await context.close(); }
    });
  }
});

describe("desktop", () => {
  for (const [w, h] of DESKTOP) {
    it(`${w}x${h}`, async () => {
      const { context, page, errors } = await open(w, h, false);
      try {
        await headerLink(page, false);
        expectNothing(await sidewaysScroll(page), "sideways scroll");
        expectNothing(await clippedText(page), "clipped text");
        const wrap = await page.evaluate(() => { const v = document.getElementById("viewwrap"); return [v.scrollHeight, v.clientHeight]; });
        assert.deepEqual(wrap, [wrap[1], wrap[1]], "the diagram fits without scrolling");
        assert.deepEqual(errors, [], "no console errors");
      } finally { await context.close(); }
    });
  }
});
