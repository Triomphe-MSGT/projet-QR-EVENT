import api from "../slices/axiosInstance";

/**
 * Ouvre le guichet de paiement d'un billet.
 * @returns {Promise<{ transactionId: string, paymentUrl: string, amount: number, currency: string }>}
 */
export const startCheckout = async ({ eventId, formData }) => {
  const { data } = await api.post(`/payments/checkout/${eventId}`, formData);
  return data;
};

/** Statut d'un paiement (vérifié auprès du fournisseur de paiement par le serveur). */
export const getPaymentStatus = async (transactionId) => {
  const { data } = await api.get(`/payments/${transactionId}`);
  return data;
};

/** Recettes d'un événement (organisateur). */
export const getEventRevenue = async (eventId) => {
  const { data } = await api.get(`/payments/event/${eventId}/revenue`);
  return data;
};

/** Modes de paiement disponibles : { whatsapp: true, online: bool } (online = compte Notch Pay activé). */
export const getPaymentOptions = async () => {
  const { data } = await api.get("/payments/options");
  return data;
};

/** Mes demandes de billet WhatsApp en attente ou refusées. */
export const getMyPaymentRequests = async () => {
  const { data } = await api.get("/payments/mine");
  return data;
};

/** L'acheteur retire sa demande en attente. */
export const cancelPaymentRequest = async (transactionId) => {
  const { data } = await api.post(`/payments/${transactionId}/cancel`);
  return data;
};

/** Demandes WhatsApp d'un événement (organisateur). */
export const getEventPaymentRequests = async (eventId) => {
  const { data } = await api.get(`/payments/event/${eventId}/requests`);
  return data;
};

/** L'organisateur valide (« approve ») ou refuse (« refuse », avec un motif) une demande. */
export const decidePaymentRequest = async ({ transactionId, action, note }) => {
  const { data } = await api.post(`/payments/${transactionId}/decision`, { action, note });
  return data;
};
