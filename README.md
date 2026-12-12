# GTA 6 endings

An interactive flowchart of the endings of Grand Theft Auto VI: the choices and stat checks that lead to each one, and the outcomes they share. Contains spoilers. It is built from fan guides that disagree in places, so details may be wrong.

## Layout

- `data/endings.json`: all the content. The outcomes, the levels of each stat and the decision tree with every ending.
- `src/index.html`, `src/styles.css`, `src/app.js`: the page, which draws everything from the data.
- `build.mjs`: inlines the styles, script and data into one file, `dist/index.html`.

## Build

Needs Node 22 or later and has no dependencies.

```bash
npm run build
```

Open `dist/index.html` in a browser. It works straight from disk.

## Deploy

Pushes to `main` build the page and publish it to GitHub Pages (`.github/workflows/pages.yml`). The repository's Pages source must be set to "GitHub Actions" under Settings, Pages.

## Data format

`tree` is a nested set of nodes. Each node is one of:

- a player choice: `{ "choice": "<question>", "branches": [...] }`
- a stat check: `{ "check": "relationship" | "jprofile" | "lprofile" | "savings", "branches": [...] }`. A savings check with `"creditsOf": "<ending>"` only picks the credits scene of that ending.
- an ending: `{ "ending": "<name>", "text": "...", "outcomes": ["<outcome key>", ...] }`, with optional `creditsScene`, `rank`, and `variant` for an ending that fills several rows.
- a gap: `{ "dispute": "<what the guides disagree on>" }` or `{ "undocumented": true }`.

Each branch is `{ "answer": "<label>", "then": <node> }`. A stat answer lists the levels it covers joined by " / ", using the names in `levels` or a key of `aliases`.
