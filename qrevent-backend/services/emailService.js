/**
 * Envoi des e-mails (codes d'inscription, billets, rappels…), par HTTPS uniquement :
 * l'hébergement gratuit de Render bloque les ports SMTP (25, 465, 587).
 *
 * Fournisseurs, dans l'ordre :
 *  1. API Gmail : le message part des serveurs de Google, depuis l'adresse GMAIL_SENDER
 *     (GMAIL_CLIENT_ID, GMAIL_CLIENT_SECRET, GMAIL_REFRESH_TOKEN, GMAIL_SENDER) ;
 *  2. Brevo (BREVO_API_KEY, BREVO_SENDER_EMAIL), aussi en secours si Gmail échoue ;
 *  3. sinon, mode simulé : le message est seulement écrit dans les journaux.
 */
const axios = require("axios");
const logger = require("../utils/logger");
const { translate } = require("../utils/i18n");

const env = (k) => (process.env[k] || "").trim();
const SENDER_NAME = env("EMAIL_SENDER_NAME") || env("BREVO_SENDER_NAME") || "QR-Event";

const gmailConfigured = () => Boolean(env("GMAIL_CLIENT_ID") && env("GMAIL_CLIENT_SECRET") && env("GMAIL_REFRESH_TOKEN") && env("GMAIL_SENDER"));
const brevoConfigured = () => Boolean(env("BREVO_API_KEY") && env("BREVO_SENDER_EMAIL"));

if (!gmailConfigured() && !brevoConfigured()) {
  logger.warn("⚠️ Aucun fournisseur d'e-mail configuré (Gmail ou Brevo) : mode simulé.");
}

// État des derniers envois, visible dans GET /api/health (aucune adresse complète ni clé)
const emailStatus = { lastSuccessAt: null, lastProvider: null, lastErrorAt: null, lastError: null };
const mask = (email) => (email ? email.replace(/^(.).*(@.*)$/, "$1***$2") : null);

const getEmailStatus = () => ({
  mode: [gmailConfigured() && "gmail", brevoConfigured() && "brevo"].filter(Boolean).join(" puis ") || "simulé (aucun fournisseur configuré)",
  sender: mask(gmailConfigured() ? env("GMAIL_SENDER") : env("BREVO_SENDER_EMAIL")),
  ...emailStatus,
});

const describeError = (error) => {
  const data = error.response?.data;
  const detail = data?.error?.message || data?.error_description || data?.message || (typeof data?.error === "string" ? data.error : null);
  return [error.response?.status, data?.code, detail || error.message].filter(Boolean).join(" · ");
};

// --- Gmail ------------------------------------------------------------------------

let gmailToken = { value: null, expiresAt: 0 };

/** Jeton d'accès Gmail (valable 1 h), renouvelé à partir du jeton de rafraîchissement. */
const gmailAccessToken = async () => {
  if (gmailToken.value && Date.now() < gmailToken.expiresAt - 60000) return gmailToken.value;
  const { data } = await axios.post(
    "https://oauth2.googleapis.com/token",
    new URLSearchParams({
      client_id: env("GMAIL_CLIENT_ID"),
      client_secret: env("GMAIL_CLIENT_SECRET"),
      refresh_token: env("GMAIL_REFRESH_TOKEN"),
      grant_type: "refresh_token",
    }).toString(),
    { headers: { "content-type": "application/x-www-form-urlencoded" }, timeout: 10000 }
  );
  gmailToken = { value: data.access_token, expiresAt: Date.now() + (data.expires_in || 3600) * 1000 };
  return gmailToken.value;
};

const b64 = (s) => Buffer.from(s, "utf8").toString("base64");
/** En-tête encodé (accents) : =?UTF-8?B?...?= */
const encodeHeader = (s) => (/^[\x20-\x7e]*$/.test(s) ? s : `=?UTF-8?B?${b64(s)}?=`);
/** Une adresse e-mail ne doit contenir ni retour à la ligne ni chevrons (injection d'en-têtes). */
const cleanAddress = (s) => String(s || "").replace(/[\r\n<>]/g, "").trim();

