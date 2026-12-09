const mongoose = require("mongoose");

/**
 * Un « Je suis intéressé » sur un événement relayé. Sert à ne compter qu'une fois
 * la même personne (compte, ou empreinte anonyme du navigateur). Effacé après 90 jours.
 */
const relayInterestSchema = new mongoose.Schema(
  {
    event: { type: mongoose.Schema.Types.ObjectId, ref: "Event", required: true },
    // "u:<compte>", "v:<identifiant du navigateur>", "a:<empreinte IP + navigateur>", "mail:<compte>" (message envoyé)
    key: { type: String, required: true },
    // Autre clé d'une personne déjà comptée (son navigateur quand elle est connectée) : ne compte pas
    alias: { type: Boolean, default: false },
  },
  { timestamps: true }
);

relayInterestSchema.index({ event: 1, key: 1 }, { unique: true });
relayInterestSchema.index({ createdAt: 1 }, { expireAfterSeconds: 90 * 24 * 3600 });

module.exports = mongoose.model("RelayInterest", relayInterestSchema);
