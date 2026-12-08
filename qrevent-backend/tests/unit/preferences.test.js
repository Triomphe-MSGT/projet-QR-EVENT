/**
 * Centres d'intérêt : au moins 3 catégories existantes, identifiants valides uniquement.
 */
jest.mock("../../models/user", () => ({ findById: jest.fn(), updateOne: jest.fn() }));
jest.mock("../../models/category", () => ({ countDocuments: jest.fn() }));
const User = require("../../models/user");
const Category = require("../../models/category");
const { updateMyPreferences } = require("../../controllers/preferencesController");
const { BASE_CATEGORIES, ensureBaseCategories, normalizeName } = require("../../utils/baseCategories");

const id = (n) => String(n).padStart(24, "0");
const call = async (body) => {
  const res = { status: jest.fn(function status() { return this; }), json: jest.fn() };
  await updateMyPreferences({ body, user: { id: id("u") } }, res);
  return res;
};

beforeEach(() => jest.clearAllMocks());

describe("PUT /users/me/preferences", () => {
  test("refuse moins de 3 catégories", async () => {
    const res = await call({ categories: [id(1), id(2)] });
    expect(res.status).toHaveBeenCalledWith(400);
    expect(User.updateOne).not.toHaveBeenCalled();
  });

  test("refuse un identifiant invalide ou un opérateur", async () => {
    expect((await call({ categories: [id(1), id(2), "abc"] })).status).toHaveBeenCalledWith(400);
    expect((await call({ categories: [id(1), id(2), { $ne: 1 }] })).status).toHaveBeenCalledWith(400);
  });

  test("refuse une catégorie qui n'existe pas", async () => {
    Category.countDocuments.mockResolvedValue(2);
    expect((await call({ categories: [id(1), id(2), id(3)] })).status).toHaveBeenCalledWith(400);
  });

  test("enregistre la sélection sans doublons", async () => {
    Category.countDocuments.mockResolvedValue(3);
    const res = await call({ categories: [id(1), id(2), id(3), id(3)] });
    expect(res.status).not.toHaveBeenCalled();
    expect(User.updateOne.mock.calls[0][1].$set["preferences.categories"]).toEqual([id(1), id(2), id(3)]);
  });
});

describe("catégories de base", () => {
  test("10 catégories, noms comparés sans accents ni casse", async () => {
    expect(BASE_CATEGORIES).toHaveLength(10);
    expect(normalizeName("  Fête   Culturelle ")).toBe("fete culturelle");
    const insertMany = jest.fn();
    const created = await ensureBaseCategories({
      find: () => ({ select: () => ({ lean: async () => [{ name: "concerts" }, { name: "SPORT" }] }) }),
      insertMany,
    });
    expect(created).toBe(8);
    expect(insertMany.mock.calls[0][0].map((c) => c.name)).not.toContain("Concerts");
  });
});
