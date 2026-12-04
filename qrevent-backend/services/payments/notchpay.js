/**
 * Fournisseur Notch Pay (camerounais) : MTN Mobile Money, Orange Money et carte.
 * Compte possible au nom d'une personne (pièce d'identité, justificatif de domicile, selfie).
 * Documentation : https://developer.notchpay.co/accept-payments/collect
 *
 * Variables d'environnement :
 *   NOTCHPAY_PUBLIC_KEY      clé publique (Business suite > Settings > API Keys) ; une clé de test
 *                            permet de simuler des paiements sans argent réel
 *   NOTCHPAY_WEBHOOK_SECRET  secret des webhooks (signature HMAC-SHA256, en-tête X-Notch-Signature)
 */
const crypto = require("crypto");
const axios = require("axios");

const API = "https://api.notchpay.co";
const TIMEOUT_MS = 20000;

const publicKey = () => {
  const key = process.env.NOTCHPAY_PUBLIC_KEY;
  if (!key) {
    const err = new Error("Paiement non configuré : NOTCHPAY_PUBLIC_KEY est requis.");
    err.status = 503;
    throw err;
  }
  return key;
};

const isConfigured = () => Boolean(process.env.NOTCHPAY_PUBLIC_KEY);

const headers = () => ({ Authorization: publicKey(), "Content-Type": "application/json", Accept: "application/json" });

/** Le montant XAF doit simplement être un entier positif. */
const AMOUNT_STEP = 1;

/**
 * Crée le paiement chez Notch Pay.
 * Notch Pay renvoie ensuite l'acheteur sur `returnUrl` avec ?reference=…&status=…&trxref=<notre référence>.
 * @returns {Promise<{ paymentUrl: string, providerRef?: string }>}
 */
const createPayment = async ({ transactionId, amount, currency, description, title, returnUrl, customer = {} }) => {
  const body = {
    amount: Math.round(amount),
    currency,
    reference: transactionId,
    description: String(description || "Billet").slice(0, 200),
    title: title ? String(title).slice(0, 100) : undefined,
    callback: returnUrl,
    locked_country: "CM",
    customer: {
      name: [customer.name, customer.surname].filter(Boolean).join(" ") || undefined,
      email: customer.email || undefined,
      phone: customer.phone || undefined,
    },
  };
  const { data } = await axios.post(`${API}/payments`, body, { headers: headers(), timeout: TIMEOUT_MS });
  if (!data?.authorization_url) {
    const err = new Error(`Notch Pay a refusé l'initialisation : ${data?.message || "réponse inattendue"}`);
    err.status = 502;
    throw err;
  }
  return { paymentUrl: data.authorization_url, providerRef: data.transaction?.id };
};

const ACCEPTED = new Set(["complete"]);
const REFUSED = new Set(["failed", "canceled", "cancelled", "rejected", "abandoned", "expired"]);

/**
 * Interroge Notch Pay (source de vérité). Essaie notre référence, puis l'identifiant Notch Pay.
 * @returns {Promise<{ status: "ACCEPTED"|"REFUSED"|"PENDING", amount?: number, currency?: string, method?: string, message?: string }>}
 */
const checkPayment = async (transactionId, { providerRef } = {}) => {
  const candidates = [transactionId, providerRef].filter(Boolean);
  let last = null;
  for (const ref of candidates) {
    const res = await axios.get(`${API}/payments/${encodeURIComponent(ref)}`, {
      headers: headers(),
      timeout: TIMEOUT_MS,
      validateStatus: () => true,
    });
    last = res;
    if (res.status < 400 && res.data?.transaction) break;
  }
  const tx = last?.data?.transaction;
  if (!tx) return { status: "PENDING", message: last?.data?.message || "Paiement introuvable chez Notch Pay" };

  const raw = String(tx.status || "").toLowerCase();
  let status = "PENDING";
  if (ACCEPTED.has(raw)) status = "ACCEPTED";
  else if (REFUSED.has(raw)) status = "REFUSED";
  return {
    status,
    amount: tx.amount != null ? Number(tx.amount) : undefined,
    currency: tx.currency,
    method: tx.payment_method,
    message: `${last.data?.message || ""} (${raw})`.trim(),
  };
};

/** Vérifie la signature d'un webhook (HMAC-SHA256 du corps brut avec le secret). */
const verifyWebhook = (rawBody, signature) => {
  const secret = process.env.NOTCHPAY_WEBHOOK_SECRET;
  if (!secret) return false;
  if (!rawBody || !signature) return false;
  const expected = crypto.createHmac("sha256", secret).update(rawBody).digest("hex");
  const a = Buffer.from(expected);
  const b = Buffer.from(String(signature));
  return a.length === b.length && crypto.timingSafeEqual(a, b);
};

/** Références candidates contenues dans un webhook (le schéma exact n'est pas documenté). */
const referencesFromWebhook = (event) => {
  const d = event?.data || {};
  return [d.merchant_reference, d.trxref, d.reference, d.id, d.transaction?.reference, d.transaction?.id]
    .filter((v) => typeof v === "string" && v);
};

module.exports = {
  name: "notchpay",
  AMOUNT_STEP,
  isConfigured,
  createPayment,
  checkPayment,
  verifyWebhook,
  referencesFromWebhook,
};
