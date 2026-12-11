import api from "../slices/axiosInstance";
import { getVisitorId } from "../utils/visitorId";

/**
 * Fetch all events.
 */
export const getEvents = async () => {
  const { data } = await api.get("/events");
  return data;
};

/**
 * Une page d'événements à venir, filtrée par le serveur.
 * @param {object} params  page, limit, query, cities[], categories[], types[], formats[], date, day, categoryName, organizer
 * @returns {Promise<{ items: object[], total: number, page: number, limit: number, hasMore: boolean }>}
 */
export const getEventsPage = async (params = {}) => {
  const clean = {};
  Object.entries(params).forEach(([key, value]) => {
    if (Array.isArray(value)) {
      if (value.length) clean[key] = value.join(",");
    } else if (value !== undefined && value !== null && value !== "") clean[key] = value;
  });
  const { data } = await api.get("/events", { params: { page: 1, ...clean } });
  return data;
};

/**
 * Événements publics terminés (du plus récent au plus ancien).
 */
export const getPastEvents = async () => {
  const { data } = await api.get("/events/past");
  return data;
};

/**
 * Événements aimés par l'utilisateur connecté (page « Mes favoris »).
 */
export const getFavoriteEvents = async () => {
  const { data } = await api.get("/events/favorites");
  return data;
};

/**
 * Événement relayé : « Je suis intéressé ». Compté une fois par personne ; l'organisateur est prévenu.
 * @returns {Promise<{ url: string, counted: boolean, interestCount: number }>}
 */
export const recordInterest = async (id) => {
  const { data } = await api.post(`/events/${id}/interest`, null, { headers: { "X-Visitor-Id": getVisitorId() } });
  return data;
};

/**
 * Événement relayé : écrit à l'organisateur par e-mail, au nom de l'utilisateur connecté.
 * @returns {Promise<{ sent: true, interestCount?: number }>}
 */
export const contactRelayOrganizer = async (id) => {
  const { data } = await api.post(`/events/${id}/contact`, null, { headers: { "X-Visitor-Id": getVisitorId() } });
  return data;
};

/**
 * Fetch event by ID.
 * @param {string} id
 */
export const getEventById = async (id, k) => {
  if (!id) throw new Error("Event ID missing");
  // k : code du lien d'invitation d'un événement privé
  const { data } = await api.get(`/events/${id}`, { params: k ? { k } : undefined });
  return data;
};

/** Bouton « Rejoindre » : { url, kind: "live" | "replay" } (inscrits uniquement). */
export const joinEvent = async (id) => {
  const { data } = await api.get(`/events/${id}/join`);
  return data;
};

/** Nouveau lien d'invitation (l'ancien cesse de fonctionner). */
export const regenerateInviteToken = async (id) => {
  const { data } = await api.post(`/events/${id}/invite-token`);
  return data;
};

/** « Demander une invitation » : { name, phone, email, message, k } */
export const requestInvitation = async (id, payload) => {
  const { data } = await api.post(`/events/${id}/requests`, payload);
  return data;
};

/**
 * Register for an event.
 * @param {object} params - { eventId, formData }
 */
export const registerToEvent = async ({ eventId, formData }) => {
  if (!eventId) throw new Error("Event ID missing");
  const { data } = await api.post(`/events/${eventId}/register`, formData);
  return data;
};

/**
 * Unregister from an event.
 * @param {string} eventId
 */
export const unregisterFromEvent = async (eventId) => {
  if (!eventId) throw new Error("Event ID missing");
  await api.delete(`/events/${eventId}/register`);
  return eventId;
};

/**
 * Create a new event.
 * @param {FormData} formData
 */
export const createEvent = async (formData) => {
  const { data } = await api.post("/events", formData);
  return data;
};

/**
 * Update an existing event.
 * @param {object} params - { id, formData }
 */
export const updateEvent = async ({ id, formData }) => {
  if (!id) throw new Error("Event ID missing");
  const { data } = await api.put(`/events/${id}`, formData);
  return data;
};

/**
 * Delete an event.
 * @param {string} id
 */
export const deleteEvent = async (id) => {
  if (!id) throw new Error("Event ID missing");
  await api.delete(`/events/${id}`);
  return id;
};

/** Suppression groupée, aperçu : { deletable, keptPaid, keptExpired }. scope : "mine" | "all" (admin) */
export const previewBulkDelete = async (scope) => {
  const { data } = await api.get("/events/bulk-delete", { params: { scope } });
  return data;
};

/** Suppression groupée : { deleted, failed, keptPaid, keptExpired }. */
export const bulkDeleteEvents = async ({ scope, confirm }) => {
  const { data } = await api.post("/events/bulk-delete", { scope, confirm });
  return data;
};

/**
 * Validate a QR code.
 * @param {object} validationData
 */
export const validateQrCode = async (validationData) => {
  const { data } = await api.post("/events/validate-qr", validationData);
  return data;
};

/**
 * Add a participant to an event.
 * @param {object} params - { eventId, participantId }
 */
export const addParticipant = async ({ eventId, participantId }) => {
  if (!eventId || !participantId)
    throw new Error("Event or Participant ID missing");
  const { data } = await api.post(`/events/${eventId}/participants`, {
    participantId,
  });
  return data;
};

/**
 * Remove a participant from an event.
 * @param {object} params - { eventId, participantId }
 */
export const removeParticipant = async ({ eventId, participantId }) => {
  if (!eventId || !participantId)
    throw new Error("Event or Participant ID missing");
  await api.delete(`/events/${eventId}/participants/${participantId}`);
  return { eventId, participantId };
};

/**
 * Toggle like on an event.
 * @param {string} eventId
 */
export const toggleLikeEvent = async (eventId) => {
  if (!eventId) throw new Error("Event ID missing");
  const { data } = await api.post(`/events/${eventId}/like`);
  return data;
};

/** Ajoute ou retire l'événement des favoris (signet). → { savedByMe } */
export const toggleSaveEvent = async (eventId) => {
  if (!eventId) throw new Error("Event ID missing");
  const { data } = await api.post(`/events/${eventId}/save`);
  return data;
};

/**
 * Une page du fil « Voir le fil » (catégories préférées d'abord, puis par date).
 * → { items, page, limit, total, hasMore }
 */
export const getFeedPage = async ({ page = 1, limit = 10 } = {}) => {
  const { data } = await api.get("/events/feed", { params: { page, limit } });
  return data;
};

/**
 * Fetch all unique cities.
 */
export const getCities = async () => {
  const { data } = await api.get("/events/cities");
  return data;
};

const eventService = {
  getEvents,
  getPastEvents,
  getEventsPage,
  getFavoriteEvents,
  getEventById,
  registerToEvent,
  unregisterFromEvent,
  createEvent,
  updateEvent,
  deleteEvent,
  validateQrCode,
  addParticipant,
  removeParticipant,
  toggleLikeEvent,
  toggleSaveEvent,
  getFeedPage,
  getCities,
};
export default eventService;

/** Inscrits d'un événement (organisateur) : [{ id, nom, image, checkedIn, checkedInAt }] */
export const getAttendees = async (eventId) => {
  const { data } = await api.get(`/events/${eventId}/attendees`);
  return data;
};

/** Historique de l'organisateur : fiches des événements terminés (résumés). */
export const getHistory = async () => {
  const { data } = await api.get("/events/history");
  return data;
};

/** Supprime une fiche d'historique. */
export const deleteHistoryItem = async (archiveId) => {
  await api.delete(`/events/history/${archiveId}`);
  return archiveId;
};
