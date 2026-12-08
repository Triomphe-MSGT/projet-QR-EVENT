/**
 * Centres d'intérêt de l'utilisateur (choisis au premier lancement, modifiables ensuite).
 * Servent à mettre en avant les événements des catégories préférées.
 */
const mongoose = require("mongoose");
const User = require("../models/user");
const Category = require("../models/category");
const { MIN_INTERESTS } = require("../utils/baseCategories");

const MAX_INTERESTS = 30;

/** GET /api/users/me/preferences → { categories: [id], minimum } */
const getMyPreferences = async (req, res) => {
  const user = await User.findById(req.user.id).select("preferences").lean();
  if (!user) return res.status(404).json({ error: "Utilisateur non trouvé." });
  res.json({ categories: (user.preferences?.categories || []).map(String), minimum: MIN_INTERESTS });
};

/** PUT /api/users/me/preferences — Body : { categories: [id, ...] } (au moins MIN_INTERESTS) */
const updateMyPreferences = async (req, res) => {
  const { categories } = req.body;
  if (!Array.isArray(categories)) return res.status(400).json({ error: "Liste de catégories attendue." });

  const ids = [...new Set(categories.filter((id) => typeof id === "string"))];
  if (ids.length < MIN_INTERESTS) {
    return res.status(400).json({ error: `Choisissez au moins ${MIN_INTERESTS} catégories.` });
  }
  if (ids.length > MAX_INTERESTS || ids.some((id) => !mongoose.isValidObjectId(id))) {
    return res.status(400).json({ error: "Catégories invalides." });
  }
  const found = await Category.countDocuments({ _id: { $in: ids } });
  if (found !== ids.length) return res.status(400).json({ error: "Une catégorie n'existe pas." });

  await User.updateOne({ _id: req.user.id }, { $set: { "preferences.categories": ids, "preferences.updatedAt": new Date() } });
  res.json({ categories: ids, minimum: MIN_INTERESTS });
};

module.exports = { getMyPreferences, updateMyPreferences };
