/**
 * Fin de vie des événements :
 *  - archiveFinishedEvents : 2 jours après la fin, l'événement quitte le site et devient
 *    une fiche d'historique légère chez l'organisateur ; tout le reste est supprimé ;
 *  - deleteOrganizerContent : suppression d'un organisateur → tous ses événements supprimés.
 * Les paiements ne sont jamais supprimés (preuve en cas de litige ou de contrôle).
 */
const Event = require("../models/event");
const EventArchive = require("../models/eventArchive");
const Inscription = require("../models/inscription");
const Invitation = require("../models/invitation");
const Notification = require("../models/Notification");
const RelayInterest = require("../models/relayInterest");
const User = require("../models/user");
const Category = require("../models/category");
const logger = require("../utils/logger");
const { eventEnd } = require("../utils/eventTime");
const { destroyAssets } = require("../utils/cloudinaryAssets");

const DAY_MS = 24 * 60 * 60 * 1000;
const ARCHIVE_AFTER_MS = 2 * DAY_MS;
const BATCH_SIZE = 50;

/** Supprime un événement et tout ce qui en dépend (sauf les paiements). */
const purgeEvent = async (event) => {
  const eventId = event._id;
  await Promise.all([
    Inscription.deleteMany({ event: eventId }),
    Invitation.deleteMany({ event: eventId }),
    RelayInterest.deleteMany({ event: eventId }),
    Notification.deleteMany({ link: { $regex: `^/events/${eventId}(?:[/?]|$)` } }),
    User.updateMany({ participatedEvents: eventId }, { $pull: { participatedEvents: eventId } }),
    event.category ? Category.updateOne({ _id: event.category }, { $pull: { events: eventId } }) : null,
  ]);
  await Event.deleteOne({ _id: eventId });
  await destroyAssets([event.imageUrl, event.ticketImageUrl, event.videoUrl]);
};

/** Résumé gardé pour l'historique de l'organisateur. */
const buildArchive = async (event) => {
  const [registered, attended, guests, guestsIn] = await Promise.all([
    Inscription.countDocuments({ event: event._id }),
    Inscription.countDocuments({ event: event._id, isValidated: true }),
    Invitation.countDocuments({ event: event._id, status: "confirmed" }),
    Invitation.countDocuments({ event: event._id, checkedInAt: { $ne: null } }),
  ]);
  return {
    organizer: event.organizer,
    eventId: event._id,
    name: event.name,
    startDate: event.startDate,
    endDate: event.endDate || event.startDate,
    city: event.city,
    format: event.format,
    categoryName: event.category?.name,
    price: event.price || 0,
    stats: { registered: registered + guests, attended: attended + guestsIn, likes: (event.likes || []).length },
  };
};

/** Archive puis supprime les événements terminés depuis plus de 2 jours. @returns nombre archivé */
const archiveFinishedEvents = async (now = new Date()) => {
  // Pré-filtre large sur les dates (une marge d'un jour), puis heure de fin exacte
  const cutoff = new Date(now.getTime() - ARCHIVE_AFTER_MS + DAY_MS);
  const candidates = await Event.find({
    $or: [{ endDate: { $lt: cutoff } }, { endDate: null, startDate: { $lt: cutoff } }],
  })
    .populate("category", "name")
    .limit(BATCH_SIZE)
    .lean();

  let archived = 0;
  for (const event of candidates) {
    const end = eventEnd(event) || new Date(event.endDate || event.startDate);
    if (now.getTime() - end.getTime() < ARCHIVE_AFTER_MS) continue;
    try {
      await EventArchive.updateOne({ eventId: event._id }, { $setOnInsert: await buildArchive(event) }, { upsert: true });
      await purgeEvent(event);
      archived += 1;
    } catch (err) {
      logger.error(`Archivage de « ${event.name} » :`, err.message);
    }
  }
  return archived;
};

/** Supprime tous les événements (et l'historique) d'un organisateur. @returns nombre d'événements supprimés */
const deleteOrganizerContent = async (organizerId) => {
  const events = await Event.find({ organizer: organizerId }).select("_id category imageUrl ticketImageUrl videoUrl").lean();
  for (const event of events) await purgeEvent(event);
  await EventArchive.deleteMany({ organizer: organizerId });
  return events.length;
};

/** Vérification périodique (toutes les heures), désactivée en test. */
const startEventArchiver = () => {
  if (process.env.NODE_ENV === "test") return null;
  const tick = () =>
    archiveFinishedEvents()
      .then((n) => n && logger.info(`Événements archivés : ${n}`))
      .catch((err) => logger.error("Archivage des événements :", err.message));
  setTimeout(tick, 60 * 1000).unref?.();
  const timer = setInterval(tick, 60 * 60 * 1000);
  timer.unref?.();
  return timer;
};

module.exports = { purgeEvent, archiveFinishedEvents, deleteOrganizerContent, startEventArchiver, ARCHIVE_AFTER_MS };
