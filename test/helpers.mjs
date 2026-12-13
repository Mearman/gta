// Shared by the browser tests: serves dist/index.html over HTTP (file: URLs are blocked in some browsers) and starts Chrome.
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { chromium } from "playwright-core";

export const SPOILER_KEY = "gta6-endings-spoiler-ack";

export async function startHarness() {
  const html = await readFile(new URL("../dist/index.html", import.meta.url), "utf8");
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
