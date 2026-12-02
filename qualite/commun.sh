#!/usr/bin/env bash
# Variables et fonctions partagées par les scripts de chaque partie.
set -euo pipefail
QUALITE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO="$(cd "$QUALITE/.." && pwd)"
BACKEND="$REPO/qrevent-backend"
FRONTEND="$REPO/frontend"
RESULTATS="${RESULTATS:-$QUALITE/resultats}"
REFERENCE="$QUALITE/.reference"          # copie de la version d'origine (branche baseline-ref)
BRANCHE_REFERENCE="${BRANCHE_REFERENCE:-baseline-ref}"
export PLAYWRIGHT_BROWSERS_PATH="${PLAYWRIGHT_BROWSERS_PATH:-}"
[ -z "$PLAYWRIGHT_BROWSERS_PATH" ] && unset PLAYWRIGHT_BROWSERS_PATH

BACKEND_SOURCES="app.js index.js controllers routes services utils models socket templates"

titre() { printf '\n\033[1m=== %s ===\033[0m\n' "$*"; }
etape() { printf '\033[1;34m-> %s\033[0m\n' "$*"; }
ok()    { printf '\033[0;32m   ok : %s\033[0m\n' "$*"; }

presents() { # liste des éléments existants parmi $2... dans le dossier $1
  local d="$1"; shift; local l=""
  for s in "$@"; do [ -e "$d/$s" ] && l="$l $s"; done; echo "$l"
}

verifier_installation() {
  [ -x "$BACKEND/node_modules/.bin/jest" ] && [ -x "$FRONTEND/node_modules/.bin/vitest" ] || {
    echo "Dépendances absentes : lancez d'abord qualite/00-installer.sh" >&2; exit 1; }
}

# Extrait la version d'origine dans qualite/.reference et y ajoute les tests de
# caractérisation (écrits avant le refactoring) pour comparer sur les mêmes scénarios.
preparer_reference() {
  if [ ! -d "$REFERENCE/.git" ] && [ ! -f "$REFERENCE/.git" ]; then
    etape "Extraction de la version d'origine ($BRANCHE_REFERENCE) dans qualite/.reference"
    git -C "$REPO" worktree prune
    git -C "$REPO" worktree add --force --detach "$REFERENCE" "$BRANCHE_REFERENCE" > /dev/null
  fi
  ln -sfn "$BACKEND/node_modules" "$REFERENCE/qrevent-backend/node_modules"
  ln -sfn "$FRONTEND/node_modules" "$REFERENCE/frontend/node_modules"
  mkdir -p "$REFERENCE/qrevent-backend/tests/helpers" "$REFERENCE/frontend/src/tests" "$REFERENCE/frontend/e2e"
  cp "$BACKEND/tests/events.routes.test.js" "$BACKEND/tests/auth.routes.test.js" "$REFERENCE/qrevent-backend/tests/"
  cp "$BACKEND/tests/helpers/mockModels.js" "$REFERENCE/qrevent-backend/tests/helpers/"
  cp "$FRONTEND/src/tests/setup.js" "$REFERENCE/frontend/src/tests/"
  cp "$FRONTEND/src/pages/participant/HomePage.test.jsx" "$REFERENCE/frontend/src/pages/participant/"
  cp "$FRONTEND/src/pages/organizer/ScanQrPage.test.jsx" "$REFERENCE/frontend/src/pages/organizer/"
  cp "$FRONTEND"/e2e/*.js "$REFERENCE/frontend/e2e/"
  cp "$FRONTEND/playwright.config.js" "$REFERENCE/frontend/"
  ok "version d'origine prête"
}

# Audit statique du backend : $1 = dossier backend, $2 = dossier de sortie
audit_backend() {
  local cible="$1" sortie="$2"; mkdir -p "$sortie"
  local fichiers; fichiers="$(presents "$cible" $BACKEND_SOURCES)"
  ( cd "$cible"
    "$BACKEND/node_modules/.bin/eslint" -c "$BACKEND/qualite/eslint.audit.js" --no-config-lookup -f json $fichiers > "$sortie/eslint.json" || true
    "$BACKEND/node_modules/.bin/eslint" -c "$BACKEND/qualite/eslint.complexite.js" --no-config-lookup -f json $fichiers > "$sortie/complexite.json" || true
    rm -rf "$sortie/jscpd"
    "$BACKEND/node_modules/.bin/jscpd" --min-tokens 50 --reporters json,html --output "$sortie/jscpd" --silent $fichiers > /dev/null )
  node "$QUALITE/outils/resume.js" "$sortie" "$cible" controllers/events.js
}

# Audit statique du frontend : $1 = dossier frontend, $2 = dossier de sortie
audit_frontend() {
  local cible="$1" sortie="$2"; mkdir -p "$sortie"
  ( cd "$cible"
    "$FRONTEND/node_modules/.bin/eslint" -c "$QUALITE/config/eslint.frontend.audit.mjs" --no-config-lookup -f json src > "$sortie/eslint.json" || true
    "$FRONTEND/node_modules/.bin/eslint" -c "$QUALITE/config/eslint.frontend.complexite.mjs" --no-config-lookup -f json src > "$sortie/complexite.json" || true
    rm -rf "$sortie/jscpd"
    "$FRONTEND/node_modules/.bin/jscpd" --min-tokens 50 --reporters json,html --output "$sortie/jscpd" --silent --ignore "**/*.test.*,**/tests/**" src > /dev/null )
  node "$QUALITE/outils/resume.js" "$sortie" "$cible" src/pages/participant/HomePage.jsx
}

# Graphe de dépendances : $1 racine, $2 fichier de départ, $3 sortie, $4 titre, $5 profondeur (facultatif)
graphe() {
  node "$QUALITE/outils/dependances.js" "$1" "$2" "$3" "$4" "${5:-}"
  if command -v dot > /dev/null; then dot -Tpng -Gdpi=110 "$3/dependances.dot" -o "$3/dependances.png"; ok "image $3/dependances.png"
  else echo "   (Graphviz absent : seul le fichier .dot est produit ; installez graphviz pour l'image)"; fi
}
