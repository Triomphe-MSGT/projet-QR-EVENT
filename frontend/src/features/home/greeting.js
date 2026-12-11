import { t, LOCALE } from "@/i18n";

/**
 * Salutation d'accueil : « Bonjour » ou « Bonsoir » selon l'heure,
 * suivie du prénom correctement écrit (majuscule initiale, y compris pour les prénoms composés).
 */

export const salutationFor = (date = new Date()) => (date.getHours() >= 18 || date.getHours() < 4 ? t("Bonsoir") : t("Bonjour"));

const capitalize = (word) => word.charAt(0).toLocaleUpperCase(LOCALE) + word.slice(1).toLocaleLowerCase(LOCALE);

/** « jean-PAUL mbarga » → « Jean-Paul » ; chaîne vide si aucun nom. */
export const firstNameOf = (user) => {
  const first = String(user?.nom || user?.name || "").trim().split(/\s+/)[0] || "";
  return first.split("-").filter(Boolean).map(capitalize).join("-");
};

/** « Lundi 7 décembre » */
export const todayLabel = (date = new Date()) => {
  const label = date.toLocaleDateString(LOCALE, { weekday: "long", day: "numeric", month: "long" });
  return label.charAt(0).toLocaleUpperCase(LOCALE) + label.slice(1);
};
