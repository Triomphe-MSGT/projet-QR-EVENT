/**
 * Paiement validé par l'organisateur, via WhatsApp (mode par défaut des événements payants).
 *
 * Parcours :
 *  1. requestTicket : l'acheteur remplit le formulaire → demande en attente (Payment PENDING,
 *     provider "whatsapp") → l'organisateur est prévenu (notification + e-mail) et l'acheteur
 *     reçoit un lien WhatsApp vers l'organisateur, avec un message déjà rédigé.
 *  2. Ils se mettent d'accord sur WhatsApp ; l'acheteur paie directement l'organisateur.
 *  3. decide : l'organisateur valide (« payé ») → billet émis ; ou refuse (avec un motif).
 * Une demande en attente ne bloque pas de place : les places sont vérifiées à la validation.
 */
const crypto = require("crypto");
const Payment = require("../models/payment");
const Event = require("../models/event");
const User = require("../models/user");
const inscriptionService = require("./inscriptionService");
const { completeRegistration } = require("./registrationService");
const { notifyUser, runInBackground } = require("./notificationService");
const { sendEmail } = require("./emailService");
const { buildSimpleEmail } = require("../templates/simpleEmail");
const { HttpError, badRequest, notFound, conflict, forbidden } = require("../utils/httpError");
const { normalizePhone } = require("../utils/contact");
const { siteUrl } = require("../utils/publicUrl");
const access = require("./accessService");
const logger = require("../utils/logger");

const PROVIDER = "whatsapp";
const CURRENCY = "XAF";
const CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"; // sans 0/O, 1/I/L

const newReference = () => {
  const bytes = crypto.randomBytes(6);
  return `QR-${Array.from(bytes, (b) => CODE_ALPHABET[b % CODE_ALPHABET.length]).join("")}`;
};
const newTransactionId = () => `QRW${Date.now()}${crypto.randomBytes(4).toString("hex").toUpperCase()}`;

const formatAmount = (amount) => `${Number(amount).toLocaleString("fr-FR").replace(/\u202F|\u00A0/g, " ")} F CFA`;
const formatDay = (date) => {
  try {
    return new Date(date).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", timeZone: "Africa/Douala" });
  } catch {
    return new Date(date).toISOString().slice(0, 10);
  }
};

/** Lien qui ouvre une discussion WhatsApp avec un message déjà écrit. */
const whatsappLink = (phone, text) => {
  const number = normalizePhone(phone);
  if (!number) return null;
  return `https://wa.me/${number}?text=${encodeURIComponent(text)}`;
};

/** Numéro WhatsApp de l'organisateur : celui de l'événement, sinon celui de son profil. */
const organizerPhoneOf = (event, organizer) => normalizePhone(event.whatsappNumber) || normalizePhone(organizer?.phone);

/** Message que l'acheteur envoie à l'organisateur. */
const buyerMessage = ({ event, payment, buyerName }) =>
  [
    `Bonjour, je souhaite acheter un billet pour « ${event.name} » (${formatDay(event.startDate)}${event.time ? ` à ${event.time}` : ""}).`,
    `Nom : ${buyerName}`,
    `Montant : ${formatAmount(payment.amount)}`,
    `Référence QR-Event : ${payment.reference}`,
    "Comment puis-je vous payer ?",
  ].join("\n");

/** Message que l'organisateur envoie à l'acheteur (depuis sa liste de demandes). */
const organizerMessage = ({ event, payment, buyerName }) =>
  [
    `Bonjour ${buyerName}, c'est l'organisateur de « ${event.name} » sur QR-Event.`,
    `J'ai bien reçu votre demande de billet (référence ${payment.reference}, ${formatAmount(payment.amount)}).`,
  ].join("\n");

const requestsUrl = (eventId) => `${siteUrl()}/dashboard/events/${eventId}/paiements`;
const statusUrl = (transactionId) => `${siteUrl()}/paiement/retour?tx=${transactionId}`;

