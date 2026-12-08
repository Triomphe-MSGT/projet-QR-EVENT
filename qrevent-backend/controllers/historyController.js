/**
 * Historique de l'organisateur : fiches des événements terminés et archivés.
 */
const mongoose = require("mongoose");
const EventArchive = require("../models/eventArchive");

const isAdmin = (user) => String(user?.role || "").toLowerCase() === "administrateur";

/** GET /api/events/history — fiches de l'organisateur connecté, les plus récentes d'abord */
const listHistory = async (req, res) => {
  const items = await EventArchive.find({ organizer: req.user.id }).sort({ startDate: -1 }).limit(500).lean();
  res.json(items.map(({ _id, ...rest }) => ({ ...rest, id: String(_id) })));
};

/** DELETE /api/events/history/:archiveId — supprime une fiche (son organisateur ou un administrateur) */
const deleteHistoryItem = async (req, res) => {
  const { archiveId } = req.params;
  if (!mongoose.isValidObjectId(archiveId)) return res.status(400).json({ error: "Identifiant invalide." });
  const filter = isAdmin(req.user) ? { _id: archiveId } : { _id: archiveId, organizer: req.user.id };
  const result = await EventArchive.deleteOne(filter);
  if (!result.deletedCount) return res.status(404).json({ error: "Fiche introuvable." });
  res.status(204).end();
};

module.exports = { listHistory, deleteHistoryItem };
