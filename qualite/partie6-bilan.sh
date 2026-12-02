#!/usr/bin/env bash
# PARTIE 6 — Bilan : rassemble les résultats des parties 1 à 5 dans
# qualite/resultats/bilan.md (tableaux avant/après utilisés dans le rapport).
source "$(dirname "$0")/commun.sh"
titre "Partie 6 — Bilan"
for p in partie2/comparaison-backend.md partie3/comparaison-frontend.md partie4/synthese-tests.md; do
  [ -f "$RESULTATS/$p" ] || { echo "Résultat manquant ($p) : lancez d'abord les parties 1 à 4"; exit 1; }
done
{
  echo "# Bilan qualité — QR-Event"
  echo
  echo "Généré le $(date '+%d/%m/%Y à %H:%M') par qualite/partie6-bilan.sh"
  echo
  for p in partie2/comparaison-backend.md partie3/comparaison-frontend.md partie4/synthese-tests.md partie5/ci-local.md; do
    [ -f "$RESULTATS/$p" ] && { sed 's/^# /## /; s/^## \(.*\)/### \1/' "$RESULTATS/$p"; echo; }
  done
} > "$RESULTATS/bilan.md"
cat "$RESULTATS/bilan.md"
ok "bilan : qualite/resultats/bilan.md"
