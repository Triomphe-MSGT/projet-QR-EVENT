import { siteOrigin } from "../../config/siteOrigin";
import { t } from "@/i18n";
/**
 * Règles de validation du formulaire d'événement (fonctions pures, testées).
 */
export const VISIBILITIES = ["public", "private"];
export const FORMATS = ["Présentiel", "En ligne", "Hybride"];
export const PRIVATE_ACCESS = ["link", "approval", "guestlist"];
const TIME_RE = /^\d{2}:\d{2}$/;
/** Lien http(s) ou adresse du type « zoom.us/j/123 ». */
export const looksLikeUrl = (value) => /^(https?:\/\/)?[\w-]+(\.[\w-]+)+([/?#][^\s]*)?$/i.test(String(value || "").trim());
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
export const MAX_PRICE = 10_000_000;

const todayISO = (now) => {
  const d = new Date(now);
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 10);
};

/**
 * Renvoie un objet { champ: message } ; vide si le formulaire est valide.
 * @param {object} f        valeurs du formulaire
 * @param {object} options  { now, originalStartDate } — en modification, une date déjà passée
 *                          reste acceptée tant qu'elle n'est pas changée.
 */
export const validateEvent = (f, { now = new Date(), originalStartDate = "" } = {}) => {
  const errors = {};
  const name = f.name.trim();
  if (!name) errors.name = t("Donnez un nom à l'événement.");
  else if (name.length < 3) errors.name = t("Le nom doit contenir au moins 3 caractères.");
  else if (name.length > 100) errors.name = t("100 caractères maximum.");

  if (!f.category) errors.category = t("Choisissez une catégorie.");

  const description = f.description.trim();
  if (!description) errors.description = t("Ajoutez une description.");
  else if (description.length < 20) errors.description = t("Décrivez l'événement en 20 caractères au moins.");

  if (!f.startDate) errors.startDate = t("Choisissez une date.");
  else if (f.startDate !== originalStartDate && f.startDate < todayISO(now)) errors.startDate = t("La date ne peut pas être passée.");
  if (f.endDate && f.startDate && f.endDate < f.startDate) errors.endDate = t("La fin doit être après le début.");

  if (f.format !== "En ligne" && !f.city.trim()) errors.city = t("Indiquez la ville.");
  if (f.endTime && !TIME_RE.test(f.endTime)) errors.endTime = t("Heure invalide.");
  if (f.endTime && f.time && !f.endDate && f.endTime === f.time) errors.endTime = t("L'heure de fin doit être différente de l'heure de début.");

  const online = f.format === "En ligne" || f.format === "Hybride";
  if (online) {
    if (!f.linkLater && !String(f.onlineLink || "").trim()) errors.onlineLink = t("Collez le lien de connexion, ou cochez « Je l'ajouterai plus tard ».");
    else if (!f.linkLater && !looksLikeUrl(f.onlineLink)) errors.onlineLink = t("Ce lien ne semble pas valide (exemple : https://zoom.us/j/123…).");
    if (f.replayUrl && !looksLikeUrl(f.replayUrl)) errors.replayUrl = t("Ce lien ne semble pas valide.");
    if (!f.time) errors.time = t("Indiquez l'heure de début : elle sert à ouvrir le bouton « Rejoindre ».");
  }

  if (f.capacity !== "" && f.capacity != null) {
    const capacity = Number(f.capacity);
    if (!Number.isInteger(capacity) || capacity < 1) errors.capacity = t("Nombre de places : un entier positif, ou laissez vide pour illimité.");
  }
  if (f.visibility === "private" && f.privateAccess && !PRIVATE_ACCESS.includes(f.privateAccess)) errors.privateAccess = t("Choisissez comment inviter.");

  const price = Number(f.price);
  if (f.price === "" || Number.isNaN(price) || price < 0 || !Number.isInteger(price)) errors.price = t("Entrez un prix entier positif (0 = gratuit).");
  else if (price > MAX_PRICE) errors.price = t("Prix trop élevé.");
  if (price > 0 && (f.paymentMode || "whatsapp") === "whatsapp") {
    const digits = String(f.whatsappNumber || "").replace(/\D/g, "");
    if (digits.length < 8) errors.whatsappNumber = t("Indiquez votre numéro WhatsApp : les acheteurs vous écriront pour payer.");
  }

  if (!VISIBILITIES.includes(f.visibility)) errors.visibility = t("Choisissez la visibilité.");

  if (f.image) {
    if (!String(f.image.type || "").startsWith("image/")) errors.image = t("Le fichier doit être une image.");
    else if (!/^image\/(jpe?g|png|webp)$/i.test(f.image.type)) errors.image = t("Format non accepté : choisissez une image JPG, PNG ou WebP (les photos HEIC d'iPhone doivent être converties).");
    else if (f.image.size > MAX_IMAGE_BYTES) errors.image = t("Image trop lourde (5 Mo maximum).");
  }
  return errors;
};

/**
 * Lien de l'événement à partager. Événement privé : lien d'invitation avec son code secret.
 * @param {object|string} event  l'événement (ou son id, pour un événement public) ; son adresse lisible est utilisée si elle existe
 */
export const eventShareUrl = (event, origin = siteOrigin()) => {
  const id = typeof event === "object" ? event?.slug || event?.id || event?._id : event;
  const k = typeof event === "object" && event?.visibility === "private" ? event.inviteToken : null;
  return `${origin}/events/${id}${k ? `?k=${encodeURIComponent(k)}` : ""}`;
};
