/**
 * Logique du paiement d'un billet (fournisseur par défaut : Notch Pay).
 *
 * Parcours :
 *  1. startCheckout  : le participant valide le formulaire → Payment PENDING → URL du guichet
 *  2. le participant paie (MTN MoMo, Orange Money ou carte) sur le guichet du fournisseur
 *  3. confirmPayment : appelé par le webhook du fournisseur ET par la page de retour ;
 *     interroge le fournisseur (source de vérité), puis émet le billet une seule fois.
 */
const crypto = require("crypto");
const Payment = require("../models/payment");
const Event = require("../models/event");
const User = require("../models/user");
const Inscription = require("../models/inscription");
const inscriptionService = require("./inscriptionService");
const { completeRegistration } = require("./registrationService");
const { getProvider } = require("./payments");
const { HttpError, badRequest, notFound, conflict } = require("../utils/httpError");
const logger = require("../utils/logger");
const access = require("./accessService");
const whatsapp = require("./whatsappPaymentService");

const CURRENCY = "XAF";
const REUSE_PENDING_MS = 30 * 60 * 1000; // un guichet ouvert il y a moins de 30 min est réutilisé
const MIN_CHECK_INTERVAL_MS = 4000; // le suivi n'interroge pas CinetPay plus d'une fois toutes les 4 s

/** Champs du formulaire conservés pour le billet (rien d'autre n'est stocké). */
const pickParticipationData = (body = {}) => ({
  fullName: String(body.fullName || "").slice(0, 120),
  email: String(body.email || "").slice(0, 160),
  profession: String(body.profession || "").slice(0, 120),
  gender: String(body.gender || "").slice(0, 20),
  phone: String(body.phone || "").slice(0, 30),
});

/** Identifiant unique lisible, sans caractères spéciaux (accepté par CinetPay). */
const newTransactionId = () => `QRE${Date.now()}${crypto.randomBytes(4).toString("hex").toUpperCase()}`;

const lastDayOf = (event) => {
  const start = new Date(event.startDate);
  const end = event.endDate ? new Date(event.endDate) : null;
  const last = end && end > start ? end : start;
  last.setHours(23, 59, 59, 999);
  return last;
};

/** Montant entier positif, multiple du pas exigé par le fournisseur (5 pour CinetPay, 1 pour Notch Pay). */
const isValidAmount = (amount, step = 1) => Number.isInteger(amount) && amount > 0 && amount % step === 0;

/**
 * Ouvre un paiement pour un billet.
 * @returns {Promise<{ transactionId: string, paymentUrl: string, amount: number, currency: string }>}
 */
