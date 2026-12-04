/**
 * Fournisseur CinetPay : Orange Money, MTN Mobile Money et carte bancaire (Cameroun, XAF).
 * Documentation : https://docs.cinetpay.com/api/1.0-fr/checkout/initialisation
 *
 * Variables d'environnement :
 *   CINETPAY_API_KEY, CINETPAY_SITE_ID   (espace marchand CinetPay)
 */
const axios = require("axios");

const API = "https://api-checkout.cinetpay.com/v2";
/** CinetPay exige un montant XAF multiple de 5. */
const AMOUNT_STEP = 5;
const TIMEOUT_MS = 20000;

const credentials = () => {
  const apikey = process.env.CINETPAY_API_KEY;
  const siteId = process.env.CINETPAY_SITE_ID;
  if (!apikey || !siteId) {
    const err = new Error("Paiement non configuré : CINETPAY_API_KEY et CINETPAY_SITE_ID sont requis.");
    err.status = 503;
    throw err;
  }
  return { apikey, site_id: siteId };
};

const isConfigured = () => Boolean(process.env.CINETPAY_API_KEY && process.env.CINETPAY_SITE_ID);

/** CinetPay refuse certains caractères dans la description (#, /, $, _, &). */
const cleanDescription = (text) => String(text || "Billet").replace(/[#/$_&]/g, " ").replace(/\s+/g, " ").trim().slice(0, 120);

/**
 * Crée la transaction chez CinetPay.
 * @returns {Promise<{ paymentUrl: string, token: string }>}
 */
const createPayment = async ({ transactionId, amount, currency, description, notifyUrl, returnUrl, customer = {} }) => {
  const body = {
    ...credentials(),
    transaction_id: transactionId,
    amount: Math.round(amount),
    currency,
    description: cleanDescription(description),
    notify_url: notifyUrl,
    return_url: `${returnUrl}?tx=${transactionId}`,
    channels: "ALL",
    lang: "fr",
    metadata: transactionId,
    customer_id: customer.id,
    customer_name: customer.name,
    customer_surname: customer.surname || customer.name,
    customer_email: customer.email,
    customer_phone_number: customer.phone,
  };
  const { data } = await axios.post(`${API}/payment`, body, { timeout: TIMEOUT_MS });
  if (String(data?.code) !== "201" || !data?.data?.payment_url) {
    const err = new Error(`CinetPay a refusé l'initialisation : ${data?.message || "réponse inattendue"}`);
    err.status = 502;
    throw err;
  }
  return { paymentUrl: data.data.payment_url, token: data.data.payment_token };
};

/**
 * Interroge CinetPay : c'est la seule source de vérité (la notification ne contient pas le statut).
 * @returns {Promise<{ status: "ACCEPTED"|"REFUSED"|"PENDING", amount?: number, currency?: string, method?: string, message?: string }>}
 */
const checkPayment = async (transactionId) => {
  const { data } = await axios.post(
    `${API}/payment/check`,
    { ...credentials(), transaction_id: transactionId },
    { timeout: TIMEOUT_MS, validateStatus: () => true }
  );
  const raw = data?.data?.status;
  // WAITING_FOR_CUSTOMER / PENDING : le client n'a pas encore validé sur son téléphone.
  let status = "PENDING";
  if (raw === "ACCEPTED") status = "ACCEPTED";
  else if (raw === "REFUSED") status = "REFUSED";
  return {
    status,
    amount: data?.data?.amount != null ? Number(data.data.amount) : undefined,
    currency: data?.data?.currency,
    method: data?.data?.payment_method,
    message: data?.message,
  };
};

module.exports = { name: "cinetpay", AMOUNT_STEP, isConfigured, createPayment, checkPayment, cleanDescription };
