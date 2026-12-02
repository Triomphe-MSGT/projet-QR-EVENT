#!/usr/bin/env bash
# ÉTAPE 2 — Audit statique : Code Smells (ESLint + SonarJS), complexité de chaque
# fonction et taux de duplication (jscpd). Mêmes règles pour toutes les versions.
# Usage : 02-audit-statique.sh [dossier_backend_cible] [dossier_sortie]
source "$(dirname "$0")/commun.sh"
verifier_outils
CIBLE="$(cd "${1:-$BACKEND_DIR}" && pwd)"
SORTIE="${2:-$RAPPORTS_DIR/actuel}"
mkdir -p "$SORTIE"
cd "$CIBLE"
FICHIERS="$(sources_presentes "$CIBLE")"

etape "ESLint (règles qualité) sur :$FICHIERS"
"$BIN/eslint" -c "$QUALITE_DIR/eslint.audit.js" --no-config-lookup -f json $FICHIERS > "$SORTIE/eslint.json" || true
ok "eslint.json"

etape "Complexité cyclomatique et longueur de chaque fonction"
"$BIN/eslint" -c "$QUALITE_DIR/eslint.complexite.js" --no-config-lookup -f json $FICHIERS > "$SORTIE/complexite.json" || true
ok "complexite.json"

etape "Duplication de code (jscpd, seuil 50 tokens)"
rm -rf "$SORTIE/jscpd"
"$BIN/jscpd" --min-tokens 50 --reporters json,html --output "$SORTIE/jscpd" --silent $FICHIERS > /dev/null
ok "jscpd/jscpd-report.json et jscpd/html/index.html"
