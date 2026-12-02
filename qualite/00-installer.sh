#!/usr/bin/env bash
# ÉTAPE 0 — Installation : dépendances du backend et du frontend, navigateur Playwright.
# Prérequis : Node.js 18 ou plus, Git. Facultatif : Graphviz (images des graphes).
source "$(dirname "$0")/commun.sh"
titre "Installation"
node -e 'if(+process.versions.node.split(".")[0]<18){console.error("Node.js >= 18 requis");process.exit(1)}'
ok "Node.js $(node -v)"
etape "Backend (npm ci)"
( cd "$BACKEND" && PUPPETEER_SKIP_DOWNLOAD=1 npm ci --no-audit --no-fund --loglevel=error )
etape "Frontend (npm ci)"
( cd "$FRONTEND" && npm ci --no-audit --no-fund --loglevel=error )
etape "Navigateur Chromium pour Playwright"
( cd "$FRONTEND" && npx playwright install chromium > /dev/null 2>&1 || echo "   (installation de Chromium impossible : les tests Playwright seront ignorés)" )
command -v dot > /dev/null && ok "Graphviz présent" || echo "   Graphviz absent (facultatif) : sudo apt install graphviz  /  brew install graphviz"
ok "installation terminée"
