/**
 * Mise en forme des événements pour l'affichage (fonctions pures).
 */
import { getEventDate, getEventEndDate } from "./eventFilters";
import { eventEnd, isOnline } from "./eventTime";
import { t, LOCALE } from "@/i18n";

const fr = (date, options) => date.toLocaleDateString(LOCALE, options);
const capitalize = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);

const sameDay = (a, b) => a.toDateString() === b.toDateString();

/** Vrai si l'événement se déroule sur plusieurs jours. */
export const isMultiDay = (event) => {
  if (!(event.startDate || event.date) || !event.endDate) return false;
  return !sameDay(getEventDate(event), getEventEndDate(event));
};

/** « Sam. 14 déc. · 20:00 », ou « 20 – 28 déc. » pour un événement sur plusieurs jours. */
export const formatEventWhen = (event) => {
  const raw = event.startDate || event.date;
  if (!raw) return t("Date à confirmer");
  const date = getEventDate(event);
  if (isMultiDay(event)) {
    const end = getEventEndDate(event);
    const sameMonth = date.getMonth() === end.getMonth() && date.getFullYear() === end.getFullYear();
    const from = sameMonth ? String(date.getDate()) : fr(date, { day: "numeric", month: "short" });
    return `${from} – ${fr(end, { day: "numeric", month: "short" })}`;
  }
  const day = capitalize(fr(date, { weekday: "short", day: "numeric", month: "short" }));
  return event.time ? `${day} · ${event.time}` : day;
};

/** « Samedi 14 décembre 2026 », ou « Du dimanche 20 au lundi 28 décembre 2026 ». */
export const formatEventLongDate = (event) => {
  const raw = event.startDate || event.date;
  if (!raw) return t("Date à confirmer");
  const date = getEventDate(event);
  if (isMultiDay(event)) {
    const end = getEventEndDate(event);
    const sameYear = date.getFullYear() === end.getFullYear();
    const from = fr(date, sameYear ? { weekday: "long", day: "numeric", month: "long" } : { weekday: "long", day: "numeric", month: "long", year: "numeric" });
    return t("Du {0} au {1}", from, fr(end, { weekday: "long", day: "numeric", month: "long", year: "numeric" }));
  }
  return capitalize(fr(date, { weekday: "long", day: "numeric", month: "long", year: "numeric" }));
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
  if (!price) return t("Gratuit");
  return t("{0} F", Number(price).toLocaleString(LOCALE).replace(/\s/g, " "));
};

/** Prix à afficher : pour un événement relayé, le prix tel qu'annoncé par l'organisateur. */
export const priceLabelOf = (event) => {
  if (event?.relayed) {
    if (event.priceInfo) return event.priceInfo;
    return event.price != null ? formatPrice(event.price) : t("Voir l'annonce");
  }
  return formatPrice(event?.price);
};

/**
 * Vrai si l'heure de début est dépassée (fin de journée si l'heure est absente).
 * Un événement sur plusieurs jours n'est terminé qu'après son dernier jour :
 * il reste ouvert aux inscriptions et au scan pendant toute sa durée.
 */
export const isEventPast = (event, now = new Date()) => {
  const raw = event.startDate || event.date;
  if (!raw) return false;
  // En ligne / hybride : on peut s'inscrire et rejoindre jusqu'à la fin
  if (isOnline(event)) return now > eventEnd(event);
  if (isMultiDay(event)) {
    const end = getEventEndDate(event);
    end.setHours(23, 59, 59, 999);
    return now > end;
  }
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
/** Page d'un événement : adresse lisible (« /events/concert-jazz-douala ») quand elle existe. */
export const eventPath = (event) => `/events/${event.slug || getEventId(event)}`;
export const getCategoryName = (event) => event.category?.name || "";
