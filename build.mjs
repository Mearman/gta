// Builds dist/index.html: one self-contained page with the styles, the script and the data file inlined.
import { mkdir, readFile, writeFile } from "node:fs/promises";

const root = new URL("./", import.meta.url);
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

await mkdir(new URL("dist/", root), { recursive: true });
await writeFile(new URL("dist/index.html", root), out);
console.log(`dist/index.html written (${out.length} characters)`);
