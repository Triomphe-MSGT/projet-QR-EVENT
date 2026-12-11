import { t } from "@/i18n";
/**
 * Informations publiques du site, utilisées par le pied de page, la page Contact
 * et les pages légales.
 *
 * À COMPLÉTER avant la mise en ligne : les valeurs entre crochets sont des
 * emplacements à remplacer par les vraies informations de l'éditeur.
 */
export const SITE = {
  name: "QR-Event",
  publisher: "[Nom de la personne ou de la structure qui édite QR-Event]",
  address: "[Adresse postale], Cameroun",
  email: "[contact@votre-domaine]",
  // Numéro au format international, sans espaces ni « + » (utilisé pour le lien WhatsApp).
  whatsapp: "[2376XXXXXXXX]",
  lastUpdate: "11 décembre 2026",
};

/** Une information encore entre crochets n'est jamais montrée au public. */
export const filled = (value) => (value && !value.includes("[") ? value : null);

/** Lien « Écrire sur WhatsApp », ou null tant que le numéro n'est pas renseigné. */
export const whatsappLink = (text = "") =>
  /^\d{8,15}$/.test(SITE.whatsapp) ? `https://wa.me/${SITE.whatsapp}${text ? `?text=${encodeURIComponent(text)}` : ""}` : null;

/** Pages légales et contact (pied de page, aide). Les contenus sont dans pages/public/LegalPage.jsx. */
export const LEGAL_LINKS = [
  { to: "/a-propos", label: t("À propos") },
  { to: "/mentions-legales", label: t("Mentions légales") },
  { to: "/cgu", label: t("Conditions d'utilisation") },
  { to: "/confidentialite", label: t("Politique de confidentialité") },
  { to: "/contact", label: t("Nous contacter") },
];
