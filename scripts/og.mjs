// Renders scripts/og.html to src/og.png, the 1200 by 630 image that link previews show. Run it with `npm run og`
// after changing the template; the PNG is committed because it is a design file the build only copies.
import { readFile, writeFile } from "node:fs/promises";
import { chromium } from "playwright-core";

const WIDTH = 1200;
const HEIGHT = 630;

const html = await readFile(new URL("./og.html", import.meta.url), "utf8");
const browser = await chromium.launch({ channel: "chrome", executablePath: process.env.CHROME_PATH });
try {
  const page = await browser.newPage({ viewport: { width: WIDTH, height: HEIGHT }, deviceScaleFactor: 1 });
  await page.setContent(html);
  await writeFile(new URL("../src/og.png", import.meta.url), await page.screenshot({ type: "png", clip: { x: 0, y: 0, width: WIDTH, height: HEIGHT } }));
} finally {
  await browser.close();
}
