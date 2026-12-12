const express = require("express");
const eventsController = require("../controllers/events");
const invitationsController = require("../controllers/invitations");
const bulkDeleteController = require("../controllers/eventBulkDelete");
const historyController = require("../controllers/historyController");
const { userExtractor, authorize } = require("../utils/middleware");
const { rateLimit } = require("../utils/rateLimit");
const createUpload = require("../utils/multerConfig");
const Event = require("../models/event");
const { isSlug } = require("../utils/eventSlug");
const { checkImageSizes } = require("../utils/uploadChecks");

// Middleware Multer pour l'upload d'images des événements
const upload = createUpload("events", { allowVideo: true });
// Affiche de l'événement, image de fond du billet et courte vidéo de présentation (facultatives)
const eventImages = [
  upload.fields([
    { name: "image", maxCount: 1 },
    { name: "ticketImage", maxCount: 1 },
    { name: "video", maxCount: 1 },
  ]),
  checkImageSizes,
];

// Création du routeur Express
const router = express.Router();

// Toutes les routes /:id acceptent aussi l'adresse lisible (« concert-jazz-douala »)
router.param("id", async (req, res, next, id) => {
  try {
    if (isSlug(id)) {
      const event = await Event.findOne({ slug: id }).select("_id").lean();
      if (event) req.params.id = String(event._id);
    }
    next();
  } catch (err) {
    next(err);
  }
});

/* =========================================================
   1. Routes spécifiques pour l'organisateur connecté
   ========================================================= */

/**
 * GET /api/events/organizer/me
 * Récupère les événements créés par l'organisateur connecté
 * Accessible uniquement par un organisateur
 */
router.get(
  "/organizer/me",
  userExtractor,
  authorize(["Organisateur", "Administrateur"]),
  eventsController.getEventsByOrganizer
);

/**
 * POST /api/events/validate-qr
 * Valide un QR Code pour un événement spécifique
 * Accessible par les organisateurs et les administrateurs
 */
router.post(
  "/validate-qr",
  userExtractor,
  authorize(["Administrateur", "Organisateur"]),
  eventsController.validateQRCodeWithEventName
);

/* =========================================================
   2. Routes publiques
   ========================================================= */

/**
 * GET /api/events/cities
 * Récupère toutes les villes uniques présentes dans la base de données
 */
router.get("/cities", eventsController.getCities);

/**
 * GET /api/events/past
 * Événements publics terminés (page « Événements passés »)
 */
router.get("/past", eventsController.getPastEvents);

/**
 * GET /api/events/favorites
 * Événements aimés par l'utilisateur connecté (page « Mes favoris »)
 */
router.get("/favorites", userExtractor, eventsController.getFavoriteEvents);

/**
 * GET /api/events/feed?page=1&limit=10
 * Fil « Voir le fil » : catégories préférées de l'utilisateur d'abord, puis par date
 */
router.get("/feed", userExtractor, eventsController.getFeed);

/**
 * Historique de l'organisateur (événements terminés depuis plus de 2 jours, résumés)
 * GET /api/events/history · DELETE /api/events/history/:archiveId
 */
router.get("/history", userExtractor, authorize(["Organisateur", "Administrateur"]), historyController.listHistory);
router.delete("/history/:archiveId", userExtractor, authorize(["Organisateur", "Administrateur"]), historyController.deleteHistoryItem);

/** Suppression groupée : GET = aperçu, POST = suppression (avant les routes /:id) */
router.get("/bulk-delete", userExtractor, authorize(["Organisateur", "Administrateur"]), bulkDeleteController.preview);
router.post("/bulk-delete", userExtractor, authorize(["Organisateur", "Administrateur"]), bulkDeleteController.bulkDelete);

/**
 * GET /api/events/
 * Récupère tous les événements
 * Peut être utilisé par tout utilisateur connecté
 */
router.get("/", userExtractor, eventsController.getAllEvents);

/* =========================================================
   3. Routes de création
   ========================================================= */

/**
 * POST /api/events/
 * Crée un nouvel événement
 * Accessible uniquement par les administrateurs et organisateurs
 * Upload d'une image via multer
 */
router.post(
  "/",
  userExtractor,
  authorize(["Administrateur", "Organisateur"]),
  eventImages,
  eventsController.createEvent
);

/* =========================================================
   4. Routes spécifiques avec /:id
   Ces routes doivent être définies avant la route générique /:id
   ========================================================= */

/**
 * GET /api/events/:id/report
 * Génère un rapport PDF pour un événement spécifique
 * Accessible par les administrateurs et organisateurs
 */
router.get(
  "/:id/report",
  userExtractor,
  authorize(["Administrateur", "Organisateur"]),
  eventsController.generateEventReport
);