/** Prévient l'organisateur d'une nouvelle demande (notification + e-mail). */
const notifyOrganizerOfRequest = async (io, { event, organizer, payment, buyerName, buyerPhone }) => {
  await notifyUser(io, {
    recipient: organizer._id,
    sender: payment.user,
    message: `Nouvelle demande de billet pour "${event.name}" : ${buyerName} (${formatAmount(payment.amount)}). À valider après paiement.`,
    link: `/dashboard/events/${event._id}/paiements`,
  });
  if (organizer.email) {
    const mail = buildSimpleEmail({
      title: `Demande de billet : ${event.name}`,
      lines: [
        `${buyerName} souhaite acheter un billet (${formatAmount(payment.amount)}), référence ${payment.reference}.`,
        buyerPhone ? `Son numéro : +${buyerPhone}. Il va vous écrire sur WhatsApp, ou vous pouvez le contacter.` : "Il va vous écrire sur WhatsApp.",
        "Une fois le paiement reçu, validez la demande : son billet lui sera envoyé automatiquement.",
      ],
      buttonText: "Voir les demandes",
      buttonUrl: requestsUrl(event._id),
      lang: organizer.lang,
    });
    await sendEmail(organizer.email, `Demande de billet : ${event.name}`, mail.text, mail.html, { lang: organizer.lang });
  }
};

/**
 * Crée (ou retrouve) la demande de billet de l'acheteur.
 * @returns {Promise<object>} { mode, transactionId, reference, amount, currency, whatsappUrl, organizerName, status }
 */
const requestTicket = async ({ event, user, participationData, io, inviteKey }) => {
  const amount = Number(event.price);
  if (!Number.isInteger(amount) || amount <= 0) throw badRequest("Le prix de cet événement est invalide.");

  const organizer = await User.findById(event.organizer).select("nom email phone lang").lean();
  const phone = organizerPhoneOf(event, organizer);
  const buyerName = participationData.fullName || user.nom || "Participant";

  // Une seule demande en attente par personne et par événement
  let payment = await Payment.findOne({ event: event._id, user: user._id, provider: PROVIDER, status: "PENDING" }).sort({ createdAt: -1 });
  const isNew = !payment;
  if (isNew) {
    // Vérifie l'accès (événement privé) et qu'il reste au moins une place à cet instant
    await access.assertCanRegisterDirectly(event, user, inviteKey);
    payment = await new Payment({
      transactionId: newTransactionId(),
      provider: PROVIDER,
      status: "PENDING",
      reference: newReference(),
      event: event._id,
      user: user._id,
      amount,
      currency: CURRENCY,
      participationData,
    }).save();

    const buyerPhone = normalizePhone(participationData.phone || user.phone);
    runInBackground("demande de billet WhatsApp", () =>
      notifyOrganizerOfRequest(io, { event, organizer: organizer || { _id: event.organizer }, payment, buyerName, buyerPhone })
    );
  }

  return {
    mode: PROVIDER,
    status: payment.status,
    transactionId: payment.transactionId,
    reference: payment.reference,
    amount: payment.amount,
    currency: payment.currency,
    organizerName: organizer?.nom || "l'organisateur",
    whatsappUrl: phone ? whatsappLink(phone, buyerMessage({ event, payment, buyerName })) : null,
    created: isNew,
  };
};

/** Infos WhatsApp ajoutées au suivi d'une demande (page d'attente de l'acheteur). */
const statusExtras = async (payment, event) => {
  if (payment.provider !== PROVIDER) return {};
  const extras = { reference: payment.reference, decisionNote: payment.decisionNote || null };
  if (payment.status === "PENDING" && event) {
    const full = await Event.findById(event._id || payment.event).select("name startDate time organizer whatsappNumber").lean();
    const organizer = full ? await User.findById(full.organizer).select("nom phone").lean() : null;
    const phone = full ? organizerPhoneOf(full, organizer) : null;
    const buyer = await User.findById(payment.user).select("nom").lean();
    extras.organizerName = organizer?.nom || null;
    extras.whatsappUrl = phone
      ? whatsappLink(phone, buyerMessage({ event: full, payment, buyerName: payment.participationData?.fullName || buyer?.nom || "Participant" }))
      : null;
  }
  return extras;
};

