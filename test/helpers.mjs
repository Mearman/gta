// Shared by the browser tests: serves dist/index.html over HTTP (file: URLs are blocked in some browsers) and starts Chrome.
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import assert from "node:assert/strict";
import { chromium } from "playwright-core";

export const SPOILER_KEY = "gta6-endings-spoiler-ack";
export const TAP_TARGET = 44;

/**
 * Serves one page over HTTP and starts Chrome.
 * @param {string} [page] The page to serve; the built dist/index.html when omitted.
 */
export async function startHarness(page) {
  const html = page ?? await readFile(new URL("../dist/index.html", import.meta.url), "utf8");
  const server = createServer((req, res) => {
    // the page answers at its path with or without a query; anything else is missing, as on the real host,
    // so a request for a favicon the page does not declare shows up as a console error
    if (new URL(req.url, "http://localhost").pathname === "/") {
      res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
      res.end(html);
    } else {
      res.writeHead(404);
      res.end();
    }
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const origin = `http://127.0.0.1:${server.address().port}/`;
  const browser = await chromium.launch({ channel: "chrome", executablePath: process.env.CHROME_PATH });
  return {
    origin,
    browser,
    async close() {
      await browser.close();
      server.close();
    },
  };
}

// ---- checks shared by the layout and behaviour tests ----

// text cut off by its own box or an ancestor, an ellipsis in use, or text pushed outside the window
export async function clippedText(page) {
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

export async function smallTargets(page) {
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

export async function sidewaysScroll(page) {
  return page.evaluate(() => {
    const out = [];
    if (document.documentElement.scrollWidth > innerWidth) { out.push(`page ${document.documentElement.scrollWidth} > ${innerWidth}`); }
    for (const el of document.querySelectorAll("#viewwrap, #hybrid, #matrix, .mtx, .state, .side, main, .centre")) {
      if (el.scrollWidth > el.clientWidth + 1) { out.push(`${el.id || el.className} ${el.scrollWidth} > ${el.clientWidth}`); }
    }
    return out;
  });
}

// wires are redrawn on the next frame after a change
export async function wireCount(page) {
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
  return page.locator("#links path").count();
}

export function expectNothing(list, what) {
  assert.deepEqual(list, [], `${what}: ${list.join("; ")}`);
}
