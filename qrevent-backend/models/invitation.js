const mongoose = require("mongoose");
const crypto = require("crypto");

/**
 * Invitation personnelle à un événement privé (liste d'invités ou demande validée).
 * L'invité n'a pas besoin de compte : son lien personnel (/i/<token>) lui permet de
 * répondre, d'afficher son billet et, en ligne, de rejoindre l'événement.
 */
const newToken = () => crypto.randomBytes(9).toString("base64url"); // 12 caractères

const invitationSchema = new mongoose.Schema(
  {
    event: { type: mongoose.Schema.Types.ObjectId, ref: "Event", required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 120 },
    phone: { type: String, trim: true }, // format international sans « + » : 2376XXXXXXXX
    email: { type: String, trim: true, lowercase: true },
    token: { type: String, required: true, unique: true, default: newToken },
    status: {
      type: String,
      // requested : demande en attente · invited : invitation envoyée · confirmed : a dit oui
      // declined : a dit non · refused : demande refusée par l'organisateur
      enum: ["requested", "invited", "confirmed", "declined", "refused"],
      default: "invited",
      index: true,
    },
    source: { type: String, enum: ["organizer", "request"], default: "organizer" },
    requestMessage: { type: String, maxlength: 500 },
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User" }, // compte lié, si l'invité en a un
    // Accompagnants (« +1 ») : nombre autorisé par l'organisateur, et ceux qui viennent
    plusOnes: { type: Number, default: 0, min: 0, max: 10 },
    companions: [
      {
        name: { type: String, trim: true, maxlength: 120 },
        qrCodeToken: String,
        qrCodeImage: String,
        checkedInAt: Date,
        checkedInBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
      },
    ],
    // Billet (pas de QR pour un événement uniquement en ligne)
    qrCodeToken: { type: String, unique: true, sparse: true },
    qrCodeImage: String,
    invitedAt: Date,
    lastSentAt: Date,
    respondedAt: Date,
    checkedInAt: Date,
    checkedInBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    joinedAt: Date,
    lastJoinAt: Date,
  },
  { timestamps: true }
);

invitationSchema.index({ event: 1, phone: 1 });
invitationSchema.index({ "companions.qrCodeToken": 1 }, { sparse: true });
invitationSchema.index({ event: 1, email: 1 });

invitationSchema.set("toJSON", {
  transform: (doc, ret) => {
    ret.id = ret._id.toString();
    delete ret._id;
    delete ret.__v;
  },
});

invitationSchema.statics.newToken = newToken;

module.exports = mongoose.model("Invitation", invitationSchema);
