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

const decodeEntities = (s) =>
  decode(s)
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&nbsp;/g, " ").replace(/&lt;/g, "<").replace(/&gt;/g, ">");

/** Description déclarée par la page (og:description, description, twitter:description), ou null. */
const findDescriptionInHtml = (html) => {
  const head = String(html).slice(0, 300000);
  const metas = head.match(/<meta\b[^>]*>/gi) || [];
  for (const key of ["og:description", "description", "twitter:description"]) {
    for (const tag of metas) {
      const prop = /(?:property|name)\s*=\s*["']([^"']+)["']/i.exec(tag)?.[1]?.toLowerCase();
      const content = /content\s*=\s*"([^"]*)"|content\s*=\s*'([^']*)'/i.exec(tag);
      const text = content && decodeEntities(content[1] ?? content[2] ?? "").replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim();
      if (prop === key && text && text.length >= 20) return text.slice(0, 1200);
    }
  }
  return null;
};

/** Lit la page de l'annonce une fois : { image, description }, valeurs nulles si absentes ou illisibles. */
const readAnnounce = async (pageUrl) => {
  try {
    if (!pageUrl || SOCIAL_HOSTS.test(new URL(pageUrl).hostname)) return { image: null, description: null };
    const { data, headers, url } = await safeGet(pageUrl, { headers: { Accept: "text/html" } });
    if (!String(headers["content-type"] || "").includes("html")) return { image: null, description: null };
    return { image: findImageInHtml(data, url), description: findDescriptionInHtml(data) };
  } catch (err) {
    logger.warn(`Annonce illisible (${pageUrl}) : ${err.message}`);
    return { image: null, description: null };
  }
};

/** Image déclarée par la page de l'annonce, ou null (réseau social, page illisible, pas d'image). */
const findAnnounceImage = async (pageUrl) => (await readAnnounce(pageUrl)).image;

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
 * Complète un événement relayé à partir de son annonce publique : image et description.
 * La page n'est lue qu'une fois. Rien n'est remplacé de ce que l'administrateur a saisi,
 * sauf la description par défaut (replaceDescription).
 * @param {object} event  document Event (relayed)
 * @param {{ image?: string, replaceDescription?: (text: string) => boolean }} [options]
 *        image : adresse d'image donnée à l'import (prioritaire sur celle de la page)
 * @returns {Promise<{ image: string|null, description: string|null }>} ce qui a été enregistré
 */
const enrichFromAnnounce = async (event, { image: explicitImage = null, replaceDescription = (d) => !d } = {}) => {
  const wantImage = !event.imageUrl;
  const wantDescription = replaceDescription(event.description || "");
  if (!wantImage && !wantDescription) return { image: null, description: null };

  const page = event.externalUrl && (wantDescription || (wantImage && !explicitImage)) ? await readAnnounce(event.externalUrl) : { image: null, description: null };
  const set = {};

  if (wantDescription && page.description) set.description = page.description;
  if (wantImage) {
    try {
      const candidate = explicitImage || page.image;
      if (candidate) {
        await assertPublicUrl(candidate);
        set.imageUrl = await storeImage(await checkImage(candidate), event._id);
        set.imageSource = "announce";
      }
    } catch (err) {
      logger.warn(`Image non ajoutée pour « ${event.name} » : ${err.message}`);
    }
  }
  if (!Object.keys(set).length) return { image: null, description: null };
  try {
    // Mise à jour ciblée (pas de save()) : un champ ancien invalide ne bloque pas l'enrichissement
    await event.constructor.updateOne({ _id: event._id }, { $set: set });
    Object.assign(event, set);
  } catch (err) {
    logger.warn(`Annonce non enregistrée pour « ${event.name} » : ${err.message}`);
    return { image: null, description: null };
  }
  return { image: set.imageUrl || null, description: set.description || null };
};

/** Ancien nom, gardé pour compatibilité : image seulement. */
const attachAnnounceImage = async (event, image) => (await enrichFromAnnounce(event, { image, replaceDescription: () => false })).image;

module.exports = { findImageInHtml, findDescriptionInHtml, findAnnounceImage, enrichFromAnnounce, attachAnnounceImage, SOCIAL_HOSTS };
