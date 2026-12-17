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

## Gates

The data holds no gates: they are worked out from the tree and from `levels`, and the labels in either can be changed without touching the page (`test/derived-layout.mjs` renames every one and compares the drawing). The drawing is laid out for one shape of tree, a first choice of two routes, one of which has an earlier later-choice, a route with none and a second later-choice, and the page throws if the tree has another shape. The first choice's optional `"title"` names its box.

Each ending is the AND of the starting-state levels it needs, drawn as wires from the starting-state panel. A level range is one OR gate. When an ending needs the same band of Jason's and Lucia's profile, one AND gate binds the two and a single wire runs on. From 1400px wide, any two inputs that three or more targets need together are joined the same way, so one wire replaces several, and it alternates the colours of the wires it joined; narrower, the gutter beside the starting state has no room for the extra track.

The drawing keeps its geometry at every width, and `test/gates.mjs` checks it: no gate overlaps another, no wire runs through a gate or a node, wires of different colours cross only where one hops over the other, and parallel wires keep a minimum clearance.

## Verification

`node scripts/permutations.mjs --csv` prints one line per combination with its ending, the verdict of its path, and the agreeing and dissenting guides with the Wayback snapshot of each. `node scripts/permutations.mjs` walks the tree for every combination of the inputs (decisions, relationship, both profiles, savings, and the bridge and rooftop choices) and lists the ending each reaches. `data/verification.json` records, for each path through the tree, how many combinations it covers, which guides agree or dissent with a link and a Wayback snapshot of every guide, and a verdict of confirmed, majority or disputed. `data/guide-rules.json` encodes the stated conditions of every guide read, using one set of names for levels, so each combination is also evaluated against each guide's own rules. The listing's `rulesAgree`, `rulesContradict` and `rulesSilent` columns name the guides whose rules allow the tree's ending, the guides whose rules allow only other endings, and the number of guides with no rule for that combination. A combination names a bridge and a rooftop choice though a run takes one route, so a guide that allows either route allows both endings. The rules state only conditions on the inputs: a guide's Exit-prompt requirement, which no input models, is left out, and a guide that records no requirement for an ending has no rule for it. Where the tree records a disagreement instead of an ending, `rulesContradict` lists what each guide allows. A path whose guides dissent says "Sources disagree" in its ending text. `test/permutations.mjs` fails when a combination reaches no outcome, when the file and the tree list different paths or counts, or when a path is disputed in one and not the other.

## Spoilers

The first screen asks how to open the chart. **Show everything** is the page as it has always been. **Hide spoilers** blurs every node except the starting-state inputs: the outcomes, the endings and their lines, the decision options and the table rows. The wires and the shape of the chart stay visible, and the blurred text is hidden from screen readers too, which hear "Hidden. Activate to reveal".

- With nothing selected, a click on any node selects it, which shows it. A second click deselects it and it blurs again.
- Once something is selected (an input, an outcome, a decision option, an open ending, a wire or gate), only nodes on its path can be clicked. A click on one reveals it and leaves the selection as it is. Nodes off the path stay blurred and ignore clicks.
- A revealed node blurs again as soon as it is off the selected path, and clearing the selection blurs everything that is not itself selected.

The button in the title bar shows the mode and switches it at any time. The choice is kept in the browser, and the address carries `spoilers=hidden`, so a link opens a reader in teaser mode.

## Address

The query string follows the selection, so a link restores what was chosen. The page rewrites it in place after every change, with no extra history entries, and drops it when nothing is selected. Unknown names and combinations that match no ending are ignored. The theme and the spoiler acknowledgement are kept in the browser and are not part of the address.

| Parameter | Meaning |
|---|---|
| `jprofile`, `lprofile`, `savings`, `relationship` | the chosen level of that starting-state group, as shown on the page |
| `out` | chosen outcomes, as comma separated outcome keys from `data/endings.json` |
| `dec` | the first decision option, then the second after a comma, for example `Shoot,Swim for It` |
| `end` | an open ending, by name; a row where the guides disagree is `Sources disagree#` and its place among those rows |
| `edge`, `edgeEnds` | a chosen gate or wire and the endings it covers, separated by `\|` |
| `view` | `table` for the table view; the diagram is the default |
| `spoilers` | `hidden` opens in Hide spoilers; `shown` (or nothing) in Show everything. It wins over the choice kept in the browser for that visit |

`end` or `edge` replaces the others, as opening an ending or a gate does on the page.

## Link preview

The head carries a description, a canonical link, Open Graph and Twitter card tags and a theme colour, so a shared link shows a card. The addresses in them are absolute and come from `SITE` in `build.mjs`, which is where the page is published. The image is `src/og.png`, 1200 by 630: a committed design file that the build copies to `dist/og.png`. To change it, edit `scripts/og.html` and run `npm run og` (needs Google Chrome, or `CHROME_PATH`), then commit the new PNG. Platforms cache previews, so a changed card can take a while to show up when a link is shared again.

## Test

```bash
npm install
npm test
```

The theme button in the title bar cycles auto, light and dark; auto follows the system and the choice is kept in the browser. The neutral colours are `light-dark()` pairs defined once at the top of `src/styles.css`.

`npm test` builds the page and checks it in Chrome at phone, tablet and desktop sizes: the repository link in the header, no sideways scrolling or clipped text, tap targets of at least 44 px on touch screens, every ending openable, a theme button that cycles and persists, text and wires that stay readable in dark, and on narrow screens the inputs above the diagram and the outcomes below it. It needs Google Chrome; set `CHROME_PATH` to use another Chromium build.

Below 1240 px the page is a column no wider than 720 px with wires drawn in the side margins. Nothing is drawn until an input, outcome or ending is chosen. A bar at the bottom of the window jumps between the inputs, the diagram and the outcomes, and shows how many endings are still possible.

## Deploy

Pushes to `main` build the page and publish it to GitHub Pages (`.github/workflows/pages.yml`). The repository's Pages source must be set to "GitHub Actions" under Settings, Pages.

## Data format

`tree` is a nested set of nodes. Each node is one of:

- a player choice: `{ "choice": "<question>", "branches": [...] }`
- a stat check: `{ "check": "relationship" | "jprofile" | "lprofile" | "savings", "branches": [...] }`. A savings check with `"creditsOf": "<ending>"` only picks the credits scene of that ending.
- an ending: `{ "ending": "<name>", "text": "...", "outcomes": ["<outcome key>", ...] }`, with optional `creditsScene`, `rank`, and `variant` for an ending that fills several rows.
- a gap: `{ "dispute": "<what the guides disagree on>" }` or `{ "undocumented": true }`.

Each branch is `{ "answer": "<label>", "then": <node> }`. A stat answer lists the levels it covers joined by " / ", using the names in `levels` (`profile` serves both Jason and Lucia) or a key of `aliases`.
