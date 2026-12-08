/**
 * Contrôles après l'envoi des fichiers (indépendants du stockage, donc testables seuls).
 * Quand la vidéo est autorisée, la limite globale de Multer est celle de la vidéo :
 * on vérifie ici que chaque image reste sous sa propre limite.
 */
const IMAGE_MAX_BYTES = 5 * 1024 * 1024;
const VIDEO_FIELD = "video";

const checkImageSizes = (req, res, next) => {
  const files = Object.values(req.files || {}).flat();
  const tooBig = files.find((f) => f.fieldname !== VIDEO_FIELD && f.size > IMAGE_MAX_BYTES);
  if (tooBig) return res.status(413).json({ error: "Image trop lourde (5 Mo maximum)." });
  return next();
};

module.exports = { checkImageSizes, IMAGE_MAX_BYTES, VIDEO_FIELD };
