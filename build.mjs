// Builds dist/index.html: one self-contained page with the styles, the script and the data file inlined.
import { copyFile, mkdir, readFile, writeFile } from "node:fs/promises";

const root = new URL("./", import.meta.url);
// where the page is published; the link-preview tags need absolute addresses
const SITE = "https://mearman.uk/gta/";
const read = (path) => readFile(new URL(path, root), "utf8");

const [page, css, js, rawData] = await Promise.all([
  read("src/index.html"),
  read("src/styles.css"),
  read("src/app.js"),
  read("data/endings.json"),
]);

// parsing here makes a malformed data file fail the build, not the page
const data = JSON.parse(rawData);
// "<" is escaped so that no text in the data can close the script element that carries it
const inlineData = JSON.stringify(data).replaceAll("<", "\\u003c");

const slots = [
  ["/*__CSS__*/", css],
  ["/*__DATA__*/", inlineData],
  ["/*__JS__*/", js],
];
let out = page;
for (const [slot, text] of slots) {
  if (out.split(slot).length !== 2) {
    throw new Error(`src/index.html must contain ${slot} exactly once`);
  }
  out = out.replace(slot, () => text);
}

if (out.includes("__SITE__") === false) {
  throw new Error("src/index.html must use __SITE__ for the link-preview addresses");
}
out = out.replaceAll("__SITE__", SITE);

await mkdir(new URL("dist/", root), { recursive: true });
await writeFile(new URL("dist/index.html", root), out);
// the link-preview image is a committed design file (npm run og makes it); the build only publishes it
await copyFile(new URL("src/og.png", root), new URL("dist/og.png", root));
console.log(`dist/index.html written (${out.length} characters)`);
