// backend/controllers/events.js
// Contrôleur HTTP des événements : valide la requête, vérifie les droits,
// délègue aux services et formate la réponse. Les erreurs sont levées
// (HttpError) et traitées par le middleware `errorHandler`
// (express-async-errors transmet les rejets des fonctions async).
const mongoose = require("mongoose");
const axios = require("axios");

const Event = require("../models/event");
const User = require("../models/user");
const Category = require("../models/category");
const Inscription = require("../models/inscription");

const inscriptionService = require("../services/inscriptionService");
const reportService = require("../services/eventReportService");
const { notifyUser, notifyParticipants, runInBackground } = require("../services/notificationService");
const { sendEmail } = require("../services/emailService");
const { buildRegistrationEmail } = require("../templates/registrationEmail");
const { toFileName } = require("../utils/pdfLayout");
const { badRequest, unauthorized, forbidden, notFound, conflict } = require("../utils/httpError");
const logger = require("../utils/logger");

const GEOAPIFY_KEY = process.env.GEOAPIFY_KEY || null;
const ROLE_ADMIN = "Administrateur";
const DELETION_WINDOW_HOURS = 24;
const MS_PER_HOUR = 60 * 60 * 1000;

const MSG = {
  INVALID_EVENT_ID: "ID d'événement invalide.",
  INVALID_ID: "ID invalide.",
  EVENT_NOT_FOUND: "Événement non trouvé.",
  USER_NOT_FOUND: "Utilisateur non trouvé.",
  DELETION_WINDOW_EXPIRED:
    "Délai de suppression dépassé (24h). Seul un administrateur peut supprimer cet événement.",
};

const POPULATE = {
  organizer: ["organizer", "nom email"],
  category: ["category", "name icon emoji"],
  participants: ["participants", "nom email role sexe profession"],
};

// --- Gardes et accès aux données -------------------------------------------------

const isValidObjectId = (id) => mongoose.Types.ObjectId.isValid(id);

const assertValidIds = (...ids) => {
  if (!ids.every(isValidObjectId)) throw badRequest(ids.length > 1 ? MSG.INVALID_ID : MSG.INVALID_EVENT_ID);
};

const requireAuthUser = (req) => {
  if (!req.user || !req.user.id) throw unauthorized();
  return req.user;
};

const isAdmin = (user) => user.role === ROLE_ADMIN;
const isOwner = (user, event) => Boolean(event.organizer) && event.organizer.toString() === user.id;
const canEditEvent = (user, event) => Boolean(user) && (isOwner(user, event) || isAdmin(user));

const assertCanEdit = (user, event) => {
  if (!canEditEvent(user, event)) throw forbidden();
};

/** Charge un événement ou lève 404. `populate` : liste de [chemin, champs]. */
const findEventOrFail = async (eventId, { populate = [], lean = false } = {}) => {
  let q = Event.findById(eventId);
  populate.forEach(([path, fields]) => { q = q.populate(path, fields); });
  if (lean) q = q.lean();
  const event = await q;
  if (!event) throw notFound(MSG.EVENT_NOT_FOUND);
  return event;
};

const hoursSince = (date) => (Date.now() - new Date(date).getTime()) / MS_PER_HOUR;

/** Un organisateur ne peut supprimer son événement que dans les 24 h suivant sa création. */
const assertCanDelete = (user, event) => {
  if (isAdmin(user)) return;
  if (!isOwner(user, event)) throw forbidden();
  const createdAt = event.createdAt || event._id.getTimestamp();
  if (hoursSince(createdAt) > DELETION_WINDOW_HOURS) throw forbidden(MSG.DELETION_WINDOW_EXPIRED);
};

// --- Géocodage (non bloquant) ----------------------------------------------------

