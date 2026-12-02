#!/usr/bin/env node
/**
 * Analyse de modularité : suit les dépendances internes (require / import)
 * à partir d'un fichier de départ et produit :
 *   - modularite.json : métriques (taille, dépendances, réutilisation)
 *   - dependances.dot : graphe Graphviz (dot -Tpng dependances.dot -o graphe.png)
 * Usage : node dependances.js <racine_du_code> <fichier_depart> <dossier_sortie> "<titre>" [profondeur]
 *   profondeur : nombre de niveaux de dépendances suivis (par défaut : tous)
 */
const fs = require("fs");
const path = require("path");

const [rootArg, startArg, outArg, titre = "", profArg] = process.argv.slice(2);
const PROFONDEUR = profArg ? Number(profArg) : Infinity;
const root = path.resolve(rootArg);
const out = path.resolve(outArg);
const IGNORES = [/utils\/logger\.js$/, /utils\/config\.js$/]; // modules transverses masqués
// avec une profondeur donnée : modules d'infrastructure affichés sans leurs propres dépendances (lisibilité)
const SANS_DESCENDRE = [/components\/layout\//, /slices\//, /services\//, /context\//, /models\//];
const EXT = ["", ".js", ".jsx", "/index.js", "/index.jsx"];

const resolveLocal = (from, spec) => {
  const base = path.resolve(path.dirname(from), spec);
  for (const e of EXT) if (fs.existsSync(base + e) && fs.statSync(base + e).isFile()) return base + e;
  return null;
};

const modules = {};
const analyse = (file, niveau = 0) => {
  const id = path.relative(root, file);
  if (modules[id]) return;
  const src = fs.readFileSync(file, "utf8");
  const specs = [
    ...src.matchAll(/require\(\s*["']([^"']+)["']\s*\)/g),
    ...src.matchAll(/^\s*import\s+(?:[^"';]+\s+from\s+)?["']([^"']+)["']/gm),
  ].map((m) => m[1]);
  const internes = [];
  const externes = [];
  for (const s of specs) {
    if (s.startsWith(".")) {
      const t = resolveLocal(file, s);
      if (t && !/\.(css|svg|png)$/.test(t)) internes.push(t);
    } else externes.push(s);
  }
  modules[id] = { lignes: src.split("\n").length, internes: internes.map((t) => path.relative(root, t)), externes };
  const descendre = niveau < PROFONDEUR && !(profArg && niveau > 0 && SANS_DESCENDRE.some((r) => r.test(id)));
  if (!descendre) { modules[id].internes = []; return; }
  internes.filter((t) => !IGNORES.some((r) => r.test(t))).forEach((t) => analyse(t, niveau + 1));
};
analyse(path.resolve(root, startArg));

// les fichiers atteints au dernier niveau sont affichés comme feuilles
for (const m of Object.values(modules)) for (const d of m.internes) {
  if (!modules[d] && !IGNORES.some((r) => r.test(d))) modules[d] = { lignes: fs.readFileSync(path.join(root, d), "utf8").split("\n").length, internes: [], externes: [], feuille: true };
}
const visibles = Object.keys(modules).filter((m) => !IGNORES.some((r) => r.test(m)));
const fanIn = Object.fromEntries(visibles.map((m) => [m, 0]));
for (const m of visibles) for (const d of modules[m].internes) if (d in fanIn) fanIn[d]++;

// --- Graphe (noir et blanc pour le rapport : formes plutôt que couleurs) -------------
const couche = (m) =>
  /controllers\/|pages\//.test(m) ? "box3d"
  : /services\/|hooks\//.test(m) ? "box"
  : /models\//.test(m) ? "cylinder"
  : "note";
const dot = [
  "digraph G {",
  `  graph [rankdir=LR, fontname="Helvetica", fontsize=18, label="${titre}", labelloc=t, pad=0.3, nodesep=0.2, ranksep=0.8];`,
  '  node [fontname="Helvetica", fontsize=11, style=filled, fillcolor=white, penwidth=1.1];',
  '  edge [arrowsize=0.6, color="#333333"];',
  ...visibles.map((m) => {
    const n = modules[m].lignes;
    const gros = n > 500 ? ", penwidth=3, fillcolor=\"#f2f2f2\"" : "";
    return `  "${m}" [label="${m}\\n${n} lignes", shape=${couche(m)}${gros}];`;
  }),
  ...visibles.flatMap((m) => modules[m].internes.filter((d) => visibles.includes(d)).map((d) => `  "${m}" -> "${d}";`)),
  "}",
];
fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(path.join(out, "dependances.dot"), dot.join("\n"));

// --- Métriques ---------------------------------------------------------------------
const depart = modules[path.relative(root, path.resolve(root, startArg))];
const tailles = visibles.map((m) => modules[m].lignes);
const metriques = {
  fichierDepart: startArg,
  lignesFichierDepart: depart.lignes,
  modulesDansLeGraphe: visibles.length,
  tailleMoyenne: Math.round(tailles.reduce((a, b) => a + b, 0) / tailles.length),
  dependancesInternesDuDepart: depart.internes.length,
  dependancesExternesDuDepart: depart.externes,
  modulesReutilises: visibles.filter((m) => fanIn[m] >= 2).map((m) => ({ module: m, utilisePar: fanIn[m] })),
};
fs.writeFileSync(path.join(out, "modularite.json"), JSON.stringify(metriques, null, 2));
console.log(`  -> ${path.relative(process.cwd(), path.join(out, "modularite.json"))}`);
