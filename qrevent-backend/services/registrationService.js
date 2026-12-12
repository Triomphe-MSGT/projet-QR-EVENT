/**
 * Finalisation d'une inscription : ajout du participant, billet QR, confirmations.
 * Partagé par l'inscription gratuite (POST /events/:id/register) et par le
 * paiement confirmé (services/paymentService.js), pour qu'un billet payant soit
 * émis exactement de la même façon qu'un billet gratuit.
 */
const inscriptionService = require("./inscriptionService");
const { notifyUser, runInBackground } = require("./notificationService");
const { sendEmail } = require("./emailService");
const { buildRegistrationEmail } = require("../templates/registrationEmail");
const logger = require("../utils/logger");
const { hasVenue } = require("../utils/eventTime");

const sendRegistrationConfirmations = async (io, { event, participant, hasQrCode }) => {
  const email = buildRegistrationEmail({ participantName: participant.nom, event, hasQrCode, lang: participant.lang });
  try {
    await sendEmail(participant.email, email.subject, email.text, email.html);
  } catch (e) {
    logger.warn("Échec envoi e-mail confirmation :", e.message);
  }

  await notifyUser(io, {
    recipient: participant._id,
    sender: event.organizer,
    message: hasQrCode ? `Inscription confirmée à "${event.name}". QR disponible.` : `Inscription confirmée à "${event.name}".`,
    link: hasQrCode ? "/my-qrcodes" : `/events/${event._id}`,
  });

  if (event.organizer.toString() !== participant._id.toString()) {
    await notifyUser(io, {
      recipient: event.organizer,
      sender: participant._id,
      message: `${participant.nom} s'est inscrit à "${event.name}".`,
      link: "/dashboard",
    });
  }
};

/** Le formulaire envoie « fullName » ; le billet attend « nom ». */
const toTicketHolder = (formData = {}) => ({ ...formData, nom: formData.nom || formData.fullName });

/**
 * Inscrit le participant et émet son billet.
 * - forceQr : billet payant, toujours un QR (quel que soit qrOption) s'il y a un lieu
 * - événement uniquement en ligne : jamais de QR (le participant aura le bouton « Rejoindre »)
 * Une inscription est toujours enregistrée (billet, présence en ligne, onglet « Billets »).
 * @returns {Promise<string|null>} l'image du QR (data URL) ou null
 */
const completeRegistration = async (io, { event, participant, formData, forceQr = false }) => {
  await inscriptionService.addParticipantToEvent(event, participant);
  const withQr = hasVenue(event) && (forceQr || event.qrOption);
  const qrCode = await inscriptionService.createQrTicket(event, participant, toTicketHolder(formData), { withQr });

  runInBackground("confirmations inscription", () =>
    sendRegistrationConfirmations(io, { event, participant, hasQrCode: Boolean(qrCode) })
  );
  return qrCode;
};

module.exports = { completeRegistration, sendRegistrationConfirmations };