const geocodeAddress = async ({ neighborhood, city }) => {
  if (!city || !GEOAPIFY_KEY) return null;
  try {
    const text = [neighborhood, city, "Cameroun"].filter(Boolean).join(", ");
    const { data } = await axios.get("https://api.geoapify.com/v1/geocode/search", {
      params: { text, apiKey: GEOAPIFY_KEY },
      timeout: 5000,
    });
    const coords = data?.features?.[0]?.geometry?.coordinates;
    return coords?.length === 2 ? { type: "Point", coordinates: coords } : null;
  } catch (err) {
    logger.warn("Géocodage Geoapify indisponible (non bloquant) :", err.message);
    return null;
  }
};

/** Image de l'événement : nouveau fichier, suppression explicite, ou inchangée. */
const resolveImageUpdate = (req) => {
  if (req.file) return { imageUrl: req.file.path };
  if (req.body.image === null || req.body.image === "") return { imageUrl: null };
  return {};
};

// --- Consultation ---------------------------------------------------------------

/**
 * GET /events — événements publics à venir (à partir d'aujourd'hui), du plus proche au plus lointain.
 */
const getAllEvents = async (req, res) => {
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);

  const events = await Event.find({ visibility: { $ne: "private" }, startDate: { $gte: startOfToday } })
    .populate(...POPULATE.organizer)
    .populate(...POPULATE.category)
    .sort({ startDate: 1 })
    .lean();
  res.json(events);
};

/** GET /events/:id */
const getEventById = async (req, res) => {
  assertValidIds(req.params.id);
  const event = await findEventOrFail(req.params.id, {
    populate: [POPULATE.organizer, POPULATE.category, POPULATE.participants],
    lean: true,
  });
  res.json(event);
};

/** GET /events/cities */
const getCities = async (req, res) => {
  const cities = await Event.distinct("city");
  res.json(cities.filter(Boolean));
};

/** GET /events/organizer/me */
const getEventsByOrganizer = async (req, res) => {
  const user = requireAuthUser(req);
  const events = await Event.find({ organizer: user.id })
    .populate(...POPULATE.category)
    .populate(...POPULATE.participants)
    .sort({ startDate: -1 })
    .lean();
  res.json(events);
};

// --- Création / modification / suppression ---------------------------------------

/** POST /events */
const createEvent = async (req, res) => {
  const user = requireAuthUser(req);
  const { body } = req;

  if (!body.category || !isValidObjectId(body.category)) throw badRequest("Catégorie invalide.");
  const category = await Category.findById(body.category);
  if (!category) throw badRequest("Catégorie introuvable.");

  const location = await geocodeAddress(body);
  const savedEvent = await new Event({
    ...body,
    organizer: user.id,
    imageUrl: req.file ? req.file.path : null,
    location,
    type: body.format || body.type,
  }).save();

  category.events.push(savedEvent._id);
  await category.save();

  res.status(201).json(savedEvent.toObject());
};

const moveEventToCategory = async (event, newCategoryId) => {
  if (!newCategoryId || newCategoryId === event.category.toString()) return;
  if (!isValidObjectId(newCategoryId)) throw badRequest("Nouvelle catégorie invalide.");
  await Category.findByIdAndUpdate(event.category, { $pull: { events: event._id } });
  await Category.findByIdAndUpdate(newCategoryId, { $addToSet: { events: event._id } });
};

/** PUT /events/:id */
const updateEvent = async (req, res) => {
  const user = requireAuthUser(req);
  const eventId = req.params.id;
  assertValidIds(eventId);

  const event = await findEventOrFail(eventId);
  assertCanEdit(user, event);
  await moveEventToCategory(event, req.body.category);

  const { imageUrl: _ignored, ...fields } = req.body;
  const changes = { ...fields, ...resolveImageUpdate(req) };
  if (changes.format) changes.type = changes.format;

  const updatedEvent = await Event.findByIdAndUpdate(eventId, changes, { new: true, runValidators: true })
    .populate(...POPULATE.organizer)
    .populate(...POPULATE.category)
    .lean();
  if (!updatedEvent) throw notFound("Événement introuvable après mise à jour.");

  runInBackground("notifications updateEvent", () =>
    notifyParticipants(req.app.get("io"), updatedEvent.participants, {
      sender: user.id,
      message: `L'événement "${updatedEvent.name}" a été modifié par l'organisateur.`,
      link: `/events/${updatedEvent._id}`,
    })
  );

  res.json(updatedEvent);
};

