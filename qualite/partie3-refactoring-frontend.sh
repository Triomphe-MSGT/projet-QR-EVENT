#!/usr/bin/env bash
# PARTIE 3 — Refactoring du frontend : mêmes mesures que la partie 1 sur la
# version refactorée, vérification que l'application compile (vite build),
# tableau avant/après et graphes de la page d'accueil.
# Résultats : qualite/resultats/partie3/
source "$(dirname "$0")/commun.sh"
verifier_installation
titre "Partie 3 — Refactoring du frontend"
[ -f "$RESULTATS/partie1/frontend/metriques.json" ] || "$QUALITE/partie1-audit-initial.sh"
OUT="$RESULTATS/partie3"
etape "Frontend refactoré"
audit_frontend "$FRONTEND" "$OUT/frontend-apres"
graphe "$FRONTEND" src/pages/participant/HomePage.jsx "$OUT/graphe-apres" "APRES - page d'accueil (frontend)" 2
cp -r "$RESULTATS/partie1/graphe-frontend" "$OUT/graphe-avant"
etape "Compilation (vite build) des deux versions"
for v in avant apres; do
  d="$FRONTEND"; [ "$v" = avant ] && d="$REFERENCE/frontend"
  if ( cd "$d" && "$FRONTEND/node_modules/.bin/vite" build --logLevel error > "$OUT/build-$v.log" 2>&1 ); then echo "OK" > "$OUT/build-$v.txt"; ok "compilation $v réussie"
  else echo "ECHEC" > "$OUT/build-$v.txt"; echo "   compilation $v en échec (voir build-$v.log)"; fi
done
etape "Captures d'écran de l'accueil (avant / après)"
node "$QUALITE/outils/captures.mjs" "$REFERENCE/frontend" "$OUT/captures-avant" 4181 || echo "   (captures impossibles : Chromium absent ?)"
node "$QUALITE/outils/captures.mjs" "$FRONTEND" "$OUT/captures-apres" 4182 || true
for c in accueil-ordinateur accueil-mobile; do
  if cmp -s "$OUT/captures-avant/$c.png" "$OUT/captures-apres/$c.png"; then ok "$c : rendu identique au pixel près"
  else echo "   $c : rendus différents (comparer les images)"; fi
done

etape "Comparaison"
node "$QUALITE/outils/comparer.js" "$RESULTATS/partie1/frontend/metriques.json" "$OUT/frontend-apres/metriques.json" \
  "$OUT/comparaison-frontend.md" "Frontend : avant / après refactoring" "$OUT/graphe-avant/modularite.json" "$OUT/graphe-apres/modularite.json"
ok "résultats dans qualite/resultats/partie3/"
