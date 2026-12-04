const mongoose = require("mongoose");

const inscriptionSchema = new mongoose.Schema(
  {
    event: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Event",
      required: true,
    },
    participant: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    // Absents pour un événement uniquement en ligne (pas de QR) : l'inscription
    // sert alors au bouton « Rejoindre » et au suivi de présence.
    qrCodeImage: {
      type: String,
    },

    qrCodeToken: {
      type: String,
      unique: true,
      sparse: true,
    },
    // Événement en ligne : premier et dernier clic sur « Rejoindre »
    joinedAt: Date,
    lastJoinAt: Date,
    // Pour empêcher une double utilisation
    isValidated: {
      type: Boolean,
      default: false,
    },
    // Traçabilité du contrôle d'accès (auparavant absents du schéma :
    // Mongoose les ignorait silencieusement lors de la validation du billet)
    validatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },
    validatedAt: {
      type: Date,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Inscription", inscriptionSchema);
