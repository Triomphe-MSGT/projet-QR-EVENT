/**
 * Filtres de la page « Explorer », lus depuis l'URL (fonctions pures).
 * Paramètres : query, city | cities, categories, types (free,paid), formats, date (today,tomorrow,week,month), day (AAAA-MM-JJ).
 */
import { filterByPeriod, getEventDate, getUpcomingEvents } from "./eventFilters";

const list = (params, key) => (params.get(key) || "").split(",").map((s) => s.trim()).filter(Boolean);
const lower = (s) => (s || "").toLowerCase();
const categoryId = (event) => event.category?._id || event.category?.id || event.category;

export const readFilters = (params) => ({
  query: params.get("query") || "",
  cities: [...list(params, "cities"), ...list(params, "city")],
  categories: list(params, "categories"),
  types: list(params, "types"),
  formats: list(params, "formats"),
  date: params.get("date") || "",
  day: params.get("day") || "",
});

/** Nombre de filtres actifs hors recherche texte (pour le badge du bouton « Filtres »). */
export const countActiveFilters = (f) =>
  f.cities.length + f.categories.length + f.types.length + f.formats.length + (f.date ? 1 : 0) + (f.day ? 1 : 0);

export const applyListFilters = (events, f, { categoryName, now = new Date() } = {}) => {
  const q = lower(f.query);
  let result = getUpcomingEvents(events, { now }).filter((e) => {
    if (q && ![e.name, e.title, e.description, e.location, e.city].some((v) => lower(v).includes(q))) return false;
    if (f.cities.length && !f.cities.some((c) => lower(e.city) === lower(c))) return false;
    if (f.categories.length && !f.categories.includes(categoryId(e))) return false;
    if (categoryName && e.category?.name !== categoryName) return false;
    if (f.types.length && !f.types.some((t) => (t === "free" ? !e.price : t === "paid" ? e.price > 0 : true))) return false;
    if (f.formats.length && !f.formats.includes(e.format || e.type)) return false;
    if (f.day && getEventDate(e).toISOString().slice(0, 10) !== f.day) return false;
    return true;
  });
  if (f.date) result = filterByPeriod(result, f.date, now);
  return result;
};