const startCheckout = async ({ eventId, userId, body, notifyUrl, returnUrl, io }) => {
  const [event, user] = await Promise.all([Event.findById(eventId), User.findById(userId)]);
  if (!event) throw notFound("Événement introuvable.");
  if (!user) throw notFound("Utilisateur non trouvé.");

  const amount = Number(event.price);
  if (event.relayed) throw badRequest("Cet événement est relayé par QR-Event : les billets se prennent sur le site de l'organisateur.");
  access.assertNotHidden(event);
  if (!Number.isFinite(amount) || amount <= 0) throw badRequest("Cet événement est gratuit : inscrivez-vous directement.");
  if (lastDayOf(event) < new Date()) throw badRequest("Cet événement est terminé.");
  if (inscriptionService.isParticipant(event, user._id)) throw conflict("Vous avez déjà un billet pour cet événement.");

  // Mode par défaut : demande validée par l'organisateur après échange sur WhatsApp
  if (event.paymentMode !== "online") {
    return whatsapp.requestTicket({ event, user, participationData: pickParticipationData(body), io, inviteKey: body?.k });
  }

  const provider = getProvider();
  if (!isValidAmount(amount, provider.AMOUNT_STEP || 1)) {
    throw badRequest(`Le prix de cet événement est invalide${provider.AMOUNT_STEP > 1 ? ` (multiple de ${provider.AMOUNT_STEP} F requis)` : ""}.`);
  }
  // Événement privé (lien secret) et nombre de places
  await access.assertCanRegisterDirectly(event, user, body?.k);

  // Paiement déjà en cours pour ce billet : on renvoie le même guichet au lieu d'en créer un autre.
  const recent = await Payment.findOne({
    event: event._id,
    user: user._id,
    status: "PENDING",
    amount,
    createdAt: { $gte: new Date(Date.now() - REUSE_PENDING_MS) },
  }).sort({ createdAt: -1 });
  if (recent?.paymentUrl) {
    return { transactionId: recent.transactionId, paymentUrl: recent.paymentUrl, amount, currency: CURRENCY };
  }

  if (!provider.isConfigured()) {
    throw new HttpError(503, "Le paiement en ligne n'est pas encore activé. Réessayez plus tard.");
  }

  const participationData = pickParticipationData(body);
  const transactionId = newTransactionId();
  const payment = await new Payment({
    transactionId,
    provider: provider.name,
    event: event._id,
    user: user._id,
    amount,
    currency: CURRENCY,
    participationData,
  }).save();

  try {
    const [firstName, ...rest] = (participationData.fullName || user.nom || "").split(" ");
    const { paymentUrl, providerRef } = await provider.createPayment({
      transactionId,
      amount,
      currency: CURRENCY,
      title: event.name,
      description: `Billet ${event.name}`,
      notifyUrl,
      returnUrl,
      customer: {
        id: String(user._id),
        name: firstName || "Client",
        surname: rest.join(" ") || firstName || "Client",
        email: participationData.email || user.email,
        phone: participationData.phone || user.phone,
      },
    });
    payment.paymentUrl = paymentUrl;
    if (providerRef) payment.providerRef = providerRef;
    await payment.save();
    return { transactionId, paymentUrl, amount, currency: CURRENCY };
  } catch (err) {
    payment.status = "CANCELLED";
    payment.providerMessage = err.message;
    await payment.save();
    logger.error("Initialisation du paiement impossible :", err.message);
    throw new HttpError(err.status || 502, "Le service de paiement ne répond pas. Réessayez dans un instant.");
  }
};

/**
 * Vérifie le paiement chez le fournisseur et, s'il est accepté, émet le billet (une seule fois).
 * Sans effet si le billet est déjà émis. Peut être appelé plusieurs fois sans risque.
 * @returns {Promise<object|null>} le paiement à jour
 */
const confirmPayment = async (transactionId, io) => {
  let payment = await Payment.findOne({ transactionId });
  if (!payment) return null;
  if (payment.ticketIssued || payment.status === "REFUSED" || payment.status === "CANCELLED") return payment;
  // Demande WhatsApp : seule la validation de l'organisateur émet le billet (whatsappPaymentService.decide)
  if (payment.provider === whatsapp.PROVIDER) return payment;

  const provider = getProvider(payment.provider);
  const result = await provider.checkPayment(transactionId, { providerRef: payment.providerRef });
  payment.lastCheckAt = new Date();
  payment.providerMessage = result.message;
  if (result.method) payment.paymentMethod = result.method;

  if (result.status === "REFUSED") {
    payment.status = "REFUSED";
    await payment.save();
    return payment;
  }
  if (result.status !== "ACCEPTED") {
    await payment.save();
    return payment;
  }

  // Contrôle anti-fraude : le montant encaissé doit correspondre au prix enregistré.
  const sameAmount = result.amount === undefined || Number(result.amount) >= payment.amount;
  const sameCurrency = !result.currency || result.currency === payment.currency;
  if (!sameAmount || !sameCurrency) {
    payment.status = "REFUSED";
    payment.providerMessage = `Montant reçu incohérent (${result.amount} ${result.currency}).`;
    await payment.save();
    logger.error(`Paiement ${transactionId} : montant incohérent`, result);
    return payment;
  }
  await payment.save();

  // Verrou atomique : un seul appel émet le billet.
  const claimed = await Payment.findOneAndUpdate(
    { _id: payment._id, ticketIssued: false, issuing: { $ne: true } },
    { $set: { issuing: true, status: "ACCEPTED", paidAt: payment.paidAt || new Date() } },
    { new: true }
  );
  if (!claimed) return Payment.findById(payment._id);

  try {
    const [event, participant] = await Promise.all([Event.findById(claimed.event), User.findById(claimed.user)]);
    if (!event || !participant) throw new Error("Événement ou participant introuvable");
    if (!inscriptionService.isParticipant(event, participant._id)) {
      await completeRegistration(io, { event, participant, formData: claimed.participationData, forceQr: true });
    }
    payment = await Payment.findByIdAndUpdate(claimed._id, { $set: { ticketIssued: true, issuing: false } }, { new: true });
    logger.info(`Paiement ${transactionId} accepté : billet émis.`);
    return payment;
  } catch (err) {
    // Le paiement est encaissé : on libère le verrou pour qu'un prochain appel réessaie l'émission.
    await Payment.findByIdAndUpdate(claimed._id, { $set: { issuing: false } });
    logger.error(`Paiement ${transactionId} accepté mais billet non émis :`, err.message);
    throw err;
  }
};

