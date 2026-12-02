#!/usr/bin/env bash
# Enchaîne toutes les étapes : installation, puis comparaison avant/après
# (qui lance l'audit statique et les tests sur chaque version).
source "$(dirname "$0")/commun.sh"
"$QUALITE_DIR/01-installer.sh"
"$QUALITE_DIR/04-comparer.sh" "${1:-baseline-ref}"
etape "Terminé — voir $RAPPORTS_DIR/comparaison.md"
