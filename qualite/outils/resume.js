#!/usr/bin/env node
/**
 * Agrège les résultats bruts d'un dossier de mesures en metriques.json.
 *   - eslint.json      : problèmes ESLint (règles qualité)
 *   - complexite.json  : complexité et longueur de chaque fonction
 *   - jscpd/jscpd-report.json : duplication
 *   - tests.json       : résultats Jest ou Vitest (format JSON commun)
 *   - coverage/coverage-summary.json : couverture
 * Usage : node resume.js <dossier_mesures> <racine_du_code> <fichier_principal>
 *   ex.  node resume.js resultats/partie1/backend reference/qrevent-backend controllers/events.js
 */
const fs = require("fs");
const path = require("path");

const [dirArg, rootArg, mainFile] = process.argv.slice(2);
const dir = path.resolve(dirArg);
const root = path.resolve(rootArg);
const read = (f) => {
  const p = path.join(dir, f);
  return fs.existsSync(p) ? JSON.parse(fs.readFileSync(p, "utf8")) : null;
};
const rel = (p) => path.relative(root, p);

// --- ESLint ------------------------------------------------------------------
const eslint = read("eslint.json") || [];
const parRegle = {};
let erreurs = 0;
let avertissements = 0;
for (const f of eslint) {
  for (const m of f.messages) {
    const r = m.ruleId || "analyse";
    parRegle[r] = (parRegle[r] || 0) + 1;
    if (m.severity === 2) erreurs++;
    else avertissements++;
  }
}
const codeSmells = Object.entries(parRegle).filter(([r]) => r !== "no-console").reduce((s, [, n]) => s + n, 0);

// --- Complexité et taille ----------------------------------------------------------
const cc = read("complexite.json") || [];
const fonctions = [];
const fichiers = [];
for (const f of cc) {
  fichiers.push({ fichier: rel(f.filePath), lignes: fs.readFileSync(f.filePath, "utf8").split("\n").length });
  const longueurs = f.messages.filter((m) => m.ruleId === "max-lines-per-function");
  for (const m of f.messages.filter((x) => x.ruleId === "complexity")) {
    const l = longueurs.filter((x) => x.line === m.line && x.column <= m.column).sort((a, b) => b.column - a.column)[0];
    fonctions.push({
      fichier: rel(f.filePath),
      ligne: m.line,
      cc: Number(m.message.match(/complexity of (\d+)/)[1]),
      lignes: l ? Number(l.message.match(/\((\d+)\)/)[1]) : null,
    });
  }
}
const stats = (liste) => ({
  fonctions: liste.length,
  ccMax: Math.max(0, ...liste.map((f) => f.cc)),
  ccMoyenne: liste.length ? +(liste.reduce((s, f) => s + f.cc, 0) / liste.length).toFixed(2) : 0,
  plusLongueFonction: Math.max(0, ...liste.map((f) => f.lignes || 0)),
  fonctionsComplexes: liste.filter((f) => f.cc > 10).length,
});
const tailles = fichiers.map((f) => f.lignes);
const principal = fichiers.find((f) => f.fichier === mainFile);

// --- Duplication -------------------------------------------------------------------
const jscpd = read("jscpd/jscpd-report.json");
const dup = jscpd ? jscpd.statistics.total : {};

// --- Tests et couverture -------------------------------------------------------------
const tests = read("tests.json");
const cov = read("coverage/coverage-summary.json");

const metriques = {
  eslint: { erreurs, avertissements, codeSmells, parRegle },
  taille: {
    fichiers: fichiers.length,
    lignesTotales: tailles.reduce((a, b) => a + b, 0),
    tailleMoyenne: tailles.length ? Math.round(tailles.reduce((a, b) => a + b, 0) / tailles.length) : 0,
    plusGrosFichiers: fichiers.sort((a, b) => b.lignes - a.lignes).slice(0, 5),
    fichiersDePlusDe400Lignes: fichiers.filter((f) => f.lignes > 400).length,
  },
  complexite: {
    global: stats(fonctions),
    fichierPrincipal: { nom: mainFile, lignes: principal ? principal.lignes : null, ...stats(fonctions.filter((f) => f.fichier === mainFile)) },
    plusComplexes: fonctions.sort((a, b) => b.cc - a.cc).slice(0, 8),
  },
  duplication: { pourcentage: dup.percentage ?? null, lignesDupliquees: dup.duplicatedLines ?? null, clones: dup.clones ?? null },
  tests: tests && {
    total: tests.numTotalTests,
    reussis: tests.numPassedTests,
    echoues: tests.numFailedTests,
    echecs: tests.testResults.flatMap((s) => (s.assertionResults || []).filter((a) => a.status === "failed").map((a) => a.fullName || a.title)),
  },
  couverture: cov && { lignes: cov.total.lines.pct, fonctions: cov.total.functions.pct, branches: cov.total.branches.pct },
};

fs.writeFileSync(path.join(dir, "metriques.json"), JSON.stringify(metriques, null, 2));
console.log(`  -> ${path.relative(process.cwd(), path.join(dir, "metriques.json"))}`);
