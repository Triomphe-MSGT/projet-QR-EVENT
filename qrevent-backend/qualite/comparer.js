#!/usr/bin/env node
/**
 * Produit le tableau comparatif avant/après (Markdown) à partir de deux metriques.json.
 * Usage : node comparer.js <avant.json> <apres.json> <sortie.md>
 */
const fs = require("fs");
const [avantPath, apresPath, sortie] = process.argv.slice(2);
const avant = JSON.parse(fs.readFileSync(avantPath, "utf8"));
const apres = JSON.parse(fs.readFileSync(apresPath, "utf8"));

const pct = (v) => (v == null ? "—" : `${String(v).replace(".", ",")} %`);
const tests = (m) => (m.tests ? `${m.tests.reussis} / ${m.tests.echoues}` : "—");

const lignes = [
  ["Tests réussis / échoués", tests],
  ["Couverture globale (lignes)", (m) => pct(m.couverture?.lignesGlobal)],
  ["Couverture controllers/events.js (lignes)", (m) => pct(m.couverture?.lignesEventsJs)],
  ["Erreurs ESLint", (m) => m.eslint.erreurs],
  ["Avertissements ESLint", (m) => m.eslint.avertissements],
  ["Code Smells (hors no-console)", (m) => m.eslint.codeSmells],
  ["Fonctions de complexité > 10", (m) => m.complexite.global.fonctionsComplexes],
  ["Complexité cyclomatique max (backend)", (m) => m.complexite.global.ccMax],
  ["Complexité cyclomatique moyenne (events.js)", (m) => String(m.complexite.eventsJs.ccMoyenne).replace(".", ",")],
  ["Complexité cyclomatique max (events.js)", (m) => m.complexite.eventsJs.ccMax],
  ["Plus longue fonction de events.js (lignes)", (m) => m.complexite.eventsJs.plusLongueFonction],
  ["Taille de events.js (lignes)", (m) => m.complexite.eventsJs.lignes],
  ["Duplication (jscpd)", (m) => pct(m.duplication.pourcentage)],
  ["Lignes dupliquées / clones", (m) => `${m.duplication.lignesDupliquees} / ${m.duplication.clones}`],
];

const md = [
  "# Comparaison avant / après",
  "",
  `Généré le ${new Date().toLocaleString("fr-FR")} par qualite/04-comparer.sh.`,
  "",
  "| Indicateur | État initial | Après amélioration |",
  "|---|---|---|",
  ...lignes.map(([label, f]) => `| ${label} | ${f(avant)} | ${f(apres)} |`),
  "",
  "## Tests en échec",
  "",
  `**Avant :** ${avant.tests?.echecs.length ? "\n" + avant.tests.echecs.map((e) => `- ${e}`).join("\n") : "aucun"}`,
  "",
  `**Après :** ${apres.tests?.echecs.length ? "\n" + apres.tests.echecs.map((e) => `- ${e}`).join("\n") : "aucun"}`,
  "",
  "## Fonctions les plus complexes (avant)",
  "",
  ...avant.complexite.fonctionsLesPlusComplexes.slice(0, 5).map((f) => `- ${f.file}:${f.line} — CC ${f.cc}, ${f.lines} lignes`),
  "",
  "## Fonctions les plus complexes (après)",
  "",
  ...apres.complexite.fonctionsLesPlusComplexes.slice(0, 5).map((f) => `- ${f.file}:${f.line} — CC ${f.cc}, ${f.lines} lignes`),
  "",
].join("\n");

fs.writeFileSync(sortie, md);
console.log(md);
