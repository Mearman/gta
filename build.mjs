// Builds dist/index.html: one self-contained page with the styles, the script and the data file inlined.
import { copyFile, mkdir, readFile, writeFile } from "node:fs/promises";
import { assemble } from "./scripts/assemble.mjs";

const root = new URL("./", import.meta.url);
const read = (path) => readFile(new URL(path, root), "utf8");

const [page, css, js, rawData] = await Promise.all([
  read("src/index.html"),
  read("src/styles.css"),
  read("src/app.js"),
  read("data/endings.json"),
]);

// parsing here makes a malformed data file fail the build, not the page
const out = assemble({ page, css, js, data: JSON.parse(rawData) });

await mkdir(new URL("dist/", root), { recursive: true });
await writeFile(new URL("dist/index.html", root), out);
// the link-preview image is a committed design file (npm run og makes it); the build only publishes it
await copyFile(new URL("src/og.png", root), new URL("dist/og.png", root));
console.log(`dist/index.html written (${out.length} characters)`);