/** Charge une demande WhatsApp et vérifie que l'utilisateur gère son événement. */
const loadForOrganizer = async (transactionId, user) => {
  const payment = await Payment.findOne({ transactionId, provider: PROVIDER });
  if (!payment) throw notFound("Demande introuvable.");
  const event = await Event.findById(payment.event);
  if (!event) throw notFound("Événement introuvable.");
  if (!access.canManage(user, event)) throw forbidden();
  return { payment, event };
};

/**
 * L'organisateur valide (paiement reçu → billet émis) ou refuse une demande.
 * @param {"approve"|"refuse"} action
 */
const decide = async ({ transactionId, user, action, note, io }) => {
  if (!["approve", "refuse"].includes(action)) throw badRequest("Action inconnue.");
  const { payment, event } = await loadForOrganizer(transactionId, user);
  if (payment.status !== "PENDING") {
    const label = { ACCEPTED: "déjà validée", REFUSED: "déjà refusée", CANCELLED: "annulée par l'acheteur" }[payment.status] || "déjà traitée";
    throw conflict(`Cette demande est ${label}.`);
  }
  const cleanNote = String(note || "").trim().slice(0, 300) || undefined;

  if (action === "refuse") {
    const refused = await Payment.findOneAndUpdate(
      { _id: payment._id, status: "PENDING" },
      { $set: { status: "REFUSED", decidedBy: user.id, decidedAt: new Date(), decisionNote: cleanNote } },
      { new: true }
    );
    if (!refused) throw conflict("Cette demande vient d'être traitée.");
    runInBackground("refus demande de billet", async () => {
      await notifyUser(io, {
        recipient: payment.user,
        sender: user.id,
        message: `Votre demande de billet pour "${event.name}" n'a pas été validée.${cleanNote ? ` Motif : ${cleanNote}` : ""}`,
        link: `/paiement/retour?tx=${payment.transactionId}`,
      });
      const buyer = await User.findById(payment.user).select("email lang").lean();
      const to = payment.participationData?.email || buyer?.email;
      if (to) {
        const mail = buildSimpleEmail({
          title: `Demande non validée : ${event.name}`,
          lines: [
            `L'organisateur n'a pas validé votre demande de billet (référence ${payment.reference}).`,
            cleanNote ? `Motif : ${cleanNote}` : "Contactez l'organisateur si vous pensez qu'il s'agit d'une erreur.",
          ],
          buttonText: "Voir ma demande",
          buttonUrl: statusUrl(payment.transactionId),
          lang: buyer?.lang,
        });
        await sendEmail(to, `Demande non validée : ${event.name}`, mail.text, mail.html, { lang: buyer?.lang });
      }
    });
    return refused;
  }

  // Validation : il doit rester une place (sauf si l'acheteur a déjà un billet)
  const participant = await User.findById(payment.user);
  if (!participant) throw notFound("Acheteur introuvable.");
  const alreadyIn = inscriptionService.isParticipant(event, participant._id);
  if (!alreadyIn && event.capacity && (await access.placesLeft(event)) <= 0) {
    throw conflict("L'événement est complet : augmentez le nombre de places ou refusez la demande.");
  }

  // Verrou : un double clic n'émet pas deux billets
  const claimed = await Payment.findOneAndUpdate(
    { _id: payment._id, status: "PENDING", issuing: { $ne: true } },
    { $set: { issuing: true, status: "ACCEPTED", paidAt: new Date(), decidedBy: user.id, decidedAt: new Date(), decisionNote: cleanNote } },
    { new: true }
  );
  if (!claimed) throw conflict("Cette demande vient d'être traitée.");

  try {
    if (!alreadyIn) {
      // Envoie aussi l'e-mail « Inscription confirmée » et la notification à l'acheteur
      await completeRegistration(io, { event, participant, formData: claimed.participationData, forceQr: true });
    }
    const done = await Payment.findByIdAndUpdate(claimed._id, { $set: { ticketIssued: true, issuing: false } }, { new: true });
    logger.info(`Demande ${claimed.reference} validée par l'organisateur : billet émis.`);
    return done;
  } catch (err) {
    // On remet la demande en attente pour pouvoir réessayer
    await Payment.findByIdAndUpdate(claimed._id, { $set: { issuing: false, status: "PENDING" }, $unset: { paidAt: 1, decidedAt: 1, decidedBy: 1 } });
    logger.error(`Validation de ${claimed.reference} impossible :`, err.message);
    throw new HttpError(500, "Le billet n'a pas pu être émis. Réessayez dans un instant.");
  }
};

