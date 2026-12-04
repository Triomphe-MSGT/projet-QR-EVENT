const express = require("express");
const paymentsController = require("../controllers/payments");
const { userExtractor } = require("../utils/middleware");

const router = express.Router();

// CinetPay (option) envoie la notification en formulaire (x-www-form-urlencoded)
router.get("/notify", paymentsController.notify);
router.post("/notify", express.urlencoded({ extended: false }), paymentsController.notify);

// Notch Pay (fournisseur par défaut) : webhook signé
router.post("/webhook/notchpay", paymentsController.notchpayWebhook);

router.get("/options", paymentsController.options);
router.get("/mine", userExtractor, paymentsController.mine);
router.post("/checkout/:eventId", userExtractor, paymentsController.checkout);
router.get("/event/:eventId/revenue", userExtractor, paymentsController.revenue);
router.get("/event/:eventId/requests", userExtractor, paymentsController.eventRequests);
router.post("/:transactionId/decision", userExtractor, paymentsController.decision);
router.post("/:transactionId/cancel", userExtractor, paymentsController.cancel);
router.get("/:transactionId", userExtractor, paymentsController.status);

module.exports = router;
