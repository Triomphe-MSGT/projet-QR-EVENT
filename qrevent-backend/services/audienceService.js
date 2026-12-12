/**
 * Prévenir toutes les personnes attendues à un événement :
 *  - les inscrits avec compte → notification dans l'application + e-mail ;
 *  - les invités confirmés (avec ou sans compte) → e-mail avec leur lien personnel.
 */
const User = require("../models/user");
const Invitation = require("../models/invitation");
const { notifyUser } = require("./notificationService");
const { sendEmail } = require("./emailService");
const { buildSimpleEmail } = require("../templates/simpleEmail");
const { siteUrl } = require("../utils/publicUrl");
const logger = require("../utils/logger");

const idOf = (x) => String(x?._id || x);

/**
 * @param {object} io
 * @param {object} event
 * @param {object} msg
 * @param {string} msg.title     titre de l'e-mail
 * @param {string} msg.message   texte court (notification + première ligne de l'e-mail)
 * @param {string[]} [msg.lines] lignes supplémentaires de l'e-mail
 * @param {string} [msg.buttonText]
 * @param {boolean} [msg.email=true]
 * @returns {Promise<{ notified: number, emailed: number }>}
 */
const notifyAudience = async (io, event, { title, message, lines = [], buttonText = "Voir l'événement", email = true }) => {
  const base = siteUrl();
  const eventLink = `/events/${idOf(event)}`;
  let notified = 0;
  let emailed = 0;

  const participantIds = (event.participants || []).map(idOf);
  const users = participantIds.length ? await User.find({ _id: { $in: participantIds } }).select("nom email lang").lean() : [];
  for (const user of users) {
    try {
      await notifyUser(io, { recipient: user._id, sender: event.organizer?._id || event.organizer, message, link: eventLink });
      notified += 1;
      if (email && user.email) {
        const mail = buildSimpleEmail({ title, lines: [`Bonjour ${user.nom || ""},`, message, ...lines], buttonText, buttonUrl: `${base}/events/${event.slug || idOf(event)}`, lang: user.lang });
        await sendEmail(user.email, title, mail.text, mail.html, { lang: user.lang });
        emailed += 1;
      }
    } catch (err) {
      logger.warn("Prévenir un inscrit :", err.message);
    }
  }

  if (email) {
    const guests = await Invitation.find({ event: event._id, status: "confirmed", email: { $exists: true, $ne: null } })
      .select("name email token user")
      .lean();
    for (const guest of guests) {
      if (guest.user && participantIds.includes(idOf(guest.user))) continue; // déjà prévenu
      try {
        const mail = buildSimpleEmail({ title, lines: [`Bonjour ${guest.name},`, message, ...lines], buttonText, buttonUrl: `${base}/i/${guest.token}` });
        await sendEmail(guest.email, title, mail.text, mail.html);
        emailed += 1;
      } catch (err) {
        logger.warn("Prévenir un invité :", err.message);
      }
    }
  }
  return { notified, emailed };
};

module.exports = { notifyAudience };
