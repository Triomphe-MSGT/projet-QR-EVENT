const cloudinary = require("cloudinary").v2;
const { CloudinaryStorage } = require("multer-storage-cloudinary");
const multer = require("multer");

/**
 * Envoi de fichiers vers Cloudinary.
 *  - Images (JPG, PNG, WebP) : redimensionnées à 1024 px maximum.
 *  - Vidéo de l'événement (champ « video », MP4/MOV/WebM) : 720 px de large maximum,
 *    coupée à VIDEO_MAX_SECONDS, qualité adaptée par Cloudinary.
 * Le type de chaque fichier est vérifié avant l'envoi (fileFilter).
 */

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

const IMAGE_TYPES = ["image/jpeg", "image/jpg", "image/png", "image/webp"];
const VIDEO_TYPES = ["video/mp4", "video/quicktime", "video/webm"];
const VIDEO_MAX_SECONDS = 60;
const { IMAGE_MAX_BYTES, VIDEO_FIELD } = require("./uploadChecks");
const VIDEO_MAX_BYTES = 40 * 1024 * 1024;

const isVideoField = (file) => file.fieldname === VIDEO_FIELD;

const createStorage = (folderName) =>
  new CloudinaryStorage({
    cloudinary,
    params: async (req, file) =>
      isVideoField(file)
        ? {
            folder: `qrevent/${folderName}/videos`,
            resource_type: "video",
            allowed_formats: ["mp4", "mov", "webm"],
            transformation: [{ width: 720, crop: "limit", quality: "auto", end_offset: VIDEO_MAX_SECONDS }],
          }
        : {
            folder: `qrevent/${folderName}`,
            allowed_formats: ["jpeg", "jpg", "png", "webp"],
            transformation: [{ width: 1024, height: 1024, crop: "limit", quality: "auto:good" }],
          },
  });

const rejectFile = (message, code) => Object.assign(new Error(message), { code });

const fileFilter = (req, file, cb) => {
  if (isVideoField(file)) {
    return VIDEO_TYPES.includes(file.mimetype)
      ? cb(null, true)
      : cb(rejectFile("Format vidéo non supporté. Utilisez une vidéo MP4, MOV ou WebM.", "UNSUPPORTED_VIDEO"), false);
  }
  return IMAGE_TYPES.includes(file.mimetype)
    ? cb(null, true)
    : cb(rejectFile("Format d'image non supporté. Utilisez une image JPG, PNG ou WebP.", "UNSUPPORTED_IMAGE"), false);
};

/**
 * @param {string} folderName dossier Cloudinary (users, events…)
 * @param {{ allowVideo?: boolean }} [options] autorise des fichiers plus lourds pour la vidéo
 */
const createUpload = (folderName, { allowVideo = false } = {}) =>
  multer({
    storage: createStorage(folderName),
    limits: { fileSize: allowVideo ? VIDEO_MAX_BYTES : IMAGE_MAX_BYTES, files: 4 },
    fileFilter,
  });

module.exports = createUpload;
module.exports.VIDEO_MAX_SECONDS = VIDEO_MAX_SECONDS;
