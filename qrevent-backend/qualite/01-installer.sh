#!/usr/bin/env bash
# ÉTAPE 1 — Installation : vérifie Node.js et installe les dépendances du backend
# (dont les outils d'analyse : ESLint, eslint-plugin-sonarjs, jscpd, Jest, Supertest).
source "$(dirname "$0")/commun.sh"

etape "Vérification de Node.js"
node -e 'const [maj]=process.versions.node.split(".");if(+maj<18){console.error("Node.js >= 18 requis");process.exit(1)}'
ok "Node.js $(node -v)"

etape "Installation des dépendances du backend (npm ci)"
cd "$BACKEND_DIR"
PUPPETEER_SKIP_DOWNLOAD=1 npm ci --no-audit --no-fund
ok "Dépendances installées"
