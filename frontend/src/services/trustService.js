import api from "../slices/axiosInstance";
import { t } from "@/i18n";

/** Ma demande pour devenir organisateur + règles en vigueur. */
export const getMyVerification = async () => (await api.get("/trust/me")).data;
export const requestVerification = async (form) => (await api.post("/trust/me", form)).data;

export const confirmVerificationEmail = async (code) => (await api.post("/trust/me/confirm", { code })).data;
export const resendVerificationCode = async () => (await api.post("/trust/me/resend")).data;

export const reportEvent = async ({ eventId, reason, details, k }) => (await api.post(`/trust/report/${eventId}`, { reason, details, k })).data;

// Administrateur
export const getTrustOverview = async () => (await api.get("/trust/admin")).data;
export const decideApplication = async ({ userId, approve, note }) => (await api.post(`/trust/admin/application/${userId}`, { approve, note })).data;
export const setVerified = async ({ userId, verified }) => (await api.post(`/trust/admin/badge/${userId}`, { verified })).data;
export const setSuspended = async ({ userId, suspended }) => (await api.post(`/trust/admin/suspension/${userId}`, { suspended })).data;
export const resolveReports = async ({ eventId, action }) => (await api.post(`/trust/admin/reports/${eventId}`, { action })).data;

export const errorText = (err) => err?.response?.data?.error || err?.response?.data?.message || t("L'action a échoué. Vérifiez votre connexion et réessayez.");

export const REASON_LABELS = {
  fake: t("Faux événement"),
  scam: t("Arnaque ou demande d'argent suspecte"),
  wrong_info: t("Informations fausses (date, lieu, prix)"),
  inappropriate: t("Contenu choquant ou interdit"),
  other: t("Autre raison"),
};
