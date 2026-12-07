/**
 * Lecture d'un QR code scanné à l'entrée : renvoie le jeton du billet,
 * ou refuse tout QR qui n'a pas été émis (et chiffré) par la plateforme.
 */
const config = require("../utils/config");
const { badRequest } = require("../utils/httpError");
const { isSealedTicket, openTicket } = require("./ticketCrypto");

const NOT_FROM_PLATFORM = "QR code non reconnu : ce billet n'a pas été émis par QR-Event.";

/** Billets émis avant le chiffrement : QR en JSON clair ({ token, ... }) ou jeton seul. */
const readLegacy = (raw) => {
  try {
    const data = JSON.parse(raw);
    return typeof data?.token === "string" && data.token ? data.token : null;
  } catch {
    return raw;
  }
};

/**
 * @param {string} scanned texte lu par le scanner
 * @returns {{ token: string, eventId: string | null }} eventId null pour un ancien billet
 */
const resolveScannedTicket = (scanned) => {
  const raw = typeof scanned === "string" ? scanned.trim() : "";
  if (!raw) throw badRequest("QR code vide.");

  if (isSealedTicket(raw)) {
    const ticket = openTicket(raw);
    if (!ticket) throw badRequest(NOT_FROM_PLATFORM);
    return ticket;
  }

  const legacyToken = config.QR_ALLOW_LEGACY ? readLegacy(raw) : null;
  if (!legacyToken) throw badRequest(NOT_FROM_PLATFORM);
  return { token: legacyToken, eventId: null };
};

/**
 * Le billet est-il pour l'événement en cours de contrôle ?
 * On compare les identifiants quand le scanner les envoie, sinon le nom (anciennes versions de l'app).
 */
const isForScannedEvent = (ticketEvent, { eventId, eventName }) => {
  if (eventId) return String(ticketEvent._id) === String(eventId);
  return ticketEvent.name === eventName;
};

module.exports = { resolveScannedTicket, isForScannedEvent, NOT_FROM_PLATFORM };
