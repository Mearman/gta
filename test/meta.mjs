// Link-preview metadata: what a crawler reads from the head, and the image it points at.
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { cp, mkdir, mkdtemp, readFile, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, describe, it } from "node:test";
import { promisify } from "node:util";
import { startHarness } from "./helpers.mjs";

const run = promisify(execFile);
const SITE = "https://mearman.uk/gta/";
const IMAGE = `${SITE}og.png`;
const root = new URL("../", import.meta.url);

let harness;
let page;
let tags;

before(async () => {
  harness = await startHarness();
  const context = await harness.browser.newContext();
  page = await context.newPage();
  // the built page read as a crawler reads it: the document as delivered, with nothing run
  await page.route("**/*", (route) => route.abort());
  await page.setContent(await readFile(new URL("dist/index.html", root), "utf8"), { waitUntil: "commit" });
  tags = await page.evaluate(() => {
    const meta = (attr, key) => [...document.head.querySelectorAll(`meta[${attr}="${key}"]`)].map((m) => m.getAttribute("content"));
    const all = (attr) => [...document.head.querySelectorAll(`meta[${attr}]`)].map((m) => [m.getAttribute(attr), m.getAttribute("content"), m.getAttribute("media")]);
    return {
      title: document.title,
      description: meta("name", "description"),
      canonical: [...document.head.querySelectorAll('link[rel="canonical"]')].map((l) => l.getAttribute("href")),
      og: all("property").filter(([k]) => k.startsWith("og:")),
      twitter: all("name").filter(([k]) => k.startsWith("twitter:")),
      themeColours: [...document.head.querySelectorAll('meta[name="theme-color"]')].map((m) => [m.getAttribute("content"), m.getAttribute("media")]),
    };
  });
});

after(async () => { await harness?.close(); });

const og = (key) => tags.og.filter(([k]) => k === key).map(([, v]) => v);
const tw = (key) => tags.twitter.filter(([k]) => k === key).map(([, v]) => v);

describe("head metadata", () => {
  it("has one description that warns of spoilers", () => {
    assert.equal(tags.description.length, 1);
    const [text] = tags.description;
    assert.ok(text.length >= 70 && text.length <= 200, `description is ${text.length} characters`);
    assert.match(text, /spoiler/i);
    assert.match(text, /Grand Theft Auto VI/);
    assert.doesNotMatch(text, /\d{2}/, "no counts that go stale");
  });

  it("has one canonical link, to the bare address", () => {
    assert.deepEqual(tags.canonical, [SITE]);
  });

  it("has a short title", () => {
    assert.ok(tags.title.length > 0 && tags.title.length < 60, tags.title);
  });

  it("has the Open Graph tags, each once", () => {
    for (const key of ["og:type", "og:site_name", "og:title", "og:description", "og:url", "og:locale", "og:image", "og:image:type", "og:image:width", "og:image:height", "og:image:alt"]) {
      assert.equal(og(key).length, 1, `${key} appears ${og(key).length} times`);
    }
    assert.deepEqual(og("og:type"), ["website"]);
    assert.deepEqual(og("og:url"), [SITE]);
    assert.deepEqual(og("og:locale"), ["en_GB"]);
    assert.deepEqual(og("og:title"), [tags.title]);
    assert.deepEqual(og("og:description"), tags.description);
    assert.deepEqual(og("og:image"), [IMAGE]);
    assert.deepEqual(og("og:image:type"), ["image/png"]);
    assert.deepEqual(og("og:image:width"), ["1200"]);
    assert.deepEqual(og("og:image:height"), ["630"]);
    assert.ok(og("og:image:alt")[0].length >= 20, "the image has a real description");
  });

  it("has the Twitter card tags, each once", () => {
    for (const key of ["twitter:card", "twitter:title", "twitter:description", "twitter:image", "twitter:image:alt"]) {
      assert.equal(tw(key).length, 1, `${key} appears ${tw(key).length} times`);
    }
    assert.deepEqual(tw("twitter:card"), ["summary_large_image"]);
    assert.deepEqual(tw("twitter:title"), [tags.title]);
    assert.deepEqual(tw("twitter:description"), tags.description);
    assert.deepEqual(tw("twitter:image"), [IMAGE]);
    assert.deepEqual(tw("twitter:image:alt"), og("og:image:alt"));
  });

  it("has a theme colour for light and for dark", () => {
    assert.deepEqual(tags.themeColours, [["#faf9f5", "(prefers-color-scheme: light)"], ["#161614", "(prefers-color-scheme: dark)"]]);
  });

  it("uses absolute https addresses under the site for every address a crawler reads", () => {
    for (const url of [...tags.canonical, ...og("og:url"), ...og("og:image"), ...tw("twitter:image")]) {
      assert.ok(url.startsWith(SITE), url);
    }
  });
});

describe("preview image", () => {
  it("is a 1200 by 630 PNG small enough to be fetched everywhere", async () => {
    const file = new URL("dist/og.png", root);
    const bytes = await readFile(file);
    assert.deepEqual([...bytes.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10], "PNG signature");
    assert.equal(bytes.readUInt32BE(16), Number(og("og:image:width")[0]), "width");
    assert.equal(bytes.readUInt32BE(20), Number(og("og:image:height")[0]), "height");
    assert.ok((await stat(file)).size < 300 * 1024, "under 300 KB");
  });

  it("is the committed asset, copied unchanged into the build", async () => {
    const [source, built] = await Promise.all([readFile(new URL("src/og.png", root)), readFile(new URL("dist/og.png", root))]);
    assert.ok(source.equals(built));
  });

  it("is required by the build", async () => {
    const dir = await mkdtemp(join(tmpdir(), "gta-build-"));
    try {
      await mkdir(join(dir, "scripts"));
      await Promise.all(["build.mjs", "package.json", "src", "data", "scripts/assemble.mjs"].map((name) => cp(new URL(name, root), join(dir, name), { recursive: true })));
      await rm(join(dir, "src", "og.png"));
      await assert.rejects(run("node", ["build.mjs"], { cwd: dir }), /og\.png/);
    } finally { await rm(dir, { recursive: true, force: true }); }
  });
});
