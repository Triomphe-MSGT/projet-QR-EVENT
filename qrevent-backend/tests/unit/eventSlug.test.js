const { slugify, baseSlug, uniqueSlug, ensureSlugs, isSlug } = require("../../utils/eventSlug");

describe("adresse lisible d'un événement", () => {
  test("sans accents ni ponctuation, coupée entre deux mots", () => {
    expect(slugify("  Fête de l'Été : c'est parti ! ")).toBe("fete-de-l-ete-c-est-parti");
    expect(slugify("Cœur")).toBe("coeur");
    const long = slugify("mot ".repeat(40));
    expect(long.length).toBeLessThanOrEqual(60);
    expect(long).toMatch(/^mot(-mot)*$/);
  });

  test("nom + ville, sans répéter la ville", () => {
    expect(baseSlug({ name: "Concert Jazz", city: "Douala" })).toBe("concert-jazz-douala");
    expect(baseSlug({ name: "Douala Music Fest", city: "Douala" })).toBe("douala-music-fest");
    expect(baseSlug({ name: "🎉🎉🎉" })).toBe("evenement");
    expect(baseSlug({ name: "Past" })).toBe("evenement-past"); // mot pris par une route
    expect(isSlug("a".repeat(24))).toBe(false); // ressemble à un identifiant
  });

  test("deux événements du même nom : -2, -3…", async () => {
    const taken = new Set(["gala-yaounde", "gala-yaounde-2"]);
    const Event = { exists: async ({ slug }) => taken.has(slug) };
    expect(await uniqueSlug({ name: "Gala", city: "Yaoundé" }, Event)).toBe("gala-yaounde-3");
  });

  test("privé : fin impossible à deviner", async () => {
    expect(await uniqueSlug({ name: "Mariage Awa", visibility: "private" }, {})).toMatch(/^mariage-awa-[0-9a-f]{8}$/);
  });

  test("les anciens événements reçoivent chacun une adresse différente", async () => {
    const saved = new Set();
    const rows = [{ _id: 1, name: "Gala" }, { _id: 2, name: "Gala" }];
    const Event = {
      find: () => ({ select: () => ({ lean: async () => rows }) }),
      exists: async ({ slug }) => saved.has(slug),
      updateOne: async (_f, { $set }) => saved.add($set.slug),
    };
    expect(await ensureSlugs(Event)).toBe(2);
    expect([...saved]).toEqual(["gala", "gala-2"]);
  });

  test("le modèle Event choisit l'adresse à la création seulement", async () => {
    const Event = jest.requireActual("../../models/event");
    const exists = jest.spyOn(Event, "exists").mockResolvedValue(null);
    const event = new Event({ name: "Concert Jazz", city: "Douala" });
    await event.validate().catch(() => {});
    expect(event.slug).toBe("concert-jazz-douala");
    exists.mockClear();
    const old = Event.hydrate({ _id: event._id, name: "Ancien" });
    await old.validate().catch(() => {});
    expect(old.slug).toBeUndefined();
    expect(exists).not.toHaveBeenCalled();
    exists.mockRestore();
  });
});
