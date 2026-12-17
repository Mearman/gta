// Puts the styles, the script and the data into the page template. The build and the tests that feed the page other data share it.
const SITE = "https://mearman.uk/gta/";

/**
 * Builds the single page.
 * @param {{ page: string, css: string, js: string, data: unknown }} parts The template, the styles, the script and the parsed data.
 * @returns {string} The page, with the link-preview tags pointing at the published address.
 * @throws {Error} When the template lacks a slot or the data does not serialise.
 */
export function assemble({ page, css, js, data }) {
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
  return out.replaceAll("__SITE__", SITE);
}
