const mongoose = require("mongoose");

/**
 * Fiche d'historique d'un événement terminé (2 jours après sa fin).
 * Seul ce résumé est gardé : l'événement, ses inscriptions, invitations, J'aime,
 * favoris et médias sont supprimés. L'organisateur peut effacer la fiche.
 */
const eventArchiveSchema = new mongoose.Schema(
  {
    organizer: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    eventId: { type: mongoose.Schema.Types.ObjectId, required: true, unique: true },
    name: { type: String, required: true },
    startDate: Date,
    endDate: Date,
    city: String,
    format: String,
    categoryName: String,
    price: { type: Number, default: 0 },
    stats: {
      registered: { type: Number, default: 0 }, // inscrits (comptes + invités confirmés)
      attended: { type: Number, default: 0 }, // entrées scannées
      likes: { type: Number, default: 0 },
    },
    archivedAt: { type: Date, default: Date.now },
  },
  { versionKey: false }
);

eventArchiveSchema.set("toJSON", {
  transform: (doc, ret) => {
    ret.id = String(ret._id);
    delete ret._id;
  },
});

module.exports = mongoose.model("EventArchive", eventArchiveSchema);
