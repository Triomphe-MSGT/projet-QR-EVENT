/**
 * Image d'un événement relayé, tirée de son annonce publique.
 *
 * L'image est celle que la page de l'annonce déclare pour ses aperçus de partage
 * (balises og:image / twitter:image), ou une adresse d'image donnée à l'import.
 * Elle est copiée sur Cloudinary (adresse stable, retirée si l'organisateur le demande),
 * ou, sans Cloudinary configuré, gardée telle quelle.
 */
const { safeGet, assertPublicUrl } = require("../utils/safeFetch");
const logger = require("../utils/logger");

// Pages des réseaux sociaux : jamais lues automatiquement (connexion requise, conditions d'utilisation)
const SOCIAL_HOSTS = /(^|\.)(facebook|fb|instagram|tiktok|twitter|x|threads)\.com$/i;
const FOLDER = "qrevent/events/relayed";
const MAX_IMAGE_BYTES = 8 * 1024 * 1024;

const decode = (s) => s.replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").trim();

/** Adresse de l'image déclarée par une page HTML (og:image, twitter:image, image_src), ou null. */
const findImageInHtml = (html, pageUrl) => {
  const head = String(html).slice(0, 300000);
  const metas = head.match(/<meta\b[^>]*>/gi) || [];
  const wanted = ["og:image:secure_url", "og:image", "og:image:url", "twitter:image", "twitter:image:src"];
  for (const key of wanted) {
    for (const tag of metas) {
      const prop = /(?:property|name)\s*=\s*["']([^"']+)["']/i.exec(tag)?.[1]?.toLowerCase();
      const content = /content\s*=\s*["']([^"']+)["']/i.exec(tag)?.[1];
      if (prop === key && content) {
        try {
          return new URL(decode(content), pageUrl).href;
        } catch {
          /* adresse illisible : on essaie la suivante */
        }
      }
    }
  }
  const link = /<link\b[^>]*rel\s*=\s*["']image_src["'][^>]*>/i.exec(head)?.[0];
  const href = link && /href\s*=\s*["']([^"']+)["']/i.exec(link)?.[1];
  try {
    return href ? new URL(decode(href), pageUrl).href : null;
  } catch {
    return null;
  }
};

/** Image déclarée par la page de l'annonce, ou null (réseau social, page illisible, pas d'image). */
const findAnnounceImage = async (pageUrl) => {
  try {
    if (SOCIAL_HOSTS.test(new URL(pageUrl).hostname)) return null;
    const { data, headers, url } = await safeGet(pageUrl, { headers: { Accept: "text/html" } });
    if (!String(headers["content-type"] || "").includes("html")) return null;
    return findImageInHtml(data, url);
  } catch (err) {
    logger.warn(`Image de l'annonce introuvable (${pageUrl}) : ${err.message}`);
    return null;
  }
};

/** Vérifie que l'adresse est publique et renvoie bien une image (JPEG, PNG, WebP, GIF). */
const checkImage = async (imageUrl) => {
  const { headers, url } = await safeGet(imageUrl, { responseType: "arraybuffer", maxBytes: MAX_IMAGE_BYTES, headers: { Accept: "image/*" } });
  if (!/^image\/(jpeg|png|webp|gif)/i.test(String(headers["content-type"] || ""))) throw new Error("ce n'est pas une image");
  return url;
};

/** Copie l'image sur Cloudinary (largeur 1200 px max) ; sans Cloudinary, garde l'adresse d'origine. */
const storeImage = async (imageUrl, eventId) => {
  if (!process.env.CLOUDINARY_API_KEY) return imageUrl;
  const cloudinary = require("cloudinary").v2;
  const res = await cloudinary.uploader.upload(imageUrl, {
    folder: FOLDER,
    public_id: String(eventId),
    overwrite: true,
    resource_type: "image",
    transformation: [{ width: 1200, crop: "limit", quality: "auto", fetch_format: "auto" }],
  });
  return res.secure_url;
};

/**
 * Trouve, vérifie et enregistre l'image d'un événement relayé.
 * @param {object} event  document Event (relayed) — imageUrl déjà renseignée : rien à faire
 * @param {string} [explicitImage] adresse d'image donnée à l'import (prioritaire)
 * @returns {Promise<string|null>} adresse enregistrée, ou null
 */
const attachAnnounceImage = async (event, explicitImage) => {
  if (event.imageUrl) return event.imageUrl;
  try {
    const candidate = explicitImage || (event.externalUrl && (await findAnnounceImage(event.externalUrl)));
    if (!candidate) return null;
    await assertPublicUrl(candidate);
    const checked = await checkImage(candidate);
    const stored = await storeImage(checked, event._id);
    event.imageUrl = stored;
    event.imageSource = "announce";
    await event.save();
    return stored;
  } catch (err) {
    logger.warn(`Image non ajoutée pour « ${event.name} » : ${err.message}`);
    return null;
  }
};

module.exports = { findImageInHtml, findAnnounceImage, attachAnnounceImage, SOCIAL_HOSTS };
