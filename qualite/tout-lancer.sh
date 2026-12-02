#!/usr/bin/env bash
# Enchaîne toutes les parties dans l'ordre du rapport.
# Usage : ./qualite/tout-lancer.sh            (installe puis mesure tout)
#         ./qualite/tout-lancer.sh --sans-installation
source "$(dirname "$0")/commun.sh"
[ "${1:-}" = "--sans-installation" ] || "$QUALITE/00-installer.sh"
rm -rf "$RESULTATS"
"$QUALITE/partie1-audit-initial.sh"
"$QUALITE/partie2-refactoring-backend.sh"
"$QUALITE/partie3-refactoring-frontend.sh"
"$QUALITE/partie4-tests.sh"
"$QUALITE/partie5-integration-continue.sh" || true
"$QUALITE/partie6-bilan.sh"
titre "Terminé : résultats dans qualite/resultats/ (bilan.md)"
