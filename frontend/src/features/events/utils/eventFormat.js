/**
 * Mise en forme des événements pour l'affichage (fonctions pures).
 */
import { getEventDate } from "./eventFilters";

const fr = (date, options) => date.toLocaleDateString("fr-FR", options);
const capitalize = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);

/** « Sam. 14 déc. · 20:00 » */
export const formatEventWhen = (event) => {
  const raw = event.startDate || event.date;
  if (!raw) return "Date à confirmer";
  const date = getEventDate(event);
  const day = capitalize(fr(date, { weekday: "short", day: "numeric", month: "short" }));
  return event.time ? `${day} · ${event.time}` : day;
};

/** « samedi 14 décembre 2026 » */
export const formatEventLongDate = (event) => {
  const raw = event.startDate || event.date;
  if (!raw) return "Date à confirmer";
  return capitalize(fr(getEventDate(event), { weekday: "long", day: "numeric", month: "long", year: "numeric" }));
};

/** Jour et mois abrégé pour la pastille de date : { day: "14", month: "DÉC." } */
export const getDateBadge = (event) => {
  const raw = event.startDate || event.date;
  if (!raw) return { day: "–", month: "" };
  const date = getEventDate(event);
  return { day: String(date.getDate()), month: fr(date, { month: "short" }).replace(".", "").toUpperCase() };
};

/** « Gratuit » ou « 5 000 F » (espace insécable normalisée). */
export const formatPrice = (price) => {
  if (!price) return "Gratuit";
  return `${Number(price).toLocaleString("fr-FR").replace(/\s/g, " ")} F`;
};

/** Vrai si l'heure de début est dépassée (fin de journée si l'heure est absente). */
export const isEventPast = (event, now = new Date()) => {
  const raw = event.startDate || event.date;
  if (!raw) return false;
  const start = new Date(raw);
  if (event.time) {
    const [h, m] = event.time.split(":");
    start.setHours(parseInt(h, 10) || 0, parseInt(m, 10) || 0, 0, 0);
  } else {
    start.setHours(23, 59, 59, 999);
  }
  return now > start;
};

export const getEventId = (event) => event._id || event.id;
export const getCategoryName = (event) => event.category?.name || "";
