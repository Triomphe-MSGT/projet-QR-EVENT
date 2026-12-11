/**
 * Qui peut voir un événement, s'y inscrire, et ce qu'on lui renvoie.
 *
 * Règles :
 *  - un visiteur ne reçoit JAMAIS la liste des inscrits ni le lien de connexion en ligne
 *    (avant : nom, e-mail, sexe et métier de tous les inscrits étaient renvoyés à tout le monde) ;
 *  - un événement privé n'est visible que par son organisateur, un administrateur, ses inscrits,
 *    ses invités, ou quelqu'un qui a le lien secret (?k=…) ;
 *  - un événement privé « sur validation » ou « liste d'invités » ne permet pas l'inscription
 *    directe : il faut une invitation personnelle.
 */
const crypto = require("crypto");
const Invitation = require("../models/invitation");
const Inscription = require("../models/inscription");
const { HttpError, badRequest, forbidden, notFound, conflict } = require("../utils/httpError");
const { eventStart, eventEnd, joinWindow, isOnline } = require("../utils/eventTime");
const { detectPlatform } = require("../utils/contact");

const ROLE_ADMIN = "Administrateur";
const NOT_FOUND = "Événement introuvable.";

const idOf = (x) => (x && (x._id || x.id || x)).toString();
const userIdOf = (user) => (user ? String(user.id || user._id) : null);

const isAdmin = (user) => user?.role === ROLE_ADMIN;
const isOrganizer = (user, event) => Boolean(user && event.organizer) && idOf(event.organizer) === userIdOf(user);
const canManage = (user, event) => isAdmin(user) || isOrganizer(user, event);
const isParticipant = (user, event) =>
  Boolean(user) && (event.participants || []).some((p) => idOf(p) === userIdOf(user));
const isPrivate = (event) => event.visibility === "private";

const sameSecret = (a, b) => {
  if (!a || !b) return false;
  const x = Buffer.from(String(a));
  const y = Buffer.from(String(b));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
};
const hasSecretLink = (event, key) => sameSecret(key, event.inviteToken);

/** Invitation confirmée (ou en cours) liée au compte de l'utilisateur, s'il y en a une. */
const findUserInvitation = (event, user) =>
  user ? Invitation.findOne({ event: event._id, user: userIdOf(user) }).sort({ updatedAt: -1 }).lean() : null;

/**
 * Lève 404 si l'utilisateur ne peut pas voir l'événement (privé sans lien ni invitation).
 * @returns {Promise<{ manage: boolean, registered: boolean, invitation: object|null, viaLink: boolean }>}
 */
const resolveAccess = async (event, user, key) => {
  const manage = canManage(user, event);
  const registered = isParticipant(user, event);
  const viaLink = hasSecretLink(event, key);
  const invitation = await findUserInvitation(event, user);
  if (event.hidden && !manage && !registered && !invitation) throw notFound(NOT_FOUND);
  if (isPrivate(event) && !manage && !registered && !viaLink && !invitation) {
    throw notFound(NOT_FOUND);
  }
  return { manage, registered, invitation, viaLink };
};

/** Places occupées : inscrits avec compte + invités confirmés + leurs accompagnants. */
const takenPlaces = async (event) => {
  const rows = await Invitation.aggregate([
    { $match: { event: event._id, status: "confirmed" } },
    { $group: { _id: null, n: { $sum: { $add: [1, { $size: { $ifNull: ["$companions", []] } }] } } } },
  ]);
  const guests = (rows && rows[0] && rows[0].n) || 0;
  return (event.participants || []).length + guests;
};

const placesLeft = async (event) => {
  if (!event.capacity) return null;
  return Math.max(0, event.capacity - (await takenPlaces(event)));
};

const assertNotFinished = (event) => {
  const end = eventEnd(event);
  if (end && end < new Date()) throw badRequest("Cet événement est terminé.");
};

/** Événement masqué (signalé, organisateur suspendu) : plus aucune inscription ni vente. */
const assertNotHidden = (event) => {
  if (event.hidden) throw forbidden("Cet événement est suspendu : les inscriptions sont fermées.");
};

const assertPlacesLeft = async (event, needed = 1) => {
  const left = await placesLeft(event);
  if (left !== null && left < needed) throw conflict("Cet événement est complet.");
};

/**
 * Vérifie qu'un utilisateur peut s'inscrire directement (inscription gratuite ou paiement).
 * @param {string} key  code du lien secret (?k=), pour un événement privé « lien d'invitation »
 */
const assertCanRegisterDirectly = async (event, user, key) => {
  assertNotHidden(event);
  if (event.relayed) {
    throw badRequest("Cet événement est relayé par QR-Event : les billets et inscriptions se font sur le site de l'organisateur.");
  }
  if (isPrivate(event) && !canManage(user, event)) {
    if (event.privateAccess === "approval" || event.privateAccess === "guestlist") {
      throw forbidden("Cet événement est sur invitation : demandez une invitation à l'organisateur.");
    }
    if (!hasSecretLink(event, key)) throw notFound(NOT_FOUND);
  }
  assertNotFinished(event);
  await assertPlacesLeft(event);
};

/**
 * Réactions vues par l'utilisateur : nombre de « J'aime » (public), et s'il a aimé
 * ou enregistré l'événement. La liste des personnes qui ont enregistré un événement
 * (favoris) est privée : elle n'est jamais envoyée, même à l'organisateur.
 */
const reactionsOf = (event, user) => {
  const has = (list) => Boolean(user) && (list || []).some((id) => idOf(id) === userIdOf(user));
  return {
    likesCount: (event.likes || []).length,
    likedByMe: has(event.likes),
    savedByMe: has(event.savedBy),
  };
};

