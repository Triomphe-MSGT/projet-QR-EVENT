/**
 * Langue des réponses, notifications et e-mails (français par défaut, anglais en option).
 *
 * Le texte français est la clé : `translate("Événement introuvable.", "en")`.
 * Les phrases qui contiennent une valeur (nom d'événement, nombre…) s'écrivent avec
 * {0}, {1}… dans le dictionnaire ; la valeur est reprise telle quelle (sauf si elle
 * est elle-même une phrase connue, ou une date en français).
 */
const EN = require("./i18n/en");

const LANGS = ["fr", "en"];

/** Langue demandée par l'application (en-tête Accept-Language) : "en" ou "fr". */
const langOf = (req) => (/^\s*en\b/i.test(String(req?.headers?.["accept-language"] || "")) ? "en" : "fr");

/** Langue envoyée explicitement par l'application, sinon null (on ne devine pas). */
const explicitLang = (req) => {
  const value = String(req?.headers?.["accept-language"] || "").trim().toLowerCase();
  return LANGS.includes(value) ? value : null;
};

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// Phrases à valeurs : du motif le plus précis (le plus de texte fixe) au plus général
const PATTERNS = Object.keys(EN)
  .filter((key) => /\{\d\}/.test(key))
  .map((key) => ({
    regex: new RegExp(`^${key.split(/(\{\d\})/).map((part) => (/^\{\d\}$/.test(part) ? "([\\s\\S]+?)" : escapeRegex(part))).join("")}$`),
    order: (key.match(/\{(\d)\}/g) || []).map((m) => Number(m[1])),
    fixed: key.replace(/\{\d\}/g, "").length,
    value: EN[key],
  }))
  .sort((a, b) => b.fixed - a.fixed);

// Dates écrites en français par le serveur (rappels) : « samedi 14 décembre à 18:00 »
const DAYS = { lundi: "Monday", mardi: "Tuesday", mercredi: "Wednesday", jeudi: "Thursday", vendredi: "Friday", samedi: "Saturday", dimanche: "Sunday" };
const MONTHS = {
  janvier: "January", février: "February", mars: "March", avril: "April", mai: "May", juin: "June",
  juillet: "July", août: "August", septembre: "September", octobre: "October", novembre: "November", décembre: "December",
};
const FR_DATE = /^(lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche) (\d{1,2}) ([a-zéû]+)(?: (\d{4}))?(?: à (\d{1,2}:\d{2}))?$/;
const translateDate = (value) => {
  const m = FR_DATE.exec(value);
  if (!m || !MONTHS[m[3]]) return null;
  const year = m[4] ? " " + m[4] : "";
  const time = m[5] ? " at " + m[5] : "";
  return `${DAYS[m[1]]} ${m[2]} ${MONTHS[m[3]]}${year}${time}`;
};

/** Une valeur insérée dans une phrase : traduite seulement si c'est une phrase connue ou une date. */
const translateValue = (value) => (Object.prototype.hasOwnProperty.call(EN, value) ? EN[value] : translateDate(value) ?? value);

/**
 * @param {string} text texte français
 * @param {"fr"|"en"} [lang]
 * @returns {string} le texte traduit, ou le texte d'origine si la traduction manque
 */
const translate = (text, lang) => {
  if (lang !== "en" || typeof text !== "string" || !text) return text;
  if (Object.prototype.hasOwnProperty.call(EN, text)) return EN[text];
  for (const pattern of PATTERNS) {
    const m = pattern.regex.exec(text);
    if (!m) continue;
    const values = [];
    pattern.order.forEach((index, i) => { values[index] = translateValue(m[i + 1]); });
    return pattern.value.replace(/\{(\d)\}/g, (all, i) => values[i] ?? all);
  }
  return text;
};

/**
 * Middleware : traduit le message des réponses JSON ({ error }, { message }, { reason })
 * selon la langue de l'application. Le reste de la réponse n'est jamais modifié.
 */
const translateResponses = (req, res, next) => {
  const lang = langOf(req);
  req.lang = lang;
  if (lang === "fr") return next();
  const json = res.json.bind(res);
  res.json = (body) => {
    // Objet simple seulement (jamais un document Mongoose, un tableau ou un texte)
    const plain = body && Object.getPrototypeOf(body) === Object.prototype;
    const keys = plain ? ["error", "message", "reason"].filter((key) => typeof body[key] === "string") : [];
    if (!keys.length) return json(body);
    const out = { ...body };
    for (const key of keys) out[key] = translate(out[key], lang);
    return json(out);
  };
  return next();
};

module.exports = { translate, translateResponses, langOf, explicitLang, LANGS };
