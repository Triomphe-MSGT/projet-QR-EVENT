#!/usr/bin/env bash
# ÉTAPE 4 — Comparaison avant/après : extrait la version de référence (branche
# baseline-ref) dans un dossier temporaire, y lance les MÊMES audits et les
# MÊMES tests que sur la version actuelle, puis produit rapports/comparaison.md.
# Usage : 04-comparer.sh [branche_reference]
source "$(dirname "$0")/commun.sh"
verifier_outils
REF="${1:-baseline-ref}"
AVANT_DIR="$(mktemp -d)/reference"

etape "Extraction de la version de référence ($REF)"
git -C "$REPO_DIR" worktree add --force --detach "$AVANT_DIR" "$REF" > /dev/null
trap 'git -C "$REPO_DIR" worktree remove --force "$AVANT_DIR" > /dev/null 2>&1 || true' EXIT
CIBLE_AVANT="$AVANT_DIR/qrevent-backend"
ln -s "$BACKEND_DIR/node_modules" "$CIBLE_AVANT/node_modules"
# Les tests de caractérisation sont rejoués tels quels sur l'ancienne version
mkdir -p "$CIBLE_AVANT/tests/helpers"
cp "$BACKEND_DIR/tests/events.routes.test.js" "$BACKEND_DIR/tests/auth.routes.test.js" "$CIBLE_AVANT/tests/"
cp "$BACKEND_DIR/tests/helpers/mockModels.js" "$CIBLE_AVANT/tests/helpers/"
ok "Référence extraite dans $AVANT_DIR"

for version in avant apres; do
  if [ "$version" = avant ]; then cible="$CIBLE_AVANT"; else cible="$BACKEND_DIR"; fi
  etape "Mesures — version « $version »"
  "$QUALITE_DIR/02-audit-statique.sh" "$cible" "$RAPPORTS_DIR/$version"
  "$QUALITE_DIR/03-tests.sh" "$cible" "$RAPPORTS_DIR/$version"
  node "$QUALITE_DIR/resume-metriques.js" "$RAPPORTS_DIR/$version"
done

etape "Tableau comparatif"
node "$QUALITE_DIR/comparer.js" "$RAPPORTS_DIR/avant/metriques.json" "$RAPPORTS_DIR/apres/metriques.json" "$RAPPORTS_DIR/comparaison.md"
