/**
 * Suppression des fichiers Cloudinary d'un événement (affiche, fond de billet, vidéo).
 * Ne bloque jamais : un échec est seulement journalisé.
 */
const logger = require("./logger");

/**
 * « https://res.cloudinary.com/<compte>/video/upload/v123/qrevent/events/videos/abc.mp4 »
 *   → { publicId: "qrevent/events/videos/abc", resourceType: "video" }
 */
const parseCloudinaryUrl = (url) => {
  const match = /res\.cloudinary\.com\/[^/]+\/(image|video)\/upload\/(?:[^/]+\/)*?(?:v\d+\/)?(qrevent\/.+?)\.[a-z0-9]+$/i.exec(String(url || ""));
  return match ? { resourceType: match[1].toLowerCase(), publicId: match[2] } : null;
};

const destroyAssets = async (urls) => {
  const assets = urls.map(parseCloudinaryUrl).filter(Boolean);
  if (!assets.length || !process.env.CLOUDINARY_API_KEY) return 0;
  const cloudinary = require("cloudinary").v2;
  const results = await Promise.allSettled(
    assets.map((a) => cloudinary.uploader.destroy(a.publicId, { resource_type: a.resourceType, invalidate: true }))
  );
  results.filter((r) => r.status === "rejected").forEach((r) => logger.warn("Suppression Cloudinary :", r.reason?.message));
  return results.filter((r) => r.status === "fulfilled").length;
};

module.exports = { parseCloudinaryUrl, destroyAssets };
