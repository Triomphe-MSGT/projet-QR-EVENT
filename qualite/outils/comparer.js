#!/usr/bin/env node
/**
 * Tableau comparatif avant / après (Markdown) à partir de deux metriques.json
 * (et, si fournis, de deux modularite.json).
 * Usage : node comparer.js <avant.json> <apres.json> <sortie.md> "<titre>" [modularite_avant.json modularite_apres.json]
 */
const fs = require("fs");
const [avantP, apresP, sortie, titre, modAvP, modApP] = process.argv.slice(2);
const lire = (p) => (p && fs.existsSync(p) ? JSON.parse(fs.readFileSync(p, "utf8")) : null);
const av = lire(avantP);
const ap = lire(apresP);
const modAv = lire(modAvP);
const modAp = lire(modApP);

const num = (v) => (v == null ? "—" : String(v).replace(".", ","));
const pct = (v) => (v == null ? "—" : `${num(+Number(v).toFixed(2))} %`);
const tests = (m) => (m.tests ? `${m.tests.reussis} / ${m.tests.echoues}` : "—");
const fp = (m) => m.complexite.fichierPrincipal;

const lignes = [
  ["Erreurs ESLint", (m) => m.eslint.erreurs],
  ["Avertissements ESLint", (m) => m.eslint.avertissements],
  ["Code Smells (hors no-console)", (m) => m.eslint.codeSmells],
  ["Fonctions de complexité > 10", (m) => m.complexite.global.fonctionsComplexes],
  ["Complexité cyclomatique maximale", (m) => m.complexite.global.ccMax],
  [`Taille de ${fp(av).nom} (lignes)`, (m) => fp(m).lignes],
  [`Complexité moyenne dans ${fp(av).nom}`, (m) => num(fp(m).ccMoyenne)],
  [`Plus longue fonction de ${fp(av).nom} (lignes)`, (m) => fp(m).plusLongueFonction],
  ["Fichiers de plus de 400 lignes", (m) => m.taille.fichiersDePlusDe400Lignes],
  ["Taille moyenne d'un fichier (lignes)", (m) => m.taille.tailleMoyenne],
  ["Duplication (jscpd)", (m) => pct(m.duplication.pourcentage)],
  ["Lignes dupliquées / clones", (m) => `${num(m.duplication.lignesDupliquees)} / ${num(m.duplication.clones)}`],
];
if (av.tests || ap.tests) lignes.push(["Tests réussis / échoués", tests]);
if (av.couverture || ap.couverture) lignes.push(["Couverture des lignes", (m) => pct(m.couverture?.lignes)]);

const md = [`# ${titre}`, "", "| Indicateur | Avant | Après |", "|---|---|---|", ...lignes.map(([l, f]) => `| ${l} | ${f(av)} | ${f(ap)} |`)];
if (modAv && modAp) {
  md.push(
    "", "## Modularité", "", "| Indicateur | Avant | Après |", "|---|---|---|",
    `| Modules dans le graphe de ${modAv.fichierDepart} | ${modAv.modulesDansLeGraphe} | ${modAp.modulesDansLeGraphe} |`,
    `| Taille moyenne d'un module (lignes) | ${modAv.tailleMoyenne} | ${modAp.tailleMoyenne} |`,
    `| Dépendances internes du fichier de départ | ${modAv.dependancesInternesDuDepart} | ${modAp.dependancesInternesDuDepart} |`
  );
}
const echecs = (m) => (m.tests?.echecs?.length ? m.tests.echecs.map((e) => `- ${e}`).join("\n") : "aucun");
if (av.tests || ap.tests) md.push("", "## Tests en échec", "", "**Avant :**", "", echecs(av), "", "**Après :**", "", echecs(ap));
md.push("");
fs.writeFileSync(sortie, md.join("\n"));
console.log(md.join("\n"));
