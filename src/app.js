(function () {
  "use strict";

  var ACK_KEY = "gta6-endings-spoiler-ack";
  var gateEl = document.getElementById("gate");
  var pageRoot = document.getElementById("page");
  function readAck() {
    try { return window.localStorage.getItem(ACK_KEY) === "1"; } catch (err) { return false; }
  }
  function writeAck() {
    try { window.localStorage.setItem(ACK_KEY, "1"); } catch (err) { /* storage blocked: the choice lasts for this visit only */ }
  }
  function closeGate() {
    gateEl.hidden = true;
    pageRoot.removeAttribute("inert");
    pageRoot.removeAttribute("aria-hidden");
  }
  // Show everything or Hide spoilers: an address can ask for either, otherwise the last choice is kept, otherwise
  // everything is shown (a visitor from before the modes existed has no choice stored)
  var MODE_KEY = "gta6-endings-spoiler-mode";
  function storedMode() {
    try { return window.localStorage.getItem(MODE_KEY); } catch (err) { return null; }
  }
  var linkMode = new URLSearchParams(window.location.search).get("spoilers");
  var teaser = (linkMode === "hidden" || linkMode === "shown" ? linkMode : storedMode()) === "hidden";
  var revealed = {};        // node key -> true: nodes opened by a click while something is selected
  var veilOriginals = new WeakMap();
  var veilIndex = new Map();
  if (readAck()) {
    closeGate();
  } else {
    pageRoot.setAttribute("inert", "");
    pageRoot.setAttribute("aria-hidden", "true");
    document.getElementById(teaser ? "gate-hide" : "gate-show").focus();
  }
  document.getElementById("gate-show").addEventListener("click", function () { writeAck(); setMode("shown"); closeGate(); schedule(); });
  document.getElementById("gate-hide").addEventListener("click", function () { writeAck(); setMode("hidden"); closeGate(); schedule(); });

  // the theme button cycles auto (the system's choice), light and dark; the head sets it before first paint
  (function () {
    var THEME_KEY = "gta6-endings-theme", MODES = ["auto", "light", "dark"];
    var NAMES = { auto: "Auto", light: "Light", dark: "Dark" };
    var btn = document.getElementById("theme");
    var mode = document.documentElement.getAttribute("data-theme") === null ? "auto" : document.documentElement.getAttribute("data-theme");
    function show() {
      var next = MODES[(MODES.indexOf(mode) + 1) % MODES.length];
      btn.setAttribute("data-mode", mode);
      document.getElementById("theme-label").textContent = NAMES[mode];
      btn.setAttribute("aria-label", "Theme: " + mode + (mode === "auto" ? " (follows the system)" : "") + ". Switch to " + next);
      btn.title = btn.getAttribute("aria-label");
    }
    btn.addEventListener("click", function () {
      mode = MODES[(MODES.indexOf(mode) + 1) % MODES.length];
      if (mode === "auto") { document.documentElement.removeAttribute("data-theme"); } else { document.documentElement.setAttribute("data-theme", mode); }
      try { window.localStorage.setItem(THEME_KEY, mode); } catch (err) { /* storage blocked: the choice lasts for this visit only */ }
      show();
    });
    show();
  }());

  // everything the page says about the game comes from data/endings.json, which the build puts in the page
  var DATA = JSON.parse(document.getElementById("data").textContent);
  var GROUPS = DATA.outcomeGroups;
  var OUTCOMES = DATA.outcomes;
  var GROUP_OF = {};
  OUTCOMES.forEach(function (o) { GROUP_OF[o.key] = o.group; });
  var LABELS = {};
  OUTCOMES.forEach(function (o) { LABELS[o.key] = o.label; });

  var ICONS = {
    choice: '<path d="M3 13V9.5C3 7.5 4.5 6.5 6.5 6.5H12M9.5 3.5L12.5 6.5L9.5 9.5"/>',
    profile: '<circle cx="8" cy="5.5" r="2.6"/><path d="M3 13.5C3 10.8 5.2 9.3 8 9.3S13 10.8 13 13.5"/>',
    jprofile: '<circle cx="8" cy="5.5" r="2.6"/><path d="M3 13.5C3 10.8 5.2 9.3 8 9.3S13 10.8 13 13.5"/>',
    lprofile: '<circle cx="8" cy="5.5" r="2.6"/><path d="M3 13.5C3 10.8 5.2 9.3 8 9.3S13 10.8 13 13.5"/>',
    savings: '<path d="M5.6 3.6V12.4M5.6 3.6H8.8C10.7 3.6 10.7 7.8 8.8 7.8H5.6M8.8 7.8H9.4C11.5 7.8 11.5 12.4 9.4 12.4H5.6"/>',
    relationship: '<path d="M8 13.4C3.4 10.3 2.4 7.6 2.4 5.8C2.4 4.1 3.6 3 5.1 3C6.3 3 7.4 3.7 8 4.8C8.6 3.7 9.7 3 10.9 3C12.4 3 13.6 4.1 13.6 5.8C13.6 7.6 12.6 10.3 8 13.4Z"/>'
  };
  var OICONS = {
    jfree: '<path d="M2.5 8H12.5M9 4.5L12.5 8L9 11.5"/>',
    jarrest: '<rect x="2.8" y="2.8" width="10.4" height="10.4" rx="1.5"/><path d="M6.3 2.8V13.2M9.7 2.8V13.2"/>',
    jdie: '<path d="M8 2.5V13.5M4.8 6H11.2"/>',
    llive: '<path d="M8 13.4C3.4 10.3 2.4 7.6 2.4 5.8C2.4 4.1 3.6 3 5.1 3C6.3 3 7.4 3.7 8 4.8C8.6 3.7 9.7 3 10.9 3C12.4 3 13.6 4.1 13.6 5.8C13.6 7.6 12.6 10.3 8 13.4Z"/>',
    ldie: '<path d="M8 2.5V13.5M4.8 6H11.2"/>',
    tboth: '<circle cx="4.6" cy="5" r="2.1"/><circle cx="11.4" cy="5" r="2.1"/><circle cx="8" cy="11.4" r="1.6"/>',
    twith: '<circle cx="5.6" cy="5.4" r="2.3"/><circle cx="10.8" cy="10.8" r="1.6"/>',
    talone: '<circle cx="8" cy="8" r="1.8"/><circle cx="8" cy="8" r="5.4" stroke-dasharray="1.6 2.2"/>',
    lorena: '<path d="M8 2.2V13.8M10.9 5.3C10.3 4.4 9.3 4 8 4C6.5 4 5.3 4.8 5.3 6C5.3 9 10.9 7 10.9 10C10.9 11.3 9.7 12 8 12C6.7 12 5.6 11.6 5 10.6"/>',
    mfree: '<path d="M5.2 7.2V5.4C5.2 3.2 10.8 3.2 10.8 5.4M4 7.2H12V13H4Z"/>',
    mkeep: '<path d="M8 2.2V13.8M10.9 5.3C10.3 4.4 9.3 4 8 4C6.5 4 5.3 4.8 5.3 6C5.3 9 10.9 7 10.9 10C10.9 11.3 9.7 12 8 12C6.7 12 5.6 11.6 5 10.6"/>',
    mlow: '<circle cx="8" cy="8" r="5.4"/><path d="M5.6 8H10.4"/>',
    munk: '<path d="M5.8 6C5.8 3.4 10.2 3.4 10.2 6C10.2 7.6 8 7.8 8 9.6M8 12.3V12.4"/>'
  };
  var KIND = {
    choice: { label: "Your choice" },
    profile: { label: "Criminal profile", q: "Criminal profile?" },
    jprofile: { label: "Jason's profile", q: "Jason's criminal profile?" },
    lprofile: { label: "Lucia's profile", q: "Lucia's criminal profile?" },
    savings: { label: "Family Savings", q: "Family Savings?" },
    relationship: { label: "Relationship", q: "Relationship?" }
  };
  function icon(kind, size) {
    var s = el("span", kind === "savings" ? "ic mc" : "ic");
    s.style.width = size + "px"; s.style.height = size + "px";
    if (kind === "savings") { s.innerHTML = mascotSvg("sad"); return s; }
    s.innerHTML = '<svg viewBox="0 0 16 16" aria-hidden="true" focusable="false">' + ICONS[kind] + "</svg>";
    return s;
  }

  // per value: ramp step (null = a range, shown on the kind tint), span on the bar (0 to 1), optional tick
  var RAMPS = {
    profile: [["#d4e3fb", "#12305f"], ["#7fa8e8", "#0b1f3f"], ["#1f4688", "#ffffff"]],
    savings: [["#fbeff5", "#5c123b"], ["#f0b4d2", "#4a0f30"], ["#a8286f", "#ffffff"]],
    relationship: [["#dfe3e8", "#2a2f36"], ["#aab3bf", "#1d222a"], ["#5f6b7a", "#ffffff"], ["#2f3640", "#ffffff"]]
  };
  // the levels of each, lowest first; an answer lists every level it covers, joined by " / "
  var LEVELS = DATA.levels;
  var ALIASES = DATA.aliases;
  function isProf(cat) { return cat === "profile" || cat === "jprofile" || cat === "lprofile"; }
  function expandLabel(label) { return ALIASES[label] !== undefined ? ALIASES[label] : label.split(" / "); }
  function levelsOf(cat, label) {
    var out = [];
    if (LEVELS[cat] === undefined) { return out; }
    expandLabel(label).forEach(function (n) {
      var i = LEVELS[cat].indexOf(n);
      if (i >= 0) { out.push(i + 1); }
    });
    return out;
  }
  // the text colour of a range, which is shown on the tint of its kind; wires of a range use it too
  var TINT_FG = { profile: themed("#1f4688", "#a9c4f5"), jprofile: themed("#1f4688", "#a9c4f5"), lprofile: themed("#14594a", "#8fdcc6"), savings: themed("#7d1b52", "#f0a6cc"), relationship: themed("#3f4650", "#c3cad4") };
  function valueFor(cat, label) {
    // both profiles are measured on the one list of profile levels, and a profile is shown as a span, never as one step of a ramp
    var key = isProf(cat) ? "profile" : cat;
    var lv = levelsOf(key, label);
    if (lv.length === 0) { return undefined; }
    var lo = Math.min.apply(null, lv), hi = Math.max.apply(null, lv);
    var n = LEVELS[key].length;
    return { step: lo === hi && isProf(cat) === false ? lo - 1 : null, span: [(lo - 1) / n, hi / n] };
  }
  function paintValue(node, cat, label) {
    var v = valueFor(cat, label);
    if (v === undefined) { return; }
    var bg, fg;
    if (v.step === null) { bg = null; fg = TINT_FG[cat]; } else { bg = RAMPS[cat][v.step][0]; fg = RAMPS[cat][v.step][1]; }
    if (bg !== null) { node.style.background = bg; }
    node.style.color = fg;
    node.style.setProperty("--pb", bg !== null ? bg : (cat === "savings" ? "light-dark(#f6e1ee,#3d1a2f)" : "light-dark(#e6e8eb,#2a2e33)"));
    if (cat === "savings" && levelsOf("savings", label).length > 0) {
      var gw = el("span", "goals");
      gw.setAttribute("aria-hidden", "true");
      gw.innerHTML = goalStates(label).map(goalSvg).join("");
      node.appendChild(gw);
      return;
    }
    if (cat === "relationship") {
      var hl = levelsOf("relationship", label);
      if (hl.length > 0) {
        var hv = [Math.min.apply(null, hl), Math.max.apply(null, hl)];
        var hw = el("span", "hearts");
        hw.setAttribute("aria-hidden", "true");
        for (var h = 1; h <= 4; h += 1) {
          var st = h <= hv[0] ? "on" : (h <= hv[1] ? "mid" : "off");
          hw.insertAdjacentHTML("beforeend", '<svg viewBox="0 0 16 16" focusable="false"><path d="M8 13.6C3 10.2 2 7.4 2 5.4 2 3.6 3.4 2.4 5 2.4 6.3 2.4 7.4 3.1 8 4.2 8.6 3.1 9.7 2.4 11 2.4 12.6 2.4 14 3.6 14 5.4 14 7.4 13 10.2 8 13.6Z" fill="' + (st === "on" ? "currentColor" : (st === "mid" ? "currentColor" : "none")) + '" fill-opacity="' + (st === "mid" ? "0.35" : "1") + '"' + (st === "off" ? ' stroke-opacity="0.45"' : "") + "/></svg>");
        }
        node.appendChild(hw);
        return;
      }
    }
    var bar = el("span", "bar");
    bar.setAttribute("aria-hidden", "true");
    var fill = el("i");
    fill.style.left = (v.span[0] * 100) + "%";
    fill.style.width = ((v.span[1] - v.span[0]) * 100) + "%";
    bar.appendChild(fill);
    if (v.tick !== undefined) {
      var tk = el("b");
      tk.style.left = (v.tick * 100) + "%";
      bar.appendChild(tk);
    }
    node.appendChild(bar);
  }

  var TIERS = {
    "Professional": { fill: "#f2c230", eyes: "n", mouth: "M9 18H15" },
    "Hardened": { fill: "#f08a24", eyes: "n", mouth: "M9 18.6Q12 16.6 15 18.6" },
    "Violent": { fill: "#8e5bd0", eyes: "a", mouth: "M8.5 18.8Q12 15.4 15.5 18.8" },
    "Psycho": { fill: "#cfcfdc", eyes: "r", mouth: "M8 16.8Q12 22 16 16.8Z" },
    "Irredeemable": { fill: "#4a4f5a", eyes: "x", mouth: "M9 18.5L11 17L13 18.5L15 17" }
  };
  function faceSvg(name) {
    var t = TIERS[name];
    var eyes;
    if (t.eyes === "n") { eyes = '<circle cx="9" cy="13" r="1.1" fill="#1d1d1b" stroke="none"/><circle cx="15" cy="13" r="1.1" fill="#1d1d1b" stroke="none"/>'; }
    else if (t.eyes === "a") { eyes = '<path d="M6.8 10.4L10.6 12.2M17.2 10.4L13.4 12.2"/><circle cx="9.2" cy="13.4" r="1" fill="#1d1d1b" stroke="none"/><circle cx="14.8" cy="13.4" r="1" fill="#1d1d1b" stroke="none"/>'; }
    else if (t.eyes === "r") { eyes = '<circle cx="9" cy="13" r="1.9" fill="#d02020" stroke="#1d1d1b" stroke-width="1"/><circle cx="15" cy="13" r="1.9" fill="#d02020" stroke="#1d1d1b" stroke-width="1"/>'; }
    else { eyes = '<path d="M7.6 11.6L10.4 14.4M10.4 11.6L7.6 14.4M13.6 11.6L16.4 14.4M16.4 11.6L13.6 14.4" stroke="#f2f2f2"/><path d="M12 6.2L10.6 10L13.2 13L11.4 16.2" stroke="#f2f2f2" stroke-width="1.2"/>'; }
    var mouthStroke = t.eyes === "x" ? "#f2f2f2" : "#1d1d1b";
    return '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="#1d1d1b" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">'
      + '<path d="M5.4 10L3.2 2.4L10 6.4Z" fill="' + t.fill + '"/><path d="M18.6 10L20.8 2.4L14 6.4Z" fill="' + t.fill + '"/>'
      + '<ellipse cx="12" cy="14" rx="8" ry="8.4" fill="' + t.fill + '"/>' + eyes
      + '<path d="' + t.mouth + '" stroke="' + mouthStroke + '"' + (t.eyes === "r" ? ' fill="#1d1d1b"' : '') + "/></svg>";
  }
  var HEART_PATH = "M12 21C5 15.6 3 11.6 3 8.4C3 5.6 5.1 3.6 7.6 3.6C9.5 3.6 11.1 4.6 12 6.2C12.9 4.6 14.5 3.6 16.4 3.6C18.9 3.6 21 5.6 21 8.4C21 11.6 19 15.6 12 21Z";
  var CRACK = "M12 6.2L10.2 9.6L13.2 11.6L10.8 15.2L12.4 17";
  // the four in-game relationship tiers: Running on Empty, Not So Hot, Crazy in Love, Hot Together
  function tierHeartSvg(tier) {
    var head = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" stroke-width="1.4" stroke-linejoin="round" stroke-linecap="round">';
    if (tier === 1) { return head + '<path d="' + HEART_PATH + '" fill="#9b9ca8" stroke="#3b3c47"/><path d="' + CRACK + '" fill="none" stroke="#3b3c47"/></svg>'; }
    if (tier === 2) { return head + '<path d="' + HEART_PATH + '" fill="#ddd5f2" stroke="#5b5088"/><path d="' + CRACK + '" fill="none" stroke="#5b5088"/></svg>'; }
    if (tier === 3) { return head + '<path d="' + HEART_PATH + '" fill="#ff6fb5" stroke="#a82468"/><path d="M6.4 8C6.6 6.8 7.4 6.1 8.4 6" fill="none" stroke="#ffd0e8"/></svg>'; }
    return head + '<defs><linearGradient id="hotg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff5fa8"/><stop offset="1" stop-color="#ffd23f"/></linearGradient></defs><path d="' + HEART_PATH + '" fill="url(#hotg)" stroke="#b83a52"/><path d="M12 19C9.6 17 8.6 15.4 9.4 13.6C10.2 14.4 10.8 14.4 11.2 13C12.8 14.2 14.8 16.4 12 19Z" fill="#fff3b0" stroke="none"/></svg>';
  }
  function kindIcon(cat, label, size) {
    if (cat === "relationship" && levelsOf("relationship", label).length > 0) {
      var rh = el("span", "faces");
      rh.style.setProperty("--s", size + "px");
      rh.innerHTML = levelsOf("relationship", label).map(tierHeartSvg).join("");
      return rh;
    }
    if (isProf(cat)) {
      var names = label.split(" / ").filter(function (n) { return TIERS[n] !== undefined; });
      if (names.length > 0) {
        var f = el("span", "faces");
        f.style.setProperty("--s", size + "px");
        f.innerHTML = names.map(faceSvg).join("");
        return f;
      }
    }
    if (cat === "savings" && levelsOf("savings", label).length > 0) {
      var m = el("span", "faces");
      m.style.setProperty("--s", size + "px");
      var seen = [];
      levelsOf("savings", label).forEach(function (n) { var md = MOODS[n - 1]; if (seen.indexOf(md) < 0) { seen.push(md); } });
      m.innerHTML = seen.map(mascotSvg).join("");
      return m;
    }
    return icon(cat, size);
  }

  function mascotSvg(mood) {
    var mouths = { cry: "M8.8 19Q12 15.2 15.2 19", sad: "M9.4 18.4Q12 16 14.6 18.4", neutral: "M9.8 17.6H14.2", smile: "M9.2 16.6Q12 19 14.8 16.6", happy: "M8.6 16.2Q12 21.2 15.4 16.2Z" };
    var mouth = mouths[mood];
    var cols = { cry: ["#9fb6ea", "#34509e"], sad: ["#b8a2e6", "#5b2fa8"], neutral: ["#c4a4e4", "#7b35a6"], smile: ["#d6a2dc", "#9a2f9a"], happy: ["#eaa4cf", "#b02a7c"] }[mood];
    var extra = mood === "cry" ? '<path d="M9.4 15Q8.6 17 9.4 18.2M14.6 15Q15.4 17 14.6 18.2" stroke="#4a8fe0" stroke-width="1.2" stroke-linecap="round" fill="none"/>' : (mood === "happy" ? '<path d="M20.6 6.4V9.6M19 8H22.2" stroke="#e0a21b" stroke-width="1.2" stroke-linecap="round"/><circle cx="4.4" cy="20" r="1.5" fill="#e0a21b" stroke="#8a5d00" stroke-width=".7"/>' : "");
    var brows = (mood === "happy" || mood === "smile") ? "" : '<path d="M7.4 10.4L10.4 11M16.6 10.4L13.6 11" stroke="#3a1d7a" stroke-width="1.1"/>';
    return '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">'
      + '<path d="M4.6 15C2.6 11.6 3.4 6.4 7.4 4.6C6.4 8.4 6.6 11.8 7.4 15Z" fill="' + cols[1] + '"/>'
      + '<ellipse cx="12.4" cy="13" rx="8" ry="8.6" fill="' + cols[0] + '" stroke="' + cols[1] + '" stroke-width="1.5"/>'
      + '<circle cx="9.4" cy="12.4" r="2" fill="#fff"/><circle cx="15.4" cy="12.4" r="2" fill="#fff"/>'
      + '<circle cx="9.5" cy="12.7" r=".9" fill="#2b1560"/><circle cx="15.3" cy="12.7" r=".9" fill="#2b1560"/>'
      + brows
      + '<path d="' + mouth + '" stroke="#3a1d7a" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round" fill="' + (mood === "happy" ? "#7a2a5a" : "none") + '"/>' + extra
      + '<circle cx="19" cy="20" r="1.8" fill="#e0a21b" stroke="#8a5d00" stroke-width=".8"/></svg>';
  }
  var MOODS = ["sad", "smile", "happy"];
  // goal circles for the $500k and $2M goals: r reached, l locked, m anywhere in the range
  function goalStates(label) {
    var lv = levelsOf("savings", label);
    var lo = Math.min.apply(null, lv), hi = Math.max.apply(null, lv);
    var out = [];
    for (var j = 1; j <= LEVELS.savings.length - 1; j += 1) { out.push(lo - 1 >= j ? "r" : (hi - 1 < j ? "l" : "m")); }
    return out;
  }
  function goalSvg(state) {
    var base = '<svg viewBox="0 0 16 16" focusable="false" aria-hidden="true">';
    if (state === "r") { return base + '<circle cx="8" cy="8" r="6.6" fill="currentColor"/><path d="M4.9 8.2L7.1 10.4L11.1 5.9" fill="none" style="stroke:var(--pb)" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg>'; }
    if (state === "l") { return base + '<circle cx="8" cy="8" r="6.6" fill="none" stroke="currentColor" stroke-width="1.4"/><rect x="5.2" y="7.4" width="5.6" height="4" rx="1" fill="currentColor"/><path d="M6.5 7.4V6.5a1.5 1.5 0 0 1 3 0V7.4" fill="none" stroke="currentColor" stroke-width="1.2"/></svg>'; }
    return base + '<circle cx="8" cy="8" r="6.6" fill="none" stroke="currentColor" stroke-width="1.4" stroke-dasharray="2.2 2"/></svg>';
  }

  // how the fan guides rank each ending; an ending they do not rank has no entry
  var RANKS = {};
  // an ending that is one of several rows for the same outcome: name -> { of, group, status, label }
  var VARIANTS = {};
  // one ending can fill several rows when the sources give it different conditions
  function baseName(n) { var i = n.indexOf(" (disputed"); return i === -1 ? n : n.slice(0, i); }
  function countNames(list) { var seen = []; list.forEach(function (e) { var b = baseName(e.name); if (seen.indexOf(b) === -1) { seen.push(b); } }); return seen.length; }
  var RANK_COL = { Best: "#1b7f3b", Good: "#4c8f2f", Secret: "#5b5b9a", Bittersweet: "#a86a12", Bad: "#b3461e", Worst: "#5a1a12" };
  function rankChip(name) {
    var c = el("span", "rank", RANKS[name]);
    c.style.background = RANK_COL[RANKS[name]];
    return c;
  }
  function end(name, text, outcomes, credit) { return { kind: "end", name: name, text: text, outcomes: outcomes, gap: false, credit: credit }; }
  // a savings check that only picks the credits scene of one main ending
  var creditSeq = 0;
  function credits(main, branches) { var n = check("savings", branches); n.main = main; creditSeq += 1; n.gid = creditSeq; return n; }
  function gap() { return { kind: "end", name: "Not documented", text: "The guides do not describe this combination.", outcomes: [], gap: true }; }
  function dispute(text) { return { kind: "end", name: "Sources disagree", text: text, outcomes: [], gap: true }; }
  function choice(q, branches) { return { kind: "dec", cat: "choice", q: q, branches: branches }; }
  function check(cat, branches) { return { kind: "dec", cat: cat, q: KIND[cat].q, branches: branches }; }
  function br(label, node) { return { label: label, node: node }; }

  // turns a node of the data file into the node the views are built from
  function fromData(n) {
    if (n.dispute !== undefined) { return dispute(n.dispute); }
    if (n.undocumented === true) { return gap(); }
    if (n.ending !== undefined) {
      if (n.rank !== undefined) { RANKS[n.ending] = n.rank; }
      if (n.variant !== undefined) { VARIANTS[n.ending] = n.variant; }
      return end(n.ending, n.text, n.outcomes, n.creditsScene);
    }
    var branches = n.branches.map(function (b) { return br(b.answer, fromData(b.then)); });
    if (n.choice !== undefined) { return choice(n.choice, branches); }
    if (n.creditsOf !== undefined) { return credits(n.creditsOf, branches); }
    return check(n.check, branches);
  }
  var TREE = { kind: "start", name: DATA.start.name, text: DATA.start.text, next: fromData(DATA.tree) };

  var selected = [];
  var pathPick = [null, null];   // decision filter: first choice, then second ("*" any second, "-" none)
  function decOk(e, dec) {
    if (dec[0] !== null && e.choices[0] !== dec[0]) { return false; }
    if (dec[1] === null) { return true; }
    if (dec[1] === "*") { return e.choices[1] !== undefined; }
    if (dec[1] === "-") { return e.choices[1] === undefined; }
    return e.choices[1] === dec[1];
  }
  function setDec(c0, c1) {
    focus = null; focusPath = []; group = null; groupEl = null;
    pathPick = pathPick[0] === c0 && pathPick[1] === c1 ? [null, null] : [c0, c1];
    refresh();
  }
  var focus = null;     // the ending whose inputs and outputs are shown
  var focusPath = [];   // answer pills on the way to it
  var group = null;     // endings behind a clicked decision node
  var groupEl = null;
  function fset() { return focus !== null ? [focus] : group; }
  function inF(e) { var fs = fset(); return fs !== null && fs.indexOf(e) !== -1; }
  function setGroup(ends, node) {
    if (groupEl === node) { group = null; groupEl = null; refresh(); return; }
    group = ends; groupEl = node; focus = null; selected = []; picked = {}; pathPick = [null, null];
    refresh();
  }
  var picked = {};      // category -> the one selected level
  var edgePills = [];   // { el, cat, label } for every answer pill in the tree
  var endings = [];      // { el, outcomes }
  var decisions = [];    // { li, button, branches }
  var treeEl = document.getElementById("tree");
  var statusEl = document.getElementById("status");

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls !== undefined) { e.className = cls; }
    if (text !== undefined) { e.textContent = text; }
    return e;
  }

  function buildNode(node, container) {
    if (node.kind === "start") {
      var ul = el("ul", "branches top");
      container.appendChild(ul);
      var li = el("li", "b rootb");
      ul.appendChild(li);
      buildInto(node.next, li, undefined, "choice", []);
      return;
    }
  }

  function makePill(cat, label, cls) {
    var pill = el("span", cls + " k-" + cat);
    pill.appendChild(kindIcon(cat, label, 20));
    pill.appendChild(document.createTextNode(label));
    paintValue(pill, cat, label);
    return pill;
  }
  function buildInto(node, li, label, parentCat, path) {
    var startIdx = endings.length;
    var prec = null;
    if (label !== undefined) {
      var pill = makePill(parentCat, label, "edge");
      li.appendChild(pill);
      prec = { el: pill, cat: parentCat, label: label, view: "tree", ends: [] };
      edgePills.push(prec);
    }
    if (node.kind === "end") {
      var card = el("div", node.gap ? "node end gap" : "node end");
      card.appendChild(el("h3", undefined, node.name));
      var facts = path.filter(function (p) { return p.cat !== "choice"; });
      var tags = el("div", "tags");
      node.outcomes.forEach(function (k) {
        var t = el("button", "tag " + k, LABELS[k]);
        t.type = "button";
        t.setAttribute("data-k", k);
        t.setAttribute("aria-label", "Filter by outcome: " + LABELS[k]);
        t.addEventListener("click", function (ev) { ev.stopPropagation(); toggle(k); });
        tags.appendChild(t);
      });
      if (node.outcomes.length > 0) { card.appendChild(tags); }
      li.appendChild(card);
      var rec = { li: li, card: card, outcomes: node.outcomes, gap: node.gap === true, facts: facts, name: node.name, text: node.text, choices: path.filter(function (p) { return p.cat === "choice"; }).map(function (p) { return p.label; }), flowEl: null, mrow: null, credit: node.credit, main: null, gid: null, savLabel: null };
      var lastStep = path[path.length - 1];
      if (node.gap !== true && lastStep !== undefined && lastStep.main !== undefined) { rec.main = lastStep.main; rec.gid = lastStep.gid; rec.savLabel = lastStep.label; }
      endings.push(rec);
      {
        card.classList.add("pickable");
        card.setAttribute("role", "button");
        card.setAttribute("tabindex", "0");
        card.setAttribute("aria-pressed", "false");
        card.addEventListener("click", function () { setFocus(rec); });
        card.addEventListener("keydown", function (ev) {
          if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); setFocus(rec); }
        });
      }
      if (prec !== null) { prec.ends = endings.slice(startIdx); }
      return;
    }
    var btn = el("button", "node decision k-" + node.cat);
    btn.type = "button";
    btn.setAttribute("aria-expanded", "true");
    btn.appendChild(icon(node.cat, 28));
    var qwrap = el("span", "q");
    qwrap.appendChild(el("span", "kl", node.cat === "choice" ? "Your choice" : "Check"));
    qwrap.appendChild(document.createTextNode(node.q));
    btn.appendChild(qwrap);
    var tw = el("span", "tw", "Fold");
    btn.appendChild(tw);
    li.appendChild(btn);
    var ul = el("ul", "branches");
    ul.style.flexBasis = "100%";
    li.appendChild(ul);
    node.branches.forEach(function (b) {
      var child = el("li", "b");
      ul.appendChild(child);
      buildInto(b.node, child, b.label, node.cat, path.concat([{ cat: node.cat, label: b.label, main: node.main, gid: node.gid }]));
    });
    if (prec !== null) { prec.ends = endings.slice(startIdx); }
    var rec = { li: li, button: btn, tw: tw };
    decisions.push(rec);
    btn.addEventListener("click", function () {
      setFolded(rec, li.classList.contains("collapsed") === false);
    });
  }

  function setFolded(rec, folded) {
    if (folded) { rec.li.classList.add("collapsed"); } else { rec.li.classList.remove("collapsed"); }
    rec.button.setAttribute("aria-expanded", folded ? "false" : "true");
    rec.tw.textContent = folded ? "Unfold" : "Fold";
  }

  buildNode(TREE, treeEl);
  var scalesEl = document.getElementById("scales");
  var PROFILE_LEVELS = LEVELS.profile;
  var STATE_CATS = [["jprofile", PROFILE_LEVELS], ["lprofile", PROFILE_LEVELS], ["savings", LEVELS.savings], ["relationship", LEVELS.relationship]];
  var stateEls = [];   // { cat, label, el, col }
  // a wire colour that is too dark to show on the dark page has a lighter counterpart for it
  function themed(light, dark) { return dark === undefined ? light : "light-dark(" + light + "," + dark + ")"; }
  var STATE_COLORS = {
    profile: ["#c99a00", "#d9731a", themed("#7a3fc0", "#a477e6"), "#8a8a9c", themed("#3a3f4a", "#9aa3b5")],
    jprofile: ["#c99a00", "#d9731a", themed("#7a3fc0", "#a477e6"), "#8a8a9c", themed("#3a3f4a", "#9aa3b5")],
    lprofile: ["#a88200", "#b85e12", themed("#63309f", "#a67de0"), "#74748a", themed("#2a2e36", "#8d96a8")],
    savings: ["#d58bb3", "#b84a8a", themed("#7d1b52", "#d06aa5")],
    relationship: ["#7b8490", "#8f6fc2", "#e0449a", "#e8642c"]
  };
  function labelHas(label, level) { return expandLabel(label).indexOf(level) !== -1; }
  STATE_CATS.forEach(function (g) {
    var box = el("div", "scale k-" + g[0]);
    var h = el("h2");
    h.appendChild(icon(g[0], 20));
    h.appendChild(document.createTextNode(KIND[g[0]].label));
    box.appendChild(h);
    var vals = el("div", "vals");
    g[1].forEach(function (v, vi) {
      var pill = el("button", "val snode k-" + g[0]);
      pill.type = "button";
      pill.setAttribute("aria-pressed", "false");
      pill.appendChild(kindIcon(g[0], v, 20));
      pill.appendChild(document.createTextNode(v));
      paintValue(pill, g[0], v);
      pill.style.padding = "3px 10px 3px 4px";
      pill.addEventListener("click", function () { toggleState(g[0], v); });
      vals.appendChild(pill);
      stateEls.push({ cat: g[0], label: v, el: pill, col: STATE_COLORS[g[0]][vi] });
    });
    box.appendChild(vals);
    scalesEl.appendChild(box);
  });
  function matchesWith(e, sel, pk, dec) {
    if (decOk(e, dec === undefined ? pathPick : dec) === false) { return false; }
    var outcomesOk = sel.every(function (k) { return e.outcomes.indexOf(k) !== -1; });
    if (outcomesOk === false) { return false; }
    return Object.keys(pk).every(function (cat) {
      var fs = e.facts.filter(function (f) { return f.cat === cat; });
      return fs.length === 0 || fs.some(function (f) { return labelHas(f.label, pk[cat]); });
    });
  }
  function matches(e) { return matchesWith(e, selected, picked); }
  // how many endings would match if this node were chosen now (replacing its own group's or category's pick)
  function countWith(sel, pk) {
    return real.filter(function (e) { return matchesWith(e, sel, pk); }).length;
  }
  var availOut = {};
  var availState = {};
  function setFocus(e) {
    group = null; groupEl = null;
    if (focus === e) { focus = null; refresh(); return; }
    focus = e;
    selected = [];
    picked = {};
    pathPick = [null, null];
    refresh();
  }
  function okEnd(e) { return fset() !== null ? inF(e) : matches(e); }
  function anyMatch(ends) { return fset() !== null ? ends.some(inF) : ends.some(matches); }
  function toggleState(cat, v) {
    focus = null; focusPath = []; group = null; groupEl = null;
    if (picked[cat] === v) { delete picked[cat]; } else { picked[cat] = v; }
    refresh();
  }

  var COLORS = { jfree: "#b7a2ea", jarrest: themed("#7350b8", "#9677d6"), jdie: themed("#3d2470", "#9b7be0"), llive: "#6cc4bd", ldie: themed("#0f5551", "#3fb5ab"), tboth: "#8db4f2", twith: "#3b66c4", talone: themed("#1d357a", "#6a8fe8"), mfree: "#e9d58a", mkeep: "#f3d37a", lorena: "#e0a21b", mlow: themed("#8f5f07", "#c28a2b"), munk: "#857f72" };
  var onodesEl = document.getElementById("onodes");
  var linksSvg = document.getElementById("links");
  var pageEl = document.querySelector(".page");
  var wide = window.matchMedia("(min-width: 1000px)");
  var wide3 = window.matchMedia("(min-width: 1240px)");
  // on wide screens the view controls sit in the page title row, leaving the panel's height to the diagram
  (function () {
    var ctl = document.querySelector("#centre > .phead .ctl");
    var home = ctl.parentNode, hdr = document.querySelector("header");
    function place() { (wide3.matches ? hdr : home).appendChild(ctl); }
    place();
    wide3.addEventListener("change", place);
  }());
  var showAll = true;
  var nodeEls = {};

  function toggle(k) {
    focus = null; focusPath = []; group = null; groupEl = null;
    if (nodeEls[k].disabled) { return; }
    var i = selected.indexOf(k);
    if (i !== -1) {
      selected.splice(i, 1);
    } else {
      // outcomes in one group are mutually exclusive, so picking one replaces the group's other pick
      selected = selected.filter(function (x) { return GROUP_OF[x] !== GROUP_OF[k]; });
      selected.push(k);
    }
    refresh();
  }

  // order outcomes top to bottom by where their endings sit in the tree
  var real = endings.filter(function (e) { return e.gap === false; });
  // one outcome can fill several rows when the guides only disagree about when it happens
  endings.forEach(function (e) {
    var v = VARIANTS[e.name];
    if (e.gap || v === undefined) { return; }
    e.main = v.of; e.sgroup = v.group; e.who = v.status; e.credit = v.label;
  });
  // a credits scene that several endings share is named once, in a box those endings share
  endings.forEach(function (e) {
    e.generic = e.gid !== null && endings.some(function (o) { return o.gid !== null && o.gid !== e.gid && o.credit === e.credit; });
  });
  function groupKey(e) { return e.gid !== null ? "g" + e.gid : e.sgroup !== undefined ? e.sgroup : null; }
  function subLabel(e) { return e.who !== undefined ? e.who + ": " + e.credit : e.credit; }
  function bary(k) {
    var idx = [];
    real.forEach(function (e, i) { if (e.outcomes.indexOf(k) !== -1) { idx.push(i); } });
    return idx.reduce(function (a, b) { return a + b; }, 0) / idx.length;
  }
  var ordered = [];
  GROUPS.forEach(function (g) {
    // listed best to worst within each group
    OUTCOMES.filter(function (o) { return o.group === g.key; }).forEach(function (o) { ordered.push(o); });
  });
  var groupBoxes = {};
  var countEls = {};
  GROUPS.forEach(function (g) {
    var box = el("div", "ogroup");
    var h = el("h3", undefined, g.label);
    box.appendChild(h);
    onodesEl.appendChild(box);
    groupBoxes[g.key] = box;
  });

  // choose the bus direction with fewer crossings, using tree order as the vertical axis
  function crossings(rev) {
    var n = real.length, h = n / ordered.length, c = 0;
    var bx = {}, lo = {}, hi = {}, ny = {};
    ordered.forEach(function (o, i) {
      bx[o.key] = rev ? ordered.length - 1 - i : i;
      ny[o.key] = (i + 0.5) * h;
      var ys = [ny[o.key]];
      real.forEach(function (e, j) { if (e.outcomes.indexOf(o.key) !== -1) { ys.push(j + 0.5); } });
      lo[o.key] = Math.min.apply(null, ys); hi[o.key] = Math.max.apply(null, ys);
    });
    ordered.forEach(function (t) {
      real.forEach(function (e, j) {
        if (e.outcomes.indexOf(t.key) === -1) { return; }
        ordered.forEach(function (s2) {
          if (s2.key !== t.key && bx[s2.key] < bx[t.key] && lo[s2.key] <= j + 0.5 && hi[s2.key] >= j + 0.5) { c += 1; }
        });
      });
      ordered.forEach(function (s2) {
        if (s2.key !== t.key && bx[s2.key] > bx[t.key] && lo[s2.key] <= ny[t.key] && hi[s2.key] >= ny[t.key]) { c += 1; }
      });
    });
    return c;
  }
  var reverseBus = crossings(true) < crossings(false);

  ordered.forEach(function (o) {
    var count = real.filter(function (e) { return e.outcomes.indexOf(o.key) !== -1; }).length;
    var c = el("button", "onode");
    c.type = "button";
    c.setAttribute("data-k", o.key);
    c.setAttribute("aria-pressed", "false");
    var ol = el("span", "oleft");
    var oi = el("span", "oic");
    oi.innerHTML = '<svg viewBox="0 0 16 16" aria-hidden="true" focusable="false">' + OICONS[o.key] + "</svg>";
    ol.appendChild(oi);
    ol.appendChild(el("span", undefined, o.short === undefined ? o.label : o.short));
    c.appendChild(ol);
    var oc = el("span", "ocount", String(count));
    oc.title = "Endings that reach this outcome with the current selection";
    c.appendChild(oc);
    countEls[o.key] = oc;
    if (o.short !== undefined) { c.setAttribute("aria-label", o.label + ". " + o.desc); }
    c.addEventListener("click", function () { toggle(o.key); });
    groupBoxes[o.group].appendChild(c);
    nodeEls[o.key] = c;
    c.title = o.desc;
  });

  var NS = "http://www.w3.org/2000/svg";
  function svgEl(tag, attrs) {
    var e = document.createElementNS(NS, tag);
    // a presentation attribute cannot take var(), so a colour taken from the theme goes in as a style
    Object.keys(attrs).forEach(function (k) {
      var v = String(attrs[k]);
      if (/^(var|light-dark|color-mix)\(/.test(v)) { e.style.setProperty(k, v); } else { e.setAttribute(k, v); }
    });
    return e;
  }


  var view = "flow";
  var viewWrap = document.getElementById("viewwrap");
  var centreEl = document.getElementById("centre");
  var flowHost = document.getElementById("flow");
  var flowScroll = null;
  var fendsEl = null;
  var flowGrid = null, flowSvgEl = null;
  var flowNodes = [], flowConns = [], mcells = [];

  var SHORT_Q = { "Shoot Mendez or take his deal?": "Shoot or take the deal?", "Bridge standoff: Swim for It or No Surrender?": "Bridge standoff", "Jason is shot: Stay Down or Defend Jason?": "Rooftop" };
  function compactPill(cat, label) {
    var p = makePill(cat, label, "edge fpill");
    Array.prototype.forEach.call(p.querySelectorAll(".bar, .hearts, .goals"), function (x) { x.parentNode.removeChild(x); });
    return p;
  }
  var Q2 = { "Shoot": "Bridge", "Take deal": "Rooftop" };
  var CAT_LANE = { profile: 0, jprofile: 0, lprofile: 0, savings: 1, relationship: 2 };
  var flowLinks = [];
  function buildFlow() {
    flowScroll = el("div", "flowscroll");
    flowHost.appendChild(flowScroll);
    var grid = el("div", "flow cols");
    flowScroll.appendChild(grid);
    flowGrid = grid;
    flowSvgEl = svgEl("svg", { "class": "conn", "aria-hidden": "true", focusable: "false" });
    grid.appendChild(flowSvgEl);
    ["Shoot or take the deal?", "Next decision", "Checks", "Ending"].forEach(function (t, i) {
      var h = el("div", "fh", t);
      h.style.gridColumn = String(i + 1);
      h.style.gridRow = "1";
      grid.appendChild(h);
    });
    function place(x, col, row) {
      x.style.gridColumn = String(col);
      x.style.gridRow = String(row + 2);
      grid.appendChild(x);
    }
    endings.forEach(function (rec, i) {
      var gw = el("div", "fgw");
      var gate = el("div", "fgate");
      rec.facts.forEach(function (f) {
        var ic = el("span", "gi k-" + f.cat);
        ic.appendChild(icon(f.cat, 20));
        ic.setAttribute("title", KIND[f.cat].label + ": " + f.label);
        gate.appendChild(ic);
        edgePills.push({ el: ic, cat: f.cat, label: f.label, view: "flow", ends: [rec], rowEl: gw });
      });
      gate.setAttribute("role", "button");
      gate.setAttribute("tabindex", "0");
      gate.setAttribute("aria-label", "Checks for " + rec.name);
      gate.addEventListener("click", function () { setFocus(rec); });
      gate.addEventListener("keydown", function (ev) { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); setFocus(rec); } });
      gw.appendChild(gate);
      place(gw, 3, i);
      rec.flowBlock = gate;
      flowNodes.push({ el: gate, ends: [rec] });
      var fe = el("div", rec.gap ? "fend gap" : "fend", rec.name);
      fe.setAttribute("role", "button");
      fe.setAttribute("tabindex", "0");
      fe.setAttribute("aria-pressed", "false");
      fe.addEventListener("click", function () { setFocus(rec); });
      fe.addEventListener("keydown", function (ev) { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); setFocus(rec); } });
      rec.flowEl = fe;
      place(fe, 4, i);
      flowLinks.push({ a: gate, b: fe, ends: [rec] });
    });
    function groups(depth, col) {
      var i = 0;
      while (i < endings.length) {
        var e = endings[i];
        if (e.choices.length <= depth) { i += 1; continue; }
        var key = e.choices.slice(0, depth + 1).join("|");
        var j = i;
        while (j + 1 < endings.length && endings[j + 1].choices.length > depth && endings[j + 1].choices.slice(0, depth + 1).join("|") === key) { j += 1; }
        var cell = el("div", "fnode fcell k-choice");
        cell.appendChild(icon("choice", 22));
        var tw = el("span", "fct");
        if (depth === 1) { tw.appendChild(el("span", "kq", e.choices[1] === "Stay Down" || e.choices[1] === "Defend Jason" ? "Rooftop" : "Bridge")); }
        tw.appendChild(document.createTextNode(e.choices[depth]));
        cell.appendChild(tw);
        place(cell, col, i);
        var ends = endings.slice(i, j + 1);
        (function (c, es) {
          c.setAttribute("role", "button");
          c.setAttribute("tabindex", "0");
          c.setAttribute("aria-pressed", "false");
          c.addEventListener("click", function () { setGroup(es, c); });
          c.addEventListener("keydown", function (ev) { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); setGroup(es, c); } });
        }(cell, ends));
        flowNodes.push({ el: cell, ends: ends });
        if (depth === 1) { flowLinks.push({ a: e.fcell0, b: cell, ends: ends }); }
        for (var k = i; k <= j; k += 1) {
          endings[k]["fcell" + depth] = cell;
          if (depth === 1) { flowLinks.push({ a: cell, b: endings[k].flowBlock, ends: [endings[k]] }); }
        }
        i = j + 1;
      }
    }
    groups(0, 1);
    groups(1, 2);
    endings.forEach(function (e) {
      if (e.fcell1 === undefined && e.fcell0 !== undefined) { flowLinks.push({ a: e.fcell0, b: e.flowBlock, ends: [e] }); }
    });
  }

  function drawFlow() {
    if (flowGrid === null || flowHost.getClientRects().length === 0) { return; }
    while (flowSvgEl.firstChild !== null) { flowSvgEl.removeChild(flowSvgEl.firstChild); }
    var gr = flowGrid.getBoundingClientRect();
    flowSvgEl.setAttribute("width", String(flowGrid.scrollWidth));
    flowSvgEl.setAttribute("height", String(flowGrid.scrollHeight));
    flowConns = [];
    flowLinks.forEach(function (c) {
      var ra = c.a.getBoundingClientRect(), rb = c.b.getBoundingClientRect();
      var x1 = ra.right - gr.left, y1 = Math.round(ra.top - gr.top + ra.height / 2);
      var x2 = rb.left - gr.left, y2 = Math.round(rb.top - gr.top + rb.height / 2);
      var xm = x1 + 14;
      var d = Math.abs(y1 - y2) < 1 ? "M " + x1 + " " + y1 + " H " + (x2 - 8) : "M " + x1 + " " + y1 + " H " + xm + " V " + y2 + " H " + (x2 - 8);
      var path = svgEl("path", { d: d });
      var head = svgEl("polygon", { points: x2 + "," + y2 + " " + (x2 - 9) + "," + (y2 - 5) + " " + (x2 - 9) + "," + (y2 + 5) });
      flowSvgEl.appendChild(path);
      flowSvgEl.appendChild(head);
      flowConns.push({ path: path, head: head, ends: c.ends });
    });
    flowState(selected.length > 0 || (Object.keys(picked).length > 0 || pathPick[0] !== null) || fset() !== null);
  }

  function flowState(any) {
    flowNodes.forEach(function (n) { n.el.classList.toggle("dim", any && anyMatch(n.ends) === false); });
    edgePills.forEach(function (p) { if (p.view === "flow") { p.el.classList.toggle("dim", any && anyMatch(p.ends) === false); } });
    flowConns.forEach(function (c) {
      if (c.path === null) { return; }
      var cls = (any && anyMatch(c.ends) === false ? "dim " : "") + (c.ends.some(inF) ? "on" : "");
      c.path.setAttribute("class", cls);
      if (c.head !== undefined) { c.head.setAttribute("class", cls); }
    });
  }

  var TSHORT = { tboth: "Both parents", talone: "No parents", mfree: "Frees Jason", mkeep: "Kept", lorena: "To Lorena" };
  var MSHORT = { "Professional / Hardened": "Low", "Violent / Psycho / Irredeemable": "High", "Crazy in Love / Hot Together": "Together", "Running on Empty / Not So Hot": "Broken up", "< $2M": "Under $2M" };
  // the table's columns: the starting-state categories, then the outcome groups
  var MATRIX_INPUTS = [["jprofile", "Jason's profile"], ["lprofile", "Lucia's profile"], ["savings", "Savings"], ["relationship", "Relationship"]];
  var MATRIX_OUTCOMES = [["jason", "Jason"], ["lucia", "Lucia"], ["tommy", "Tommy"], ["after", "Money"]];
  function buildMatrix() {
    var host = document.getElementById("matrix");
    var tbl = el("table", "mtx");
    var head = el("thead");
    var r1 = el("tr");
    [["Ending", 2, 1], ["Path", 2, 1]].forEach(function (h) { var th = el("th", undefined, h[0]); th.rowSpan = h[1]; r1.appendChild(th); });
    var g1 = el("th", "grp", "Inputs"); g1.colSpan = 4; r1.appendChild(g1);
    var g2 = el("th", "grp", "Outcomes"); g2.colSpan = 4; r1.appendChild(g2);
    head.appendChild(r1);
    var r2 = el("tr");
    MATRIX_INPUTS.concat(MATRIX_OUTCOMES).forEach(function (c) { r2.appendChild(el("th", undefined, c[1])); });
    head.appendChild(r2);
    tbl.appendChild(head);
    var body = el("tbody");
    var lastKey = null, lastRow = null;
    endings.forEach(function (e) {
      if (e.gap) { return; }
      var tr = el("tr", "mrow");
      tr.setAttribute("role", "button");
      tr.setAttribute("tabindex", "0");
      tr.setAttribute("aria-pressed", "false");
      tr.addEventListener("click", function () { setFocus(e); });
      tr.addEventListener("keydown", function (ev) { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); setFocus(e); } });
      var ntd = el("td", "name");
      // credits scenes and source cases of one ending are listed under its name, which is shown once
      var gk = groupKey(e);
      if (gk === null) {
        ntd.appendChild(el("div", undefined, e.name));
      } else {
        if (gk === lastKey) { tr.classList.add("cont"); if (lastRow !== null) { lastRow.classList.add("hasnext"); } }
        else { ntd.appendChild(el("div", undefined, e.main)); }
        if (e.generic) { if (gk !== lastKey && RANKS[e.name] !== undefined) { ntd.appendChild(rankChip(e.name)); } }
        else {
        // the input columns already spell out a source's case, so here it only needs the source
        var ms = el("div", "msub", e.who !== undefined ? e.who : e.credit);
        if (RANKS[e.name] !== undefined) { ms.appendChild(document.createTextNode(" ")); ms.appendChild(rankChip(e.name)); }
        ntd.appendChild(ms);
        }
      }
      lastKey = gk; lastRow = tr;
      if (gk === null && RANKS[e.name] !== undefined) { ntd.appendChild(rankChip(e.name)); }
      tr.appendChild(ntd);
      var ptd = el("td", "path");
      ptd.setAttribute("data-label", "Path");
      e.choices.forEach(function (c) { ptd.appendChild(el("div", undefined, c)); });
      tr.appendChild(ptd);
      MATRIX_INPUTS.forEach(function (col) {
        var cat = col[0];
        var td = el("td");
        td.setAttribute("data-label", col[1]);
        var f = e.facts.filter(function (x) { return x.cat === cat; })[0];
        if (f === undefined) {
          td.appendChild(el("span", "any", "Any"));
        } else {
          var pill = compactPill(cat, f.label);
          pill.className = "val k-" + cat;
          pill.style.padding = "2px 9px 2px 3px";
          // a range of levels is named by its band, so the cell stays one short line
          if (MSHORT[f.label] !== undefined) { pill.textContent = MSHORT[f.label]; pill.style.padding = "2px 9px"; }
          pill.style.whiteSpace = "nowrap";
          pill.title = f.label;
          td.appendChild(pill);
          mcells.push({ el: pill, cat: cat, label: f.label, key: null });
        }
        tr.appendChild(td);
      });
      MATRIX_OUTCOMES.forEach(function (col) {
        var g = col[0];
        var td = el("td");
        td.setAttribute("data-label", col[1]);
        var ks = e.outcomes.filter(function (k) { return GROUP_OF[k] === g; });
        if (ks.length === 0) { td.appendChild(el("span", "any", "-")); }
        ks.forEach(function (k) {
          // the column heading already names the group, so the chip only needs the short form
          var oo = OUTCOMES.filter(function (o) { return o.key === k; })[0];
          var b = el("span", "tag " + k, TSHORT[k] !== undefined ? TSHORT[k] : oo.short === undefined ? oo.label : oo.short);
          b.title = oo.label;
          td.appendChild(b);
          mcells.push({ el: b, cat: null, label: null, key: k });
        });
        tr.appendChild(td);
      });
      e.mrow = tr;
      body.appendChild(tr);
      var det = el("tr", "mdet");
      det.hidden = true;
      var dtd = el("td");
      dtd.colSpan = 9;
      det.appendChild(dtd);
      e.mdet = det;
      e.mdetTd = dtd;
      body.appendChild(det);
    });
    tbl.appendChild(body);
    host.appendChild(tbl);
  }
  function matrixState() {
    mcells.forEach(function (c) {
      var on = c.key !== null ? selected.indexOf(c.key) !== -1 : (picked[c.cat] !== undefined && labelHas(c.label, picked[c.cat]));
      c.el.classList.toggle("mm", on);
    });
  }

  function buildFx(rec, withTags, compact, skipFacts) {
    var fx = el("div", "fx");
    fx.hidden = true;
    fx.appendChild(el("p", undefined, rec.text));
    if (rec.generic === true) { fx.appendChild(el("p", "hcr", "Credits scene: " + rec.credit)); }
    var fw = el("div", "facts");
    if (skipFacts === false) {
      rec.facts.forEach(function (f) { fw.appendChild(compact ? compactPill(f.cat, f.label) : makePill(f.cat, f.label, "val fchip")); });
    }
    if (withTags) { rec.outcomes.forEach(function (k) { fw.appendChild(el("span", "tag " + k, LABELS[k])); }); }
    if (fw.firstChild !== null) { fx.appendChild(fw); }
    return fx;
  }
  function setFx(rec, host, key, withTags) {
    if (host === null || host === undefined) { return; }
    var always = key !== "fxMtx";
    if (rec[key] === undefined) {
      if (always === false && rec !== focus) { return; }
      rec[key] = buildFx(rec, withTags && key !== "fxMtx", false, true);
      host.appendChild(rec[key]);
    }
    rec[key].hidden = always ? false : rec !== focus;
  }
  function renderDetail() {
    endings.forEach(function (e) {
      setFx(e, e.card, "fxTree", false);
      setFx(e, e.flowEl, "fxFlow", true);
      setFx(e, e.mdetTd, "fxMtx", true);
      if (e.mdet !== undefined) { e.mdet.hidden = e !== focus; }
    });
  }

  var VIEWS = ["flow", "path", "ribbons", "map", "circuit", "hybrid", "tree", "matrix"];
  function setView(v) {
    view = v;
    if (v === "path" && fset() !== null) { focus = null; group = null; groupEl = null; }
    if (v === "path") { refresh(); }
    if (v === "hybrid") { window.requestAnimationFrame(function () { if (document.getElementById("hybrid").clientWidth !== hybW) { buildHybrid(); refresh(); } }); }
    if (v === "circuit") { window.requestAnimationFrame(function () { if (document.getElementById("circuit").clientWidth !== circW) { buildCircuit(); refresh(); } }); }
    if (v === "map") { window.requestAnimationFrame(function () { if (document.getElementById("map").clientWidth !== mapW) { buildMap(); refresh(); } }); }
    centreEl.setAttribute("data-view", v);
    syncAddress();
    setLinks(viewLinks[v]);
    VIEWS.forEach(function (k) { document.getElementById("v-" + k).setAttribute("aria-pressed", k === v ? "true" : "false"); });
    ["hybrid", "matrix"].forEach(function (k) { document.getElementById("t-" + k).setAttribute("aria-pressed", k === v ? "true" : "false"); });
    schedule();
    window.requestAnimationFrame(drawFlow);
  }
  buildFlow();
  buildMatrix();
  // ---- alternative layouts: guided path, ribbons ----
  var CHIP_COL = { profile: ["#d4e3fb", "#12305f"], jprofile: ["#d4e3fb", "#12305f"], lprofile: ["#dff1ec", "#0f4438"], savings: ["#f6d3e5", "#5c123b"], relationship: ["#dfe3e8", "#2a2f36"] };
  var altCards = [];   // { el, rec }
  function altCard(rec, clickable) {
    var c = el("div", rec.gap ? "lcard gap" : "lcard");
    var ln = el("strong", "lname", rec.gap === false && groupKey(rec) !== null ? rec.main : rec.name);
    if (rec.gap === false && groupKey(rec) !== null) { ln.appendChild(el("span", "lsub", subLabel(rec))); }
    if (RANKS[rec.name] !== undefined) { ln.appendChild(document.createTextNode(" ")); ln.appendChild(rankChip(rec.name)); }
    c.appendChild(ln);
    if (rec.facts.length > 0) {
      var req = el("div", "lreq");
      rec.facts.forEach(function (f) {
        var chip = el("span", "lchip");
        chip.style.background = CHIP_COL[f.cat][0];
        chip.style.color = CHIP_COL[f.cat][1];
        chip.appendChild(el("b", undefined, KIND[f.cat].label + ": "));
        chip.appendChild(document.createTextNode(f.label));
        req.appendChild(chip);
      });
      c.appendChild(req);
    }
    c.appendChild(el("p", "ltext", rec.text));
    if (rec.outcomes.length > 0) {
      var tg = el("div", "ltags");
      rec.outcomes.forEach(function (k) { tg.appendChild(el("span", "tag " + k, LABELS[k])); });
      c.appendChild(tg);
    }
    if (clickable) {
      c.setAttribute("role", "button");
      c.setAttribute("tabindex", "0");
      c.addEventListener("click", function () { setFocus(rec); });
      c.addEventListener("keydown", function (ev) { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); setFocus(rec); } });
      altCards.push({ el: c, rec: rec });
    }
    return c;
  }
  function routeOf(e) { return e.choices.join(" → "); }

  function pathLeft(pk, c0, c1) {
    return endings.filter(function (e) {
      return matchesWith(e, selected, pk, [c0, c1]);
    });
  }
  function renderPath() {
    var host = document.getElementById("path");
    while (host.firstChild !== null) { host.removeChild(host.firstChild); }
    if (pathPick[0] !== null && pathLeft(picked, pathPick[0], null).length === 0) { pathPick = [null, null]; }
    if (pathPick[1] !== null && pathLeft(picked, pathPick[0], pathPick[1]).length === 0) { pathPick[1] = null; }
    var stepNo = 0;
    function step(title, opts, current, onPick, count, note) {
      stepNo += 1;
      var row = el("div", current !== null && current !== undefined ? "pstep done" : "pstep");
      row.appendChild(el("span", "pnum", String(stepNo)));
      var body = el("div", "pbody");
      body.appendChild(el("h3", "ptitle", title));
      if (opts.length === 0) { body.appendChild(el("p", "pnote", note)); }
      var wrap = el("div", "popts");
      opts.forEach(function (o) {
        var n = count(o);
        var b = el("button", "popt", o);
        b.type = "button";
        b.setAttribute("aria-pressed", current === o ? "true" : "false");
        b.disabled = n === 0 && current !== o;
        b.addEventListener("click", function () { onPick(o); });
        wrap.appendChild(b);
      });
      body.appendChild(wrap);
      row.appendChild(body);
      host.appendChild(row);
    }
    STATE_CATS.forEach(function (g) {
      step(KIND[g[0]].label, g[1], picked[g[0]] === undefined ? null : picked[g[0]], function (o) { toggleState(g[0], o); }, function (o) {
        var pk = {};
        Object.keys(picked).forEach(function (c) { pk[c] = picked[c]; });
        pk[g[0]] = o;
        return pathLeft(pk, pathPick[0], pathPick[1]).length;
      }, "");
    });
    step("Shoot Mendez or take his deal?", ["Shoot", "Take deal"], pathPick[0], function (o) {
      pathPick = pathPick[0] === o ? [null, null] : [o, null];
      refresh();
    }, function (o) { return pathLeft(picked, o, null).length; }, "");
    var seconds = [];
    if (pathPick[0] !== null) {
      pathLeft(picked, pathPick[0], null).forEach(function (e) {
        if (e.choices[1] !== undefined && seconds.indexOf(e.choices[1]) === -1) { seconds.push(e.choices[1]); }
      });
    }
    step(pathPick[0] === null ? "Second decision" : Q2[pathPick[0]] + ": second decision", seconds, pathPick[1], function (o) {
      pathPick[1] = pathPick[1] === o ? null : o;
      refresh();
    }, function (o) { return pathLeft(picked, pathPick[0], o).length; },
    pathPick[0] === null ? "Depends on the choice above." : "No second decision on this route with these inputs.");
    var left = pathLeft(picked, pathPick[0], pathPick[1]);
    var res = el("div", "pres");
    var doc = left.filter(function (e) { return e.gap === false; }).length;
    res.appendChild(el("h3", "ptitle", left.length === 1 ? "Your ending" : left.length + " endings still possible (" + doc + " documented)"));
    var grid = el("div", "lanegrid");
    left.forEach(function (e) {
      var card = altCard(e, false);
      if (e.choices.length > 0) { card.insertBefore(el("div", "lroute", routeOf(e)), card.firstChild); }
      grid.appendChild(card);
    });
    res.appendChild(grid);
    host.appendChild(res);
  }

  var ribParts = [];   // { el, ends, base }
  var ribNodes = [];
  function buildRibbons() {
    var host = document.getElementById("ribbons");
    var T = 26, W = 960, TOP = 30;
    var NONE = "No second choice";
    var cols = [
      { title: "First decision", x: 0, w: 110, key: function (e) { return e.choices[0]; }, gap: 0 },
      { title: "Second decision", x: 180, w: 130, key: function (e) { return e.choices[1] === undefined ? NONE : e.choices[1]; }, gap: 0 },
      { title: "Ending", x: 380, w: 210, key: function (e) { return String(real.indexOf(e)); }, gap: 6 },
      { title: "Jason's fate", x: 670, w: 120, key: function (e) { return e.outcomes.filter(function (k) { return GROUP_OF[k] === "jason"; })[0]; }, gap: 0 },
      { title: "Lucia's fate", x: 850, w: 110, key: function (e) { return e.outcomes.filter(function (k) { return GROUP_OF[k] === "lucia"; })[0]; }, gap: 0 }
    ];
    var total = real.length * (T + 6) - 6;
    var fixedOrder = { 3: ["jdie", "jarrest", "jfree"], 4: ["ldie", "llive"] };
    cols.forEach(function (c, ci) {
      c.nodes = [];
      var byKey = {};
      real.forEach(function (e) {
        var k = c.key(e);
        if (byKey[k] === undefined) { byKey[k] = { key: k, ends: [], col: c }; c.nodes.push(byKey[k]); }
        byKey[k].ends.push(e);
      });
      if (fixedOrder[ci] !== undefined) { c.nodes.sort(function (a, b) { return fixedOrder[ci].indexOf(a.key) - fixedOrder[ci].indexOf(b.key); }); }
      var used = c.nodes.reduce(function (s, n) { return s + n.ends.length * T; }, 0);
      var gapY = c.nodes.length > 1 ? (total - used) / (c.nodes.length - 1) : 0;
      var y = TOP;
      c.nodes.forEach(function (n, ni) { n.idx = ni; n.y = y; n.h = n.ends.length * T; y += n.h + gapY; });
      c.find = function (e) { return byKey[c.key(e)]; };
    });
    var svg = svgEl("svg", { viewBox: "0 0 " + W + " " + (TOP + total + 8), role: "img", "aria-label": "Ribbon diagram: each documented ending as a band from the first decision to the fates of Jason and Lucia" });
    svg.setAttribute("class", "ribsvg");
    var gR = svgEl("g", {}), gN = svgEl("g", {});
    svg.appendChild(gR); svg.appendChild(gN);
    function jcol(e, ci) { return COLORS[cols[ci >= 3 ? 4 : 3].key(e)]; }
    for (var ci = 0; ci < cols.length - 1; ci += 1) {
      (function (a, b, ci2) {
        var links = real.map(function (e) { return { e: e, s: a.find(e), t: b.find(e) }; });
        var so = {}, to = {};
        links.slice().sort(function (p, q) { return p.s.idx - q.s.idx || p.t.idx - q.t.idx || real.indexOf(p.e) - real.indexOf(q.e); }).forEach(function (l) {
          var k = l.s.key; if (so[k] === undefined) { so[k] = 0; }
          l.y0 = l.s.y + so[k]; so[k] += T;
        });
        links.slice().sort(function (p, q) { return p.t.idx - q.t.idx || p.s.idx - q.s.idx || real.indexOf(p.e) - real.indexOf(q.e); }).forEach(function (l) {
          var k = l.t.key; if (to[k] === undefined) { to[k] = 0; }
          l.y1 = l.t.y + to[k]; to[k] += T;
        });
        links.forEach(function (l) {
          var x0 = a.x + a.w, x1 = b.x, mx = (x0 + x1) / 2;
          var d = "M " + x0 + " " + l.y0 + " C " + mx + " " + l.y0 + " " + mx + " " + l.y1 + " " + x1 + " " + l.y1 +
            " V " + (l.y1 + T - 2) + " C " + mx + " " + (l.y1 + T - 2) + " " + mx + " " + (l.y0 + T - 2) + " " + x0 + " " + (l.y0 + T - 2) + " Z";
          var p = svgEl("path", { d: d, fill: jcol(l.e, ci2), "fill-opacity": 0.5 });
          p.setAttribute("class", "rib");
          var t = svgEl("title", {}); t.textContent = l.e.name; p.appendChild(t);
          p.addEventListener("click", function () { setFocus(l.e); });
          gR.appendChild(p);
          ribParts.push({ el: p, ends: [l.e] });
        });
      })(cols[ci], cols[ci + 1], ci);
    }
    cols.forEach(function (c, ci) {
      var h = svgEl("text", { x: c.x + c.w / 2, y: 14, "text-anchor": "middle" });
      h.setAttribute("class", "ribhead"); h.textContent = c.title; gN.appendChild(h);
      c.nodes.forEach(function (n) {
        var g = svgEl("g", { tabindex: 0, role: "button" });
        g.setAttribute("class", "ribnode");
        var isEnd = ci === 2, isFate = ci >= 3;
        var fill = isFate ? COLORS[n.key] : isEnd ? "#ffffff" : "#e9e4d4";
        g.appendChild(svgEl("rect", { x: c.x, y: n.y, width: c.w, height: n.h - 2, rx: 6, fill: fill, stroke: "#1d1d1b", "stroke-width": 1.5 }));
        var label = isEnd ? n.ends[0].name : isFate ? LABELS[n.key] : n.key;
        var tx = svgEl("text", { x: isEnd ? c.x + 8 : c.x + c.w / 2, y: n.y + (n.h - 2) / 2 + 4, "text-anchor": isEnd ? "start" : "middle", fill: isFate && n.key !== "lorena" ? "#ffffff" : "#1d1d1b" });
        tx.setAttribute("class", "riblabel"); tx.textContent = label; g.appendChild(tx);
        if (isEnd && n.ends[0].outcomes.indexOf("lorena") !== -1) {
          var dot = svgEl("circle", { cx: c.x + c.w - 11, cy: n.y + (n.h - 2) / 2, r: 5, fill: COLORS.lorena, stroke: "#1d1d1b", "stroke-width": 1 });
          var dt = svgEl("title", {}); dt.textContent = LABELS.lorena; dot.appendChild(dt); g.appendChild(dot);
        }
        var act = function () {
          if (isEnd) { setFocus(n.ends[0]); } else if (isFate) { toggle(n.key); } else { setGroup(n.ends, g); }
        };
        g.addEventListener("click", act);
        g.addEventListener("keydown", function (ev) { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); act(); } });
        gN.appendChild(g);
        ribNodes.push({ el: g, ends: n.ends, node: n, isEnd: isEnd });
      });
    });
    host.appendChild(svg);
    var note = el("p", "ribnote");
    note.appendChild(el("span", "ribdot"));
    note.appendChild(document.createTextNode(" marks endings where the $2M reaches Lorena. Each band is one documented ending; click a band or box to highlight it. Undocumented combinations are left out."));
    host.appendChild(note);
  }
  function altState(any) {
    altCards.forEach(function (c) {
      var ok = okEnd(c.rec);
      c.el.classList.toggle("dim", any && ok === false);
      c.el.classList.toggle("hit", any && ok);
      c.el.setAttribute("aria-pressed", c.rec === focus ? "true" : "false");
    });
    ribParts.forEach(function (p) { p.el.setAttribute("fill-opacity", any ? (anyMatch(p.ends) ? 0.75 : 0.08) : 0.5); });
    ribNodes.forEach(function (n) {
      n.el.setAttribute("opacity", any && anyMatch(n.ends) === false ? 0.3 : 1);
      n.el.classList.toggle("gsel", n.el === groupEl || (n.isEnd && n.ends[0] === focus));
    });
    if (view === "path") { renderPath(); }
    mapState(any);
    circState(any);
    hybState(any);
  }
  // buildRibbons(); old view, not built in the port
  var mapW = 0;
  var mapLinks = [];   // { el, test }
  var mapNodes = [];   // { el, links, sel }
  var mapOuter = [];   // lines between the side panels and the map
  var mapOrder = { "in": null, out: null };
  function octi(x0, y0, xt, y1, x1) {
    var dy = y1 - y0, c = Math.min(12, Math.abs(dy) / 2), sg = dy < 0 ? -1 : 1;
    return "M " + x0 + " " + y0 + " H " + (xt - c) + " L " + xt + " " + (y0 + sg * c) + " V " + (y1 - sg * c) + " L " + (xt + c) + " " + y1 + " H " + x1;
  }
  function orShape(x, y, w, h) {
    return "M " + x + " " + y + " Q " + (x + w * 0.55) + " " + y + " " + (x + w) + " " + (y + h / 2) + " Q " + (x + w * 0.55) + " " + (y + h) + " " + x + " " + (y + h) + " Q " + (x + w * 0.3) + " " + (y + h / 2) + " " + x + " " + y + " Z";
  }
  // one channel of octilinear wires: ports per target in source order, tracks ordered to avoid crossings
  function routeSide(pr, ls, side, store, any, opt) {
    if (ls.length === 0) { return; }
    var byT = [];
    ls.forEach(function (m) {
      m.tEl = m.route !== undefined ? m.route.el : nodeEls[m.key];
      if (m.pt !== undefined) {
        var p = m.pt();
        m.x0 = p.x - pr.left; m.y0 = p.y - pr.top;
      } else {
        var a = m.src.getBoundingClientRect();
        m.x0 = a.right - pr.left;
        m.y0 = (side === "in" ? a.top + a.height / 2 : a.top + a.height * m.frac) - pr.top;
      }
      if (byT.indexOf(m.tEl) === -1) { byT.push(m.tEl); }
    });
    var inset = opt.inset === undefined ? 0 : opt.inset;
    byT.forEach(function (t) {
      var b = t.getBoundingClientRect();
      var mine = ls.filter(function (m) { return m.tEl === t; }).sort(function (p, q) { return p.y0 - q.y0; });
      var step = Math.min(7, (b.height - 8) / mine.length);
      mine.forEach(function (m, k) {
        m.x1 = b.left - pr.left - inset;
        m.y1 = b.top + b.height / 2 + (k - (mine.length - 1) / 2) * step - pr.top;
      });
      if (opt.glyph === true) {
        var gh = (mine.length - 1) * step + 14;
        var lit = any === false || mine.some(function (m) { return m.test(); });
        linksSvg.appendChild(svgEl("path", { d: orShape(b.left - pr.left - inset - 3, b.top + b.height / 2 - gh / 2 - pr.top, inset + 1, gh), fill: "var(--card)", stroke: "var(--ink)", "stroke-width": 1.5, "stroke-linejoin": "round", "clip-path": "url(#lkclip)", opacity: lit ? 1 : 0.3 }));
      }
    });
    if (store[side] === null) {
      var span = function (m, y) { return y > Math.min(m.y0, m.y1) + 0.5 && y < Math.max(m.y0, m.y1) - 0.5; };
      var cost = function (l, r) { return (span(r, l.y1) ? 1 : 0) + (span(l, r.y0) ? 1 : 0); };
      var ord = ls.slice().sort(function (p, q) { return q.y1 - p.y1 || p.y0 - q.y0; });
      var best = null, bestC = -1;
      [0, 1].forEach(function (pass) {
        var o = pass === 0 ? ord.slice() : ord.slice().reverse();
        var moved = true, guard = 0;
        while (moved && guard < 400) {
          moved = false; guard += 1;
          for (var k = 0; k < o.length - 1; k += 1) {
            if (cost(o[k + 1], o[k]) < cost(o[k], o[k + 1])) { var t = o[k]; o[k] = o[k + 1]; o[k + 1] = t; moved = true; }
          }
        }
        var c = 0;
        for (var p = 0; p < o.length; p += 1) { for (var q = p + 1; q < o.length; q += 1) { c += cost(o[p], o[q]); } }
        if (bestC === -1 || c < bestC) { bestC = c; best = o; }
      });
      store[side] = best;
    }
    var order = store[side];
    var zl = Math.max.apply(null, ls.map(function (m) { return m.x0; })) + 12;
    var zr = opt.zr !== undefined ? opt.zr() - pr.left : Math.min.apply(null, ls.map(function (m) { return m.x1; })) - (side === "in" ? 46 : 12);
    var sp = order.length > 1 ? Math.min(9, (zr - zl) / (order.length - 1)) : 0;
    var start = zl + ((zr - zl) - sp * (order.length - 1)) / 2;
    order.forEach(function (m, k) {
      if (m.dash === true && m.shown() === false) { return; }
      linksSvg.appendChild(svgEl("path", { "stroke-dasharray": m.dash === true ? "7 5" : "none", d: octi(m.x0, m.y0, start + k * sp, m.y1, m.x1 + (opt.glyph === true ? 4 : 0)),
        fill: "none", stroke: m.col, "stroke-width": m.w, "stroke-linejoin": "round", "stroke-linecap": "round", "clip-path": "url(#lkclip)", opacity: any ? (m.test() ? 0.95 : 0.07) : 0.7 }));
    });
  }
  // like routeSide, but wires that share a source (inputs) or a target (outcomes) share one trunk and only split where they turn off it
  var GRID = 8;
  // clicking a gate or a wire shows the endings it leads to or from; clicking it again clears that
  var groupTokens = {};
  function pickGroup(key, ends) {
    if (groupTokens[key] === undefined) { groupTokens[key] = { key: key }; }
    setGroup(ends, groupTokens[key]);
  }
  function clickable(node, key, ends, label) {
    node.style.cursor = "pointer";
    node.addEventListener("click", function (ev) { ev.stopPropagation(); pickGroup(key, ends()); });
    if (label !== undefined) { var t = svgEl("title", {}); t.textContent = label; node.appendChild(t); }
    return node;
  }
  function hitPath(d, key, ends, label) {
    return clickable(svgEl("path", { d: d, fill: "none", stroke: "#000", "stroke-opacity": 0, "stroke-width": 10, "stroke-linecap": "round", "stroke-linejoin": "round", "pointer-events": "stroke" }), key, ends, label);
  }
  function unionEnds(ms) { var out = []; ms.forEach(function (m) { m.ends.forEach(function (e) { if (out.indexOf(e) === -1) { out.push(e); } }); }); return out; }
  function routeBus(pr, ls, side, store, any, opt) {
    if (ls.length === 0) { return; }
    var byT = [];
    var nets = [];
    ls.forEach(function (m) {
      m.tEl = m.route !== undefined ? m.route.el : nodeEls[m.key];
      if (m.net === undefined) { m.net = side === "out" ? m.tEl : m.src; }
      if (m.pt !== undefined) {
        var p = m.pt();
        m.x0 = p.x - pr.left; m.y0 = p.y - pr.top;
      } else {
        var a = m.src.getBoundingClientRect();
        m.x0 = a.right - pr.left;
        m.y0 = (side === "in" ? a.top + a.height / 2 : a.top + a.height * m.frac) - pr.top;
      }
      m.fy0 = m.y0;
      if (byT.indexOf(m.tEl) === -1) { byT.push(m.tEl); }
      if (nets.indexOf(m.net) === -1) { nets.push(m.net); }
    });
    var linesOf = function (net) { return ls.filter(function (m) { return m.net === net; }); };
    byT.forEach(function (t) {
      var b = t.getBoundingClientRect();
      var mine = ls.filter(function (m) { return m.tEl === t; });
      var mn = [];
      mine.forEach(function (m) { if (mn.indexOf(m.net) === -1) { mn.push(m.net); } });
      var top = function (net) { return Math.min.apply(null, mine.filter(function (m) { return m.net === net; }).map(function (m) { return m.y0; })); };
      mn.sort(function (p, q) { return top(p) - top(q); });
      var step = side === "in" ? GRID : Math.min(7, b.height / mn.length);
      var even = side === "in" && mn.length % 2 === 0 ? GRID / 2 : 0;
      mine.forEach(function (m) {
        m.x1 = b.left - pr.left;
        m.y1 = b.top + b.height / 2 + (mn.indexOf(m.net) - (mn.length - 1) / 2) * step + even - pr.top;
      });
    });
    // the scrolling ends of the wires sit on a grid of GRID px; the fixed ends are nudged to sit half a step off it,
    // so with the scroll position snapped to the grid a wire from one side can never lie along a wire from the other
    var r = ((viewWrap.scrollTop % GRID) + GRID) % GRID;
    var mv = side === "in" ? ls[0].y1 : ls[0].y0;
    var want = (((mv + r + GRID / 2) % GRID) + GRID) % GRID;
    var fix = function (y) { return y + ((((want - y) % GRID) + GRID + GRID / 2) % GRID) - GRID / 2; };
    ls.forEach(function (m) { if (side === "in") { m.y0 = fix(m.y0); } else { m.y1 = fix(m.y1); } });
    if (store[side] === null) {
      var span = function (m, y) { return y > Math.min(m.y0, m.y1) + 0.5 && y < Math.max(m.y0, m.y1) - 0.5; };
      var cost1 = function (l, r) { return (span(r, l.y1) ? 1 : 0) + (span(l, r.y0) ? 1 : 0); };
      var cost = function (L, R) {
        var c = 0;
        linesOf(L).forEach(function (l) { linesOf(R).forEach(function (r) { c += cost1(l, r); }); });
        return c;
      };
      var mid = function (net) { var q = linesOf(net); return q.reduce(function (acc, m) { return acc + m.y1; }, 0) / q.length; };
      var ord = nets.slice().sort(function (p, q) { return mid(q) - mid(p); });
      var best = null, bestC = -1;
      [0, 1].forEach(function (pass) {
        var o = pass === 0 ? ord.slice() : ord.slice().reverse();
        var moved = true, guard = 0;
        while (moved && guard < 400) {
          moved = false; guard += 1;
          for (var k = 0; k < o.length - 1; k += 1) {
            if (cost(o[k + 1], o[k]) < cost(o[k], o[k + 1])) { var t = o[k]; o[k] = o[k + 1]; o[k + 1] = t; moved = true; }
          }
        }
        var c = 0;
        for (var p = 0; p < o.length; p += 1) { for (var q = p + 1; q < o.length; q += 1) { c += cost(o[p], o[q]); } }
        if (bestC === -1 || c < bestC) { bestC = c; best = o; }
      });
      store[side] = best;
    }
    var order = store[side];
    var zl = Math.max.apply(null, ls.map(function (m) { return m.x0; })) + 12;
    var zr = opt.zr !== undefined ? opt.zr() - pr.left : Math.min.apply(null, ls.map(function (m) { return m.x1; })) - 12;
    var sp = order.length > 1 ? Math.min(12, (zr - zl) / (order.length - 1)) : 0;
    var start = zl + ((zr - zl) - sp * (order.length - 1)) / 2;
    // geometry first, so a horizontal run can hop over every other net's vertical it crosses
    var verts = opt.verts === undefined ? [] : opt.verts.slice();
    order.forEach(function (net, k) {
      // where a trunk only turns, the corner is cut at 45 degrees; where three or four ways meet, it is a square junction with a dot
      // a selection only changes which wires are lit, never their shape
      var all = linesOf(net);
      all.forEach(function (m) { m.on = any ? m.test() : true; m.xt = start + k * sp; });
      [true, false].forEach(function (lit) {
      var set = all.filter(function (m) { return m.on === lit; });
      var mine = all;
      if (set.length === 0) { return; }
      var ys = [];
      mine.forEach(function (m) { ys.push(m.y0); ys.push(m.y1); });
      var ymin = Math.min.apply(null, ys), ymax = Math.max.apply(null, ys);
      var near = function (p, q) { return Math.abs(p - q) < 0.75; };
      var deg = function (y) {
        var left = mine.some(function (m) { return near(m.y0, y); }) ? 1 : 0;
        var right = mine.some(function (m) { return near(m.y1, y); }) ? 1 : 0;
        return left + right + (y > ymin + 0.75 ? 1 : 0) + (y < ymax - 0.75 ? 1 : 0);
      };
      // a corner's cut shrinks as the next wire on the trunk gets close, so scrolling changes it smoothly
      var cut = function (y) {
        var gap = ymax - ymin;
        ys.forEach(function (q) { var d = Math.abs(q - y); if (d > 0.75 && d < gap) { gap = d; } });
        return Math.min(12, gap / 2);
      };
      set.forEach(function (m) {
        m.j0 = deg(m.y0) > 2; m.j1 = deg(m.y1) > 2;
        m.c0 = m.j0 ? 0 : cut(m.y0); m.c1 = m.j1 ? 0 : cut(m.y1);
        verts.push({ net: net, x: m.xt, ya: m.y0, yb: m.y1, ca: m.c0, cb: m.c1 });
      });
      });
    });
    var HR = 3;
    // where a wire is crossed at height y: on its vertical, or on the 45 degree cut at either end of it
    var crossAt = function (v, y) {
      if (v.lo !== undefined) { return y > v.lo + 1 && y < v.hi - 1 ? v.x : null; }
      if (y <= Math.min(v.ya, v.yb) + 1 || y >= Math.max(v.ya, v.yb) - 1) { return null; }
      var da = Math.abs(y - v.ya), db = Math.abs(y - v.yb);
      if (da < v.ca) { return v.x - (v.ca - da); }
      if (db < v.cb) { return v.x + (v.cb - db); }
      return v.x;
    };
    var run = function (net, xa, xb, y) {
      var xs = [];
      verts.forEach(function (v) {
        if (v.net === net) { return; }
        var vx = crossAt(v, y);
        if (vx !== null && vx > xa + HR + 2 && vx < xb - HR - 2 && xs.every(function (q) { return Math.abs(q - vx) > 0.5; })) { xs.push(vx); }
      });
      xs.sort(function (p, q) { return p - q; });
      var d = "", i = 0;
      while (i < xs.length) {
        var j = i;
        while (j + 1 < xs.length && xs[j + 1] - xs[j] < 2 * HR + 2) { j += 1; }
        var a = xs[i] - HR, b = xs[j] + HR;
        d += " H " + a + " A " + ((b - a) / 2) + " " + HR + " 0 0 1 " + b + " " + y;
        i = j + 1;
      }
      return d + " H " + xb;
    };
    var hopPath = function (m) {
      var sg = m.y1 < m.y0 ? -1 : 1;
      return "M " + m.x0 + " " + m.y0 + run(m.net, m.x0, m.xt - m.c0, m.y0) + " L " + m.xt + " " + (m.y0 + sg * m.c0) + " V " + (m.y1 - sg * m.c1) + " L " + (m.xt + m.c1) + " " + m.y1 + run(m.net, m.xt + m.c1, m.x1, m.y1);
    };
    order.forEach(function (net, k) {
      var mine = linesOf(net);
      if (mine.length === 0) { return; }
      var groups = any ? [[mine.filter(function (m) { return m.on === false; }), 0.07], [mine.filter(function (m) { return m.on; }), 0.95]] : [[mine, 0.7]];
      groups.forEach(function (gr) {
        if (gr[0].length === 0) { return; }
        stripes(mine[0].cols === undefined ? [mine[0].col] : mine[0].cols).forEach(function (sp, si) {
          var g = svgEl("g", Object.assign({ fill: "none", "stroke-width": mine[0].w, "stroke-linejoin": "round", "stroke-linecap": "round", "clip-path": "url(#lkclip)", opacity: gr[1] }, sp));
          gr[0].forEach(function (m) {
            g.appendChild(svgEl("path", { d: hopPath(m) }));
            if (si === 0 && m.j0) { g.appendChild(svgEl("circle", { cx: m.xt, cy: m.y0, r: 3.6, fill: m.col, stroke: "none" })); }
            if (si === 0 && m.j1) { g.appendChild(svgEl("circle", { cx: m.xt, cy: m.y1, r: 3.6, fill: m.col, stroke: "none" })); }
          });
          linksSvg.appendChild(g);
        });
      });
      if (mine[0].gkey !== undefined) {
        var hg = svgEl("g", { "clip-path": "url(#lkclip)" });
        mine.forEach(function (m) { hg.appendChild(hitPath(hopPath(m), mine[0].gkey, function () { return unionEnds(mine); }, "Show the endings on this wire")); });
        linksSvg.appendChild(hg);
      }
    });
  }
  function anySel() { return selected.length > 0 || Object.keys(picked).length > 0 || pathPick[0] !== null || fset() !== null; }
  function drawMapLinks(pr) {
    var any = anySel();
    ["in", "out"].forEach(function (side) {
      routeSide(pr, mapOuter.filter(function (m) { return m.side === side; }), side, mapOrder, any, {});
    });
  }

  // ---- circuit view: every ending as an AND of its inputs, level ranges as OR gates, outcomes as ORs of endings ----
  var circW = 0;
  var circLinks = [], circNodes = [], circOuter = [], circOrs = [], circOrder = { "in": null, out: null }, circBusEl = null;
  function stateEl(cat, label) { return stateEls.filter(function (n) { return n.cat === cat && n.label === label; })[0]; }
  function catOk(cat, levels) { return fset() !== null || picked[cat] === undefined || levels.indexOf(picked[cat]) !== -1; }
  // OR gates beside the starting-state panel, one per level range, sitting between two rows
  function drawOrGates(pr, ors, any, fix, direct) {
    var fx = fix === undefined ? function (y) { return y; } : fix;
    var reach = [];   // how far right a wire already runs from each level, so a later tap can tee off it
    var taps = [], gates = [];
    ors.slice().sort(function (p, q) { return q.col - p.col; }).forEach(function (o) {
      var rects = o.levels.map(function (lv) { return stateEl(o.cat, lv).el.getBoundingClientRect(); });
      var mid = Math.floor((rects.length - 1) / 2);
      var gy = fx((rects[mid].bottom + rects[mid + 1].top) / 2 - pr.top);
      var right = rects[0].right - pr.left;
      var gx = right + 34 + o.col * 46, gw = 20, n = rects.length, gh = n * 5 + 5;
      var lit = any === false || o.ends.some(okEnd) && catOk(o.cat, o.levels);
      rects.forEach(function (r, k) {
        var cy = fx(r.top + r.height / 2 - pr.top);
        var above = k <= mid;
        var rank = above ? k : n - 1 - k;                 // far members take the outer ports and the track nearest the gate
        var tx = gx - 8 - rank * 11;
        var py = gy + (above ? -(mid - k) - 0.5 : (k - mid - 1) + 0.5) * 5;
        var lvEl = stateEl(o.cat, o.levels[k]).el;
        var tee = (direct !== undefined && direct(lvEl)) || reach.some(function (q) { return q.el === lvEl && q.x >= tx; });
        if (tee === false) { reach.push({ el: lvEl, x: tx - 4 }); }
        var on = any === false ? 0.7 : (o.ends.some(okEnd) && (fset() !== null || picked[o.cat] === undefined || picked[o.cat] === o.levels[k]) ? 0.95 : 0.07);
        taps.push({ right: right, cy: cy, tx: tx, py: py, gx: gx, tee: tee, above: above, on: on, col: stateEl(o.cat, o.levels[k]).col, o: o });
      });
      gates.push({ d: orShape(gx, gy - gh / 2, gw, gh), lit: lit, o: o });
      o.out = { x: gx + gw + pr.left, y: gy + pr.top };
    });
    // a tap's horizontal run hops over any other tap's vertical it crosses
    var hrun = function (self, xa, xb, y) {
      var xs = [];
      taps.forEach(function (t) {
        if (t !== self && t.tx > xa + 4 && t.tx < xb - 4 && y > Math.min(t.cy, t.py) + 1 && y < Math.max(t.cy, t.py) - 1 && xs.indexOf(t.tx) === -1) { xs.push(t.tx); }
      });
      xs.sort(function (p, q) { return p - q; });
      return xs.map(function (x) { return " H " + (x - 3) + " A 3 3 0 0 1 " + (x + 3) + " " + y; }).join("") + " H " + xb;
    };
    taps.forEach(function (t) {
      // a level that also has its own wire is tapped off that wire with a junction dot, not drawn over it
      if (t.tee) { linksSvg.appendChild(svgEl("circle", { cx: t.tx, cy: t.cy, r: 3.4, fill: t.col, stroke: "none", "clip-path": "url(#lkclip)", opacity: t.on })); }
      // when the selection lights this tap but not the wire it tees off, light the lead from the row to the junction too
      if (t.tee && any && t.on > 0.5) {
        linksSvg.appendChild(svgEl("path", { d: "M " + t.right + " " + t.cy + hrun(t, t.right, t.tx, t.cy), "data-lead": "1",
          fill: "none", stroke: t.col, "stroke-width": 2.2, "stroke-linejoin": "round", "stroke-linecap": "round", "clip-path": "url(#lkclip)", opacity: t.on }));
      }
      var d = t.tee ? "M " + t.tx + " " + t.cy : "M " + t.right + " " + t.cy + hrun(t, t.right, t.tx - 4, t.cy) + " L " + t.tx + " " + (t.cy + (t.above ? 4 : -4));
      linksSvg.appendChild(svgEl("path", { d: d + " V " + t.py + hrun(t, t.tx, t.gx + 4, t.py),
        fill: "none", stroke: t.col, "stroke-width": 2.2, "stroke-linejoin": "round", "stroke-linecap": "round", "clip-path": "url(#lkclip)", opacity: t.on }));
      var th = hitPath(d + " V " + t.py + " H " + (t.gx + 4), "or|" + t.o.cat + "|" + t.o.levels.join("/"), function () { return t.o.ends; }, "Show the endings behind this gate");
      th.setAttribute("clip-path", "url(#lkclip)"); th.setAttribute("data-lead", "1");
      linksSvg.appendChild(th);
    });
    gates.forEach(function (g) {
      var gp = svgEl("path", { d: g.d, fill: "var(--card)", stroke: "var(--ink)", "stroke-width": 1.5, "stroke-linejoin": "round", "clip-path": "url(#lkclip)", opacity: g.lit ? 1 : 0.3, "pointer-events": "all" });
      linksSvg.appendChild(clickable(gp, "or|" + g.o.cat + "|" + g.o.levels.join("/"), function () { return g.o.ends; }, "OR gate: any one of these levels. Click to show its endings"));
    });
    return taps.map(function (t) { return { net: null, x: t.tx, lo: Math.min(t.cy, t.py), hi: Math.max(t.cy, t.py) }; });
  }
  function drawCircLinks(pr) {
    var any = anySel();
    drawOrGates(pr, circOrs, any);
    routeSide(pr, circOuter.filter(function (m) { return m.side === "in"; }), "in", circOrder, any, { zr: function () { return circBusEl.getBoundingClientRect().left - 8; } });
    routeSide(pr, circOuter.filter(function (m) { return m.side === "out"; }), "out", circOrder, any, { inset: 18, glyph: true });
  }
  function buildCircuit() {
    var host = document.getElementById("circuit");
    while (host.firstChild !== null) { host.removeChild(host.firstChild); }
    circLinks = []; circNodes = []; circOuter = []; circOrs = []; circOrder = { "in": null, out: null };
    var W = Math.max(600, host.clientWidth === 0 ? 700 : host.clientWidth - 8);
    circW = host.clientWidth;
    var EW = 205, EH = 30, STEP = 39, BH = 34, DARK = "#3a3832", AW = 28;
    var EX = Math.max(330, W - 226 - Math.max(80, Math.round(W * 0.14)));
    var AX = EX - AW - 12;
    var svg = svgEl("svg", { viewBox: "0 0 10 10", role: "img", "aria-label": "Circuit: each ending is an AND gate fed by its decision and starting-state inputs; level ranges pass through OR gates; each outcome is an OR of endings" });
    svg.setAttribute("class", "ribsvg mapsvg");
    var gG = svgEl("g", {}), gL = svgEl("g", { fill: "none" }), gN = svgEl("g", {});
    svg.appendChild(gG); svg.appendChild(gL); svg.appendChild(gN);
    function head(t, x, yy) { var h = svgEl("text", { x: x, y: yy }); h.setAttribute("class", "ribhead"); h.textContent = t; gN.appendChild(h); }
    function node(x, yy, w, h, fill, label, anchorStart, act) {
      var g = svgEl("g", { tabindex: 0, role: "button" });
      g.setAttribute("class", "ribnode");
      g.appendChild(svgEl("rect", { x: x, y: yy, width: w, height: h, rx: 6, fill: fill, stroke: "#1d1d1b", "stroke-width": 1.5 }));
      var tx = svgEl("text", { x: anchorStart ? x + 8 : x + w / 2, y: yy + h / 2 + 4, "text-anchor": anchorStart ? "start" : "middle", fill: "#1d1d1b" });
      tx.setAttribute("class", "riblabel"); tx.textContent = label; g.appendChild(tx);
      g.addEventListener("click", act);
      g.addEventListener("keydown", function (ev) { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); act(); } });
      gN.appendChild(g);
      return g;
    }
    function wire(d, ends) {
      var p = svgEl("path", { d: d, stroke: DARK, "stroke-width": 2.4, "stroke-linecap": "round", "stroke-linejoin": "round", opacity: 0.65 });
      gL.appendChild(p);
      circLinks.push({ el: p, test: function () { return ends.some(okEnd); } });
    }
    // decision inputs: three either/or boxes stacked above the endings, wired so their buses never cross
    var rows = [
      { title: Q2["Take deal"], first: "Take deal", opts: ["Stay Down", "Defend Jason"] },
      { title: "First decision", first: null, opts: ["Take deal", "Shoot"] },
      { title: Q2.Shoot, first: "Shoot", opts: ["No Surrender", "Swim for It"] }
    ];
    var BW = 226, OWd = 98, top = 30;
    var busOrder = ["Defend Jason", "Stay Down", "Take deal", "No Surrender", "Swim for It"];
    var busX = {};
    busOrder.forEach(function (b, i) { busX[b] = AX - 12 - (busOrder.length - 1 - i) * 9; });
    var marker = svgEl("rect", { x: busX["Defend Jason"], y: 0, width: 1, height: 1, fill: "none" });
    gG.appendChild(marker); circBusEl = marker;
    var busStart = {};
    var optPos = {};
    rows.forEach(function (r, ri) {
      var by = top + ri * (BH + 22);
      var bxr = svgEl("rect", { x: EX, y: by, width: BW, height: BH, rx: 10, fill: "#f6f3ea", stroke: "#1d1d1b", "stroke-width": 1.5 });
      var tt = svgEl("title", {}); tt.textContent = r.title + ": exactly one"; bxr.appendChild(tt);
      gG.appendChild(bxr);
      var ot = svgEl("text", { x: EX + BW / 2, y: by + BH / 2 + 4, "text-anchor": "middle" }); ot.setAttribute("class", "maphead"); ot.textContent = "or"; gG.appendChild(ot);
      r.opts.forEach(function (o, oi) {
        var ox = oi === 0 ? EX + 5 : EX + BW - OWd - 5;
        var first = r.first === null ? o : r.first, second = r.first === null ? null : o;
        var ends = real.filter(function (e) { return e.choices[0] === first && (second === null || e.choices[1] === second); });
        var g = node(ox, by + 5, OWd, BH - 10, "#e9e4d4", o, false, function () { setDec(first, second); });
        circNodes.push({ el: g, ends: ends, sel: function () { return fset() === null && pathPick[0] === first && (second === null || pathPick[1] === second); } });
        optPos[o] = { x: ox, cx: ox + OWd / 2, y: by, mid: by + BH / 2, ends: ends };
        if (busX[o] === undefined) { return; }
        var bx = busX[o];
        if (oi === 0) { busStart[o] = "M " + EX + " " + (by + BH / 2) + " H " + (bx + 8) + " L " + bx + " " + (by + BH / 2 + 8); }
        else {
          var ly = ri === 0 ? by - 9 : by + BH + 9, edge = ri === 0 ? by : by + BH;
          busStart[o] = "M " + (ox + OWd / 2) + " " + edge + " V " + ly + " H " + (bx + 8) + " L " + bx + " " + (ly + 8);
        }
      });
    });
    wire("M " + optPos["Take deal"].cx + " " + optPos["Take deal"].y + " V " + (optPos["Stay Down"].y + BH), optPos["Take deal"].ends.filter(function (e) { return e.choices[1] !== undefined; }));
    wire("M " + optPos.Shoot.cx + " " + (optPos.Shoot.y + BH) + " V " + optPos["Swim for It"].y, optPos.Shoot.ends);
    var y0 = top + 3 * (BH + 22) + 14;
    head("Endings", EX, y0 - 8);
    var orBy = {};
    real.forEach(function (e, ei) {
      var ey = y0 + ei * STEP, cy = ey + EH / 2;
      // AND gate
      var ag = svgEl("path", { d: "M " + AX + " " + ey + " H " + (AX + AW - 15) + " A 15 15 0 0 1 " + (AX + AW - 15) + " " + (ey + EH) + " H " + AX + " Z", fill: "#ffffff", stroke: "#1d1d1b", "stroke-width": 1.5, "stroke-linejoin": "round" });
      var agG = svgEl("g", {}); agG.appendChild(ag);
      var at = svgEl("title", {}); at.textContent = "AND: every input must hold"; agG.appendChild(at);
      gN.appendChild(agG);
      circNodes.push({ el: agG, ends: [e], sel: function () { return false; } });
      var port = svgEl("rect", { x: AX, y: ey + 10, width: 1, height: EH - 10, fill: "none" });
      gG.appendChild(port);
      wire("M " + (AX + AW) + " " + cy + " H " + EX, [e]);
      var last = e.choices[e.choices.length - 1];
      wire(busStart[last] + " V " + (ey + 5 - 6) + " L " + (busX[last] + 6) + " " + (ey + 5) + " H " + AX, [e]);
      e.facts.forEach(function (f) {
        var levels = expandLabel(f.label);
        var target = { el: port };
        if (levels.length === 1) {
          var sn = stateEl(f.cat, levels[0]);
          circOuter.push({ side: "in", src: sn.el, route: target, col: sn.col, w: 2.2, test: function () { return okEnd(e) && catOk(f.cat, levels); } });
          return;
        }
        var key = f.cat + "|" + f.label;
        if (orBy[key] === undefined) {
          orBy[key] = { cat: f.cat, levels: levels, ends: [], col: 0, out: { x: 0, y: 0 } };
          circOrs.push(orBy[key]);
        }
        var og = orBy[key];
        og.ends.push(e);
        circOuter.push({ side: "in", pt: function () { return og.out; }, route: target, col: TINT_FG[f.cat], w: 2.2, test: function () { return okEnd(e) && catOk(f.cat, levels); } });
      });
      var g = node(EX, ey, EW, EH, "#ffffff", e.name, true, function () { setFocus(e); });
      circNodes.push({ el: g, ends: [e], sel: function () { return e === focus; } });
      e.outcomes.forEach(function (k, ki) {
        circOuter.push({ side: "out", src: g.firstChild, key: k, frac: 0.5 + (ki - (e.outcomes.length - 1) / 2) * 0.22, col: COLORS[k], w: 3, test: function () { return okEnd(e); } });
      });
    });
    // OR gates whose level ranges overlap go in a second column
    circOrs.forEach(function (o, i) {
      circOrs.slice(0, i).forEach(function (p) {
        if (p.cat === o.cat && p.col === o.col && p.levels.some(function (lv) { return o.levels.indexOf(lv) !== -1; })) { o.col = p.col + 1; }
      });
    });
    var H = y0 + real.length * STEP + 6;
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("width", W); svg.setAttribute("height", H);
    host.appendChild(svg);
  }
  function circState(any) {
    circLinks.forEach(function (l) { l.el.setAttribute("opacity", any ? (l.test() ? 0.95 : 0.07) : 0.65); });
    circNodes.forEach(function (n) {
      var s = n.sel();
      n.el.setAttribute("opacity", any && s === false && n.ends.some(okEnd) === false ? 0.3 : 1);
      n.el.classList.toggle("gsel", s);
    });
  }
  // ---- hybrid view: the Map's time order, with real gates in place of the Check boxes ----
  var hybW = 0, hybH = 0, hybLay = [8, 4];
  var hyb = { links: [], nodes: [], outer: [], ors: [], order: { "in": null, out: null }, zrEl: null, focusBuilt: null, focusEl: null, vsegs: [], svg: null };
  // a wire that a gate has joined alternates the colours of the wires it joined: one layer per colour, each drawn in its own turn of the dash
  var STRIPE = 8;
  function stripes(cols) {
    return cols.map(function (c, i) {
      return cols.length === 1 ? { stroke: c } : { stroke: c, "stroke-dasharray": STRIPE + " " + (cols.length - 1) * STRIPE, "stroke-dashoffset": i === 0 ? 0 : -i * STRIPE, "stroke-linecap": "butt" };
    });
  }
  // AND gates join nets near the starting state: the first binds Jason's and Lucia's profile, later ones join that wire or an OR gate
  // with others that the same endings need, so one wire runs on instead of several
  var CAT_WORD = { jprofile: "Jason", lprofile: "Lucia", savings: "savings", relationship: "relationship" };
  function drawAndGates(pr, any, fix) {
    var vs = [];
    hyb.ands.forEach(function (g) { g.placed = false; });
    var rowYs = stateEls.map(function (n) { var r = n.el.getBoundingClientRect(); return fix(r.top + r.height / 2 - pr.top); });
    hyb.ands.forEach(function (g) {
      var ax = g.a.out.x - pr.left, ay = g.a.out.y - pr.top, bx = g.b.out.x - pr.left, by = g.b.out.y - pr.top;
      var gw = 15, gh = 16;
      var gy = fix((ay + by) / 2);
      // keep clear of any OR gate's output wire, of a starting-state row's own wire, and of another AND gate, at the same height
      while (rowYs.some(function (ry) { return Math.abs(ry - gy) < gh / 2 + 6; }) || hyb.ors.some(function (o) { return Math.abs(o.out.y - pr.top - gy) < 2 * GRID - 1; }) ||
        hyb.ands.some(function (o) { return o.placed && o !== g.a && o !== g.b && Math.abs(o.out.y - pr.top - gy) < gh + 10; })) { gy += GRID; }
      // each gate's two vertical feeds take a lane of their own, so that another gate's feeds never run along them
      var lo = Math.min(ay, by, gy - 4), hi = Math.max(ay, by, gy + 4), tx = Math.max(ax, bx) + 8;
      // and no feed runs through a gate body, nor does a gate body sit on a feed: a gate moves right until neither happens
      var bodies = hyb.ands.filter(function (o) { return o.placed; }).map(function (o) { return o.body; });
      while (vs.some(function (v) { return Math.abs(v.x - tx) < 7 && v.lo < hi + 3 && v.hi > lo - 3; }) ||
        bodies.some(function (bd) { return tx > bd.l - 4 && tx < bd.r + 4 && bd.t < hi + 3 && bd.b > lo - 3; }) ||
        vs.some(function (v) { return v.x > tx + 7 - 4 && v.x < tx + 7 + gw + 4 && v.lo < gy + gh / 2 + 3 && v.hi > gy - gh / 2 - 3; })) { tx += 7; }
      var gl = tx + 7;
      g.body = { l: gl, r: gl + gw, t: gy - gh / 2, b: gy + gh / 2 };
      var alive = g.ends.some(okEnd);
      var reqsOk = function (n) { return n.reqs.every(function (r) { return catOk(r.cat, r.levels); }); };
      [[ax, ay, gy - 4, g.a], [bx, by, gy + 4, g.b]].forEach(function (q) {
        var net = q[3], on = any === false ? 0.7 : (alive && reqsOk(net) ? 0.95 : 0.07);
        var cols = net.cols;
        var col = cols[0];
        if (hyb.outer.some(function (m) { return m.net === net; })) {
          linksSvg.appendChild(svgEl("circle", { cx: tx, cy: q[1], r: 3.4, fill: col, stroke: "none", "clip-path": "url(#lkclip)", opacity: on }));
        }
        stripes(cols).forEach(function (sp) {
          linksSvg.appendChild(svgEl("path", Object.assign({ d: "M " + q[0] + " " + q[1] + " H " + tx + " V " + q[2] + " H " + (gl + 1), "data-lead": "1",
            fill: "none", "stroke-width": 2.2, "stroke-linejoin": "round", "stroke-linecap": "round", "clip-path": "url(#lkclip)", opacity: on }, sp)));
        });
        var lh = hitPath("M " + q[0] + " " + q[1] + " H " + tx + " V " + q[2] + " H " + (gl + 1), "and|" + g.key, function () { return g.ends; }, "Show the endings behind this gate");
        lh.setAttribute("clip-path", "url(#lkclip)"); lh.setAttribute("data-lead", "1");
        linksSvg.appendChild(lh);
        vs.push({ net: null, x: tx, lo: Math.min(q[1], q[2]), hi: Math.max(q[1], q[2]) });
      });
      var lit = any === false || (alive && reqsOk(g));
      var ag = svgEl("path", { d: "M " + gl + " " + (gy - gh / 2) + " H " + (gl + gw - gh / 2) + " A " + (gh / 2) + " " + (gh / 2) + " 0 0 1 " + (gl + gw - gh / 2) + " " + (gy + gh / 2) + " H " + gl + " Z",
        fill: "var(--card)", stroke: "var(--ink)", "stroke-width": 1.5, "stroke-linejoin": "round", "clip-path": "url(#lkclip)", opacity: lit ? 1 : 0.3, "pointer-events": "all" });
      var words = g.reqs.map(function (r) { return CAT_WORD[r.cat]; }).filter(function (w, i, all) { return all.indexOf(w) === i; });
      linksSvg.appendChild(clickable(ag, "and|" + g.key, function () { return g.ends; }, "AND gate: all of " + words.join(", ") + " in these bands. Click to show its endings"));
      g.out = { x: gl + gw + pr.left, y: gy + pr.top };
      g.placed = true;
    });
    return vs;
  }
  function drawHybLinks(pr) {
    var any = anySel();
    var ins = hyb.outer.filter(function (m) { return m.side === "in"; });
    var ref = ins[0].route.el.getBoundingClientRect();
    var want = (((ref.top + ref.height / 2 - pr.top + viewWrap.scrollTop + GRID / 2) % GRID) + GRID) % GRID;
    var fix = function (y) { return y + ((((want - y) % GRID) + GRID + GRID / 2) % GRID) - GRID / 2; };
    var tapV = drawOrGates(pr, hyb.ors, any, fix, function (elx) { return ins.some(function (m) { return m.src === elx; }); });
    var andV = drawAndGates(pr, any, fix);
    var sr = hyb.svg.getBoundingClientRect();
    var dv = andV.concat(tapV).concat(hyb.vsegs.map(function (v) { return { net: null, x: v.x + sr.left - pr.left, lo: v.lo + sr.top - pr.top, hi: v.hi + sr.top - pr.top }; }));
    routeBus(pr, hyb.outer.filter(function (m) { return m.side === "in"; }), "in", hyb.order, any, { verts: dv, zr: function () { return hyb.zrEl.getBoundingClientRect().left - 10; } });
    routeBus(pr, hyb.outer.filter(function (m) { return m.side === "out"; }), "out", hyb.order, any, { inset: 0 });
    // the wires that reach the small gate turn down into its flat top; the lower one turns first, so they do not cross
    var gi = ins.filter(function (m) { return m.route.el === hyb.gate.pin; }).sort(function (p, q) { return q.y1 - p.y1; });
    var gx = hyb.gate.x + sr.left - pr.left, gt = hyb.gate.top + sr.top - pr.top;
    gi.forEach(function (m, i) {
      var tx = gx - hyb.gate.step * (gi.length - 1 - i);
      var d = "M " + (m.x1 - 1) + " " + m.y1 + " H " + (tx - 4) + " Q " + tx + " " + m.y1 + " " + tx + " " + (m.y1 + 4) + " V " + (gt + 1);
      stripes(m.cols === undefined ? [m.col] : m.cols).forEach(function (sp) {
        linksSvg.appendChild(svgEl("path", Object.assign({ d: d, fill: "none", "stroke-width": m.w, "stroke-linejoin": "round", "stroke-linecap": "round", "clip-path": "url(#lkclip)", opacity: any ? (m.on ? 0.95 : 0.07) : 0.7 }, sp)));
      });
    });
    var bi = ins.filter(function (m) { return m.route.el === hyb.bridgeIn.pin; });
    var bx = hyb.bridgeIn.x + sr.left - pr.left, by = hyb.bridgeIn.y + sr.top - pr.top;
    bi.forEach(function (m, i) {
      var tx = bx - 8 - GRID * i, ey = by + GRID * (i - (bi.length - 1) / 2);
      var d = "M " + (m.x1 - 1) + " " + m.y1 + " H " + (tx - 4) + " Q " + tx + " " + m.y1 + " " + tx + " " + (m.y1 + 4) + " V " + (ey - 4) + " Q " + tx + " " + ey + " " + (tx + 4) + " " + ey + " H " + bx;
      stripes(m.cols === undefined ? [m.col] : m.cols).forEach(function (sp) {
        linksSvg.appendChild(svgEl("path", Object.assign({ d: d, fill: "none", "stroke-width": m.w, "stroke-linejoin": "round", "stroke-linecap": "round", "clip-path": "url(#lkclip)", opacity: any ? (m.on ? 0.95 : 0.07) : 0.7 }, sp)));
      });
    });
    var hw = hyb.gate.w / 2;
    linksSvg.appendChild(svgEl("path", { d: "M " + (gx - hw) + " " + gt + " H " + (gx + hw) + " V " + (gt + hyb.gate.s) + " A " + hw + " " + hw + " 0 0 1 " + (gx - hw) + " " + (gt + hyb.gate.s) + " Z",
      fill: "var(--card)", stroke: any && hyb.gate.ends.some(okEnd) === false ? "var(--c-bbb9b3)" : "var(--ink)", "stroke-width": 1.5, "stroke-linejoin": "round", "clip-path": "url(#lkclip)" }));
  }
  // HTML and CSS port: the forks and endings are ordinary elements placed by a CSS grid and a flex column.
  // Script only measures where the browser put them, then draws the wires between them.
  // the first choice's two routes and the later choices on the one that has them, in the order the tree meets them
  function hybridShape() {
    var root = TREE.next;
    function hasChoice(n) { return n.kind === "dec" && (n.cat === "choice" || n.branches.some(function (b) { return hasChoice(b.node); })); }
    var mains = root.branches.filter(function (b) { return hasChoice(b.node); });
    if (root.branches.length !== 2 || mains.length !== 1) { throw new Error("the diagram needs a first choice of two routes, one of which has later choices"); }
    var seq = [];
    (function walk(n) {
      if (n.kind === "end") { if (seq.indexOf("direct") === -1) { seq.push("direct"); } return; }
      // one choice can be reached by several routes: it is one fork
      if (n.cat === "choice") { if (seq.every(function (f) { return f === "direct" || f.q !== n.q; })) { seq.push({ q: n.q, labels: n.branches.map(function (b) { return b.label; }) }); } return; }
      n.branches.forEach(function (b) { walk(b.node); });
    })(mains[0].node);
    var ok = seq.length === 3 && seq[0] !== "direct" && seq[1] === "direct" && seq[2] !== "direct" && seq[0].labels.length === 2 && seq[2].labels.length === 2;
    if (ok === false) { throw new Error("the diagram needs a later choice, a route with none, then another later choice"); }
    var other = root.branches.filter(function (b) { return b !== mains[0]; })[0];
    return { main: mains[0].label, other: other.label, early: seq[0], late: seq[2], rootTitle: DATA.tree.title !== undefined ? DATA.tree.title : root.q };
  }
  // a later choice is named by what comes before the colon in its question
  function forkTitle(q) { var i = q.indexOf(":"); return i > 0 ? q.slice(0, i) : q; }
  function buildHybrid() {
    var host = document.getElementById("hybrid");
    while (host.firstChild !== null) { host.removeChild(host.firstChild); }
    hyb.links = []; hyb.nodes = []; hyb.vsegs = []; hyb.focusBuilt = focus; hyb.focusEl = null; hyb.outer = []; hyb.ors = []; hyb.ands = []; hyb.order = { "in": null, out: null };
    var DARK = "var(--c-3a3832)";
    var hd = el("div", "hd");
    var svg = svgEl("svg", { "aria-hidden": "true" });
    svg.setAttribute("class", "hdw");
    hd.appendChild(svg);
    var zr = el("span", "hzr");
    hd.appendChild(zr); hyb.zrEl = zr;
    function wire(d, ends) {
      var p = svgEl("path", { d: d, fill: "none", stroke: DARK, "stroke-width": 2.4, "stroke-linecap": "round", "stroke-linejoin": "round", opacity: 0.65 });
      svg.appendChild(p);
      svg.appendChild(hitPath(d, "dec|" + d, function () { return ends; }, "Show the endings on this wire"));
      hyb.links.push({ el: p, test: function () { return ends.some(okEnd); } });
    }
    var orBy = {}, andBy = {}, feeds = [];
    function orGate(cat, label, ends) {
      var key = cat + "|" + label;
      if (orBy[key] === undefined) {
        var levels = expandLabel(label);
        orBy[key] = { key: key, cat: cat, label: label, levels: levels, reqs: [{ cat: cat, levels: levels }], cols: [TINT_FG[cat]], ends: [], col: 0, out: { x: 0, y: 0 } };
        hyb.ors.push(orBy[key]);
      }
      orBy[key].ends = orBy[key].ends.concat(ends);
      return orBy[key];
    }
    // an AND gate takes two nets, which are OR gates or the outputs of earlier AND gates; one wire runs on from it
    function andGate(a, b, ends) {
      var key = a.key + " & " + b.key;
      if (andBy[key] === undefined) { andBy[key] = { key: key, a: a, b: b, reqs: a.reqs.concat(b.reqs), cols: a.cols.concat(b.cols.filter(function (c) { return a.cols.indexOf(c) === -1; })), ends: [], out: { x: 0, y: 0 }, placed: false }; hyb.ands.push(andBy[key]); }
      andBy[key].ends = andBy[key].ends.concat(ends);
      return andBy[key];
    }
    // the wires are queued, because which inputs are worth joining only shows once every target is known
    function feedFacts(target, ends, facts) { feeds.push({ target: target, ends: ends, facts: facts }); }
    // Jason's and Lucia's profile are joined when a target needs the same band of both. After that, any two nets that
    // enough targets need together are joined by one gate placed near the starting state, and so on until none is left.
    // a join adds a wire to the bus beside the starting state, so it takes at least this many targets to save more than it costs
    var MIN_JOIN = 3;
    // the joins need the wide layout: below it the gutter beside the starting state has no room for another track at the clearance
    var JOINS_FROM = "(min-width:1400px)";
    function flushFeeds() {
      var joining = window.matchMedia(JOINS_FROM).matches;
      var calls = feeds.map(function (c) {
        var jf = c.facts.filter(function (f) { return f.cat === "jprofile"; })[0], lf = c.facts.filter(function (f) { return f.cat === "lprofile"; })[0];
        var bound = jf !== undefined && lf !== undefined && jf.label === lf.label && expandLabel(jf.label).length > 1;
        var terms = [];
        if (bound) { terms.push({ net: andGate(orGate("jprofile", jf.label, c.ends), orGate("lprofile", lf.label, c.ends), c.ends) }); }
        c.facts.forEach(function (f) {
          if (bound && (f.cat === "jprofile" || f.cat === "lprofile")) { return; }
          terms.push(expandLabel(f.label).length === 1 ? { fact: f } : { net: orGate(f.cat, f.label, c.ends) });
        });
        return { c: c, terms: terms };
      });
      var pairKey = function (p, q) { return [p.net.key, q.net.key].sort().join(" + "); };
      var pairsOf = function (k) {
        var nets = k.terms.filter(function (t) { return t.net !== undefined; }), out = [];
        for (var i = 0; i < nets.length; i += 1) { for (var j = i + 1; j < nets.length; j += 1) { out.push([nets[i], nets[j]]); } }
        return out;
      };
      for (;;) {
        var count = {};
        calls.forEach(function (k) { pairsOf(k).forEach(function (pq) { var key = pairKey(pq[0], pq[1]); count[key] = (count[key] || 0) + 1; }); });
        var best = null;
        if (joining === false) { break; }
        Object.keys(count).sort().forEach(function (key) { if (count[key] >= MIN_JOIN && (best === null || count[key] > count[best])) { best = key; } });
        if (best === null) { break; }
        calls.forEach(function (k) {
          var hit = pairsOf(k).filter(function (pq) { return pairKey(pq[0], pq[1]) === best; })[0];
          if (hit === undefined) { return; }
          var at = k.terms.indexOf(hit[0]), other = k.terms.indexOf(hit[1]);
          k.terms[Math.min(at, other)] = { net: andGate(hit[0].net, hit[1].net, k.c.ends) };
          k.terms.splice(Math.max(at, other), 1);
        });
      }
      calls.forEach(function (k) {
        var ends = k.c.ends;
        k.terms.forEach(function (t) {
          if (t.fact !== undefined) {
            var level = expandLabel(t.fact.label)[0], sn = stateEl(t.fact.cat, level);
            hyb.outer.push({ side: "in", src: sn.el, route: k.c.target, col: sn.col, w: 2.2, ends: ends, gkey: "in|" + t.fact.cat + "|" + t.fact.label,
              test: function () { return ends.some(okEnd) && catOk(t.fact.cat, [level]); } });
            return;
          }
          var n = t.net, joined = n.a !== undefined;
          hyb.outer.push({ side: "in", net: n, pt: function () { return n.out; }, route: k.c.target, col: n.cols[0], cols: n.cols, w: 2.2, ends: ends,
            gkey: joined ? "andnet|" + n.key : "in|" + n.cat + "|" + n.label,
            test: function () { return ends.some(okEnd) && n.reqs.every(function (r) { return catOk(r.cat, r.levels); }); } });
        });
      });
      feeds = [];
    }
    // what every one of these endings needs
    function commonFacts(ends) {
      return ends[0].facts.filter(function (f) { return ends.every(function (e) { return e.facts.some(function (g) { return g.cat === f.cat && g.label === f.label; }); }); });
    }
    function byChoice(c0, c1) { return endings.filter(function (e) { return e.choices[0] === c0 && e.choices[1] === c1; }); }
    function option(first, second) {
      return { label: second, dec: [first, second], ends: byChoice(first, second), act: function () { setDec(first, second); },
        sel: function () { return fset() === null && pathPick[0] === first && pathPick[1] === second; } };
    }
    function firstOpt(d) {
      return { label: d, dec: [d, null], ends: endings.filter(function (e) { return e.choices[0] === d; }), act: function () { setDec(d, null); },
        sel: function () { return fset() === null && pathPick[0] === d; } };
    }
    // a fork: its name and its two options. CSS decides the size and where the options sit
    function fork(cls, title, first, opts, gate) {
      var box = el("div", "fork " + cls + (gate ? " gated" : ""));
      box.title = "Fork: one way in, exactly one way out";
      if (gate) {
        var amp = el("span", "famp", "&");
        amp.title = "AND: this fork is only offered when every input holds";
        box.appendChild(amp);
      }
      var all = [];
      opts.forEach(function (o) { all = all.concat(o.ends); });
      var tt;
      if (first === null) {
        tt = el("span", "ftitle", title);
      } else {
        tt = el("button", "ftitle", title);
        tt.type = "button";
        tt.addEventListener("click", function () { setDec(first, "*"); });
        hyb.nodes.push({ el: tt, ends: all, sel: function () { return fset() === null && pathPick[0] === first && pathPick[1] === "*"; } });
      }
      opts.forEach(function (o, oi) {
        var b = el("button", "opt", o.label);
        b.type = "button";
        var rec = { el: b, ends: o.ends, sel: o.sel, dec: o.dec, off: false };
        b.addEventListener("click", function () { if (rec.off === false) { o.act(); } });
        hyb.nodes.push(rec);
        o.el = b;
        if (oi === 1) { box.appendChild(tt); }
        box.appendChild(b);
      });
      if (opts.length < 2) { box.appendChild(tt); }
      hd.appendChild(box);
      return box;
    }
    // The drawing below is laid out for one shape of tree: a first choice, then on one of its routes an earlier later-choice, a route
    // with no later choice, and a second later-choice. Which labels fill that shape comes from the data. The slot names below
    // (swim, noSur, stay, defend and the like) only name slots and are never compared with a label.
    var shape = hybridShape();
    var take = firstOpt(shape.other), shoot = firstOpt(shape.main);
    var defend = option(shape.main, shape.late.labels[1]), stay = option(shape.main, shape.late.labels[0]);
    var noSur = option(shape.main, shape.early.labels[1]), swim = option(shape.main, shape.early.labels[0]);
    var mendezEl = fork("mendez", shape.rootTitle, null, [take, shoot], false);
    var direct = byChoice(shape.main, undefined);
    // the small AND gate leads to the endings on this route that need both profiles at their lowest band
    function lowestBand(cat) {
      var found;
      (function walk(n) {
        if (found !== undefined || n.kind !== "dec") { return; }
        if (n.cat === cat) { found = n.branches.filter(function (b) { return expandLabel(b.label).indexOf(PROFILE_LEVELS[0]) !== -1; })[0].label; return; }
        n.branches.forEach(function (b) { walk(b.node); });
      })(TREE.next);
      return found;
    }
    var lowJ = lowestBand("jprofile"), lowL = lowestBand("lprofile");
    var nopEnds = direct.filter(function (e) { return e.facts.some(function (f) { return f.cat === "jprofile" && f.label === lowJ; }) && e.facts.some(function (f) { return f.cat === "lprofile" && f.label === lowL; }); });
    var loneEnds = direct.filter(function (e) { return nopEnds.indexOf(e) === -1; });
    var roofEnds = stay.ends.concat(defend.ends), bridgeEnds = swim.ends.concat(noSur.ends);
    var roofEl = fork("roof", forkTitle(shape.late.q), null, [defend, stay], true);
    var nopEl = fork("nop", "No prompt", null, [], true);
    var bridgeEl = fork("bridge", forkTitle(shape.early.q), null, [noSur, swim], true);
    var forksEl = el("div", "forks");
    [roofEl, nopEl, bridgeEl].forEach(function (f) { forksEl.appendChild(f); });
    hd.appendChild(forksEl);
    // the route with no second choice has no box of its own: a small AND gate on Shoot's wire takes its inputs
    nopEl.style.display = "none";
    var roofPin = el("span", "pin");
    roofEl.appendChild(roofPin);
    // the other two gates take their inputs on a riser above the box
    function riser() { var t = el("span", "ftab"), pn = el("span", "pin"); t.appendChild(pn); hd.appendChild(t); return { tab: t, pin: pn }; }
    var nopRise = riser(), bridgeRise = riser();
    nopRise.tab.classList.add("andg");
    nopRise.tab.title = "AND: this route is only taken when every input holds";
    nopRise.tab.setAttribute("role", "button"); nopRise.tab.setAttribute("tabindex", "0");
    nopRise.tab.setAttribute("aria-label", "Show the endings with no second choice");
    nopRise.tab.addEventListener("click", function () { pickGroup("nopgate", nopEnds); });
    nopRise.tab.addEventListener("keydown", function (ev) { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); pickGroup("nopgate", nopEnds); } });
    hyb.nodes.push({ el: nopRise.tab, ends: nopEnds, sel: function () { return false; } });
    var gated = [{ box: roofEl, ends: roofEnds, pin: roofPin, key: "roofgate" }, { box: nopEl, ends: nopEnds, pin: nopRise.pin, key: "nopgate" }, { box: bridgeEl, ends: bridgeEnds, pin: bridgeRise.pin, key: "bridgegate" }];
    gated.forEach(function (g) {
      g.common = commonFacts(g.ends);
      g.skip = g.common.map(function (f) { return f.cat; });
      var amp = g.box.querySelector(".famp");
      amp.setAttribute("role", "button"); amp.setAttribute("tabindex", "0");
      amp.addEventListener("click", function () { pickGroup(g.key, g.ends); });
      amp.addEventListener("keydown", function (ev) { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); pickGroup(g.key, g.ends); } });
    });
    // every ending is a row in one flex column; CSS shares out the spare height between the rows
    var rowsEl = el("div", "erows");
    var rowRecs = [];
    function outWire(src, k, offset, ends) {
      hyb.outer.push({ side: "out", src: src, key: k, frac: offset / 30, col: COLORS[k], w: 3, test: function () { return ends.some(okEnd); }, ends: ends, gkey: "out|" + k });
    }
    // a main ending whose credits scene depends on the savings is one box: the ending on top, one line per credits scene below.
    // What both scenes share is wired from the top line, and what the credits decide from each scene's own line.
    function groupRow(vs, bus, skip, src) {
      var open = vs.indexOf(focus) !== -1;
      var b = el("div", "erow grp" + (open ? " open" : ""));
      b.setAttribute("data-key", "g" + endings.indexOf(vs[0]));
      var head = el("button", "ebtn ghead");
      head.type = "button";
      var amp = el("span", "eamp", "&");
      amp.title = "AND: every input on the left must hold";
      head.appendChild(amp);
      var nameBox = el("span", "hnm");
      nameBox.appendChild(el("span", "enm", vs[0].main));
      head.appendChild(nameBox);
      // a rank both credits scenes share sits on the ending itself
      var sharedRank = RANKS[vs[0].name] !== undefined && vs.every(function (v) { return RANKS[v.name] === RANKS[vs[0].name]; });
      var split = src === false;
      // the ending is the left half of the box and its credits scenes the right half; what both scenes share leaves above them
      if (split) {
        b.classList.add("split");
        head.style.gridColumn = "1"; head.style.gridRow = "1 / span " + vs.length;
        if (sharedRank) { nameBox.appendChild(rankChip(vs[0].name)); }
      } else if (sharedRank) { head.appendChild(rankChip(vs[0].name)); }
      var pin = el("span", "pin"), pout = el("span", "pout");
      head.title = src ? "Show every case in which this ending happens" : "Show both credits scenes of this ending";
      head.addEventListener("click", function () { pickGroup("main|" + groupKey(vs[0]), vs); });
      b.appendChild(head);
      var common = vs[0].outcomes.filter(function (k) { return vs.every(function (v) { return v.outcomes.indexOf(k) !== -1; }); });
      var own = function (v) { return v.outcomes.filter(function (k) { return common.indexOf(k) === -1; }); };
      // in a split card the wires leave in reading order: the first scene's, then what both share, then the second scene's
      var lead = split ? own(vs[0]).length : 0;
      var subs = vs.map(function (v, vi) {
        var sb = el("button", "esub");
        sb.type = "button";
        sb.setAttribute("aria-expanded", v === focus ? "true" : "false");
        if (split) { sb.style.gridColumn = "2"; sb.style.gridRow = String(vi + 1); }
        var chip = el("span", src ? "schip who" : "schip", src ? v.who : v.savLabel === "< $2M" ? "<$2M" : v.savLabel);
        chip.title = src ? "Whether the sources agree on this case" : "Family Savings: " + (v.savLabel === "< $2M" ? "under $2M" : v.savLabel);
        sb.appendChild(chip);
        sb.appendChild(el("span", "snm", v.credit));
        if (sharedRank === false && RANKS[v.name] !== undefined) { sb.appendChild(rankChip(v.name)); }
        var sp = el("span", "pout");
        sb.appendChild(sp);
        sb.addEventListener("click", function () { setFocus(v); });
        b.appendChild(sb);
        hyb.nodes.push({ el: sb, ends: [v], within: vs, sel: function () { return v === focus; } });
        own(v).forEach(function (k, ki) { outWire(split && vi === 0 ? pout : sp, k, 3 + GRID * ki, [v]); });
        if (v === focus) { hyb.focusEl = sb; }
        if (src) {
          // each case has its own inputs; any one of them is enough
          var si = el("span", "pin");
          sb.appendChild(si);
          feedFacts({ el: si }, [v], v.facts);
          return { el: sb, pout: sp, pin: si };
        }
        return { el: sb, pout: sp };
      });
      if (open) {
        var fx = el("div", "hfx");
        fx.appendChild(el("p", undefined, focus.text));
        b.appendChild(fx);
      }
      b.appendChild(pin); b.appendChild(pout);
      rowsEl.appendChild(b);
      hyb.nodes.push({ el: b, ends: vs, sel: function () { return vs.indexOf(focus) !== -1; } });
      feedFacts({ el: pin }, vs, commonFacts(vs).filter(function (f) { return skip.indexOf(f.cat) === -1; }));
      common.forEach(function (k, ki) { outWire(pout, k, 3 + GRID * (lead + ki), vs); });
      rowRecs.push({ ends: vs, gap: false, box: b, pin: pin, pout: pout, bus: bus, subs: subs });
    }
    function row(e, bus, skip) {
      var b = el("div", "erow" + (e.gap ? " gap" : "") + (e === focus ? " open" : ""));
      b.setAttribute("data-key", "r" + endings.indexOf(e));
      var btn = el("button", "ebtn");
      btn.type = "button";
      btn.setAttribute("aria-expanded", e === focus ? "true" : "false");
      var amp = el("span", "eamp", "&");
      amp.title = "AND: every input on the left must hold";
      btn.appendChild(amp);
      btn.appendChild(el("span", "enm", e.name));
      if (RANKS[e.name] !== undefined) { btn.appendChild(rankChip(e.name)); }
      btn.addEventListener("click", function () { setFocus(e); });
      b.appendChild(btn);
      if (e === focus) {
        var fx = el("div", "hfx");
        fx.appendChild(el("p", undefined, e.text));
        b.appendChild(fx);
        hyb.focusEl = btn;
      }
      var pin = el("span", "pin"), pout = el("span", "pout");
      b.appendChild(pin); b.appendChild(pout);
      rowsEl.appendChild(b);
      hyb.nodes.push({ el: b, ends: [e], sel: function () { return e === focus; } });
      feedFacts({ el: pin }, [e], e.facts.filter(function (f) { return skip.indexOf(f.cat) === -1; }));
      e.outcomes.forEach(function (k, ki) { outWire(pout, k, 3 + GRID * Math.floor((4 - e.outcomes.length) / 2) + GRID * ki, [e]); });
      rowRecs.push({ ends: [e], gap: e.gap, box: b, pin: pin, pout: pout, bus: bus, subs: [] });
    }
    // endings that end in the same pair of credits scenes share one box: a line per ending, then the two scenes, named once
    function sharedRow(groups) {
      var all = [];
      groups.forEach(function (g) { all = all.concat(g.vs); });
      var open = all.indexOf(focus) !== -1;
      var b = el("div", "erow grp split shr" + (open ? " open" : ""));
      b.setAttribute("data-key", "s" + endings.indexOf(all[0]));
      var gtop = el("div", "gtop");
      var pin = el("span", "pin"), pout = el("span", "pout");
      // thin grid rows: each ending line takes two, beside two scenes that split the rows between them, the shared rank beside both
      var lineRows = 2 * groups.length, sceneRows = groups.length;
      b.style.setProperty("--srows", String(lineRows));
      gtop.style.gridColumn = "3"; gtop.style.gridRow = "1 / span " + lineRows;
      var rank0 = RANKS[all[0].name];
      if (rank0 !== undefined && all.every(function (v) { return RANKS[v.name] === rank0; })) { gtop.appendChild(rankChip(all[0].name)); }
      var ins = groups.map(function (g, gi) {
        var ln = el("button", "ebtn eline");
        ln.type = "button";
        ln.style.gridColumn = "1"; ln.style.gridRow = (2 * gi + 1) + " / span 2";
        ln.setAttribute("aria-expanded", g.vs.indexOf(focus) !== -1 ? "true" : "false");
        var amp = el("span", "eamp", "&");
        amp.title = "AND: every input on the left must hold";
        ln.appendChild(amp);
        ln.appendChild(el("span", "enm", g.vs[0].main));
        ln.addEventListener("click", function () {
          if (g.vs.indexOf(focus) !== -1) { setFocus(focus); return; }
          var fit = g.vs.filter(function (v) { return catOk("savings", expandLabel(v.savLabel)); });
          setFocus(fit.length > 0 ? fit[0] : g.vs[0]);
        });
        var lp = el("span", "pin");
        b.appendChild(ln); b.appendChild(lp);
        hyb.nodes.push({ el: ln, ends: g.vs, within: all, sel: function () { return g.vs.indexOf(focus) !== -1; } });
        feedFacts({ el: lp }, g.vs, commonFacts(g.vs).filter(function (f) { return g.skip.indexOf(f.cat) === -1 && f.cat !== "savings"; }));
        if (g.vs.indexOf(focus) !== -1) { hyb.focusEl = ln; }
        return { el: ln, pin: lp, bus: g.bus, ends: g.vs };
      });
      var common = all[0].outcomes.filter(function (k) { return all.every(function (v) { return v.outcomes.indexOf(k) !== -1; }); });
      b.appendChild(gtop);
      var subs = groups[0].vs.map(function (v0, vi) {
        var recs = groups.map(function (g) { return g.vs[vi]; });
        var sb = el("button", "esub");
        sb.type = "button";
        sb.style.gridColumn = "2"; sb.style.gridRow = (sceneRows * vi + 1) + " / span " + sceneRows;
        var chip = el("span", "schip", v0.savLabel === "< $2M" ? "<$2M" : v0.savLabel);
        chip.title = "Family Savings: " + (v0.savLabel === "< $2M" ? "under $2M" : v0.savLabel);
        sb.appendChild(chip);
        sb.appendChild(el("span", "snm", v0.credit));
        var sp = el("span", "pout");
        sb.appendChild(sp);
        sb.title = "Credits scene after any of the endings above";
        sb.addEventListener("click", function () {
          // with one of the endings open this switches its credits scene; otherwise it shows every ending that leads here
          var cur = groups.filter(function (g) { return g.vs.indexOf(focus) !== -1; })[0];
          if (cur !== undefined) { setFocus(cur.vs[vi]); } else { pickGroup("credit|" + v0.credit, recs); }
        });
        b.appendChild(sb);
        hyb.nodes.push({ el: sb, ends: recs, within: all, sel: function () { return recs.indexOf(focus) !== -1; } });
        v0.outcomes.filter(function (k) { return common.indexOf(k) === -1; }).forEach(function (k, ki) { outWire(vi === 0 ? pout : sp, k, 3 + GRID * ki, recs); });
        return { el: sb, pout: sp };
      });
      if (open) {
        var fx = el("div", "hfx");
        fx.appendChild(el("p", undefined, focus.text));
        b.appendChild(fx);
      }
      b.appendChild(pin); b.appendChild(pout);
      rowsEl.appendChild(b);
      hyb.nodes.push({ el: b, ends: all, sel: function () { return all.indexOf(focus) !== -1; } });
      var lead = groups[0].vs[0].outcomes.filter(function (k) { return common.indexOf(k) === -1; }).length;
      common.forEach(function (k, ki) { outWire(pout, k, 3 + GRID * (lead + ki), all); });
      rowRecs.push({ ends: all, gap: false, box: b, pin: pin, pout: pout, bus: null, subs: subs, ins: ins });
    }
    var sharedGroups = [];
    // endings that are credits scenes of the same main ending share a box; anything else gets its own row
    function rowsFor(ends, bus, skip) {
      var i = 0;
      while (i < ends.length) {
        var j = i;
        if (ends[i].gid !== null) { while (j + 1 < ends.length && ends[j + 1].gid === ends[i].gid) { j += 1; } }
        if (j > i && ends[i].generic) { sharedGroups.push({ vs: ends.slice(i, j + 1), bus: bus, skip: skip }); }
        else if (j > i) { groupRow(ends.slice(i, j + 1), bus, skip.concat(["savings"]), false); } else { row(ends[i], bus, skip); }
        i = j + 1;
      }
    }
    // rows are ordered so that no two decision wires cross
    // the shared box sits high, under the Bridge rows, so only the Rooftop ending's wire has to cross anything to reach it
    rowsFor(nopEnds, "nop", gated[1].skip);
    rowsFor(loneEnds, "lone", []);
    var seen = sharedGroups.length;
    rowsFor(swim.ends, "swim", gated[2].skip);
    rowsFor(noSur.ends, "noSur", gated[2].skip);
    rowsFor(defend.ends.filter(function (e) { return e.generic; }), "defend", gated[0].skip);
    if (sharedGroups.length > seen) { sharedRow(sharedGroups); }
    var seenStay = sharedGroups.length;
    rowsFor(stay.ends, "stay", gated[0].skip);
    if (sharedGroups.length > seenStay) { sharedRow(sharedGroups.slice(seenStay)); }
    rowsFor(defend.ends.filter(function (e) { return e.generic === false; }), "defend", gated[0].skip);
    // the deal's cases the guides agree on share one box; a case they disagree on is a row of its own
    var dealEnds = byChoice(shape.other, undefined);
    groupRow(dealEnds.filter(function (e) { return e.gap === false; }), "swamp", ["jprofile", "lprofile", "relationship"], true);
    rowsFor(dealEnds.filter(function (e) { return e.gap; }), "swamp", []);
    gated.forEach(function (g) { feedFacts({ el: g.pin }, g.ends, g.common); });
    flushFeeds();
    // a row's wires enter its left edge one grid step apart: the decision wire first, then each input below it.
    // A row with many inputs is made tall enough to hold them
    function inputsOf(pin) { return hyb.outer.filter(function (m) { return m.side === "in" && m.route !== undefined && m.route.el === pin; }).length; }
    function pinCentre(n) { return GRID + GRID / 2 - 1 + GRID * Math.floor(Math.max(0, n - 1) / 2); }
    rowRecs.forEach(function (rr) {
      if (rr.ins !== undefined) { return; }
      var n = inputsOf(rr.pin), need = GRID * n + 13;
      if (n >= (rr.gap ? 2 : 3)) { rr.box.style.minHeight = need + "px"; }
    });
    hd.appendChild(rowsEl);
    host.appendChild(hd);
    hybW = host.clientWidth;
    hybH = window.matchMedia("(min-width:1240px)").matches ? viewWrap.clientHeight : 0;

    // from here on nothing is positioned: the browser has laid everything out, and the wires follow what it did.
    // It is a function so that it can run again on every frame while a card is growing or shrinking
    var baseLinks = hyb.links.length;
    hyb.place = function () {
    while (svg.firstChild !== null) { svg.removeChild(svg.firstChild); }
    hyb.links.length = baseLinks; hyb.vsegs = [];
    var hr = hd.getBoundingClientRect();
    var off = hr.top - viewWrap.getBoundingClientRect().top + viewWrap.scrollTop;
    function R(elm) { var r = elm.getBoundingClientRect(); return { l: r.left - hr.left, r: r.right - hr.left, t: r.top - hr.top, b: r.bottom - hr.top, cx: (r.left + r.right) / 2 - hr.left }; }
    // wires attach on a grid of GRID px so that parallel runs never sit on top of each other; d is the shift from an
    // element's top to the nearest grid line, between -3 and 5
    function snap(t) { var d0 = (((-(t + off)) % GRID) + GRID) % GRID; return d0 >= 5 ? d0 - GRID : d0; }
    var mz = R(mendezEl), rf = R(roofEl), bg = R(bridgeEl), rws = R(rowsEl);
    var tk = R(take.el), sh = R(shoot.el), df = R(defend.el), sd = R(stay.el), ns = R(noSur.el), sw = R(swim.el);
    var EXl = rws.l, VX = rf.l - 16, LANE = mz.b + 5;
    zr.style.left = VX + "px";
    var rd = snap(rf.t);
    roofPin.style.top = (rd + 2 * GRID - 9) + "px"; roofPin.style.height = "20px";
    // four trunks run down beside the cards; the one nearest the cards serves the top rows, so none of them cross
    var GN = EXl - 8, GSTEP = 6, NX = GN + GSTEP, LX = EXl - 24, G1 = EXl - 34, G2 = EXl - 44, RX = rf.r - 24;
    // the risers: wires reach them on the grid, in the band between the first fork and the row of forks below it
    var t0 = mz.b + 18, yc = t0 + snap(t0) + 1;
    function placeRiser(r, box, centre) {
      r.tab.style.left = box.l + "px"; r.tab.style.top = (centre - 5) + "px"; r.tab.style.height = (box.t - centre + 7) + "px";
      r.pin.style.top = (-2.5) + "px"; r.pin.style.height = "12px";
    }
    // the Bridge's input passes above the Rooftop box, then turns down beside the Bridge and enters its "&" cell from the left
    bridgeRise.tab.classList.add("bare");
    bridgeRise.tab.style.left = (bg.l - 16) + "px"; bridgeRise.tab.style.top = (yc - 10) + "px"; bridgeRise.tab.style.height = "20px";
    bridgeRise.pin.style.top = "0px"; bridgeRise.pin.style.height = "20px"; bridgeRise.pin.style.left = "0px";
    hyb.bridgeIn = { pin: bridgeRise.pin, x: bg.l, y: bg.t + snap(bg.t) + 2 * GRID + 1 };
    // the small gate sits on Shoot's drop, just under the height at which the Bridge's input passes
    // It is the same D-shaped AND gate as the one that binds the two profiles, turned to point down the wire
    // Every input enters at the flat top: Shoot from above, the two conditions from the left, each turning down into it
    var GW = 20, GS = 8, gateTop = yc + 22, gateBot = gateTop + GS + GW / 2;
    nopRise.tab.style.left = (GN - GW / 2) + "px"; nopRise.tab.style.top = gateTop + "px"; nopRise.tab.style.height = (gateBot - gateTop) + "px";
    nopRise.pin.style.top = "-24px"; nopRise.pin.style.height = "20px"; nopRise.pin.style.left = (LX + 4 - (GN - GW / 2)) + "px";
    hyb.gate = { x: GN, top: gateTop, step: GSTEP, pin: nopRise.pin, w: GW, s: GS, ends: nopEnds };
    // the gate itself is drawn with the wires, after all of them, so that every wire ends behind its outline
    wire("M " + sh.cx + " " + mz.b + " V " + bg.t, bridgeEnds);
    // Shoot also runs left along the lane, with a drop to each of the other two forks and to the one ending that has neither
    var shootLead = "M " + sh.cx + " " + mz.b + " V " + (LANE - 4) + " L " + (sh.cx - 4) + " " + LANE;
    function drop(x) { return shootLead + " H " + (x + 6) + " L " + x + " " + (LANE + 6); }
    wire(drop(NX) + " V " + gateTop, nopEnds);
    wire(drop(RX) + " V " + rf.t, roofEnds);
    hyb.vsegs.push({ x: NX, lo: LANE + 6, hi: gateTop });
    // the Bridge's two leads run left under its box and hop over the two trunks that come down from above
    function hopLeft(y) { return [GN, LX].map(function (x) { return " H " + (x + 3) + " A 3 3 0 0 0 " + (x - 3) + " " + y; }).join(""); }
    hyb.vsegs.push({ x: RX, lo: LANE + 6, hi: rf.t });
    var takeStart = "M " + tk.cx + " " + mz.b + " V " + (LANE - 4) + " L " + (tk.cx - 4) + " " + LANE + " H " + (VX + 6) + " L " + VX + " " + (LANE + 6);
    var starts = {
      swim: { x: G1, top: bg.b + 15, d: "M " + sw.cx + " " + bg.b + " V " + (bg.b + 7) + " L " + (sw.cx - 4) + " " + (bg.b + 11) + hopLeft(bg.b + 11) + " H " + (G1 + 4) + " L " + G1 + " " + (bg.b + 15) },
      noSur: { x: G2, top: bg.b + 9, d: "M " + ns.cx + " " + bg.b + " V " + (bg.b + 1) + " L " + (ns.cx - 4) + " " + (bg.b + 5) + hopLeft(bg.b + 5) + " H " + (G2 + 4) + " L " + G2 + " " + (bg.b + 9) },
      nop: { x: GN, top: gateBot, d: "M " + GN + " " + gateBot },
      lone: { x: LX, top: LANE + 6, d: drop(LX) },
      stay: { x: sd.cx, top: rf.b, d: "M " + sd.cx + " " + rf.b },
      defend: { x: df.cx, top: rf.b, d: "M " + df.cx + " " + rf.b },
      swamp: { x: VX, top: LANE + 6, d: takeStart }
    };
    rowRecs.filter(function (rr) { return rr.ins !== undefined; }).forEach(function (rr) {
      var rb = R(rr.box);
      rr.pout.style.top = snap(rb.t) + "px";
      // a scene's wires start at the card's edge, past the rank beside it
      rr.subs.forEach(function (sb) { var sr = R(sb.el); sb.pout.style.top = snap(sr.t) + "px"; sb.pout.style.width = (rb.r - sr.l) + "px"; });
      rr.late = rr.ins.map(function (inp) {
        var lr = R(inp.el), d = snap(lr.t);
        inp.pin.style.top = (lr.t - rb.t + d + pinCentre(inputsOf(inp.pin)) - 10) + "px"; inp.pin.style.height = "20px";
        return { st: starts[inp.bus], wy: lr.t + d + GRID / 2, ends: inp.ends };
      });
    });
    rowRecs.filter(function (rr) { return rr.ins === undefined; }).forEach(function (rr) {
      var rb = R(rr.box), d = snap(rb.t), st = starts[rr.bus], wy = rb.t + d + GRID / 2;
      rr.pin.style.top = (d + pinCentre(inputsOf(rr.pin)) - 10) + "px";
      rr.pin.style.height = "20px";
      rr.pout.style.top = d + "px";
      rr.subs.forEach(function (sb) {
        var sr = R(sb.el), ds = snap(sr.t);
        sb.pout.style.top = ds + "px";
        if (sb.pin !== undefined) { sb.pin.style.top = (ds - 1) + "px"; sb.pin.style.height = "20px"; sb.pin.style.left = (rb.l - sr.l) + "px"; }
      });
      hyb.vsegs.push({ x: st.x, lo: st.top, hi: wy - 1 });
      var path = st.d + " V " + (wy - 6) + " L " + (st.x + 6) + " " + wy;
      wire(path + " H " + EXl, rr.ends);
    });
    // the shared box is wired last, so a wire that has to pass another fork's trunk can hop over it
    var lateWires = [];
    rowRecs.forEach(function (rr) { if (rr.late !== undefined) { lateWires = lateWires.concat(rr.late); } });
    var trunks = hyb.vsegs.slice();
    lateWires.forEach(function (lw) {
      var xs = [];
      trunks.forEach(function (v) { if (v.x > lw.st.x + 10 && v.x < EXl - 4 && v.lo < lw.wy && v.hi > lw.wy && xs.indexOf(v.x) === -1) { xs.push(v.x); } });
      xs.sort(function (p, q) { return p - q; });
      var path = lw.st.d + " V " + (lw.wy - 6) + " L " + (lw.st.x + 6) + " " + lw.wy;
      xs.forEach(function (x) { path += " H " + (x - 3) + " A 3 3 0 0 1 " + (x + 3) + " " + lw.wy; });
      hyb.vsegs.push({ x: lw.st.x, lo: lw.st.top, hi: lw.wy - 1 });
      wire(path + " H " + EXl, lw.ends);
    });
    };
    // the one-column layout draws its own wires in the margins (drawStackLinks), so the grid's are not needed
    if (wide3.matches) { hyb.place(); }
    hyb.ors.forEach(function (o, i) {
      hyb.ors.slice(0, i).forEach(function (p) {
        if (p.cat === o.cat && p.col === o.col && p.levels.some(function (lv) { return o.levels.indexOf(lv) !== -1; })) { o.col = p.col + 1; }
      });
    });
    hyb.svg = svg;
  }
  // An opened description grows from nothing, a closed one shrinks away, and the page scrolls there rather than jumping.
  // Every frame the browser lays the cards out again and the wires are redrawn from where they then are.
  function animateOpen(host, prev, startScroll, endScroll) {
    if (wide3.matches === false || window.matchMedia("(prefers-reduced-motion: reduce)").matches) { return; }
    var fx = host.querySelector(".erow.open .hfx"), ghost = null, from = 0;
    if (prev !== null) {
      if (fx !== null && fx.parentNode.getAttribute("data-key") === prev.key) {
        from = prev.h;
      } else {
        var card = host.querySelector('.erow[data-key="' + prev.key + '"]');
        if (card !== null) {
          ghost = el("div", "hfx ghost");
          ghost.innerHTML = prev.html;
          ghost.setAttribute("aria-hidden", "true");
          card.appendChild(ghost);
        }
      }
    }
    function box(node) {
      var cs = window.getComputedStyle(node);
      return { node: node, h: node.offsetHeight, pt: parseFloat(cs.paddingTop), pb: parseFloat(cs.paddingBottom) };
    }
    var grow = fx === null ? null : box(fx), shrink = ghost === null ? null : box(ghost);
    if (shrink !== null) { shrink.h = prev.h; }
    if (grow !== null && Math.abs(grow.h - from) < 1 && shrink === null && startScroll === endScroll) { return; }
    if (grow === null && shrink === null && startScroll === endScroll) { return; }
    function size(bx, h) {
      var r = bx.h > 0 ? Math.max(0, Math.min(1, h / bx.h)) : 0;
      bx.node.style.overflow = "hidden";
      bx.node.style.height = h + "px";
      bx.node.style.paddingTop = (bx.pt * r) + "px";
      bx.node.style.paddingBottom = (bx.pb * r) + "px";
    }
    var t0 = window.performance.now(), DUR = 260;
    function frame(now) {
      var t = Math.max(0, Math.min(1, (now - t0) / DUR)), e = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
      if (t < 1) {
        if (grow !== null) { size(grow, from + (grow.h - from) * e); }
        if (shrink !== null) { size(shrink, shrink.h * (1 - e)); shrink.node.style.opacity = String(1 - e); }
        viewWrap.scrollTop = startScroll + (endScroll - startScroll) * e;
      } else {
        if (grow !== null) { ["overflow", "height", "paddingTop", "paddingBottom"].forEach(function (k) { grow.node.style[k] = ""; }); }
        if (shrink !== null && shrink.node.parentNode !== null) { shrink.node.parentNode.removeChild(shrink.node); }
        viewWrap.scrollTop = endScroll;
      }
      hyb.place();
      hybState(anySel());
      drawLinks();
      if (t < 1) { hyb.anim = window.requestAnimationFrame(frame); }
    }
    frame(t0);
  }
  function hybState(any) {
    if (focus !== hyb.focusBuilt) {
      var host = document.getElementById("hybrid");
      var had = host.contains(document.activeElement);
      // what was open, and how tall, so the change can be played as a movement
      window.cancelAnimationFrame(hyb.anim);
      var oldOpen = host.querySelector(".erow.open"), prev = null, startScroll = viewWrap.scrollTop;
      if (oldOpen !== null) {
        var ofx = oldOpen.querySelector(".hfx:not(.ghost)");
        if (ofx !== null) { prev = { key: oldOpen.getAttribute("data-key"), h: ofx.offsetHeight, html: ofx.innerHTML }; }
      }
      buildHybrid();
      if (had && hyb.focusEl !== null) { hyb.focusEl.focus(); }
      // an opened ending near the bottom is brought fully into view
      var openRow = host.querySelector(".erow.open");
      if (openRow !== null && wide3.matches) {
        var over = openRow.getBoundingClientRect().bottom + 10 - viewWrap.getBoundingClientRect().bottom;
        if (over > 0) { viewWrap.scrollTop = gridTop(viewWrap.scrollTop + over, 1, viewWrap.scrollHeight - viewWrap.clientHeight); }
      }
      animateOpen(host, prev, startScroll, viewWrap.scrollTop);
    }
    var left = real.filter(okEnd).length;
    document.getElementById("jump-count").textContent = any ? countNames(real.filter(okEnd)) + " of " + countNames(real) + " endings possible" : countNames(real) + " confirmed endings";
    hyb.links.forEach(function (l) { l.el.setAttribute("opacity", l.gate === true ? (any && l.test() === false ? 0.3 : 1) : any ? (l.test() ? 0.95 : 0.07) : 0.65); });
    hyb.nodes.forEach(function (n) {
      var s = n.sel();
      n.el.setAttribute("opacity", any && s === false && n.ends.some(okEnd) === false && (n.within === undefined || n.within.some(okEnd)) ? 0.3 : 1);
      n.el.classList.toggle("gsel", s);
      if (n.dec !== undefined) {
        n.off = s === false && endings.some(function (e) { return matchesWith(e, selected, picked, n.dec); }) === false;
        n.el.classList.toggle("hdis", n.off);
        n.el.setAttribute("aria-disabled", n.off ? "true" : "false");
      }
    });
  }
  function buildMap() {
    var host = document.getElementById("map");
    while (host.firstChild !== null) { host.removeChild(host.firstChild); }
    mapLinks = []; mapNodes = []; mapOuter = []; mapOrder = { "in": null, out: null };
    var W = Math.max(600, host.clientWidth === 0 ? 700 : host.clientWidth - 8);
    mapW = host.clientWidth;
    var CATS = ["profile", "savings", "relationship"];
    var inputs = [];
    STATE_CATS.forEach(function (g) { g[1].forEach(function (v, vi) { inputs.push({ cat: g[0], label: v, col: STATE_COLORS[g[0]][vi] }); }); });
    var BW = 210, EW = 205, EH = 30, STEP = 38, BH = 36, OW = 90, DARK = "#3a3832";
    var BX = Math.max(190, Math.round(W * 0.3));
    var EX = Math.max(BX + BW + 40, Math.min(Math.round(W * 0.62), W - EW - Math.round(W * 0.13)));
    var LX = BX + 4, RXo = BX + BW - OW - 4;          // left and right option inside a decision box
    var VX = BX - 22;                                  // Take deal's line down the left
    var svg = svgEl("svg", { viewBox: "0 0 10 10", role: "img", "aria-label": "Map from the starting state on the left, through the Chapter 5 decisions, state checks and endings, to the shared outcomes on the right" });
    svg.setAttribute("class", "ribsvg mapsvg");
    var gG = svgEl("g", {}), gL = svgEl("g", { fill: "none" }), gN = svgEl("g", {});
    svg.appendChild(gG); svg.appendChild(gL); svg.appendChild(gN);
    function head(t, x, yy, anchor) {
      var h = svgEl("text", { x: x, y: yy, "text-anchor": anchor }); h.setAttribute("class", "ribhead"); h.textContent = t; gN.appendChild(h);
    }
    function hasInput(e, it) { return e.facts.some(function (f) { return f.cat === it.cat && labelHas(f.label, it.label); }); }
    function node(x, yy, w, h, fill, label, anchorStart, act) {
      var g = svgEl("g", { tabindex: 0, role: "button" });
      g.setAttribute("class", "ribnode");
      g.appendChild(svgEl("rect", { x: x, y: yy, width: w, height: h, rx: 6, fill: fill, stroke: "#1d1d1b", "stroke-width": 1.5 }));
      var tx = svgEl("text", { x: anchorStart ? x + 8 : x + w / 2, y: yy + h / 2 + 4, "text-anchor": anchorStart ? "start" : "middle", fill: "#1d1d1b" });
      tx.setAttribute("class", "riblabel"); tx.textContent = label; g.appendChild(tx);
      g.addEventListener("click", act);
      g.addEventListener("keydown", function (ev) { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); act(); } });
      gN.appendChild(g);
      return g;
    }
    function line(d, ends, w) {
      var p = svgEl("path", { d: d, stroke: DARK, "stroke-width": w === undefined ? 2.6 : w, "stroke-linecap": "round", "stroke-linejoin": "round", opacity: 0.6 });
      gL.appendChild(p);
      var l = { el: p, test: function () { return ends.some(okEnd); }, on: false };
      mapLinks.push(l);
      return l;
    }
    // a gate: where the game checks the starting state. cats lists what it checks.
    function gate(x, yc, w, h, cats, ends, label) {
      var g = svgEl("g", {});
      g.setAttribute("class", "mapgate");
      g.appendChild(svgEl("rect", { x: x, y: yc - h / 2, width: w, height: h, rx: Math.min(18, h / 2), fill: "#ffffff", stroke: "#1d1d1b", "stroke-width": 1.5, "stroke-dasharray": "2 3" }));
      var kt = svgEl("text", { x: x + w / 2, y: yc - (cats.length > 0 ? 3 : -4), "text-anchor": "middle", fill: "#4a4943" });
      kt.setAttribute("class", "maphead"); kt.textContent = label; g.appendChild(kt);
      cats.forEach(function (c, ci) {
        var ig = svgEl("g", { transform: "translate(" + (x + w / 2 - cats.length * 9 + ci * 18 + 1) + " " + (yc + 2) + ")", fill: "none", stroke: TINT_FG[c], "stroke-width": 1.7, "stroke-linecap": "round", "stroke-linejoin": "round" });
        ig.innerHTML = ICONS[c];
        var tt = svgEl("title", {}); tt.textContent = KIND[c].label; ig.appendChild(tt);
        g.appendChild(ig);
      });
      gN.appendChild(g);
      mapNodes.push({ el: g, links: [], ends: ends, sel: function () { return false; } });
      return { el: g.firstChild };
    }
    function feed(target, ends, cats) {
      inputs.forEach(function (it) {
        if (cats.indexOf(it.cat) === -1) { return; }
        var src = stateEls.filter(function (n) { return n.cat === it.cat && n.label === it.label; })[0].el;
        var mine = ends.filter(function (e) { return hasInput(e, it); });
        if (mine.length === 0) {
          // not checked here: any level passes, shown dashed while this level is selected
          var free = ends.filter(function (e) { return e.facts.some(function (f) { return f.cat === it.cat; }) === false; });
          if (free.length > 0) {
            mapOuter.push({ side: "in", src: src, route: target, col: it.col, w: 2.2, dash: true,
              shown: function () { return fset() === null && picked[it.cat] === it.label; },
              test: function () { return free.some(okEnd); } });
          }
          return;
        }
        mapOuter.push({ side: "in", src: src, route: target, col: it.col, w: 2.2, test: function () {
          return mine.some(okEnd) && (fset() !== null || picked[it.cat] === undefined || picked[it.cat] === it.label);
        } });
      });
    }
    var endY = {};
    function placeEnds(ends, top) {
      ends.forEach(function (e, i) { endY[real.indexOf(e)] = top + i * STEP; });
      return top + ends.length * STEP;
    }
    function decisionBox(top, title, first, opts) {
      head(title, BX, top - 6, "start");
      var all = [];
      opts.forEach(function (o) { all = all.concat(o.ends); });
      var box = svgEl("g", first === null ? {} : { tabindex: 0, role: "button" });
      if (first !== null) { box.setAttribute("class", "ribnode"); }
      box.appendChild(svgEl("rect", { x: BX, y: top, width: BW, height: BH, rx: 10, fill: "#f6f3ea", stroke: "#1d1d1b", "stroke-width": 1.5 }));
      var ot = svgEl("text", { x: BX + BW / 2, y: top + BH / 2 + 4, "text-anchor": "middle" });
      ot.setAttribute("class", "maphead"); ot.textContent = "or"; box.appendChild(ot);
      if (first !== null) {
        var gact = function () { setDec(first, "*"); };
        box.addEventListener("click", gact);
        box.addEventListener("keydown", function (ev) { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); gact(); } });
        mapNodes.push({ el: box, links: [], ends: all, sel: function () { return fset() === null && pathPick[0] === first && pathPick[1] === "*"; } });
      }
      gG.appendChild(box);
      opts.forEach(function (o, oi) {
        o.x = oi === 0 ? LX : RXo;
        o.cx = o.x + OW / 2;
        var g = node(o.x, top + 5, OW, BH - 10, "#e9e4d4", o.label, false, o.act);
        mapNodes.push({ el: g, links: [], ends: o.ends, sel: o.sel });
      });
    }
    function byChoice(c0, c1) { return real.filter(function (e) { return e.choices[0] === c0 && e.choices[1] === c1; }); }
    function option(first, second) {
      return { label: second, ends: byChoice(first, second), act: function () { setDec(first, second); },
        sel: function () { return fset() === null && pathPick[0] === first && pathPick[1] === second; } };
    }
    function firstOpt(d) {
      return { label: d, ends: real.filter(function (e) { return e.choices[0] === d; }), act: function () { setDec(d, null); },
        sel: function () { return fset() === null && pathPick[0] === d; } };
    }
    // after-gates for the two options of a second decision: the left option's gate sits first, the right one below it
    function afterGates(opts, boxBottom, top, cats) {
      var yy = top;
      opts.forEach(function (o, oi) {
        var blockH = Math.max(o.ends.length * STEP, 2 * STEP);
        var endsTop = yy + (blockH - o.ends.length * STEP) / 2;
        placeEnds(o.ends, endsTop);
        var yc = yy + (blockH - (STEP - EH)) / 2;
        var gh = Math.min(blockH - 14, 66), gw = 104, gx = oi === 0 ? BX : BX + BW - gw;
        var used = cats.filter(function (c) { return o.ends.some(function (e) { return e.facts.some(function (f) { return f.cat === c; }); }); });
        var gt = gate(gx, yc, gw, gh, used, o.ends, "Check");
        feed(gt, o.ends, cats);
        line("M " + o.cx + " " + boxBottom + " V " + (yc - gh / 2), o.ends);
        o.ends.forEach(function (e) {
          line(octi(gx + gw, yc, EX - 26, endY[real.indexOf(e)] + EH / 2, EX), [e]);
        });
        yy += blockH + 8;
      });
      return yy;
    }
    var y = 22;
    head("Endings", EX, y - 6, "start");
    var take = firstOpt("Take deal"), shoot = firstOpt("Shoot");
    decisionBox(y, "First decision", null, [take, shoot]);
    var d1Bottom = y + BH;
    // Shoot: straight into the bridge standoff
    var bridgeTop = d1Bottom + 34;
    line("M " + shoot.cx + " " + d1Bottom + " V " + bridgeTop, shoot.ends);
    var bOpts = [option("Shoot", "Swim for It"), option("Shoot", "No Surrender")];
    decisionBox(bridgeTop, Q2.Shoot, "Shoot", bOpts);
    y = afterGates(bOpts, bridgeTop + BH, bridgeTop + BH + 16, CATS);
    // Take deal: relationship is checked before any second decision
    var swamp = byChoice("Take deal", undefined);
    var roofEnds = real.filter(function (e) { return e.choices[0] === "Take deal" && e.choices[1] !== undefined; });
    var relY = y + 6 + EH / 2;
    placeEnds(swamp, y + 6);
    var relW = 120, relH = 34;
    var relGate = gate(BX, relY, relW, relH, ["relationship"], take.ends, "Check");
    feed(relGate, take.ends, ["relationship"]);
    line("M " + take.x + " " + (22 + BH / 2) + " H " + (VX + 8) + " L " + VX + " " + (22 + BH / 2 + 8) + " V " + (relY - 8) + " L " + (VX + 8) + " " + relY + " H " + BX, take.ends);
    swamp.forEach(function (e) { line("M " + (BX + relW) + " " + relY + " H " + EX, [e]); });
    var roofTop = relY + relH / 2 + 36;
    line("M " + (BX + relW / 2) + " " + (relY + relH / 2) + " V " + roofTop, roofEnds);
    var rOpts = [option("Take deal", "Stay Down"), option("Take deal", "Defend Jason")];
    decisionBox(roofTop, Q2["Take deal"], "Take deal", rOpts);
    y = afterGates(rOpts, roofTop + BH, roofTop + BH + 16, ["profile", "savings"]);
    var H = y + 4;
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("width", W); svg.setAttribute("height", H);
    real.forEach(function (e, ei) {
      var g = node(EX, endY[ei], EW, EH, "#ffffff", e.name, true, function () { setFocus(e); });
      mapNodes.push({ el: g, links: [], ends: [e], sel: function () { return e === focus; } });
      e.outcomes.forEach(function (k, ki) {
        mapOuter.push({ side: "out", src: g.firstChild, key: k, frac: 0.5 + (ki - (e.outcomes.length - 1) / 2) * 0.22, col: COLORS[k], w: 3, test: function () { return okEnd(e); } });
      });
    });
    host.appendChild(svg);
  }
  function mapState(any) {
    mapLinks.forEach(function (l) { l.on = any && l.test(); l.el.setAttribute("opacity", any ? (l.on ? 0.95 : 0.06) : 0.6); });
    mapNodes.forEach(function (n) {
      var s = n.sel();
      n.el.setAttribute("opacity", any && s === false && (n.ends !== undefined ? n.ends.some(okEnd) : n.links.some(function (l) { return l.on; })) === false ? 0.3 : 1);
      n.el.classList.toggle("gsel", s);
    });
  }
  // buildMap(); old view, not built in the port
  if (typeof ResizeObserver !== "undefined") {
    new ResizeObserver(function () {
      var mw = document.getElementById("map").clientWidth;
      if (view === "map" && mw !== 0 && mw !== mapW) { buildMap(); refresh(); }
    }).observe(document.getElementById("map"));
    new ResizeObserver(function () {
      var cw = document.getElementById("circuit").clientWidth;
      if (view === "circuit" && cw !== 0 && cw !== circW) { buildCircuit(); refresh(); }
    }).observe(document.getElementById("circuit"));
  }
  // buildCircuit(); old view, not built in the port
  if (typeof ResizeObserver !== "undefined") {
    new ResizeObserver(function () {
      var hw = document.getElementById("hybrid").clientWidth;
      if (view === "hybrid" && hw !== 0 && hw !== hybW) { buildHybrid(); refresh(); }
    }).observe(document.getElementById("hybrid"));
    new ResizeObserver(function () {
      var wide = window.matchMedia("(min-width:1240px)").matches;
      if (view === "hybrid" && wide && viewWrap.clientHeight !== hybH) { buildHybrid(); refresh(); }
    }).observe(viewWrap);
  }
  buildHybrid();
  VIEWS.forEach(function (k) { document.getElementById("v-" + k).addEventListener("click", function () { setView(k); }); });
  ["hybrid", "matrix"].forEach(function (k) { document.getElementById("t-" + k).addEventListener("click", function () { setView(k); }); });
  if (typeof ResizeObserver !== "undefined") { new ResizeObserver(function () { drawFlow(); }).observe(flowGrid); }
  viewWrap.addEventListener("scroll", schedule, { passive: true });
  // on narrow screens a bar at the bottom jumps between the three blocks of the one-column page
  Array.prototype.forEach.call(document.querySelectorAll(".jump button"), function (b) {
    b.addEventListener("click", function () {
      var calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      document.querySelector(b.getAttribute("data-to")).scrollIntoView({ behavior: calm ? "auto" : "smooth", block: "start" });
    });
  });
  // wheel scrolling is done here, on the main thread, so the wires are redrawn in the same frame as the content moves
  function gridTop(t, dir, max) {
    if (view !== "hybrid") { return t; }
    var g = dir > 0 ? Math.ceil(t / GRID) * GRID : dir < 0 ? Math.floor(t / GRID) * GRID : Math.round(t / GRID) * GRID;
    return Math.max(0, Math.min(Math.floor(max / GRID) * GRID, g));
  }
  var snapTimer = 0;
  viewWrap.addEventListener("scroll", function () {
    window.clearTimeout(snapTimer);
    snapTimer = window.setTimeout(function () {
      if (wide3.matches === false) { return; }
      var t = gridTop(viewWrap.scrollTop, 0, viewWrap.scrollHeight - viewWrap.clientHeight);
      if (t !== viewWrap.scrollTop) { viewWrap.scrollTop = t; drawLinks(); }
    }, 140);
  }, { passive: true });
  function syncWheel(box) {
    box.addEventListener("wheel", function (ev) {
      if (wide3.matches === false || ev.ctrlKey || ev.deltaY === 0 || Math.abs(ev.deltaX) > Math.abs(ev.deltaY)) { return; }
      var max = box.scrollHeight - box.clientHeight;
      if (max <= 0) { return; }
      var dy = ev.deltaMode === 1 ? ev.deltaY * 16 : ev.deltaMode === 2 ? ev.deltaY * box.clientHeight : ev.deltaY;
      var next = Math.max(0, Math.min(max, box.scrollTop + dy));
      if (box === viewWrap) {
        next = gridTop(next, dy < 0 ? -1 : 1, max);
        if (next === box.scrollTop) { ev.preventDefault(); return; }
      }
      if (next === box.scrollTop) { return; }
      ev.preventDefault();
      box.scrollTop = next;
      if (view === "flow") { drawFlow(); }
      drawLinks();
    }, { passive: false });
  }
  syncWheel(viewWrap);

  var HOP = 4;
  function hopPath(x1, x2, y, verts, selfKey) {
    var xs = verts.filter(function (v) {
      return v.key !== selfKey && v.x > x1 + HOP + 1 && v.x < x2 - HOP - 1 && y > v.lo + 1 && y < v.hi - 1;
    }).map(function (v) { return v.x; }).sort(function (p, q) { return p - q; });
    var d = "M " + x1 + " " + y;
    xs.forEach(function (x) { d += " H " + (x - HOP) + " a " + HOP + " " + HOP + " 0 0 1 " + (2 * HOP) + " 0"; });
    return d + " H " + x2;
  }

  // links from the starting-state nodes (left) to every answer pill that uses the level
  function cardOf(e) { return view === "flow" ? e.flowEl : e.card; }
  function clipBox() {
    var vb = viewWrap.getBoundingClientRect();
    var top = vb.top;
    if (view === "flow" && flowGrid !== null) {
      var fh = flowGrid.querySelector(".fh");
      if (fh !== null) { top = Math.max(top, fh.getBoundingClientRect().bottom); }
    }
    return { left: vb.left, right: vb.right, top: top, bottom: vb.bottom };
  }
  function visible(x, inScroll) {
    if (x === null || x.getClientRects().length === 0) { return false; }
    if (view === "flow" && inScroll !== false) {
      var r = x.getBoundingClientRect(), sc = clipBox();
      return r.left >= sc.left - 1 && r.right <= sc.right + 1;
    }
    return true;
  }
  var leftRev = {};
  function leftLinks(pr) {
    var treeLeft = viewWrap.getBoundingClientRect().left - pr.left;
    var anyL = (Object.keys(picked).length > 0 || pathPick[0] !== null);
    var anyAll = anyL || selected.length > 0;
    var foc = fset() !== null;
    var recs = [];
    var obs = null;
    stateEls.forEach(function (n, slot) {
      var live = function (p) { return p.view === view && p.cat === n.cat && labelHas(p.label, n.label) && p.ends.some(okEnd); };
      var active = (anyAll || foc) && (foc || picked[n.cat] === undefined || picked[n.cat] === n.label) && edgePills.some(live);
      if (showAll === false && active === false) { return; }
      var nr = n.el.getBoundingClientRect();
      var spr = document.querySelector(".state").getBoundingClientRect();
      var rec = { key: n.cat + "|" + n.label, isSel: active, col: n.col, opacity: (active || (anyAll === false && foc === false)) ? 1 : 0.16,
        slot: slot, nx: nr.right - pr.left, ny: Math.min(Math.max(nr.top + nr.height / 2, spr.top + 6), spr.bottom - 6) - pr.top, starts: [] };
      var ys = [rec.ny];
      edgePills.forEach(function (p) {
        if (p.view !== view || p.cat !== n.cat || labelHas(p.label, n.label) === false || visible(p.el, false) === false) { return; }
        if (active && p.ends.some(okEnd) === false) { return; }
        var r = p.el.getBoundingClientRect();
        var box = clipBox();
        if (view === "flow") {
          var laneY = p.rowEl.getBoundingClientRect().top - 6 - CAT_LANE[n.cat] * 6;
          ys.push(laneY - pr.top);
          rec.starts.push({ mode: "down", x: r.left + r.width / 2 - pr.left, y: laneY - pr.top, ty: r.top - pr.top });
          return;
        }
        var ay = r.top + r.height / 2;
        var offY = false;
        var y = ay - pr.top;
        ys.push(y);
        var px = r.left - pr.left, clipped = false;
        if (view === "flow") {
          if (r.left < box.left) { px = box.left - pr.left; } else if (r.left > box.right) { px = box.right - pr.left; }
        }
        if (offY) { px = box.left - pr.left; }
        var ly = y, gx = px - 18;
        if (view === "flow" && offY === false) {
          var endX = px + pr.left;
          if (obs === null) {
            obs = Array.prototype.map.call(flowGrid.querySelectorAll(".fnode, .fpill"), function (o) { return o.getBoundingClientRect(); });
          }
          var cand = [0, -8, 8, -16, 16, -24, 24, -32, 32, -40, 40, -48, 48];
          for (var ci = 0; ci < cand.length; ci += 1) {
            var yy = ay + cand[ci];
            var free = obs.every(function (o) { return !(o.left < endX - 18 && o.right > box.left && yy > o.top - 4 && yy < o.bottom + 4) || o.left === r.left && o.top === r.top; });
            if (free) { ly = yy - pr.top; break; }
          }
        }
        if (px !== r.left - pr.left && offY === false) { y = ly; }
        if (ly !== y) { ys.push(ly); }
        ys.push(y);
        rec.starts.push({ x: px, y: y, ly: ly, gx: gx, clipped: clipped });
      });
      if (rec.starts.length === 0) { return; }
      rec.lo = Math.min.apply(null, ys);
      rec.hi = Math.max.apply(null, ys);
      recs.push(rec);
    });
    function place(rev) {
      recs.forEach(function (r) { r.bus = treeLeft - 16 - (rev ? stateEls.length - 1 - r.slot : r.slot) * 9; });
    }
    function cross() {
      var c = 0;
      recs.forEach(function (a) {
        var segs = [{ x1: a.nx, x2: a.bus, y: a.ny }].concat(a.starts.map(function (p) { return { x1: a.bus, x2: p.x, y: p.y }; }));
        recs.forEach(function (b) {
          if (b === a) { return; }
          segs.forEach(function (sg) { if (b.bus > sg.x1 && b.bus < sg.x2 && sg.y > b.lo && sg.y < b.hi) { c += 1; } });
        });
      });
      return c;
    }
    if (leftRev[view] === undefined && recs.length === stateEls.length && anyAll === false && foc === false) {
      place(true);
      var rc = cross();
      place(false);
      leftRev[view] = rc < cross();
    }
    place(leftRev[view] === true);
    var verts = recs.map(function (r) { return { key: r.key, x: r.bus, lo: r.lo, hi: r.hi }; });
    recs.forEach(function (r) {
      var g = svgEl("g", { "clip-path": wide3.matches ? "url(#lkclip)" : "none", opacity: r.opacity, fill: "none", stroke: r.col, "stroke-width": r.isSel ? 3 : 2.25, "stroke-linecap": "round", "stroke-linejoin": "round" });
      g.appendChild(svgEl("circle", { cx: r.nx, cy: r.ny, r: 3.5, fill: r.col, stroke: "none" }));
      g.appendChild(svgEl("path", { d: hopPath(r.nx, r.bus, r.ny, verts, r.key) }));
      g.appendChild(svgEl("path", { d: "M " + r.bus + " " + r.lo + " V " + r.hi }));
      r.starts.forEach(function (p) {
        if (p.mode === "down") {
          g.appendChild(svgEl("path", { d: hopPath(r.bus, p.x, p.y, verts, r.key) + " V " + (p.ty - 8) }));
          g.appendChild(svgEl("polygon", { points: p.x + "," + p.ty + " " + (p.x - 5) + "," + (p.ty - 9) + " " + (p.x + 5) + "," + (p.ty - 9), fill: r.col, stroke: "none" }));
          return;
        }
        if (p.ly !== p.y) {
          g.appendChild(svgEl("path", { d: hopPath(r.bus, p.gx, p.ly, verts, r.key) + " V " + p.y + " H " + (p.x - 8) }));
        } else {
          g.appendChild(svgEl("path", { d: hopPath(r.bus, p.x - 8, p.y, verts, r.key) }));
        }
        g.appendChild(svgEl("polygon", { points: p.x + "," + p.y + " " + (p.x - 9) + "," + (p.y - 5) + " " + (p.x - 9) + "," + (p.y + 5), fill: r.col, stroke: "none" }));
      });
      linksSvg.appendChild(g);
    });
  }

  // Below 1240px the page is one column: the starting state on top, the diagram in the middle, the outcomes below.
  // Wires run down the margins. An input group has a lane on the left and every outcome has a lane on the right;
  // nothing is drawn until something is chosen, so that the list stays readable.
  function drawStackLinks() {
    var pr = pageEl.getBoundingClientRect();
    linksSvg.setAttribute("width", String(pr.width));
    linksSvg.setAttribute("height", String(pr.height));
    var foc = fset() !== null;
    var any = foc || selected.length > 0 || Object.keys(picked).length > 0 || pathPick[0] !== null;
    if (any === false) { return; }
    var live = real.filter(okEnd);
    var rows = hyb.nodes.filter(function (n) { return n.el.classList.contains("erow") && n.ends.some(okEnd); });
    var padL = parseFloat(window.getComputedStyle(pageEl).paddingLeft), padR = parseFloat(window.getComputedStyle(pageEl).paddingRight);
    var stR = document.querySelector(".state").getBoundingClientRect(), sdR = document.querySelector(".side").getBoundingClientRect();
    var lane = stR.left - pr.left - padL;
    var leftX = padL + 3, rightX = pr.width - padR - 3;
    var cats = STATE_CATS.map(function (g) { return g[0]; }).filter(function (c) {
      return live.some(function (e) { return e.facts.some(function (f) { return f.cat === c; }); }) && (picked[c] !== undefined || foc);
    });
    var keys = ordered.filter(function (o) { return live.some(function (e) { return e.outcomes.indexOf(o.key) !== -1; }); });
    var lp = cats.length > 1 ? Math.min(8, (lane - 12) / (cats.length - 1)) : 0;
    var rp = keys.length > 1 ? Math.min(8, (lane - 12) / (keys.length - 1)) : 0;
    var hop = [];
    var left = cats.map(function (c, i) {
      var box = document.querySelector(".scale.k-" + c).getBoundingClientRect();
      var col = stateEls.filter(function (n) { return n.cat === c; })[0].col;
      var y0 = document.querySelector(".scale.k-" + c + " h2").getBoundingClientRect();
      return { key: c, col: col, x: leftX + i * lp, x0: box.left - pr.left, y0: y0.top + y0.height / 2 - pr.top, ys: [] };
    });
    var right = keys.map(function (o, i) {
      var nr = nodeEls[o.key].getBoundingClientRect();
      return { key: o.key, col: COLORS[o.key], x: rightX - i * rp, nx: nr.right - pr.left, ny: nr.top + nr.height / 2 - pr.top, ys: [] };
    });
    rows.forEach(function (rw) {
      var r = rw.el.getBoundingClientRect();
      var mine = rw.ends.filter(okEnd);
      var k = 0;
      left.forEach(function (l) {
        if (mine.some(function (e) { return e.facts.some(function (f) { return f.cat === l.key; }); }) === false) { return; }
        l.ys.push({ y: r.top - pr.top + 10 + k * 6, x: r.left - pr.left });
        k += 1;
      });
      k = 0;
      right.forEach(function (o) {
        if (mine.some(function (e) { return e.outcomes.indexOf(o.key) !== -1; }) === false) { return; }
        o.ys.push({ y: r.top - pr.top + 10 + k * 6, x: r.right - pr.left });
        k += 1;
      });
    });
    var lv = left.map(function (l) { var ys = l.ys.map(function (p) { return p.y; }).concat([l.y0]); return { key: l.key, x: l.x, lo: Math.min.apply(null, ys), hi: Math.max.apply(null, ys) }; });
    var rv = right.map(function (o) { var ys = o.ys.map(function (p) { return p.y; }).concat([o.ny]); return { key: o.key, x: o.x, lo: Math.min.apply(null, ys), hi: Math.max.apply(null, ys) }; });
    function group(col, w) { return svgEl("g", { fill: "none", stroke: col, "stroke-width": w, "stroke-linecap": "round", "stroke-linejoin": "round", opacity: 0.9 }); }
    left.forEach(function (l, i) {
      var g = group(l.col, 2);
      g.appendChild(svgEl("circle", { cx: l.x0, cy: l.y0, r: 3.5, fill: l.col, stroke: "none" }));
      g.appendChild(svgEl("path", { d: "M " + l.x0 + " " + l.y0 + " H " + l.x + " V " + lv[i].hi }));
      l.ys.forEach(function (p) {
        g.appendChild(svgEl("path", { d: hopPath(l.x, p.x - 8, p.y, lv, l.key) }));
        g.appendChild(svgEl("polygon", { points: p.x + "," + p.y + " " + (p.x - 9) + "," + (p.y - 5) + " " + (p.x - 9) + "," + (p.y + 5), fill: l.col, stroke: "none" }));
      });
      linksSvg.appendChild(g);
    });
    right.forEach(function (o, i) {
      var g = group(o.col, 2);
      o.ys.forEach(function (p) {
        g.appendChild(svgEl("circle", { cx: p.x, cy: p.y, r: 3.5, fill: o.col, stroke: "none" }));
        g.appendChild(svgEl("path", { d: hopPath(p.x, o.x, p.y, rv, o.key) }));
      });
      g.appendChild(svgEl("path", { d: "M " + o.x + " " + rv[i].lo + " V " + o.ny + " H " + (o.nx + 8) }));
      g.appendChild(svgEl("polygon", { points: o.nx + "," + o.ny + " " + (o.nx + 9) + "," + (o.ny - 5) + " " + (o.nx + 9) + "," + (o.ny + 5), fill: o.col, stroke: "none" }));
      linksSvg.appendChild(g);
    });
  }

  function drawLinks() {
    while (linksSvg.firstChild !== null) { linksSvg.removeChild(linksSvg.firstChild); }
    if (view === "hybrid" && wide3.matches === false) { drawStackLinks(); return; }
    if (wide.matches === false || (view !== "flow" && view !== "tree" && view !== "map" && view !== "circuit" && view !== "hybrid")) { return; }
    var pr = pageEl.getBoundingClientRect();
    linksSvg.setAttribute("width", String(pr.width));
    linksSvg.setAttribute("height", String(pr.height));
    if (wide3.matches) {
      var cbx = clipBox();
      var vwr = viewWrap.getBoundingClientRect();
      var cen = centreEl.getBoundingClientRect();
      var stR = document.querySelector(".state").getBoundingClientRect().right - pr.left;
      var sdL = document.querySelector(".side").getBoundingClientRect().left - pr.left;
      var defs = svgEl("defs", {});
      var cp = svgEl("clipPath", { id: "lkclip" });
      var cTop = vwr.top - pr.top, cBot = cen.bottom - pr.top;
      var vL = vwr.left - pr.left, vR = vwr.right - pr.left + 5;
      cp.appendChild(svgEl("rect", { x: 0, y: 0, width: stR, height: pr.height }));
      cp.appendChild(svgEl("rect", { x: stR, y: cTop, width: Math.max(0, vL - stR), height: Math.max(0, cBot - cTop) }));
      cp.appendChild(svgEl("rect", { x: vL, y: cbx.top - pr.top, width: Math.max(0, vR - vL), height: Math.max(0, vwr.bottom - cbx.top) }));
      cp.appendChild(svgEl("rect", { x: vR, y: cTop, width: Math.max(0, sdL - vR), height: Math.max(0, cBot - cTop) }));
      cp.appendChild(svgEl("rect", { x: sdL, y: 0, width: Math.max(0, pr.width - sdL), height: pr.height }));
      defs.appendChild(cp);
      linksSvg.appendChild(defs);
      if (view === "map") { drawMapLinks(pr); } else if (view === "circuit") { drawCircLinks(pr); } else if (view === "hybrid") { drawHybLinks(pr); } else { leftLinks(pr); }
    }
    if (view === "map" || view === "circuit" || view === "hybrid") { return; }
    var treeRight = viewWrap.getBoundingClientRect().right - pr.left;
    var any = selected.length > 0 || (Object.keys(picked).length > 0 || pathPick[0] !== null);
    var shown = [];
    ordered.forEach(function (o, i) {
      var active = (any || fset() !== null) && real.some(function (e) { return e.outcomes.indexOf(o.key) !== -1 && okEnd(e); });
      if (showAll === false && active === false) { return; }
      var nr = nodeEls[o.key].getBoundingClientRect();
      var rec = {
        key: o.key, isSel: active, col: COLORS[o.key],
        opacity: (active || (any === false && fset() === null)) ? 1 : 0.16,
        nx: nr.left - pr.left, ny: nr.top - pr.top + nr.height / 2,
        bus: treeRight + 16 + (reverseBus ? ordered.length - 1 - i : i) * 14,
        starts: []
      };
      var ys = [rec.ny];
      real.forEach(function (e) {
        var k = e.outcomes.indexOf(o.key);
        if (k === -1 || visible(cardOf(e), false) === false) { return; }
        if (active && okEnd(e) === false) { return; }
        var cr = cardOf(e).getBoundingClientRect();
        var vbx = clipBox();
        var y0 = cr.top + cr.height / 2 + (k - (e.outcomes.length - 1) / 2) * 7 - pr.top;
        ys.push(y0);
        rec.starts.push({ x: cr.right - pr.left, y: y0 });
      });
      if (rec.starts.length === 0) { return; }
      rec.lo = Math.min.apply(null, ys);
      rec.hi = Math.max.apply(null, ys);
      shown.push(rec);
    });
    var verts = shown.map(function (r) { return { key: r.key, x: r.bus, lo: r.lo, hi: r.hi }; });
    shown.forEach(function (r) {
      var g = svgEl("g", { "clip-path": wide3.matches ? "url(#lkclip)" : "none", opacity: r.opacity, fill: "none", stroke: r.col, "stroke-width": r.isSel ? 3 : 2.25, "stroke-linecap": "round", "stroke-linejoin": "round" });
      r.starts.forEach(function (p) {
        g.appendChild(svgEl("path", { d: hopPath(p.x, r.bus, p.y, verts, r.key) }));
        g.appendChild(svgEl("circle", { cx: p.x, cy: p.y, r: 3.5, fill: r.col, stroke: "none" }));
      });
      g.appendChild(svgEl("path", { d: "M " + r.bus + " " + r.lo + " V " + r.hi }));
      g.appendChild(svgEl("path", { d: hopPath(r.bus, r.nx - 8, r.ny, verts, r.key) }));
      g.appendChild(svgEl("polygon", { points: r.nx + "," + r.ny + " " + (r.nx - 9) + "," + (r.ny - 5) + " " + (r.nx - 9) + "," + (r.ny + 5), fill: r.col, stroke: "none" }));
      linksSvg.appendChild(g);
    });
  }

  var queued = false;
  function schedule() {
    if (queued) { return; }
    queued = true;
    window.requestAnimationFrame(function () { queued = false; if (view === "flow") { drawFlow(); } drawLinks(); });
  }

  function refresh() {
    syncAddress();
    var any = selected.length > 0 || (Object.keys(picked).length > 0 || pathPick[0] !== null) || fset() !== null;
    var hits = 0;
    var total = real.length;
    endings.forEach(function (e) {
      var ok = fset() !== null ? inF(e) : matches(e);
      if (ok && e.gap === false) { hits += 1; }
      [e.li, e.flowEl, e.mrow].forEach(function (x) {
        if (x !== null) { x.classList.toggle("dim", any && ok === false); x.classList.toggle("hit", any && ok); }
      });
    });
    decisions.forEach(function (d) {
      var some = endings.some(function (e) { return d.li.contains(e.li) && (fset() !== null ? inF(e) : matches(e)); });
      d.li.classList.toggle("dimself", any && some === false);
    });
    flowNodes.forEach(function (n) { n.el.classList.toggle("gsel", n.el === groupEl); if (n.el.getAttribute("role") === "button") { n.el.setAttribute("aria-pressed", n.el === groupEl ? "true" : "false"); } });
    endings.forEach(function (e) { [e.card, e.flowEl, e.mrow].forEach(function (x) { if (x !== null) { x.setAttribute("aria-pressed", e === focus ? "true" : "false"); } }); });
    flowState(any);
    matrixState();
    altState(any);
    renderDetail();
    statusEl.textContent = focus !== null
      ? focus.name + ": inputs on the left, outcomes on the right"
      : any
      ? countNames(real.filter(okEnd)) + " of " + countNames(real) + " endings match " + selected.map(function (k) { return LABELS[k]; }).concat(Object.keys(picked).map(function (c) { return picked[c]; })).join(" and ")
      : countNames(real) + " endings. No filter applied.";
    Array.prototype.forEach.call(document.querySelectorAll("#onodes .onode"), function (c) {
      c.setAttribute("aria-pressed", selected.indexOf(c.getAttribute("data-k")) !== -1 ? "true" : "false");
    });
    ordered.forEach(function (o) {
      var sel2 = selected.filter(function (x) { return GROUP_OF[x] !== o.group; }).concat([o.key]);
      var n = countWith(sel2, picked);
      availOut[o.key] = n;
      countEls[o.key].textContent = String(countNames(fset() !== null ? real.filter(function (e) { return inF(e) && e.outcomes.indexOf(o.key) !== -1; }) : real.filter(function (e) { return matchesWith(e, sel2, picked); })));
      var node = nodeEls[o.key];
      var offO = n === 0 && selected.indexOf(o.key) === -1;
      node.classList.toggle("unavail", offO);
      node.disabled = offO;
          });
    stateEls.forEach(function (n) {
      var pk = {};
      Object.keys(picked).forEach(function (c) { if (c !== n.cat) { pk[c] = picked[c]; } });
      pk[n.cat] = n.label;
      var c = endings.filter(function (e) { return matchesWith(e, selected, pk); }).length;
      availState[n.cat + "|" + n.label] = c;
      var offS = c === 0 && picked[n.cat] !== n.label;
      n.el.classList.toggle("unavail", offS);
      n.el.disabled = offS;
    });
    stateEls.forEach(function (n) {
      var rel = fset() !== null && fset().some(function (fe) { return fe.facts.some(function (f) { return f.cat === n.cat && labelHas(f.label, n.label); }); });
      n.el.classList.toggle("related", rel);
      n.el.classList.toggle("unrel", fset() !== null && rel === false);
    });
    ordered.forEach(function (o) {
      var rel = fset() !== null && fset().some(function (fe) { return fe.outcomes.indexOf(o.key) !== -1; });
      nodeEls[o.key].classList.toggle("related", rel);
      nodeEls[o.key].classList.toggle("unrel", fset() !== null && rel === false);
    });
    stateEls.forEach(function (n) { n.el.setAttribute("aria-pressed", picked[n.cat] === n.label ? "true" : "false"); });
    edgePills.forEach(function (p) { p.el.classList.toggle("pick", fset() !== null ? p.ends.some(inF) : (picked[p.cat] !== undefined && labelHas(p.label, picked[p.cat]))); });
    applyTeaser();
    schedule();
  }

  // a click on empty space clears whatever is selected
  document.addEventListener("click", function (ev) {
    if (anySel() === false) { return; }
    if (ev.target.closest("button, a, summary, input, label, [role=button], [tabindex], .erow, .fork, .mtx, header, dialog") !== null) { return; }
    pathPick = [null, null]; group = null; groupEl = null; focus = null; focusPath = []; selected = []; picked = {}; refresh();
  });
  document.getElementById("clear-tree").addEventListener("click", function () { pathPick = [null, null]; group = null; groupEl = null; focus = null; focusPath = []; selected = []; picked = {}; refresh(); });
  document.getElementById("clear-state").addEventListener("click", function () { picked = {}; group = null; groupEl = null; focus = null; focusPath = []; refresh(); });
  document.getElementById("clear").addEventListener("click", function () { selected = []; group = null; groupEl = null; focus = null; focusPath = []; refresh(); });
  var linkAll = document.getElementById("links-all");
  var linkSel = document.getElementById("links-sel");
  var viewLinks = { flow: true, tree: true, matrix: true, path: true, ribbons: true, map: true, circuit: true, hybrid: true };
  function setLinks(all) {
    showAll = all;
    viewLinks[view] = all;
    linkAll.setAttribute("aria-pressed", all ? "true" : "false");
    linkSel.setAttribute("aria-pressed", all ? "false" : "true");
    schedule();
  }
  linkAll.addEventListener("click", function () { setLinks(true); });
  linkSel.addEventListener("click", function () { setLinks(false); });
  document.getElementById("expand").addEventListener("click", function () { decisions.forEach(function (d) { setFolded(d, false); }); schedule(); });
  document.getElementById("collapse").addEventListener("click", function () { decisions.forEach(function (d) { setFolded(d, true); }); schedule(); });
  treeEl.addEventListener("click", function () { schedule(); });
  window.addEventListener("scroll", schedule, { passive: true });
  Array.prototype.forEach.call(document.querySelectorAll(".state, .side"), function (p) { p.addEventListener("scroll", schedule, { passive: true }); syncWheel(p); });
  window.addEventListener("resize", schedule);
  if (typeof ResizeObserver !== "undefined") { new ResizeObserver(schedule).observe(pageEl); }
  // ---- Hide spoilers ----
  // In this mode every node but the starting-state inputs is blurred, so that the chart is its shape only. With nothing
  // selected a click acts as it always does, which selects the node and so shows it, and a second click deselects and
  // blurs it. Once something is selected, only nodes with a live ending under that selection (on its path) can be
  // clicked, and a click opens such a node without changing the selection. A node that falls off the path blurs again,
  // and clearing the selection blurs everything that is not itself selected.
  var HIDDEN_NAME = "Hidden. Activate to reveal";
  var OFF_PATH_NAME = "Hidden. Not on the selected path";
  function remember(mode) {
    try { window.localStorage.setItem(MODE_KEY, mode); } catch (err) { /* storage blocked: the choice lasts for this visit only */ }
  }
  function setMode(mode) {
    teaser = mode === "hidden";
    remember(mode);
    refresh();
  }
  var spoilerBtn = document.getElementById("spoilers");
  spoilerBtn.addEventListener("click", function () { setMode(teaser ? "shown" : "hidden"); });
  function syncSpoilerButton() {
    spoilerBtn.setAttribute("data-mode", teaser ? "hidden" : "shown");
    document.getElementById("spoilers-label").textContent = teaser ? "Hidden" : "Shown";
    spoilerBtn.setAttribute("aria-label", teaser ? "Spoilers: hidden. Show them" : "Spoilers: shown. Hide them");
    spoilerBtn.title = spoilerBtn.getAttribute("aria-label");
  }
  // a node is named by what it stands for, not by its element, because the diagram is rebuilt on every change
  function veilNodes() {
    var out = [];
    var ids = function (ends) { return ends.map(endingId).join(","); };
    ordered.forEach(function (o) {
      out.push({ el: nodeEls[o.key], key: "out:" + o.key, ends: real.filter(function (e) { return e.outcomes.indexOf(o.key) !== -1; }), isSel: function () { return selected.indexOf(o.key) !== -1; } });
    });
    hyb.nodes.forEach(function (n) {
      var cl = n.el.classList;
      if (cl.contains("opt")) {
        out.push({ el: n.el, key: "dec:" + n.dec.join("|"), ends: n.ends, isSel: n.sel });
      } else if (cl.contains("eline") || cl.contains("esub")) {
        out.push({ el: n.el, key: "line:" + ids(n.ends), ends: n.ends, isSel: n.sel });
      } else if (cl.contains("erow") && cl.contains("shr")) {
        // the rank the three endings of a shared box have in common is not a button, but it gives them away
        var rank = n.el.querySelector(":scope > .gtop:not(:empty)");
        if (rank !== null) { out.push({ el: rank, key: "rank:" + ids(n.ends), ends: n.ends, isSel: n.sel, plain: true }); }
      } else if (cl.contains("erow")) {
        var lead = n.el.querySelector(":scope > .ghead, :scope > .ebtn");
        if (lead !== null) { out.push({ el: lead, key: (cl.contains("grp") ? "head:" : "row:") + ids(n.ends), ends: n.ends, isSel: n.sel }); }
      }
    });
    endings.forEach(function (e) {
      if (e.mrow !== null) { out.push({ el: e.mrow, key: "tr:" + endingId(e), ends: [e], isSel: function () { return e === focus; } }); }
    });
    return out;
  }
  // a node is selected itself when it is, or when it is the whole of the chosen wire or gate
  function selfSelected(n) {
    return n.isSel() || (group !== null && n.ends.length > 0 && n.ends.every(function (e) { return group.indexOf(e) !== -1; }));
  }
  function veil(n) {
    veilOriginals.set(n.el, { label: n.el.getAttribute("aria-label"), title: n.el.getAttribute("title"), disabled: n.el.getAttribute("aria-disabled"), hidden: n.el.getAttribute("aria-hidden") });
    n.el.classList.add("veil");
    n.el.removeAttribute("title");
    if (n.plain === true) {
      n.el.setAttribute("aria-hidden", "true");
    } else {
      n.el.setAttribute("aria-label", n.ok ? HIDDEN_NAME : OFF_PATH_NAME);
      if (n.ok === false) { n.el.setAttribute("aria-disabled", "true"); }
    }
    veilIndex.set(n.el, n);
  }
  function unveil(el) {
    var was = veilOriginals.get(el);
    el.classList.remove("veil");
    if (was === undefined) { return; }
    [["aria-label", was.label], ["title", was.title], ["aria-disabled", was.disabled], ["aria-hidden", was.hidden]].forEach(function (pair) {
      if (pair[1] === null) { el.removeAttribute(pair[0]); } else { el.setAttribute(pair[0], pair[1]); }
    });
    veilOriginals.delete(el);
  }
  function applyTeaser() {
    syncSpoilerButton();
    Array.prototype.forEach.call(document.querySelectorAll(".veil"), unveil);
    veilIndex = new Map();
    if (teaser === false) { revealed = {}; return; }
    var any = anySel();
    if (any === false) { revealed = {}; }
    var nodes = veilNodes();
    nodes.forEach(function (n) {
      n.ok = any === false || n.ends.some(okEnd);
      if (n.ok === false) { delete revealed[n.key]; }
    });
    nodes.forEach(function (n) {
      if (selfSelected(n) === false && revealed[n.key] !== true) { veil(n); }
    });
  }
  // while something is selected a click on a blurred node on its path only reveals it, and one off the path does nothing;
  // with nothing selected the click goes through, selects the node and so shows it
  function guardVeil(ev) {
    if (teaser === false) { return; }
    var target = ev.target.closest(".veil");
    var node = target === null ? undefined : veilIndex.get(target);
    if (node === undefined || anySel() === false) { return; }
    ev.preventDefault();
    ev.stopPropagation();
    if (node.ok) { revealed[node.key] = true; applyTeaser(); }
  }
  document.addEventListener("click", guardVeil, true);
  // table rows are not buttons, so their keys are handled by the row itself
  document.addEventListener("keydown", function (ev) {
    if ((ev.key === "Enter" || ev.key === " ") && ev.target.tagName === "TR") { guardVeil(ev); }
  }, true);

  // ---- the address follows the selection ----
  // The query string is written from the state after every change and read once at start, so a link restores what was
  // chosen. Parameters, in this order: jprofile, lprofile, savings and relationship (a level each), out (outcome keys,
  // comma separated), dec (the first decision option, then the second), end (an open ending), edge and edgeEnds (a wire or
  // gate and the endings it covers, separated by "|") and view=table. The theme is not part of it.
  var ADDRESS_INPUTS = ["jprofile", "lprofile", "savings", "relationship"];
  var addressReady = false;
  // an ending is named in the address by its name; the rows that say the guides disagree share a name, so each of those
  // also carries its place among them, counted in tree order
  function endingId(e) {
    if (e.gap === false) { return e.name; }
    return e.name + "#" + endings.filter(function (o) { return o.gap && o.name === e.name; }).indexOf(e);
  }
  function addressQuery() {
    var q = new URLSearchParams();
    if (teaser) { q.set("spoilers", "hidden"); }
    ADDRESS_INPUTS.forEach(function (c) { if (picked[c] !== undefined) { q.set(c, picked[c]); } });
    if (selected.length > 0) { q.set("out", selected.join(",")); }
    if (pathPick[0] !== null) { q.set("dec", pathPick[1] === null ? pathPick[0] : pathPick[0] + "," + pathPick[1]); }
    if (focus !== null) {
      q.set("end", endingId(focus));
    } else if (group !== null && groupEl !== null && typeof groupEl.key === "string" && groupEl.key.indexOf("dec|") !== 0) {
      // a wire between decisions is named by its drawn path, which is not stable, so only the other wires and gates are kept
      q.set("edge", groupEl.key);
      q.set("edgeEnds", group.map(endingId).join("|"));
    }
    if (view === "matrix") { q.set("view", "table"); }
    var text = q.toString().replace(/%2C/g, ",").replace(/%7C/g, "|");
    return text === "" ? "" : "?" + text;
  }
  function syncAddress() {
    if (addressReady !== true) { return; }
    var next = window.location.pathname + addressQuery() + window.location.hash;
    if (next === window.location.pathname + window.location.search + window.location.hash) { return; }
    try { window.history.replaceState(null, "", next); } catch (err) { /* a sandboxed frame may not change its address */ }
  }
  // reads the address into the selection; anything it does not recognise is ignored. Returns the view to start in
  function applyAddress() {
    var q = new URLSearchParams(window.location.search);
    var byId = function (id) { return endings.filter(function (e) { return endingId(e) === id; })[0]; };
    var end = q.get("end") === null ? undefined : byId(q.get("end"));
    var names = q.get("edgeEnds") === null ? [] : q.get("edgeEnds").split("|");
    var ends = names.map(byId);
    var key = q.get("edge");
    if (end !== undefined) {
      focus = end;
    } else if (key !== null && key !== "" && key.indexOf("dec|") !== 0 && ends.length > 0 && ends.every(function (e) { return e !== undefined; })) {
      if (groupTokens[key] === undefined) { groupTokens[key] = { key: key }; }
      group = ends; groupEl = groupTokens[key];
    } else {
      ADDRESS_INPUTS.forEach(function (c) {
        var v = q.get(c);
        if (v !== null && stateEls.some(function (n) { return n.cat === c && n.label === v; })) { picked[c] = v; }
      });
      (q.get("out") === null ? [] : q.get("out").split(",")).forEach(function (k) {
        var o = OUTCOMES.filter(function (x) { return x.key === k; })[0];
        if (o !== undefined) { selected = selected.filter(function (x) { return GROUP_OF[x] !== o.group; }).concat([k]); }
      });
      var dec = q.get("dec") === null ? [] : q.get("dec").split(",");
      if (dec.length > 0 && dec.length <= 2 && dec[0] !== "" && (dec[1] === undefined || dec[1] !== "") && real.some(function (e) { return decOk(e, [dec[0], dec[1] === undefined ? null : dec[1]]); })) {
        pathPick = [dec[0], dec[1] === undefined ? null : dec[1]];
      }
      // a combination that no ending has would leave an empty page, so it is dropped as a whole
      if (real.some(matches) === false) { selected = []; picked = {}; pathPick = [null, null]; }
    }
    return q.get("view") === "table" ? "matrix" : "hybrid";
  }
  var startView = applyAddress();
  setView("flow");
  refresh();
  setView(startView);
  addressReady = true;
  syncAddress();
})();
