// The gates near the starting state. Inputs that several endings need together meet in one AND gate, and the drawing keeps its geometry:
// no gate overlaps another, no wire runs through a gate or a node, wires cross only where one hops over the other, and
// parallel wires keep a minimum clearance.
import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { SPOILER_KEY, startHarness } from "./helpers.mjs";

const SIZES = [[1240, 800], [1280, 800], [1366, 768], [1440, 900], [1920, 1200]];
// the joins are drawn from this width; the geometry rules hold at every width
const JOINS_FROM = 1400;
// centre to centre, in pixels. The pins of an OR gate sit closer than this by design, so segments within one are not compared
const MIN_CLEARANCE = 5.75;
const MARGIN = 2;

let harness;
before(async () => { harness = await startHarness(); });
after(async () => { await harness?.close(); });

async function measure(width, height, inject = false) {
  const context = await harness.browser.newContext({ viewport: { width, height } });
  await context.addInitScript((key) => localStorage.setItem(key, "1"), SPOILER_KEY);
  const page = await context.newPage();
  await page.goto(harness.origin);
  await page.waitForSelector("#hybrid .erow");
  const result = await page.evaluate((plant) => {
    // plant: draw one wire through a node and one through an AND gate, to prove the checks below can fail
    if (plant) {
      const svg = document.querySelector("#hybrid svg.hdw") ?? document.querySelector("svg");
      const through = (r) => { const m = svg.getScreenCTM().inverse(); const x = m.a * (r.left + r.width / 2) + m.e; const y0 = m.d * (r.top - 6) + m.f, y1 = m.d * (r.bottom + 6) + m.f; const p = document.createElementNS("http://www.w3.org/2000/svg", "path"); p.setAttribute("d", `M ${x} ${y0} V ${y1}`); p.setAttribute("fill", "none"); p.setAttribute("stroke", "red"); p.setAttribute("stroke-width", "2.2"); svg.appendChild(p); };
      through(document.querySelector("#hybrid .erow:not(.shr)").getBoundingClientRect());
      through([...document.querySelectorAll("svg path")].filter((q) => /^AND gate/.test(q.querySelector(":scope > title")?.textContent ?? "")).pop().getBoundingClientRect());
    }
    const gates = [...document.querySelectorAll("svg path")].map((p) => ({ p, t: p.querySelector(":scope > title") }))
      .filter((x) => x.t !== null && /^(AND|OR) gate/.test(x.t.textContent))
      .map((x) => { const r = x.p.getBoundingClientRect(); return { kind: x.t.textContent.slice(0, 3).trim(), l: r.left, t: r.top, r: r.right, b: r.bottom }; });
    // a fork is a trapezoid, so its bounding box has empty corners: only the middle of it counts
    const nodes = [...document.querySelectorAll("#hybrid .fork, #hybrid .erow:not(.shr), #onodes .onode, .scales .snode")]
      .map((e) => ({ r: e.getBoundingClientRect(), side: e.classList.contains("fork") ? 18 : 3 })).filter((n) => n.r.width > 0)
      .map(({ r, side }) => ({ l: r.left + side, t: r.top + 3, r: r.right - side, b: r.bottom - 3 }));
    const wires = [...document.querySelectorAll("svg path")].filter((p) => p.getAttribute("fill") === "none" && ["2.2", "2.4", "3"].includes(p.getAttribute("stroke-width")) && p.getAttribute("stroke-opacity") !== "0");
    const H = new Map(), V = new Map(), inGate = [], inNode = [];
    wires.forEach((w, id) => {
      const m = w.getScreenCTM(), len = w.getTotalLength(), pts = [];
      for (let d = 0; d <= len; d += 1) { const q = w.getPointAtLength(d); pts.push([m.a * q.x + m.c * q.y + m.e, m.b * q.x + m.d * q.y + m.f]); }
      pts.forEach(([x, y]) => {
        if (gates.some((g) => g.kind === "AND" && x > g.l + 2.5 && x < g.r - 2.5 && y > g.t + 2 && y < g.b - 2)) { inGate.push([Math.round(x), Math.round(y)]); }
        if (nodes.some((n) => x > n.l && x < n.r && y > n.t && y < n.b)) { inNode.push([Math.round(x), Math.round(y)]); }
      });
      for (let i = 2; i < pts.length - 2; i += 1) {
        const [x, y] = pts[i], dx = pts[i + 2][0] - pts[i - 2][0], dy = pts[i + 2][1] - pts[i - 2][1];
        if (Math.abs(dy) < 0.05 && Math.abs(dx) > 3) { const k = Math.round(x); (H.get(k) ?? H.set(k, []).get(k)).push([y, id]); }
        else if (Math.abs(dx) < 0.05 && Math.abs(dy) > 3) { const k = Math.round(y); (V.get(k) ?? V.set(k, []).get(k)).push([x, id]); }
      }
    });
    const nearGate = (x, y) => gates.some((g) => x > g.l - 12 && x < g.r + 12 && y > g.t - 12 && y < g.b + 12);
    const tight = [];
    const scan = (map, horizontal) => map.forEach((list, k) => {
      list.sort((a, c) => a[0] - c[0]);
      for (let i = 0; i < list.length; i += 1) {
        for (let j = i + 1; j < list.length && list[j][0] - list[i][0] < 12; j += 1) {
          const gap = list[j][0] - list[i][0];
          const [x, y] = horizontal ? [k, list[i][0]] : [list[i][0], k];
          if (list[i][1] !== list[j][1] && gap > 0.3 && gap < 5.75 && nearGate(x, y) === false) { tight.push([Math.round(x), Math.round(y), +gap.toFixed(1)]); }
        }
      }
    });
    scan(H, true); scan(V, false);
    const crossings = new Set();
    V.forEach((list, k) => list.forEach(([x, id]) => {
      for (let dx = -1; dx <= 1; dx += 1) {
        (H.get(Math.round(x) + dx) ?? []).forEach(([y, hid]) => { if (hid !== id && Math.abs(y - k) <= 1 && wires[hid].getAttribute("stroke") !== wires[id].getAttribute("stroke")) { crossings.add(Math.round(x / 3) + "," + Math.round(k / 3) + "," + Math.min(id, hid) + "," + Math.max(id, hid)); } });
      }
    }));
    return { gates, inGate, inNode, tight, crossings: crossings.size };
  }, inject);
  await context.close();
  return result;
}

