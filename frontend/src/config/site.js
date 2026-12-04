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
  host: "Render Services, Inc., San Francisco, États-Unis (render.com)",
  lastUpdate: "4 décembre 2026",
};

/** Lien « Écrire sur WhatsApp », ou null tant que le numéro n'est pas renseigné. */
export const whatsappLink = (text = "") =>
  /^\d{8,15}$/.test(SITE.whatsapp) ? `https://wa.me/${SITE.whatsapp}${text ? `?text=${encodeURIComponent(text)}` : ""}` : null;

/** Pages légales et contact (pied de page, aide). Les contenus sont dans pages/public/LegalPage.jsx. */
export const LEGAL_LINKS = [
  { to: "/mentions-legales", label: "Mentions légales" },
  { to: "/cgu", label: "Conditions d'utilisation" },
  { to: "/confidentialite", label: "Politique de confidentialité" },
  { to: "/contact", label: "Contact" },
];
