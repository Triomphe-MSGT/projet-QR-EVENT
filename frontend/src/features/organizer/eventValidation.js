/**
 * Règles de validation du formulaire d'événement (fonctions pures, testées).
 */
export const VISIBILITIES = ["public", "private"];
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
  if (!name) errors.name = "Donnez un nom à l'événement.";
  else if (name.length < 3) errors.name = "Le nom doit contenir au moins 3 caractères.";
  else if (name.length > 100) errors.name = "100 caractères maximum.";

  if (!f.category) errors.category = "Choisissez une catégorie.";

  const description = f.description.trim();
  if (!description) errors.description = "Ajoutez une description.";
  else if (description.length < 20) errors.description = "Décrivez l'événement en 20 caractères au moins.";

  if (!f.startDate) errors.startDate = "Choisissez une date.";
  else if (f.startDate !== originalStartDate && f.startDate < todayISO(now)) errors.startDate = "La date ne peut pas être passée.";
  if (f.endDate && f.startDate && f.endDate < f.startDate) errors.endDate = "La fin doit être après le début.";

  if (f.format !== "En ligne" && !f.city.trim()) errors.city = "Indiquez la ville.";

  const price = Number(f.price);
  if (f.price === "" || Number.isNaN(price) || price < 0 || !Number.isInteger(price)) errors.price = "Entrez un prix entier positif (0 = gratuit).";
  else if (price > MAX_PRICE) errors.price = "Prix trop élevé.";

  if (!VISIBILITIES.includes(f.visibility)) errors.visibility = "Choisissez la visibilité.";

  if (f.image) {
    if (!String(f.image.type || "").startsWith("image/")) errors.image = "Le fichier doit être une image.";
    else if (f.image.size > MAX_IMAGE_BYTES) errors.image = "Image trop lourde (5 Mo maximum).";
  }
  return errors;
};

/** Lien public de l'événement, à partager (indispensable pour un événement privé). */
export const eventShareUrl = (id, origin = window.location.origin) => `${origin}/events/${id}`;
