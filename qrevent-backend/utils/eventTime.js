/**
 * Horaires d'un événement, en heure du Cameroun (Africa/Douala = UTC+1, sans heure d'été).
 *
 * En base : startDate / endDate = le jour (souvent minuit UTC), time / endTime = "HH:MM".
 * Ces fonctions donnent l'instant exact de début et de fin, utilisé pour le bouton
 * « Rejoindre », les rappels et l'état « terminé ».
 */
const DOUALA_OFFSET_MIN = 60;
const MIN = 60 * 1000;
const DEFAULT_DURATION_MIN = 3 * 60; // sans heure de fin : 3 h
const JOIN_OPENS_BEFORE_MIN = 15;

/** Jour (année, mois, jour) tel qu'on le lit au Cameroun. */
const doualaDay = (date) => {
  const d = new Date(new Date(date).getTime() + DOUALA_OFFSET_MIN * MIN);
  return { y: d.getUTCFullYear(), m: d.getUTCMonth(), d: d.getUTCDate() };
};

const parseTime = (value) => {
  const match = /^(\d{1,2}):(\d{2})/.exec(String(value || ""));
  if (!match) return null;
  const h = Number(match[1]);
  const mi = Number(match[2]);
  return h < 24 && mi < 60 ? { h, mi } : null;
};

/** Instant UTC d'un jour + heure exprimés en heure du Cameroun. */
const doualaInstant = (day, time) => new Date(Date.UTC(day.y, day.m, day.d, time.h, time.mi) - DOUALA_OFFSET_MIN * MIN);

/** Début de l'événement (minuit si l'heure n'est pas renseignée). */
const eventStart = (event) => {
  if (!event?.startDate) return null;
  return doualaInstant(doualaDay(event.startDate), parseTime(event.time) || { h: 0, mi: 0 });
};

/** Fin de l'événement. */
const eventEnd = (event) => {
  const start = eventStart(event);
  if (!start) return null;
  const startDay = doualaDay(event.startDate);
  const hasEndDay = event.endDate && new Date(event.endDate) > new Date(event.startDate);
  const endDay = hasEndDay ? doualaDay(event.endDate) : startDay;
  const endTime = parseTime(event.endTime);

  if (endTime) {
    let end = doualaInstant(endDay, endTime);
    if (end <= start) end = new Date(end.getTime() + 24 * 60 * MIN); // ex. 22:00 → 02:00
    return end;
  }
  if (hasEndDay) return doualaInstant(endDay, { h: 23, mi: 59 });
  return new Date(start.getTime() + DEFAULT_DURATION_MIN * MIN);
};

/** Fenêtre d'ouverture du bouton « Rejoindre » : 15 min avant le début → fin. */
const joinWindow = (event) => {
  const start = eventStart(event);
  const end = eventEnd(event);
  if (!start || !end) return null;
  return { opensAt: new Date(start.getTime() - JOIN_OPENS_BEFORE_MIN * MIN), start, end };
};

const isOnline = (event) => event?.format === "En ligne" || event?.format === "Hybride";
const isOnlineOnly = (event) => event?.format === "En ligne";
const hasVenue = (event) => !isOnlineOnly(event);

module.exports = {
  DOUALA_OFFSET_MIN,
  JOIN_OPENS_BEFORE_MIN,
  eventStart,
  eventEnd,
  joinWindow,
  isOnline,
  isOnlineOnly,
  hasVenue,
  parseTime,
};