/**
 * Statut d'un paiement pour son acheteur (page de retour). Relance la vérification
 * si le paiement est encore en attente.
 */
const getPaymentStatus = async ({ transactionId, userId, io }) => {
  let payment = await Payment.findOne({ transactionId });
  if (!payment || payment.user.toString() !== String(userId)) throw notFound("Paiement introuvable.");

  const stale = !payment.lastCheckAt || Date.now() - new Date(payment.lastCheckAt).getTime() > MIN_CHECK_INTERVAL_MS;
  const automatic = payment.provider !== whatsapp.PROVIDER;
  const unsettled = payment.status === "PENDING" || (payment.status === "ACCEPTED" && !payment.ticketIssued);
  if (automatic && stale && unsettled) {
    try {
      payment = (await confirmPayment(transactionId, io)) || payment;
    } catch (err) {
      logger.warn("Vérification du paiement reportée :", err.message);
    }
  }

  let qrCode = null;
  if (payment.ticketIssued) {
    const inscription = await Inscription.findOne({ event: payment.event, participant: payment.user }).select("qrCodeImage").lean();
    qrCode = inscription?.qrCodeImage || null;
  }
  const event = await Event.findById(payment.event)
    .select("name startDate endDate time endTime city neighborhood format imageUrl ticketImageUrl ticketColor ticketNote")
    .lean();

  return {
    transactionId: payment.transactionId,
    provider: payment.provider,
    ...(await whatsapp.statusExtras(payment, event)),
    status: payment.status,
    ticketIssued: payment.ticketIssued,
    amount: payment.amount,
    currency: payment.currency,
    paymentMethod: payment.paymentMethod,
    eventId: String(payment.event),
    eventName: event?.name,
    event: event ? { ...event, id: String(event._id), _id: undefined } : null,
    qrCode,
  };
};

/** Recettes d'un événement (organisateur / administrateur). */
const getEventRevenue = async (eventId) => {
  const paid = await Payment.find({ event: eventId, status: "ACCEPTED" }).select("amount provider").lean();
  const sum = (list) => list.reduce((total, p) => total + (p.amount || 0), 0);
  const viaWhatsapp = paid.filter((p) => p.provider === whatsapp.PROVIDER);
  const online = paid.filter((p) => p.provider !== whatsapp.PROVIDER);
  return {
    ticketsSold: paid.length,
    total: sum(paid),
    currency: CURRENCY,
    // Payé directement à l'organisateur (WhatsApp) / encaissé en ligne
    byMode: { whatsapp: { tickets: viaWhatsapp.length, total: sum(viaWhatsapp) }, online: { tickets: online.length, total: sum(online) } },
  };
};

/**
 * Retrouve le paiement concerné par un webhook à partir des références qu'il contient
 * (notre référence QRE… ou l'identifiant du fournisseur), puis le confirme.
 */
const confirmFromReferences = async (references, io) => {
  const refs = (references || []).filter(Boolean).map(String);
  if (!refs.length) return null;
  const payment = await Payment.findOne({ $or: [{ transactionId: { $in: refs } }, { providerRef: { $in: refs } }] });
  if (!payment) return null;
  return confirmPayment(payment.transactionId, io);
};

module.exports = { startCheckout, confirmPayment, confirmFromReferences, getPaymentStatus, getEventRevenue, isValidAmount, pickParticipationData };
