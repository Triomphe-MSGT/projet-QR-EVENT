#!/usr/bin/env bash
# PARTIE 2 — Refactoring du backend : mesure la version refactorée avec les mêmes
# règles que l'audit initial et produit le tableau avant/après + les graphes.
# Résultats : qualite/resultats/partie2/
source "$(dirname "$0")/commun.sh"
verifier_installation
titre "Partie 2 — Refactoring du backend"
[ -f "$RESULTATS/partie1/backend/metriques.json" ] || "$QUALITE/partie1-audit-initial.sh"
OUT="$RESULTATS/partie2"
etape "Backend refactoré"
audit_backend "$BACKEND" "$OUT/backend-apres"
graphe "$BACKEND" controllers/events.js "$OUT/graphe-apres" "APRES - module Événements (backend)"
cp -r "$RESULTATS/partie1/graphe-backend" "$OUT/graphe-avant"
etape "Comparaison"
node "$QUALITE/outils/comparer.js" "$RESULTATS/partie1/backend/metriques.json" "$OUT/backend-apres/metriques.json" \
  "$OUT/comparaison-backend.md" "Backend : avant / après refactoring" "$OUT/graphe-avant/modularite.json" "$OUT/graphe-apres/modularite.json"
ok "résultats dans qualite/resultats/partie2/"
