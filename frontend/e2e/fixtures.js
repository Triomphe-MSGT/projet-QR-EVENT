// Données et simulations réseau partagées par les tests de bout en bout.
const DAY = 24 * 60 * 60 * 1000;
const at = (days) => {
  const d = new Date();
  d.setHours(12, 0, 0, 0);
  return new Date(d.getTime() + days * DAY).toISOString();
};

export const EVENTS = [
  { _id: "e1", name: "Concert du jour", title: "Concert du jour", startDate: at(0), city: "Douala", price: 0, category: { name: "Musique" } },
  { _id: "e2", name: "Salon de l'emploi", title: "Salon de l'emploi", startDate: at(3), city: "Yaoundé", price: 2000, category: { name: "Business" } },
  { _id: "e3", name: "Festival Ngondo", title: "Festival Ngondo", startDate: at(20), city: "Douala", price: 5000, category: { name: "Culture" } },
  { _id: "old", name: "Événement passé", title: "Événement passé", startDate: at(-5), city: "Douala", price: 0, category: { name: "Culture" } },
];

export const CATEGORIES = [{ _id: "c-musique", id: "c-musique", name: "Musique", emoji: "🎵" }];

/** Simule le backend (localhost:3001) et bloque les ressources externes. */
export const mockNetwork = async (page) => {
  await page.route("http://localhost:3001/**", (route) => {
    const url = route.request().url();
    if (/\/api\/events(\?|$)/.test(url)) return route.fulfill({ json: EVENTS });
    const detail = url.match(/\/api\/events\/(\w+)$/);
    if (detail) return route.fulfill({ json: EVENTS.find((e) => e._id === detail[1]) || {} });
    if (/\/api\/categories$/.test(url)) return route.fulfill({ json: CATEGORIES });
    return route.fulfill({ json: [] });
  });
  await page.route(/pravatar|unsplash|onrender|picsum|googleapis|gstatic|openstreetmap/, (route) => route.abort());
};
