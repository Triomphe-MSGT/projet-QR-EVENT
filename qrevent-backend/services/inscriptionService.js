const Event = require("../models/event");
const User = require("../models/user");
const Inscription = require("../models/inscription");
const qrCodeService = require("./qrCodeService");

/** Vrai si l'utilisateur figure déjà parmi les participants de l'événement. */
const isParticipant = (event, userId) =>
  event.participants.some((p) => p.toString() === userId.toString());

/** Ajoute le participant à l'événement (références croisées des deux côtés). */
const addParticipantToEvent = async (event, user) => {
  event.participants.push(user._id);
  user.participatedEvents.push(event._id);
  await Promise.all([event.save(), user.save()]);
};

/**
 * Enregistre l'inscription et, si demandé, génère le billet (token + image QR).
 * Sans QR (événement uniquement en ligne), l'inscription sert au bouton « Rejoindre »
 * et au suivi de présence.
 * @returns {Promise<string|null>} l'image du QR Code (data URL) ou null
 */
const createQrTicket = async (event, participant, formData = {}, { withQr = true } = {}) => {
  if (!withQr) {
    await new Inscription({ event: event._id, participant: participant._id }).save();
    return null;
  }
  const ticketHolder = {
    nom: formData.nom || participant.nom,
    email: formData.email || participant.email,
    profession: formData.profession || participant.profession,
  };
  const { qrCodeImage, token } = await qrCodeService.generateQRCodeForInscription(ticketHolder, event, participant);
  await new Inscription({
    event: event._id,
    participant: participant._id,
    qrCodeToken: token,
    qrCodeImage,
  }).save();
  return qrCodeImage;
};

/** Retire un participant d'un événement et supprime son billet. */
const removeParticipantFromEvent = (eventId, userId) =>
  Promise.all([
    Event.findByIdAndUpdate(eventId, { $pull: { participants: userId } }),
    User.findByIdAndUpdate(userId, { $pull: { participatedEvents: eventId } }),
    Inscription.findOneAndDelete({ event: eventId, participant: userId }),
  ]);

module.exports = { isParticipant, addParticipantToEvent, createQrTicket, removeParticipantFromEvent };
