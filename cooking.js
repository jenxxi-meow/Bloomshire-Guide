/* Search, filter and sort for the Cooking Guide. Data comes from cooking-data.js (global DISHES). */
var BOOSTS = [
  ["all", "All"],
  ["farm", "Farming XP"],
  ["fish", "Fishing XP"],
  ["wood", "Woodcutting and Mining XP"],
  ["forage", "Foraging XP"],
  ["walk", "Walk faster"],
  ["combat", "Combat"],
  ["allskill", "Every skill's XP"],
  ["region", "Region boost"]
];
var BOOST_KEY = {
  "Farming XP": "farm",
  "Fishing XP": "fish",
  "Woodcutting and Mining XP": "wood",
  "Foraging XP": "forage",
  "Walk faster": "walk",
  "Harder blows, softer hits": "combat",
  "Every skill's XP": "allskill",
  "Region's boost, 90 min": "region"
};

var dishes = DISHES.map(function (r) {
  return {
    name: r[0],
    lvl: r[1],
    energy: r[3],
    boostText: r[4],
    boost: BOOST_KEY[r[4]] || "region",
    needs: r[2].split(", ").map(function (s) {
      var m = /^(\d+)\s+(.+)$/.exec(s);
      return m ? { qty: m[1], name: m[2], note: false } : { qty: "", name: s, note: true };
    })
  };
});

var state = { q: "", exact: false, scope: "all", boost: "all", maxLvl: 25, sort: "lvl-asc" };

var $ = function (id) { return document.getElementById(id); };
var qEl = $("q"), scopeEl = $("scope"), lvlEl = $("lvl"), sortEl = $("sort");
var pillsEl = $("pills"), listEl = $("list"), countEl = $("count"), emptyEl = $("empty");

