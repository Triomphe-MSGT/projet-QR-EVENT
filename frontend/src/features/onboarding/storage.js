/**
 * Mémorise que la présentation de l'application a été vue (une seule fois par appareil).
 * Le stockage peut être indisponible (navigation privée) : on considère alors la présentation vue.
 */
const KEY = "qrevent.onboarding.v1";

export const hasSeenOnboarding = () => {
  try {
    return localStorage.getItem(KEY) === "done";
  } catch {
    return true;
  }
};

export const markOnboardingSeen = () => {
  try {
    localStorage.setItem(KEY, "done");
  } catch {
    /* stockage indisponible : rien à faire */
  }
};
