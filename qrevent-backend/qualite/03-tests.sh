#!/usr/bin/env bash
# ÉTAPE 3 — Tests et couverture : tests unitaires (Jest) et tests d'API (Supertest).
# Ne nécessite pas MongoDB (les modèles sont simulés dans ces suites).
# Usage : 03-tests.sh [dossier_backend_cible] [dossier_sortie]
source "$(dirname "$0")/commun.sh"
verifier_outils
CIBLE="$(cd "${1:-$BACKEND_DIR}" && pwd)"
SORTIE="$(mkdir -p "${2:-$RAPPORTS_DIR/actuel}" && cd "${2:-$RAPPORTS_DIR/actuel}" && pwd)"
cd "$CIBLE"

SUITES="tests/events.routes.test.js tests/auth.routes.test.js requests/qrCodeService.test.js requests/emailService.test.js"
[ -d tests/unit ] && SUITES="$SUITES tests/unit"

etape "Exécution des tests : $SUITES"
TEST_MONGODB_URI="${TEST_MONGODB_URI:-mongodb://127.0.0.1:27017/qrevent-test}" SILENT_TESTS=true \
"$BIN/jest" $SUITES --coverage --coverageThreshold='{}' \
  --coverageReporters=json-summary --coverageReporters=html --coverageReporters=text-summary \
  --coverageDirectory="$SORTIE/coverage" \
  --json --outputFile="$SORTIE/jest.json" 2>&1 | grep -E "Tests:|Suites:|Lines|✕" || true
ok "jest.json et coverage/ (rapport HTML : coverage/index.html)"
