const express = require("express");
const relayController = require("../controllers/relay");
const { userExtractor, authorize } = require("../utils/middleware");

const router = express.Router();
const admin = [userExtractor, authorize(["Administrateur"])];

// Administrateur : trouver, vérifier et publier des événements relayés
router.get("/admin/status", ...admin, relayController.adminStatus);
router.post("/admin/discover", ...admin, relayController.adminDiscover);
router.post("/admin/extract-text", ...admin, relayController.adminExtractText);
router.post("/admin/review", ...admin, relayController.adminReview);
router.post("/admin/publish", ...admin, relayController.adminPublish);

// Organisateur d'un événement relayé (lien reçu par e-mail)
router.get("/:token", relayController.tokenInfo);
router.post("/:token", relayController.tokenAction);

module.exports = router;
