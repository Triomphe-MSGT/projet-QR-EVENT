// Contrôleur HTTP des paiements de billets (Mobile Money / carte, Notch Pay par défaut).
const mongoose = require("mongoose");
const Event = require("../models/event");
const paymentService = require("../services/paymentService");
const { badRequest, unauthorized, forbidden, notFound } = require("../utils/httpError");
const logger = require("../utils/logger");
const { getProvider } = require("../services/payments");
const whatsapp = require("../services/whatsappPaymentService");

const requireAuthUser = (req) => {
  if (!req.user || !req.user.id) throw unauthorized();
  return req.user;
};

/**
 * Adresses publiques utilisées par CinetPay :
 *  - notify : appelée par les serveurs CinetPay (doit être joignable depuis Internet)
 *  - return : page où revient l'acheteur après paiement
 * PUBLIC_URL / FRONTEND_URL priment ; sinon on déduit l'adresse de la requête.
 */
const publicUrls = (req) => {
  const base = (process.env.PUBLIC_URL || `${req.protocol}://${req.get("host")}`).replace(/\/+$/, "");
  const front = (process.env.FRONTEND_URL || base).replace(/\/+$/, "");
  return { notifyUrl: `${base}/api/payments/notify`, returnUrl: `${front}/paiement/retour` };
};

/** POST /api/payments/checkout/:eventId — ouvre le guichet de paiement. */
const checkout = async (req, res) => {
  const user = requireAuthUser(req);
  const { eventId } = req.params;
  if (!mongoose.Types.ObjectId.isValid(eventId)) throw badRequest("ID d'événement invalide.");

  const result = await paymentService.startCheckout({
    eventId,
    userId: user.id,
    body: req.body,
    ...publicUrls(req),
    io: req.app.get("io"),
  });
  res.status(201).json(result);
};

/**
 * GET|POST /api/payments/notify — notification CinetPay.
 * CinetPay ne transmet pas le statut : on le vérifie nous-mêmes auprès de CinetPay.
 * Toujours répondre 200 (CinetPay rappelle sinon) ; la requête GET sert de test de disponibilité.
 */
const notify = async (req, res) => {
  if (req.method === "GET") return res.status(200).send("OK");

  const transactionId = req.body?.cpm_trans_id;
  const siteId = req.body?.cpm_site_id;
  if (!transactionId) return res.status(200).send("OK");
  if (process.env.CINETPAY_SITE_ID && siteId && String(siteId) !== String(process.env.CINETPAY_SITE_ID)) {
    logger.warn("Notification de paiement ignorée : site_id inattendu.");
    return res.status(200).send("OK");
  }

  try {
    await paymentService.confirmPayment(String(transactionId), req.app.get("io"));
  } catch (err) {
    // On répond quand même 200 : la page de retour et les notifications suivantes réessaieront.
    logger.error("Traitement de la notification de paiement :", err.message);
  }
  return res.status(200).send("OK");
};

/**
 * POST /api/payments/webhook/notchpay — webhook Notch Pay.
 * La signature (X-Notch-Signature, HMAC-SHA256 du corps brut) est vérifiée ; le statut
 * est de toute façon revérifié auprès de Notch Pay avant d'émettre un billet.
 */
const notchpayWebhook = async (req, res) => {
  const notchpay = getProvider("notchpay");
  if (!notchpay.verifyWebhook(req.rawBody, req.get("x-notch-signature"))) {
    logger.warn("Webhook Notch Pay refusé : signature invalide ou secret non configuré.");
    return res.status(401).json({ error: "Signature invalide" });
  }
  try {
    await paymentService.confirmFromReferences(notchpay.referencesFromWebhook(req.body), req.app.get("io"));
  } catch (err) {
    logger.error("Traitement du webhook Notch Pay :", err.message);
  }
  return res.status(200).json({ status: "received" });
};

/** GET /api/payments/:transactionId — suivi du paiement par l'acheteur. */
const status = async (req, res) => {
  const user = requireAuthUser(req);
  const transactionId = String(req.params.transactionId || "");
  if (!/^[A-Z0-9]{6,64}$/i.test(transactionId)) throw badRequest("Référence de paiement invalide.");
  const result = await paymentService.getPaymentStatus({ transactionId, userId: user.id, io: req.app.get("io") });
  res.json(result);
};

/** GET /api/payments/event/:eventId/revenue — recettes (organisateur de l'événement ou admin). */
const revenue = async (req, res) => {
  const user = requireAuthUser(req);
  const { eventId } = req.params;
  if (!mongoose.Types.ObjectId.isValid(eventId)) throw badRequest("ID d'événement invalide.");
  const event = await Event.findById(eventId).select("organizer").lean();
  if (!event) throw notFound("Événement introuvable.");
  const isOwner = event.organizer?.toString() === String(user.id);
  if (!isOwner && user.role !== "Administrateur") throw forbidden();
  res.json(await paymentService.getEventRevenue(eventId));
};

const validTransactionId = (value) => {
  const transactionId = String(value || "");
  if (!/^[A-Z0-9]{6,64}$/i.test(transactionId)) throw badRequest("Référence de paiement invalide.");
  return transactionId;
};

/** GET /api/payments/options — modes de paiement disponibles (formulaire de création). */
const options = async (req, res) => {
  let online = false;
  try {
    online = getProvider().isConfigured();
  } catch {
    online = false;
  }
  res.json({ whatsapp: true, online });
};

/** GET /api/payments/mine — mes demandes de billet en attente ou refusées. */
const mine = async (req, res) => {
  const user = requireAuthUser(req);
  res.json(await whatsapp.listForBuyer({ userId: user.id }));
};

/** GET /api/payments/event/:eventId/requests — demandes WhatsApp d'un événement (organisateur). */
const eventRequests = async (req, res) => {
  const user = requireAuthUser(req);
  const { eventId } = req.params;
  if (!mongoose.Types.ObjectId.isValid(eventId)) throw badRequest("ID d'événement invalide.");
  res.json(await whatsapp.listForEvent({ eventId, user }));
};

/** POST /api/payments/:transactionId/decision — { action: "approve" | "refuse", note } (organisateur). */
const decision = async (req, res) => {
  const user = requireAuthUser(req);
  const payment = await whatsapp.decide({
    transactionId: validTransactionId(req.params.transactionId),
    user,
    action: req.body?.action,
    note: req.body?.note,
    io: req.app.get("io"),
  });
  res.json({ transactionId: payment.transactionId, status: payment.status, ticketIssued: payment.ticketIssued });
};

/** POST /api/payments/:transactionId/cancel — l'acheteur retire sa demande. */
const cancel = async (req, res) => {
  const user = requireAuthUser(req);
  const payment = await whatsapp.cancelByBuyer({ transactionId: validTransactionId(req.params.transactionId), userId: user.id });
  res.json({ transactionId: payment.transactionId, status: payment.status });
};

module.exports = { checkout, notify, notchpayWebhook, status, revenue, options, mine, eventRequests, decision, cancel };
