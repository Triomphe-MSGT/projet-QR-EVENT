/**
 * Les 10 catégories de base de QR-Event.
 * Elles sont créées au démarrage si elles manquent ; l'administrateur peut en ajouter d'autres.
 * `legacy` : anciens noms à fusionner dans la catégorie (voir scripts/seed-base-categories.js).
 */
const BASE_CATEGORIES = [
  { name: "Concerts", icon: "Music", description: "Concerts, live, scènes musicales", legacy: ["concert", "musique"] },
  { name: "Festivals", icon: "Sparkles", description: "Festivals, plein air, grands rassemblements", legacy: ["festival"] },
  { name: "Soirées", icon: "PartyPopper", description: "Soirées, clubs, afterworks", legacy: ["soiree", "soirée", "fete", "fête"] },
  { name: "Spectacles et humour", icon: "Mic2", description: "Théâtre, stand-up, danse, spectacles", legacy: ["spectacle", "humour", "theatre", "théâtre"] },
  { name: "Culture et traditions", icon: "Palette", description: "Patrimoine, fêtes culturelles, expositions", legacy: ["fete culturelle", "fête culturelle", "culture", "culturel"] },
  { name: "Conférences", icon: "Users", description: "Conférences, salons, rencontres professionnelles", legacy: ["conference", "conférence", "salon"] },
  { name: "Formations et ateliers", icon: "GraduationCap", description: "Formations, ateliers, masterclass", legacy: ["formation", "atelier", "masterclass"] },
  { name: "Hackathons et tech", icon: "Cpu", description: "Hackathons, meetups, technologie", legacy: ["hackathon", "tech", "technologie"] },
  { name: "Sport", icon: "Trophy", description: "Matchs, tournois, courses, fan zones", legacy: ["sports"] },
  { name: "Gastronomie", icon: "Utensils", description: "Dégustations, brunchs, cuisine", legacy: ["gastronomie", "cuisine", "food"] },
];

/** Nombre minimal de centres d'intérêt à choisir à l'inscription. */
const MIN_INTERESTS = 3;

/** Clé de comparaison : minuscules, sans accents ni espaces superflus. */
const normalizeName = (name) =>
  String(name || "").normalize("NFD").replace(/[̀-ͯ]/g, "").trim().toLowerCase().replace(/\s+/g, " ");

/**
 * Crée les catégories de base absentes (ne modifie ni ne supprime rien).
 * @param {import("mongoose").Model} Category
 */
const ensureBaseCategories = async (Category) => {
  const existing = new Set((await Category.find().select("name").lean()).map((c) => normalizeName(c.name)));
  const missing = BASE_CATEGORIES.filter((c) => !existing.has(normalizeName(c.name)));
  if (missing.length) {
    await Category.insertMany(missing.map(({ name, icon, description }) => ({ name, icon, description })), { ordered: false });
  }
  return missing.length;
};

module.exports = { BASE_CATEGORIES, MIN_INTERESTS, normalizeName, ensureBaseCategories };
