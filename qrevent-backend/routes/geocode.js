const express = require("express");
const axios = require("axios");
const config = require("../utils/config");
const { rateLimit } = require("../utils/rateLimit");
const logger = require("../utils/logger");

const router = express.Router();

// Le serveur sert d'intermédiaire pour garder la clé secrète : limité par adresse IP
// pour qu'on ne puisse pas vider le quota du fournisseur.
router.get("/", rateLimit({ name: "geocode", windowMs: 60 * 1000, max: 60 }), async (req, res) => {
  const q = typeof req.query.q === "string" ? req.query.q.trim() : "";
  if (!q || q.length > 200) return res.status(400).json({ error: "Adresse manquante ou trop longue." });
  if (!config.GEOAPIFY_KEY) return res.status(503).json({ error: "Carte indisponible pour le moment." });

  try {
    const response = await axios.get("https://api.geoapify.com/v1/geocode/search", {
      params: { text: q, apiKey: config.GEOAPIFY_KEY },
      timeout: 5000, // Timeout de 5 secondes
    });
    res.json(response.data.features);
  } catch (error) {
    // Ni l'adresse cherchée ni la clé ne sont écrites dans les journaux
    logger.error("Erreur proxy /geocode :", { message: error.message, code: error.code, status: error.response?.status });
    res.status(error.response?.status || 500).json({ error: "Erreur lors de la récupération des données de géolocalisation." });
  }
});

module.exports = router;
