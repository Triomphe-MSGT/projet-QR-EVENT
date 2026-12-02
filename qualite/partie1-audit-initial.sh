#!/usr/bin/env bash
# PARTIE 1 — Audit initial de la version d'origine (backend et frontend) :
# Code Smells (ESLint + SonarJS), complexité de chaque fonction, taille des
# fichiers, duplication (jscpd) et graphes de dépendances.
# Résultats : qualite/resultats/partie1/
source "$(dirname "$0")/commun.sh"
verifier_installation
titre "Partie 1 — Audit initial"
preparer_reference
OUT="$RESULTATS/partie1"
etape "Backend d'origine"
audit_backend "$REFERENCE/qrevent-backend" "$OUT/backend"
graphe "$REFERENCE/qrevent-backend" controllers/events.js "$OUT/graphe-backend" "AVANT - module Événements (backend)"
etape "Frontend d'origine"
audit_frontend "$REFERENCE/frontend" "$OUT/frontend"
graphe "$REFERENCE/frontend" src/pages/participant/HomePage.jsx "$OUT/graphe-frontend" "AVANT - page d'accueil (frontend)" 2
node -e '
const b=require(process.argv[1]),f=require(process.argv[2]);
const l=(n,m)=>console.log(`  ${n.padEnd(9)} erreurs ESLint ${m.eslint.erreurs}, code smells ${m.eslint.codeSmells}, fonctions complexes ${m.complexite.global.fonctionsComplexes}, plus gros fichier ${m.taille.plusGrosFichiers[0].fichier} (${m.taille.plusGrosFichiers[0].lignes} l.), duplication ${m.duplication.pourcentage} %`);
l("Backend",b); l("Frontend",f);' "$OUT/backend/metriques.json" "$OUT/frontend/metriques.json"
ok "résultats dans qualite/resultats/partie1/"
