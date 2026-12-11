const mongoose = require("mongoose");

/** Signalement d'un événement par un utilisateur connecté (un seul par personne et par événement). */
const reportSchema = new mongoose.Schema(
  {
    event: { type: mongoose.Schema.Types.ObjectId, ref: "Event", required: true },
    reporter: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    reason: { type: String, enum: ["fake", "scam", "wrong_info", "inappropriate", "other"], required: true },
    details: { type: String, trim: true, maxlength: 500 },
    status: { type: String, enum: ["open", "closed"], default: "open", index: true },
  },
  { timestamps: true }
);

reportSchema.index({ event: 1, reporter: 1 }, { unique: true });
reportSchema.index({ createdAt: 1 }, { expireAfterSeconds: 365 * 24 * 3600 });

module.exports = mongoose.model("Report", reportSchema);
