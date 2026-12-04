/**
 * Champs d'événement acceptés depuis le formulaire, nettoyés et convertis.
 * Avant : tout le corps de la requête était recopié tel quel (on pouvait par exemple
 * réécrire la liste des inscrits ou l'organisateur d'un événement).
 */
const { badRequest } = require("./httpError");
const { normalizeUrl, normalizePhone } = require("./contact");
const { parseTime } = require("./eventTime");
const { normalizeCity } = require("./city");

const ALLOWED = [
  "name", "type", "startDate", "endDate", "time", "endTime", "city", "neighborhood", "country",
  "description", "price", "category", "qrOption", "visibility", "format",
  "onlineLink", "onlineInstructions", "replayUrl", "capacity", "privateAccess",
  "ticketColor", "ticketNote", "paymentMode", "whatsappNumber",
];
// Champs qu'on peut vider (une valeur vide les efface au lieu d'être ignorée)
const CLEARABLE = ["endDate", "endTime", "neighborhood", "onlineLink", "onlineInstructions", "replayUrl", "capacity", "ticketColor", "ticketNote", "whatsappNumber"];

const isEmpty = (v) => v === "" || v === null || v === "null" || v === "undefined";

/**
 * @param {object} body  corps de la requête (FormData → chaînes)
 * @returns {object} champs à enregistrer ; un champ vidé vaut null
 */
const pickEventFields = (body = {}) => {
  const out = {};
  for (const key of ALLOWED) {
    if (!(key in body)) continue;
    const value = body[key];
    if (isEmpty(value)) {
      if (CLEARABLE.includes(key)) out[key] = null;
      continue;
    }
    out[key] = typeof value === "string" ? value.trim() : value;
  }

  if (out.onlineLink) {
    const url = normalizeUrl(out.onlineLink);
    if (!url) throw badRequest("Le lien de connexion n'est pas valide (exemple : https://zoom.us/j/…).");
    out.onlineLink = url;
  }
  if (out.replayUrl) {
    const url = normalizeUrl(out.replayUrl);
    if (!url) throw badRequest("Le lien de rediffusion n'est pas valide.");
    out.replayUrl = url;
  }
  for (const key of ["time", "endTime"]) {
    if (out[key] && !parseTime(out[key])) throw badRequest("Heure invalide (format HH:MM).");
  }
  if (out.capacity != null) {
    const capacity = Number(out.capacity);
    if (!Number.isInteger(capacity) || capacity < 1) throw badRequest("Le nombre de places doit être un entier positif.");
    out.capacity = capacity;
  }
  if (out.price != null) out.price = Number(out.price);
  if (out.ticketColor && !/^#[0-9a-fA-F]{6}$/.test(out.ticketColor)) throw badRequest("Couleur du billet invalide.");
  if (out.ticketNote) out.ticketNote = out.ticketNote.slice(0, 80);
  if (out.city) out.city = normalizeCity(out.city);
  if (out.paymentMode && !["whatsapp", "online"].includes(out.paymentMode)) throw badRequest("Mode de paiement invalide.");
  if (out.whatsappNumber) {
    const phone = normalizePhone(out.whatsappNumber);
    if (!phone) throw badRequest("Le numéro WhatsApp n'est pas valide (exemple : 6 90 12 34 56).");
    out.whatsappNumber = phone;
  }
  if (out.format === "En ligne") {
    out.city = null;
    out.neighborhood = null;
  }
  return out;
};

/** La ville est obligatoire sauf pour un événement uniquement en ligne. */
const assertVenue = (event) => {
  if (event.format !== "En ligne" && !event.city) throw badRequest("Indiquez la ville de l'événement.");
};

module.exports = { pickEventFields, assertVenue, ALLOWED, CLEARABLE };