/** DELETE /events/:id */
const deleteEvent = async (req, res) => {
  const user = requireAuthUser(req);
  const eventId = req.params.id;
  assertValidIds(eventId);

  const event = await findEventOrFail(eventId);
  assertCanDelete(user, event);

  // Notifications envoyées avant la suppression : les participants sont lus maintenant.
  const participants = (event.participants || []).map((participantId) => ({ _id: participantId }));
  runInBackground("notifications deleteEvent", () =>
    notifyParticipants(req.app.get("io"), participants, {
      sender: user.id,
      message: `L'événement "${event.name}" a été annulé par l'organisateur.`,
      link: "/dashboard", // l'événement n'existe plus
    })
  );

  await Promise.all([
    Inscription.deleteMany({ event: eventId }),
    User.updateMany({ _id: { $in: event.participants } }, { $pull: { participatedEvents: eventId } }),
    Category.findByIdAndUpdate(event.category, { $pull: { events: eventId } }),
    Event.findByIdAndDelete(eventId),
  ]);

  res.status(204).end();
};

// --- Inscriptions et billets ------------------------------------------------------

const sendRegistrationConfirmations = async (io, { event, participant, hasQrCode }) => {
  const email = buildRegistrationEmail({ participantName: participant.nom, event, hasQrCode });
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

/** POST /events/:id/register */
const registerToEvent = async (req, res) => {
  const { id: userId } = requireAuthUser(req);
  const eventId = req.params.id;
  assertValidIds(eventId);

  const [participant, event] = await Promise.all([User.findById(userId), Event.findById(eventId)]);
  if (!event) throw notFound(MSG.EVENT_NOT_FOUND);
  if (!participant) throw notFound(MSG.USER_NOT_FOUND);
  if (inscriptionService.isParticipant(event, participant._id)) throw badRequest("Vous êtes déjà inscrit.");

  await inscriptionService.addParticipantToEvent(event, participant);
  const qrCode = event.qrOption ? await inscriptionService.createQrTicket(event, participant, req.body) : null;

  res.status(201).json({ message: "Inscription réussie", qrCode });

  runInBackground("confirmations inscription", () =>
    sendRegistrationConfirmations(req.app.get("io"), { event, participant, hasQrCode: Boolean(qrCode) })
  );
};

/** DELETE /events/:id/register */
const unregisterFromEvent = async (req, res) => {
  const { id: userId } = requireAuthUser(req);
  assertValidIds(req.params.id);
  await inscriptionService.removeParticipantFromEvent(req.params.id, userId);
  res.status(204).end();
};

/** POST /events/:id/participants (organisateur / admin) */
const addParticipant = async (req, res) => {
  const user = requireAuthUser(req);
  const eventId = req.params.id;
  const { participantId } = req.body;
  assertValidIds(eventId, participantId);

  const [event, participant] = await Promise.all([Event.findById(eventId), User.findById(participantId)]);
  if (!event) throw notFound(MSG.EVENT_NOT_FOUND);
  if (!participant) throw notFound(MSG.USER_NOT_FOUND);
  assertCanEdit(user, event);
  if (inscriptionService.isParticipant(event, participant._id)) throw badRequest("Utilisateur déjà inscrit.");

  await inscriptionService.addParticipantToEvent(event, participant);
  if (event.qrOption) await inscriptionService.createQrTicket(event, participant);

  const populatedEvent = await findEventOrFail(eventId, {
    populate: [POPULATE.participants, POPULATE.organizer, ["category", "name emoji"]],
    lean: true,
  });
  res.json(populatedEvent);
};

/** DELETE /events/:id/participants/:participantId */
const removeParticipant = async (req, res) => {
  const user = requireAuthUser(req);
  const { id: eventId, participantId } = req.params;
  assertValidIds(eventId, participantId);

  const event = await findEventOrFail(eventId);
  assertCanEdit(user, event);
  await inscriptionService.removeParticipantFromEvent(eventId, participantId);
  res.status(204).end();
};

// --- Contrôle d'accès (validation du billet) -------------------------------------

/** POST /events/validate-qr — Body : { qrCodeToken, eventName } */
const validateQRCodeWithEventName = async (req, res) => {
  requireAuthUser(req);
  const { qrCodeToken, eventName } = req.body;

  const controller = await User.findById(req.user.id);
  if (!controller) throw unauthorized(MSG.USER_NOT_FOUND);

  const inscription = await Inscription.findOne({ qrCodeToken })
    .populate("participant", "nom email profession")
    .populate("event", "name organizer");
  if (!inscription) throw notFound("QR Code/inscription introuvable.");
  if (inscription.event.name !== eventName) throw badRequest("QR code pour un autre événement.");

  const isEventOwner = inscription.event.organizer.toString() === controller._id.toString();
  if (!isEventOwner && !isAdmin(controller)) throw forbidden("Non autorisé à valider pour cet événement.");
  if (inscription.isValidated) throw conflict("QR code déjà utilisé.");

  Object.assign(inscription, { isValidated: true, validatedBy: controller._id, validatedAt: new Date() });
  await inscription.save();

  const { participant, event } = inscription;
  res.json({
    message: "QR code validé",
    participant: { id: participant._id, nom: participant.nom, email: participant.email, profession: participant.profession },
    event: { id: event._id, name: event.name },
  });
};

/** GET /events/:id/validated-attendees */
const getValidatedAttendees = async (req, res) => {
  const user = requireAuthUser(req);
  assertValidIds(req.params.id);
  const event = await findEventOrFail(req.params.id);
  assertCanEdit(user, event);

  const inscriptions = await Inscription.find({ event: req.params.id, isValidated: true })
    .populate("participant", "nom email sexe profession")
    .lean();
  res.json(inscriptions.map((i) => i.participant));
};

// --- Rapports -------------------------------------------------------------------

/** GET /events/:id/report?format=pdf|csv */
const generateEventReport = async (req, res) => {
  const user = requireAuthUser(req);
  assertValidIds(req.params.id);
  const event = await findEventOrFail(req.params.id, { populate: [["category", "name"]], lean: true });
  assertCanEdit(user, event);

  const inscriptions = await Inscription.find({ event: req.params.id })
    .populate("participant", "nom email sexe profession phone")
    .lean();

  if (req.query.format === "csv") {
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename="${toFileName("rapport", event.name, "csv")}"`);
    return res.send(reportService.buildCsvReport(inscriptions));
  }

  res.setHeader("Content-Type", "application/pdf");
  res.setHeader("Content-Disposition", `attachment; filename="${toFileName("rapport", event.name, "pdf")}"`);
  reportService.writePdfReport(res, event, inscriptions);
};

/** POST /events/:id/like — like / unlike */
const toggleLikeEvent = async (req, res) => {
  const { id: userId } = requireAuthUser(req);
  assertValidIds(req.params.id);
  const event = await findEventOrFail(req.params.id);

  const likeIndex = event.likes.indexOf(userId);
  if (likeIndex === -1) event.likes.push(userId);
  else event.likes.splice(likeIndex, 1);

  await event.save();
  res.json({ likes: event.likes });
};

module.exports = {
  getAllEvents,
  getEventById,
  createEvent,
  updateEvent,
  deleteEvent,
  registerToEvent,
  unregisterFromEvent,
  validateQRCodeWithEventName,
  addParticipant,
  removeParticipant,
  getEventsByOrganizer,
  getValidatedAttendees,
  generateEventReport,
  toggleLikeEvent,
  getCities,
  // exportés pour les tests unitaires
  canEditEvent,
  hoursSince,
};
