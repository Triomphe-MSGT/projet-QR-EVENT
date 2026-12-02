#!/usr/bin/env node
// Synthèse des tests avant/après (Jest, Vitest, Playwright) en Markdown.
const fs = require("fs");
const path = require("path");
const out = process.argv[2];
const lire = (p) => (fs.existsSync(path.join(out, p)) ? JSON.parse(fs.readFileSync(path.join(out, p), "utf8")) : null);
const jest = (v) => lire(`${v}/metriques.json`);
const pw = (v) => {
  const r = lire(`e2e-${v}/resultats.json`);
  if (!r) return null;
  const s = r.stats || {};
  const failed = [];
  const walk = (suite) => {
    (suite.specs || []).forEach((sp) => sp.tests.forEach((t) => t.results.some((x) => x.status !== "passed") && failed.push(sp.title)));
    (suite.suites || []).forEach(walk);
  };
  (r.suites || []).forEach(walk);
  return { reussis: s.expected ?? 0, echoues: (s.unexpected ?? 0) + (s.flaky ?? 0), echecs: failed };
};
const cell = (m) => (m && m.tests ? `${m.tests.reussis} / ${m.tests.echoues}` : "—");
const cov = (m) => (m && m.couverture ? `${String(m.couverture.lignes).replace(".", ",")} %` : "—");
const rows = [
  ["Backend — Jest + Supertest", cell(jest("backend-avant")), cell(jest("backend-apres")), cov(jest("backend-avant")), cov(jest("backend-apres"))],
  ["Frontend — Vitest + Testing Library", cell(jest("frontend-avant")), cell(jest("frontend-apres")), cov(jest("frontend-avant")), cov(jest("frontend-apres"))],
  ["Frontend — Playwright (e2e)", pw("avant") ? `${pw("avant").reussis} / ${pw("avant").echoues}` : "—", pw("apres") ? `${pw("apres").reussis} / ${pw("apres").echoues}` : "—", "—", "—"],
];
const lines = ["# Tests : avant / après", "", "| Suite | Réussis / échoués (avant) | Réussis / échoués (après) | Couverture avant | Couverture après |", "|---|---|---|---|---|",
  ...rows.map((r) => `| ${r.join(" | ")} |`), "", "## Tests en échec sur la version d'origine", ""];
const ech = [...(jest("backend-avant")?.tests?.echecs || []), ...(jest("frontend-avant")?.tests?.echecs || []), ...(pw("avant")?.echecs || []).map((e) => `[e2e] ${e}`)];
lines.push(ech.length ? ech.map((e) => `- ${e}`).join("\n") : "aucun", "", "## Tests en échec sur la version refactorée", "");
const ech2 = [...(jest("backend-apres")?.tests?.echecs || []), ...(jest("frontend-apres")?.tests?.echecs || []), ...(pw("apres")?.echecs || []).map((e) => `[e2e] ${e}`)];
lines.push(ech2.length ? ech2.map((e) => `- ${e}`).join("\n") : "aucun", "");
console.log(lines.join("\n"));