/** Champs jamais envoyés à un visiteur. */
const PRIVATE_FIELDS = ["participants", "onlineLink", "inviteToken", "reminders", "likes", "whatsappNumber"];

/**
 * Version d'un événement adaptée à celui qui le regarde.
 * L'organisateur et l'administrateur reçoivent tout ; les autres reçoivent l'essentiel
 * + un objet `viewer` (inscrit ? invitation ? bouton Rejoindre ?).
 */
const serializeEvent = async (event, { user, access, withPlaces = true } = {}) => {
  const plain = typeof event.toObject === "function" ? event.toObject() : { ...event };
  const manage = access ? access.manage : canManage(user, plain);
  const registered = access ? access.registered : isParticipant(user, plain);
  const invitation = access?.invitation || null;

  const out = { ...plain };
  out.organizerVerified = Boolean(plain.organizer?.organizerVerified);
  out.participantsCount = (plain.participants || []).length;
  Object.assign(out, reactionsOf(plain, user));
  delete out.savedBy;
  out.hasOnlineLink = Boolean(plain.onlineLink);
  out.onlinePlatform = isOnline(plain) ? detectPlatform(plain.onlineLink) : null;
  if (!manage) {
    PRIVATE_FIELDS.forEach((f) => delete out[f]);
    delete out.hidden;
    // L'e-mail de l'organisateur n'est pas public
    if (out.organizer && typeof out.organizer === "object") out.organizer = { _id: out.organizer._id, nom: out.organizer.nom };
  }
  delete out.reminders;
  if (!isAdmin(user)) publicRelay(out);

  if (withPlaces && plain.capacity) out.placesLeft = await placesLeft(plain);

  const window = joinWindow(plain);
  out.startsAt = eventStart(plain);
  out.endsAt = eventEnd(plain);
  if (isOnline(plain) && window) out.joinOpensAt = window.opensAt;
  // Le lien de rediffusion n'est donné qu'aux inscrits, après l'événement
  if (!manage && !(registered || invitation?.status === "confirmed")) {
    delete out.replayUrl;
    delete out.onlineInstructions; // peut contenir un code d'accès
  }

  out.viewer = {
    isOrganizer: manage,
    registered: registered || invitation?.status === "confirmed",
    invitationStatus: invitation?.status || null,
    invitationToken: invitation?.status === "confirmed" ? invitation.token : null,
  };
  return out;
};

/** Événement relayé : retire ce qui ne doit pas être public (e-mail de l'organisateur, jeton, file d'envoi). */
const publicRelay = (out) => {
  if (!out.relayed) {
    delete out.relayToken;
    delete out.interest;
    return out;
  }
  out.interestCount = out.interest?.total || 0;
  // « Je suis intéressé » peut écrire à l'organisateur par e-mail (adresse jamais envoyée au navigateur)
  out.canEmailOrganizer = Boolean(out.contactVerified && !out.contactOptOut && out.externalOrganizer?.email);
  delete out.interest;
  delete out.relayToken;
  delete out.contactOptOut;
  if (out.externalOrganizer) out.externalOrganizer = { name: out.externalOrganizer.name || null, whatsapp: out.externalOrganizer.whatsapp || null };
  return out;
};

/** Liste publique : sans données des inscrits, avec un simple compteur. */
const serializeList = (events, user = null) =>
  events.map((e) => {
    const out = { ...e, participantsCount: (e.participants || []).length, ...reactionsOf(e, user) };
    PRIVATE_FIELDS.forEach((f) => delete out[f]);
    delete out.savedBy;
    if (out.organizer && typeof out.organizer === "object") out.organizer = { _id: out.organizer._id, nom: out.organizer.nom };
    return publicRelay(out);
  });

/**
 * L'utilisateur peut-il rejoindre maintenant ? Renvoie l'URL à ouvrir ou lève une erreur claire.
 * Avant l'ouverture : 425 avec la date d'ouverture. Après la fin : le replay s'il existe.
 */
const resolveJoinUrl = (event, now = new Date()) => {
  if (!isOnline(event)) throw badRequest("Cet événement n'a pas lieu en ligne.");
  const window = joinWindow(event);
  if (!window) throw badRequest("Date de l'événement à confirmer.");
  if (now > window.end) {
    if (event.replayUrl) return { url: event.replayUrl, kind: "replay" };
    throw badRequest("Cet événement est terminé.");
  }
  if (now < window.opensAt) {
    const err = new HttpError(425, "Le lien n'est pas encore ouvert.");
    err.details = { opensAt: window.opensAt };
    throw err;
  }
  if (!event.onlineLink) throw new HttpError(409, "L'organisateur n'a pas encore communiqué le lien. Réessayez dans un instant.");
  return { url: event.onlineLink, kind: "live" };
};

/** Note la présence (premier clic et dernier clic sur « Rejoindre »). */
const recordJoin = async (Model, filter) => {
  const now = new Date();
  await Model.updateOne(filter, { $set: { lastJoinAt: now } });
  await Model.updateOne({ ...filter, joinedAt: { $exists: false } }, { $set: { joinedAt: now } });
};

const recordInscriptionJoin = (eventId, userId) => recordJoin(Inscription, { event: eventId, participant: userId });

module.exports = {
  publicRelay,
  isAdmin,
  isOrganizer,
  canManage,
  isParticipant,
  isPrivate,
  hasSecretLink,
  resolveAccess,
  takenPlaces,
  placesLeft,
  assertNotFinished,
  assertNotHidden,
  assertPlacesLeft,
  assertCanRegisterDirectly,
  serializeEvent,
  serializeList,
  resolveJoinUrl,
  recordJoin,
  recordInscriptionJoin,
  PRIVATE_FIELDS,
};
