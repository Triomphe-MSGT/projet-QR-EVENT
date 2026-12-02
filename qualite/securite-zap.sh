#!/usr/bin/env bash
# SECTION 3.6 — Analyse de sécurité dynamique avec OWASP ZAP (scan « baseline », passif).
# À lancer UNIQUEMENT sur une instance de test que vous contrôlez, jamais sur la
# production ni sur un service tiers sans autorisation.
# Prérequis : Docker. Par défaut, le script construit le frontend et le sert en local.
# Usage : ./qualite/securite-zap.sh                      (frontend local, port 4173)
#         ./qualite/securite-zap.sh http://localhost:3001 (backend de test lancé par vos soins)
# Résultats : qualite/resultats/securite/rapport-zap.html et alertes.json
source "$(dirname "$0")/commun.sh"
titre "Section 3.6 — Analyse de sécurité (OWASP ZAP)"
command -v docker > /dev/null || { echo "Docker est requis pour lancer OWASP ZAP."; exit 1; }
OUT="$RESULTATS/securite"; mkdir -p "$OUT"; chmod 777 "$OUT"
CIBLE="${1:-}"
if [ -z "$CIBLE" ]; then
  etape "Construction et démarrage du frontend de test"
  ( cd "$FRONTEND" && npx vite build --logLevel error && (npx vite preview --host 0.0.0.0 --port 4173 --strictPort > "$OUT/preview.log" 2>&1 &) )
  sleep 5
  CIBLE="http://host.docker.internal:4173"
fi
etape "Scan ZAP baseline de $CIBLE"
docker run --rm --add-host=host.docker.internal:host-gateway -v "$OUT":/zap/wrk:rw -t ghcr.io/zaproxy/zaproxy:stable \
  zap-baseline.py -t "$CIBLE" -r rapport-zap.html -J alertes.json -I || true
pkill -f "vite preview --host 0.0.0.0 --port 4173" 2>/dev/null || true
ok "rapport : qualite/resultats/securite/rapport-zap.html (examiner chaque alerte avant de conclure)"
