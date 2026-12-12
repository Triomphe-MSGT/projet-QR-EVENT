/**
 * E-mail simple aux couleurs de QR-Event : titre, paragraphes, bouton.
 * Utilisé pour les invitations, rappels et changements d'événement.
 */
const { escapeHtml } = require("./registrationEmail");
const { translate } = require("../utils/i18n");

/**
 * @param {object} p
 * @param {string} p.title       titre affiché
 * @param {string[]} p.lines     paragraphes (texte brut, échappé ici)
 * @param {string} [p.buttonText]
 * @param {string} [p.buttonUrl]
 * @param {"fr"|"en"} [p.lang]  langue du destinataire (textes écrits en français, traduits ici)
 * @returns {{ text: string, html: string }}
 */
// Seuls les liens web (http, https) sont acceptés : jamais « javascript: » ni « data: »
const safeUrl = (url) => (/^https?:\/\//i.test(String(url || "").trim()) ? String(url).trim() : "");

const buildSimpleEmail = ({ title: rawTitle, lines: rawLines = [], buttonText: rawButton, buttonUrl: rawUrl, lang }) => {
  const buttonUrl = safeUrl(rawUrl);
  const title = translate(rawTitle, lang);
  const lines = rawLines.map((line) => translate(line, lang));
  const buttonText = translate(rawButton || "Ouvrir", lang);
  const text = [title, "", ...lines, buttonUrl ? `\n${buttonText}${lang === "en" ? ":" : " :"} ${buttonUrl}` : ""].join("\n");
  const paragraphs = lines
    .map((l) => `<p style="color:#374151;line-height:1.6;margin:0 0 12px">${escapeHtml(l)}</p>`)
    .join("");
  const button = buttonUrl
    ? `<p style="margin:24px 0"><a href="${escapeHtml(buttonUrl)}" style="background:#FF4D3D;color:#fff;text-decoration:none;padding:12px 22px;border-radius:999px;font-weight:bold;display:inline-block">${escapeHtml(buttonText)}</a></p>`
    : "";
  const html = `
  <div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;border:1px solid #eee;border-radius:12px;overflow:hidden">
    <div style="background:linear-gradient(90deg,#FF8A00,#FF4D3D,#E5246B);padding:18px 22px">
      <span style="color:#fff;font-size:20px;font-weight:bold">qrevent</span>
    </div>
    <div style="padding:22px">
      <h2 style="color:#111827;margin:0 0 14px;font-size:20px">${escapeHtml(title)}</h2>
      ${paragraphs}
      ${button}
    </div>
    <div style="background:#fafafa;padding:12px 22px;font-size:12px;color:#9ca3af">© ${new Date().getFullYear()} QR-Event</div>
  </div>`;
  return { text, html };
};

module.exports = { buildSimpleEmail };
