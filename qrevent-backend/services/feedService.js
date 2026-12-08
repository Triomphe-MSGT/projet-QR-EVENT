/**
 * Fil « Voir le fil » (Explorer) : événements publics à venir, présentés un par un.
 *
 * Ordre : d'abord les catégories préférées de l'utilisateur, puis les autres ;
 * dans chaque groupe, du plus proche au plus lointain. Paginé (l'application
 * recommence au début quand elle arrive au bout).
 */
const mongoose = require("mongoose");
const Event = require("../models/event");
const User = require("../models/user");

const FEED_POPULATE = [
  { path: "organizer", select: "nom image" },
  { path: "category", select: "name icon" },
];

/** Catégories préférées (ObjectId) de l'utilisateur connecté, ou liste vide. */
const preferredCategoriesOf = async (userId) => {
  if (!userId) return [];
  const user = await User.findById(userId).select("preferences.categories").lean();
  return (user?.preferences?.categories || []).map((id) => new mongoose.Types.ObjectId(String(id)));
};

/**
 * @param {object} p
 * @param {object} p.filter   filtre MongoDB des événements visibles (publics, non terminés)
 * @param {string} [p.userId]
 * @param {number} p.page     à partir de 1
 * @param {number} p.limit
 * @returns {Promise<{ events: object[], total: number }>}
 */
const getFeedPage = async ({ filter, userId, page, limit }) => {
  const preferred = await preferredCategoriesOf(userId);
  const [total, rows] = await Promise.all([
    Event.countDocuments(filter),
    Event.aggregate([
      { $match: filter },
      { $addFields: { feedRank: preferred.length ? { $cond: [{ $in: ["$category", preferred] }, 0, 1] } : 1 } },
      { $sort: { feedRank: 1, startDate: 1, _id: 1 } },
      { $skip: (page - 1) * limit },
      { $limit: limit },
      { $project: { feedRank: 0 } },
    ]),
  ]);
  const events = await Event.populate(rows, FEED_POPULATE);
  return { events, total };
};

module.exports = { getFeedPage };
