import { API_BASE_URL } from "../slices/axiosInstance";

// Les fichiers envoyés (images) sont servis à la racine du backend, sans /api
export const STATIC_BASE_URL = API_BASE_URL.replace("/api", "");

/** URL complète d'un média : absolue telle quelle, sinon relative au backend. */
export const resolveMediaUrl = (path) => {
  if (!path) return null;
  if (path.startsWith("http")) return path;
  return `${STATIC_BASE_URL}/${path}`;
};