function esc(s) {
  return s.replace(/[&<>"]/g, function (c) {
    return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c];
  });
}
function slug(n) {
  return n.toLowerCase().replace(/'/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}
function escRe(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); }

function terms() {
  return state.q.split(",").map(function (s) { return s.trim().toLowerCase(); }).filter(Boolean);
}

function matchTerm(d, t) {
  var nameHit = d.name.toLowerCase().indexOf(t) >= 0;
  var ingHit = d.needs.some(function (n) {
    if (n.note) return false;
    var nm = n.name.toLowerCase();
    return state.exact ? nm === t : nm.indexOf(t) >= 0;
  });
  if (state.scope === "ing") return ingHit;
  if (state.scope === "dish") return nameHit;
  return nameHit || ingHit;
}

function passes(d, ts, ignoreBoost) {
  if (d.lvl > state.maxLvl) return false;
  if (!ignoreBoost && state.boost !== "all" && d.boost !== state.boost) return false;
  for (var i = 0; i < ts.length; i++) if (!matchTerm(d, ts[i])) return false;
  return true;
}

function compare(a, b) {
  switch (state.sort) {
    case "lvl-desc": return b.lvl - a.lvl || a.name.localeCompare(b.name);
    case "name": return a.name.localeCompare(b.name);
    case "energy-desc": return b.energy - a.energy || a.name.localeCompare(b.name);
    case "energy-asc": return a.energy - b.energy || a.name.localeCompare(b.name);
    default: return a.lvl - b.lvl || a.name.localeCompare(b.name);
  }
}

function makeHl(ts) {
  if (!ts.length) return function (t) { return esc(t); };
  var re = new RegExp("(" + ts.map(escRe).join("|") + ")", "gi");
  return function (text) {
    return text.split(re).map(function (p, i) {
      return i % 2 ? "<mark>" + esc(p) + "</mark>" : esc(p);
    }).join("");
  };
}

function drawPills(ts) {
  pillsEl.innerHTML = BOOSTS.map(function (b) {
    var n = dishes.filter(function (d) {
      return passes(d, ts, true) && (b[0] === "all" || d.boost === b[0]);
    }).length;
    return '<button type="button" class="pill" data-boost="' + b[0] + '" aria-pressed="' + (state.boost === b[0]) + '">' +
      esc(b[1]) + ' <span class="n">' + n + "</span></button>";
  }).join("");
}

function strength(d) {
  if (d.boost === "region") return { pct: "90 min", sub: "region boost", tier: "r" };
  if (d.lvl >= 20) return { pct: "+20%", sub: "for 45 min", tier: "20" };
  if (d.lvl >= 10) return { pct: "+15%", sub: "for 30 min", tier: "15" };
  return { pct: "+10%", sub: "for 20 min", tier: "10" };
}

function render() {
  var ts = terms();
  var hl = makeHl(ts);
  var showName = state.scope !== "ing";
  var showIng = state.scope !== "dish";
  var out = dishes.filter(function (d) { return passes(d, ts, false); }).sort(compare);

  listEl.innerHTML = out.map(function (d) {
    var ings = d.needs.map(function (n) {
      if (n.note) return '<span class="ing note">' + esc(n.name) + "</span>";
      var label = showIng ? hl(n.name) : esc(n.name);
      return '<button type="button" class="ing" data-ing="' + esc(n.name) + '" title="Show dishes that use ' + esc(n.name) + '"><b>' + n.qty + "</b> " + label + "</button>";
    }).join("");
    return '<article class="dish">' +
      '<div class="who"><span class="frame"><img src="img/dishes/' + slug(d.name) + '.png" width="64" height="64" alt="" loading="lazy" onerror="this.parentNode.hidden=true"></span>' +
        '<div class="dhead"><div class="dname">' + (showName ? hl(d.name) : esc(d.name)) + '</div><span class="lvl">Lv ' + d.lvl + "</span></div></div>" +
      '<div class="ings">' + ings + "</div>" +
      '<div class="meta"><span class="energy">Energy <b>' + d.energy + '</b></span><span class="boost ' + d.boost + '">' + esc(d.boostText) + "</span></div>" +
      (function () { var t = strength(d); return '<div class="pct t' + t.tier + '"><b>' + t.pct + "</b><span>" + t.sub + "</span></div>"; })() +
    "</article>";
  }).join("");

  emptyEl.hidden = out.length > 0;
  countEl.textContent = out.length + " of " + dishes.length + " dishes";
  drawPills(ts);
}

function setIngredient(name) {
  var plain = name.indexOf(" or ") >= 0 ? name.split(" or ")[0] : name;
  qEl.value = plain;
  state.q = plain;
  state.exact = plain === name;
  state.scope = "ing";
  scopeEl.value = "ing";
  render();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function reset() {
  state = { q: "", exact: false, scope: "all", boost: "all", maxLvl: 25, sort: "lvl-asc" };
  qEl.value = ""; scopeEl.value = "all"; lvlEl.value = "25"; sortEl.value = "lvl-asc";
  render();
}

for (var i = 25; i >= 1; i--) {
  var o = document.createElement("option");
  o.value = i;
  o.textContent = i === 25 ? "All levels (1 to 25)" : "Up to level " + i;
  lvlEl.appendChild(o);
}

qEl.addEventListener("input", function () { state.q = qEl.value; state.exact = false; render(); });
scopeEl.addEventListener("change", function () { state.scope = scopeEl.value; state.exact = false; render(); });
lvlEl.addEventListener("change", function () { state.maxLvl = parseInt(lvlEl.value, 10); render(); });
sortEl.addEventListener("change", function () { state.sort = sortEl.value; render(); });
pillsEl.addEventListener("click", function (e) {
  var b = e.target.closest("button[data-boost]");
  if (!b) return;
  state.boost = b.getAttribute("data-boost");
  render();
});
listEl.addEventListener("click", function (e) {
  var b = e.target.closest("button[data-ing]");
  if (b) setIngredient(b.getAttribute("data-ing"));
});
$("reset").addEventListener("click", reset);

lvlEl.value = "25";
render();
