const express = require("express");
const invitationsController = require("../controllers/invitations");
const { userExtractor } = require("../utils/middleware");

// Page d'invitation personnelle (/i/:token) : aucun compte requis.
// Si l'invité est connecté, l'invitation est rattachée à son compte (onglet « Billets »).
const router = express.Router();

router.get("/:token", userExtractor, invitationsController.viewInvitation);
router.post("/:token/respond", userExtractor, invitationsController.respondInvitation);
router.get("/:token/join", invitationsController.joinFromInvitation);

module.exports = router;
