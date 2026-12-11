import { t, LOCALE } from "@/i18n";

/**
 * Horaires d'un événement en heure du Cameroun (UTC+1, sans heure d'été) — même calcul que le
 * serveur (qrevent-backend/utils/eventTime.js). Le serveur renvoie aussi startsAt / endsAt /
 * joinOpensAt : on les utilise en priorité.
 */
const OFFSET_MIN = 60;
const MIN = 60 * 1000;
export const JOIN_OPENS_BEFORE_MIN = 15;

const doualaDay = (date) => {
  const d = new Date(new Date(date).getTime() + OFFSET_MIN * MIN);
  return { y: d.getUTCFullYear(), m: d.getUTCMonth(), d: d.getUTCDate() };
};
const parseTime = (value) => {
  const m = /^(\d{1,2}):(\d{2})/.exec(String(value || ""));
  return m && Number(m[1]) < 24 && Number(m[2]) < 60 ? { h: Number(m[1]), mi: Number(m[2]) } : null;
};
const instant = (day, t) => new Date(Date.UTC(day.y, day.m, day.d, t.h, t.mi) - OFFSET_MIN * MIN);

export const isOnline = (e) => e?.format === "En ligne" || e?.format === "Hybride";
export const isOnlineOnly = (e) => e?.format === "En ligne";
export const isHybrid = (e) => e?.format === "Hybride";

export const eventStart = (e) => {
  if (e?.startsAt) return new Date(e.startsAt);
  if (!e?.startDate) return null;
  return instant(doualaDay(e.startDate), parseTime(e.time) || { h: 0, mi: 0 });
};

export const eventEnd = (e) => {
  if (e?.endsAt) return new Date(e.endsAt);
  const start = eventStart(e);
  if (!start) return null;
  const hasEndDay = e.endDate && new Date(e.endDate) > new Date(e.startDate);
  const endDay = doualaDay(hasEndDay ? e.endDate : e.startDate);
  const endTime = parseTime(e.endTime);
  if (endTime) {
    const end = instant(endDay, endTime);
    return end <= start ? new Date(end.getTime() + 24 * 60 * MIN) : end;
  }
  if (hasEndDay) return instant(endDay, { h: 23, mi: 59 });
  return new Date(start.getTime() + 3 * 60 * MIN);
};

export const joinOpensAt = (e) => {
  if (e?.joinOpensAt) return new Date(e.joinOpensAt);
  const start = eventStart(e);
  return start ? new Date(start.getTime() - JOIN_OPENS_BEFORE_MIN * MIN) : null;
};

/** "before" | "open" | "ended" */
export const joinState = (e, now = new Date()) => {
  const opens = joinOpensAt(e);
  const end = eventEnd(e);
  if (!opens || !end) return "before";
  if (now < opens) return "before";
  if (now > end) return "ended";
  return "open";
};

const viewerZone = () => {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone;
  } catch {
    return "Africa/Douala";
  }
};

const fmt = (date, zone, opts) => date.toLocaleString(LOCALE, { timeZone: zone, ...opts });

/**
 * « 10:00 à Douala » et, si le visiteur est ailleurs, « 10:00 à Paris ».
 * @returns {{ douala: string, local: string|null, localCity: string|null }}
 */
export const formatTimes = (date) => {
  if (!date) return { douala: "", local: null, localCity: null };
  const douala = fmt(date, "Africa/Douala", { hour: "2-digit", minute: "2-digit" });
  const zone = viewerZone();
  const local = fmt(date, zone, { hour: "2-digit", minute: "2-digit" });
  const sameOffset = fmt(date, zone, { day: "numeric", hour: "2-digit", minute: "2-digit" }) === fmt(date, "Africa/Douala", { day: "numeric", hour: "2-digit", minute: "2-digit" });
  if (sameOffset) return { douala, local: null, localCity: null };
  const city = zone.split("/").pop().replace(/_/g, " ");
  return { douala, local, localCity: city };
};

/** « samedi 12 décembre à 09:45 » (heure du Cameroun). */
export const formatOpening = (date) =>
  date ? fmt(date, "Africa/Douala", { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }) : "";

/** « dans 2 j 3 h », « dans 12 min » */
export const formatCountdown = (date, now = new Date()) => {
  const ms = new Date(date).getTime() - now.getTime();
  if (ms <= 0) return "maintenant";
  const min = Math.ceil(ms / MIN);
  if (min < 60) return t("dans {0} min", min);
  const h = Math.floor(min / 60);
  if (h < 24) return `dans ${h} h ${String(min % 60).padStart(2, "0")}`;
  return t("dans {0} j {1} h", Math.floor(h / 24), h % 24);
};
