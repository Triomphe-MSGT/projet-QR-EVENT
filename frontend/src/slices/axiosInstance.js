import axios from "axios";
// En développement (vite) : serveur local. Dans le build de production, y compris l'APK Android,
// où la page s'appelle aussi « localhost » (Capacitor) : serveur Render.
export const API_BASE_URL = import.meta.env.DEV
  ? "http://localhost:3001/api"
  : "https://projet-qr-event-uzrp.onrender.com/api";

const api = axios.create({
  baseURL: API_BASE_URL,
});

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
  (error) => {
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