/** L'acheteur annule sa demande tant qu'elle est en attente. */
const cancelByBuyer = async ({ transactionId, userId }) => {
  const payment = await Payment.findOne({ transactionId, provider: PROVIDER });
  if (!payment || String(payment.user) !== String(userId)) throw notFound("Demande introuvable.");
  if (payment.status !== "PENDING") throw conflict("Cette demande a déjà été traitée.");
  const cancelled = await Payment.findOneAndUpdate({ _id: payment._id, status: "PENDING" }, { $set: { status: "CANCELLED" } }, { new: true });
  if (!cancelled) throw conflict("Cette demande vient d'être traitée.");
  return cancelled;
};

/** Demandes d'un événement, pour son organisateur (les plus récentes d'abord). */
const listForEvent = async ({ eventId, user }) => {
  const event = await Event.findById(eventId).select("name organizer startDate time capacity participants").lean();
  if (!event) throw notFound("Événement introuvable.");
  if (!access.canManage(user, event)) throw forbidden();

  const payments = await Payment.find({ event: eventId, provider: PROVIDER })
    .sort({ createdAt: -1 })
    .limit(500)
    .populate("user", "nom email phone")
    .lean();

  const items = payments.map((p) => {
    const buyerName = p.participationData?.fullName || p.user?.nom || "Participant";
    const buyerPhone = normalizePhone(p.participationData?.phone || p.user?.phone);
    return {
      transactionId: p.transactionId,
      reference: p.reference,
      status: p.status,
      amount: p.amount,
      currency: p.currency,
      createdAt: p.createdAt,
      decidedAt: p.decidedAt || null,
      decisionNote: p.decisionNote || null,
      buyer: { name: buyerName, email: p.participationData?.email || p.user?.email || null, phone: buyerPhone ? `+${buyerPhone}` : null },
      whatsappUrl: buyerPhone ? whatsappLink(buyerPhone, organizerMessage({ event, payment: p, buyerName })) : null,
    };
  });
  const count = (s) => items.filter((i) => i.status === s).length;
  return {
    event: { id: String(event._id), name: event.name, capacity: event.capacity || null, placesLeft: await access.placesLeft(event) },
    counts: { PENDING: count("PENDING"), ACCEPTED: count("ACCEPTED"), REFUSED: count("REFUSED"), CANCELLED: count("CANCELLED") },
    totalValidated: items.filter((i) => i.status === "ACCEPTED").reduce((s, i) => s + i.amount, 0),
    items,
  };
};

/** Demandes de l'acheteur encore utiles à afficher (en attente, ou refusées depuis moins de 30 jours). */
const listForBuyer = async ({ userId }) => {
  const since = new Date(Date.now() - 30 * 24 * 3600 * 1000);
  const payments = await Payment.find({
    user: userId,
    provider: PROVIDER,
    $or: [{ status: "PENDING" }, { status: "REFUSED", updatedAt: { $gte: since } }],
  })
    .sort({ createdAt: -1 })
    .limit(50)
    .populate("event", "name startDate endDate time imageUrl")
    .lean();
  return payments
    .filter((p) => p.event)
    .map((p) => ({
      transactionId: p.transactionId,
      reference: p.reference,
      status: p.status,
      amount: p.amount,
      createdAt: p.createdAt,
      decisionNote: p.decisionNote || null,
      event: { id: String(p.event._id), name: p.event.name, startDate: p.event.startDate, endDate: p.event.endDate, time: p.event.time, imageUrl: p.event.imageUrl },
    }));
};

module.exports = {
  PROVIDER,
  requestTicket,
  statusExtras,
  decide,
  cancelByBuyer,
  listForEvent,
  listForBuyer,
  whatsappLink,
  buyerMessage,
  newReference,
  organizerPhoneOf,
};
