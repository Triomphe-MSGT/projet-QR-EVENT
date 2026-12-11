import { t } from "@/i18n";
/**
 * Réduit une photo avant l'envoi : une photo de téléphone (4 à 12 Mo) passe à ~300 Ko–1 Mo.
 * Envoi plus rapide en 3G/4G et plus de refus « image trop lourde ».
 *
 * - Redimensionne au plus MAX_SIDE pixels de côté, en JPEG (qualité 0,82).
 * - Ne touche pas une image déjà petite.
 * - Si le navigateur ne sait pas lire le format (ex. HEIC sur Android/Windows), renvoie
 *   le fichier d'origine : la validation affichera alors un message clair.
 */
const MAX_SIDE = 1600;
const QUALITY = 0.82;
const SMALL_ENOUGH = 900 * 1024;
const READABLE = /^image\/(jpe?g|png|webp)$/i;

const loadImage = (file) =>
  new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error(t("Image illisible")));
    };
    img.src = url;
  });

export const compressImage = async (file) => {
  if (!file || !READABLE.test(file.type)) return file;
  try {
    const img = await loadImage(file);
    const scale = Math.min(1, MAX_SIDE / Math.max(img.naturalWidth, img.naturalHeight));
    if (scale === 1 && file.size <= SMALL_ENOUGH) return file;

    const canvas = document.createElement("canvas");
    canvas.width = Math.round(img.naturalWidth * scale);
    canvas.height = Math.round(img.naturalHeight * scale);
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#fff"; // fond blanc pour les PNG transparents convertis en JPEG
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

    const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", QUALITY));
    if (!blob || blob.size >= file.size) return file;
    const name = file.name.replace(/\.[^.]+$/, "") + ".jpg";
    return new File([blob], name, { type: "image/jpeg", lastModified: Date.now() });
  } catch {
    return file;
  }
};
