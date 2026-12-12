/**
 * Gabarit de l'e-mail de confirmation d'inscription.
 * Extrait du contrôleur pour séparer présentation et logique métier.
 */

const HTML_ESCAPES = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };

/** Neutralise les caractères HTML des données saisies par les utilisateurs. */
const escapeHtml = (value) => String(value ?? "").replace(/[&<>"']/g, (c) => HTML_ESCAPES[c]);

// Textes de l'e-mail, en français et en anglais (langue du participant)
const TEXT = {
  fr: {
    locale: "fr-FR",
    hello: (name) => `Bonjour ${name},`,
    registered: (event, date) => `Vous êtes inscrit à ${event} (${date}).`,
    confirmed: (event) => `Votre inscription à l'événement <strong>${event}</strong> a été confirmée avec succès.`,
    date: "Date :",
    place: "Lieu :",
    qr: "Votre QR Code d'accès est disponible dans l'application.",
    showIt: "Veuillez le présenter à l'entrée.",
    thanks: "Merci de votre confiance !",
    rights: "Tous droits réservés.",
    subject: (event) => `Confirmation: ${event}`,
  },
  en: {
    locale: "en-GB",
    hello: (name) => `Hello ${name},`,
    registered: (event, date) => `You are registered for ${event} (${date}).`,
    confirmed: (event) => `Your registration for the event <strong>${event}</strong> has been confirmed.`,
    date: "Date:",
    place: "Venue:",
    qr: "Your QR access code is available in the app.",
    showIt: "Please show it at the entrance.",
    thanks: "Thank you for your trust!",
    rights: "All rights reserved.",
    subject: (event) => `Confirmation: ${event}`,
  },
};
const textFor = (lang) => TEXT[lang] || TEXT.fr;

const formatDate = (date, T) => new Date(date).toLocaleDateString(T.locale);

const buildText = ({ participantName, event, hasQrCode }, T) => {
  const intro = `${T.hello(participantName)}\n\n${T.registered(event.name, formatDate(event.startDate, T))}`;
  return hasQrCode ? `${intro}\n\n${T.qr}` : intro;
};

const buildHtml = ({ participantName, event, hasQrCode }, T) => {
  const name = escapeHtml(participantName);
  const qrBlock = hasQrCode
    ? `<p style="margin-top: 20px; font-weight: bold; color: #3b82f6;">${T.qr}</p>
       <p>${T.showIt}</p>`
    : "";

  return `
  <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; border: 1px solid #e5e7eb; border-radius: 8px; overflow: hidden;">
    <div style="background: linear-gradient(to right, #3b82f6, #4ade80); padding: 20px; text-align: center;">
      <h1 style="color: white; margin: 0; font-size: 24px;">Qr-Event</h1>
    </div>
    <div style="padding: 20px; background-color: #ffffff;">
      <h2 style="color: #1f2937; margin-top: 0;">${T.hello(name)}</h2>
      <p style="color: #4b5563; line-height: 1.6;">
        ${T.confirmed(escapeHtml(event.name))}
      </p>
      <div style="background-color: #f3f4f6; padding: 15px; border-radius: 6px; margin: 20px 0;">
        <p style="margin: 5px 0; color: #374151;"><strong>📅 ${T.date}</strong> ${formatDate(event.startDate, T)}</p>
        <p style="margin: 5px 0; color: #374151;"><strong>📍 ${T.place}</strong> ${escapeHtml(event.city)}</p>
      </div>
      ${qrBlock}
      <p style="color: #4b5563; margin-top: 20px;">${T.thanks}</p>
    </div>
    <div style="background-color: #f9fafb; padding: 15px; text-align: center; font-size: 12px; color: #9ca3af;">
      &copy; ${new Date().getFullYear()} Qr-Event. ${T.rights}
    </div>
  </div>`;
};

/**
 * @param {"fr"|"en"} [p.lang] langue du participant
 * @returns {{subject: string, text: string, html: string}}
 */
const buildRegistrationEmail = ({ participantName, event, hasQrCode, lang }) => {
  const T = textFor(lang);
  return {
    subject: T.subject(event.name),
    text: buildText({ participantName, event, hasQrCode }, T),
    html: buildHtml({ participantName, event, hasQrCode }, T),
  };
};

module.exports = { buildRegistrationEmail, escapeHtml };
