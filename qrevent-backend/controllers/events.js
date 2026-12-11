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
const Payment = require("../models/payment");

const inscriptionService = require("../services/inscriptionService");
const reportService = require("../services/eventReportService");
const { notifyParticipants, runInBackground } = require("../services/notificationService");
const { toFileName } = require("../utils/pdfLayout");
const { HttpError, badRequest, unauthorized, forbidden, notFound, conflict } = require("../utils/httpError");
const { completeRegistration } = require("../services/registrationService");
const logger = require("../utils/logger");
const { uniqueCities } = require("../utils/city");
const Invitation = require("../models/invitation");
const access = require("../services/accessService");
const trust = require("../services/trustService");
const { assertCleanContent } = require("../utils/contentFilter");
const feedService = require("../services/feedService");
const { purgeEvent } = require("../services/eventCleanupService");
const { notifyAudience } = require("../services/audienceService");
const { pickEventFields, assertVenue } = require("../utils/eventFields");
const listQuery = require("../utils/eventListQuery");
const { getProvider } = require("../services/payments");
const { resolveScannedTicket, isForScannedEvent } = require("../services/ticketScan");

/** Le paiement en ligne ne peut être choisi que si le compte Notch Pay est activé. */
const assertPaymentMode = ({ price, paymentMode }) => {
  if (Number(price) > 0 && paymentMode === "online") {
    let ready = false;
    try {
      ready = getProvider().isConfigured();
    } catch {
      ready = false;
    }
    if (!ready) throw badRequest("Le paiement en ligne n'est pas encore activé : choisissez « Via WhatsApp ».");
  }
};
const { hasVenue } = require("../utils/eventTime");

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
  organizer: ["organizer", "nom email organizerVerified"],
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

/** Fichier envoyé sous le nom `field` (upload.fields), ou req.file pour l'ancien envoi unique. */
const uploadedPath = (req, field) => req.files?.[field]?.[0]?.path || (field === "image" ? req.file?.path : undefined);

/** Médias de l'événement (affiche, fond du billet, vidéo) : nouveau fichier, suppression explicite, ou inchangés. */
const resolveImageUpdate = (req) => {
  const out = {};
  const image = uploadedPath(req, "image");
  if (image) out.imageUrl = image;
  else if (req.body.image === null || req.body.image === "") out.imageUrl = null;
  const ticketImage = uploadedPath(req, "ticketImage");
  if (ticketImage) out.ticketImageUrl = ticketImage;
  else if (req.body.ticketImage === "" || req.body.removeTicketImage === "true") out.ticketImageUrl = null;
  const video = uploadedPath(req, "video");
  if (video) out.videoUrl = video;
  else if (req.body.removeVideo === "true") out.videoUrl = null;
  return out;
};

// --- Consultation ---------------------------------------------------------------

const startOfToday = () => {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
};

/**
 * Filtre « pas encore terminé » : commence aujourd'hui ou plus tard, OU se termine
 * aujourd'hui ou plus tard (événement sur plusieurs jours déjà commencé).
 */
const notFinishedFilter = (today = startOfToday()) => ({
  $or: [{ startDate: { $gte: today } }, { endDate: { $gte: today } }],
});

/**
 * GET /events — événements publics à venir ou en cours, du plus proche au plus lointain.
 */
