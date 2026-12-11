import { t } from "@/i18n";
/** Filtres de période de l'accueil (« all » = pas de filtre). */
export const PERIODS = [
  { key: "all", label: t("Tout") },
  { key: "today", label: t("Aujourd'hui") },
  { key: "tomorrow", label: t("Demain") },
  { key: "week", label: t("Cette semaine") },
  { key: "month", label: t("Ce mois") },
];