/**
 * GET /api/events/:id/validated-attendees
 * Récupère la liste des participants validés d'un événement
 */
router.get(
  "/:id/validated-attendees",
  userExtractor,
  authorize(["Administrateur", "Organisateur"]),
  eventsController.getValidatedAttendees
);

/** GET /api/events/:id/attendees — inscrits (photo, nom, état de l'entrée) pour l'organisateur */
router.get("/:id/attendees", userExtractor, authorize(["Administrateur", "Organisateur"]), eventsController.getAttendees);

/**
 * POST /api/events/:id/register
 * Permet à un utilisateur de s'inscrire à un événement
 */
router.post("/:id/register", userExtractor, eventsController.registerToEvent);

/* =========================================================
   Événements en ligne et privés
   ========================================================= */

// Bouton « Rejoindre » (inscrits, de 15 min avant le début à la fin ; replay ensuite)
router.get("/:id/join", userExtractor, eventsController.joinOnlineEvent);
// Nouveau lien d'invitation (l'ancien ne fonctionne plus)
router.post("/:id/invite-token", userExtractor, eventsController.regenerateInviteToken);

// Liste d'invités (organisateur / administrateur)
router.get("/:id/invitations", userExtractor, invitationsController.listInvitations);
router.post("/:id/invitations", userExtractor, invitationsController.addInvitations);
router.post("/:id/invitations/remind", userExtractor, invitationsController.remindInvitations);
router.get("/:id/invitations/:invId", userExtractor, invitationsController.getInvitation);
router.patch("/:id/invitations/:invId", userExtractor, invitationsController.updateInvitation);
router.delete("/:id/invitations/:invId", userExtractor, invitationsController.deleteInvitation);

// « Demander une invitation » (visiteur avec le lien de l'événement)
router.post(
  "/:id/requests",
  rateLimit({ name: "invitation-request", windowMs: 60 * 60 * 1000, max: 10 }),
  userExtractor,
  invitationsController.requestInvitation
);

/**
 * POST /api/events/:id/like
 * Permet à un utilisateur de liker/unliker un événement
 */
router.post("/:id/like", userExtractor, eventsController.toggleLikeEvent);

/** POST /api/events/:id/save — ajoute ou retire l'événement des favoris (signet) */
router.post("/:id/save", userExtractor, eventsController.toggleSaveEvent);

/**
 * DELETE /api/events/:id/register
 * Permet à un utilisateur de se désinscrire d'un événement
 */
router.delete(
  "/:id/register",
  userExtractor,
  eventsController.unregisterFromEvent
);

/**
 * POST /api/events/:id/participants
 * Ajoute manuellement un participant à un événement
 */
router.post(
  "/:id/participants",
  userExtractor,
  authorize(["Administrateur", "Organisateur"]),
  eventsController.addParticipant
);

/**
 * DELETE /api/events/:id/participants/:participantId
 * Retire un participant d'un événement
 */
router.delete(
  "/:id/participants/:participantId",
  userExtractor,
  authorize(["Administrateur", "Organisateur"]),
  eventsController.removeParticipant
);

/* =========================================================
   5. Routes génériques avec /:id
   Ces routes doivent toujours être définies en dernier
   ========================================================= */

/**
 * GET /api/events/:id
 * Récupère un événement par son ID
 */
router.get("/:id", userExtractor, eventsController.getEventById);

/**
 * POST /api/events/:id/interest
 * Événement relayé : « Je suis intéressé » (compté une fois par personne) → lien de l'annonce d'origine
 */
router.post("/:id/interest", userExtractor, require("../controllers/relay").interest);

/**
 * POST /api/events/:id/contact
 * Événement relayé : écrit à l'organisateur par e-mail au nom de l'utilisateur connecté
 * (une fois par personne et par événement ; 5 messages par heure et par adresse IP au plus)
 */
router.post(
  "/:id/contact",
  rateLimit({ name: "relay-contact", windowMs: 60 * 60 * 1000, max: 5 }),
  userExtractor,
  require("../controllers/relay").contact
);

/**
 * PUT /api/events/:id
 * Met à jour un événement spécifique
 * Accessible uniquement par les administrateurs et organisateurs
 * Upload d'une image via multer
 */
router.put(
  "/:id",
  userExtractor,
  authorize(["Administrateur", "Organisateur"]),
  eventImages,
  eventsController.updateEvent
);

/**
 * DELETE /api/events/:id
 * Supprime un événement spécifique
 * Accessible uniquement par les administrateurs et organisateurs
 */
router.delete(
  "/:id",
  userExtractor,
  authorize(["Administrateur", "Organisateur"]),
  eventsController.deleteEvent
);

// Export du routeur
module.exports = router;
