/**
 * Nettoyage des coordonnées saisies ou importées (téléphones camerounais, e-mails, liens).
 */

/**
 * Numéro au format international sans « + » (ex. 237690123456), ou null s'il est invalide.
 * « 690 12 34 56 », « 00237 690… », « +237 6 90… » et « 237690… » donnent le même résultat.
 */
const normalizePhone = (value) => {
  if (value == null) return null;
  let digits = String(value).replace(/[^\d+]/g, "");
  if (digits.startsWith("+")) digits = digits.slice(1);
  else if (digits.startsWith("00")) digits = digits.slice(2);
  digits = digits.replace(/\D/g, "");
  if (/^[62]\d{8}$/.test(digits)) return `237${digits}`; // numéro camerounais à 9 chiffres
  if (/^237[62]\d{8}$/.test(digits)) return digits;
  if (/^[1-9]\d{7,14}$/.test(digits) && !digits.startsWith("237")) return digits; // autre pays
  return null;
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const normalizeEmail = (value) => {
  const email = String(value || "").trim().toLowerCase();
  return EMAIL_RE.test(email) ? email : null;
};

/** Lien http(s) propre, ou null. Ajoute https:// si absent ; refuse javascript:, data:, etc. */
const normalizeUrl = (value) => {
  let url = String(value || "").trim();
  if (!url) return null;
  if (!/^[a-z][a-z0-9+.-]*:/i.test(url)) url = `https://${url}`;
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" || parsed.protocol === "http:" ? parsed.toString() : null;
  } catch {
    return null;
  }
};

/** Plateforme reconnue à partir du lien (affichée aux participants). */
const detectPlatform = (url) => {
  const host = (() => {
    try {
      return new URL(url).hostname.toLowerCase();
    } catch {
      return "";
    }
  })();
  const rules = [
    [/zoom\.us$|zoom\.com$/, "Zoom"],
    [/meet\.google\.com$/, "Google Meet"],
    [/teams\.(microsoft|live)\.com$/, "Microsoft Teams"],
    [/youtube\.com$|youtu\.be$/, "YouTube"],
    [/facebook\.com$|fb\.watch$/, "Facebook"],
    [/whatsapp\.com$|wa\.me$/, "WhatsApp"],
    [/t\.me$|telegram\.(me|org)$/, "Telegram"],
    [/jit\.si$/, "Jitsi"],
    [/webex\.com$/, "Webex"],
    [/twitch\.tv$/, "Twitch"],
  ];
  const found = rules.find(([re]) => re.test(host));
  return found ? found[1] : null;
};

module.exports = { normalizePhone, normalizeEmail, normalizeUrl, detectPlatform };
