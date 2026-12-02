#!/usr/bin/env bash
# Variables et fonctions partagées par les scripts qualité.
set -euo pipefail
QUALITE_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BACKEND_DIR="$(cd "$QUALITE_DIR/.." && pwd)"
REPO_DIR="$(cd "$BACKEND_DIR/.." && pwd)"
BIN="$BACKEND_DIR/node_modules/.bin"
RAPPORTS_DIR="${RAPPORTS_DIR:-$QUALITE_DIR/rapports}"
SOURCES="app.js index.js controllers routes services utils models socket templates"

etape() { printf '\n\033[1;34m==> %s\033[0m\n' "$*"; }
ok()    { printf '\033[0;32m✔ %s\033[0m\n' "$*"; }

# Liste des dossiers/fichiers sources présents dans le backend ciblé
sources_presentes() {
  local cible="$1" liste=""
  for s in $SOURCES; do [ -e "$cible/$s" ] && liste="$liste $s"; done
  echo "$liste"
}

verifier_outils() {
  [ -x "$BIN/eslint" ] && [ -x "$BIN/jest" ] && [ -x "$BIN/jscpd" ] || {
    echo "Outils manquants : lancez d'abord qualite/01-installer.sh" >&2; exit 1; }
}
