/**
 * Choix du fournisseur de paiement (variable PAYMENT_PROVIDER).
 *  - notchpay (par défaut) : camerounais, compte possible au nom d'une personne
 *  - cinetpay              : conservé en option
 * Pour en ajouter un : créer un fichier avec isConfigured, createPayment, checkPayment
 * (et AMOUNT_STEP), puis l'enregistrer ici.
 */
const notchpay = require("./notchpay");
const cinetpay = require("./cinetpay");

const PROVIDERS = { notchpay, cinetpay };
const DEFAULT_PROVIDER = "notchpay";

const getProvider = (name = process.env.PAYMENT_PROVIDER || DEFAULT_PROVIDER) => {
  const provider = PROVIDERS[name];
  if (!provider) throw new Error(`Fournisseur de paiement inconnu : ${name}`);
  return provider;
};

module.exports = { getProvider, DEFAULT_PROVIDER };
