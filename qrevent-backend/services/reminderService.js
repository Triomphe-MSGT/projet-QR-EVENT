/**
 * Rappels automatiques, vérifiés toutes les 5 minutes :
 *  - la veille (24 h avant)            → inscrits et invités confirmés (tous les événements)
 *  - 15 minutes avant (en ligne)       → « Ça commence, rejoignez-nous »
 *  - lien de connexion manquant (en ligne, 36 h avant) → l'organisateur
 *
 * Chaque rappel n'est envoyé qu'une fois (drapeau posé de façon atomique dans `reminders`).
 * Si la date ou l'heure change, les drapeaux sont remis à zéro (voir updateEvent).
 * Attention : sur un hébergement qui se met en veille, le serveur doit rester éveillé
 * (ping /api/health) pour que les rappels partent à l'heure.
 */
const Event = require("../models/event");
const User = require("../models/user");
const { notifyAudience } = require("./audienceService");
const { notifyUser } = require("./notificationService");
const { sendEmail } = require("./emailService");
const { buildSimpleEmail } = require("../templates/simpleEmail");
const { eventStart, isOnline } = require("../utils/eventTime");
const { siteUrl } = require("../utils/publicUrl");
const logger = require("../utils/logger");

const MIN = 60 * 1000;
const HOUR = 60 * MIN;
const CHECK_EVERY_MS = 5 * MIN;

const whenText = (start) =>
  start.toLocaleString("fr-FR", { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", timeZone: "Africa/Douala" });

/** Pose le drapeau ; renvoie true seulement pour le premier appel (pas de doublon). */
const claim = async (event, key, now) => {
  const path = `reminders.${key}`;
  const res = await Event.updateOne({ _id: event._id, [path]: { $exists: false } }, { $set: { [path]: now } });
  return (res.modifiedCount ?? res.nModified ?? 0) === 1;
};

/**
 * Décide quels rappels envoyer pour un événement à l'instant `now` (fonction pure, testée).
 * @returns {string[]} parmi "dayBefore", "soon", "missingLink"
 */
const dueReminders = (event, now = new Date()) => {
  const start = eventStart(event);
  if (!start) return [];
  const until = start.getTime() - now.getTime();
  const sent = event.reminders || {};
  const due = [];
  if (!sent.dayBefore && until <= 24 * HOUR && until > 2 * HOUR) due.push("dayBefore");
  if (isOnline(event) && !sent.soon && until <= 20 * MIN && until > -10 * MIN) due.push("soon");
  if (isOnline(event) && !event.onlineLink && !sent.missingLink && until <= 36 * HOUR && until > 0) due.push("missingLink");
  return due;
};

const sendDayBefore = (io, event, start) =>
  notifyAudience(io, event, {
    title: `Rappel : ${event.name}`,
    message: isOnline(event)
      ? `« ${event.name} » a lieu ${whenText(start)}, en ligne. Le bouton « Rejoindre » s'activera 15 minutes avant le début.`
      : `« ${event.name} » a lieu ${whenText(start)}${event.city ? ` à ${event.city}` : ""}. Pensez à votre billet QR.`,
  });

const sendSoon = (io, event) =>
  notifyAudience(io, event, {
    title: `C'est bientôt : ${event.name}`,
    message: `« ${event.name} » commence dans quelques minutes. Touchez « Rejoindre » sur la page de l'événement.`,
    buttonText: "Rejoindre",
  });

const sendMissingLink = async (io, event) => {
  const organizer = await User.findById(event.organizer).select("nom email lang").lean();
  if (!organizer) return;
  const message = `Ajoutez le lien de connexion (Zoom, Meet…) de « ${event.name} » : vos inscrits en auront besoin pour rejoindre.`;
  await notifyUser(io, { recipient: organizer._id, sender: organizer._id, message, link: `/createevent?edit=${event._id}` });
  if (organizer.email) {
    const mail = buildSimpleEmail({
      title: `Lien de connexion manquant : ${event.name}`,
      lines: [`Bonjour ${organizer.nom || ""},`, message],
      buttonText: "Ajouter le lien",
      buttonUrl: `${siteUrl()}/createevent?edit=${event._id}`,
      lang: organizer.lang,
    });
    await sendEmail(organizer.email, `Lien de connexion manquant : ${event.name}`, mail.text, mail.html, { lang: organizer.lang });
  }
};

/** Un passage : cherche les événements proches et envoie les rappels dus. */
const runReminderCycle = async (io, now = new Date()) => {
  const from = new Date(now.getTime() - 2 * 24 * HOUR);
  const to = new Date(now.getTime() + 3 * 24 * HOUR);
  const events = await Event.find({ startDate: { $gte: from, $lte: to } })
    .select("name slug startDate endDate time endTime format city onlineLink organizer participants reminders")
    .lean();

  let sent = 0;
  for (const event of events) {
    for (const kind of dueReminders(event, now)) {
      try {
        if (!(await claim(event, kind, now))) continue;
        if (kind === "dayBefore") await sendDayBefore(io, event, eventStart(event));
        if (kind === "soon") await sendSoon(io, event);
        if (kind === "missingLink") await sendMissingLink(io, event);
        sent += 1;
      } catch (err) {
        logger.error(`Rappel ${kind} pour « ${event.name} » :`, err.message);
      }
    }
  }
  // Événements relayés : e-mails d'intérêt en attente (au plus un par jour et par organisateur)
  try {
    sent += await require("./relayService").flushDue(now);
  } catch (err) {
    logger.error("E-mails d'intérêt :", err.message);
  }
  return sent;
};

/** Démarre la vérification périodique (pas en test). */
const startReminders = (io) => {
  if (process.env.NODE_ENV === "test") return null;
  const tick = () => runReminderCycle(io).catch((err) => logger.error("Cycle de rappels :", err.message));
  setTimeout(tick, 30 * 1000).unref?.();
  const timer = setInterval(tick, CHECK_EVERY_MS);
  timer.unref?.();
  return timer;
};

module.exports = { startReminders, runReminderCycle, dueReminders };
