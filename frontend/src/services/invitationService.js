import api from "../slices/axiosInstance";

// --- Organisateur : liste d'invités ---
export const listInvitations = async (eventId) => (await api.get(`/events/${eventId}/invitations`)).data;
export const addInvitations = async (eventId, guests, send = true) =>
  (await api.post(`/events/${eventId}/invitations`, { guests, send })).data;
export const updateInvitation = async (eventId, invId, payload) =>
  (await api.patch(`/events/${eventId}/invitations/${invId}`, payload)).data;
export const getInvitationTicket = async (eventId, invId) => (await api.get(`/events/${eventId}/invitations/${invId}`)).data;
export const deleteInvitation = async (eventId, invId) => api.delete(`/events/${eventId}/invitations/${invId}`);
export const remindInvitations = async (eventId) => (await api.post(`/events/${eventId}/invitations/remind`)).data;

// --- Invité : page personnelle /i/:token (aucun compte requis) ---
export const viewInvitation = async (token) => (await api.get(`/invitations/${token}`)).data;
export const respondInvitation = async (token, response, companions = 0, companionNames = []) =>
  (await api.post(`/invitations/${token}/respond`, { response, companions, companionNames })).data;
export const joinFromInvitation = async (token) => (await api.get(`/invitations/${token}/join`)).data;
