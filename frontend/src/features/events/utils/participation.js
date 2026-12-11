import { t } from "@/i18n";

/** Erreurs du formulaire d'inscription (objet vide si tout est valide). */
export const validateParticipation = (data) => {
  const errors = {};
  if (!data.fullName.trim()) errors.fullName = t("Le nom complet est requis.");
  if (!data.profession.trim()) errors.profession = t("Le métier est requis.");
  if (!data.email.trim()) errors.email = t("L'email est requis.");
  else if (!/\S+@\S+\.\S+/.test(data.email)) errors.email = t("L'adresse email est invalide.");
  if (!data.gender) errors.gender = t("Veuillez sélectionner votre sexe.");
  if (data.phone && !/^\+?[\d\s.-]{8,20}$/.test(data.phone.trim())) errors.phone = t("Numéro de téléphone invalide.");
  return errors;
};
