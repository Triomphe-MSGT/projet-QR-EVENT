import { t } from "@/i18n";
/**
 * Règles de sélection des événements affichés (fonctions pures, testées unitairement).
 */
const DAY_MS = 24 * 60 * 60 * 1000;

/** Filtres rapides par période proposés sur l'accueil mobile. */
export const DATE_PERIODS = [
  { key: "month", label: t("Ce mois") },
  { key: "week", label: t("Cette semaine") },
  { key: "today", label: t("Aujourd'hui") },
  { key: "tomorrow", label: t("Demain") },
];

export const getEventDate = (event) => new Date(event.startDate || event.date);

/** Date de fin (événement sur plusieurs jours) ; à défaut, la date de début. */
export const getEventEndDate = (event) => {
  const start = getEventDate(event);
  const end = event.endDate ? new Date(event.endDate) : null;
  return end && !Number.isNaN(end.getTime()) && end > start ? end : start;
};

const startOfDay = (date) => new Date(date.getFullYear(), date.getMonth(), date.getDate());

/**
 * Événements à venir (à partir d'aujourd'hui 0 h), éventuellement d'une catégorie,
 * triés du plus proche au plus lointain.
 */
export const getUpcomingEvents = (events, { category = "Tout", now = new Date() } = {}) => {
  const today = startOfDay(now);
  return (events || [])
    .filter((event) => getEventEndDate(event) >= today)
    .filter((event) => category === "Tout" || event.category?.name === category)
    .sort((a, b) => getEventDate(a) - getEventDate(b));
};

/** Bornes [début, fin] de chaque période, calculées à partir d'aujourd'hui. */
const periodRange = (period, now) => {
  const today = startOfDay(now);
  const ms = today.getTime();
  switch (period) {
    case "today":
      return [today, new Date(ms + DAY_MS - 1)];
    case "tomorrow":
      return [new Date(ms + DAY_MS), new Date(ms + 2 * DAY_MS - 1)];
    case "week":
      return [today, new Date(ms + 7 * DAY_MS)];
    case "month":
      return [today, new Date(today.getFullYear(), today.getMonth() + 1, today.getDate())];
    default:
      return null;
  }
};

/** Garde les événements de la période choisie ; sans période, renvoie la liste telle quelle. */
export const filterByPeriod = (events, period, now = new Date()) => {
  const range = period && periodRange(period, now);
  if (!range || !events) return events;
  const [start, end] = range;
  // Un événement sur plusieurs jours compte dès qu'il se déroule pendant la période.
  return events.filter((event) => getEventDate(event) <= end && getEventEndDate(event) >= start);
};

export const getEventTitle = (event) => event.title || event.name;
export const getEventInitial = (event, fallback = "E") => (getEventTitle(event) || fallback).charAt(0).toUpperCase();
export const getEventCover = (event) => event.coverImage || event.imageUrl;
export const getEventPlace = (event) => event.location || event.city || t("Lieu à confirmer");