/** Message MIME (texte + HTML), encodé en base64url pour l'API Gmail. */
const buildMime = ({ from, to, subject, text, html, replyTo }) => {
  const boundary = `qre_${Date.now().toString(36)}${Math.random().toString(36).slice(2)}`;
  const lines = [
    `From: ${encodeHeader(SENDER_NAME)} <${cleanAddress(from)}>`,
    `To: ${to.split(",").map(cleanAddress).filter(Boolean).join(", ")}`,
    `Subject: ${encodeHeader(String(subject || "").replace(/[\r\n]+/g, " "))}`,
    ...(replyTo ? [`Reply-To: ${cleanAddress(replyTo)}`] : []),
    "MIME-Version: 1.0",
    `Content-Type: multipart/alternative; boundary="${boundary}"`,
    "",
    `--${boundary}`,
    "Content-Type: text/plain; charset=UTF-8",
    "Content-Transfer-Encoding: base64",
    "",
    b64(text || String(html || "").replace(/<[^>]+>/g, " ")),
    `--${boundary}`,
    "Content-Type: text/html; charset=UTF-8",
    "Content-Transfer-Encoding: base64",
    "",
    b64(html || String(text || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/\n/g, "<br>")),
    `--${boundary}--`,
  ];
  return Buffer.from(lines.join("\r\n"), "utf8").toString("base64url");
};

const sendWithGmail = async (to, subject, text, html, { replyTo } = {}) => {
  const token = await gmailAccessToken();
  const { data } = await axios.post(
    "https://gmail.googleapis.com/gmail/v1/users/me/messages/send",
    { raw: buildMime({ from: env("GMAIL_SENDER"), to, subject, text, html, replyTo }) },
    { headers: { Authorization: `Bearer ${token}` }, timeout: 15000 }
  );
  return { provider: "gmail", messageId: data.id };
};

// --- Brevo ------------------------------------------------------------------------

const sendWithBrevo = async (to, subject, text, html, { replyTo } = {}) => {
  const { data } = await axios.post(
    "https://api.brevo.com/v3/smtp/email",
    {
      sender: { name: SENDER_NAME, email: env("BREVO_SENDER_EMAIL") },
      to: to.split(",").map((email) => ({ email: cleanAddress(email) })).filter((t) => t.email),
      subject,
      htmlContent: html || text,
      textContent: text || undefined,
      ...(replyTo ? { replyTo: { email: cleanAddress(replyTo) } } : {}),
    },
    { headers: { accept: "application/json", "content-type": "application/json", "api-key": env("BREVO_API_KEY") }, timeout: 15000 }
  );
  return { provider: "brevo", messageId: data.messageId };
};

// --- Envoi ------------------------------------------------------------------------

/**
 * Envoie un e-mail. Lève une erreur si tous les fournisseurs configurés échouent.
 * @param {{ replyTo?: string, lang?: "fr"|"en" }} [options] replyTo : adresse qui reçoit la réponse du destinataire ;
 *   lang : langue du destinataire (le sujet, écrit en français, est traduit)
 * @returns {Promise<{provider, messageId}|undefined>} undefined en mode simulé
 */
const sendEmail = async (to, rawSubject, text, html, options = {}) => {
  const subject = translate(rawSubject, options.lang);
  const providers = [gmailConfigured() && sendWithGmail, brevoConfigured() && sendWithBrevo].filter(Boolean);
  if (!providers.length) {
    logger.info(`📨 E-MAIL SIMULÉ (aucun fournisseur configuré) — à : ${to} — sujet : ${subject}`);
    return undefined;
  }

  let lastError;
  for (const send of providers) {
    try {
      const result = await send(String(to || ""), subject, text, html, options);
      Object.assign(emailStatus, { lastSuccessAt: new Date().toISOString(), lastProvider: result.provider });
      logger.info(`📧 E-mail envoyé à ${to} par ${result.provider} (ID : ${result.messageId})`);
      return result;
    } catch (error) {
      lastError = error;
      Object.assign(emailStatus, { lastErrorAt: new Date().toISOString(), lastError: `${send === sendWithGmail ? "gmail" : "brevo"} · ${describeError(error)}` });
      logger.error(`❌ Échec de l'envoi (${send === sendWithGmail ? "Gmail" : "Brevo"}) :`, describeError(error));
    }
  }
  throw lastError;
};

module.exports = { sendEmail, getEmailStatus, buildMime };
