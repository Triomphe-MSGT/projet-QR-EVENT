/**
 * Balises de partage (Open Graph / Twitter) injectées côté serveur.
 *
 * Le site est une application React : sans cela, WhatsApp, Facebook ou Google
 * ne voient que « QR-Event » sur toutes les pages, sans image ni nom d'événement,
 * car leurs robots n'exécutent pas le JavaScript.
 */
const fs = require("fs");
const path = require("path");

const SITE_NAME = "QR-Event";
const DEFAULT_DESCRIPTION =
  "QR-Event : découvrez des événements, réservez en un geste et entrez avec votre billet QR.";

const escapeHtml = (value) =>
  String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

/** Coupe proprement un texte (aperçus WhatsApp : ~160 caractères lisibles). */
const truncate = (text, max = 160) => {
  const clean = String(text || "").replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  return `${clean.slice(0, max - 1).replace(/\s+\S*$/, "")}…`;
};

const formatDay = (date) =>
  new Date(date).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "Africa/Douala" });

/** « Dimanche 20 décembre 2026 · 11:30 · Dschang » (ou « Du … au … » sur plusieurs jours). */
const eventSubtitle = (event) => {
  const start = event.startDate ? formatDay(event.startDate) : null;
  const end = event.endDate && new Date(event.endDate) > new Date(event.startDate) ? formatDay(event.endDate) : null;
  let when = start ? (end && end !== start ? `Du ${start} au ${end}` : start) : null;
  if (when) when = when.charAt(0).toUpperCase() + when.slice(1);
  const price = event.price ? `${Number(event.price).toLocaleString("fr-FR")} F` : "Gratuit";
  const where = event.format === "En ligne" ? "En ligne" : event.city;
  return [when, event.time, where, price].filter(Boolean).join(" · ");
};

/** URL absolue d'une image (Cloudinary = déjà absolue ; /uploads = relative au serveur). */
const absoluteUrl = (value, baseUrl) => {
  if (!value) return null;
  if (/^https?:\/\//i.test(value)) return value;
  return `${baseUrl}/${String(value).replace(/^\/+/, "")}`;
};

/** Métadonnées de partage d'un événement. */
const eventMeta = (event, { baseUrl, url, invited = false }) => ({
  title: invited ? `Vous êtes invité(e) : ${event.name}` : `${event.name} · ${SITE_NAME}`,
  description: truncate(`${eventSubtitle(event)}. ${event.description || ""}`),
  image: absoluteUrl(event.imageUrl, baseUrl) || `${baseUrl}/logo.png`,
  url,
  type: "event",
});

const defaultMeta = ({ baseUrl, url }) => ({
  title: SITE_NAME,
  description: DEFAULT_DESCRIPTION,
  image: `${baseUrl}/logo.png`,
  url,
  type: "website",
});

/**
 * Remplace le <title> et la meta description du index.html, et ajoute les balises
 * Open Graph / Twitter juste avant </head>.
 */
const injectMeta = (html, meta) => {
  const t = escapeHtml(meta.title);
  const d = escapeHtml(meta.description);
  const tags = [
    `<meta property="og:site_name" content="${SITE_NAME}" />`,
    `<meta property="og:locale" content="fr_FR" />`,
    `<meta property="og:type" content="${escapeHtml(meta.type)}" />`,
    `<meta property="og:title" content="${t}" />`,
    `<meta property="og:description" content="${d}" />`,
    meta.url && `<meta property="og:url" content="${escapeHtml(meta.url)}" />`,
    meta.url && `<link rel="canonical" href="${escapeHtml(meta.url)}" />`,
    meta.image && `<meta property="og:image" content="${escapeHtml(meta.image)}" />`,
    `<meta name="twitter:card" content="${meta.image ? "summary_large_image" : "summary"}" />`,
    `<meta name="twitter:title" content="${t}" />`,
    `<meta name="twitter:description" content="${d}" />`,
    meta.image && `<meta name="twitter:image" content="${escapeHtml(meta.image)}" />`,
  ]
    .filter(Boolean)
    .join("\n    ");

  return html
    .replace(/<title>[\s\S]*?<\/title>/i, `<title>${t}</title>`)
    .replace(/<meta\s+name="description"[^>]*>/i, `<meta name="description" content="${d}" />`)
    .replace(/<\/head>/i, `    ${tags}\n  </head>`);
};

/** Lit le index.html construit (dist/) une seule fois, puis le garde en mémoire. */
let cachedIndex = null;
const readIndexHtml = (distDir) => {
  if (cachedIndex === null) {
    const file = path.join(distDir, "index.html");
    cachedIndex = fs.existsSync(file) ? fs.readFileSync(file, "utf8") : "";
  }
  return cachedIndex;
};

module.exports = { injectMeta, eventMeta, defaultMeta, eventSubtitle, truncate, escapeHtml, readIndexHtml };
