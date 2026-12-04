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
