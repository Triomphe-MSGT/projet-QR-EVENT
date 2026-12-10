import axios from "axios";
// En développement (vite) : serveur local. Dans le build de production, y compris l'APK Android,
// où la page s'appelle aussi « localhost » (Capacitor) : serveur Render.
export const API_BASE_URL = import.meta.env.DEV
  ? "http://localhost:3001/api"
  : "https://projet-qr-event-uzrp.onrender.com/api";

// Délai large : un serveur Render endormi met ~30-60 s à redémarrer.
const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 60000,
});

const MAX_RETRIES = 3;
const RETRY_DELAY_MS = 4000;
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Serveur en cours de réveil : pas de réponse, timeout, ou 502/503/504 du proxy.
const isWakingUp = (error) =>
  !error.response || [502, 503, 504].includes(error.response.status);

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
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