const getAllEvents = async (req, res) => {
  // Sans ?page ni ?limit : ancienne réponse (toute la liste), gardée pour les anciennes versions de l'appli
  if (!listQuery.wantsPage(req.query)) {
    const events = await Event.find({ visibility: { $ne: "private" }, hidden: null, ...notFinishedFilter() })
      .populate(...POPULATE.organizer)
      .populate(...POPULATE.category)
      .sort({ startDate: 1 })
      .lean();
    return res.json(access.serializeList(events, req.user));
  }

  // Page demandée : filtres appliqués par le serveur, seule la page est envoyée
  const { page, limit } = listQuery.readPaging(req.query);
  let categoryId;
  if (req.query.categoryName) {
    const category = await Category.findOne({ name: String(req.query.categoryName) }).select("_id").lean();
    categoryId = category?._id || null;
  }
  const filter = listQuery.buildListFilter(req.query, { categoryId });
  const [total, events] = await Promise.all([
    Event.countDocuments(filter),
    Event.find(filter)
      .populate(...POPULATE.organizer)
      .populate(...POPULATE.category)
      .sort({ startDate: 1, _id: 1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
  ]);
  return res.json({
    items: access.serializeList(events || [], req.user),
    total: total || 0,
    page,
    limit,
    hasMore: page * limit < (total || 0),
  });
};

/**
 * GET /events/feed?page=1&limit=10 — fil « Voir le fil » : catégories préférées d'abord, puis par date.
 * Aucun champ privé : même sérialisation que la liste publique.
 */
const getFeed = async (req, res) => {
  const { page, limit } = listQuery.readPaging(req.query);
  const filter = { visibility: { $ne: "private" }, hidden: null, ...notFinishedFilter() };
  const { events, total } = await feedService.getFeedPage({ filter, userId: req.user?.id, page, limit });
  res.json({ items: access.serializeList(events, req.user), total, page, limit, hasMore: page * limit < total });
};

/**
 * GET /events/:id (?k=<code du lien d'invitation> pour un événement privé)
 * Un visiteur ne reçoit ni la liste des inscrits ni le lien de connexion en ligne ;
 * l'organisateur et l'administrateur reçoivent tout.
 */
const getEventById = async (req, res) => {
  assertValidIds(req.params.id);
  const event = await findEventOrFail(req.params.id, {
    populate: [POPULATE.organizer, POPULATE.category, POPULATE.participants],
    lean: true,
  });
  const viewerAccess = await access.resolveAccess(event, req.user, req.query.k);
  res.json(await access.serializeEvent(event, { user: req.user, access: viewerAccess }));
};

/**
 * GET /events/past — événements publics terminés, du plus récent au plus ancien.
 * (La page « Événements passés » filtrait auparavant la liste des événements à venir,
 * elle restait donc toujours vide.)
 */
const getPastEvents = async (req, res) => {
  const today = startOfToday();
  const events = await Event.find({
    visibility: { $ne: "private" },
    hidden: null,
    startDate: { $lt: today },
    $or: [{ endDate: { $exists: false } }, { endDate: null }, { endDate: { $lt: today } }],
  })
    .populate(...POPULATE.organizer)
    .populate(...POPULATE.category)
    .sort({ startDate: -1 })
    .limit(100)
    .lean();
  res.json(access.serializeList(events));
};

/**
 * GET /events/cities — villes des événements publics à venir, sans doublons.
 * Une ville sans événement à venir n'est plus proposée dans les filtres.
 */
const getCities = async (req, res) => {
  const cities = await Event.distinct("city", { visibility: { $ne: "private" }, hidden: null, ...notFinishedFilter() });
  res.json(uniqueCities(cities));
};

/** GET /events/organizer/me */
const getEventsByOrganizer = async (req, res) => {
  const user = requireAuthUser(req);
  const events = await Event.find({ organizer: user.id })
    .populate(...POPULATE.category)
    .populate(...POPULATE.participants)
    .sort({ startDate: -1 })
    .lean();

  // Présence en ligne (clics sur « Rejoindre ») et invités, par événement
  const ids = events.map((e) => e._id);
  const [joined, guests, pendingPayments] = await Promise.all([
    Inscription.aggregate([{ $match: { event: { $in: ids }, joinedAt: { $exists: true } } }, { $group: { _id: "$event", n: { $sum: 1 } } }]),
    Invitation.aggregate([{ $match: { event: { $in: ids } } }, { $group: { _id: { e: "$event", s: "$status" }, n: { $sum: 1 } } }]),
    // Demandes de billet WhatsApp à valider
    Payment.aggregate([{ $match: { event: { $in: ids }, provider: "whatsapp", status: "PENDING" } }, { $group: { _id: "$event", n: { $sum: 1 } } }]),
  ]);
  const pendingBy = Object.fromEntries((pendingPayments || []).map((p) => [String(p._id), p.n]));
  const joinedBy = Object.fromEntries((joined || []).map((j) => [String(j._id), j.n]));
  const guestsBy = {};
  (guests || []).forEach((g) => {
    const key = String(g._id.e);
    guestsBy[key] = { ...(guestsBy[key] || {}), [g._id.s]: g.n };
  });
  res.json(events.map((e) => ({ ...e, joinedCount: joinedBy[String(e._id)] || 0, guestStats: guestsBy[String(e._id)] || {}, pendingPayments: pendingBy[String(e._id)] || 0 })));
};

// --- Création / modification / suppression ---------------------------------------

/** POST /events */
const createEvent = async (req, res) => {
  const user = requireAuthUser(req);
  const { body } = req;

  if (!body.category || !isValidObjectId(body.category)) throw badRequest("Catégorie invalide.");
  const category = await Category.findById(body.category);
  if (!category) throw badRequest("Catégorie introuvable.");

  const fields = pickEventFields(body);
  trust.assertNotSuspended(user);
  trust.assertAdult(user);
  assertCleanContent(fields);
  assertVenue(fields);
  assertPaymentMode(fields);
  const location = hasVenue(fields) ? await geocodeAddress(fields) : null;
  const savedEvent = await new Event({
    ...fields,
    organizer: user.id,
    imageUrl: uploadedPath(req, "image") || null,
    videoUrl: uploadedPath(req, "video") || undefined,
    ticketImageUrl: uploadedPath(req, "ticketImage") || undefined,
    location,
    type: fields.format || fields.type,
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
  trust.assertNotSuspended(user);
  trust.assertAdult(user);
  await moveEventToCategory(event, req.body.category);

  const fields = pickEventFields(req.body);
  assertCleanContent(fields);
  const changes = { ...fields, ...resolveImageUpdate(req) };
  if (changes.format) changes.type = changes.format;
  assertVenue({ format: changes.format ?? event.format, city: "city" in changes ? changes.city : event.city });
  if ("paymentMode" in changes || "price" in changes) {
    assertPaymentMode({ price: changes.price ?? event.price, paymentMode: changes.paymentMode ?? event.paymentMode });
  }

  const before = event.toObject ? event.toObject() : event;
  const sameValue = (a, b) => String(a ?? "") === String(b ?? "");
  const day = (v) => (v ? new Date(v).toISOString().slice(0, 10) : "");
  const dateChanged =
    ["startDate", "endDate"].some((k) => k in changes && day(changes[k]) !== day(before[k])) ||
    ["time", "endTime"].some((k) => k in changes && !sameValue(changes[k], before[k]));
  const linkChanged = "onlineLink" in changes && !sameValue(changes.onlineLink, before.onlineLink);
  const replayAdded = changes.replayUrl && !sameValue(changes.replayUrl, before.replayUrl);
  // Date ou heure modifiée : les rappels repartent de zéro
  if (dateChanged) changes.reminders = {};

  const updatedEvent = await Event.findByIdAndUpdate(eventId, changes, { new: true, runValidators: true })
    .populate(...POPULATE.organizer)
    .populate(...POPULATE.category)
    .lean();
  if (!updatedEvent) throw notFound("Événement introuvable après mise à jour.");

  const io = req.app.get("io");
  const name = updatedEvent.name;
  runInBackground("notifications updateEvent", async () => {
    if (linkChanged && changes.onlineLink) {
      await notifyAudience(io, updatedEvent, {
        title: `Nouveau lien de connexion : ${name}`,
        message: before.onlineLink
          ? `Le lien de connexion de « ${name} » a changé. Utilisez le bouton « Rejoindre » sur la page de l'événement.`
          : `Le lien de connexion de « ${name} » est disponible. Le bouton « Rejoindre » s'activera 15 minutes avant le début.`,
      });
    }
    if (replayAdded) {
      await notifyAudience(io, updatedEvent, {
        title: `Rediffusion disponible : ${name}`,
        message: `La rediffusion de « ${name} » est disponible.`,
        buttonText: "Voir la rediffusion",
      });
    }
    if (dateChanged) {
      await notifyAudience(io, updatedEvent, {
        title: `Changement d'horaire : ${name}`,
        message: `La date ou l'heure de « ${name} » a changé. Vérifiez les nouveaux horaires.`,
      });
    }
    if (!linkChanged && !replayAdded && !dateChanged) {
      await notifyParticipants(io, updatedEvent.participants, {
        sender: user.id,
        message: `L'événement "${name}" a été modifié par l'organisateur.`,
        link: `/events/${updatedEvent._id}`,
      });
    }
  });

  res.json(updatedEvent);
};

/** POST /events/:id/invite-token — nouveau lien d'invitation (l'ancien ne fonctionne plus). */
const regenerateInviteToken = async (req, res) => {
  const user = requireAuthUser(req);
  assertValidIds(req.params.id);
  const event = await findEventOrFail(req.params.id);
  assertCanEdit(user, event);
  event.inviteToken = Event.newInviteToken();
  await event.save();
  res.json({ inviteToken: event.inviteToken });
};

/**
 * GET /events/:id/join — bouton « Rejoindre » d'un événement en ligne.
 * Réservé aux inscrits (après paiement pour un événement payant), de 15 min avant le début
 * jusqu'à la fin ; ensuite, le lien de rediffusion s'il existe. Note la présence.
 */
const joinOnlineEvent = async (req, res) => {
  const user = requireAuthUser(req);
  assertValidIds(req.params.id);
  const event = await findEventOrFail(req.params.id, { lean: true });
  const manage = access.canManage(user, event);
  const registered = access.isParticipant(user, event);
  const invitation = !registered && !manage
    ? await Invitation.findOne({ event: event._id, user: user.id, status: "confirmed" }).lean()
    : null;
  if (!manage && !registered && !invitation) throw forbidden("Inscrivez-vous pour rejoindre cet événement.");

  // L'organisateur peut tester son lien à tout moment
  const result = manage && event.onlineLink ? { url: event.onlineLink, kind: "live" } : access.resolveJoinUrl(event);
  if (result.kind === "live" && registered) await access.recordInscriptionJoin(event._id, user.id);
  if (result.kind === "live" && invitation) await access.recordJoin(Invitation, { _id: invitation._id });
  res.json(result);
};

/** DELETE /events/:id */
const deleteEvent = async (req, res) => {
  const user = requireAuthUser(req);
  const eventId = req.params.id;
  assertValidIds(eventId);

  const event = await findEventOrFail(eventId);
  assertCanDelete(user, event);

  // Des billets ont été payés : supprimer l'événement effacerait la trace des acheteurs.
  const paidTickets = await Payment.countDocuments({ event: eventId, status: "ACCEPTED" });
  if (paidTickets > 0) {
    throw conflict(`Impossible de supprimer : ${paidTickets} billet(s) déjà payé(s). Contactez le support pour organiser les remboursements.`);
  }

  // Notifications envoyées avant la suppression : les participants sont lus maintenant.
  const participants = (event.participants || []).map((participantId) => ({ _id: participantId }));
  runInBackground("notifications deleteEvent", () =>
    notifyParticipants(req.app.get("io"), participants, {
      sender: user.id,
      message: `L'événement "${event.name}" a été annulé par l'organisateur.`,
      link: "/dashboard", // l'événement n'existe plus
    })
  );

  // Événement, inscriptions, invitations, notifications et médias (les paiements restent)
  await purgeEvent(event);

  res.status(204).end();
};

// --- Inscriptions et billets ------------------------------------------------------

/** POST /events/:id/register */
const registerToEvent = async (req, res) => {
  const { id: userId } = requireAuthUser(req);
  const eventId = req.params.id;
  assertValidIds(eventId);

  const [participant, event] = await Promise.all([User.findById(userId), Event.findById(eventId)]);
  if (!event) throw notFound(MSG.EVENT_NOT_FOUND);
  if (!participant) throw notFound(MSG.USER_NOT_FOUND);
  if (inscriptionService.isParticipant(event, participant._id)) throw badRequest("Vous êtes déjà inscrit.");
  await access.assertCanRegisterDirectly(event, participant, req.body?.k || req.query.k);

  // Un événement payant ne s'obtient que par le paiement (POST /api/payments/checkout/:eventId) :
  // sinon n'importe qui pourrait obtenir un billet gratuitement en appelant cette route.
  if (Number(event.price) > 0) {
    throw new HttpError(402, "Cet événement est payant : le billet s'obtient après paiement.");
  }

  const qrCode = await completeRegistration(req.app.get("io"), { event, participant, formData: req.body });
  res.status(201).json({ message: "Inscription réussie", qrCode });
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
  await inscriptionService.createQrTicket(event, participant, {}, { withQr: hasVenue(event) && event.qrOption });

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

/**
 * POST /events/validate-qr
 * Body : { qrCode, eventId } (contenu brut du QR scanné et événement contrôlé).
 * Les anciennes versions de l'app envoient { qrCodeToken, eventName } : toujours acceptées.
 */
const validateQRCodeWithEventName = async (req, res) => {
  requireAuthUser(req);
  const { qrCode, qrCodeToken, eventId, eventName } = req.body;
  const scanned = resolveScannedTicket(qrCode ?? qrCodeToken);
  const scope = { eventId, eventName };

  const controller = await User.findById(req.user.id);
  if (!controller) throw unauthorized(MSG.USER_NOT_FOUND);

  const inscription = await Inscription.findOne({ qrCodeToken: scanned.token })
    .populate("participant", "nom email profession")
    .populate("event", "name organizer");
  if (!inscription) return validateGuestTicket(req, res, controller, scanned, scope);
  assertTicketEvent(inscription.event, scanned, scope);
  assertCanCheckIn(controller, inscription.event);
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

/** Le billet doit viser l'événement contrôlé (et, s'il est chiffré, l'événement inscrit dans le QR). */
const assertTicketEvent = (event, scanned, scope) => {
  if (scanned.eventId && String(event._id) !== scanned.eventId) throw badRequest("QR code non reconnu.");
  if (!isForScannedEvent(event, scope)) throw badRequest("QR code pour un autre événement.");
};

const assertCanCheckIn = (controller, event) => {
  const isEventOwner = event.organizer.toString() === controller._id.toString();
  if (!isEventOwner && !isAdmin(controller)) throw forbidden("Non autorisé à valider pour cet événement.");
};

/** Billet d'un invité (liste d'invités / demande acceptée) ou de son accompagnant, sans compte. */
const validateGuestTicket = async (req, res, controller, scanned, scope) => {
  const { token } = scanned;
  const invitation = await Invitation.findOne({ $or: [{ qrCodeToken: token }, { "companions.qrCodeToken": token }] }).populate("event", "name organizer");
  if (!invitation || !invitation.event) throw notFound("QR Code/inscription introuvable.");
  assertTicketEvent(invitation.event, scanned, scope);
  assertCanCheckIn(controller, invitation.event);
  if (invitation.status !== "confirmed") throw badRequest("Cette invitation n'est pas confirmée.");

  const companion = (invitation.companions || []).find((c) => c.qrCodeToken && c.qrCodeToken === token);
  const ticket = companion || invitation;
  if (ticket.checkedInAt) throw conflict("QR code déjà utilisé.");
  Object.assign(ticket, { checkedInAt: new Date(), checkedInBy: controller._id });
  await invitation.save();

  const nom = companion ? companion.name || `Accompagnant de ${invitation.name}` : invitation.name;
  res.json({
    message: "QR code validé",
    participant: { id: invitation._id, nom, email: invitation.email, profession: companion ? `Accompagnant de ${invitation.name}` : "Invité" },
    event: { id: invitation.event._id, name: invitation.event.name },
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

/**
 * GET /events/:id/attendees — liste des inscrits pour l'organisateur, façon répertoire :
 * photo, nom et état de l'entrée uniquement (ni e-mail ni téléphone).
 */
const getAttendees = async (req, res) => {
  const user = requireAuthUser(req);
  assertValidIds(req.params.id);
  const event = await findEventOrFail(req.params.id);
  assertCanEdit(user, event);

  const inscriptions = await Inscription.find({ event: req.params.id })
    .select("participant isValidated validatedAt createdAt")
    .populate("participant", "nom image")
    .lean();
  const attendees = inscriptions
    .filter((i) => i.participant)
    .map((i) => ({
      id: String(i.participant._id),
      nom: i.participant.nom,
      image: i.participant.image || null,
      checkedIn: Boolean(i.isValidated),
      checkedInAt: i.validatedAt || null,
      registeredAt: i.createdAt || null,
    }));

  // Le compteur « N inscrits » vient de event.participants : on y prend aussi les inscrits
  // sans fiche d'inscription (anciens comptes, ajouts manuels) pour que liste et compteur concordent.
  const known = new Set(attendees.map((a) => a.id));
  const missingIds = (event.participants || []).map(String).filter((id) => !known.has(id));
  if (missingIds.length) {
    const users = await User.find({ _id: { $in: missingIds } }).select("nom image").lean();
    for (const u of users) {
      attendees.push({ id: String(u._id), nom: u.nom, image: u.image || null, checkedIn: false, checkedInAt: null, registeredAt: null });
    }
  }

  attendees.sort((a, b) => String(a.nom || "").localeCompare(String(b.nom || ""), "fr"));
  res.json(attendees);
};

// --- Rapports -------------------------------------------------------------------

/** GET /events/:id/report?format=pdf|csv */
const generateEventReport = async (req, res) => {
  const user = requireAuthUser(req);
  assertValidIds(req.params.id);
  const event = await findEventOrFail(req.params.id, { populate: [["category", "name"]], lean: true });
  assertCanEdit(user, event);

  const registered = await Inscription.find({ event: req.params.id })
    .populate("participant", "nom email sexe profession phone")
    .lean();
  const guests = await Invitation.find({ event: req.params.id, status: "confirmed" }).lean();
  const online = event.format === "En ligne";
  // Présence : scan à l'entrée, ou clic sur « Rejoindre » pour un événement uniquement en ligne
  const inscriptions = [
    ...(registered || []).map((i) => (online ? { ...i, isValidated: Boolean(i.joinedAt), validatedAt: i.joinedAt } : i)),
    ...(guests || []).map((g) => ({
      participant: { nom: g.name, email: g.email || "", phone: g.phone || "", profession: "Invité" },
      isValidated: Boolean(online ? g.joinedAt : g.checkedInAt),
      validatedAt: online ? g.joinedAt : g.checkedInAt,
    })),
    ...(guests || []).flatMap((g) =>
      (g.companions || []).map((c) => ({
        participant: { nom: c.name || `Accompagnant de ${g.name}`, email: "", phone: "", profession: `Accompagnant de ${g.name}` },
        isValidated: Boolean(online ? g.joinedAt : c.checkedInAt),
        validatedAt: online ? g.joinedAt : c.checkedInAt,
      }))
    ),
  ];

  if (req.query.format === "csv") {
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename="${toFileName("rapport", event.name, "csv")}"`);
    return res.send(reportService.buildCsvReport(inscriptions));
  }

  res.setHeader("Content-Type", "application/pdf");
  res.setHeader("Content-Disposition", `attachment; filename="${toFileName("rapport", event.name, "pdf")}"`);
  reportService.writePdfReport(res, event, inscriptions);
};

/** POST /events/:id/like — ajoute ou retire l'événement des favoris */
/**
 * Ajoute ou retire l'utilisateur d'une liste de l'événement (likes ou savedBy).
 * Les identifiants sont comparés en texte et dédoublonnés (d'anciennes données ont pu en dupliquer).
 * @returns {Promise<{ event, active: boolean }>}
 */
/**
 * Ajoute ou retire l'utilisateur d'une liste de l'événement (likes, savedBy).
 * Mise à jour atomique ($addToSet / $pull) : deux personnes qui aiment en même temps
 * sont toutes les deux comptées, et un événement ancien ou relayé dont un champ ne
 * passerait plus la validation complète (save()) peut quand même être aimé.
 * @returns {{ active: boolean, count: number }} count : total après l'action
 */
const toggleUserIn = async (req, field) => {
  const { id: userId } = requireAuthUser(req);
  assertValidIds(req.params.id);
  const current = await Event.findById(req.params.id).select(field);
  if (!current) throw notFound(MSG.EVENT_NOT_FOUND);
  const list = current[field] || [];
  const wasIn = list.some((id) => String(id) === String(userId));
  const others = new Set(list.map(String).filter((id) => id !== String(userId)));
  const uid = new mongoose.Types.ObjectId(String(userId));
  await Event.updateOne(
    { _id: req.params.id },
    // $pull retire aussi les anciens doublons et les identifiants enregistrés en texte
    wasIn ? { $pull: { [field]: { $in: [uid, String(userId)] } } } : { $addToSet: { [field]: uid } }
  );
  return { active: !wasIn, count: others.size + (wasIn ? 0 : 1) };
};

/** POST /events/:id/like — « J'aime » (pouce). Renvoie le nouveau total, public. */
const toggleLikeEvent = async (req, res) => {
  const { active, count } = await toggleUserIn(req, "likes");
  res.json({ likesCount: count, likedByMe: active });
};

/** POST /events/:id/save — ajoute ou retire l'événement des favoris (liste privée). */
const toggleSaveEvent = async (req, res) => {
  const { active } = await toggleUserIn(req, "savedBy");
  res.json({ savedByMe: active });
};

/** GET /events/favorites — les événements enregistrés par l'utilisateur (les plus proches d'abord) */
const getFavoriteEvents = async (req, res) => {
  const user = requireAuthUser(req);
  const events = await Event.find({ savedBy: user.id })
    .populate(...POPULATE.organizer)
    .populate(...POPULATE.category)
    .sort({ startDate: 1 })
    .limit(200)
    .lean();
  res.json(access.serializeList(events, user));
};

module.exports = {
  getFavoriteEvents,
  getAllEvents,
  getFeed,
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
  getAttendees,
  generateEventReport,
  toggleLikeEvent,
  toggleSaveEvent,
  getCities,
  getPastEvents,
  regenerateInviteToken,
  joinOnlineEvent,
  assertCanDelete,
  // exportés pour les tests unitaires
  canEditEvent,
  hoursSince,
};
