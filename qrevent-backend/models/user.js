const mongoose = require("mongoose");

const userSchema = new mongoose.Schema({
  nom: {
    type: String,
    required: true,
  },
  email: {
    type: String,
    required: true,
    unique: true,
  },
  passwordHash: {
    type: String,
    required: true,
  },
  role: {
    type: String,
    enum: ["Participant", "visiteur", "Organisateur", "Administrateur"],
    default: "Participant",
  },
  sexe: {
    type: String,
    enum: ["Homme", "Femme", "Autre"],
  },
  profession: {
    type: String,
  },
  phone: { type: String },
  image: {
    type: String,
    default: "",
  },
  participatedEvents: [{ type: mongoose.Schema.Types.ObjectId, ref: "Event" }],
  // Réinitialisation du mot de passe : seule l'empreinte SHA-256 du lien est stockée
  resetPasswordToken: { type: String, select: false },
  resetPasswordExpires: { type: Date, select: false },
  // Centres d'intérêt choisis au premier lancement (au moins 3), pour les suggestions
  preferences: {
    categories: [{ type: mongoose.Schema.Types.ObjectId, ref: "Category" }],
    updatedAt: Date,
  },
  // false : compte créé, e-mail pas encore confirmé (connexion refusée).
  // Absent : compte créé avant la vérification par code, considéré comme vérifié.
  emailVerified: { type: Boolean },
  // Code de vérification en cours (empreinte uniquement, jamais le code en clair)
  emailVerification: {
    type: new mongoose.Schema(
      {
        codeHash: String,
        expiresAt: Date,
        attempts: { type: Number, default: 0 },
        sentAt: Date,
      },
      { _id: false }
    ),
    select: false,
  },
});

/** Champs qui ne doivent jamais quitter le serveur. */
const PRIVATE_FIELDS = ["passwordHash", "resetPasswordToken", "resetPasswordExpires", "emailVerification"];

userSchema.set("toJSON", {
  transform: (document, returnedObject) => {
    returnedObject.id = returnedObject._id.toString();
    delete returnedObject._id;
    delete returnedObject.__v;
    PRIVATE_FIELDS.forEach((field) => delete returnedObject[field]);
  },
});

userSchema.statics.PRIVATE_FIELDS = PRIVATE_FIELDS;

const User = mongoose.model("User", userSchema);

module.exports = User;
