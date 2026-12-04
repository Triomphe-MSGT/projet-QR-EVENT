/**
 * Normalisation des noms de ville.
 * Avant : « Dschang » et « Dschang » (espace en trop) ou « dschang » apparaissaient
 * comme deux villes différentes dans les filtres.
 */

/** « dschang  » → « Dschang », « yaoundé » → « Yaoundé », « bafoussam-ville » → « Bafoussam-Ville ». */
const normalizeCity = (value) => {
  if (typeof value !== "string") return value;
  const clean = value.trim().replace(/\s+/g, " ");
  return clean.replace(/(^|[\s-])(\p{L})/gu, (_, sep, letter) => sep + letter.toUpperCase());
};

/** Clé de comparaison : sans accents, sans casse, sans espaces superflus. */
const cityKey = (value) =>
  normalizeCity(value)
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase();

/** Liste de villes sans vides ni doublons, triée par ordre alphabétique français. */
const uniqueCities = (values) => {
  const seen = new Map();
  for (const value of values || []) {
    if (typeof value !== "string" || !value.trim()) continue;
    const key = cityKey(value);
    if (!seen.has(key)) seen.set(key, normalizeCity(value));
  }
  return [...seen.values()].sort((a, b) => a.localeCompare(b, "fr"));
};

module.exports = { normalizeCity, cityKey, uniqueCities };
