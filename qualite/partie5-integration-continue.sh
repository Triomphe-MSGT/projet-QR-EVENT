#!/usr/bin/env bash
# PARTIE 5 — Intégration continue : rejoue en local les étapes du pipeline
# GitHub Actions (.github/workflows/qualite.yml) sur la version actuelle.
# Résultats : qualite/resultats/partie5/ci-local.md
source "$(dirname "$0")/commun.sh"
verifier_installation
titre "Partie 5 — Intégration continue (exécution locale du pipeline)"
OUT="$RESULTATS/partie5"; mkdir -p "$OUT"
RAPPORT="$OUT/ci-local.md"
printf "# Pipeline d'intégration continue exécuté en local\n\n| Étape | Commande | Résultat | Durée |\n|---|---|---|---|\n" > "$RAPPORT"
ECHECS=0

lancer() { # $1 libellé, $2 dossier, $3 commande
  local debut fin statut
  etape "$1"
  debut=$(date +%s)
  if ( cd "$2" && eval "$3" > "$OUT/$(echo "$1" | tr ' /' '__').log" 2>&1 ); then statut="réussi"; ok "$1"
  else statut="ÉCHEC"; ECHECS=$((ECHECS + 1)); echo "   ÉCHEC : $1"; fi
  fin=$(date +%s)
  echo "| $1 | \`$3\` | $statut | $((fin - debut)) s |" >> "$RAPPORT"
}

lancer "Backend lint" "$BACKEND" "npm run lint"
lancer "Backend tests" "$BACKEND" "SILENT_TESTS=true npm run test:api"
lancer "Frontend lint" "$FRONTEND" "npm run lint"
lancer "Frontend tests" "$FRONTEND" "npx vitest run"
lancer "Frontend build" "$FRONTEND" "npx vite build"
lancer "Frontend e2e" "$FRONTEND" "PW_JSON=$OUT/e2e.json npx playwright test"

printf "\nÉtapes en échec : %s\n" "$ECHECS" >> "$RAPPORT"
cat "$RAPPORT"
[ "$ECHECS" -eq 0 ] && ok "pipeline vert" || { echo "Pipeline en échec ($ECHECS étape(s))"; exit 1; }
