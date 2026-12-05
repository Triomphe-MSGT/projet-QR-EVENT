/**
 * Événements relayés : outils de l'administrateur et lien de l'organisateur.
 */
import api from "../slices/axiosInstance";

export const getRelayStatus = async () => (await api.get("/relay/admin/status")).data;

/** Recherche en ligne (peut prendre jusqu'à ~1 min 30). */
export const discoverEvents = async ({ city, query }) => (await api.post("/relay/admin/discover", { city, query }, { timeout: 150000 })).data;

/** Texte d'un PDF → propositions (IA côté serveur). */
export const extractEventsFromText = async (text) => (await api.post("/relay/admin/extract-text", { text }, { timeout: 150000 })).data;

/** Contrôle d'une liste (erreurs, doublons). */
export const reviewEvents = async (candidates) => (await api.post("/relay/admin/review", { candidates })).data;

export const publishEvents = async ({ candidates, contactVerified }) => (await api.post("/relay/admin/publish", { candidates, contactVerified })).data;

export const getRelayLink = async (token) => (await api.get(`/relay/${token}`)).data;
export const actOnRelayLink = async (token, action) => (await api.post(`/relay/${token}`, { action })).data;
