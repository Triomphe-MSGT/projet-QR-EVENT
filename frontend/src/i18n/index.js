/**
 * Langues de QR-Event : français (référence) et anglais.
 *
 *  t("Texte en français", a, b) → traduction de la langue choisie ; {0}, {1}… sont remplacés par a, b…
 *  Le texte français sert de clé : sans traduction, il s'affiche tel quel (rien ne casse).
 *
 * La langue est fixée au démarrage (choix enregistré, sinon langue du téléphone).
 * Le dictionnaire anglais n'est téléchargé que si l'anglais est choisi : main.jsx attend i18nReady
 * avant de charger l'application.
 * Changer de langue recharge l'application : tous les textes, y compris les listes
 * définies une fois pour toutes en haut des fichiers, passent alors dans la nouvelle langue.
 */
const STORAGE_KEY = "qrevent.lang";
export const LANGUAGES = [
  { code: "fr", label: "Français" },
  { code: "en", label: "English" },
];

const detect = () => {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (LANGUAGES.some((l) => l.code === saved)) return saved;
  } catch {
    /* stockage indisponible : langue du téléphone */
  }
  const device = (typeof navigator !== "undefined" && (navigator.languages?.[0] || navigator.language)) || "fr";
  return /^en\b/i.test(device) ? "en" : "fr";
};

/** Langue de l'interface : "fr" ou "en". */
export const lang = detect();
/** Pour les dates et les nombres (toLocaleDateString, Intl…). */
export const LOCALE = lang === "en" ? "en-GB" : "fr-FR";

let dictionary = null;
/** Résolue quand les traductions sont prêtes (tout de suite en français). Sans réseau : reste en français. */
export const i18nReady =
  lang === "en"
    ? import("./en")
        .then((m) => {
          dictionary = m.default;
        })
        .catch(() => {})
    : Promise.resolve();

export const t = (text, ...args) => {
  const out = (dictionary && dictionary[text]) || text;
  return args.length ? String(out).replace(/\{(\d+)\}/g, (m, i) => (args[i] ?? "")) : out;
};

export const setLanguage = (code) => {
  if (code === lang || !LANGUAGES.some((l) => l.code === code)) return;
  try {
    localStorage.setItem(STORAGE_KEY, code);
  } catch {
    /* ignoré : la langue reviendra à celle du téléphone */
  }
  window.location.reload();
};

if (typeof document !== "undefined") document.documentElement.lang = lang;
