import { API_BASE_URL } from "../slices/axiosInstance";

// Les fichiers envoyés (images) sont servis à la racine du backend, sans /api
export const STATIC_BASE_URL = API_BASE_URL.replace("/api", "");

/** URL complète d'un média : absolue telle quelle, sinon relative au backend. */
export const resolveMediaUrl = (path) => {
  if (!path) return null;
  if (path.startsWith("http")) return path;
  return `${STATIC_BASE_URL}/${path}`;
};

const CLOUDINARY_UPLOAD = /^https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\//;

/**
 * Version allégée d'une image pour les cartes et listes : Cloudinary choisit le format le plus léger
 * (WebP, AVIF…) et la qualité, et la largeur est limitée. Toute autre adresse reste inchangée.
 */
export const optimizedMediaUrl = (path, width = 800) => {
  const url = resolveMediaUrl(path);
  if (!url || !CLOUDINARY_UPLOAD.test(url)) return url;
  const rest = url.replace(CLOUDINARY_UPLOAD, "");
  if (/^[a-z]{1,3}_[^/]*\//.test(rest)) return url; // déjà transformée : on n'y touche pas
  return url.replace("/image/upload/", `/image/upload/f_auto,q_auto,w_${width}/`);
};
