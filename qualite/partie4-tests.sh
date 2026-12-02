#!/usr/bin/env bash
# PARTIE 4 — Tests et non-régression : les MÊMES tests sont exécutés sur la
# version d'origine et sur la version refactorée.
#   Backend  : Jest + Supertest (API simulée, sans MongoDB)
#   Frontend : Vitest + React Testing Library, puis Playwright (navigateur réel)
# Résultats : qualite/resultats/partie4/
source "$(dirname "$0")/commun.sh"
verifier_installation
titre "Partie 4 — Tests et non-régression"
preparer_reference
OUT="$RESULTATS/partie4"
BACKEND_SUITES="tests/events.routes.test.js tests/auth.routes.test.js requests/qrCodeService.test.js requests/emailService.test.js"

for v in avant apres; do
  b="$BACKEND"; f="$FRONTEND"
  [ "$v" = avant ] && { b="$REFERENCE/qrevent-backend"; f="$REFERENCE/frontend"; }

  etape "Backend $v : Jest + Supertest"
  mkdir -p "$OUT/backend-$v"
  suites="$BACKEND_SUITES"; [ -d "$b/tests/unit" ] && suites="$suites tests/unit"
  ( cd "$b" && TEST_MONGODB_URI=mongodb://127.0.0.1:27017/qrevent-test SILENT_TESTS=true \
    "$BACKEND/node_modules/.bin/jest" $suites --coverage --coverageThreshold='{}' \
      --coverageReporters=json-summary --coverageReporters=html --coverageDirectory="$OUT/backend-$v/coverage" \
      --json --outputFile="$OUT/backend-$v/tests.json" > "$OUT/backend-$v/sortie.log" 2>&1 ) || true
  node "$QUALITE/outils/resume.js" "$OUT/backend-$v" "$b" controllers/events.js

  etape "Frontend $v : Vitest"
  mkdir -p "$OUT/frontend-$v"
  ( cd "$f" && "$FRONTEND/node_modules/.bin/vitest" run src --reporter=json --outputFile="$OUT/frontend-$v/tests.json" \
      --coverage.enabled --coverage.reportOnFailure --coverage.provider=v8 --coverage.reporter=json-summary --coverage.reporter=html \
      --coverage.include='src/**/*.{js,jsx}' --coverage.exclude='src/**/*.test.*' --coverage.exclude='src/tests/**' \
      --coverage.reportsDirectory="$OUT/frontend-$v/coverage" > "$OUT/frontend-$v/sortie.log" 2>&1 ) || true
  node "$QUALITE/outils/resume.js" "$OUT/frontend-$v" "$f" src/pages/participant/HomePage.jsx

  etape "Frontend $v : Playwright (navigateur Chromium)"
  mkdir -p "$OUT/e2e-$v"
  if ( cd "$f" && "$FRONTEND/node_modules/.bin/vite" build --logLevel error > /dev/null 2>&1 \
       && PW_JSON="$OUT/e2e-$v/resultats.json" "$FRONTEND/node_modules/.bin/playwright" test > "$OUT/e2e-$v/sortie.log" 2>&1 ); then
    ok "Playwright $v : tous les scénarios réussis"
  else echo "   Playwright $v : au moins un scénario en échec (voir e2e-$v/sortie.log)"; fi
done

etape "Synthèse"
node "$QUALITE/outils/synthese-tests.js" "$OUT" | tee "$OUT/synthese-tests.md"
