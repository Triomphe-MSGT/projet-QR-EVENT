const express = require("express");
const trust = require("../services/trustService");
const { userExtractor, authorize } = require("../utils/middleware");
const { rateLimit } = require("../utils/rateLimit");

const router = express.Router();
const member = [userExtractor, authorize(["Participant", "visiteur", "Organisateur", "Administrateur"])];
const admin = [userExtractor, authorize(["Administrateur"])];
const limit = (name, max) => rateLimit({ name, windowMs: 60 * 60 * 1000, max });

// Devenir organisateur
router.get("/me", ...member, async (req, res) => res.json(await trust.myVerification(req.user.id)));
router.post("/me", limit("organizer-check", 10), ...member, async (req, res) =>
  res.status(201).json(await trust.requestVerification(req.user.id, req.body))
);

router.post("/me/confirm", limit("organizer-confirm", 20), ...member, async (req, res) =>
  res.json(await trust.confirmEmail(req.user.id, req.body?.code, req.app.get("io")))
);
router.post("/me/resend", limit("organizer-resend", 10), ...member, async (req, res) => res.json(await trust.resendConfirmation(req.user.id)));

// Utilisateur connecté : signaler un événement
router.post("/report/:eventId", limit("report", 10), ...member, async (req, res) =>
  res.status(201).json(await trust.reportEvent(req.params.eventId, req.user, req.body, req.app.get("io")))
);

// Administrateur
router.get("/admin", ...admin, async (req, res) => res.json(await trust.adminOverview()));
router.post("/admin/application/:userId", ...admin, async (req, res) =>
  res.json(await trust.decideApplication(req.params.userId, req.body || {}, req.user, req.app.get("io")))
);
router.post("/admin/badge/:userId", ...admin, async (req, res) =>
  res.json(await trust.setVerified(req.params.userId, req.body?.verified, req.user, req.app.get("io")))
);
router.post("/admin/suspension/:userId", ...admin, async (req, res) =>
  res.json(await trust.setSuspended(req.params.userId, req.body?.suspended, req.user))
);
router.post("/admin/reports/:eventId", ...admin, async (req, res) => res.json(await trust.resolveReports(req.params.eventId, req.body?.action)));

module.exports = router;
