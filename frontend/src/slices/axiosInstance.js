import axios from "axios";
import { lang } from "@/i18n";
// En développement (vite) : serveur local. Dans le build de production, y compris l'APK Android,
// où la page s'appelle aussi « localhost » (Capacitor) : serveur Render.
export const API_BASE_URL = import.meta.env.DEV
  ? "http://localhost:3001/api"
  : import.meta.env.VITE_API_URL || "https://projet-qr-event-uzrp.onrender.com/api";

const api = axios.create({
  baseURL: API_BASE_URL,
});

// Délai large (serveur Render qui se réveille), pour les lectures seulement :
// envoyer une vidéo ou lancer une recherche IA peut légitimement durer plus longtemps.
const READ_TIMEOUT_MS = 60000;
const MAX_RETRIES = 3;
const RETRY_DELAY_MS = 4000;
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Serveur en cours de réveil : pas de réponse, timeout, ou 502/503/504 du proxy.
export const isWakingUp = (error) =>
  !axios.isCancel(error) &&
  navigator.onLine !== false &&
  (!error.response || [502, 503, 504].includes(error.response.status));

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");
  config.headers["Accept-Language"] = lang;
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  if (config.method === "get" && !config.timeout) config.timeout = READ_TIMEOUT_MS;
  return config;
});

// Response interceptor (for error handling)
api.interceptors.response.use(
  (response) => {
    return response;
  },
  async (error) => {
    const config = error.config;
    // On ne réessaie que les GET (idempotents) : jamais un paiement ou une inscription.
    if (config && config.method === "get" && isWakingUp(error)) {
      config.__retryCount = (config.__retryCount || 0) + 1;
      if (config.__retryCount <= MAX_RETRIES) {
        await sleep(RETRY_DELAY_MS);
        return api(config);
      }
    }
    // Session expirée ou invalide (401) : déconnexion.
    // Un 403 signifie seulement « action non autorisée » : on ne déconnecte pas l'utilisateur
    // (avant, le moindre refus d'action le renvoyait sur la page de connexion).
    if (error.response && error.response.status === 401 && localStorage.getItem("token")) {
      console.log("Session expired or invalid. Logging out...");
      localStorage.removeItem("token");
      window.location.href = "/login";
    }
    return Promise.reject(error);
  }
);

export default api;
