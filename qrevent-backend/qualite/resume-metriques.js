#!/usr/bin/env node
/**
 * Agrège les résultats bruts (ESLint, jscpd, complexité, Jest) d'un dossier
 * de rapport en un fichier metriques.json lisible et comparable.
 * Usage : node resume-metriques.js <dossier_rapport>
 */
const fs = require("fs");
const path = require("path");

const dir = path.resolve(process.argv[2]);
const read = (f) => {
  const p = path.join(dir, f);
  return fs.existsSync(p) ? JSON.parse(fs.readFileSync(p, "utf8")) : null;
};
const rel = (p) => p.split("/qrevent-backend/").pop().replace(/^.*?\/(controllers|routes|services|utils|models|socket|templates|app\.js|index\.js)/, "$1");

// --- ESLint (règles qualité) -------------------------------------------------
const eslint = read("eslint.json") || [];
const byRule = {};
const byFile = {};
let errors = 0;
let warnings = 0;
for (const f of eslint) {
  for (const m of f.messages) {
    const rule = m.ruleId || "analyse";
    byRule[rule] = (byRule[rule] || 0) + 1;
    byFile[rel(f.filePath)] = (byFile[rel(f.filePath)] || 0) + 1;
    if (m.severity === 2) errors++;
    else warnings++;
  }
}
const smells = Object.entries(byRule)
  .filter(([r]) => r !== "no-console")
  .reduce((s, [, n]) => s + n, 0);

// --- Complexité par fonction ---------------------------------------------------
const cc = read("complexite.json") || [];
const functions = [];
for (const f of cc) {
  const lengths = f.messages.filter((m) => m.ruleId === "max-lines-per-function");
  for (const m of f.messages.filter((x) => x.ruleId === "complexity")) {
    // Les deux règles signalent la même fonction sur la même ligne (colonnes différentes)
    const len = lengths
      .filter((l) => l.line === m.line && l.column <= m.column)
      .sort((a, b) => b.column - a.column)[0];
    functions.push({
      file: rel(f.filePath),
      line: m.line,
      cc: Number(m.message.match(/complexity of (\d+)/)[1]),
      lines: len ? Number(len.message.match(/\((\d+)\)/)[1]) : null,
    });
  }
}
const statsFor = (list) => ({
  fonctions: list.length,
  ccMax: Math.max(0, ...list.map((f) => f.cc)),
  ccMoyenne: list.length ? +(list.reduce((s, f) => s + f.cc, 0) / list.length).toFixed(2) : 0,
  plusLongueFonction: Math.max(0, ...list.map((f) => f.lines || 0)),
  fonctionsComplexes: list.filter((f) => f.cc > 10).length,
});
const fileLines = (name) => {
  const f = cc.find((x) => x.filePath.endsWith(name));
  return f ? fs.readFileSync(f.filePath, "utf8").split("\n").length : null;
};

// --- Duplication -------------------------------------------------------------
const jscpd = read("jscpd/jscpd-report.json");
const dupTotal = jscpd ? jscpd.statistics.total : {};

// --- Tests -----------------------------------------------------------------------
const jest = read("jest.json");
const coverage = read("coverage/coverage-summary.json");
const eventsCoverage = coverage
  ? Object.entries(coverage).find(([k]) => k.endsWith("controllers/events.js"))
  : null;

const summary = {
  eslint: { erreurs: errors, avertissements: warnings, codeSmells: smells, parRegle: byRule, parFichier: byFile },
  complexite: {
    global: statsFor(functions),
    eventsJs: { ...statsFor(functions.filter((f) => f.file.endsWith("controllers/events.js"))), lignes: fileLines("controllers/events.js") },
    fonctionsLesPlusComplexes: functions.sort((a, b) => b.cc - a.cc).slice(0, 10),
  },
  duplication: {
    pourcentage: dupTotal.percentage,
    lignesDupliquees: dupTotal.duplicatedLines,
    clones: dupTotal.clones,
    lignesAnalysees: dupTotal.lines,
  },
  tests: jest && {
    total: jest.numTotalTests,
    reussis: jest.numPassedTests,
    echoues: jest.numFailedTests,
    echecs: jest.testResults.flatMap((s) => s.assertionResults.filter((a) => a.status === "failed").map((a) => a.fullName)),
  },
  couverture: coverage && {
    lignesGlobal: coverage.total.lines.pct,
    lignesEventsJs: eventsCoverage ? eventsCoverage[1].lines.pct : null,
  },
};

fs.writeFileSync(path.join(dir, "metriques.json"), JSON.stringify(summary, null, 2));
console.log(`Métriques écrites dans ${path.join(dir, "metriques.json")}`);
