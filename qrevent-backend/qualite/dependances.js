#!/usr/bin/env node
/**
 * Analyse de modularité : graphe des dépendances internes (require) du backend.
 * Produit metriques-modularite.json et un graphe Graphviz (.dot) centré sur le
 * module Événements (controllers/events.js et ce qu'il utilise).
 * Usage : node dependances.js <dossier_backend> <dossier_sortie> <titre>
 */
const fs = require("fs");
const path = require("path");

const [root, out, title = ""] = process.argv.slice(2).map((a, i) => (i < 2 ? path.resolve(a) : a));
const SCAN = ["controllers", "services", "utils", "models", "templates", "socket"];
const IGNORED_IN_GRAPH = new Set(["utils/logger.js", "utils/config.js"]); // transverses, masqués pour la lisibilité

const listJs = (dir) =>
  fs.existsSync(dir)
    ? fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
        e.isDirectory() ? listJs(path.join(dir, e.name)) : e.name.endsWith(".js") ? [path.join(dir, e.name)] : [])
    : [];

const files = SCAN.flatMap((d) => listJs(path.join(root, d)));
const rel = (p) => path.relative(root, p);
const modules = {};
for (const file of files) {
  const src = fs.readFileSync(file, "utf8");
  const internal = new Set();
  const external = new Set();
  for (const [, spec] of src.matchAll(/require\(\s*["']([^"']+)["']\s*\)/g)) {
    if (spec.startsWith(".")) {
      let target = path.resolve(path.dirname(file), spec);
      if (!target.endsWith(".js")) target += ".js";
      if (fs.existsSync(target)) internal.add(rel(target));
    } else external.add(spec);
  }
  modules[rel(file)] = { lines: src.split("\n").length, internal: [...internal], external: [...external] };
}
for (const m of Object.values(modules)) m.fanIn = 0;
for (const m of Object.values(modules)) for (const d of m.internal) if (modules[d]) modules[d].fanIn++;

// --- Sous-graphe du module Événements ----------------------------------------
const start = "controllers/events.js";
const keep = new Set();
const visit = (m) => {
  if (keep.has(m) || !modules[m] || IGNORED_IN_GRAPH.has(m)) return;
  keep.add(m);
  modules[m].internal.forEach(visit);
};
visit(start);

const color = (m) =>
  m.startsWith("controllers/") ? "#fde68a" : m.startsWith("services/") ? "#bfdbfe" : m.startsWith("models/") ? "#e5e7eb"
  : m.startsWith("templates/") ? "#fbcfe8" : "#bbf7d0";
const TECH = new Set(["pdfkit", "fs", "path", "axios", "mongoose", "qrcode", "crypto"]);
const lines = [
  "digraph G {",
  `  graph [rankdir=LR, fontname="DejaVu Sans", fontsize=20, label="${title}", labelloc=t, pad=0.3, nodesep=0.25, ranksep=0.9];`,
  '  node [shape=box, style="rounded,filled", fontname="DejaVu Sans", fontsize=12, penwidth=1.2];',
  '  edge [color="#475569", arrowsize=0.7];',
];
for (const m of keep) {
  const { lines: n } = modules[m];
  const big = n > 500 ? ', penwidth=3, color="#dc2626"' : "";
  lines.push(`  "${m}" [label="${m}\\n${n} lignes", fillcolor="${color(m)}"${big}];`);
}
for (const m of keep) {
  for (const d of modules[m].internal) if (keep.has(d)) lines.push(`  "${m}" -> "${d}";`);
  for (const e of modules[m].external.filter((x) => TECH.has(x))) {
    lines.push(`  "ext:${e}" [label="${e}", shape=ellipse, style=dashed, fillcolor=white, fontsize=11];`);
    lines.push(`  "${m}" -> "ext:${e}" [style=dashed, color="#94a3b8"];`);
  }
}
lines.push("}");
fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(path.join(out, "dependances-events.dot"), lines.join("\n"));

// --- Métriques de modularité ---------------------------------------------------
const ev = modules[start];
const sizes = Object.entries(modules).filter(([m]) => !m.startsWith("models/")).map(([, v]) => v.lines);
const reused = Object.entries(modules)
  .filter(([m, v]) => (m.startsWith("services/") || m.startsWith("utils/") || m.startsWith("templates/")) && v.fanIn >= 2)
  .map(([m, v]) => `${m} (${v.fanIn})`);
const metrics = {
  modules: Object.keys(modules).length,
  modulesHorsModeles: sizes.length,
  tailleMoyenne: Math.round(sizes.reduce((a, b) => a + b, 0) / sizes.length),
  tailleMax: Math.max(...sizes),
  modulesDePlusDe400Lignes: Object.entries(modules).filter(([, v]) => v.lines > 400).map(([m, v]) => `${m} (${v.lines})`),
  eventsJs: {
    lignes: ev.lines,
    dependancesInternes: ev.internal.length,
    dependancesExternes: ev.external,
    bibliothequesTechniques: ev.external.filter((x) => TECH.has(x) && x !== "mongoose"),
    modelesUtilisesDirectement: ev.internal.filter((d) => d.startsWith("models/")).length,
  },
  modulesReutilises: reused,
};
fs.writeFileSync(path.join(out, "metriques-modularite.json"), JSON.stringify(metrics, null, 2));
console.log(JSON.stringify(metrics, null, 2));
