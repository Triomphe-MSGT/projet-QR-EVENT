/**
 * Gabarit de l'e-mail de confirmation d'inscription.
 * Extrait du contrôleur pour séparer présentation et logique métier.
 */

const HTML_ESCAPES = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };

/** Neutralise les caractères HTML des données saisies par les utilisateurs. */
const escapeHtml = (value) => String(value ?? "").replace(/[&<>"']/g, (c) => HTML_ESCAPES[c]);

const formatDateFr = (date) => new Date(date).toLocaleDateString("fr-FR");

const QR_NOTICE_TEXT = "Votre QR Code d'accès est disponible dans l'application.";

const buildText = ({ participantName, event, hasQrCode }) => {
  const intro = `Bonjour ${participantName},\n\nVous êtes inscrit à ${event.name} (${formatDateFr(event.startDate)}).`;
  return hasQrCode ? `${intro}\n\n${QR_NOTICE_TEXT}` : intro;
};

const buildHtml = ({ participantName, event, hasQrCode }) => {
  const name = escapeHtml(participantName);
  const qrBlock = hasQrCode
    ? `<p style="margin-top: 20px; font-weight: bold; color: #3b82f6;">${QR_NOTICE_TEXT}</p>
       <p>Veuillez le présenter à l'entrée.</p>`
    : "";

  return `
  <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; border: 1px solid #e5e7eb; border-radius: 8px; overflow: hidden;">
    <div style="background: linear-gradient(to right, #3b82f6, #4ade80); padding: 20px; text-align: center;">
      <h1 style="color: white; margin: 0; font-size: 24px;">Qr-Event</h1>
    </div>
    <div style="padding: 20px; background-color: #ffffff;">
      <h2 style="color: #1f2937; margin-top: 0;">Bonjour ${name},</h2>
      <p style="color: #4b5563; line-height: 1.6;">
        Votre inscription à l'événement <strong>${escapeHtml(event.name)}</strong> a été confirmée avec succès.
      </p>
      <div style="background-color: #f3f4f6; padding: 15px; border-radius: 6px; margin: 20px 0;">
        <p style="margin: 5px 0; color: #374151;"><strong>📅 Date :</strong> ${formatDateFr(event.startDate)}</p>
        <p style="margin: 5px 0; color: #374151;"><strong>📍 Lieu :</strong> ${escapeHtml(event.city)}</p>
      </div>
      ${qrBlock}
      <p style="color: #4b5563; margin-top: 20px;">Merci de votre confiance !</p>
    </div>
    <div style="background-color: #f9fafb; padding: 15px; text-align: center; font-size: 12px; color: #9ca3af;">
      &copy; ${new Date().getFullYear()} Qr-Event. Tous droits réservés.
    </div>
  </div>`;
};

/**
 * @returns {{subject: string, text: string, html: string}}
 */
const buildRegistrationEmail = ({ participantName, event, hasQrCode }) => ({
  subject: `Confirmation: ${event.name}`,
  text: buildText({ participantName, event, hasQrCode }),
  html: buildHtml({ participantName, event, hasQrCode }),
});

module.exports = { buildRegistrationEmail, escapeHtml };
