/**
 * Liste paginée des événements publics (page « Explorer », accueil, « Dans la même catégorie »).
 * Les filtres reproduisent ceux de l'écran (frontend/src/features/events/utils/listFilters.js),
 * mais côté serveur : le téléphone ne télécharge plus que la page affichée.
 */
const isObjectId = (id) => /^[a-f0-9]{24}$/i.test(String(id));

const DEFAULT_LIMIT = 12;
const MAX_LIMIT = 60;
const DAY_MS = 24 * 3600 * 1000;
const DOUALA_OFFSET_MS = 3600 * 1000; // UTC+1, sans heure d'été

/** Minuit (heure du Cameroun) du jour de `now`, en date UTC. */
const doualaMidnight = (now = new Date()) => {
  const local = new Date(now.getTime() + DOUALA_OFFSET_MS);
  return new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate()) - DOUALA_OFFSET_MS);
};

/** Bornes [début, fin] d'une période (« today », « tomorrow », « week », « month »), heure du Cameroun. */
const periodRange = (period, now = new Date()) => {
  const today = doualaMidnight(now);
  const t = today.getTime();
  switch (period) {
    case "today":
      return [today, new Date(t + DAY_MS - 1)];
    case "tomorrow":
      return [new Date(t + DAY_MS), new Date(t + 2 * DAY_MS - 1)];
    case "week":
      return [today, new Date(t + 7 * DAY_MS)];
    case "month": {
      const local = new Date(t + DOUALA_OFFSET_MS);
      return [today, new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth() + 1, local.getUTCDate()) - DOUALA_OFFSET_MS)];
    }
    default:
      return null;
  }
};

const escapeRegex = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** « a,b » ou ["a","b"] → ["a","b"] (sans vides, 20 valeurs au plus). */
const listParam = (value) =>
  (Array.isArray(value) ? value : String(value ?? "").split(","))
    .map((v) => String(v).trim())
    .filter(Boolean)
    .slice(0, 20);

const toInt = (value, fallback, min, max) => {
  const n = Number.parseInt(value, 10);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
};

/** La requête demande-t-elle une page (sinon : ancienne réponse, la liste complète) ? */
const wantsPage = (query = {}) => query.page !== undefined || query.limit !== undefined;

const readPaging = (query = {}) => ({
  page: toInt(query.page, 1, 1, 10000),
  limit: toInt(query.limit, DEFAULT_LIMIT, 1, MAX_LIMIT),
});

/**
 * Filtre MongoDB des événements publics à venir correspondant aux paramètres.
 * @param {object} query      paramètres de l'URL (query, cities, categories, types, formats, date, day, organizer)
 * @param {object} [opts]
 * @param {Date}   [opts.now]
 * @param {string} [opts.categoryId]  catégorie retrouvée à partir de son nom (page /categories/:name)
 */
const buildListFilter = (query = {}, { now = new Date(), categoryId } = {}) => {
  const today = doualaMidnight(now);
  const and = [
    { visibility: { $ne: "private" } },
    { hidden: null },
    { $or: [{ startDate: { $gte: today } }, { endDate: { $gte: today } }] },
  ];

  const text = String(query.query || "").trim().slice(0, 80);
  if (text) {
    const re = new RegExp(escapeRegex(text), "i");
    and.push({ $or: [{ name: re }, { description: re }, { city: re }, { neighborhood: re }] });
  }

  const cities = [...listParam(query.cities), ...listParam(query.city)];
  if (cities.length) and.push({ city: { $in: cities.map((c) => new RegExp(`^\\s*${escapeRegex(c)}\\s*$`, "i")) } });

  const categories = listParam(query.categories).filter(isObjectId);
  if (listParam(query.categories).length && !categories.length) and.push({ _id: null }); // aucune catégorie valide : aucun résultat
  if (categories.length) and.push({ category: { $in: categories } });
  if (categoryId !== undefined) and.push({ category: categoryId || null });

  if (query.organizer) {
    if (!isObjectId(query.organizer)) and.push({ _id: null });
    else and.push({ organizer: String(query.organizer) });
  }

  const types = listParam(query.types);
  const free = types.includes("free");
  const paid = types.includes("paid");
  if (free && !paid) and.push({ $or: [{ price: 0 }, { price: null }] });
  if (paid && !free) and.push({ price: { $gt: 0 } });

  const formats = listParam(query.formats);
  if (formats.length) and.push({ $or: [{ format: { $in: formats } }, { type: { $in: formats } }] });

  if (/^\d{4}-\d{2}-\d{2}$/.test(String(query.day || ""))) {
    const start = new Date(`${query.day}T00:00:00.000Z`);
    if (!Number.isNaN(start.getTime())) and.push({ startDate: { $gte: start, $lt: new Date(start.getTime() + DAY_MS) } });
  }

  const range = periodRange(String(query.date || ""), now);
  if (range) {
    const [start, end] = range;
    // Un événement sur plusieurs jours compte dès qu'il se déroule pendant la période
    and.push({ startDate: { $lte: end } }, { $or: [{ endDate: { $gte: start } }, { startDate: { $gte: start } }] });
  }

  return { $and: and };
};

module.exports = { buildListFilter, readPaging, wantsPage, periodRange, doualaMidnight, listParam, DEFAULT_LIMIT, MAX_LIMIT };
