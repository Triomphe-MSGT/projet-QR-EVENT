/** Erreurs du formulaire d'inscription (objet vide si tout est valide). */
export const validateParticipation = (data) => {
  const errors = {};
  if (!data.fullName.trim()) errors.fullName = "Le nom complet est requis.";
  if (!data.profession.trim()) errors.profession = "Le métier est requis.";
  if (!data.email.trim()) errors.email = "L'email est requis.";
  else if (!/\S+@\S+\.\S+/.test(data.email)) errors.email = "L'adresse email est invalide.";
  if (!data.gender) errors.gender = "Veuillez sélectionner votre sexe.";
  if (data.phone && !/^\+?[\d\s.-]{8,20}$/.test(data.phone.trim())) errors.phone = "Numéro de téléphone invalide.";
  return errors;
};