describe("gates", () => {
  for (const [width, height] of SIZES) {
    it(`${width}x${height}: the drawing keeps its geometry, and inputs that endings need together are joined where there is room`, async () => {
      const { gates, inGate, inNode, tight, crossings } = await measure(width, height);
      if (width >= JOINS_FROM) { assert.ok(gates.filter((g) => g.kind === "AND").length >= 2, "the profile gate and at least one join of other inputs are drawn"); }
      gates.forEach((a, i) => gates.slice(i + 1).forEach((c) => {
        const apart = a.r + MARGIN <= c.l || c.r + MARGIN <= a.l || a.b + MARGIN <= c.t || c.b + MARGIN <= a.t;
        assert.ok(apart, `${a.kind} gate at ${Math.round(a.l)},${Math.round(a.t)} overlaps ${c.kind} gate at ${Math.round(c.l)},${Math.round(c.t)}`);
      }));
      assert.deepEqual(inGate.slice(0, 5), [], "no wire runs through a gate");
      assert.deepEqual(inNode.slice(0, 5), [], "no wire runs through a node");
      assert.equal(crossings, 0, "wires of different colours cross only where one hops over the other");
      assert.deepEqual(tight.slice(0, 5), [], `parallel wires keep ${MIN_CLEARANCE}px between their centres`);
    });
  }

  it("the checks catch a wire through a node and a wire through a gate", async () => {
    const { inGate, inNode } = await measure(1440, 900, true);
    assert.ok(inNode.length > 0, "a wire planted through a node is found");
    assert.ok(inGate.length > 0, "a wire planted through an AND gate is found");
  });

  it("a wire that a gate has joined alternates the colours of the wires it joined", async () => {
    const context = await harness.browser.newContext({ viewport: { width: 1440, height: 900 } });
    await context.addInitScript((key) => localStorage.setItem(key, "1"), SPOILER_KEY);
    const page = await context.newPage();
    await page.goto(harness.origin);
    await page.waitForSelector("#hybrid .erow");
    // each colour of a joined wire is one layer on the same route; the dash of every layer is one turn and its offset is that layer's turn
    const layers = await page.evaluate(() => {
      const by = new Map();
      document.querySelectorAll("svg [stroke-dashoffset]").forEach((p) => {
        const [on, off] = p.getAttribute("stroke-dasharray").split(" ").map(Number);
                const k = [...p.querySelectorAll("path"), p].map((q) => q.getAttribute("d")).join("|");
        by.set(k, [...(by.get(k) ?? []), { stroke: getComputedStyle(p).stroke, on, off, offset: Number(p.getAttribute("stroke-dashoffset")) }]);
      });
      return [...by.values()];
    });
    await context.close();
    assert.ok(layers.length > 0, "at least one joined wire is drawn in alternating colours");
    layers.forEach((group) => {
      assert.equal(new Set(group.map((l) => l.stroke)).size, group.length, "every layer has its own colour");
      group.forEach((l) => assert.equal(l.off, l.on * (group.length - 1), "the others fill the rest of each turn"));
      assert.deepEqual(group.map((l) => l.offset), group.map((_, i) => (i === 0 ? 0 : -i * group[0].on)), "the layers follow one another");
    });
  });
});
