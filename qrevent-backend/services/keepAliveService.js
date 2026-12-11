/**
 * Anti-mise en veille : l'offre gratuite de Render endort le serveur après 15 min sans
 * requête venue d'Internet. Il appelle donc sa propre adresse publique toutes les 10 min.
 * RENDER_EXTERNAL_URL est fournie par Render ; KEEP_ALIVE=false désactive.
 * Ne peut pas réveiller un serveur déjà endormi : prévoir aussi un moniteur externe (voir DEPLOIEMENT.md).
 */
const axios = require("axios");
const logger = require("../utils/logger");

const INTERVAL_MS = 10 * 60 * 1000;

const startKeepAlive = () => {
  const base = process.env.RENDER_EXTERNAL_URL;
  if (!base || process.env.KEEP_ALIVE === "false" || process.env.NODE_ENV === "test") return null;
  const url = `${base.replace(/\/+$/, "")}/api/health`;
  const timer = setInterval(() => {
    axios.get(url, { timeout: 30000 }).catch((err) => logger.error("Ping anti-veille :", err.message));
  }, INTERVAL_MS);
  timer.unref?.();
  return timer;
};

module.exports = { startKeepAlive };
